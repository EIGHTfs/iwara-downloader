// 播放页逻辑（从 play.html 内联 script 抽出）
// 播放地址短链 /{id}、artplayer 实例、播放列表、封面切换
"use strict";

// ── 会话 cookie 兜底（2026-10-14）─────────────────────────────
// Cookie 按 host 隔离且不看端口：换访问地址（多网卡 IP / 主机名 / 异地组网）就带不上，
// 一遇 401 便跳登录页。服务端 extractToken() 支持 Authorization: Bearer，故补上本地 token。
// 本文件请求点很多（/api/index、/api/video-state、/api/like…），统一在此包装一次，避免逐个改。
(function wrapFetchForAuth() {
  const orig = window.fetch;
  if (typeof orig !== "function") return;
  window.fetch = function (input, init) {
    try {
      const url = typeof input === "string" ? input : (input && input.url) || "";
      const sameOrigin = url.startsWith("/") || url.startsWith(location.origin);
      if (sameOrigin && url.indexOf("/api/") !== -1) {
        let t = "";
        try { t = localStorage.getItem("auth-token") || ""; } catch (_) {}
        if (t) {
          init = Object.assign({}, init || {});
          init.headers = Object.assign({}, init.headers || {}, { Authorization: "Bearer " + t });
        }
      }
    } catch (_) { /* 兜底失败不影响原请求 */ }
    return orig.call(this, input, init);
  };
})();

