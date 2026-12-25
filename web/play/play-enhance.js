// 播放器交互增强（B 站式）：倍速按钮 + 长按 3x 快进 + 画面左右拖动 scrub seek + 长按抑制设置菜单
// 从 play-app.js 的 initPlayer 拆分而来（play-app.js 超 400 行按职责拆分）；
// initPlayer 创建 artplayer 实例后调用 enhancePlayer(art)。
// 移动端长按倍速走 ArtPlayer 官方 fastForward（artOptions 里 fastForward: true），不在此实现。
"use strict";

var SPEEDS = [1, 1.25, 1.5, 2, 3];
var IS_MOBILE = /Mobi|Android|iPhone|iPad|iPod|HarmonyOS/i.test(navigator.userAgent || "");
// 手势方向锁阈值：位移超过它才判定方向（区分「点」与「滑」）；横滑 seek 与竖滑音量共用同一阈值
var GESTURE_THRESHOLD_PX = 12;

// 手势方向判定（横滑 seek 与竖滑音量共用）：按两轴「累计位移」决定本次手势归谁。
// 规则沿用最初的判定：|dy| > |dx| 判音量（vol），否则判进度（seek）——相等时归 seek。
// 返回 null 表示还没到阈值（仍是「点」）；调用方拿到结果后锁定，全程不再改。
function decideGestureMode(totalDx, totalDy) {
  var horizontal = Math.abs(totalDx);
  var vertical = Math.abs(totalDy);
  if (Math.max(horizontal, vertical) < GESTURE_THRESHOLD_PX) return null;
  return vertical > horizontal ? "vol" : "seek";
}

function speedBtnHtml(v) {
  return '<span class="art-speed-btn" style="font-size:12px;font-weight:700;letter-spacing:.5px;min-width:34px;text-align:center">' + v + 'x</span>';
}
function currentSpeedIndex(art) {
  var idx = SPEEDS.indexOf(art.playbackRate || 1);
  return idx === -1 ? 0 : idx;
}
function syncSpeedBtn(art) {
  var el = document.querySelector(".art-control .art-speed-btn");
  if (el) el.textContent = (art.playbackRate || 1) + "x";
}

function enhancePlayer(art) {
  if (!art) return;
  // 交互共享状态（每次 enhancePlayer 独立一份，旧实例 destroy 后随闭包释放）
  var ctx = {
    tapArmed: false, suppressTapClick: false,
    holdTimer: null, holdOn: false, holdBase: 1, suppressClick: false,
    drag: null, suppressCtxMenu: false, ctxClearTimer: null,
    volSwipe: null, gesture: null
  };
  initSpeedButton(art);
  initTapToPlay(art, ctx);
  initCtxSuppress(art, ctx);
  initVideoGestures(art, ctx); // 画面手势统一状态机（横滑 seek + 竖滑音量，方向锁定）
  initProgressTouch(art);    // 进度条触摸滑动 seek（官方只有桌面 mouse 拖动，触屏滑动补 pointer 通道）
  // 捕获阶段拦截长按结束/拖动后的 click，防止内核「单击暂停」在松手时误触发（移动端也要）
  art.template.$player.addEventListener("click", function (e) {
    if (ctx.suppressClick) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  if (IS_MOBILE) return; // 移动端：长按快进走官方 fastForward（触摸长按与自绘长按避免双份冲突）
  initHoldFastForward(art, ctx);
}

// 1) 控制条右上角倍速按钮：循环切换 1 → 1.25 → 1.5 → 2 → 3 → 1
function initSpeedButton(art) {
  art.controls.add({
    name: "speed",
    position: "right",
    index: 20,
    html: speedBtnHtml(1),
    tooltip: "倍速",
    click: function () {
      var next = SPEEDS[(currentSpeedIndex(art) + 1) % SPEEDS.length];
      art.playbackRate = next;
      art.notice.show = "倍速 " + next + "x";
      syncSpeedBtn(art);
    }
  });
  // 设置面板/快捷键改速时按钮文字也要同步
  art.on("video:ratechange", function () { syncSpeedBtn(art); });
  art.on("video:play", function () { syncSpeedBtn(art); });
}

// 2) autoplay 被浏览器拦截（有声自动播放策略）时：首次点画面立即开始播放
//    自动播放失败约 1 秒后仍处于暂停 → 武装「点击即播」；按下瞬间 play()，并把这个
//    click 拦下来（否则刚 play 又被内核「单击暂停」停掉）。与长按互斥：长按要求播放中。
function initTapToPlay(art, ctx) {
  setTimeout(function () {
    if (art.video && art.video.paused && !art.playing) ctx.tapArmed = true;
  }, 800);
  art.template.$player.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    var t = e.target;
    if (t && t.closest && t.closest(".art-bottom")) return;
    if (ctx.tapArmed && art.video && art.video.paused && !art.playing) {
      ctx.tapArmed = false;
      ctx.suppressTapClick = true;
      setTimeout(function () { ctx.suppressTapClick = false; }, 80);
      art.play();
    }
  }, true);
  art.template.$player.addEventListener("click", function (e) {
    if (ctx.suppressTapClick) { e.stopPropagation(); e.preventDefault(); }
  }, true);
}

