// 数据备份/恢复（框架层，配置驱动）
// 扫源码 //userdata-manifest.json 注释自动生成清单 → zip 导出
// 导入 zip → 按清单白名单校验 → 解压写回
"use strict";

const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const os = require("os");
const { execFile } = require("child_process");

const jsonDir = require("./json-dir");
const markerManifest = require("./marker-manifest");
const { detectTool } = require("../tool/tool-detect.js");

const MARKER = "//userdata-manifest.json";

// 2026-12-21：zip/unzip 二进制优先（旧行为不变）；二进制不可用/不可执行（ENOENT/EACCES/EPERM）时
//   回退到纯 JS 实现（fflate）。DATA_BACKUP_FORCE_JS=1 可强制走 JS 回退（排障/测试用）。
let _fflateState; // undefined=还没试过 / null=没装 / object=已加载
function loadFflate() {
  if (_fflateState !== undefined) return _fflateState;
  try { _fflateState = require("fflate"); } catch (_) { _fflateState = null; }
  return _fflateState;
}
function forceJsBackup() { return process.env.DATA_BACKUP_FORCE_JS === "1"; }
function isToolUnavailable(err) {
  return !!(err && (err.code === "ENOENT" || err.code === "EACCES" || err.code === "EPERM"));
}
const MANIFEST_NAME = "userdata-manifest.json";
const ZIP_MAX_BUFFER = 512 * 1024 * 1024;

// ---------- 工具函数（不依赖实例状态） ----------

function findTool(ctx, name) {
  // 工具自探测（统一走 shared/tool/tool-detect.js）：
  //   ctx.toolDir 优先，其次项目 tool/bin、tool、tools（新旧目录都扫），再系统路径；
  //   每级做「存在 + 可执行」实测，失败自动降级；探测不到返回裸名（exec 走 PATH），
  //   与原 findTool 语义一致。
  const t = detectTool(name, {
    toolDirs: [
      ctx.toolDir || path.join(ctx.appRoot, "tool", "bin"),
      path.join(ctx.appRoot, "tool"),
      path.join(ctx.appRoot, "tools"),
    ],
  });
  return t ? t.bin : name;
}

function safeRelPath(ctx, rel) {
  if (typeof rel !== "string" || !rel.trim()) return false;
  const normalized = rel.replace(/\\/g, "/");
  if (normalized.startsWith("/") || /^[a-zA-Z]:/.test(normalized)) return false;
  if (normalized.split("/").some((seg) => seg === "..")) return false;
  return path.resolve(ctx.appRoot, normalized).startsWith(ctx.appRoot + path.sep);
}
function buildManifest(ctx) {
  // 清单生成统一走 framework/marker-manifest —— 与 auto-update 的运行态清单
  // 同一套扫描与解析逻辑，避免两份实现漂移：
  //   · 它支持 k=v 附加字段（required=1 / watch=skip）与引号值
  //     （desc="服务配置（例外留在 server/）"），内联的朴素解析做不到；
  //   · 它会跳过 framework/ 目录，不会把 marker-manifest.js 头部的用法
  //     示例行当成真实条目扫进来。
  const m = markerManifest.buildManifest({
    root: ctx.appRoot,
    json: MANIFEST_NAME,
    app: ctx.appName,
  });
  // 清单自身不入包，避免自引用
  m.files = (m.files || []).filter((f) => f.rel !== "json/" + MANIFEST_NAME);
  m.dirs = (m.dirs || []).filter((d) => d.rel !== "json/" + MANIFEST_NAME);
  return m;
}

function writeManifest(ctx, manifest) {
  jsonDir.ensureJsonDir();
  const tmp = ctx.manifestFile + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  fs.renameSync(tmp, ctx.manifestFile);
  return manifest;
}

function generateManifest(ctx) { return writeManifest(ctx, buildManifest(ctx)); }

function readManifest(ctx) {
  try {
    if (fs.existsSync(ctx.manifestFile)) {
      const data = JSON.parse(fs.readFileSync(ctx.manifestFile, "utf8"));
      if (data && data.schema === 1) return data;
    }
  } catch (_) { /* 文件损坏，重新生成 */ }
  return generateManifest(ctx);
}