// ═══ 播放地址：/{id} ═══
// 需求：地址栏应只显示短链形式 http://nas.local:28463/lwpDY67t95gnCK，而不是含 play.html#id= 的长链 http://nas.local:28463/play.html#id=lwpDY67t95gnCK
// 【原代码】#id= / ?id= / play.html#id=
// 【改为】pathname 第一段就是 id；旧链接 replaceState 成 /{id}。切视频 pushState，不整页刷新。
function getIdFromPath() {
  var m = (location.pathname || "").match(/^\/([A-Za-z0-9_-]{4,64})$/);
  return m ? m[1] : "";
}
function getIdFromHash() {
  var h = location.hash || "";
  var m = h.match(/[#&]id=([^&]*)/);
  return m ? decodeURIComponent(m[1]).trim() : "";
}
function getIdFromQuery() {
  var q = location.search || "";
  var m = q.match(/[?&]id=([^&]*)/);
  return m ? decodeURIComponent(m[1]).trim() : "";
}
function playUrl(vid) {
  return "/" + encodeURIComponent(vid);
}
function setPlayUrl(newId, replace) {
  if (!newId) return;
  var url = playUrl(newId);
  if (replace) history.replaceState(null, "", url);
  else if (location.pathname !== url) history.pushState(null, "", url);
}

// ═══ 页面状态 ═══
var id = getIdFromPath() || getIdFromHash() || getIdFromQuery();
var $ = function (s) { return document.querySelector(s); };
var PAGE_SIZE = 20;
var art = null;
var allVideos = [];
var displayedCount = 0;
var loadingVideo = false; // 防止并发加载
// 当前视频是否为边下边播（seek 限制监听里读取；原地换源后需同步更新）
var currentPartial = false;

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function dur(n) {
  n = Number(n) || 0;
  return Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
}
function themeColor() {
  return getComputedStyle(document.documentElement).getPropertyValue("--primary").trim() || "#2563eb";
}

// ═══ 主题切换按钮 ═══
function applyThemeBtn() {
  var night = document.documentElement.getAttribute("data-theme") === "night";
  var btn = $("#themeBtn");
  if (btn) {
    btn.innerHTML = window.playIcon(night ? "sun" : "moon");
    var label = night ? "切换到白天模式" : "切换到夜间模式";
    btn.setAttribute("aria-label", label);
    btn.title = label;
  }
}
function initTheme() {
  applyThemeBtn();
  var themeBtn = $("#themeBtn");
  if (themeBtn) {
    themeBtn.onclick = function () {
      var night = document.documentElement.getAttribute("data-theme") === "night";
      var next = night ? "day" : "night";
      if (next === "night") document.documentElement.setAttribute("data-theme", "night");
      else document.documentElement.removeAttribute("data-theme");
      // 主题键与 theme-init 同源：读 <html data-theme-key>（此前误写成 gbmd-theme，刷新后不生效）
      try { var themeKey = document.documentElement.getAttribute("data-theme-key"); if (themeKey) localStorage.setItem(themeKey, next); } catch (_) {}
      applyThemeBtn();
      if (window.__art) window.__art.theme = themeColor();
    };
  }
}

// ═══ 无 id → 取列表第一个（仅真的没带 ?id= 也没 #id=）═══
function initNoId() {
  fetch("/api/index").then(function (r) { return r.json(); }).then(function (j) {
    var map = (j && j.videos && typeof j.videos === "object") ? j.videos : {};
    var ids = Object.keys(map);
    if (!ids.length) { $("#title").textContent = "没有可播放的视频"; return; }
    ids.sort(function (a, b) {
      return String((map[b] || {}).createdAt || "").localeCompare(String((map[a] || {}).createdAt || ""));
    });
    location.replace("/" + encodeURIComponent(ids[0]));
  }).catch(function () { $("#title").textContent = "加载列表失败"; });
}

// 控制条图标（SVG，fill=currentColor 跟随按钮文字色）
// ═══ 控制条「上一个 / 下一个」按钮（Artplayer 无内置，用 controls.add 自加）═══
// 顺序与播放列表一致（sortedVideos）；列表首/尾不显示对应按钮，避免点了没反应
function navNeighbors() {
  var list = sortedVideos();
  var idx = -1;
  for (var i = 0; i < list.length; i++) { if (list[i].id === id) { idx = i; break; } }
  return { list: list, idx: idx };
}
function gotoAdjacent(delta) {
  var n = navNeighbors();
  if (n.idx < 0) return;
  var target = n.list[n.idx + delta];
  if (!target) return;
  setPlayUrl(target.id, false);
  loadVideo(target.id);
}
function addNavButtons(art) {
  var n = navNeighbors();
  if (n.idx > 0) {
    art.controls.add({
      name: "prev",
      position: "right",
      index: 9,
      html: window.playIcon("skip-back"),
      tooltip: "上一个视频",
      click: function () { gotoAdjacent(-1); }
    });
  }
  if (n.idx >= 0 && n.idx < n.list.length - 1) {
    art.controls.add({
      name: "next",
      position: "right",
      index: 10,
      html: window.playIcon("skip-forward"),
      tooltip: "下一个视频",
      click: function () { gotoAdjacent(1); }
    });
  }
}
// 画中画原地换源不重建播放器：按钮要按新位置重挂
function refreshNavButtons(art) {
  try { art.controls.remove("prev"); } catch (_) {}
  try { art.controls.remove("next"); } catch (_) {}
  addNavButtons(art);
}

// ═══ Media Session：系统媒体控件（画中画窗口 / 锁屏 / 媒体键）═══
// 原生画中画只把 <video> 放进小窗，页面控制条带不过去；Media Session 能让
// 系统级控件（上一首 / 下一首 / 播放暂停）映射到本页的切集与播放逻辑。
function setupMediaSession() {
  if (!("mediaSession" in navigator)) return;
  try { navigator.mediaSession.setActionHandler("previoustrack", function () { gotoAdjacent(-1); }); } catch (_) {}
  try { navigator.mediaSession.setActionHandler("nexttrack", function () { gotoAdjacent(1); }); } catch (_) {}
  try { navigator.mediaSession.setActionHandler("play", function () { if (art) art.play(); }); } catch (_) {}
  try { navigator.mediaSession.setActionHandler("pause", function () { if (art) art.pause(); }); } catch (_) {}
}
function updateMediaSession(info) {
  if (!("mediaSession" in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: (info && info.title) || id,
      artist: (info && info.author) || "",
      artwork: [{ src: thumbUrl(id), sizes: "512x512", type: "image/jpeg" }]
    });
  } catch (_) {}
}

// ═══ 初始化播放器（artplayer 实例）═══
// 控制条自动隐藏从默认 3 秒延长到 8 秒（太短容易误以为没有进度条）
if (typeof Artplayer !== "undefined") Artplayer.CONTROL_HIDE_TIME = 8000;
function artOptions(info, poster) {
  return {
    container: "#player",
    url: "/api/play?id=" + encodeURIComponent(id),
    type: (info.ext || "").replace(/^\./, "") || "mp4",
    poster: poster || "",
    theme: themeColor(),
    lang: "zh-cn",
    volume: 0.7,
    autoplay: true,
    muted: false,
    autoSize: false,
    autoMini: false,
    playbackRate: true,
    aspectRatio: true,
    screenshot: true,
    setting: true,
    hotkey: true,
    pip: true,
    fullscreen: true,
    fullscreenWeb: true,
    miniProgressBar: true,
    playsInline: true,
    mutex: true,
    fastForward: true,
    gesture: true,
    moreVideoAttr: { playsInline: true }
  };
}
function initPlayer(info, poster) {
  if (!info.hasFile) {
    $("#err").textContent = info.partial
      ? "正在下载中，已写入 0 字节，等几秒再刷新"
      : "没有可播放的视频文件";
    return;
  }
  if (art) { try { art.destroy(false); } catch (_) {} art = null; }
  art = new Artplayer(artOptions(info, poster));
  window.__art = art;
  try {
    if (art.video) { art.video.removeAttribute("crossorigin"); art.video.crossOrigin = null; }
  } catch (_) {}
  // ═══ 播放器交互增强（B 站式）：倍速按钮 + 桌面长按 3x 快进，实现见 play-enhance.js ═══
  // 失败不影响播放，增强是锦上添花
  try { if (typeof enhancePlayer === "function") enhancePlayer(art); } catch (_) {}
  // 控制条「上一个 / 下一个」按钮（按当前排序位置决定是否显示）
  try { addNavButtons(art); } catch (_) {}
  // ═══ 计划④：进度条图片预览（VTT 插件，ready 后注册——ArtPlayer 不支持初始化后改 thumbnails
  // 配置，插件化注册天然规避）。preview 生成未完成/无缩略图时 info.thumbVtt 为空，跳过不报错。═══
  try {
    if (info.thumbVtt && typeof artplayerPluginVttThumbnail === "function") {
      art.once("ready", function () {
        try {
          art.plugins.add(artplayerPluginVttThumbnail({ vtt: info.thumbVtt }));
          if (window.__artDebug) console.log("[thumb] vtt plugin registered", info.thumbVtt);
        } catch (_) {}
      });
    }
  } catch (_) {}
  art.on("error", function (err) {
    $("#err").textContent = (err && err.message) || "播放失败";
  });
  // 边下边播：进度条只覆盖已写入部分，拖过尾部会被拉回；提示与状态由 applyPartialNotice 维护
  // （原地换源时也要同步，所以 currentPartial 提到模块级）
  applyPartialNotice(info);
  art.on("video:seeking", function () {
    if (!currentPartial) return;
    var v = art.video;
    if (!v || !isFinite(v.duration) || v.duration <= 0) return;
    if (v.currentTime > v.duration - 0.25) v.currentTime = Math.max(0, v.duration - 0.5);
  });
  // 自动连播：播完自动播放下一个（当前排序顺序）；列表末尾播完停止
  art.on("video:ended", function () {
    if (!autoNext) return;
    var list = sortedVideos();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        if (i + 1 < list.length) {
          var next = list[i + 1];
          setPlayUrl(next.id, false);
          loadVideo(next.id);
        }
        break;
      }
    }
  });
}