// 3) 长按画面抑制浏览器 contextmenu（ArtPlayer 的右键「播放速度/画面比例/统计信息」面板
//    由 contextmenu 事件触发；移动端长按/桌面左键长按结束会误弹，按住期间拦截它。
//    右键（button=2）不在此列：pointerdown 的 button!==0 分支已放行右键，菜单保留）
function initCtxSuppress(art, ctx) {
  art.template.$player.addEventListener("contextmenu", function (e) {
    if (ctx.suppressCtxMenu) {
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation(); // 阻断同节点 ArtPlayer 的弹面板
    }
  }, true);
  // 按住结束后延迟解除抑制（长按松开瞬间仍可能触发 contextmenu）
  art.template.$player.addEventListener("pointerup", function () {
    if (ctx.ctxClearTimer) clearTimeout(ctx.ctxClearTimer);
    ctx.ctxClearTimer = setTimeout(function () { ctx.suppressCtxMenu = false; }, 250);
  });
  art.template.$player.addEventListener("pointercancel", function () {
    if (ctx.ctxClearTimer) clearTimeout(ctx.ctxClearTimer);
    ctx.ctxClearTimer = setTimeout(function () { ctx.suppressCtxMenu = false; }, 250);
  });
}

// 4a) 桌面长按画面 600ms → 3x 快进（官方 fastForward 仅移动端生效，桌面端自定义实现）
function initHoldFastForward(art, ctx) {
  art.template.$player.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    var t = e.target;
    if (t && t.closest && t.closest(".art-bottom")) return; // 控制条/进度条区域不触发
    if (art.isLock) return;
    if (!art.playing || art.paused) return;
    ctx.holdBase = art.playbackRate || 1;
    ctx.holdTimer = setTimeout(function () {
      ctx.holdOn = true;
      art.playbackRate = 3;
      art.notice.show = "3x 快进中，松开恢复";
      syncSpeedBtn(art);
    }, 600);
  });
  function clearHold() {
    if (ctx.holdTimer) { clearTimeout(ctx.holdTimer); ctx.holdTimer = null; }
    if (ctx.holdOn) {
      ctx.holdOn = false;
      ctx.suppressClick = true;
      setTimeout(function () { ctx.suppressClick = false; }, 80);
      art.playbackRate = ctx.holdBase;
      art.notice.show = "";
      syncSpeedBtn(art);
    }
  }
  ctx.clearHold = clearHold; // 暴露给 initDragSeek：进入拖动时取消长按计时，避免拖动期间误触发 3x
  document.addEventListener("pointerup", clearHold);
  document.addEventListener("pointercancel", clearHold);
  art.template.$player.addEventListener("pointerleave", clearHold);
}

