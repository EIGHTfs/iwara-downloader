import { api } from "../shared/src/api.ts";
import { bindFollowingCombo, loadFollowingUsers, refreshLikedMeta, updateLikedBadges } from "./liked.ts";
import { searchPollTimer, searchResults, setSearchPollTimer, setSearchResults, settings } from "../shared/src/state.ts";
import { likedMeta } from "./state.ts";
import { switchTab } from "../shared/src/tabs.ts";
import { $, esc, setStatus } from "../shared/src/utils.ts";
import { showFeedback } from "./utils.ts";
import { BRAND } from "../product/brand.ts";

export function videoId(v) {
  return String((v && (v.id || v.modId)) || "");
}

export function videoNsfw(v) {
  if (!v) return false;
  if (v.isNsfw != null) return !!v.isNsfw;
  const r = String(v.rating || "").toLowerCase();
  return r === "ecchi" || r === "erotica" || r === "nsfw" || r === "explicit";
}

export function videoAuthor(v) {
  const u = (v && v.user) || {};
  return u.name || u.username || v.author || "";
}

export function localDate(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

export function applyRatingFilter(list) {
  const wantNormal = $("#filterNormal") ? $("#filterNormal").checked : true;
  const wantNsfw = $("#filterNsfw") ? $("#filterNsfw").checked : true;
  if (wantNormal && wantNsfw) return list;
  return list.filter((it) => (videoNsfw(it) ? wantNsfw : wantNormal));
}

export function bindSearch() {
  bindSearchDates();
  bindKwSearch();
  bindDateSearch();
  bindSearchStopClear();
  bindSearchExportImport();
  bindSearchSelectAll();
  bindSearchSave();
  bindSearchDownloadSelected();
}

// 搜索日期初始化 + 最早日期按钮

export function bindSearchDates() {
  // 开始和结束都默认今天（bindInputs 内部也会兜底，这里提前填好防闪烁）
  const today = (window.SearchDateRange && SearchDateRange.todayYmd()) || localDate(new Date());
  if ($("#searchStart") && !$("#searchStart").value) $("#searchStart").value = today;
  if ($("#searchEnd") && !$("#searchEnd").value) $("#searchEnd").value = today;
  if (window.SearchDateRange && $("#searchStart") && $("#searchEnd")) {
    SearchDateRange.bindInputs($("#searchStart"), $("#searchEnd"), function () {
      setStatus($("#searchStatus"), "已自动修正日期范围");
    });
  }

  $("#earliestBtn").addEventListener("click", () => {
    $("#searchStart").value = (window.SearchDateRange && SearchDateRange.EARLIEST) || "2000-01-01";
    if (window.SearchDateRange && $("#searchEnd")) {
      const r = SearchDateRange.enforceDateRules($("#searchStart").value, $("#searchEnd").value);
      $("#searchStart").value = r.startDate;
      $("#searchEnd").value = r.endDate;
    }
    setStatus($("#searchStatus"), "开始日期已设为最早（2000-01-01）");
  });
}

// 关键词搜索：按钮 + Enter + 类型切换 + 内容分级筛选

export function bindKwSearch() {
  $("#kwSearchBtn").addEventListener("click", runSearch);
  $("#kwInput").addEventListener("keydown", (e) => { if (e.key === "Enter") runSearch(); });
  bindFollowingCombo();
  if ($("#kwType")) {
    $("#kwType").addEventListener("change", onKwTypeChange);
    onKwTypeChange();
  }
  if ($("#filterNormal")) $("#filterNormal").addEventListener("change", () => { renderSearchResults(); });
  if ($("#filterNsfw")) $("#filterNsfw").addEventListener("change", () => { renderSearchResults(); });
}

// 按时间搜索启动

export function bindDateSearch() {
  $("#searchBtn").addEventListener("click", async () => {
    const range = window.SearchDateRange
      ? SearchDateRange.enforceDateRules($("#searchStart").value, $("#searchEnd").value)
      : { startDate: $("#searchStart").value || "2000-01-01", endDate: $("#searchEnd").value };
    if ($("#searchStart")) $("#searchStart").value = range.startDate;
    if ($("#searchEnd")) $("#searchEnd").value = range.endDate;
    const startDate = range.startDate || "2000-01-01";
    const endDate = range.endDate;
    if (!endDate) { setStatus($("#searchStatus"), "请选择结束日期", "err"); return; }
    const contentFilter = [];
    if ($("#filterNormal").checked) contentFilter.push("normal");
    if ($("#filterNsfw").checked) contentFilter.push("nsfw");
    if (!contentFilter.length) { setStatus($("#searchStatus"), "请至少选择一个内容分级", "err"); return; }
    $("#searchBtn").disabled = true;
    setStatus($("#searchStatus"), "启动搜索…");
    try {
      try { await api("/api/search/stop", "POST", {}); } catch (_) {}
      setSearchResults([]);
      renderSearchResults();
      const r = await api("/api/search", "POST", {
        startDate, endDate, contentFilter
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

// 停止 / 清空搜索

export function bindSearchStopClear() {
  $("#stopSearchBtn").addEventListener("click", async () => {
    await api("/api/search/stop", "POST", {});
    $("#stopSearchBtn").style.display = "none";
    $("#searchBtn").disabled = false;
    setStatus($("#searchStatus"), "已停止搜索（保留已找到的结果）");
  });

  $("#clearSearchBtn").addEventListener("click", async () => {
    setSearchResults([]);
    renderSearchResults();
    await api("/api/search/clear", "POST", {});
    setStatus($("#searchStatus"), "列表已清空");
  });
}

// 导出 / 导入搜索记录

export function bindSearchExportImport() {
  $("#exportSearchBtn").addEventListener("click", async () => {
    try {
      const r = await fetch("/api/search/export", { credentials: "same-origin" });
      if (r.status === 401) { location.href = "/login.html"; return; }
      const blob = await r.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = BRAND.prefix + "-search-records-" + new Date().toISOString().slice(0, 10) + ".jsonl";
      a.click();
      URL.revokeObjectURL(a.href);
      setStatus($("#searchStatus"), "已导出搜索记录 JSONL", "ok");
    } catch (e) {
      setStatus($("#searchStatus"), "导出失败: " + e.message, "err");
    }
  });

  $("#importSearchBtn").addEventListener("click", () => { $("#importSearchFile").click(); });
  $("#importSearchFile").addEventListener("change", async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    setStatus($("#searchStatus"), "正在导入 " + file.name + " …");
    try {
      const text = await file.text();
      if (!text.trim()) { setStatus($("#searchStatus"), "导入失败: 文件是空的", "err"); ev.target.value = ""; return; }
      // 搜索记录导出就是 JSONL：原文交给服务端解析（不在浏览器里 JSON.parse —— JSONL 整体不是合法 JSON）。
      //   服务端同时兼容旧的 JSON 文件（数组 / {results:[…]} / {records:[…]}）。
      const r = await api("/api/search/import", "POST", { json: text });
      if (!r.ok) throw new Error(r.error || "导入失败");
      const c = await api("/api/search/cache");
      if (c.ok && c.cache && c.cache.results) { setSearchResults(c.cache.results); renderSearchResults(); }
      setStatus($("#searchStatus"), "导入完成：新增 " + r.added + " 条，覆盖 " + r.replaced + " 条，当前共 " + r.total + " 条", "ok");
    } catch (e) {
      setStatus($("#searchStatus"), "导入失败: " + e.message, "err");
    } finally {
      ev.target.value = "";
    }
  });
}

// 全选（按普通/NSFW 筛选）/ 全不选

export function bindSearchSelectAll() {
  $("#selectAllBtn").addEventListener("click", () => bindSelectAll("#searchResultList", searchResults));
  $("#selectNoneBtn").addEventListener("click", () => {
    document.querySelectorAll("#searchResultList input[type=checkbox]").forEach((c) => { c.checked = false; });
  });
}

// 按列表勾选状态批量选择（普通/NSFW 过滤）

export function bindSelectAll(listSel, items) {
  const wantNormal = $("#filterNormal").checked;
  const wantNsfw = $("#filterNsfw").checked;
  document.querySelectorAll(listSel + " input[type=checkbox]").forEach((cb) => {
    const id = cb.dataset.id;
    const it = items.find((x) => videoId(x) === id);
    cb.checked = !!it && (videoNsfw(it) ? wantNsfw : wantNormal);
  });
}

// 保存搜索结果（覆盖写入 search_cache.json）

export function bindSearchSave() {
  $("#saveSearchBtn").addEventListener("click", async () => {
    try {
      const r = await api("/api/search/save", "POST", { results: searchResults });
      if (r.ok !== true) throw new Error(r.error || "保存失败");
      setStatus($("#searchStatus"), "已保存 " + r.total + " 条到 search_cache.json", "ok");
    } catch (e) {
      setStatus($("#searchStatus"), "保存失败: " + e.message, "err");
    }
  });
}

// 下载选中项（视频可下载；作者结果提示改搜视频）

export function bindSearchDownloadSelected() {
  $("#downloadSelectedBtn").addEventListener("click", () => downloadFromList("#searchResultList", searchResults));
}

// 从列表勾选项组装下载 payload 并提交

export async function downloadFromList(listSel, items) {
  const ids = [...document.querySelectorAll(listSel + " input[type=checkbox]:checked")].map((c) => c.dataset.id);
  if (!ids.length) { showFeedback("请先勾选", "err"); return; }
  const payload = ids.map((id) => {
    const v = items.find((x) => videoId(x) === id) || { id };
    if (v && v._kind === "user") return null;
    return { id, title: v.title || v.name || "", author: videoAuthor(v), fileId: v.file && v.file.id, thumbnail: v.thumbnail, file: v.file };
  }).filter(Boolean);
  if (!payload.length) { showFeedback("作者结果不能直接下载，请改搜视频", "err"); return; }
  try {
    const r = await api("/api/download", "POST", { items: payload });
    if (r.ok !== true) throw new Error(r.error || "启动失败");
    showFeedback("已加入下载（" + payload.length + "）", "ok");
    switchTab("progress");
  } catch (e) {
    showFeedback(e.message, "err");
  }
}

export function startSearchPoll() {
  if (searchPollTimer) clearInterval(searchPollTimer);
  let inFlight = false;
  const tick = async () => {
    if (inFlight) return;
    inFlight = true;
    try {
      // 1) 拉 liked-state 拿 mtime（含最新 liked/followed 集合供播放页等场景）
      const metaP = refreshLikedMeta();
      const r = await api("/api/search-status");
      if (r.ok !== true) { await metaP; return; }   // 失败响应无 task，按原逻辑（t 为空就抛错被吞）直接收尾
      const t = r.task;
      const meta = await metaP;
      // 2) 结构变化（条数/分页加载）→ 整表渲染；仅 liked/following 状态变化（mtime 变）→ 局部刷 badge
      const newResults = t.results || [];
      const structChanged = newResults.length !== searchResults.length
        || newResults.some((v, i) => videoId(v) !== videoId(searchResults[i]));
      setSearchResults(newResults);
      if (structChanged) renderSearchResults();
      else if (meta && meta.changed) updateLikedBadges();
      setStatus($("#searchStatus"), t.message || t.status || "");
      if (t.status !== "running") {
        $("#stopSearchBtn").style.display = "none";
        $("#searchBtn").disabled = false;
        if (searchPollTimer) { clearInterval(searchPollTimer); setSearchPollTimer(null); }
      }
    } catch (_) {}
    finally { inFlight = false; }
  };
  tick();
  setSearchPollTimer(setInterval(tick, 1500));
}

export function kwType() {
  const el = $("#kwType");
  return (el && el.value) || "videos";
}

export function onKwTypeChange() {
  const type = kwType();
  const input = $("#kwInput");
  const combo = $("#kwUserCombo");
  if (input) {
    input.placeholder = type === "users" ? "搜作者，或从关注列表里选" : "输入关键词";
  }
  if (combo && type !== "users") combo.style.display = "none";
  if (type === "users") loadFollowingUsers();
}

export async function runUserVideos(username) {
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
    renderSearchResults();
    setStatus($("#kwStatus"), "@" + user + " 的视频（" + searchResults.length + " 条）", "ok");
  } catch (e) {
    setStatus($("#kwStatus"), "失败：" + e.message, "err");
  }
  $("#kwSearchBtn").disabled = false;
}

export async function runSearch() {
  const kw = $("#kwInput").value.trim();
  const type = kwType();
  if (!kw) { setStatus($("#kwStatus"), type === "users" ? "请输入作者名" : "请输入关键词", "err"); return; }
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
    renderSearchResults();
    setStatus($("#kwStatus"), "完成（" + searchResults.length + " 条）", "ok");
  } catch (e) {
    setStatus($("#kwStatus"), "失败：" + e.message, "err");
  }
  $("#kwSearchBtn").disabled = false;
}

export function normalizeUserRow(u) {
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

export function thumbSrc(v) {
  // 2026-09-04：搜索列表只读本地封面。
  // 【原代码】拼 id+file 让 /api/thumb 现场拉官方，列表不能一次加载完。
  // 【改为】列表封面无法全部加载；视频播放从本地获取
  // 【思路】URL 只用 id；file 作 query 仅提示服务端缺图时入队，不阻塞当前 <img>。
  const id = videoId(v);
  if (!id) return "";
  const fileId = v && v.file && v.file.id;
  const n = Number.isFinite(Number(v.thumbnail)) ? Number(v.thumbnail) : 0;
  let u = "/api/thumb?id=" + encodeURIComponent(id);
  if (fileId) u += "&file=" + encodeURIComponent(fileId) + "&n=" + n;
  return u;
}

export function resultItemHtml(v) {
  if (v && v._kind === "user") {
    const username = v.username || v.id;
    const href = "https://www.iwara.tv/profile/" + encodeURIComponent(username);
    // 本地已关注作者集合兜底：官方接口 following 恒 false
    const follow = (v.following || likedMeta.followed.has(v.id)) ? '<span class="badge liked">已关注</span>' : "";
    return `<div class="result-item">
      <div class="row-thumb" style="background:var(--card2)"></div>
      <div class="name"><b><a href="${esc(href)}" target="_blank" rel="noopener">${esc(v.name || username)}</a></b> ${follow}
        <div class="meta">@${esc(username)}</div>
      </div>
      <button class="ghost" type="button" data-search-user="${esc(username)}">搜他的视频</button>
    </div>`;
  }
  const author = videoAuthor(v);
  const when = v.createdAt ? new Date(v.createdAt).toLocaleString("zh-CN", { hour12: false }) : "";
  const tag = videoNsfw(v) ? '<span class="badge nsfw">R18</span>' : '<span class="badge normal">普通</span>';
  const id = videoId(v);
  // 已赞 badge 只读搜索 json 的 liked 字段（服务端 mergeLikedState 已补真实值）——单一数据源。
  // 播放页点赞/取消后由轮询 mtime 变化触发 updateLikedBadges 局部更新，不整表重建。
  const liked = (settings && settings.showLikedInSearch !== false && v.liked)
    ? '<span class="badge liked" data-liked-badge>❤️ 已赞</span>' : "";
  const href = "https://www.iwara.tv/video/" + encodeURIComponent(id);
  const src = thumbSrc(v);
  const img = src
    ? `<img class="row-thumb" src="${esc(src)}" alt="" loading="lazy" data-base="${esc(src)}">`
    : `<div class="row-thumb" style="background:var(--card2)"></div>`;
  return `<div class="result-item" data-vid="${esc(id)}">
    <input type="checkbox" data-id="${esc(id)}" onclick="event.stopPropagation()">
    <a href="${esc(href)}" target="_blank" rel="noopener">${img}</a>
    <div class="name"><b><a href="${esc(href)}" target="_blank" rel="noopener">${esc(v.title || v.name || id)}</a></b> ${tag} ${liked}
      <div class="meta">${esc(author)} · ${esc(id)} · ${esc(when)}</div>
    </div>
  </div>`;
}

export function fillResultList(boxSel, countSel, list) {
  const box = $(boxSel);
  if (!box) return;
  const shown = applyRatingFilter(list);
  const countEl = $(countSel);
  if (countEl) countEl.textContent = shown.length ? ("共 " + shown.length + " 条") : "";
  if (!shown.length) { box.innerHTML = '<div class="empty">无结果</div>'; return; }
  box.innerHTML = shown.map(resultItemHtml).join("");
  box.querySelectorAll("img.row-thumb[data-base]").forEach(bindListThumbRetry);
}

export function bindListThumbRetry(img) {
  var base = img.getAttribute("data-base") || img.src;
  img.onerror = function () {
    var n = Number(this.dataset.try || 0) + 1;
    this.dataset.try = String(n);
    var el = this;
    var wait = n < 8 ? 400 * n : 2000;
    setTimeout(function () {
      el.style.display = "";
      el.src = base + (base.indexOf("?") >= 0 ? "&" : "?") + "r=" + Date.now();
    }, wait);
  };
  img.onload = function () { this.style.display = ""; this.dataset.try = "0"; };
}

export function renderSearchResults() {
  fillResultList("#searchResultList", "#resultCount", searchResults);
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

// 局部刷新已赞 badge（liked_state.json mtime 变化时调用）：只更新变化行的「❤️ 已赞」span，
// 不重建整表——搜索列表图片不闪、滚动位置不跳。每格 data-vid 定位，badge 用 data-liked-badge 标记。