// ═══ 画中画（PiP）切换：复用同一个 video 元素换源 ═══
// 为什么需要：切换视频若走 initPlayer 的 destroy + 重建，旧 video 元素被移出 DOM，
// 画中画窗口随之退出；而新 video 元素不会自动进入画中画（无用户手势时
// requestPictureInPicture() 会被浏览器拒绝）。复用同一 video 元素换源，小窗就能跟着切。
function isPipActive() {
  try {
    return !!(art && art.video && document.pictureInPictureElement === art.video);
  } catch (_) { return false; }
}

// 边下边播提示与状态：initPlayer 与原地换源共用
function applyPartialNotice(info) {
  currentPartial = !!(info && info.partial);
  $("#err").textContent = currentPartial
    ? "边下边播：进度条只到已写入部分，拖到后面会回到已缓存处。下完刷新看全片。"
    : "";
}

// 原地换源：不销毁播放器，复用当前 video 元素（画中画保持不中断）
function switchSourceInPlace(info) {
  var nextUrl = "/api/play?id=" + encodeURIComponent(id);
  try {
    art.poster = thumbUrl(id);
    art.type = (info.ext || "").replace(/^\./, "") || "mp4";
    // 缩略图插件按视频注册：先摘掉旧视频的，换源完成后再按新视频挂上
    // 缩略图插件按视频注册：先摘旧视频的。plugins.remove 只删 art.plugins[name]，
    // 控件 vtt-thumbnail 还在 → 新插件 controls.add 同名冲突抛错、新缩略图挂不上（旧图残留）
    try { art.plugins.remove("artplayerPluginVttThumbnail"); } catch (_) {}
    try { art.controls.remove("vtt-thumbnail"); } catch (_) {}
    applyPartialNotice(info);
    art.switchUrl(nextUrl).then(function () {
      if (info.thumbVtt && typeof artplayerPluginVttThumbnail === "function") {
        try { art.plugins.add(artplayerPluginVttThumbnail({ vtt: info.thumbVtt })); } catch (_) {}
      }
      // 播完时播放器处于暂停态，switchUrl 内部不会自动续播，这里显式开播
      try { art.play(); } catch (_) {}
      // 原地换源不重建播放器：上一/下一按钮按新位置重挂
      try { refreshNavButtons(art); } catch (_) {}
    }).catch(function () {
      initPlayer(info, thumbUrl(id)); // 换源失败回退到重建
    });
  } catch (_) {
    initPlayer(info, thumbUrl(id));
  }
}