// ---------- 收集 / 导出 / 导入 ----------

function collectFiles(ctx, manifestOpt) {
  const manifest = manifestOpt || readManifest(ctx);
  const result = [];
  for (const file of manifest.files || []) {
    const abs = path.join(ctx.appRoot, file.rel);
    if (fs.existsSync(abs)) result.push(file.rel);
  }
  for (const dir of manifest.dirs || []) {
    const dirAbs = path.join(ctx.appRoot, dir.rel);
    if (!fs.existsSync(dirAbs)) continue;
    let names;
    try { names = fs.readdirSync(dirAbs); } catch (_) { continue; }
    for (const name of names) {
      if (dir.suffix && !name.endsWith(dir.suffix)) continue;
      const abs = path.join(dirAbs, name);
      try { if (fs.statSync(abs).isFile()) result.push(dir.rel + "/" + name); }
      catch (_) { /* 文件不可读，跳过 */ }
    }
  }
  result.sort();
  return result;
}

async function exportZip(ctx) {
  const manifest = generateManifest(ctx);
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), ctx.appName + "-backup-"));
  const zipPath = path.join(tmpDir, ctx.appName + "-userdata.zip");
  try {
    const files = collectFiles(ctx, manifest);
    await fsp.writeFile(path.join(tmpDir, MANIFEST_NAME), JSON.stringify(manifest, null, 2) + "\n", "utf8");
    // 逐文件复制改为异步：文件数可达数百，同步 IO 会把事件循环整段占满
    for (const rel of files) {
      const src = path.join(ctx.appRoot, rel);
      const dst = path.join(tmpDir, rel);
      await fsp.mkdir(path.dirname(dst), { recursive: true });
      await fsp.copyFile(src, dst);
    }
    // 二进制优先（旧行为）；不可用 → 回退纯 JS（fflate）
    const viaBinary = forceJsBackup() ? null : await zipWithBinary(ctx, tmpDir, zipPath, files);
    if (viaBinary) return viaBinary;
    return zipWithFflate(tmpDir, files);
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
  }
}

function zipWithBinary(ctx, tmpDir, zipPath, files) {
  return new Promise((resolve, reject) => {
    const args = ["-r", "-q", zipPath, MANIFEST_NAME].concat(files);
    execFile(findTool(ctx, "zip"), args, { cwd: tmpDir, maxBuffer: ZIP_MAX_BUFFER }, (err) => {
      if (err) {
        // 二进制不可用（没装/不可执行）→ null 交给回退；其它错误（zip 本身失败）照常抛
        if (isToolUnavailable(err)) return resolve(null);
        return reject(err);
      }
      try { resolve(fs.readFileSync(zipPath)); } catch (readErr) { reject(readErr); }
    });
  });
}

function zipWithFflate(tmpDir, files) {
  const fflate = loadFflate();
  if (!fflate) throw new Error("未找到可用的 zip 命令，且未安装 fflate 依赖（npm install 后可回退）");
  const entries = {};
  entries[MANIFEST_NAME] = new Uint8Array(fs.readFileSync(path.join(tmpDir, MANIFEST_NAME)));
  for (const rel of files) entries[rel] = new Uint8Array(fs.readFileSync(path.join(tmpDir, rel)));
  return Buffer.from(fflate.zipSync(entries, { level: 6 }));
}

function unzipWithBinary(ctx, zipPath, outDir) {
  return new Promise((resolve, reject) => {
    execFile(findTool(ctx, "unzip"), ["-o", "-q", zipPath, "-d", outDir], { maxBuffer: ZIP_MAX_BUFFER }, (err) => {
      if (err) {
        if (isToolUnavailable(err)) return resolve(false);
        return reject(err);
      }
      resolve(true);
    });
  });
}

