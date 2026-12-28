import { api } from "../shared/src/api.ts";
import { kwType, onKwTypeChange, runUserVideos, videoId } from "./search.ts";
import { searchResults, settings } from "../shared/src/state.ts";
import { followingLoaded, followingUsers, lastLikedMtime, likedMeta, likedMetaLoaded, setFollowingLoaded, setFollowingUsers, setLastLikedMtime, setLikedMeta, setLikedMetaLoaded } from "./state.ts";
import { $, esc, setStatus } from "../shared/src/utils.ts";
import { icon } from "../shared/src/icons.ts";

export async function refreshLikedMeta() {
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
  } catch (_) { return { changed: false }; }
}

export async function ensureLikedMeta() {
  if (!likedMetaLoaded) await refreshLikedMeta();
}

// 会话 cookie 兜底（2026-10-14 实测故障）：
//   Cookie 按 host 隔离且不看端口 —— 同一台机器换地址打开（多网卡 IP / 主机名 / 异地组网）
//   就带不上 cookie，前端一遇 401 便跳登录页，表现为「刚登录又要登录」。
//   服务端 extractToken() 本就支持 Authorization: Bearer（server/auth/auth.js），
//   故登录时存下服务端返回的 token（见共享 login.js），此后同源 /api 请求自动补上。

export function updateLikedBadges() {
  const box = $("#searchResultList");
  if (!box || !Array.isArray(searchResults)) return;
  if (!searchResults.length) return;
  const show = !(settings && settings.showLikedInSearch === false);
  const byId = new Map();
  for (const v of searchResults) {
    if (!v) continue;
    const id = videoId(v);
    if (id) byId.set(id, !!v.liked);
  }
  const rows = box.querySelectorAll('.result-item[data-vid]');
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

export function bindFollowingCombo() {
  const input = $("#kwInput");
  const combo = $("#kwUserCombo");
  if (!input || !combo) return;
  function renderCombo(filter) {
    if (kwType() !== "users") { combo.style.display = "none"; return; }
    const q = String(filter || "").trim().toLowerCase();
    const matched = q
      ? followingUsers.filter((u) => (u.name + " " + u.username).toLowerCase().includes(q))
      : followingUsers;
    const shown = matched.slice(0, 20);
    if (!shown.length) { combo.innerHTML = '<div class="combo-empty">无匹配关注</div>'; combo.style.display = "block"; return; }
    combo.innerHTML = shown.map((u) => {
      const label = u.name && u.username && u.name !== u.username ? (u.name + " · " + u.username) : (u.name || u.username);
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
  input.addEventListener("focus", () => { if (kwType() === "users" && followingUsers.length) renderCombo(input.value); });
  input.addEventListener("input", () => { if (kwType() === "users") renderCombo(input.value); });
  input.addEventListener("keydown", (e) => {
    if (kwType() !== "users") return;
    if (e.key === "ArrowDown") {
      const items = document.querySelectorAll("#kwUserCombo .combo-item");
      if (items.length) { e.preventDefault(); const cur = document.querySelector("#kwUserCombo .combo-item.hover") || items[0]; cur.classList.remove("hover"); (cur.nextElementSibling || items[0]).classList.add("hover"); }
    } else if (e.key === "ArrowUp") {
      const items = document.querySelectorAll("#kwUserCombo .combo-item");
      if (items.length) { e.preventDefault(); const cur = document.querySelector("#kwUserCombo .combo-item.hover") || items[0]; cur.classList.remove("hover"); (cur.previousElementSibling || items[items.length - 1]).classList.add("hover"); }
    } else if (e.key === "Enter" && !e.isComposing) {
      const cur = document.querySelector("#kwUserCombo .combo-item.hover");
      if (cur) { e.preventDefault(); pickUser(cur.dataset.v); }
    } else if (e.key === "Escape") {
      combo.style.display = "none";
    }
  });
  document.addEventListener("click", (e) => {
    const item = e.target.closest && e.target.closest("#kwUserCombo .combo-item");
    if (item) { pickUser(item.dataset.v); return; }
    if (!e.target.closest("#kwInput") && !e.target.closest("#kwUserCombo")) combo.style.display = "none";
  });
}

export async function loadFollowingUsers() {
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
      }).catch(() => {});
    }
  } catch (e) {
    setFollowingLoaded(false);
  }
}