// ═══ 播放列表模块（排序/分组/自动连播/持久化）见 play-list.js ═══

// 2026-09-04：播放封面 URL 稳定，不再加 Date.now()。
// 【原代码】thumbUrl / refreshCurrentThumb 每次 &t=时间戳，强迫浏览器丢掉上一张。
// 【改为】播放时刷新封面变错；刷新后恢复——查明根因
// 【思路】&t= 本意防缓存，结果把 play-info 刚覆盖的错图立刻显示；F5 无 t 又变回旧图。各页只用 /api/thumb?id=
function thumbUrl(vid) {
  return "/api/thumb?id=" + encodeURIComponent(vid);
}

function bindPlaylistThumbRetry(img, vid) {
  var url = thumbUrl(vid);
  img.onerror = function () {
    var n = Number(this.dataset.try || 0) + 1;
    this.dataset.try = String(n);
    var el = this;
    var wait = n < 8 ? 400 * n : 2000;
    setTimeout(function () {
      el.style.visibility = "visible";
      el.style.display = "";
      el.src = url + "&r=" + Date.now();
    }, wait);
  };
  img.onload = function () {
    this.style.visibility = "visible";
    this.style.display = "";
    this.dataset.try = "0";
  };
}

// 播放列表渲染（分组/折叠/工具条）函数见 play-list.js

// 刷新当前视频的封面缩略图（列表里的 + poster）
function refreshCurrentThumb() {
  // 2026-09-04：换 src 前清 hidden。修复刷新后封面丢失
  // 【原代码】onerror 设 visibility=hidden，refreshCurrentThumb 只改 src，hidden 不恢复。
  // 【思路】第一次 404/304 空图把图藏死后，即使后面 JPEG 200 也看不见。
  var activeImg = document.querySelector(".playlist-item.active .thumb[data-vid]");
  var url = thumbUrl(id);
  if (activeImg) {
    activeImg.style.visibility = "visible";
    if (activeImg.src.indexOf(url) < 0) activeImg.src = url;
  }
  if (art) art.poster = url;
}

function bindLazyLoad() {
  var list = $("#playlist");
  var more = $("#loadingMore");
  more.onclick = function () { renderPlaylist(false); };
  list.addEventListener("scroll", function () {
    if (displayedCount >= allVideos.length) return;
    if (list.scrollTop + list.clientHeight >= list.scrollHeight - 40) renderPlaylist(false);
  });
}

// ═══ 播放信息渲染（标题/作者/标签/元信息共用）═══
function renderVideoMeta(j) {
  document.title = (j.title || id) + " · 本地播放";
  $("#title").textContent = j.title || id;
  renderAuthor(j);
  refreshVideoState(id); // 拉官方/本地 liked/following 状态，点亮收藏/关注按钮
  var tags = Array.isArray(j.tags) ? j.tags : [];
  $("#tags").innerHTML = tags.map(function (t) { return "<span>" + esc(t.id || t) + "</span>"; }).join("");
  var extra = [];
  if (j.duration) extra.push("时长 " + dur(j.duration));
  if (j.createdAt) extra.push("上传 " + String(j.createdAt).slice(0, 10));
  extra.push("id " + id);
  $("#extra").textContent = extra.join(" · ");
}
function renderAuthor(j) {
  j = j || {};
  var name = esc(j.name || j.username || "");
  var link = j.username
    ? '<a href="https://www.iwara.tv/profile/' + encodeURIComponent(j.username) + '" target="_blank" rel="noopener">' + name + '</a>'
    : name;
  var img = "";
  if (j.avatar && /^\/avatar\/[0-9a-f-]+\/[0-9a-f-]+\.jpg$/i.test(j.avatar)) {
    img = '<img class="author-avatar" src="' + esc(j.avatar) + '" alt="" width="28" height="28" onerror="this.style.display=\'none\'">';
  }
  $("#author").innerHTML = img + link;
}

