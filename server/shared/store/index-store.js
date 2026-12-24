// ============================================================
// index-store.js —— 索引存储层：SQLite 优先，JSONL / JSON 回落（2026-10-18 新增，模板下发件）
//
// 用途：给「索引换 SQLite」这条路留一个可复跑的落点 —— **但实测结论是默认不用它**。
//   索引负载 = 「大而整份写 + 启动全量载入」⇒ 换库后启动慢 1.6–2×、写入打平、体积大 17–28%，
//   详见 sqliteEnabled() 上的实测数字与根因。（任务列表那种「小而频繁写」才适合换库。）
//   默认走 JSONL；要启用 SQLite 设 GAMEBANANA_INDEX_BACKEND=sqlite。
//
// 定位：**drop-in 替代 jsonl-store 的两个入口**，签名与返回结构完全一致：
//   readIndex(fileBase)                  → { format, file, meta, records, badLines, json, bytes }
//   writeIndexAtomic(fileBase, meta, records) → { ok, file }
//   调用方（hash-index.js / video-index.js）无需感知底层是库还是文件。
//
// 表结构（每行存该条记录的值 JSON，**保持与 jsonl 逐字段等价**，不做字段拆解）：
//   idx_meta(base TEXT PRIMARY KEY, v TEXT)                              每「基」的元信息
//   idx_rows(base TEXT, sec TEXT, k TEXT, v TEXT, PRIMARY KEY(base,sec,k)) 三段（GameBanana/local/name）记录
//   base = 文件名去后缀（如游戏名），sec = 段名，k = 键
//
// 回落纪律（与 task-sqlite-store 同款）：
//   · node:sqlite 属实验性且需 Node ≥ 22.5 ⇒ **一律延迟 require + 运行期探测**
//   · 探测不到 → 全部走原 JSONL/JSON 路径，功能不降级
//   · 库写失败 → 自动回落写 JSONL，保证不丢数据
// ============================================================
"use strict";

const fs = require("fs");
const path = require("path");
const jsonlStore = require("./jsonl-store");
const { envName } = require("../../config/prefix.ts");

const DB_NAME = "index.db";

let probeCache = null; // { ok, lib, reason }
let opened = null;     // { db, dbPath, stmt... }
// 上一份快照缓存：base → sec → k → 值 JSON 文本。
//   为什么必须有它（2026-10-18 实测教训）：差异比较若每次都回库读整份行
//   （最大 base 71,842 行），读库开销**比直接重写 JSONL 文件还贵** ——
//   实测 SQLite 408ms vs JSONL 173ms，反而慢 2.4×。缓存后只写变化的行才谈得上收益。
//   值存的是**字符串**（不可变）⇒ 不存在"存了对象引用、就地改看不见"的陷阱。
const treeCache = new Map();

/** 运行期探测内置 node:sqlite（低版本 Node 加载本文件不报错） */
function probe() {
  if (probeCache) return { ok: probeCache.ok, reason: probeCache.reason };
  try {
    const lib = require("node:sqlite");
    probeCache = { ok: true, lib, reason: "" };
  } catch (e) {
    probeCache = {
      ok: false,
      lib: null,
      reason: "内置 node:sqlite 不可用（需 Node >= 22.5）：" + ((e && e.message) || e)
    };
  }
  return { ok: probeCache.ok, reason: probeCache.reason };
}

function isAvailable() {
  return probe().ok;
}

/**
 * 后端开关：**默认 JSONL 优先**，SQLite 只作可选后端（设 GAMEBANANA_INDEX_BACKEND=sqlite 才启用）。
 *
 * 为什么默认关掉（2026-10-18 实测结论，别再用"行级写一定更快"的直觉推翻它）：
 *   同一份数据、同一台机器、双臂对比（scripts/bench-index-store.cjs 可复跑）：
 *     · 启动加载   JSONL 673ms vs SQLite 1.09s（24.9 万条）／2.37s vs 4.71s（75 万条）⇒ **慢 1.6–2×**
 *     · 单游戏增量写 快 1.14–1.22×（本质打平：成本在序列化，不在文件写）
 *     · 全库增量写   反而慢 3–8%；落盘体积大 17–28%（还不算 WAL 文件）
 *   根因：调用方每次传的是**全量 records** ⇒ `mapToRecords + JSON.stringify` 两份后端都要付；
 *   JSONL 的「写整个文件」落到页缓存近乎免费，SQLite 省下的 I/O 抵不过「行 → 对象」的反序列化开销。
 *   ⇒ 索引这种「大而整份写 + 启动全量载入」的负载不适合换库；
 *     任务列表那种「小而频繁写 + 载入可忽略」的负载才适合（那里实测 4.5×）。
 */
function sqliteEnabled() {
  return String(process.env[envName("INDEX_BACKEND")] || "").toLowerCase() === "sqlite" && probe().ok;
}

/** 索引目录 → 库文件路径 */
function dbPathOf(indexDir) {
  return path.join(indexDir, DB_NAME);
}

