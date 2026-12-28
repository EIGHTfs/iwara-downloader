// 产品专属工具（iwara）—— 通用工具（$ / esc / setStatus / showToast / fmtSize / fmtSpeed / diffArrow）
// 在 ../shared/src/utils.ts，改这里别把通用工具再复制一份。
import { $, fmtSpeed, showToast } from "../shared/src/utils.ts";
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
  // 统一走共享 toast（token 配色 + role=status/alert，读屏可播报），不再自建带内联样式的 #feedbackToast
  showToast(msg, type === "ok" ? "ok" : "err");
}