// ── 播放页「收藏 / 关注」按钮 ──
// 状态来源：GET /api/video-state（官方详情 liked/following + 本地 like_state 兜底），
// ═══ 播放页「收藏 / 关注」按钮 ═══
// 点击是真实调用官方接口（POST like/follow），必须限制频率防误点轰炸：
// 每次点击后冷却 3 秒（成功/失败都冷却），期间按钮禁用。
var STATE_BTN_COOLDOWN_MS = 3000;
var _stateBtnCooldowns = {}; // btn id -> timer

function stateBtnCooldown(btn) {
  if (!btn || !btn.id) return;
  btn.disabled = true;
  var timer = _stateBtnCooldowns[btn.id];
  if (timer) clearTimeout(timer);
  _stateBtnCooldowns[btn.id] = setTimeout(function () {
    _stateBtnCooldowns[btn.id] = null;
    btn.disabled = false;
  }, STATE_BTN_COOLDOWN_MS);
}

// 点击后分别 POST /api/like、/api/follow 并即时翻转按钮态（不用等轮询）。
var likeBtn = null, followBtn = null;

function setStateBtn(btn, on, labelOn) {
  if (!btn) return;
  btn.dataset.on = on ? "true" : "false";
  btn.classList.toggle("on", on);
  btn.innerHTML = on ? labelOn : (btn.dataset.off || "");
}

function refreshVideoState(vid) {
  likeBtn = likeBtn || $("#likeBtn");
  followBtn = followBtn || $("#followBtn");
  fetch("/api/video-state?id=" + encodeURIComponent(vid), { credentials: "same-origin" })
    .then(function (r) { return r.json(); })
    .then(function (j) {
      if (!j) return;
      setStateBtn(likeBtn, !!j.liked, window.playIcon("heart") + " 已点赞");
      setStateBtn(followBtn, !!j.following, window.playIcon("check") + " 已关注");
      // 记住 authorId：关注按钮用它；video-state 失败时无法关注也不误导
      if (j.authorId) followBtn && (followBtn.dataset.authorId = j.authorId);
    })
    .catch(function () {});
}

// 状态按钮点击：已开启 → DELETE 取消（取消点赞/取关），未开启 → POST 开启（点赞/关注）。
// 依据 btn.dataset.on 判断当前态，点一下翻转一次，由后端返回结果决定最终显示。
function bindStateButtons() {
  likeBtn = $("#likeBtn");
  followBtn = $("#followBtn");
  if (likeBtn) {
    likeBtn.dataset.off = window.playIcon("heart") + " 点赞";
    likeBtn.addEventListener("click", function () {
      var btn = likeBtn;
      if (btn.disabled) return;
      var on = btn.dataset.on === "true";
      stateBtnCooldown(btn); // 冷却期内不可再点（真实官方接口，防误点轰炸）
      var p = on
        ? fetch("/api/like?id=" + encodeURIComponent(id), { method: "DELETE", credentials: "same-origin" })
        : fetch("/api/like", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: id })
          });
      p.then(function (r) { return r.json(); })
        .then(function (j) {
          if (j && j.ok) setStateBtn(btn, !on, window.playIcon("heart") + " 已点赞");
          else if (window.showFeedback) showFeedback((j && j.error) || (on ? "取消点赞失败" : "点赞失败"), "err");
        })
        .catch(function () {});
    });
  }
  if (followBtn) {
    followBtn.dataset.off = "+ 关注";
    followBtn.addEventListener("click", function () {
      var btn = followBtn;
      if (btn.disabled) return;
      var userId = btn.dataset.authorId || "";
      if (!userId) { if (window.showFeedback) showFeedback("暂未取得作者 id，无法关注", "err"); return; }
      var on = btn.dataset.on === "true";
      stateBtnCooldown(btn); // 冷却期内不可再点（真实官方接口，防误点轰炸）
      var p = on
        ? fetch("/api/follow?userId=" + encodeURIComponent(userId), { method: "DELETE", credentials: "same-origin" })
        : fetch("/api/follow", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: userId })
          });
      p.then(function (r) { return r.json(); })
        .then(function (j) {
          if (j && j.ok) setStateBtn(btn, !on, window.playIcon("check") + " 已关注");
          else if (window.showFeedback) showFeedback((j && j.error) || (on ? "取关失败" : "关注失败"), "err");
        })
        .catch(function () {});
    });
  }
}