/** 打开（或复用）库连接，建表并准备好语句 */
function openDb(dbPath) {
  if (opened && opened.dbPath === dbPath) return opened;
  if (opened) {
    try { opened.db.close(); } catch (_) {}
    opened = null;
  }
  const { DatabaseSync } = probeCache.lib;
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  // WAL + NORMAL：实测把单次事务提交从 47ms 压到 26–30ms（对索引这种高频小写很关键）
  db.exec("PRAGMA journal_mode=WAL");
  db.exec("PRAGMA synchronous=NORMAL");
  // 自动 checkpoint 会在**写入线程上同步**执行，实测让单次写入从 136ms 抖到 415ms（3 次里有 2 次）。
  //   索引的写入是「很多次小写」⇒ 默认 1000 页（≈4MB）太频繁，放宽到 4000 页（≈16MB）；
  //   同时给 WAL 文件设上限，避免长跑后无限膨胀（超限会在 checkpoint 时截断）。
  db.exec("PRAGMA wal_autocheckpoint=4000");
  db.exec("PRAGMA journal_size_limit=33554432");
  db.exec("CREATE TABLE IF NOT EXISTS idx_meta(base TEXT PRIMARY KEY, v TEXT NOT NULL)");
  db.exec(
    "CREATE TABLE IF NOT EXISTS idx_rows(" +
    "base TEXT NOT NULL, sec TEXT NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, " +
    "PRIMARY KEY(base, sec, k))"
  );
  opened = {
    db,
    dbPath,
    getMeta: db.prepare("SELECT v FROM idx_meta WHERE base = ?"),
    setMeta: db.prepare("INSERT INTO idx_meta(base, v) VALUES(?, ?) ON CONFLICT(base) DO UPDATE SET v = excluded.v"),
    rowsOf: db.prepare("SELECT sec, k, v FROM idx_rows WHERE base = ?"),
    bases: db.prepare("SELECT DISTINCT base FROM idx_rows"),
    countOf: db.prepare("SELECT COUNT(*) AS n FROM idx_rows WHERE base = ?"),
    up: db.prepare(
      "INSERT INTO idx_rows(base, sec, k, v) VALUES(?, ?, ?, ?) " +
      "ON CONFLICT(base, sec, k) DO UPDATE SET v = excluded.v"
    ),
    del: db.prepare("DELETE FROM idx_rows WHERE base = ? AND sec = ? AND k = ?"),
    delBase: db.prepare("DELETE FROM idx_rows WHERE base = ?")
  };
  return opened;
}

/** 记录数组 → sec → k → 值 JSON 文本（用文本比较，避免对象引用陷阱） */
function recordsToTree(records) {
  const tree = new Map();
  for (const r of records || []) {
    if (!r || !r.t || r.k === undefined) continue;
    const sec = String(r.t);
    if (!tree.has(sec)) tree.set(sec, new Map());
    tree.get(sec).set(String(r.k), JSON.stringify(r.v === undefined ? null : r.v));
  }
  return tree;
}

/** 库里的行 → sec → k → 值 JSON 文本 */
function dbTreeOf(stmt, stem) {
  const tree = new Map();
  for (const r of stmt.rowsOf.all(stem)) {
    if (!tree.has(r.sec)) tree.set(r.sec, new Map());
    tree.get(r.sec).set(r.k, r.v);
  }
  return tree;
}

/** 取某个 base 的上一份快照：优先用缓存，首次才回库读一遍 */
function treeCacheOf(stem, s) {
  let tree = treeCache.get(stem);
  if (!tree) {
    tree = dbTreeOf(s, stem);
    treeCache.set(stem, tree);
  }
  return tree;
}

/** 从库读一个 base（库里没这个 base 的行 → null） */
function readIndexFromDb(fileBase) {
  if (!probe().ok) return null;
  try {
    const stem = path.basename(fileBase);
    const s = openDb(dbPathOf(path.dirname(fileBase)));
    const rows = s.rowsOf.all(stem);
    if (!rows.length) return null;
    if (!treeCache.has(stem)) {
      const t = new Map();
      for (const r of rows) {
        if (!t.has(r.sec)) t.set(r.sec, new Map());
        t.get(r.sec).set(r.k, r.v);
      }
      treeCache.set(stem, t);
    }
    const mv = s.getMeta.get(stem);
    let meta = {};
    try { meta = mv ? JSON.parse(mv.v) : {}; } catch (_) { meta = {}; }
    return {
      format: "sqlite",
      file: s.dbPath,
      meta,
      records: rows.map((r) => ({ t: r.sec, k: r.k, v: JSON.parse(r.v) })),
      badLines: 0,
      json: null,
      bytes: 0
    };
  } catch (_) {
    return null;
  }
}

/**
 * 读一个「基」（游戏 / 总表）的索引。
 *   顺序：显式启用 SQLite ⇒ 先读库；否则 **文件优先**（.jsonl → 旧 .json）；
 *   文件不存在（迁移后归档过）才回头试库。返回结构与 jsonl-store 完全一致。
 */
