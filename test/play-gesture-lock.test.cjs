// test/play-gesture-lock.test.cjs —— 画面手势方向锁：判定一次、锁定后不可改
//
// 背景：横滑 seek 与竖滑音量共用画面区域。方向锁必须只有一处判定、阈值统一，
// 且一次手势内判定不可变（含多指、重复 pointerdown 都不能重置状态）。
// 本文件是源码契约测试（真实行为已用浏览器实测：横滑/竖滑/先竖后横/先横后竖/第二指）。
const { makeLog, loggedTest } = require("./helpers/test-log.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const log = makeLog("play-gesture-lock");
const SRC = fs.readFileSync(path.join(__dirname, "..", "web", "play", "play-enhance.js"), "utf8");

loggedTest(log, "方向锁阈值统一（横滑 seek 与竖滑音量共用同一常量）", async () => {
  assert.match(SRC, /var GESTURE_THRESHOLD_PX = \d+;/, "应有统一的手势阈值常量");
  assert.match(SRC, /var THRESH = GESTURE_THRESHOLD_PX;/, "竖滑模块必须使用统一阈值");
  // 横滑模块不再用旧的自有阈值（10）单独判定
  assert.doesNotMatch(SRC, /Math\.abs\(e\.clientX - ctx\.drag\.startX\) < 10\)/, "横滑模块不应再用旧阈值 10");
});

loggedTest(log, "横滑判定读取共享方向锁，不再自行判方向", async () => {
  // 横滑模块的 pointermove 必须先看 ctx.volSwipe.mode（竖滑模块判定的结果）
  const dragMoveStart = SRC.indexOf("player.addEventListener(\"pointermove\", function (e) {\n    if (!ctx.drag || ctx.drag.seeking) return;");
  assert.ok(dragMoveStart > 0, "应找到横滑模块的 pointermove 监听");
  const dragMoveBlock = SRC.slice(dragMoveStart, dragMoveStart + 900);
  assert.match(dragMoveBlock, /var mode = ctx\.volSwipe && ctx\.volSwipe\.mode;/, "横滑判定应读取共享方向锁");
  assert.match(dragMoveBlock, /if \(mode !== "seek"\) return;/, "非 seek 方向不得进入 seek");
  // 兜底判定只在未锁定时进行，锁定后不改写
  assert.match(dragMoveBlock, /if \(!mode\) \{[\s\S]*?if \(ctx\.volSwipe\) ctx\.volSwipe\.mode = mode;/, "仅在未锁定时写回共享方向锁");
});

loggedTest(log, "pointerdown 只忽略另一根指针：同指针新按下重置状态（pointerup 丢失残留不致卡死）", async () => {
  // 不能用「有状态就 return」的硬守卫：只要一次 pointerup 没送达（拖出画面松手、指针捕获失效），
  // 状态就残留，之后所有按下都被拦，方向锁永久卡在旧值（表现为只剩 seek、音量再也调不了）
  assert.doesNotMatch(SRC, /if \(ctx\.volSwipe\) return; \/\/ 手势进行中/, "竖滑模块不得用「有状态就 return」硬守卫");
  assert.doesNotMatch(SRC, /if \(ctx\.drag\) return; \/\/ 手势进行中/, "横滑模块不得用「有状态就 return」硬守卫");
  // 守卫按 pointerId 判断：只有另一根指针的按下才忽略
  assert.match(
    SRC,
    /if \(ctx\.volSwipe && ctx\.volSwipe\.pointerId !== undefined && e\.pointerId !== undefined && ctx\.volSwipe\.pointerId !== e\.pointerId\) return;/,
    "竖滑 pointerdown 守卫应按 pointerId 判断"
  );
  assert.match(
    SRC,
    /if \(ctx\.drag && ctx\.drag\.pointerId !== undefined && e\.pointerId !== undefined && ctx\.drag\.pointerId !== e\.pointerId\) return;/,
    "横滑 pointerdown 守卫应按 pointerId 判断"
  );
  // touch 通道（pointerdown 先于 touchstart 派发）：已有状态时不覆盖，避免把已锁定的方向清掉
  assert.match(SRC, /if \(ctx\.volSwipe\) return;\s*\n\s*var tc = e\.touches\[0\];/, "touchstart 不得覆盖 pointer 通道已建的状态");
});

loggedTest(log, "多指触摸：只认发起手势的那根指针", async () => {
  assert.match(SRC, /pointerId: e\.pointerId, startX: e\.clientX/, "横滑状态应记录 pointerId");
  assert.match(SRC, /ctx\.volSwipe = \{ pointerId: e\.pointerId,/, "竖滑状态应记录 pointerId");
  // 事件处理里逐处校验 pointerId（move/up/cancel/leave/onEnd）
  const pointerIdGuards = SRC.match(/pointerId !== undefined && e\.pointerId !== undefined/g) || [];
  assert.ok(pointerIdGuards.length >= 5, "应在 move/up/cancel/leave/onEnd 都校验 pointerId，当前 " + pointerIdGuards.length + " 处");
});