// ═══ 切换视频：拉取 play-info 并更新播放器/页面 ═══
function loadVideo(newId) {
  if (!newId || loadingVideo) return;
  loadingVideo = true;
  id = newId;
  // 清空旧状态
  $("#title").textContent = "加载中…";
  $("#author").textContent = "";
  $("#tags").innerHTML = "";
  $("#extra").textContent = "";
  $("#err").textContent = "";
  // 更新 active 状态
  var items = document.querySelectorAll(".playlist-item");
  for (var i = 0; i < items.length; i++) {
    var img = items[i].querySelector(".thumb[data-vid]");
    var vid = img ? img.getAttribute("data-vid") : "";
    items[i].className = "playlist-item" + (vid === id ? " active" : "");
  }

  fetch("/api/play-info?id=" + encodeURIComponent(id))
    .then(function (r) { return r.json(); })
    .then(function (j) {
      loadingVideo = false;
      if (!j) return;
      if (!j.ok) throw new Error(j.error || "读取失败");
      renderVideoMeta(j);
      updateMediaSession(j); // 系统媒体控件显示当前视频信息
      // 画中画激活时原地换源（复用当前 video 元素）：销毁重建会移除旧 video，小窗随之退出
      if (isPipActive() && j.hasFile) switchSourceInPlace(j);
      else initPlayer(j, thumbUrl(id));
      // 【原代码】setTimeout(refreshCurrentThumb, 500/2000) 等抽帧后强刷。
      // 【改为】已有封面不覆盖，不必强刷。
    })
    .catch(function (e) {
      loadingVideo = false;
      $("#title").textContent = "无法播放";
      $("#err").textContent = e.message || String(e);
    });
}

// ═══ 首次启动：并行加载 play-info 和索引、前进后退、退出清理 ═══
function initPage() {
  initTheme();
  initPlayTools();
  setupMediaSession(); // 系统媒体控件（画中画窗口 / 锁屏 / 媒体键）
  bindStateButtons(); // 播放页「收藏 / 关注」按钮
  // 前进/后退：/{id}
  window.addEventListener("popstate", function () {
    var newId = getIdFromPath() || getIdFromHash() || getIdFromQuery();
    if (newId && newId !== id) loadVideo(newId);
  });

  // 并行加载 play-info 和 index
  var playInfoDone = false;
  var indexDone = false;
  function tryInit() {
    if (playInfoDone && indexDone) bindLazyLoad();
  }

  fetch("/api/play-info?id=" + encodeURIComponent(id))
    .then(function (r) { return r.json(); })
    .then(function (j) {
      if (!j) return;
      if (!j.ok) throw new Error(j.error || "读取失败");
      renderVideoMeta(j);
      updateMediaSession(j);
      initPlayer(j, thumbUrl(id));
      playInfoDone = true;
      tryInit();
    })
    .catch(function (e) {
      $("#title").textContent = "无法播放";
      $("#err").textContent = e.message || String(e);
      playInfoDone = true;
      tryInit();
    });

  fetch("/api/index").then(function (r) { return r.json(); }).then(function (j) {
    if (!j || !j.ok) return;
    allVideos = catalogVideos(j);
    renderPlaylist(true);
    indexDone = true;
    tryInit();
  }).catch(function () {
    $("#playlist").innerHTML = '<div class="sidebar-empty">播放列表加载失败</div>';
    indexDone = true;
    tryInit();
  });

  window.addEventListener("beforeunload", function () {
    if (art) { try { art.destroy(false); } catch (_) {} }
  });
}

// 启动分支：无 id → 跳到列表第一个；否则正常初始化页面
if (id && location.pathname !== playUrl(id)) setPlayUrl(id, true);
if (!id) initNoId();
else initPage();
