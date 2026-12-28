import { api } from "../shared/src/api.ts";
import { $, esc } from "../shared/src/utils.ts";
import { icon } from "../shared/src/icons.ts";
import { paintUserBadge } from "../shared/src/user-badge.ts";

export function formatIwaraRemain(r) {
  if (!r || r.remainingDays == null) return "";
  const d = r.remainingDays;
  if (d <= 0) return "已过期";
  if (d < 1) return "不足 1 天";
  return "剩 " + (d < 10 ? d.toFixed(1) : Math.floor(d)) + " 天";
}

// 登录状态多行块（HTML，带图标）：行文本为纯文本，写入 DOM 前统一 esc。
// 另给 btn 的 title 用一段纯文本（title 不解析 HTML）。
function loginBlockRows(r) {
  const L = [];
  const cred = (r && r.cred) || {};
  const name = (r && (r.username || r.user)) || "";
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
  // 下面两行是纯文本标签，不是凭据值本身
  L.push({ icon: cred.hasToken ? "check" : "x", text: "refresh_token: " + (cred.hasToken ? "有" : "无") });
  L.push({ icon: cred.hasAccessToken ? "check" : "x", text: "access_token: " + (cred.hasAccessToken ? "有" : "无") });
  return L;
}

export function formatIwaraLoginBlock(r) {
  return loginBlockRows(r)
    .map((row) => (row.icon ? icon(row.icon) + " " : "") + esc(row.text))
    .join("\n");
}

export function formatIwaraLoginBlockText(r) {
  return loginBlockRows(r).map((row) => row.text).join("\n");
}

export function updateIwaraUserBadge(r) {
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
    const short = r.cfChallenge ? "Cookie 需更新" : (r.error || "未登录");
    paintUserBadge(icon("x") + " " + esc(short), "", "err");
  } else if (r.warnLevel === "warn") {
    paintUserBadge(icon("alert") + " " + esc(name || "已登录"), esc(remain), "warn");
  } else {
    paintUserBadge(icon("user") + " " + esc(name || "已登录"), esc(remain), "ok");
  }
  el.title = formatIwaraLoginBlockText(r);
}

export async function refreshIwaraBadge() {
  try {
    const r = await api("/api/account-check");
    updateIwaraUserBadge(r);
  } catch (_) {}
}
