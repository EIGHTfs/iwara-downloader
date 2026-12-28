// 顶栏登录徽章绘制（内核共享）：两产品的 DOM 结构（#UserBadge / #UserName / #UserRemain）
//   与三态 class 命名（<prefix>-user-ok / -user-warn / -user-err，样式见 shared/styles/topbar-badge.css）一致。
// 徽章文案与 title 各产品不同，由调用方传入（不做接口，参数化即可）。
import { $ } from "./utils.ts";
import { brand } from "./state.ts";

export type UserBadgeTone = "ok" | "warn" | "err" | null;

/** 写入徽章：用户名 / 剩余时间 / 三态；tone=null 时不带状态 class（保留原清空行为）。返回徽章元素供调用方设 title。
 *  参数是 HTML（可带图标），调用方负责把动态文本 esc() 过。 */
export function paintUserBadge(name: string, remain: string, tone: UserBadgeTone) {
  const el = $("#UserBadge");
  if (!el) return null;
  const nameEl = $("#UserName");
  const remainEl = $("#UserRemain");
  if (nameEl) nameEl.innerHTML = name;
  else el.innerHTML = name;
  if (remainEl) remainEl.innerHTML = remain || "";
  el.className = "sub header-stack " + (tone ? `${brand.prefix}-user-${tone}` : "");
  return el;
}
