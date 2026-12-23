export const AUTH_TOKEN_KEY = "auth-token";

export function readAuthToken() {
  try { return localStorage.getItem(AUTH_TOKEN_KEY) || ""; } catch (_) { return ""; }
}

export function saveAuthToken(t) {
  try { t ? localStorage.setItem(AUTH_TOKEN_KEY, t) : localStorage.removeItem(AUTH_TOKEN_KEY); } catch (_) {}
}

export async function api(path: string, method = "GET", body?: any): Promise<any> {
  const opts: any = { method, headers: {}, credentials: "same-origin" };
  if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const r = await fetch(path, opts);
  if (r.status === 401) { location.href = "/login.html"; throw new Error("未登录"); }
  return r.json();
}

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
