// 内核：登出（清会话 + 清本地 token + 回登录页）
import { api, saveAuthToken } from "./api.ts";
import { $ } from "./utils.ts";

export function bindLogout() {
  $("#logoutBtn").addEventListener("click", async () => {
    try { await api("/api/logout", "POST", {}); } catch (_) {}
    // 登出时一并清掉本地 token，否则 Bearer 兜底会把刚登出的会话又「自动登录」回来
    saveAuthToken("");
    location.href = "/login.html";
  });
}
