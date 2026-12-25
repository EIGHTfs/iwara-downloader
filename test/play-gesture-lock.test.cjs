// test/play-gesture-lock.test.cjs —— 画面手势统一状态机（initVideoGestures）
// 旧实现是 initVolumeSwipe + initDragSeek 两套状态互读（volSwipe.mode / drag.seeking），
// 一边清空另一边没清空就永久卡死（只能音量或只能进度条）。现在合并成一个 ctx.gesture。
const { makeLog, loggedTest } = require("./helpers/test-log.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const log = makeLog("play-gesture-lock");
const SRC = fs.readFileSync(path.join(__dirname, "..", "web", "play", "play-enhance.js"), "utf8");

loggedTest(log, "统一状态机：旧的 initVolumeSwipe / initDragSeek 已删除，改为 initVideoGestures", async () => {
  assert.match(SRC, /function initVideoGestures\(art, ctx\)/);
  assert.match(SRC, /initVideoGestures\(art, ctx\);/);
  assert.doesNotMatch(SRC, /function initVolumeSwipe\(/);
  assert.doesNotMatch(SRC, /function initDragSeek\(/);
});

loggedTest(log, "单一手势状态 ctx.gesture（不再有 volSwipe/drag 两套互读）", async () => {
  assert.match(SRC, /gesture: null/);
  assert.match(SRC, /ctx\.gesture = \{/);
  assert.doesNotMatch(SRC, /ctx\.volSwipe\.mode/);
  assert.doesNotMatch(SRC, /ctx\.drag\.seeking/);
});

loggedTest(log, "多指只忽略第二指，主指针按下永远重置（不被旧 pointerId 残留卡死）", async () => {
  assert.match(SRC, /if \(e\.isPrimary === false && ctx\.gesture\) return;/);
});

loggedTest(log, "松手/取消/失焦兜底清理状态", async () => {
  assert.match(SRC, /document\.addEventListener\("pointermove", onPointerMove\)/);
  assert.match(SRC, /document\.addEventListener\("pointerup", endGesture\)/);
  assert.match(SRC, /document\.addEventListener\("pointercancel", endGesture\)/);
  assert.match(SRC, /window\.addEventListener\("blur", function \(\) \{ ctx\.gesture = null; \}\)/);
});

loggedTest(log, "suppressClick 捕获监听在 IS_MOBILE return 之前（移动端也生效）", async () => {
  const clickAt = SRC.indexOf('addEventListener("click", function (e) {');
  const mobileAt = SRC.indexOf("if (IS_MOBILE) return;");
  assert.ok(clickAt > 0 && mobileAt > 0);
  assert.ok(clickAt < mobileAt, "click 监听必须在 IS_MOBILE return 之前");
});
