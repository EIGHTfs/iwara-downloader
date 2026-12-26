// 内核：主题切换（存储键由产品传入——各产品前缀不同）
import { $ } from "./utils.ts";

export function bindTheme(storageKey: string) {
  const btn = $("#themeBtn");
  const isNight = () => document.documentElement.getAttribute("data-theme") === "night";
  const apply = () => {
    if (btn) btn.textContent = isNight() ? "☀️ 白天" : "🌙 夜间";
    try { localStorage.setItem(storageKey, isNight() ? "night" : "day"); } catch (_) {}
  };
  if (btn) btn.addEventListener("click", () => {
    if (isNight()) document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", "night");
    apply();
  });
  apply();
}
