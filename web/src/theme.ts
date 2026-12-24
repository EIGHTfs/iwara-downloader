import { api, saveAuthToken } from "./api.ts";
import { $ } from "./utils.ts";

export function bindTheme() {
  const btn = $("#themeBtn");
  const apply = (th) => {
    if (th === "night") document.documentElement.setAttribute("data-theme", "night");
    else document.documentElement.removeAttribute("data-theme");
    btn.textContent = th === "night" ? "☀ 白天" : "🌙 夜间";
  };
  let th = "day";
  try { th = localStorage.getItem("iwara-theme") || "day"; } catch (_) {}
  apply(th);
  btn.addEventListener("click", () => {
    th = th === "night" ? "day" : "night";
    try { localStorage.setItem("iwara-theme", th); } catch (_) {}
    apply(th);
  });
}

export function bindLogout() {
  $("#logoutBtn").addEventListener("click", async () => {
    try { await api("/api/logout", "POST", {}); } catch (_) {}
    // 2026-10-14：登出时一并清掉本地 token，否则 Bearer 兜底会把刚登出的会话又「自动登录」回来
    saveAuthToken("");
    location.href = "/login.html";
  });
}

// 2026-09-01 aria2 与服务器是否同机（调用 /api/aria2-device，徽标显示）
