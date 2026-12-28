import { api } from "../shared/src/api.ts";
import { $ } from "../shared/src/utils.ts";
import { paintUserBadge } from "../shared/src/user-badge.ts";

export function formatIwaraRemain(r) {
  if (!r || r.remainingDays == null) return "";
  const d = r.remainingDays;
  if (d <= 0) return "已过期";
  if (d < 1) return "不足 1 天";
  return "剩 " + (d < 10 ? d.toFixed(1) : Math.floor(d)) + " 天";
}

export function formatIwaraLoginText(r) {
  if (!r || !r.cookieSet) return "尚未配置 Cookie / Token";
  const name = r.username || r.user || "";
  const remain = formatIwaraRemain(r);
  if (r.warnLevel === "expired" || (!r.loggedIn && r.warnLevel === "expired")) return "❌ 登录已过期" + (remain ? "（" + remain + "）" : "");
  if (!r.loggedIn) return (r.error || "未登录") + (r.cfChallenge ? "（需含 cf_clearance）" : "");
  if (r.warnLevel === "warn") return "⚠️ 已登录：" + name + (remain ? "（" + remain + "，请尽快更新凭证）" : "");
  return "✅ 已登录：" + name + (remain ? "（" + remain + "）" : "");
}

export function formatIwaraLoginBlock(r) {
  const L = [];
  const cred = (r && r.cred) || {};
  const name = (r && (r.username || r.user)) || "";
  const remain = formatIwaraRemain(r);
  if (!r || !r.cookieSet) {
    L.push("❌ 未配置 Cookie / Token");
  } else if (r.warnLevel === "expired") {
    L.push("❌ 登录已过期" + (remain ? "（" + remain + "）" : ""));
  } else if (r.loggedIn) {
    L.push((r.warnLevel === "warn" ? "⚠️ 已登录" : "✅ 已登录") + (remain ? "（" + remain + "）" : ""));
    L.push("👤 用户名: " + (name || "(未取到)"));
    if (r.userId) L.push("🆔 用户 id: " + r.userId);
    if (r.username) L.push("🔗 https://www.iwara.tv/profile/" + r.username);
    if (r.warnLevel === "warn") L.push("请尽快更新凭证");
  } else {
    L.push("❌ 未登录");
    if (r.error) L.push(r.error);
    if (r.cfChallenge) L.push("（需含 cf_clearance）");
  }
  L.push("───");
  L.push("完整 Cookie: " + (cred.cookieChars || 0) + " 字符 / " + (cred.cookieItems || 0) + " 项 ｜ 存于服务器（不回传明文）");
  L.push("含 cf_clearance: " + (cred.hasCfClearance ? "✅ 有" : "❌ 无"));
  L.push("refresh_token: " + (cred.hasToken ? "✅ 有" : "❌ 无")); // dsh-skip-sensitive（纯文本标签，非凭据）
  L.push("access_token: " + (cred.hasAccessToken ? "✅ 有" : "❌ 无")); // dsh-skip-sensitive（纯文本标签，非凭据）
  return L.join("\n");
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
    paintUserBadge("❌ 已过期", remain, "err");
  } else if (!r.loggedIn) {
    const short = r.cfChallenge ? "Cookie 需更新" : (r.error || "未登录");
    paintUserBadge("❌ " + short, "", "err");
  } else if (r.warnLevel === "warn") {
    paintUserBadge("⚠️ " + (name || "已登录"), remain, "warn");
  } else {
    paintUserBadge("👤 " + (name || "已登录"), remain, "ok");
  }
  el.title = formatIwaraLoginBlock(r);
}

export async function refreshIwaraBadge() {
  try {
    const r = await api("/api/account-check");
    updateIwaraUserBadge(r);
  } catch (_) {}
}
