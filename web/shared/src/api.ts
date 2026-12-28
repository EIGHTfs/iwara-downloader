// 内核：API 客户端（产品无关）—— 同源 cookie + Bearer 兜底；401 跳登录页。
// 返回类型来自契约生成的 ApiRoutes（shared/api-types.d.ts）：
//   api("/api/settings")            → ApiGetSettingsResponse | ApiFailure
//   api("/api/settings", "POST", b) → ApiPostSettingsResponse | ApiFailure
// 路径是拼接出来的（含查询串/动态 id）时推不出路由 → 退回 any（保持旧行为）。
import type { ApiRoutes } from "../../../shared/api-types.d.ts";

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

/** 非 200 的失败响应：服务端统一 { ok:false, error }（个别端点另带 hasSess / hint 等，按需自行收窄） */
export type ApiFailure = {
  ok: false;
  error: string;
};

/** 失败响应里的 error 文案（拿不到就退回 fallback）—— 供「if (r.ok) 成功 / else 失败」的 else 分支用 */
export function errorText(r: unknown, fallback: string): string {
  const e = (r as { error?: unknown } | null | undefined)?.error;
  return typeof e === "string" && e ? e : fallback;
}

/** 「200 里 ok 也可能是 false」的端点（契约里 ok 就是 boolean，如 /api/account-check）：
 *  服务端把状态全放响应体里，没有单独的失败形态 → 直接按响应类型读字段。 */
export function okBody<T extends { ok: boolean }>(r: T | ApiFailure): T {
  return r as T;
}

/** 契约里没有 GET 的路径（如 /api/login 只有 POST）→ 只可能是失败响应 */
type ApiGetResult<P extends keyof ApiRoutes> = ApiRoutes[P] extends { GET: infer R } ? R | ApiFailure : ApiFailure;

export async function api<P extends keyof ApiRoutes, M extends keyof ApiRoutes[P]>(
  path: P,
  method: M,
  body?: any
): Promise<ApiRoutes[P][M] | ApiFailure>;
export async function api<P extends keyof ApiRoutes>(
  path: P,
  method?: undefined,
  body?: any
): Promise<ApiGetResult<P>>;
export async function api(path: string, method?: string, body?: any): Promise<any>;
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
