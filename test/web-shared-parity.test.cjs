// test/web-shared-parity.test.cjs —— web/shared（前端共享内核）与对端仓库逐字节一致
//
// 约定（同 server/shared）：两个项目的 web/shared/** 内容逐字节相同；改一边必须同步另一边。
// 对端仓库不在（CI / 单仓检出）时跳过；在同工作区时逐文件 md5 比对，不一致就红。
const { makeLog, loggedTest } = require("./helpers/test-log.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const log = makeLog("web-shared-parity");
const ROOT = path.join(__dirname, "..");
const SELF_SHARED = path.join(ROOT, "web", "shared");
// 对端仓库：同工作区里的兄弟目录
const SIBLINGS = ["gamebanana-mods-downloader", "iwara-downloader"];

function hashTree(dir) {
  const out = {};
  function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      out[path.relative(dir, p)] = crypto.createHash("md5").update(fs.readFileSync(p)).digest("hex");
    }
  }
  walk(dir);
  return out;
}

loggedTest(log, "web/shared 与对端仓库逐字节一致（对端不存在则跳过）", () => {
  assert.ok(fs.existsSync(SELF_SHARED), "web/shared 目录不存在");
  // 排除本仓库自己：SIBLINGS 含两个名字，不排除时先命中的就是自己，比对变成自己比自己
  const selfResolved = path.resolve(SELF_SHARED);
  const peer = SIBLINGS
    .map((n) => path.resolve(ROOT, "..", n, "web", "shared"))
    .filter((p) => p !== selfResolved)
    .find((p) => fs.existsSync(p));
  if (!peer) { log.info("对端仓库不在同工作区，跳过比对"); return; }
  const mine = hashTree(SELF_SHARED);
  const theirs = hashTree(peer);
  const all = new Set([...Object.keys(mine), ...Object.keys(theirs)]);
  const diff = [];
  for (const k of all) {
    if (mine[k] !== theirs[k]) diff.push(`${k}: 本仓 ${mine[k] || "缺失"} / 对端 ${theirs[k] || "缺失"}`);
  }
  assert.deepEqual(diff, [], "web/shared 与对端不一致（改了一边要同步另一边）：\n" + diff.join("\n"));
  log.info("web/shared 一致：" + Object.keys(mine).length + " 个文件");
});
