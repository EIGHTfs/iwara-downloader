// test/play-pip-switch.test.cjs —— 画中画（PiP）下自动连播时，小窗要跟着切到下一个视频
//
// 根因：切换视频走 initPlayer 的 destroy + 重建，旧 <video> 被移出 DOM → 画中画窗口退出；
// 新 <video> 不会自动进入画中画（无用户手势时 requestPictureInPicture() 会被浏览器拒绝）。
// 修复：PiP 激活时原地换源（Artplayer switchUrl 复用同一 video 元素），小窗自然跟随。
// 本测试是源码契约测试（play-app.js 无模块导出，且行为依赖真实浏览器 PiP 环境）：
// 断言关键分支与调用顺序在，防后续改动把这条路径删掉或改回 destroy。
const { makeLog, loggedTest } = require("./helpers/test-log.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const log = makeLog("play-pip-switch");
const SRC = fs.readFileSync(path.join(__dirname, "..", "web", "play", "play-app.js"), "utf8");

loggedTest(log, "PiP 激活时切换视频走原地换源（switchUrl），不销毁重建播放器", async () => {
  assert.match(SRC, /function isPipActive\(\)/, "应有 isPipActive 判定函数");
  assert.match(SRC, /document\.pictureInPictureElement === art\.video/, "PiP 判定必须比对 document.pictureInPictureElement 与当前 video");
  assert.match(SRC, /function switchSourceInPlace\(info\)/, "应有原地换源函数");
  assert.match(SRC, /art\.switchUrl\(nextUrl\)/, "原地换源必须调用 Artplayer switchUrl（复用同一 video 元素）");
  // loadVideo 的分支：PiP + 有文件 → 原地换源；否则仍走 initPlayer
  assert.match(SRC, /if \(isPipActive\(\) && j\.hasFile\) switchSourceInPlace\(j\);/, "loadVideo 应有 PiP 分支");
  assert.match(SRC, /else initPlayer\(j, thumbUrl\(id\)\);/, "非 PiP 场景仍走 initPlayer 重建");
});

loggedTest(log, "原地换源：先摘旧缩略图插件 → 换源 → 按新视频重挂插件并开播", async () => {
  const removeAt = SRC.indexOf('art.plugins.remove("artplayerPluginVttThumbnail")');
  const switchAt = SRC.indexOf("art.switchUrl(nextUrl)");
  // 从 switchUrl 之后找：initPlayer 里也有同样的注册语句，直接 indexOf 会命中更早那处
  const addAt = switchAt > 0
    ? SRC.indexOf("art.plugins.add(artplayerPluginVttThumbnail({ vtt: info.thumbVtt }))", switchAt)
    : -1;
  assert.ok(removeAt > 0, "换源前应摘掉旧视频的缩略图插件");
  assert.ok(switchAt > 0, "应调用 switchUrl");
  assert.ok(addAt > 0, "换源后应按新视频重新注册缩略图插件");
  assert.ok(removeAt < switchAt, "先摘旧插件再换源");
  assert.ok(switchAt < addAt, "换源完成后再挂新插件");
  // 播完时播放器处于暂停态，switchUrl 内部不自动续播，必须显式开播
  assert.match(SRC, /try \{ art\.play\(\); \} catch \(_\) \{\}/, "换源后应显式 art.play()");
  // 换源失败回退到重建，不能静默停在旧视频
  assert.match(SRC, /\.catch\(function \(\) \{\s*\n\s*initPlayer\(info, thumbUrl\(id\)\);/, "switchUrl 失败应回退 initPlayer");
});

loggedTest(log, "边下边播状态在换源后同步（seeking 限制按 currentPartial 守卫）", async () => {
  assert.match(SRC, /var currentPartial = false;/, "应有模块级 currentPartial 状态");
  assert.match(SRC, /function applyPartialNotice\(info\)/, "应有边下边播提示同步函数");
  assert.match(SRC, /if \(!currentPartial\) return;/, "seeking 监听必须按 currentPartial 守卫，避免旧视频的边下边播限制误伤新视频");
  // 原地换源分支里也要调用 applyPartialNotice，否则换到完整文件后提示与限制残留
  const fnStart = SRC.indexOf("function switchSourceInPlace");
  const fnEnd = SRC.indexOf("\n}", fnStart);
  assert.ok(SRC.slice(fnStart, fnEnd).includes("applyPartialNotice(info)"), "原地换源必须同步边下边播状态");
});
