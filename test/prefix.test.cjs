// test/prefix.test.cjs —— 前缀集中在一处（2026-12-24，与 gbmd 同一套门禁）
//
// 规则：品牌前缀只在 server/config/prefix.ts 里出现一次（PREFIX 常量）；
//   其余位置一律通过 domId() / storageKey() / cookieName() / envName() / apiPath() / prefixed() 取名，
//   **不许在源码里写死带前缀的字面量**（写死了改前缀就得全仓找，漏一处就撞 id / 撞存储键）。
//   RETIRED_PREFIXES（gbmd / gb）是改名前的旧前缀，门禁同样禁止它们出现在字符串字面量里。
//
// 判定范围：只扫「字符串字面量」里的字面量前缀。
//   - 标识符 / 属性访问不算 —— 那不是前缀型命名。
//   - 注释不参与（注释里的历史文字不构成运行期命名冲突）。
//
// iwara 特有的豁免（前缀 "iwara" 是全小写，和站点域名/项目名/模块名同形，但它们不是品牌前缀命名）：
//   - iwara.tv        站点域名（https://www.iwara.tv/...、api.iwara.tv）
//   - iwara-downloader 项目名（package.json name、启动日志）
//   - iwara-api       模块名 / 日志前缀（features/iwara-api/、[iwara-api] 日志）
//   判定时先把这些片段从字符串里剥掉，再看剩下的部分有没有前缀字面量。
const { makeLog, loggedTest } = require("./helpers/test-log.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const log = makeLog("prefix");

const ROOT = path.join(__dirname, "..");
const PREFIX_MODULE = path.join(ROOT, "server", "config", "prefix.ts");
const { PREFIX, RETIRED_PREFIXES, domId, storageKey, className, cookieName, envName, scriptTagId, apiPath, prefixed } = require(PREFIX_MODULE);

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** 按字符扫描取出字符串/模板字面量（跳过 // 与 /* *\/ 注释；不能用 split("//")——会把 https:// 截断） */
function stringLiterals(src) {
  const out = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "/") { const j = src.indexOf("\n", i); if (j < 0) break; i = j; continue; }
    if (c === "/" && src[i + 1] === "*") { const j = src.indexOf("*\/", i + 2); if (j < 0) break; i = j + 2; continue; }
    if (c === '"' || c === "'" || c === "`") {
      const q = c; let j = i + 1;
      while (j < n) { if (src[j] === "\\") { j += 2; continue; } if (src[j] === q) { j += 1; break; } j += 1; }
      out.push(src.slice(i, j)); i = j; continue;
    }
    i += 1;
  }
  return out;
}
// 大写形态（env 名那种 GBMD_XXX / IWARA_XXX）也算
const BAD = new RegExp(
  `(?:${esc(PREFIX)}[-._]` +
  `|(?<![A-Za-z0-9_])(?:${RETIRED_PREFIXES.map(esc).join("|")})(?![A-Za-z0-9_])` +
  `|${esc(PREFIX.toUpperCase())}_` +
  `|(?<![A-Za-z0-9_])(?:${RETIRED_PREFIXES.map((s) => esc(s.toUpperCase())).join("|")})_)`
);

// 与品牌前缀同形、但不算前缀命名的片段（见文件头注释）
const ALLOW = [/iwara\.tv/g, /iwara-downloader/g, /iwara-api/g];

/** 去掉豁免片段后再测前缀字面量 */
function hasPrefixLiteral(literal) {
  let rest = literal;
  for (const re of ALLOW) rest = rest.replace(re, "");
  return BAD.test(rest);
}

/** 逐个文件：去掉 // 行注释 → 取出字符串字面量 → 匹配前缀字面量，返回命中的位置 */
function findViolations() {
  const hits = [];
  function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name === ".git" || e.name === ".trash") continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (!/\.(js|ts|cjs)$/.test(e.name)) continue;
      if (path.resolve(p) === path.resolve(PREFIX_MODULE)) continue;
      const src = fs.readFileSync(p, "utf8");
      for (const lit of stringLiterals(src)) {
        if (hasPrefixLiteral(lit)) hits.push(`${path.relative(ROOT, p)}: ${lit.slice(0, 120).replace(/\n/g, "\\n")}`);
      }
    }
  }
  walk(path.join(ROOT, "server"));
  return hits;
}

loggedTest(log, "helper 生成的名字都带同一前缀", () => {
  assert.equal(domId("login-status"), `${PREFIX}-login-status`);
  assert.equal(storageKey("theme"), `${PREFIX}-theme`);
  assert.equal(className("user-ok"), `${PREFIX}-user-ok`);
  assert.equal(cookieName("session"), `${PREFIX}_session`);
  assert.equal(envName("MIN_INTERVAL_MS"), "IWARA_MIN_INTERVAL_MS");
  assert.equal(scriptTagId("index"), `${PREFIX}-index`);
  assert.equal(apiPath("login-status"), `/api/${PREFIX}-login-status`);
  assert.equal(prefixed("tasks-v1"), `${PREFIX}-tasks-v1`);
});

loggedTest(log, "server 源码（除 prefix.ts 外）字符串里没有前缀字面量", () => {
  const v = findViolations();
  assert.deepEqual(v, [], "前缀写死在字符串里了，应改用 server/config/prefix.ts 的 helper：\n" + v.join("\n"));
});
