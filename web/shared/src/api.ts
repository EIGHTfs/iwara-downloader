// 内核：API 客户端（产品无关）—— 同源 cookie + Bearer 兜底；401 跳登录页。
export const AUTH_TOKEN_KEY = "auth-token";

export function readAuthToken() {
  try { return localStorage.getItem(AUTH_TOKEN_KEY) || ""; } catch (_) { return ""; }
}

export function saveAuthToken(t) {
  try { t ? localStorage.setItem(AUTH_TOKEN_KEY, t) : localStorage.removeItem(AUTH_TOKEN_KEY); } catch (_) {}
}

/** 给请求配置补上 Bearer 头；没有 token 时原样返回（不影响原有 cookie 鉴权） */
export function withAuth(opts) {
  const o = Object.assign({}, opts || {});
  const t = readAuthToken();
  if (t) o.headers = Object.assign({}, o.headers || {}, { Authorization: "Bearer " + t });
  return o;
}

export async function api(path: string, method = "GET", body?: any): Promise<any> {
  const opts: any = { method, headers: {}, credentials: "same-origin" };
  if (body !== undefined) {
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

// 会话 cookie 兜底：cookie 按 host 隔离、不看端口 —— 换地址打开会带不上 cookie；
// 服务端 extractToken() 本就支持 Authorization: Bearer，故对同源 /api/ 请求自动补上。
(function wrapFetchForAuth() {
  const orig = window.fetch;
  if (typeof orig !== "function") return;
  window.fetch = function (input: any, init: any) {
    try {
      const url = typeof input === "string" ? input : (input && input.url) || "";
      const sameOrigin = url.startsWith("/") || url.startsWith(location.origin);
      if (sameOrigin && url.indexOf("/api/") !== -1) {
        const t = readAuthToken();
        if (t) {
          init = Object.assign({}, init || {});
          init.headers = Object.assign({}, init.headers || {}, { Authorization: "Bearer " + t });
        }
      }
    } catch (_) { /* 兜底失败不影响原请求 */ }
    return orig.call(this, input, init);
  };
})();
