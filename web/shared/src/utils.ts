// 内核通用工具（产品无关）—— 产品专属工具（图标/标签/下载 json 等）留各产品 utils.ts。
import { _toastTimer, setToastTimer } from "./state.ts";

export const $ = (sel: string): any => document.querySelector(sel);

export function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 统一状态行写入（文本 + 样式），替代散落的 textContent/className 样板 */
export function setStatus(el, msg, type = "") {
  if (!el) return;
  // 状态文案变化要能被读屏播报（role=status 隐含 aria-live=polite，这里显式写以免容器被替换后丢失）
  if (!el.hasAttribute("aria-live")) el.setAttribute("aria-live", "polite");
  el.textContent = msg;
  el.className = type && type !== "status" ? "status " + type : "status";
}

/** 右下角 toast，自动淡出 */
export function showToast(msg, type) {
  let el = $("#appToast");
  if (!el) {
    el = document.createElement("div");
    el.id = "appToast";
    el.className = "app-toast";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.setAttribute("aria-atomic", "true");
    document.body.appendChild(el);
  }
  // 错误提示用 assertive（尽快播报），普通提示 polite
  el.setAttribute("aria-live", type === "err" ? "assertive" : "polite");
  el.setAttribute("role", type === "err" ? "alert" : "status");
  el.textContent = msg;
  el.className = "app-toast " + (type === "err" ? "err" : "ok") + " show";
  clearTimeout(_toastTimer);
  setToastTimer(setTimeout(() => { el.classList.remove("show"); }, 3200));
}

/** 破坏性操作二次确认（清空列表/终止任务/清除记录等不可撤销动作）。
 *  返回 true 表示用户确认继续。集中在这里便于日后换成 <dialog> 自定义弹层。 */
export function confirmDanger(msg: string): boolean {
  return window.confirm(msg);
}

export function fmtSpeed(s) {
  if (!s || s <= 0) return "";
  return s >= 1048576 ? (s / 1048576).toFixed(2) + " MB/s" : Math.round(s / 1024) + " KB/s";
}

/** 文件大小格式化：按量级自动选单位（B / KB / MB / GB / TB） */
export function fmtSize(n) {
  const b = Number(n);
  if (!b || b < 0) return "";
  if (b < 1024) return Math.round(b) + " B";
  if (b < 1048576) return (b / 1024).toFixed(1) + " KB";
  if (b < 1073741824) return (b / 1048576).toFixed(1) + " MB";
  if (b < 1099511627776) return (b / 1073741824).toFixed(2) + " GB";
  return (b / 1099511627776).toFixed(2) + " TB";
}

export function diffArrow(from, to) {
  return '<span class="diff-from">' + esc(from) + '</span> → <span class="diff-to">' + esc(to) + '</span>';
}