function unzipWithFflate(zipPath, outDir) {
  const fflate = loadFflate();
  if (!fflate) throw new Error("未找到可用的 unzip 命令，且未安装 fflate 依赖（npm install 后可回退）");
  const entries = fflate.unzipSync(new Uint8Array(fs.readFileSync(zipPath)));
  const baseAbs = path.resolve(outDir) + path.sep;
  for (const [name, data] of Object.entries(entries)) {
    const rel = String(name).replace(/\\/g, "/");
    if (!rel || rel.endsWith("/")) continue;                       // 目录条目（写文件时自动建目录）
    if (rel.startsWith("/") || /^[a-zA-Z]:/.test(rel)) continue;   // 绝对路径 / 盘符 → 丢弃
    if (rel.split("/").includes("..")) continue;                   // 路径穿越 → 丢弃
    const dst = path.resolve(outDir, rel);
    if (!dst.startsWith(baseAbs)) continue;                        // 解析后仍须在 outDir 内
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.writeFileSync(dst, Buffer.from(data));
  }
}

function importZip(ctx, zipPath) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), ctx.appName + "-restore-"));
  const outDir = path.join(tmpDir, "out");
  let manifest = null;
  try { manifest = readManifest(ctx); } catch (_) { /* 无清单，用 zip 内的 */ }
  return (async () => {
    try {
      fs.mkdirSync(outDir, { recursive: true });
      // 二进制优先（旧行为）；不可用 → 回退纯 JS（fflate）
      const viaBinary = forceJsBackup() ? false : await unzipWithBinary(ctx, zipPath, outDir);
      if (!viaBinary) unzipWithFflate(zipPath, outDir);
      return restoreFromDir(ctx, outDir, manifest);
    } finally {
      try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
    }
  })();
}

function restoreFromDir(ctx, outDir, manifest) {
  let m = manifest;
  if (!m) { try { m = readManifest(ctx); } catch (_) {} }
  if (!m || m.schema !== 1) throw new Error("未找到本地 " + MANIFEST_NAME + "（无法校验白名单）");
  if (!m.files || !m.dirs) throw new Error("清单格式无效");

  for (const file of m.files || []) {
    if (!safeRelPath(ctx, file.rel)) throw new Error("清单含非法文件路径: " + file.rel);
  }
  for (const dir of m.dirs || []) {
    if (!safeRelPath(ctx, dir.rel)) throw new Error("清单含非法目录路径: " + dir.rel);
  }

  const allowedExact = new Set(m.files.map((f) => f.rel));
  const allowedDirSuffix = (m.dirs || []).map((d) => ({ dir: d.rel, suffix: d.suffix || "" }));
  const isAllowed = (rel) => {
    if (allowedExact.has(rel)) return true;
    for (const { dir, suffix } of allowedDirSuffix) {
      const prefix = dir + "/";
      if (rel.startsWith(prefix) && (!suffix || rel.endsWith(suffix))) return true;
    }
    return false;
  };

  const restored = [];
  const skipped = [];
  const walk = (dir, prefix) => {
    for (const name of fs.readdirSync(dir)) {
      const abs = path.join(dir, name);
      const rel = prefix ? prefix + "/" + name : name;
      if (fs.statSync(abs).isDirectory()) { walk(abs, rel); continue; }
      if (!isAllowed(rel) || !safeRelPath(ctx, rel)) { skipped.push(rel); continue; }
      const dst = path.join(ctx.appRoot, rel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(abs, dst);
      restored.push(rel);
    }
  };
  walk(outDir, "");

  return { ok: true, restored, skipped };
}

/**
 * 创建数据备份管理器。
 * @param {object} opts
 * @param {string} opts.appName   项目名
 * @param {string} opts.appRoot   项目根目录（绝对路径）
 * @param {string} [opts.toolDir] 工具目录（默认 appRoot/tool/bin）
 */
function createBackup(opts) {
  const ctx = {
    appName: opts.appName,
    appRoot: opts.appRoot,
    toolDir: opts.toolDir,
    manifestFile: jsonDir.jsonFile(MANIFEST_NAME),
  };
  return {
    readManifest: () => readManifest(ctx),
    collectFiles: (m) => collectFiles(ctx, m),
    exportZip: () => exportZip(ctx),
    importZip: (p) => importZip(ctx, p),
    generateManifest: () => generateManifest(ctx),
    buildManifest: () => buildManifest(ctx),
    restoreFromDir: (out, m) => restoreFromDir(ctx, out, m),
  };
}

module.exports = { createBackup };