// 4b) 按住画面左右拖动 → 画面 scrub seek（拖动中进度条/时间实时跟随，画面实时跳帧，1s 最小单位）
//     用户语义：拖动画面时「拖的进度条时间跟着变」——不是松手才跳。实现：
//       - 拖动中按位移实时计算目标时间并取整到整秒（1s 最小单位），实时 art.currentTime 赋值
//         → ArtPlayer 内部自动更新进度条/时间显示，画面 seek 到目标帧（画面实时变动）；
//       - 播放中拖动先暂停（避免连续 seek 触发缓冲抖动），松手恢复播放（若原本在播）；
//       - 方向判定：|dx|>|dy| 才进入 seek（竖滑交给 initVolumeSwipe），12px 阈值防误触。
//     pointer 捕获保证拖出画面后 pointermove/up 仍派发给画面；document 级跟随持续更新。
//     触摸屏也适用：touch-action:none 让触摸拖动不被浏览器滚动接管（否则 pointermove 被吞、拖不动）。
// 统一画面手势：方向锁定 + 横滑 seek + 竖滑音量 + 点击/拖动区分
function initVideoGestures(art, ctx) {
  var player = art.template.$player;
  if (!player) return;

  // 关键：触摸拖动不被浏览器滚动接管
  player.style.touchAction = "none";
  if (art.template.$video) art.template.$video.style.touchAction = "none";

  function isBottomArea(target) {
    return !!(target && target.closest && target.closest(".art-bottom"));
  }

  function calcSeekSec(g, clientX) {
    var width = g.width || player.clientWidth || 1;
    var duration = g.duration || 0;
    var dx = clientX - g.startX;
    var t = g.startTime + (dx / width) * duration;
    t = Math.min(Math.max(t, 0), Math.max(duration - 0.1, 0));
    return Math.max(0, Math.round(t)); // 1s 最小单位
  }

  function onPointerDown(e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (isBottomArea(e.target)) return;
    if (art.isLock) return;

    // 只忽略多指的第二根手指；主指针按下永远重置，绝不被旧残留卡住
    if (e.isPrimary === false && ctx.gesture) return;

    var dur = art.duration || 0;
    ctx.gesture = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: art.currentTime || 0,
      duration: dur,
      width: player.clientWidth || 1,
      height: player.clientHeight || 1,
      baseVol: (art.video && art.video.volume !== undefined)
        ? art.video.volume
        : (art.volume || 0.7),
      mode: null,       // null | "vol" | "seek"
      moved: false,
      seeking: false,
      wasPlaying: false,
      lastSec: -1
    };

    ctx.suppressCtxMenu = true;
    try {
      if (e.target && e.target.setPointerCapture) {
        e.target.setPointerCapture(e.pointerId);
      }
    } catch (_) {}
  }

  function onPointerMove(e) {
    var g = ctx.gesture;
    if (!g) return;
    if (g.pointerId !== e.pointerId) return;

    var dx = e.clientX - g.startX;
    var dy = e.clientY - g.startY;
    var ax = Math.abs(dx);
    var ay = Math.abs(dy);

    // 方向还没锁定：按两轴累计位移判定
    if (!g.mode) {
      if (ax > 4 || ay > 4) {
        if (ctx.clearHold) ctx.clearHold();
      }
      var decided = decideGestureMode(dx, dy); // 12px 阈值；|dy|>|dx| 音量，否则进度
      if (!decided) return;

      g.mode = decided;
      g.moved = true;
      if (ctx.clearHold) ctx.clearHold();
      ctx.tapArmed = false;
    }

    if (g.mode === "vol") {
      if (e.cancelable) e.preventDefault();
      if (!art.video) return;
      var delta = -dy / (g.height / 2 || 100);
      var v = Math.min(Math.max(g.baseVol + delta, 0), 1);
      art.video.volume = v;
      art.volume = v;
      if (v > 0 && art.video.muted) art.video.muted = false;
      art.notice.show = "音量 " + Math.round(v * 100) + "%";
    } else if (g.mode === "seek") {
      if (e.cancelable) e.preventDefault();
      if (!art.video || !g.duration) return;

      if (!g.seeking) {
        g.seeking = true;
        g.wasPlaying = !art.video.paused;
        if (g.wasPlaying && !art.video.paused) art.pause();
      }

      var sec = calcSeekSec(g, e.clientX);
      if (sec !== g.lastSec) {
        g.lastSec = sec;
        art.currentTime = sec;
      }
    }
  }

  function endGesture(e) {
    var g = ctx.gesture;
    if (!g) return;
    if (e && e.pointerId !== undefined && g.pointerId !== undefined &&
        e.pointerId !== g.pointerId) {
      return;
    }

    if (g.mode === "seek" && g.seeking && art.video) {
      var sec = calcSeekSec(g, e && e.clientX !== undefined ? e.clientX : g.startX);
      art.currentTime = sec;
      if (g.wasPlaying && art.video.paused) {
        try { art.play(); } catch (_) {}
      }
    }

    // 只要发生过拖动/滑音，抑制松手后的误触 click
    if (g.moved) {
      ctx.suppressClick = true;
      setTimeout(function () { ctx.suppressClick = false; }, 80);
    }

    ctx.gesture = null;
  }

  player.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("pointermove", onPointerMove);
  document.addEventListener("pointerup", endGesture);
  document.addEventListener("pointercancel", endGesture);

  // 兜底清状态：切后台、失焦、touchcancel 永不残留
  window.addEventListener("blur", function () { ctx.gesture = null; });
  player.addEventListener("touchcancel", function () { ctx.gesture = null; }, { passive: true });

  art.on("destroy", function () {
    ctx.gesture = null;
    player.removeEventListener("pointerdown", onPointerDown);
    document.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("pointerup", endGesture);
    document.removeEventListener("pointercancel", endGesture);
  });
}

function initProgressTouch(art) {
  var bar = art.template.$progress;
  if (!bar) return;
  bar.style.touchAction = "none"; // 关键：触摸滑动不被页面滚动/pointercancel 吞掉
  var dragging = false;
  function seekByX(clientX) {
    if (!art.video || !art.duration) return;
    var rect = bar.getBoundingClientRect();
    var ratio = Math.min(Math.max((clientX - rect.left) / (rect.width || 1), 0), 1);
    art.currentTime = ratio * art.duration;
  }
  bar.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse") return; // 鼠标交给官方 mousedown 拖动
    dragging = true;
    try { if (bar.setPointerCapture) bar.setPointerCapture(e.pointerId); } catch (_) {}
    seekByX(e.clientX); // 按下即跳（与官方点击 seek 一致）
  });
  bar.addEventListener("pointermove", function (e) {
    if (!dragging || e.pointerType === "mouse") return;
    seekByX(e.clientX);
  });
  function endDrag(e) {
    if (dragging && e && e.pointerType !== "mouse") dragging = false;
  }
  bar.addEventListener("pointerup", endDrag);
  bar.addEventListener("pointercancel", endDrag);
  art.on("destroy", function () {
    bar.style.touchAction = "";
  });
}