function readIndex(fileBase) {
  if (sqliteEnabled()) {
    const fromDb = readIndexFromDb(fileBase);
    if (fromDb) return fromDb;
  }
  const fromFile = jsonlStore.readIndex(fileBase);
  if (fromFile.format !== "none") return fromFile;
  return readIndexFromDb(fileBase) || fromFile;
}

/**
 * 全量写一个「基」：与库里现有行做**行级差异**，只 UPSERT 变化的行、DELETE 消失的行。
 *   库不可用或写失败 ⇒ 回落 jsonlStore.writeIndexAtomic（保证不丢数据）。
 * @returns {{ok:boolean, file?:string, inserted?:number, deleted?:number, fallback?:boolean, error?:string}}
 */
function writeIndexAtomic(fileBase, meta, records) {
  // 默认走 JSONL（见 sqliteEnabled 上的实测结论）；显式开启且库可用才走行级增量写
  if (!sqliteEnabled()) return jsonlStore.writeIndexAtomic(fileBase, meta, records);
  try {
    const stem = path.basename(fileBase);
    const s = openDb(dbPathOf(path.dirname(fileBase)));
    const next = recordsToTree(records);
    const prev = treeCacheOf(stem, s);

    let inserted = 0;
    let deleted = 0;
    s.db.exec("BEGIN IMMEDIATE");
    try {
      for (const [sec, m] of next) {
        const oldSec = prev.get(sec);
        for (const [k, v] of m) {
          if (!oldSec || oldSec.get(k) !== v) {
            s.up.run(stem, sec, k, v);
            inserted++;
          }
        }
      }
      for (const [sec, m] of prev) {
        const newSec = next.get(sec);
        for (const k of m.keys()) {
          if (!newSec || !newSec.has(k)) {
            s.del.run(stem, sec, k);
            deleted++;
          }
        }
      }
      s.setMeta.run(stem, JSON.stringify(meta || {}));
      s.db.exec("COMMIT");
    } catch (e) {
      try { s.db.exec("ROLLBACK"); } catch (_) {}
      throw e;
    }
    treeCache.set(stem, next); // 提交成功后才换缓存（失败时保持旧快照，下次比较仍然正确）
    return { ok: true, file: s.dbPath, inserted, deleted };
  } catch (e) {
    try {
      return Object.assign({ fallback: true }, jsonlStore.writeIndexAtomic(fileBase, meta, records));
    } catch (_) {
      return { ok: false, error: String((e && e.message) || e) };
    }
  }
}

/**
 * 列出索引里所有「基」（不含后缀）。
 *   库里有数据 ⇒ 用库的 base 列表；否则扫目录里的 .jsonl / .json 文件名。
 *   load() 用它决定要加载哪些游戏，避免库存在时还去读文件。
 */
/**
 * 列出索引里所有「基」（不含后缀）。
 *   默认以**目录里的文件**为准（JSONL 优先）；目录里一个索引文件都没有时，才用库的 base 列表。
 */
function listBases(indexDir) {
  try {
    const files = fs.readdirSync(indexDir).filter((f) => f.endsWith(".jsonl") || f.endsWith(".json"));
    if (files.length) return files.map((f) => f.replace(/\.jsonl?$/, "")).sort();
  } catch (_) { /* 目录读不到 ⇒ 试库 */ }
  if (probe().ok && fs.existsSync(dbPathOf(indexDir))) {
    try {
      const s = openDb(dbPathOf(indexDir));
      const rows = s.bases.all();
      if (rows.length) return rows.map((r) => r.base).sort();
    } catch (_) { /* 落空 ⇒ 返回空 */ }
  }
  return [];
}

/** 删除某个「基」的全部行（重建/清理用） */
function dropBase(fileBase) {
  if (!probe().ok) return false;
  try {
    const stem = path.basename(fileBase);
    const s = openDb(dbPathOf(path.dirname(fileBase)));
    s.delBase.run(stem);
    s.setMeta.run(stem, "{}");
    treeCache.delete(stem);
    return true;
  } catch (_) {
    return false;
  }
}

/** 库概况（启动日志 / 校验用）：每个 base 的行数 + 总行数 */
function stats(indexDir) {
  if (!probe().ok) return { available: false, reason: probe().reason, total: 0, bases: {} };
  const dbPath = dbPathOf(indexDir);
  if (!fs.existsSync(dbPath)) return { available: true, exists: false, total: 0, bases: {} };
  try {
    const s = openDb(dbPath);
    const bases = {};
    let total = 0;
    for (const r of s.bases.all()) {
      const n = s.countOf.get(r.base).n;
      bases[r.base] = n;
      total += n;
    }
    return { available: true, exists: true, file: dbPath, total, bases };
  } catch (e) {
    return { available: true, exists: true, error: String((e && e.message) || e), total: 0, bases: {} };
  }
}

/** 关掉当前连接（测试/迁移收尾用，避免文件句柄残留） */
function closeDb() {
  treeCache.clear();
  if (!opened) return;
  try { opened.db.close(); } catch (_) {}
  opened = null;
}

module.exports = {
  probe,
  isAvailable,
  dbPathOf,
  readIndex,
  writeIndexAtomic,
  listBases,
  dropBase,
  stats,
  closeDb
};
