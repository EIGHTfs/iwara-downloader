// test/play-nav-buttons.test.cjs —— 控制条「上一个 / 下一个」按钮（Artplayer controls.add 自加）
const { makeLog, loggedTest } = require("./helpers/test-log.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const log = makeLog("play-nav-buttons");
const SRC = fs.readFileSync(path.join(__dirname, "..", "web", "play", "play-app.js"), "utf8");

loggedTest(log, "用 art.controls.add 加 prev / next 两个按钮（Artplayer 无内置）", async () => {
  assert.match(SRC, /function addNavButtons\(art\)/);
  assert.match(SRC, /name: "prev"/);
  assert.match(SRC, /name: "next"/);
  assert.match(SRC, /art\.controls\.add\(/);
});

loggedTest(log, "按钮按当前排序位置决定是否显示（首集无 prev、末集无 next）", async () => {
  assert.match(SRC, /if \(n\.idx > 0\)/);
  assert.match(SRC, /if \(n\.idx >= 0 && n\.idx < n\.list\.length - 1\)/);
});

loggedTest(log, "点击走 sortedVideos 相邻项 → setPlayUrl + loadVideo", async () => {
  assert.match(SRC, /function gotoAdjacent\(delta\)/);
  assert.match(SRC, /setPlayUrl\(target\.id, false\);/);
  assert.match(SRC, /loadVideo\(target\.id\);/);
});

loggedTest(log, "initPlayer 与画中画原地换源都会挂/重挂按钮", async () => {
  assert.match(SRC, /try \{ addNavButtons\(art\); \} catch \(_\) \{\}/);
  assert.match(SRC, /try \{ refreshNavButtons\(art\); \} catch \(_\) \{\}/);
  assert.match(SRC, /function refreshNavButtons\(art\)/);
});
