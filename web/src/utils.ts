// 产品专属工具（iwara）—— 通用工具（$ / esc / setStatus / showToast / fmtSize / fmtSpeed / diffArrow）
// 在 ../shared/src/utils.ts，改这里别把通用工具再复制一份。
import { $, fmtSpeed } from "../shared/src/utils.ts";
import { icon } from "../shared/src/icons.ts";

export function updateSpeedHud(task) {
  const el = $("#speedHud");
  if (!el) return;
  const sp = task && task.totalSpeed ? task.totalSpeed : 0;
  if (sp > 0) {
    el.hidden = false;
    el.innerHTML = icon("download") + " " + fmtSpeed(sp);
  } else {
    el.hidden = true;
  }
}

export function parseVideoIds(text) {
  return String(text || "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = s.match(/(?:video|v)\/([\w-]+)/i);
      return m ? m[1] : s.replace(/^https?:\/\/[^/]+\//, "").split("?")[0].trim();
    })
    .filter((s) => /^[\w-]+$/.test(s));
}

export function showFeedback(msg, type) {
  let el = $("#feedbackToast");
  if (!el) {
    el = document.createElement("div");
    el.id = "feedbackToast";
    el.style.cssText = "position:fixed;top:70px;left:50%;transform:translateX(-50%);z-index:9999;padding:10px 20px;border-radius:8px;font-size:14px;box-shadow:0 2px 10px rgba(0,0,0,.3);transition:opacity .3s";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.style.background = type === "ok" ? "#1e7d32" : "#c62828";
  el.style.color = "#fff";
  el.style.opacity = "1";
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.opacity = "0"; }, 2500);
}
