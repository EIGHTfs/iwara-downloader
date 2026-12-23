// 前端统一 API 客户端（同源 /api，纯消费）—— web 端所有请求都走这里。
//
// 鉴权双保险（与旧 app.js 的 api()/withAuth() 行为一致）：
//   - 主通道：HttpOnly cookie（同源自动携带）
//   - 兜底：登录时把服务端返回的 token 存 localStorage，请求补 Authorization: Bearer
//     （cookie 按 host 隔离、不看端口：换地址打开带不上 cookie → 401 跳登录页，表现为「刚登录又要登录」）
// 401 → 跳 /login.html 并抛 ApiError。

const AUTH_TOKEN_KEY = "auth-token";

/** 读本地保存的 Bearer token（没有返回 ""）。 */
export function readAuthToken(): string {
  try { return localStorage.getItem(AUTH_TOKEN_KEY) || ""; } catch (_) { return ""; }
}

/** 保存/清除本地 Bearer token（登录成功后传 token；退出登录传 null）。 */
export function saveAuthToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
    else localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch (_) { /* localStorage 不可用时静默（仍有 cookie 鉴权） */ }
}

/** HTTP 层错误（status 为 HTTP 状态码）。 */
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export interface ApiRequestOptions {
  method?: string;
  body?: unknown;
}

/**
 * 底层请求：path 为完整路径（如 "/api/status"），返回解析后的 JSON。
 * 非 401 的 HTTP 错误也照常返回 JSON（由调用方看 ok/error 字段，与旧 api() 行为一致）。
 */
export async function apiRequest<T = unknown>(path: string, opts: ApiRequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const init: RequestInit = {
    method: opts.method || "GET",
    headers,
    credentials: "same-origin",
  };
  if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(opts.body);
  }
  const token = readAuthToken();
  if (token) headers["Authorization"] = "Bearer " + token;

  const res = await fetch(path, init);
  if (res.status === 401) {
    location.href = "/login.html";
    throw new ApiError(401, "未登录");
  }
  return (await res.json()) as T;
}

/** GET /api/... */
export function apiGet<T = unknown>(path: string): Promise<T> {
  return apiRequest<T>(path);
}

/** POST /api/...（JSON body） */
export function apiPost<T = unknown>(path: string, body?: unknown): Promise<T> {
  return apiRequest<T>(path, { method: "POST", body });
}

/** PUT /api/...（JSON body） */
export function apiPut<T = unknown>(path: string, body?: unknown): Promise<T> {
  return apiRequest<T>(path, { method: "PUT", body });
}

/** DELETE /api/... */
export function apiDelete<T = unknown>(path: string, body?: unknown): Promise<T> {
  return apiRequest<T>(path, { method: "DELETE", body });
}
