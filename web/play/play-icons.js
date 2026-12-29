// 播放页专用图标（play.html 不加载主应用 bundle，故这里单独放一份最小图标表）。
// 风格与主应用 web/shared/src/icons.ts 一致：24 视窗 / 线性描边 1.8 / 圆头端点 / currentColor。
// 只放播放页用到的几个；路径改了要同步 shared/src/icons.ts 的同名图标。
(function () {
  "use strict";
  var PATHS = {
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    heart: '<path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 1 0-7.1 7.1L12 21l8.8-8.3a5 5 0 0 0 0-7.1Z"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "skip-back": '<path d="M19 5l-10 7 10 7V5Z"/><path d="M5 5v14"/>',
    "skip-forward": '<path d="M5 5l10 7-10 7V5Z"/><path d="M19 5v14"/>',
  };
  window.playIcon = function (name) {
    var body = PATHS[name] || "";
    return '<svg class="ic" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + "</svg>";
  };
  // 静态 HTML 的 <span data-icon="…"> 占位在 DOM 就绪后填图标
  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-icon]").forEach(function (el) {
      el.innerHTML = window.playIcon(el.getAttribute("data-icon"));
    });
  });
})();
