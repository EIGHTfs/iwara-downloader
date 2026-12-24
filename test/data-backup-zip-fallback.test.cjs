// test/data-backup-zip-fallback.test.cjs —— zip/unzip 二进制不可用时的纯 JS 回退（fflate）
//
// 目的：不要求零依赖后，data-backup 在「无 zip/unzip 二进制」环境也能导出/导入。
//   强制回退开关：DATA_BACKUP_FORCE_JS=1（正常路径：二进制优先，探测不到/不可执行才回退）。
//   本测试只验「强制回退」这条路径：exportZip 用 fflate 生成有效 zip / importZip 用 fflate 解压后
//   仍走 restoreFromDir 白名单（允许恢复、未列跳过）。
const { makeLog, loggedTest } = require("./helpers/test-log.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after } = require("node:test");

const log = makeLog("data-backup-zip-fallback");
const ROOT = path.join(__dirname, "..");
const SANDBOX = fs.mkdtempSync(path.join(os.tmpdir(), "iwara-zipfb-"));
const APP_NAME = "iwara-downloader";
const APP_ROOT = path.join(SANDBOX, "app");
const JSON_DIR = path.join(SANDBOX, "json");

fs.mkdirSync(APP_ROOT, { recursive: true });
fs.mkdirSync(JSON_DIR, { recursive: true });
// 在 require data-backup 之前设置：json-dir 在加载时读取 DATA_DIR
process.env.DATA_DIR = path.join(SANDBOX, "server");
process.env.DATA_BACKUP_FORCE_JS = "1";

const fflate = require("fflate");
const { createBackup } = require("../server/shared/store/data-backup.js");

const exportBackup = createBackup({ appName: APP_NAME, appRoot: ROOT, toolDir: path.join(ROOT, "tool", "bin") });
const importBackup = createBackup({ appName: APP_NAME, appRoot: APP_ROOT, toolDir: path.join(ROOT, "tool", "bin") });

after(() => {
  delete process.env.DATA_BACKUP_FORCE_JS;
  try { fs.rmSync(SANDBOX, { recursive: true, force: true }); } catch (_) {}
});

loggedTest(log, "强制 JS 回退：exportZip 用 fflate 生成有效 zip（含清单与收集到的文件）", async () => {
  const buf = await exportBackup.exportZip();
  assert.ok(buf && buf.length > 0, "zip 不应为空");
  const entries = fflate.unzipSync(new Uint8Array(buf));
  assert.ok(entries["userdata-manifest.json"], "zip 应含 userdata-manifest.json");
  const m = JSON.parse(Buffer.from(entries["userdata-manifest.json"]).toString("utf8"));
  assert.equal(m.schema, 1, "清单 schema 应为 1");
  assert.ok(Object.keys(entries).length >= 2, "zip 应至少含清单 + 至少 1 个收集文件");
});

loggedTest(log, "强制 JS 回退：importZip 用 fflate 解压并走白名单（允许恢复 / 未列跳过）", async () => {
  fs.writeFileSync(path.join(JSON_DIR, "userdata-manifest.json"), JSON.stringify({
    schema: 1,
    app: APP_NAME,
    files: [{ rel: "data/probe.txt" }],
    dirs: [],
  }, null, 2) + "\n");
  const zipBuf = Buffer.from(fflate.zipSync({
    "data/probe.txt": fflate.strToU8("hello-from-zip"),
    "rogue.txt": fflate.strToU8("not-in-manifest"),
  }));
  const zipPath = path.join(SANDBOX, "in.zip");
  fs.writeFileSync(zipPath, zipBuf);
  const r = await importBackup.importZip(zipPath);
  assert.equal(r.ok, true, "导入应成功");
  assert.deepEqual(r.restored, ["data/probe.txt"], "清单内文件应被恢复");
  assert.ok(r.skipped.includes("rogue.txt"), "清单外文件应跳过");
  assert.equal(fs.readFileSync(path.join(APP_ROOT, "data", "probe.txt"), "utf8"), "hello-from-zip");
});

loggedTest(log, "强制 JS 回退：zip-slip 条目（../、绝对路径）不会被写出 outDir", async () => {
  const evilZip = Buffer.from(fflate.zipSync({
    "../escape.txt": fflate.strToU8("evil"),
    "/abs.txt": fflate.strToU8("evil"),
    "data/probe.txt": fflate.strToU8("ok"),
  }));
  const zipPath = path.join(SANDBOX, "evil.zip");
  fs.writeFileSync(zipPath, evilZip);
  const r = await importBackup.importZip(zipPath);
  assert.equal(r.ok, true);
  assert.ok(!fs.existsSync(path.join(SANDBOX, "escape.txt")), "不得写到 outDir 之外");
  assert.ok(!fs.existsSync("/abs.txt"), "不得写绝对路径");
});
