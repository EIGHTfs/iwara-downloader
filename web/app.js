/* 本文件由 scripts/build-web.mjs 从 web/src/ 生成，请勿手改。 */
var IwaraWeb = (() => {
  // web/shared/src/api.ts
  var AUTH_TOKEN_KEY = "auth-token";
  function readAuthToken() {
    try {
      return localStorage.getItem(AUTH_TOKEN_KEY) || "";
    } catch (_) {
      return "";
    }
  }
  function saveAuthToken(t) {
    try {
      t ? localStorage.setItem(AUTH_TOKEN_KEY, t) : localStorage.removeItem(AUTH_TOKEN_KEY);
    } catch (_) {
    }
  }
  function withAuth(opts) {
    const o = Object.assign({}, opts || {});
    const t = readAuthToken();
    if (t) o.headers = Object.assign({}, o.headers || {}, { Authorization: "Bearer " + t });
    return o;
  }
  function okBody(r) {
    return r;
  }
  async function api(path, method = "GET", body) {
    const opts = { method, headers: {}, credentials: "same-origin" };
    if (body !== void 0) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    const r = await fetch(path, withAuth(opts));
    if (r.status === 401) {
      location.href = "/login.html";
      throw new Error("未登录");
    }
    return r.json();
  }
  (function wrapFetchForAuth() {
    const orig = window.fetch;
    if (typeof orig !== "function") return;
    window.fetch = function(input, init) {
      try {
        const url = typeof input === "string" ? input : input && input.url || "";
        const sameOrigin = url.startsWith("/") || url.startsWith(location.origin);
        if (sameOrigin && url.indexOf("/api/") !== -1) {
          const t = readAuthToken();
          if (t) {
            init = Object.assign({}, init || {});
            init.headers = Object.assign({}, init.headers || {}, { Authorization: "Bearer " + t });
          }
        }
      } catch (_) {
      }
      return orig.call(this, input, init);
    };
  })();

  // web/shared/src/state.ts
  var settings = null;
  var searchResults = [];
  var searchPollTimer = null;
  var taskPollTimer = null;
  var _toastTimer = null;
  var brand = null;
  function setSettings(value) {
    settings = value;
  }
  function setSearchResults(value) {
    searchResults = value;
  }
  function setSearchPollTimer(value) {
    searchPollTimer = value;
  }
  function setTaskPollTimer(value) {
    taskPollTimer = value;
  }
  function setToastTimer(value) {
    _toastTimer = value;
  }
  function setBrand(value) {
    brand = value;
  }

  // web/shared/src/utils.ts
  var $ = (sel) => document.querySelector(sel);
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function setStatus(el, msg, type = "") {
    if (!el) return;
    if (!el.hasAttribute("aria-live")) el.setAttribute("aria-live", "polite");
    el.textContent = msg;
    el.className = type && type !== "status" ? "status " + type : "status";
  }
  function showToast(msg, type) {
    let el = $("#appToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "appToast";
      el.className = "app-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      el.setAttribute("aria-atomic", "true");
      document.body.appendChild(el);
    }
    el.setAttribute("aria-live", type === "err" ? "assertive" : "polite");
    el.setAttribute("role", type === "err" ? "alert" : "status");
    el.textContent = msg;
    el.className = "app-toast " + (type === "err" ? "err" : "ok") + " show";
    clearTimeout(_toastTimer);
    setToastTimer(setTimeout(() => {
      el.classList.remove("show");
    }, 3200));
  }
  function confirmDanger(msg) {
    return window.confirm(msg);
  }
  function fmtSpeed(s) {
    if (!s || s <= 0) return "";
    return s >= 1048576 ? (s / 1048576).toFixed(2) + " MB/s" : Math.round(s / 1024) + " KB/s";
  }
  function fmtSize(n) {
    const b = Number(n);
    if (!b || b < 0) return "";
    if (b < 1024) return Math.round(b) + " B";
    if (b < 1048576) return (b / 1024).toFixed(1) + " KB";
    if (b < 1073741824) return (b / 1048576).toFixed(1) + " MB";
    if (b < 1099511627776) return (b / 1073741824).toFixed(2) + " GB";
    return (b / 1099511627776).toFixed(2) + " TB";
  }
  function diffArrow(from, to) {
    return '<span class="diff-from">' + esc(from) + '</span> → <span class="diff-to">' + esc(to) + "</span>";
  }

  // web/shared/src/icons.ts
  var ICONS = {
    check: '<path d="m5 12 4 4L19 6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    alert: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 9v5"/><path d="M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>',
    "folder-open": '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v1"/><path d="M3 10h18l-1.7 8.6a2 2 0 0 1-2 1.4H6.7a2 2 0 0 1-2-1.4L3 10Z"/>',
    code: '<path d="m8 8-4 4 4 4"/><path d="m16 8 4 4-4 4"/><path d="m13.5 4-3 16"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    chart: '<path d="M4 20h16"/><path d="M7 20v-8M12 20V4M17 20v-5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.04 1.56V21h-4v-.08A1.7 1.7 0 0 0 8.96 19.35a1.7 1.7 0 0 0-1.87.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.04H3v-4h.08A1.7 1.7 0 0 0 4.65 8.96a1.7 1.7 0 0 0-.34-1.87l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1.04-1.56V3h4v.08A1.7 1.7 0 0 0 15.04 4.65a1.7 1.7 0 0 0 1.87-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.56 1.04H21v4h-.08A1.7 1.7 0 0 0 19.4 15Z"/>',
    save: '<path d="M5 3h11l4 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M8 3v6h8V3"/><path d="M8 21v-7h8v7"/>',
    package: '<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.2"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.2-1.2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
    hourglass: '<path d="M7 3h10M7 21h10"/><path d="M8 3v3a4 4 0 0 0 1.6 3.2L12 11l2.4-1.8A4 4 0 0 0 16 6V3"/><path d="M8 21v-3a4 4 0 0 1 1.6-3.2L12 13l2.4 1.8A4 4 0 0 1 16 18v3"/>',
    zap: '<path d="M13 2 3 14h8l-1 8 10-12h-8l1-8Z"/>',
    "skip-forward": '<path d="M5 5l10 7-10 7V5Z"/><path d="M19 5v14"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    shuffle: '<path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="m4 4 5 5"/>',
    eraser: '<path d="m7 21-4-4a2 2 0 0 1 0-2.8l9.2-9.2a2 2 0 0 1 2.8 0l4 4a2 2 0 0 1 0 2.8L11 21H7Z"/><path d="m14 8 5 5"/>',
    pencil: '<path d="M4 20h4l10-10-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
    heart: '<path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 1 0-7.1 7.1L12 21l8.8-8.3a5 5 0 0 0 0-7.1Z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>',
    id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M13 10h5M13 14h3"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5-8 8"/>',
    play: '<path d="M6 4l14 8-14 8V4Z"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    dot: '<circle cx="12" cy="12" r="3"/>',
    banana: '<path d="M4 15c1 4 5 6 9 6 4 0 7-2 7-4"/><path d="M8 14c2 3 5 4 8 4"/><path d="M15 3c0 3-1 6-3 8"/>'
  };
  function icon(name) {
    const body = ICONS[name];
    if (!body) return "";
    return `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }
  function paintIcons(root = document) {
    root.querySelectorAll("[data-icon]").forEach((el) => {
      el.innerHTML = icon(el.getAttribute("data-icon") || "");
    });
  }
  function setStatusIcon(el, name, text, type = "") {
    if (!el) return;
    el.innerHTML = icon(name) + " " + esc(text);
    el.className = type && type !== "status" ? "status " + type : "status";
  }
  function showToastIcon(name, text, type) {
    showToast("", type);
    const el = document.getElementById("appToast");
    if (el) el.innerHTML = icon(name) + " " + esc(text);
  }

  // web/shared/src/tabs.ts
  function activate(tab, focus) {
    const bar = tab.closest(".tabbars, .tabs-bar, #tabs") || tab.parentElement;
    const tabs = Array.from((bar || document).querySelectorAll(".tab"));
    if (bar instanceof HTMLElement) bar.style.setProperty("--active-index", String(Math.max(0, tabs.indexOf(tab))));
    tabs.forEach((t) => {
      const on = t === tab;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.setAttribute("tabindex", on ? "0" : "-1");
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      const on = "panel-" + (tab.dataset.tab || "") === p.id;
      p.classList.toggle("active", on);
      p.setAttribute("aria-hidden", on ? "false" : "true");
    });
    try {
      history.replaceState(null, "", "#" + tab.dataset.tab);
    } catch (_) {
    }
    if (focus) tab.focus();
  }
  function bindTabs() {
    document.querySelectorAll(".tab").forEach((tab) => {
      tab.addEventListener("click", () => activate(tab, false));
      tab.addEventListener("keydown", (e) => {
        const key = e.key;
        if (key !== "ArrowRight" && key !== "ArrowLeft" && key !== "Home" && key !== "End" && key !== "Enter" && key !== " ") return;
        const bar = tab.closest(".tabbars, .tabs-bar, #tabs") || tab.parentElement;
        const tabs = Array.from((bar || document).querySelectorAll(".tab"));
        const i = tabs.indexOf(tab);
        e.preventDefault();
        if (key === "Enter" || key === " ") {
          activate(tab, true);
          return;
        }
        let next = i;
        if (key === "ArrowRight") next = (i + 1) % tabs.length;
        else if (key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
        else if (key === "Home") next = 0;
        else if (key === "End") next = tabs.length - 1;
        if (tabs[next]) activate(tabs[next], true);
      });
    });
    window.addEventListener("hashchange", () => {
      const name = location.hash.replace(/^#/, "");
      if (name && document.querySelector(`.tab[data-tab="${name}"]`)) switchTab(name);
    });
    const initial = location.hash.replace(/^#/, "");
    if (initial && document.querySelector(`.tab[data-tab="${initial}"]`)) switchTab(initial);
  }
  function switchTab(name) {
    const tab = document.querySelector(`.tab[data-tab="${name}"]`);
    if (tab) activate(tab, false);
  }
  function renderTabBar(tabs) {
    const bar = $("#tabs");
    if (!bar) return;
    bar.setAttribute("role", "tablist");
    bar.innerHTML = "";
    tabs.forEach((t, i) => {
      const el = document.createElement("div");
      el.className = "tab" + (i === 0 ? " active" : "");
      el.dataset.tab = t.id;
      el.id = "tab-" + t.id;
      el.setAttribute("role", "tab");
      el.setAttribute("aria-selected", i === 0 ? "true" : "false");
      el.setAttribute("aria-controls", "panel-" + t.id);
      el.setAttribute("tabindex", i === 0 ? "0" : "-1");
      el.innerHTML = t.label;
      bar.appendChild(el);
    });
  }
  function mountPanels(tabs) {
    const container = $(".container");
    if (!container) return;
    tabs.forEach((t, i) => {
      let panel = $("#panel-" + t.id);
      if (!panel) {
        panel = document.createElement("div");
        panel.className = "tab-panel" + (i === 0 ? " active" : "");
        panel.id = "panel-" + t.id;
        container.appendChild(panel);
      }
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", "tab-" + t.id);
      panel.setAttribute("aria-hidden", i === 0 ? "false" : "true");
      if (t.html !== void 0) panel.innerHTML = t.html;
    });
  }

  // web/shared/src/theme.ts
  function bindTheme(storageKey) {
    const btn = $("#themeBtn");
    const isNight = () => document.documentElement.getAttribute("data-theme") === "night";
    const apply = () => {
      const label = isNight() ? "切换到白天模式" : "切换到夜间模式";
      if (btn) {
        btn.innerHTML = icon(isNight() ? "sun" : "moon");
        btn.setAttribute("aria-label", label);
        btn.title = label;
      }
      try {
        localStorage.setItem(storageKey, isNight() ? "night" : "day");
      } catch (_) {
      }
    };
    if (btn) btn.addEventListener("click", () => {
      if (isNight()) document.documentElement.removeAttribute("data-theme");
      else document.documentElement.setAttribute("data-theme", "night");
      apply();
    });
    apply();
  }

  // web/shared/src/session.ts
  function bindLogout() {
    $("#logoutBtn").addEventListener("click", async () => {
      try {
        await api("/api/logout", "POST", {});
      } catch (_) {
      }
      saveAuthToken("");
      location.href = "/login.html";
    });
  }

  // web/shared/src/element-prefix.ts
  var ELEMENT_PREFIX = "app";
  function elementId(name) {
    return `${ELEMENT_PREFIX}-${name}`;
  }

  // web/shared/src/topbar-menu.ts
  var MOBILE_MEDIA_QUERY = "(max-width: 899px)";
  function bindTopbarMenu() {
    const moreButton = $("#" + elementId("more-button"));
    const menu = $("#" + elementId("bar-menu"));
    const backdrop = $("#" + elementId("bar-backdrop"));
    const barInfo = $("#" + elementId("bar-info"));
    if (!moreButton || !menu) return;
    const topbarRight = moreButton.parentElement;
    const topbar = menu.closest(".app-bar");
    const mobileQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
    let opened = false;
    const placeBarInfo = () => {
      if (!barInfo || !topbarRight) return;
      if (mobileQuery.matches) {
        if (barInfo.parentElement !== menu) menu.insertBefore(barInfo, menu.firstElementChild);
      } else if (barInfo.parentElement !== topbarRight) {
        topbarRight.insertBefore(barInfo, topbarRight.firstElementChild);
      }
    };
    const setOpened = (nextOpened) => {
      if (nextOpened === opened) return;
      opened = nextOpened;
      menu.classList.toggle("open", nextOpened);
      if (topbar) topbar.classList.toggle("app-bar-menu-open", nextOpened);
      moreButton.setAttribute("aria-expanded", nextOpened ? "true" : "false");
      if (backdrop) backdrop.hidden = !(nextOpened && mobileQuery.matches);
      if (nextOpened) {
        const firstFocusable = menu.querySelector("a[href], button:not([disabled])");
        if (firstFocusable) firstFocusable.focus();
      } else {
        moreButton.focus();
      }
    };
    moreButton.addEventListener("click", () => setOpened(!opened));
    if (backdrop) backdrop.addEventListener("click", () => setOpened(false));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && opened) setOpened(false);
    });
    document.addEventListener("click", (event) => {
      if (!opened || mobileQuery.matches) return;
      const target = event.target;
      if (!menu.contains(target) && !moreButton.contains(target)) setOpened(false);
    });
    mobileQuery.addEventListener("change", () => {
      if (opened) setOpened(false);
      placeBarInfo();
    });
    placeBarInfo();
  }

  // web/shared/src/settings-container.ts
  async function mountSettingsSections(sections, ctx) {
    const host = $("#panel-settings");
    if (host && sections.some((section) => section.html)) {
      host.innerHTML = "";
      let opened = false;
      for (const section of sections) {
        if (!section.html) continue;
        const group = document.createElement("details");
        group.className = "setting-group";
        if (!opened) {
          group.open = true;
          opened = true;
        }
        const summary = document.createElement("summary");
        summary.innerHTML = `<span class="setting-group-title">${section.title || section.id}</span>`;
        group.appendChild(summary);
        const body = document.createElement("div");
        body.className = "group-body";
        const content = document.createElement("div");
        content.innerHTML = section.html;
        const heading = content.querySelector("h2");
        if (heading) heading.remove();
        while (content.firstChild) body.appendChild(content.firstChild);
        group.appendChild(body);
        host.appendChild(group);
      }
    }
    for (const section of sections) {
      if (section.mount) await section.mount(ctx);
    }
  }

  // web/shared/src/index.ts
  async function boot(manifest2) {
    setBrand(manifest2.brand);
    window.api = api;
    window.esc = esc;
    window.icon = icon;
    paintIcons();
    const ctx = {
      api,
      toast: (msg, kind) => showToast(msg, kind),
      brand: manifest2.brand
    };
    try {
      const st = await api("/api/status");
      if (st.ok && st.needsSetup) {
        const w = $("#noPwdWarn");
        if (w) w.hidden = false;
        const lb = $("#logoutBtn");
        if (lb) lb.hidden = true;
      } else if (st.ok && st.needsAuth) {
        const s = await api("/api/settings");
        if (s.ok !== true) {
          location.href = "/login.html";
          return ctx;
        }
      }
    } catch (_) {
    }
    renderTabBar(manifest2.tabs);
    mountPanels(manifest2.tabs);
    bindTabs();
    bindTheme(manifest2.brand.themeKey || manifest2.brand.prefix + "-theme");
    bindLogout();
    bindTopbarMenu();
    document.addEventListener("click", (event) => {
      document.querySelectorAll("details.menu-details[open]").forEach((menu) => {
        if (!menu.contains(event.target)) menu.removeAttribute("open");
      });
    });
    for (const tab of manifest2.tabs) {
      if (tab.mount) await tab.mount(ctx);
    }
    await mountSettingsSections(manifest2.settings.sections, ctx);
    if (manifest2.afterInit) await manifest2.afterInit(ctx);
    return ctx;
  }

  // web/product/brand.ts
  var PREFIX = "iwara";
  var BRAND = {
    prefix: PREFIX,
    title: "iwara 下载器",
    themeKey: `${PREFIX}-theme`
  };

  // web/src/state.ts
  var followingLoaded = false;
  var likedMeta = { liked: /* @__PURE__ */ new Set(), followed: /* @__PURE__ */ new Set() };
  var likedMetaLoaded = false;
  var lastLikedMtime = 0;
  var followingUsers = [];
  var browseTargetInput = null;
  var lastBytes = /* @__PURE__ */ new Map();
  var renderedIds = /* @__PURE__ */ new Set();
  function setFollowingLoaded(value) {
    followingLoaded = value;
  }
  function setLikedMeta(value) {
    likedMeta = value;
  }
  function setLikedMetaLoaded(value) {
    likedMetaLoaded = value;
  }
  function setLastLikedMtime(value) {
    lastLikedMtime = value;
  }
  function setFollowingUsers(value) {
    followingUsers = value;
  }
  function setBrowseTargetInput(value) {
    browseTargetInput = value;
  }

  // web/src/liked.ts
  async function refreshLikedMeta() {
    const prevMtime = lastLikedMtime;
    try {
      const r = await api("/api/liked-state");
      if (!r || !r.ok) return { changed: false };
      setLikedMeta({
        liked: new Set(Array.isArray(r.liked) ? r.liked : []),
        followed: new Set((r.followed || []).map((u) => u && u.userId).filter(Boolean))
      });
      setLikedMetaLoaded(true);
      if (typeof r.mtime === "number" && r.mtime > 0) setLastLikedMtime(r.mtime);
      return { changed: lastLikedMtime !== prevMtime, mtime: lastLikedMtime };
    } catch (_) {
      return { changed: false };
    }
  }
  async function ensureLikedMeta() {
    if (!likedMetaLoaded) await refreshLikedMeta();
  }
  function updateLikedBadges() {
    const box = $("#searchResultList");
    if (!box || !Array.isArray(searchResults)) return;
    if (!searchResults.length) return;
    const show = !(settings && settings.showLikedInSearch === false);
    const byId = /* @__PURE__ */ new Map();
    for (const v of searchResults) {
      if (!v) continue;
      const id = videoId(v);
      if (id) byId.set(id, !!v.liked);
    }
    const rows = box.querySelectorAll(".result-item[data-vid]");
    for (const row of rows) {
      const id = row.getAttribute("data-vid");
      if (!id) continue;
      const want = !!(show && byId.get(id));
      const badge = row.querySelector(".badge.liked[data-liked-badge]");
      const has = !!badge;
      if (want && !has) {
        const nameEl = row.querySelector(".name");
        if (nameEl) {
          const span = document.createElement("span");
          span.className = "badge liked";
          span.setAttribute("data-liked-badge", "");
          span.innerHTML = icon("heart") + " 已赞";
          nameEl.appendChild(span);
        }
      } else if (!want && has) {
        badge.parentNode && badge.parentNode.removeChild(badge);
      }
    }
  }
  function bindFollowingCombo() {
    const input = $("#kwInput");
    const combo = $("#kwUserCombo");
    if (!input || !combo) return;
    function renderCombo(filter) {
      if (kwType() !== "users") {
        combo.style.display = "none";
        return;
      }
      const q = String(filter || "").trim().toLowerCase();
      const matched = q ? followingUsers.filter((u) => (u.name + " " + u.username).toLowerCase().includes(q)) : followingUsers;
      const shown = matched.slice(0, 20);
      if (!shown.length) {
        combo.innerHTML = '<div class="combo-empty">无匹配关注</div>';
        combo.style.display = "block";
        return;
      }
      combo.innerHTML = shown.map((u) => {
        const label = u.name && u.username && u.name !== u.username ? u.name + " · " + u.username : u.name || u.username;
        return `<div class="combo-item" data-v="${esc(u.username || u.id)}">${esc(label)}</div>`;
      }).join("");
      combo.style.display = "block";
    }
    function pickUser(username) {
      input.value = username;
      combo.style.display = "none";
      if ($("#kwType")) $("#kwType").value = "videos";
      onKwTypeChange();
      runUserVideos(username);
    }
    input.addEventListener("focus", () => {
      if (kwType() === "users" && followingUsers.length) renderCombo(input.value);
    });
    input.addEventListener("input", () => {
      if (kwType() === "users") renderCombo(input.value);
    });
    input.addEventListener("keydown", (e) => {
      if (kwType() !== "users") return;
      if (e.key === "ArrowDown") {
        const items = document.querySelectorAll("#kwUserCombo .combo-item");
        if (items.length) {
          e.preventDefault();
          const cur = document.querySelector("#kwUserCombo .combo-item.hover") || items[0];
          cur.classList.remove("hover");
          (cur.nextElementSibling || items[0]).classList.add("hover");
        }
      } else if (e.key === "ArrowUp") {
        const items = document.querySelectorAll("#kwUserCombo .combo-item");
        if (items.length) {
          e.preventDefault();
          const cur = document.querySelector("#kwUserCombo .combo-item.hover") || items[0];
          cur.classList.remove("hover");
          (cur.previousElementSibling || items[items.length - 1]).classList.add("hover");
        }
      } else if (e.key === "Enter" && !e.isComposing) {
        const cur = document.querySelector("#kwUserCombo .combo-item.hover");
        if (cur) {
          e.preventDefault();
          pickUser(cur.dataset.v);
        }
      } else if (e.key === "Escape") {
        combo.style.display = "none";
      }
    });
    document.addEventListener("click", (e) => {
      const item = e.target.closest && e.target.closest("#kwUserCombo .combo-item");
      if (item) {
        pickUser(item.dataset.v);
        return;
      }
      if (!e.target.closest("#kwInput") && !e.target.closest("#kwUserCombo")) combo.style.display = "none";
    });
  }
  async function loadFollowingUsers() {
    const input = $("#kwInput");
    if (!input) return;
    if (kwType() !== "users") return;
    if (followingLoaded && followingUsers.length) return;
    try {
      const r = await api("/api/following?limit=50");
      if (!r.ok) throw new Error(r.error || "失败");
      setFollowingUsers(r.following || []);
      setFollowingLoaded(true);
      const total = r.count || followingUsers.length;
      const st = $("#kwStatus");
      if (st && followingUsers.length) setStatus(st, "已加载关注 " + followingUsers.length + "/" + total + "，输入可过滤", "ok");
      if (total > followingUsers.length) {
        api("/api/following?all=1").then((full) => {
          if (full && full.ok && Array.isArray(full.following)) {
            setFollowingUsers(full.following);
            if (st) setStatus(st, "关注列表 " + followingUsers.length + " / " + (full.count || followingUsers.length), "ok");
          }
        }).catch(() => {
        });
      }
    } catch (e) {
      setFollowingLoaded(false);
    }
  }

  // web/shared/src/search-shell.ts
  function bindSearchShell(strategy) {
    bindSearchDates();
    bindSearchStopClear(strategy);
    bindSearchExportImport(strategy);
    bindSearchSelectAll(strategy);
    bindSearchSave();
  }
  function localDate(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function bindSearchDates() {
    const today = window.SearchDateRange && SearchDateRange.todayYmd() || localDate(/* @__PURE__ */ new Date());
    if ($("#searchStart") && !$("#searchStart").value) $("#searchStart").value = today;
    if ($("#searchEnd") && !$("#searchEnd").value) $("#searchEnd").value = today;
    if (window.SearchDateRange && $("#searchStart") && $("#searchEnd")) {
      SearchDateRange.bindInputs($("#searchStart"), $("#searchEnd"), function() {
        setStatus($("#searchStatus"), "已自动修正日期范围");
      });
    }
    $("#earliestBtn").addEventListener("click", () => {
      $("#searchStart").value = window.SearchDateRange && SearchDateRange.EARLIEST || "2000-01-01";
      if (window.SearchDateRange && $("#searchEnd")) {
        const r = SearchDateRange.enforceDateRules($("#searchStart").value, $("#searchEnd").value);
        $("#searchStart").value = r.startDate;
        $("#searchEnd").value = r.endDate;
      }
      setStatus($("#searchStatus"), "开始日期已设为最早（2000-01-01）");
    });
  }
  function bindSearchStopClear(strategy) {
    $("#stopSearchBtn").addEventListener("click", async () => {
      await api("/api/search/stop", "POST", {});
      $("#stopSearchBtn").style.display = "none";
      $("#searchBtn").disabled = false;
      setStatus($("#searchStatus"), "已停止搜索（保留已找到的结果）");
    });
    $("#clearSearchBtn").addEventListener("click", async () => {
      if (!confirmDanger("清空搜索列表？当前结果会被删除，无法恢复。")) return;
      setSearchResults([]);
      strategy.renderResults(true);
      await api("/api/search/clear", "POST", {});
      setStatus($("#searchStatus"), "列表已清空");
    });
  }
  function bindSearchExportImport(strategy) {
    $("#exportSearchBtn").addEventListener("click", async () => {
      try {
        const r = await fetch("/api/search/export", withAuth({}));
        if (r.status === 401) {
          location.href = "/login.html";
          return;
        }
        const blob = await r.blob();
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${brand.prefix}-search-records-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.jsonl`;
        a.click();
        URL.revokeObjectURL(a.href);
        setStatus($("#searchStatus"), "已导出搜索记录 JSONL", "ok");
      } catch (e) {
        setStatus($("#searchStatus"), "导出失败: " + e.message, "err");
      }
    });
    $("#importSearchBtn").addEventListener("click", () => {
      $("#importSearchFile").click();
    });
    $("#importSearchFile").addEventListener("change", async (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      setStatus($("#searchStatus"), "正在导入 " + file.name + " …");
      try {
        const text = await file.text();
        if (!text.trim()) {
          setStatus($("#searchStatus"), "导入失败: 文件是空的", "err");
          ev.target.value = "";
          return;
        }
        const r = await api("/api/search/import", "POST", { json: text });
        if (r.ok !== true) throw new Error(r.error || "导入失败");
        const c = await api("/api/search/cache");
        if (c.ok && c.cache && c.cache.results) {
          setSearchResults(c.cache.results);
          strategy.renderResults(true);
        }
        setStatusIcon($("#searchStatus"), "check", `导入完成：新增 ${r.added} 条，覆盖 ${r.replaced} 条，当前共 ${r.total} 条`, "ok");
      } catch (e) {
        setStatus($("#searchStatus"), "导入失败: " + e.message, "err");
      } finally {
        ev.target.value = "";
      }
    });
  }
  function bindSearchSelectAll(strategy) {
    $("#selectAllBtn").addEventListener("click", () => strategy.selectAll());
    $("#selectNoneBtn").addEventListener("click", () => {
      document.querySelectorAll("#searchResultList input[type=checkbox]").forEach((cb) => cb.checked = false);
    });
  }
  function bindSearchSave() {
    $("#saveSearchBtn").addEventListener("click", async () => {
      try {
        const r = await api("/api/search/save", "POST", { results: searchResults });
        if (r.ok !== true) throw new Error(r.error || "保存失败");
        setStatusIcon($("#searchStatus"), "check", `已保存 ${r.total} 条到 search_cache.json`, "ok");
      } catch (e) {
        setStatus($("#searchStatus"), "保存失败: " + e.message, "err");
      }
    });
  }

  // web/src/utils.ts
  function updateSpeedHud(task) {
    const el = $("#speedHud");
    if (!el) return;
    const sp = task && task.totalSpeed ? task.totalSpeed : 0;
    if (sp > 0) {
      el.hidden = false;
      el.innerHTML = icon("download") + " " + fmtSpeed(sp);
    } else {
      el.hidden = true;
    }
  }
  function parseVideoIds(text) {
    return String(text || "").split("\n").map((s) => s.trim()).filter(Boolean).map((s) => {
      const m = s.match(/(?:video|v)\/([\w-]+)/i);
      return m ? m[1] : s.replace(/^https?:\/\/[^/]+\//, "").split("?")[0].trim();
    }).filter((s) => /^[\w-]+$/.test(s));
  }
  function showFeedback(msg, type) {
    showToast(msg, type === "ok" ? "ok" : "err");
  }

  // web/src/search.ts
  function videoId(v) {
    return String(v && (v.id || v.modId) || "");
  }
  function videoNsfw(v) {
    if (!v) return false;
    if (v.isNsfw != null) return !!v.isNsfw;
    const r = String(v.rating || "").toLowerCase();
    return r === "ecchi" || r === "erotica" || r === "nsfw" || r === "explicit";
  }
  function videoAuthor(v) {
    const u = v && v.user || {};
    return u.name || u.username || v.author || "";
  }
  function applyRatingFilter(list) {
    const wantNormal = $("#filterNormal") ? $("#filterNormal").checked : true;
    const wantNsfw = $("#filterNsfw") ? $("#filterNsfw").checked : true;
    if (wantNormal && wantNsfw) return list;
    return list.filter((it) => videoNsfw(it) ? wantNsfw : wantNormal);
  }
  function bindSearch() {
    bindKwSearch();
    bindDateSearch();
    bindSearchShell({
      renderResults: renderSearchResults,
      selectAll: () => bindSelectAll("#searchResultList", searchResults)
    });
    bindSearchDownloadSelected();
  }
  function bindKwSearch() {
    $("#kwSearchBtn").addEventListener("click", runSearch);
    $("#kwInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing) runSearch();
    });
    bindFollowingCombo();
    if ($("#kwType")) {
      $("#kwType").addEventListener("change", onKwTypeChange);
      onKwTypeChange();
    }
    if ($("#filterNormal")) $("#filterNormal").addEventListener("change", () => {
      renderSearchResults(true);
    });
    if ($("#filterNsfw")) $("#filterNsfw").addEventListener("change", () => {
      renderSearchResults(true);
    });
  }
  function bindDateSearch() {
    $("#searchBtn").addEventListener("click", async () => {
      const range = window.SearchDateRange ? SearchDateRange.enforceDateRules($("#searchStart").value, $("#searchEnd").value) : { startDate: $("#searchStart").value || "2000-01-01", endDate: $("#searchEnd").value };
      if ($("#searchStart")) $("#searchStart").value = range.startDate;
      if ($("#searchEnd")) $("#searchEnd").value = range.endDate;
      const startDate = range.startDate || "2000-01-01";
      const endDate = range.endDate;
      if (!endDate) {
        setStatus($("#searchStatus"), "请选择结束日期", "err");
        return;
      }
      const contentFilter = [];
      if ($("#filterNormal").checked) contentFilter.push("normal");
      if ($("#filterNsfw").checked) contentFilter.push("nsfw");
      if (!contentFilter.length) {
        setStatus($("#searchStatus"), "请至少选择一个内容分级", "err");
        return;
      }
      $("#searchBtn").disabled = true;
      setStatus($("#searchStatus"), "启动搜索…");
      try {
        try {
          await api("/api/search/stop", "POST", {});
        } catch (_) {
        }
        setSearchResults([]);
        renderSearchResults(true);
        const r = await api("/api/search", "POST", {
          startDate,
          endDate,
          contentFilter
        });
        if (r.ok !== true) throw new Error(r.error || "启动失败");
        setStatus($("#searchStatus"), "搜索中…（后台运行，可切换标签）");
        $("#stopSearchBtn").style.display = "inline-block";
        startSearchPoll();
      } catch (e) {
        setStatus($("#searchStatus"), "搜索失败：" + e.message, "err");
        $("#searchBtn").disabled = false;
      }
    });
  }
  function bindSelectAll(listSel, items) {
    const wantNormal = $("#filterNormal").checked;
    const wantNsfw = $("#filterNsfw").checked;
    document.querySelectorAll(listSel + " input[type=checkbox]").forEach((cb) => {
      const id = cb.dataset.id;
      const it = items.find((x) => videoId(x) === id);
      cb.checked = !!it && (videoNsfw(it) ? wantNsfw : wantNormal);
    });
  }
  function bindSearchDownloadSelected() {
    $("#downloadSelectedBtn").addEventListener("click", () => downloadFromList("#searchResultList", searchResults));
  }
  async function downloadFromList(listSel, items) {
    const ids = [...document.querySelectorAll(listSel + " input[type=checkbox]:checked")].map((c) => c.dataset.id);
    if (!ids.length) {
      showFeedback("请先勾选", "err");
      return;
    }
    const payload = ids.map((id) => {
      const v = items.find((x) => videoId(x) === id) || { id };
      if (v && v._kind === "user") return null;
      return { id, title: v.title || v.name || "", author: videoAuthor(v), fileId: v.file && v.file.id, thumbnail: v.thumbnail, file: v.file };
    }).filter(Boolean);
    if (!payload.length) {
      showFeedback("作者结果不能直接下载，请改搜视频", "err");
      return;
    }
    try {
      const r = await api("/api/download", "POST", { items: payload });
      if (r.ok !== true) throw new Error(r.error || "启动失败");
      showFeedback("已加入下载（" + payload.length + "）", "ok");
      switchTab("progress");
    } catch (e) {
      showFeedback(e.message, "err");
    }
  }
  function startSearchPoll() {
    if (searchPollTimer) clearInterval(searchPollTimer);
    let inFlight = false;
    const tick = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const metaP = refreshLikedMeta();
        const r = await api("/api/search-status");
        if (r.ok !== true) {
          await metaP;
          return;
        }
        const t = r.task;
        const meta = await metaP;
        const newResults = t.results || [];
        const structChanged = newResults.length !== searchResults.length || newResults.some((v, i) => videoId(v) !== videoId(searchResults[i]));
        setSearchResults(newResults);
        if (structChanged) renderSearchResults();
        else if (meta && meta.changed) updateLikedBadges();
        setStatus($("#searchStatus"), t.message || t.status || "");
        if (t.status !== "running") {
          $("#stopSearchBtn").style.display = "none";
          $("#searchBtn").disabled = false;
          if (searchPollTimer) {
            clearInterval(searchPollTimer);
            setSearchPollTimer(null);
          }
        }
      } catch (_) {
      } finally {
        inFlight = false;
      }
    };
    tick();
    setSearchPollTimer(setInterval(tick, 1500));
  }
  function kwType() {
    const el = $("#kwType");
    return el && el.value || "videos";
  }
  function onKwTypeChange() {
    const type = kwType();
    const input = $("#kwInput");
    const combo = $("#kwUserCombo");
    if (input) {
      input.placeholder = type === "users" ? "搜作者，或从关注列表里选" : "输入关键词";
    }
    if (combo && type !== "users") combo.style.display = "none";
    if (type === "users") loadFollowingUsers();
  }
  async function runUserVideos(username) {
    const user = String(username || "").trim();
    if (!user) return;
    setStatus($("#kwStatus"), "正在拉取 @" + user + " 的视频…");
    $("#kwSearchBtn").disabled = true;
    try {
      const qs = new URLSearchParams({ sort: "date", page: "0", limit: "48", user });
      const wantNormal = $("#filterNormal").checked;
      const wantNsfw = $("#filterNsfw").checked;
      if (wantNormal && !wantNsfw) qs.set("rating", "general");
      else if (!wantNormal && wantNsfw) qs.set("rating", "ecchi");
      const r = await api("/api/videos?" + qs.toString());
      if (!r.ok) throw new Error(r.error || "搜索失败");
      setSearchResults(applyRatingFilter(r.results || []));
      renderSearchResults(true);
      setStatus($("#kwStatus"), "@" + user + " 的视频（" + searchResults.length + " 条）", "ok");
    } catch (e) {
      setStatus($("#kwStatus"), "失败：" + e.message, "err");
    }
    $("#kwSearchBtn").disabled = false;
  }
  async function runSearch() {
    const kw = $("#kwInput").value.trim();
    const type = kwType();
    if (!kw) {
      setStatus($("#kwStatus"), type === "users" ? "请输入作者名" : "请输入关键词", "err");
      return;
    }
    setStatus($("#kwStatus"), "搜索中…");
    $("#kwSearchBtn").disabled = true;
    try {
      const qs = new URLSearchParams({ type, page: "0", limit: "48", search: kw });
      if (type === "users") {
        qs.set("sort", "relevance");
      } else {
        qs.set("sort", "date");
        const wantNormal = $("#filterNormal").checked;
        const wantNsfw = $("#filterNsfw").checked;
        if (wantNormal && !wantNsfw) qs.set("rating", "general");
        else if (!wantNormal && wantNsfw) qs.set("rating", "ecchi");
      }
      const r = await api("/api/videos?" + qs.toString());
      if (!r.ok) throw new Error(r.error || "搜索失败");
      const rows = r.results || [];
      setSearchResults(type === "users" ? rows.map(normalizeUserRow).filter(Boolean) : applyRatingFilter(rows));
      renderSearchResults(true);
      setStatus($("#kwStatus"), "完成（" + searchResults.length + " 条）", "ok");
    } catch (e) {
      setStatus($("#kwStatus"), "失败：" + e.message, "err");
    }
    $("#kwSearchBtn").disabled = false;
  }
  function normalizeUserRow(u) {
    if (!u) return null;
    const user = u.user && (u.user.username || u.user.id) ? u.user : u;
    const username = String(user.username || u.username || "").trim();
    const id = String(user.id || u.id || username).trim();
    if (!username && !id) return null;
    return {
      _kind: "user",
      id,
      username,
      name: String(user.name || u.name || username),
      title: String(user.name || u.name || username),
      following: !!(user.following || u.following)
    };
  }
  function thumbSrc(v) {
    const id = videoId(v);
    if (!id) return "";
    const fileId = v && v.file && v.file.id;
    const n = Number.isFinite(Number(v.thumbnail)) ? Number(v.thumbnail) : 0;
    let u = "/api/thumb?id=" + encodeURIComponent(id);
    if (fileId) u += "&file=" + encodeURIComponent(fileId) + "&n=" + n;
    return u;
  }
  function resultItemHtml(v) {
    if (v && v._kind === "user") {
      const username = v.username || v.id;
      const href2 = "https://www.iwara.tv/profile/" + encodeURIComponent(username);
      const follow = v.following || likedMeta.followed.has(v.id) ? '<span class="badge liked">已关注</span>' : "";
      return `<div class="result-item">
      <div class="row-thumb" style="background:var(--card2)"></div>
      <div class="name"><b><a href="${esc(href2)}" target="_blank" rel="noopener">${esc(v.name || username)}</a></b> ${follow}
        <div class="meta">@${esc(username)}</div>
      </div>
      <button class="ghost" type="button" data-search-user="${esc(username)}">搜他的视频</button>
    </div>`;
    }
    const author = videoAuthor(v);
    const when = v.createdAt ? new Date(v.createdAt).toLocaleString("zh-CN", { hour12: false }) : "";
    const tag = videoNsfw(v) ? '<span class="badge nsfw">R18</span>' : '<span class="badge normal">普通</span>';
    const id = videoId(v);
    const liked = settings && settings.showLikedInSearch !== false && v.liked ? '<span class="badge liked" data-liked-badge>' + icon("heart") + " 已赞</span>" : "";
    const href = "https://www.iwara.tv/video/" + encodeURIComponent(id);
    const src = thumbSrc(v);
    const img = src ? `<img class="row-thumb" src="${esc(src)}" alt="" loading="lazy" data-base="${esc(src)}">` : `<div class="row-thumb" style="background:var(--card2)"></div>`;
    return `<div class="result-item" data-vid="${esc(id)}">
    <input type="checkbox" data-id="${esc(id)}" aria-label="选择 ${esc(v.title || v.name || id)}" onclick="event.stopPropagation()">
    <a href="${esc(href)}" target="_blank" rel="noopener">${img}</a>
    <div class="name"><b><a href="${esc(href)}" target="_blank" rel="noopener">${esc(v.title || v.name || id)}</a></b> ${tag} ${liked}
      <div class="meta">${esc(author)} · ${esc(id)} · ${esc(when)}</div>
    </div>
  </div>`;
  }
  function resultKey(v) {
    if (v && v._kind === "user") return "user:" + String(v.username || v.id || "");
    return "video:" + videoId(v);
  }
  function fillResultList(boxSel, countSel, list, reset = false) {
    const box = $(boxSel);
    if (!box) return;
    const shown = applyRatingFilter(list);
    const countEl = $(countSel);
    if (countEl) countEl.textContent = shown.length ? "共 " + shown.length + " 条" : "";
    if (!shown.length) {
      box.innerHTML = '<div class="empty">无结果</div>';
      renderedIds.clear();
      return;
    }
    const firstKey = resultKey(shown[0]);
    const needFull = reset === true || !box.querySelector(".result-item") || shown.length < renderedIds.size || !renderedIds.has(firstKey);
    if (needFull) {
      box.innerHTML = "";
      renderedIds.clear();
    }
    const frag = document.createDocumentFragment();
    let added = 0;
    for (const v of shown) {
      const key = resultKey(v);
      if (renderedIds.has(key)) continue;
      const tmp = document.createElement("div");
      tmp.innerHTML = resultItemHtml(v);
      const row = tmp.firstElementChild;
      if (!row) continue;
      frag.appendChild(row);
      renderedIds.add(key);
      added++;
    }
    if (added) box.appendChild(frag);
    box.querySelectorAll("img.row-thumb[data-base]").forEach(bindListThumbRetry);
  }
  function bindListThumbRetry(img) {
    var base = img.getAttribute("data-base") || img.src;
    img.onerror = function() {
      var n = Number(this.dataset.try || 0) + 1;
      this.dataset.try = String(n);
      var el = this;
      var wait = n < 8 ? 400 * n : 2e3;
      setTimeout(function() {
        el.style.display = "";
        el.src = base + (base.indexOf("?") >= 0 ? "&" : "?") + "r=" + Date.now();
      }, wait);
    };
    img.onload = function() {
      this.style.display = "";
      this.dataset.try = "0";
    };
  }
  function renderSearchResults(reset = false) {
    fillResultList("#searchResultList", "#resultCount", searchResults, reset);
    const box = $("#searchResultList");
    if (!box || box.dataset.userClickBound) return;
    box.dataset.userClickBound = "1";
    box.addEventListener("click", (e) => {
      const btn = e.target.closest && e.target.closest("[data-search-user]");
      if (!btn) return;
      const username = btn.getAttribute("data-search-user");
      if (!username) return;
      if ($("#kwType")) $("#kwType").value = "videos";
      if ($("#kwInput")) $("#kwInput").value = "";
      onKwTypeChange();
      runUserVideos(username);
    });
  }

  // web/shared/src/user-badge.ts
  function paintUserBadge(name, remain, tone) {
    const el = $("#UserBadge");
    if (!el) return null;
    const nameEl = $("#UserName");
    const remainEl = $("#UserRemain");
    if (nameEl) nameEl.innerHTML = name;
    else el.innerHTML = name;
    if (remainEl) remainEl.innerHTML = remain || "";
    el.className = "sub header-stack " + (tone ? `${brand.prefix}-user-${tone}` : "");
    return el;
  }

  // web/src/iwara-login.ts
  function formatIwaraRemain(r) {
    if (!r || r.remainingDays == null) return "";
    const d = r.remainingDays;
    if (d <= 0) return "已过期";
    if (d < 1) return "不足 1 天";
    return "剩 " + (d < 10 ? d.toFixed(1) : Math.floor(d)) + " 天";
  }
  function loginBlockRows(r) {
    const L = [];
    const cred = r && r.cred || {};
    const name = r && (r.username || r.user) || "";
    const remain = formatIwaraRemain(r);
    if (!r || !r.cookieSet) {
      L.push({ icon: "x", text: "未配置 Cookie / Token" });
    } else if (r.warnLevel === "expired") {
      L.push({ icon: "x", text: "登录已过期" + (remain ? "（" + remain + "）" : "") });
    } else if (r.loggedIn) {
      L.push({ icon: r.warnLevel === "warn" ? "alert" : "check", text: "已登录" + (remain ? "（" + remain + "）" : "") });
      L.push({ icon: "user", text: "用户名: " + (name || "(未取到)") });
      if (r.userId) L.push({ icon: "id", text: "用户 id: " + r.userId });
      if (r.username) L.push({ icon: "link", text: "https://www.iwara.tv/profile/" + r.username });
      if (r.warnLevel === "warn") L.push({ text: "请尽快更新凭证" });
    } else {
      L.push({ icon: "x", text: "未登录" });
      if (r.error) L.push({ text: r.error });
      if (r.cfChallenge) L.push({ text: "（需含 cf_clearance）" });
    }
    L.push({ text: "───" });
    L.push({ text: "完整 Cookie: " + (cred.cookieChars || 0) + " 字符 / " + (cred.cookieItems || 0) + " 项 ｜ 存于服务器（不回传明文）" });
    L.push({ icon: cred.hasCfClearance ? "check" : "x", text: "含 cf_clearance: " + (cred.hasCfClearance ? "有" : "无") });
    L.push({ icon: cred.hasToken ? "check" : "x", text: "refresh_token: " + (cred.hasToken ? "有" : "无") });
    L.push({ icon: cred.hasAccessToken ? "check" : "x", text: "access_token: " + (cred.hasAccessToken ? "有" : "无") });
    return L;
  }
  function formatIwaraLoginBlock(r) {
    return loginBlockRows(r).map((row) => (row.icon ? icon(row.icon) + " " : "") + esc(row.text)).join("\n");
  }
  function formatIwaraLoginBlockText(r) {
    return loginBlockRows(r).map((row) => row.text).join("\n");
  }
  function updateIwaraUserBadge(r) {
    const el = $("#UserBadge");
    if (!el) return;
    if (!r || !r.cookieSet) {
      paintUserBadge("未配置凭证", "", "err");
      el.title = "设置页粘贴 Cookie / Token";
      return;
    }
    const name = r.username || r.user || "";
    const remain = formatIwaraRemain(r);
    if (r.warnLevel === "expired") {
      paintUserBadge(icon("x") + " 已过期", esc(remain), "err");
    } else if (!r.loggedIn) {
      const short = r.cfChallenge ? "Cookie 需更新" : r.error || "未登录";
      paintUserBadge(icon("x") + " " + esc(short), "", "err");
    } else if (r.warnLevel === "warn") {
      paintUserBadge(icon("alert") + " " + esc(name || "已登录"), esc(remain), "warn");
    } else {
      paintUserBadge(icon("user") + " " + esc(name || "已登录"), esc(remain), "ok");
    }
    el.title = formatIwaraLoginBlockText(r);
  }
  async function refreshIwaraBadge() {
    try {
      const r = await api("/api/account-check");
      updateIwaraUserBadge(r);
    } catch (_) {
    }
  }

  // web/src/settings.ts
  async function checkAria2Device(pathStr) {
    const badge = $("#aria2SameBadge");
    if (!badge) return;
    const p = String(pathStr || "").trim();
    if (!p) {
      badge.style.display = "none";
      badge.textContent = "";
      return;
    }
    try {
      const r = await api("/api/aria2-device?path=" + encodeURIComponent(p));
      badge.style.display = "";
      if (r && r.same === true) {
        badge.textContent = "同一设备";
        badge.className = "badge normal";
      } else if (r && r.same === false) {
        badge.textContent = "跨设备";
        badge.className = "badge nsfw";
      } else {
        badge.textContent = "无法判断";
        badge.className = "badge";
      }
    } catch (_) {
      badge.style.display = "";
      badge.textContent = "判断失败";
      badge.className = "badge nsfw";
    }
  }
  function fillSettings(s) {
    setSettings(s || {});
    $("#set-downloadPath").value = settings.downloadPath || "";
    $("#set-fileNameTemplate").value = (settings.fileNameTemplate || "Iwara_-_{TITLE}_[{ID}]_[{QUALITY}]").replace(/\.(mp4|webm|mov)$/i, "");
    if ($("#set-showLikedInSearch")) $("#set-showLikedInSearch").checked = settings.showLikedInSearch !== false;
    if ($("#set-autoLike")) $("#set-autoLike").checked = !!settings.autoLike;
    if ($("#set-autoFollow")) $("#set-autoFollow").checked = !!settings.autoFollow;
    if ($("#set-playPublic")) $("#set-playPublic").checked = settings.playPublic !== false;
    $("#set-downloadBackend").value = settings.downloadBackend || "direct";
    $("#set-concurrency").value = settings.concurrency || 3;
    const tog = settings.downloadToggles || {};
    if ($("#set-dlVideo")) $("#set-dlVideo").checked = tog.video !== false;
    if ($("#set-dlJson")) $("#set-dlJson").checked = tog.json !== false;
    $("#set-aria2Path").value = settings.aria2Path || "";
    if (!$("#set-aria2Token").value) {
      $("#set-aria2Token").placeholder = settings.hasAria2Token ? "已保存则留空不改" : "RPC 密钥";
    }
    checkAria2Device($("#set-aria2Path").value);
    $("#set-iwaraCfgIp").value = settings.iwaraCfgIp || "104.26.12.12";
    $("#set-aria2Dns").value = settings.aria2Dns || "";
    const cookieEl = $("#cookieInput");
    if (cookieEl && !cookieEl.value.trim()) {
      cookieEl.placeholder = settings.hasCookie ? "已保存 Cookie（再贴新凭证才会覆盖；留空不改）" : "粘贴 Cookie 或油猴组合文本后点保存";
    }
  }
  function openBrowse(input) {
    setBrowseTargetInput(input);
    $("#browseMask").style.display = "flex";
    if ($("#browseHint")) $("#browseHint").textContent = "";
    const start = input && input.value && input.value.trim().startsWith("/") ? input.value.trim() : "/";
    loadBrowse(start);
  }
  async function loadBrowse(p) {
    const el = $("#browsePath");
    if (!el) return;
    el.textContent = "读取中…";
    let r;
    try {
      r = await api("/api/browse?path=" + encodeURIComponent(p));
    } catch (e) {
      el.textContent = "读取失败: " + e.message;
      return;
    }
    if (!r || !r.ok) {
      el.textContent = r && r.error || "读取失败";
      return;
    }
    el.textContent = r.path;
    $("#browseSelect").dataset.path = r.path;
    let html13 = "";
    if (r.parent) html13 += `<div class="browse-item" data-path="${esc(r.parent)}">${icon("upload")} 上级目录</div>`;
    if (!r.dirs || !r.dirs.length) html13 += '<div class="hint">（无子目录）</div>';
    (r.dirs || []).forEach((d) => {
      const full = r.path === "/" ? "/" + d : r.path + "/" + d;
      html13 += `<div class="browse-item" data-path="${esc(full)}">${icon("folder")} ${esc(d)}</div>`;
    });
    $("#browseList").innerHTML = html13;
    $("#browseList").querySelectorAll(".browse-item").forEach((el2) => {
      el2.addEventListener("click", () => loadBrowse(el2.dataset.path));
    });
  }
  function bindBrowse() {
    if (!$("#browseMask")) return;
    $("#browsePathBtn").addEventListener("click", () => openBrowse($("#set-downloadPath")));
    $("#browseClose").addEventListener("click", () => {
      $("#browseMask").style.display = "none";
    });
    $("#browseMask").addEventListener("click", (e) => {
      if (e.target === $("#browseMask")) $("#browseMask").style.display = "none";
    });
    $("#browseSelect").addEventListener("click", () => {
      const p = $("#browseSelect").dataset.path || "";
      if (browseTargetInput && p) {
        browseTargetInput.value = p;
        $("#browseMask").style.display = "none";
      }
    });
  }
  function bindSettings() {
    bindSettingsFields();
    bindSettingsSave();
    bindSettingsPassword();
    bindSettingsAccountCheck();
    bindSettingsIndex();
    bindSettingsRename();
    bindSettingsData();
  }
  function bindSettingsFields() {
    const aria2Input = $("#set-aria2Path");
    if (aria2Input) {
      aria2Input.addEventListener("blur", () => checkAria2Device(aria2Input.value));
      aria2Input.addEventListener("input", () => checkAria2Device(aria2Input.value));
    }
    const tplEl = $("#set-fileNameTemplate");
    if (tplEl) {
      tplEl.addEventListener("input", () => {
        const ok = tplEl.value.indexOf("{ID}") >= 0;
        tplEl.style.outline = ok ? "" : "2px solid var(--fail)";
      });
    }
  }
  function readPathSettings() {
    const tpl = $("#set-fileNameTemplate").value.trim().replace(/\.(mp4|webm|mov|mkv|m4v)$/i, "");
    if (tpl.indexOf("{ID}") < 0) return null;
    return {
      downloadPath: $("#set-downloadPath").value.trim(),
      fileNameTemplate: tpl
    };
  }
  function readLikedSettings() {
    return {
      showLikedInSearch: $("#set-showLikedInSearch") ? $("#set-showLikedInSearch").checked : true,
      autoLike: $("#set-autoLike") ? $("#set-autoLike").checked : false,
      autoFollow: $("#set-autoFollow") ? $("#set-autoFollow").checked : false
    };
  }
  function readPlaySettings() {
    return {
      playPublic: $("#set-playPublic") ? $("#set-playPublic").checked : true
    };
  }
  function readBackendSettings() {
    return {
      downloadBackend: $("#set-downloadBackend").value,
      concurrency: parseInt($("#set-concurrency").value, 10) || 3,
      downloadToggles: {
        video: $("#set-dlVideo") ? $("#set-dlVideo").checked : true,
        json: $("#set-dlJson") ? $("#set-dlJson").checked : true
      },
      aria2Path: $("#set-aria2Path").value.trim(),
      aria2Token: $("#set-aria2Token").value,
      iwaraCfgIp: $("#set-iwaraCfgIp").value.trim(),
      aria2Dns: $("#set-aria2Dns").value.trim()
    };
  }
  function readCredSettings() {
    const credText = $("#cookieInput").value;
    if (!credText || !credText.trim()) return {};
    return { iwaraCookie: credText };
  }
  function bindSettingsSave() {
    function bindCard(btnId, readFn, statusId, onOk = null) {
      const btn = $("#" + btnId);
      if (!btn) return;
      btn.addEventListener("click", async () => {
        const st = statusId ? $("#" + statusId) : null;
        try {
          const body = readFn();
          if (!body) {
            if (st) setStatus(st, "文件名模板必须含 {ID}，封面和 json 靠这个 id 对视频", "err");
            showToast("文件名模板必须含 {ID}", "err");
            return;
          }
          const r = await api("/api/settings", "POST", body);
          if (r.ok !== true) throw new Error(r.error || "保存失败");
          if (st) setStatus(st, "已保存", "ok");
          showToastIcon("check", "已保存设置", "ok");
          if (onOk) onOk(r);
          else afterCardSaved(r);
        } catch (e) {
          if (st) setStatus(st, e.message, "err");
          showToastIcon("x", "保存失败：" + e.message, "err");
        }
      });
    }
    bindCard("savePathBtn", readPathSettings, "pathStatus");
    bindCard("saveLikedBtn", readLikedSettings, "likedStatus");
    bindCard("savePlayBtn", readPlaySettings, "playStatus");
    bindCard("saveBackendBtn", readBackendSettings, "backendStatus");
    bindCard("saveCookieBtn", readCredSettings, "cookieStatus", afterCredSaved);
  }
  function afterCardSaved(r) {
    fillSettings(r.settings);
    if (kwType() === "users") loadFollowingUsers();
    refreshIwaraBadge();
  }
  function afterCredSaved(r) {
    const cookieEl = $("#cookieInput");
    if (cookieEl) {
      cookieEl.value = "";
      cookieEl.placeholder = "已保存（再贴新凭证才会覆盖；留空不改）";
      cookieEl.dataset.filled = "1";
    }
    afterCardSaved(r);
  }
  function bindSettingsPassword() {
    $("#changePwdBtn").addEventListener("click", async () => {
      const pwd = $("#newPwd").value;
      if (!pwd || pwd.length < 4) {
        setStatus($("#pwdStatus"), "密码至少 4 位", "err");
        return;
      }
      try {
        const oldPwd = $("#oldPwd").value;
        const r = await api("/api/change-password", "POST", { password: pwd, oldPassword: oldPwd });
        if (r.ok !== true) throw new Error(r.error || "失败");
        setStatus($("#pwdStatus"), "已修改", "ok");
        $("#newPwd").value = "";
        $("#oldPwd").value = "";
      } catch (e) {
        setStatus($("#pwdStatus"), e.message, "err");
      }
    });
  }
  function bindSettingsAccountCheck() {
    $("#loginCheckBtn").addEventListener("click", async () => {
      const el = $("#loginStatus");
      el.textContent = "检测中…";
      try {
        const r = okBody(await api("/api/account-check"));
        updateIwaraUserBadge(r);
        el.innerHTML = formatIwaraLoginBlock(r);
        el.className = "login-detect " + (r.warnLevel === "expired" || !r.loggedIn || !r.cookieSet ? "err" : r.warnLevel === "warn" ? "warn" : "ok");
        if (r.loggedIn && kwType() === "users") loadFollowingUsers();
      } catch (e) {
        el.textContent = e.message;
        el.className = "status err";
      }
    });
  }
  function bindSettingsIndex() {
    $("#exportIndexBtn").addEventListener("click", async () => {
      const st = $("#indexStatus");
      setStatus(st, "正在导出索引…");
      try {
        const r = await fetch("/api/index/export", { credentials: "same-origin" });
        if (r.status === 401) {
          location.href = "/login.html";
          return;
        }
        if (!r.ok) {
          const j = await r.json().catch(() => ({}));
          throw new Error(j.error || "导出失败");
        }
        const blob = await r.blob();
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = BRAND.prefix + "-index-" + (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) + ".jsonl";
        a.click();
        URL.revokeObjectURL(a.href);
        setStatus(st, "已导出 " + BRAND.prefix + "-index.jsonl", "ok");
      } catch (e) {
        setStatus(st, "导出失败: " + (e && e.message || e), "err");
      }
    });
    $("#importIndexBtn").addEventListener("click", () => {
      $("#importIndexFile").click();
    });
    $("#importIndexFile").addEventListener("change", async (ev) => {
      const file = ev.target.files && ev.target.files[0];
      const st = $("#indexStatus");
      if (!file) return;
      setStatus(st, "正在导入 " + file.name + " …");
      try {
        const text = await file.text();
        const r = await api("/api/index/import", "POST", { json: text });
        if (r.ok !== true) throw new Error(r.error || "导入失败");
        setStatus(st, "导入完成：新增 " + r.added + "，更新 " + r.updated + "，合计 " + r.count, "ok");
      } catch (e) {
        setStatus(st, "导入失败: " + (e && e.message || e), "err");
      } finally {
        ev.target.value = "";
      }
    });
    $("#scanIndexBtn").addEventListener("click", async () => {
      const st = $("#indexStatus");
      setStatus(st, "正在扫描下载目录…");
      try {
        const r = await api("/api/index/scan", "POST", {});
        if (r.ok !== true) throw new Error(r.error || "扫描失败");
        setStatus(st, "扫描完成：读 " + r.filesRead + " 个 json，用 " + r.filesUsed + " 个；新增 " + r.added + "，更新 " + r.updated + "，合计 " + r.count, "ok");
      } catch (e) {
        setStatus(st, "扫描失败: " + (e && e.message || e), "err");
      }
    });
  }
  function bindSettingsRename() {
    if ($("#renamePreviewBtn")) $("#renamePreviewBtn").addEventListener("click", () => runRenameFiles(true));
    if ($("#renameGoBtn")) $("#renameGoBtn").addEventListener("click", () => {
      runRenameFiles(false);
    });
    if ($("#renamePlan")) $("#renamePlan").addEventListener("click", async (ev) => {
      const btn = ev.target && ev.target.closest && ev.target.closest(".rename-force-btn");
      if (!btn) return;
      const from = btn.getAttribute("data-from");
      if (!from) return;
      btn.disabled = true;
      await runRenameFiles(false, { forceFrom: from });
    });
  }
  function renderRenameErrors(errors) {
    return (errors || []).map((e) => {
      const force = e.canForce ? '<button type="button" class="mm-retry-btn rename-force-btn" data-from="' + esc(e.from) + '">强制执行</button>' : "";
      return '<div class="item fail"><span class="item-name">' + esc(e.from) + " → " + esc(e.to || "") + "：" + esc(e.error) + "</span>" + force + "</div>";
    }).join("");
  }
  async function runRenameFiles(dryRun, extra = null) {
    const st = $("#renameStatus");
    const el = $("#renamePlan");
    extra = extra || {};
    if (st) st.textContent = extra.forceFrom ? "强制覆盖中…" : dryRun ? "扫描中…" : "执行中…";
    try {
      const body = Object.assign({ dryRun }, extra);
      const r = await api("/api/rename-files", "POST", body);
      if (!r.ok) throw new Error(r.error || "失败");
      if (dryRun) {
        const rows = (r.plan || []).slice(0, 200).map((row) => {
          const warn = row.exists ? " " + icon("alert") + "目标已存在（确认执行后可单条强制覆盖）" : "";
          return '<div class="item"><span class="item-name">' + diffArrow(row.fromName, row.toName) + warn + "</span></div>";
        }).join("");
        if (el) el.innerHTML = rows || '<div class="empty">没有需要改名的文件</div>';
        if (st) st.textContent = "视频 " + (r.videoCount || 0) + "，json " + (r.indexCount || 0) + "，待改名 " + (r.count || 0) + (r.skipped ? "，跳过 " + r.skipped : "");
      } else {
        if (st) st.textContent = "已改名 " + (r.renamed || 0) + "，失败 " + (r.failed || 0);
        if (el) {
          const okRows = (r.items || []).map((it) => '<div class="item"><span class="item-name">' + esc(it.from) + " → " + esc(it.to) + "</span></div>").join("");
          el.innerHTML = okRows + renderRenameErrors(r.errors);
        }
        showFeedback("已改名 " + (r.renamed || 0) + "，失败 " + (r.failed || 0), r.failed ? "err" : "ok");
      }
    } catch (e) {
      if (st) st.textContent = e.message || String(e);
      showFeedback(e.message || String(e), "err");
    }
  }
  function bindSettingsData() {
    $("#exportDataBtn").addEventListener("click", async () => {
      const st = $("#dataStatus");
      setStatus(st, "正在导出…");
      try {
        const r = await fetch("/api/data/export", { credentials: "same-origin" });
        if (r.status === 401) {
          location.href = "/login.html";
          return;
        }
        if (!r.ok) {
          const j = await r.json().catch(() => ({}));
          throw new Error(j.error || "导出失败");
        }
        const blob = await r.blob();
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = BRAND.prefix + "-userdata-" + (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) + ".zip";
        a.click();
        URL.revokeObjectURL(a.href);
        setStatus(st, "已导出用户数据 zip（含全部清单文件）", "ok");
      } catch (e) {
        setStatus(st, "导出失败: " + (e && e.message || e), "err");
      }
    });
    $("#importDataBtn").addEventListener("click", () => {
      $("#importDataFile").click();
    });
    $("#importDataFile").addEventListener("change", async (ev) => {
      const file = ev.target.files && ev.target.files[0];
      const st = $("#dataStatus");
      if (!file) return;
      setStatus(st, "正在导入 " + file.name + " …");
      try {
        const b64 = await new Promise((resolve, reject) => {
          const fr = new FileReader();
          fr.onload = () => resolve(String(fr.result).split(",")[1] || "");
          fr.onerror = reject;
          fr.readAsDataURL(file);
        });
        if (!b64) throw new Error("读取文件失败");
        const r = await api("/api/data/import", "POST", { data: b64 });
        if (r.ok !== true) throw new Error(r.error || "导入失败");
        const login = r.login || {};
        if (login.loggedIn) {
          setStatus(st, "导入完成：恢复 " + r.restored.length + " 个文件。Iwara 已登录 " + (login.username || login.user || "") + (login.remainingDays != null ? "，剩 " + Math.floor(login.remainingDays) + " 天" : ""), "ok");
        } else {
          setStatus(st, "导入完成：恢复 " + r.restored.length + " 个文件。Iwara 登录失败：" + (login.error || "未知") + "。", login.error ? "err" : "ok");
        }
        refreshIwaraBadge();
      } catch (e) {
        setStatus(st, "导入失败: " + (e && e.message || e), "err");
      } finally {
        ev.target.value = "";
      }
    });
  }

  // web/src/clock.ts
  function tickClock() {
    const dateEl = $("#serverDate");
    const clockEl = $("#serverClock");
    const el = $("#serverTime");
    if (!el && !dateEl && !clockEl) return;
    const d = /* @__PURE__ */ new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const date = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    const time = pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
    if (dateEl) dateEl.textContent = date;
    if (clockEl) clockEl.textContent = time;
    if (!dateEl && el) el.textContent = date + " " + time;
  }

  // web/src/task.ts
  function bindBatch() {
    $("#batchBtn").addEventListener("click", async () => {
      const ids = parseVideoIds($("#batchInput").value);
      if (!ids.length) {
        setStatus($("#batchStatus"), "请输入链接或 ID", "err");
        return;
      }
      $("#batchBtn").disabled = true;
      setStatus($("#batchStatus"), "启动中…");
      try {
        const items = ids.map((id) => ({ id }));
        const r = await api("/api/download", "POST", { items });
        if (r.ok !== true) throw new Error(r.error || "启动失败");
        setStatus($("#batchStatus"), "已启动后台下载（" + ids.length + " 个），进度见「下载进度」", "ok");
        switchTab("progress");
      } catch (e) {
        setStatus($("#batchStatus"), "失败：" + e.message, "err");
      }
      $("#batchBtn").disabled = false;
    });
    $("#clearBtn").addEventListener("click", () => {
      $("#batchInput").value = "";
      setStatus($("#batchStatus"), "");
    });
  }
  async function refreshTask() {
    try {
      const t = await api("/api/task");
      if (t.ok !== true) return;
      renderTask(t.task);
    } catch (_) {
    }
  }
  var ROW_ACTIONS = {
    "mm-retry-btn": { path: "/api/task/retry", ok: "已重试", err: "重试失败", refresh: true },
    "mm-pause-btn": { path: "/api/task/pause", refresh: true },
    "mm-resume-btn": { path: "/api/task/resume", refresh: true },
    "mm-stop-btn": { path: "/api/task/stop", refresh: true },
    // 2026-09-04：下载完单项从列表拿掉，文案叫「移除」不是「跳过」；接口仍是 remove-item，不删文件
    "mm-skip-btn": { path: "/api/task/remove-item", ok: "已移除（文件仍在）", err: "移除失败" }
  };
  function bindTaskButtons() {
    const manual = [
      ["#pauseBtn", "/api/task/pause"],
      ["#resumeBtn", "/api/task/resume"],
      ["#stopBtn", "/api/task/stop"]
    ];
    for (const [sel, path] of manual) {
      const el = $(sel);
      if (!el) continue;
      el.addEventListener("click", async () => {
        if (sel === "#stopBtn" && !confirmDanger("终止当前下载任务？列表会被清空，已下载的文件保留。")) return;
        el.disabled = true;
        await api(path, "POST", {});
        await refreshTask();
      });
    }
    const simple = [
      ["#retryBtn", "/api/task/retry", (r) => "已重试失败项", "重试失败"],
      ["#clearFailBtn", "/api/task/clear-failed", (r) => "已清除失败 " + (r.removed || 0) + " 项（文件仍在）", "清除失败"],
      ["#clearDoneBtn", "/api/task/remove-completed", (r) => "已清除完成 " + (r.removed || 0) + " 项（文件仍在）", "清除失败"]
    ];
    for (const [sel, path, okMsg, errMsg] of simple) {
      const el = $(sel);
      if (!el) continue;
      el.addEventListener("click", async () => {
        if (sel === "#clearFailBtn" && !confirmDanger("清除全部失败项？它们会从列表移除（文件保留）。")) return;
        if (sel === "#clearDoneBtn" && !confirmDanger("清除全部已完成项？它们会从列表移除（文件保留）。")) return;
        const r = await api(path, "POST", {});
        if (r && r.ok) showFeedback(okMsg(r), "ok");
        else showFeedback(r && r.error || errMsg, "err");
      });
    }
  }
  function bindRowActions() {
    const list = $("#taskList");
    if (!list || list._rmBound) return;
    list._rmBound = true;
    list.addEventListener("click", async (ev) => {
      const target = ev.target;
      if (!target || !target.closest) return;
      const hit = Object.keys(ROW_ACTIONS).find((cls) => target.closest("button." + cls));
      if (!hit) return;
      const id = target.closest("button." + hit).getAttribute("data-id");
      if (!id) return;
      const act = ROW_ACTIONS[hit];
      const r = await api(act.path, "POST", { id });
      if (act.ok) showFeedback(r && r.ok ? act.ok : r && r.error || act.err, r && r.ok ? "ok" : "err");
      if (act.refresh) await refreshTask();
    });
  }
  function bindProgress() {
    bindTaskButtons();
    bindRowActions();
    startTaskPoll();
  }
  function startTaskPoll() {
    if (taskPollTimer) clearInterval(taskPollTimer);
    let inFlight = false;
    const tick = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const r = await api("/api/task");
        if (r.ok !== true) return;
        renderTask(r.task);
        if (searchResults.length) {
          const meta = await refreshLikedMeta();
          if (meta && meta.changed) updateLikedBadges();
        }
      } catch (_) {
      } finally {
        inFlight = false;
      }
    };
    tick();
    setTaskPollTimer(setInterval(tick, 1500));
  }
  function rowDisplayName(it) {
    const id = String(it.id || "");
    const file = String(it.file || "");
    const title = String(it.title || "");
    if (file && id && file.indexOf(id) >= 0 && file !== id + ".mp4") return file;
    if (title && title !== id) return title;
    return file || title || id;
  }
  function ensureTaskRow(listEl, it) {
    const row = document.createElement("div");
    row.className = "item";
    row.innerHTML = '<div class="row-thumb"></div><span class="icon"></span><span class="item-name"></span><span class="status-text"></span>';
    return row;
  }
  function renderTask(task) {
    const items = renderTaskHeader(task);
    if (!items || !items.length) return;
    const now = Date.now();
    const listEl = $("#taskList");
    if (listEl.querySelector(".empty")) listEl.innerHTML = "";
    const pr = window.partialRefresh;
    if (pr && typeof pr.patchList === "function") {
      pr.patchList(listEl, items, {
        key: "task",
        createRow: ensureTaskRow,
        renderRow: function(row, it) {
          renderTaskRow(row, it, now);
        },
        removeStale: true
      });
      return;
    }
    const seen = /* @__PURE__ */ new Set();
    for (const it of items) {
      if (!it.id) continue;
      seen.add(it.id);
      let row = listEl.querySelector('[data-task-id="' + CSS.escape(it.id || "") + '"]');
      if (!row) {
        row = ensureTaskRow(listEl, it);
        row.setAttribute("data-task-id", it.id || "");
        listEl.appendChild(row);
      }
      renderTaskRow(row, it, now);
    }
    Array.from(listEl.querySelectorAll("[data-task-id]")).forEach((el) => {
      if (!seen.has(el.getAttribute("data-task-id"))) el.remove();
    });
  }
  function renderTaskHeader(task) {
    const stateText = { running: "下载中", idle: "空闲", paused: "已暂停" };
    $("#taskState").textContent = task ? stateText[task.status] || task.status : "无任务";
    updateSpeedHud(task);
    if (!task || !(task.items || []).length) {
      $("#progressFill").style.width = "0%";
      $("#taskMeta").textContent = "尚未开始下载";
      $("#taskList").innerHTML = '<div class="empty">暂无任务</div>';
      $("#pauseBtn").disabled = true;
      $("#resumeBtn").disabled = true;
      $("#stopBtn").disabled = true;
      $("#retryBtn").disabled = true;
      if ($("#clearFailBtn")) $("#clearFailBtn").disabled = true;
      if ($("#clearDoneBtn")) $("#clearDoneBtn").disabled = true;
      return null;
    }
    const items = task.items || [];
    const doneN = items.filter((it) => it.state === "done" || it.state === "skipped" || it.state === "submitted").length;
    const failN = items.filter((it) => it.state === "failed" || it.state === "error").length;
    const pct = items.length ? Math.round(doneN / items.length * 100) : 0;
    $("#progressFill").style.width = pct + "%";
    $("#taskMeta").textContent = "完成 " + doneN + " / " + items.length + "，失败 " + failN + (task.backend ? " · 后端 " + task.backend : "");
    $("#pauseBtn").disabled = task.status !== "running";
    $("#resumeBtn").disabled = task.status !== "paused";
    $("#stopBtn").disabled = task.status === "idle";
    $("#retryBtn").disabled = failN === 0;
    if ($("#clearFailBtn")) $("#clearFailBtn").disabled = failN === 0;
    if ($("#clearDoneBtn")) $("#clearDoneBtn").disabled = doneN === 0;
    return items;
  }
  function renderTaskRow(row, it, now) {
    const bytes = it.doneBytes || 0;
    let speedStr = "";
    if (it.state === "downloading") {
      const prev = lastBytes.get(it.id);
      if (prev && now > prev.t) {
        const sp = (bytes - prev.bytes) / ((now - prev.t) / 1e3);
        speedStr = fmtSpeed(sp);
      }
      lastBytes.set(it.id, { t: now, bytes });
    }
    const statusIcon = it.state === "done" || it.state === "skipped" || it.state === "submitted" ? icon("check") : it.state === "failed" || it.state === "error" ? icon("x") : it.state === "downloading" ? icon("download") : icon("dot");
    const cls = it.state === "failed" || it.state === "error" ? "fail" : it.state === "downloading" ? "" : "ok";
    const barCls = it.state === "failed" || it.state === "error" ? "row-bar-fail" : it.state === "downloading" ? "row-bar-active" : it.state === "done" || it.state === "skipped" || it.state === "submitted" ? "row-bar-ok" : "row-bar-pending";
    const p = Math.max(0, Math.min(100, it.progress || 0));
    const displayName = rowDisplayName(it);
    const meta = [it.author, speedStr, it.error].filter(Boolean).join(" · ");
    row.className = "item " + cls;
    const thumbUrl = "/api/thumb?id=" + encodeURIComponent(it.id);
    refreshRowThumb(row, thumbUrl);
    const iconEl = row.querySelector(".icon");
    if (iconEl) iconEl.innerHTML = statusIcon;
    updateRowName(row, displayName, p, barCls);
    const actBtns = rowActionButtons(it);
    updateRowStatus(row, it, p, speedStr, meta, actBtns);
  }
  function refreshRowThumb(row, thumbUrl) {
    let thumb = row.querySelector(".row-thumb");
    function bindThumbRetry(img) {
      img.onerror = function() {
        var n = Number(this.dataset.try || 0) + 1;
        this.dataset.try = String(n);
        var el = this;
        var wait = n < 8 ? 400 * n : 2e3;
        setTimeout(function() {
          el.style.display = "";
          el.src = thumbUrl + "&r=" + Date.now();
        }, wait);
      };
      img.onload = function() {
        this.style.display = "";
        this.dataset.try = "0";
      };
    }
    if (thumb && thumb.tagName !== "IMG") {
      const img = document.createElement("img");
      img.className = "row-thumb";
      img.alt = "";
      img.loading = "lazy";
      bindThumbRetry(img);
      img.src = thumbUrl;
      row.replaceChild(img, thumb);
    } else if (thumb && thumb.tagName === "IMG" && thumb.style.display === "none") {
      bindThumbRetry(thumb);
      thumb.style.display = "";
      thumb.src = thumbUrl + "&r=" + Date.now();
    }
  }
  function updateRowName(row, displayName, p, barCls) {
    let nameEl = row.querySelector(".item-name");
    if (!nameEl) return;
    let bar = nameEl.querySelector(".row-bar");
    if (!bar) {
      nameEl.textContent = displayName;
      bar = document.createElement("span");
      bar.innerHTML = '<span class="row-bar-fill" style="width:0%"></span>';
      nameEl.appendChild(bar);
    } else if (nameEl.firstChild && nameEl.firstChild.nodeType === 3) {
      if (nameEl.firstChild.textContent !== displayName) nameEl.firstChild.textContent = displayName;
    } else {
      nameEl.insertBefore(document.createTextNode(displayName), bar);
    }
    bar.className = "row-bar " + barCls;
    const fill = bar.querySelector(".row-bar-fill");
    if (fill) fill.style.width = p + "%";
  }
  function rowActionButtons(it) {
    let actBtns = "";
    if (it.id) {
      actBtns += '<a class="mm-play-btn btn ghost" href="/' + encodeURIComponent(it.id) + '" target="_blank" rel="noopener" title="本地播放">' + icon("play") + " 播放</a>";
    }
    if (it.id && it.state === "downloading") {
      actBtns += '<button type="button" class="mm-pause-btn" data-id="' + esc(it.id) + '" title="暂停这一条">' + icon("pause") + ' 暂停</button><button type="button" class="mm-stop-btn" data-id="' + esc(it.id) + '" title="终止这一条（不删文件）">' + icon("stop") + " 终止</button>";
    } else if (it.id && it.state === "paused") {
      actBtns += '<button type="button" class="mm-resume-btn" data-id="' + esc(it.id) + '" title="继续这一条">' + icon("play") + ' 继续</button><button type="button" class="mm-stop-btn" data-id="' + esc(it.id) + '" title="终止这一条（不删文件）">' + icon("stop") + " 终止</button>";
    } else if (it.id && it.state === "stopped") {
      actBtns += '<button type="button" class="mm-resume-btn" data-id="' + esc(it.id) + '" title="重新入队">' + icon("play") + ' 继续</button><button type="button" class="mm-skip-btn" data-id="' + esc(it.id) + '" title="从列表移除（不删文件）">' + icon("ban") + " 移除</button>";
    } else if (it.id && (it.state === "failed" || it.state === "error" || it.state === "retry-wait")) {
      actBtns += '<button type="button" class="mm-retry-btn" data-id="' + esc(it.id) + '" title="重试下载此视频">' + icon("refresh") + ' 重试</button><button type="button" class="mm-skip-btn" data-id="' + esc(it.id) + '" title="从列表移除（不删文件）">' + icon("ban") + " 移除</button>";
    } else if (it.id && (it.state === "done" || it.state === "skipped" || it.state === "submitted")) {
      actBtns += '<button type="button" class="mm-skip-btn" data-id="' + esc(it.id) + '" title="从列表移除（不删文件）">' + icon("ban") + " 移除</button>";
    }
    return actBtns;
  }
  function updateRowStatus(row, it, p, speedStr, meta, actBtns) {
    const statusEl = row.querySelector(".status-text");
    if (!statusEl) return;
    const text = (it.state || "") + " " + p + "% " + speedStr + " " + fmtSize(it.doneBytes) + (it.total ? " / " + fmtSize(it.total) : "");
    if (statusEl.getAttribute("data-act") !== actBtns || statusEl.getAttribute("data-meta") !== meta) {
      statusEl.setAttribute("data-act", actBtns);
      statusEl.setAttribute("data-meta", meta);
      statusEl.innerHTML = esc(text) + actBtns + "<br>" + esc(meta);
    } else {
      const first = statusEl.childNodes[0];
      if (first && first.nodeType === 3) first.textContent = text + " ";
      else statusEl.innerHTML = esc(text) + actBtns + "<br>" + esc(meta);
    }
  }

  // web/product/panels/download.ts
  var html = `
<div class="card">
  <h2>下载视频</h2>
  <p class="hint">每行一个视频链接或视频 ID</p>
  <textarea id="batchInput" aria-label="视频链接或视频 ID 列表" rows="8" placeholder="每行一个视频链接或视频 ID" style="width:100%"></textarea>
  <div class="row mt">
    <button class="primary" id="batchBtn" type="button">开始下载</button>
    <button class="ghost" id="clearBtn" type="button">清空</button>
  </div>
  <div class="status" id="batchStatus"></div>
</div>
<div class="card">
  <h2>下载流程说明</h2>
  <p class="hint">① 解析视频 ID，每次重新向 Iwara 拉取 fresh 直链（直链会过期，不可复用）<br>
  ② 按文件名模板生成保存名（默认 Iwara_-_{TITLE}_[{ID}]_[{QUALITY}].mp4）<br>
  ③ 直连后端：IP 直连 Cloudflare 边缘，失败自动换 CDN 子域并断点续传<br>
  ④ Aria2 后端：把直链推到 RPC，进度请到 Aria2 WebUI 查看</p>
</div>
  
`;
  function mount() {
    bindBatch();
  }

  // web/product/panels/progress.ts
  var html2 = `
<div class="card">
  <h2>下载进度</h2>
  <div class="row">
    <span id="taskState" style="font-weight:600">无任务</span>
    <button id="pauseBtn" type="button" disabled>暂停</button>
    <button id="resumeBtn" type="button" disabled>继续</button>
    <button id="stopBtn" type="button" disabled class="danger">终止</button>
    <button id="retryBtn" type="button" disabled class="ghost">重试失败</button>
    <button id="clearFailBtn" type="button" class="ghost" title="从列表拿掉当前失败项（不删文件）">清除失败</button>
    <button id="clearDoneBtn" type="button" class="ghost" title="从列表拿掉已完成项（不删文件）">清除完成</button>
  </div>
  <div class="progress-wrap mt">
    <div class="progress-bar"><div class="progress-fill" id="progressFill" style="width:0%"></div></div>
  </div>
  <div id="taskMeta"></div>
  <div id="taskList" class="mt"></div>
</div>
  
`;
  function mount2() {
    bindProgress();
  }

  // web/product/panels/search.ts
  var html3 = `
<div class="card">
  <h2>搜索视频</h2>
  <p class="hint">关键词搜索对齐官网。默认视频：<code>/search?type=videos&amp;query=&amp;sort=date</code>。选作者：<code>/search?type=users&amp;query=&amp;sort=relevance</code>，此时才加载关注列表，并复用同一个关键词框。关键词与按时间搜索的结果都显示在下方「搜索结果」里。</p>
  <div class="row">
    <label class="toggle-button"><input type="checkbox" id="filterNormal" checked>普通</label>
    <label class="toggle-button"><input type="checkbox" id="filterNsfw" checked>R18</label>
  </div>
  <div class="row mt">
    <label>类型
      <select id="kwType">
        <option value="videos" selected>视频</option>
        <option value="users">作者</option>
      </select>
    </label>
    <div style="position:relative;flex:1;min-width:220px">
      <label>关键词
        <input type="text" id="kwInput" placeholder="输入关键词" style="width:100%;min-width:220px" autocomplete="off">
      </label>
      <div class="combo-list" id="kwUserCombo" style="display:none"></div>
    </div>
    <button class="primary" id="kwSearchBtn" type="button">关键词搜索</button>
  </div>
  <div class="status" id="kwStatus"></div>
  <div class="row mt">
    <label>开始日期 <input type="date" id="searchStart"></label>
    <button class="ghost" id="earliestBtn" type="button" title="设为最早（2000-01-01）">最早</button>
    <label>结束日期 <input type="date" id="searchEnd"></label>
    <button class="primary" id="searchBtn" type="button">按时间搜索</button>
    <button class="ghost" id="stopSearchBtn" type="button" style="display:none">停止搜索</button>
  </div>
  <div class="status" id="searchStatus"></div>
</div>
<div class="card">
  <h2>搜索结果 <span id="resultCount" class="sub"></span></h2>
  <div class="row" style="margin-bottom:8px">
    <button class="primary" id="selectAllBtn" type="button" title="只勾选符合上方「普通/R18 筛选」的结果">全选</button>
    <button class="ghost" id="selectNoneBtn" type="button">全不选</button>
    <button class="success" id="downloadSelectedBtn" type="button">下载勾选项</button>
    <button class="ghost" id="saveSearchBtn" type="button" title="把当前搜索结果覆盖写入 search_cache.json">保存</button>
    <button class="ghost" id="clearSearchBtn" type="button">清空列表</button>
    <button class="ghost" id="exportSearchBtn" type="button" title="导出当前搜索结果记录为 JSON 文件">导出记录</button>
    <button class="ghost" id="importSearchBtn" type="button" title="上传 JSON 文件导入搜索记录（按 id 合并）">导入记录</button>
    <input type="file" id="importSearchFile" accept=".json,application/json" aria-label="导入搜索记录" style="display:none">
  </div>
  <div class="result-list" id="searchResultList"><div class="empty">尚未搜索</div></div>
</div>
  
`;
  function mount3() {
    bindSearch();
  }

  // web/product/sections/paths.ts
  var html4 = `
<div class="card">
      <h2>下载路径与命名</h2>
      <p class="hint">直连后端填本机路径；Aria2 后端填 Aria2 所在机器上的路径。模板不要写 <code>.mp4</code>，保存时自动补扩展名。</p>
      <div class="row" style="align-items:flex-end">
        <label style="flex:1">下载根目录
          <input type="text" id="set-downloadPath" placeholder="下载路径根目录" style="width:100%">
        </label>
        <button class="ghost" id="browsePathBtn" type="button" title="读取本地选择目录" aria-label="读取本地选择目录">${icon("folder-open")}</button>
      </div>
      <div class="row mt">
        <label style="flex:1">文件名模板
          <input type="text" id="set-fileNameTemplate" placeholder="Iwara_-_{TITLE}_[{ID}]_[{QUALITY}]" style="width:100%">
        </label>
      </div>
      <p class="hint" style="margin-top:8px">必须含 <code>{ID}</code>：封面 <code>&lt;id&gt;.jpg</code>、json、视频文件都靠这个 id 对上。其它变量：<code>{TITLE}</code> 标题　<code>{ALIAS}</code> 作者显示名　<code>{AUTHOR}</code> 作者用户名　<code>{QUALITY}</code> 清晰度　<code>{UPLOADTIME}</code> 上传时间　<code>{NOWTIME}</code> 下载时间</p>
        <p class="hint">模板里的 <code>/</code> 是目录分隔：写 <code>{AUTHOR}/Iwara_-_{TITLE}_[{ID}]</code> 即按作者分目录；不写 <code>/</code> 则直接存下载根目录。</p>
      <div class="row mt">
        <button class="primary" id="savePathBtn" type="button">${icon("save")} 保存路径与命名</button>
        <span class="status" id="pathStatus"></span>
      </div>
      <h3 style="margin:14px 0 8px;font-size:14px;color:var(--primary)">${icon("pencil")} 按模板重命名文件</h3>
      <p class="hint" style="margin:4px 0 8px">只认 json/index 里的 id。预览后点确认执行（无弹窗）。目标已存在会失败，可对那一条点「强制执行」覆盖重复。</p>
      <div class="row">
        <button id="renamePreviewBtn" type="button">预览重命名计划</button>
        <button id="renameGoBtn" type="button">确认执行</button>
        <span class="status" id="renameStatus"></span>
      </div>
      <div id="renamePlan"></div>
    </div>
`;

  // web/product/sections/liked.ts
  var html5 = `
<div class="card">
      <h2>点赞 / 关注</h2>
      <p class="hint">需已登录 Iwara。下载时自动点赞/关注失败不会中断下载。搜索标注依赖接口返回的 liked 字段。</p>
      <div class="row">
        <label class="toggle-button"><input type="checkbox" id="set-showLikedInSearch">搜索列表标注已点赞</label>
      </div>
      <div class="row mt">
        <label class="toggle-button"><input type="checkbox" id="set-autoLike">下载视频时自动点赞</label>
      </div>
      <div class="row mt">
        <label class="toggle-button"><input type="checkbox" id="set-autoFollow">下载视频时自动关注作者</label>
      </div>
      <div class="row mt">
        <button class="primary" id="saveLikedBtn" type="button">${icon("save")} 保存点赞/关注设置</button>
        <span class="status" id="likedStatus"></span>
      </div>
    </div>
`;

  // web/product/sections/play.ts
  var html6 = `
<div class="card">
      <h2>播放</h2>
      <div class="row">
        <label class="toggle-button"><input type="checkbox" id="set-playPublic" checked>视频播放公开（选中 = 免登录播放，不选 = 需服务端登录）</label>
      </div>
      <div class="row mt">
        <button class="primary" id="savePlayBtn" type="button">${icon("save")} 保存播放设置</button>
        <span class="status" id="playStatus"></span>
      </div>
    </div>
`;

  // web/product/sections/backend.ts
  var html7 = `
<div class="card">
      <h2>下载后端</h2>
      <div class="row">
        <label>后端
          <select id="set-downloadBackend">
            <option value="direct">直连（Node 下载，断点续传）</option>
            <option value="aria2">Aria2（JSON-RPC 推送）</option>
          </select>
        </label>
        <label>并发数 <input type="number" id="set-concurrency" min="1" max="32" style="width:70px"></label>
      </div>
      <div class="row mt">
        <label class="toggle-button"><input type="checkbox" id="set-dlVideo" checked>视频</label>
        <label class="toggle-button"><input type="checkbox" id="set-dlJson" checked>json（自己生成的索引）</label>
      </div>
      <p class="hint">下载内容只在设置里改；进度页不再改并发。</p>
      <div class="row mt">
        <label style="flex:1">Aria2 RPC <span class="badge" id="aria2SameBadge" style="display:none"></span>
          <input type="text" id="set-aria2Path" placeholder="RPC 地址" style="width:100%">
        </label>
      </div>
      <div class="row mt">
        <label style="flex:1">Aria2 Token
          <input type="password" id="set-aria2Token" placeholder="已保存则留空不改" style="width:100%">
        </label>
      </div>
      <div class="row mt">
        <label style="flex:1">Cloudflare 边缘 IP（直连 api.iwara.tv 目标）
          <input type="text" id="set-iwaraCfgIp" placeholder="104.26.12.12" style="width:100%">
        </label>
      </div>
      <div class="row mt">
        <label style="flex:1">Aria2 DNS（解析 *.iwara.tv；留空 = 不传）
          <input type="text" id="set-aria2Dns" placeholder="192.168.1.1" style="width:100%">
        </label>
      </div>
      <div class="row mt">
        <button class="primary" id="saveBackendBtn" type="button">${icon("save")} 保存下载后端</button>
        <span class="status" id="backendStatus"></span>
      </div>
    </div>
`;

  // web/product/sections/cred.ts
  var html8 = `
<div class="card">
      <h2>登录凭证</h2>
      <p class="hint">粘贴油猴脚本复制的组合文本（<code>Cookie=</code> / <code>Token=</code> / <code>AccessToken=</code>），或只填 Cookie。留空保存 = 不改已存凭证。</p>
      <div class="row">
        <label style="flex:1">Cookie / 凭证文本
          <textarea id="cookieInput" rows="4" placeholder="粘贴新凭证后点保存；留空表示不改已保存的值" style="width:100%"></textarea>
        </label>
      </div>
      <div class="row mt">
        <button class="primary" id="saveCookieBtn" type="button">${icon("save")} 保存凭证</button>
        <span class="status" id="cookieStatus"></span>
      </div>
      <div class="row mt">
        <button id="loginCheckBtn" type="button">检测登录状态</button>
      </div>
      <pre id="loginStatus" class="login-detect"></pre>
    </div>
`;

  // web/product/sections/password.ts
  var html9 = `
<div class="card">
      <h2>修改密码</h2>
      <p class="hint">已设过密码时需先填旧密码；首次设置可留空。</p>
      <div class="row">
        <input type="password" id="oldPwd" placeholder="旧密码（已设密码时必填）" aria-label="旧密码" autocomplete="current-password" style="flex:1">
      </div>
      <div class="row mt">
        <input type="password" id="newPwd" placeholder="新密码（至少 4 位）" aria-label="新密码" autocomplete="new-password" style="flex:1">
        <button class="primary" id="changePwdBtn" type="button">修改</button>
      </div>
      <div class="status" id="pwdStatus"></div>
    </div>
`;

  // web/product/sections/index.ts
  var html10 = `
<div class="card">
      <h2>视频索引</h2>
      <p class="hint">总表 <code>${BRAND.prefix}-index.json</code>：以视频 id 为键，只存作者名/用户名、标题、fileId、时长、tags、上传日。不算 hash。下载目录本机可写则写到那里；Aria2 远程路径写不了时写到服务数据目录。可导入别人 dump，或扫描下载目录 json。</p>
      <div class="row">
        <button class="primary" id="exportIndexBtn" type="button">${icon("download")} 导出索引</button>
        <button class="ghost" id="importIndexBtn" type="button">${icon("upload")} 导入索引</button>
        <button class="ghost" id="scanIndexBtn" type="button">扫描下载目录</button>
        <input type="file" id="importIndexFile" accept=".json,application/json" aria-label="导入索引 json" style="display:none">
      </div>
      <div class="status" id="indexStatus"></div>
    </div>
`;

  // web/product/sections/data.ts
  var html11 = `
<div class="card">
      <h2>${icon("package")} 数据备份 / 恢复</h2>
      <p class="hint">导出为 zip：包含全部用户数据（配置、搜索记录、下载任务、索引/映射等，按 <code>userdata-manifest.json</code> 清单）。换机/重装后导入即可恢复。</p>
      <div class="row">
        <button class="primary" id="exportDataBtn" type="button">${icon("download")} 导出用户数据</button>
        <button class="ghost" id="importDataBtn" type="button">${icon("upload")} 导入用户数据</button>
        <input type="file" id="importDataFile" accept=".zip" aria-label="导入数据备份 zip" style="display:none">
      </div>
      <div class="status" id="dataStatus"></div>
    </div>
`;

  // web/product/sections/update.ts
  var html12 = `
<auto-update-settings base-path="/api/auto-update"></auto-update-settings>
`;

  // web/product/manifest.ts
  var manifest = {
    id: "iwara",
    brand: BRAND,
    tabs: [
      { id: "download", label: `${icon("download")} 下载`, html, mount },
      { id: "progress", label: `${icon("chart")} 下载进度`, html: html2, mount: mount2 },
      { id: "search", label: `${icon("search")} 搜索`, html: html3, mount: mount3 },
      { id: "settings", label: `${icon("gear")} 设置` }
      // 设置区绑定在 afterInit（等分区 HTML 注入后再 bindSettings）
    ],
    settings: {
      sections: [
        { id: "paths", title: "下载路径与命名", html: html4 },
        { id: "liked", title: "点赞 / 关注", html: html5 },
        { id: "play", title: "播放", html: html6 },
        { id: "backend", title: "下载后端", html: html7 },
        { id: "cred", title: "登录凭证", html: html8 },
        { id: "password", title: "修改密码", html: html9 },
        { id: "index", title: "视频索引", html: html10 },
        { id: "data", title: `${icon("package")} 数据备份 / 恢复`, html: html11 },
        { id: "update", title: "自动更新", html: html12 }
      ]
    },
    afterInit: async () => {
      bindSettings();
      bindBrowse();
      tickClock();
      setInterval(tickClock, 1e3);
      try {
        const s = await api("/api/settings");
        if (s.ok) fillSettings(s.settings);
      } catch (_) {
      }
      ensureLikedMeta();
      if (kwType() === "users") loadFollowingUsers();
      refreshIwaraBadge();
      try {
        const c = await api("/api/search/cache");
        if (c.ok && c.cache && Array.isArray(c.cache.results) && c.cache.results.length) {
          setSearchResults(c.cache.results);
          renderSearchResults(true);
        }
      } catch (_) {
      }
      try {
        const st = await api("/api/search-status");
        if (st.ok && st.task && st.task.status === "running") {
          setSearchResults(st.task.results || searchResults);
          renderSearchResults(true);
          $("#stopSearchBtn").style.display = "inline-block";
          $("#searchBtn").disabled = true;
          startSearchPoll();
        }
      } catch (_) {
      }
    }
  };

  // web/product/main.ts
  boot(manifest);
})();
