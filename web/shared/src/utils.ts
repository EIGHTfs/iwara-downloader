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
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.className = "app-toast " + (type === "err" ? "err" : "ok") + " show";
  clearTimeout(_toastTimer);
  setToastTimer(setTimeout(() => { el.classList.remove("show"); }, 3200));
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
