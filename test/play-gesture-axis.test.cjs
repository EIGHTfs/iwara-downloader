// 手势方向判定纯函数测试（decideGestureMode）
// 规则对齐 Lumigather-Android 的 decideDragAxis：两轴累计位移、先到阈值者胜出、平局判竖。
// 用 vm 加载 play-enhance.js 取全局函数（该文件是浏览器脚本，无 module.exports）。
const { makeLog, loggedTest } = require("./helpers/test-log.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const log = makeLog("play-gesture-axis");
const SRC = fs.readFileSync(path.join(__dirname, "..", "web", "play", "play-enhance.js"), "utf8");
const sandbox = { navigator: { userAgent: "" } };
vm.createContext(sandbox);
vm.runInContext(SRC, sandbox);
const decide = sandbox.decideGestureMode;
const THRESH = sandbox.GESTURE_THRESHOLD_PX;

loggedTest(log, "未到阈值：返回 null（仍是点击，不锁定方向）", async () => {
  assert.equal(decide(3, 5), null);
  assert.equal(decide(0, 0), null);
});

loggedTest(log, "上下量大 → 音量", async () => {
  assert.equal(decide(2, 20), "vol");
  assert.equal(decide(6, 12), "vol"); // 斜向但上下占优
});

loggedTest(log, "左右量大 → 进度", async () => {
  assert.equal(decide(20, 2), "seek");
  assert.equal(decide(12, 6), "seek");
});

loggedTest(log, "严格相等判横滑（沿用最初判定：|dy| > |dx| 才判音量）", async () => {
  assert.equal(decide(THRESH, THRESH), "seek");
  assert.equal(decide(-THRESH, THRESH), "seek");
  assert.equal(decide(THRESH, -THRESH), "seek");
});

loggedTest(log, "负方向按绝对值判", async () => {
  assert.equal(decide(2, -20), "vol");
  assert.equal(decide(-20, 2), "seek");
});

loggedTest(log, "正好等于阈值就判定（>= 而非 >）", async () => {
  assert.equal(decide(0, THRESH), "vol");
  assert.equal(decide(THRESH, 0), "seek");
});
