// 内核：主题切换（存储键由产品传入——各产品前缀不同）
import { $ } from "./utils.ts";
import { icon } from "./icons.ts";

export function bindTheme(storageKey: string) {
  const btn = $("#themeBtn");
  const isNight = () => document.documentElement.getAttribute("data-theme") === "night";
  const apply = () => {
    // 顶栏主题按钮只放图标（文字挂 aria-label/title）；改版后不再挤占顶栏宽度
    const label = isNight() ? "切换到白天模式" : "切换到夜间模式";
    if (btn) {
      btn.innerHTML = icon(isNight() ? "sun" : "moon");
      btn.setAttribute("aria-label", label);
      btn.title = label;
    }
    try { localStorage.setItem(storageKey, isNight() ? "night" : "day"); } catch (_) {}
  };
  if (btn) btn.addEventListener("click", () => {
    if (isNight()) document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", "night");
    apply();
  });
  apply();
}
