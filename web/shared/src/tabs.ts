// 内核：标签页切换（tab 条 + 面板容器，DOM 约定 .tab[data-tab] / #panel-<id>）
// 可访问性：tab 条 role=tablist、每个 tab role=tab + aria-selected + roving tabindex，
// 面板 role=tabpanel + aria-labelledby；键盘左右/Home/End 切换（Enter/Space 也激活）。
import { $ } from "./utils.ts";

function activate(tab: HTMLElement, focus: boolean) {
  const bar = tab.closest(".tabbars, .tabs-bar, #tabs") || tab.parentElement;
  const tabs = Array.from((bar || document).querySelectorAll(".tab")) as HTMLElement[];
  // 手机底部「磨砂透镜」选中位：把当前项下标交给样式（--active-index 是格数，不是像素）
  if (bar instanceof HTMLElement) bar.style.setProperty("--active-index", String(Math.max(0, tabs.indexOf(tab))));
  tabs.forEach((t) => {
    const on = t === tab;
    t.classList.toggle("active", on);
    t.setAttribute("aria-selected", on ? "true" : "false");
    t.setAttribute("tabindex", on ? "0" : "-1");
  });
  document.querySelectorAll(".tab-panel").forEach((p) => {
    const on = "panel-" + (tab.dataset.tab || "") === p.id;
    p.classList.toggle("active", on);
    p.setAttribute("aria-hidden", on ? "false" : "true");
  });
  try { history.replaceState(null, "", "#" + tab.dataset.tab); } catch (_) {}
  if (focus) tab.focus();
}

export function bindTabs() {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => activate(tab as HTMLElement, false));
    tab.addEventListener("keydown", (e: KeyboardEvent) => {
      const key = e.key;
      if (key !== "ArrowRight" && key !== "ArrowLeft" && key !== "Home" && key !== "End" && key !== "Enter" && key !== " ") return;
      const bar = (tab as HTMLElement).closest(".tabbars, .tabs-bar, #tabs") || (tab as HTMLElement).parentElement;
      const tabs = Array.from((bar || document).querySelectorAll(".tab")) as HTMLElement[];
      const i = tabs.indexOf(tab as HTMLElement);
      e.preventDefault();
      if (key === "Enter" || key === " ") { activate(tab as HTMLElement, true); return; }
      let next = i;
      if (key === "ArrowRight") next = (i + 1) % tabs.length;
      else if (key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
      else if (key === "Home") next = 0;
      else if (key === "End") next = tabs.length - 1;
      if (tabs[next]) activate(tabs[next], true);
    });
  });
  window.addEventListener("hashchange", () => {
    const name = location.hash.replace(/^#/, "");
    if (name && document.querySelector(`.tab[data-tab="${name}"]`)) switchTab(name);
  });
  const initial = location.hash.replace(/^#/, "");
  if (initial && document.querySelector(`.tab[data-tab="${initial}"]`)) switchTab(initial);
}

export function switchTab(name) {
  const tab = document.querySelector(`.tab[data-tab="${name}"]`) as HTMLElement | null;
  if (tab) activate(tab, false);
}

/** 按 manifest 渲染 tab 条（#tabs 容器）；页面 HTML 里不再写死 tab 节点。 */
export function renderTabBar(tabs: { id: string; label: string }[]) {
  const bar = $("#tabs");
  if (!bar) return;
  bar.setAttribute("role", "tablist");
  bar.innerHTML = "";
  tabs.forEach((t, i) => {
    const el = document.createElement("div");
    el.className = "tab" + (i === 0 ? " active" : "");
    el.dataset.tab = t.id;
    el.id = "tab-" + t.id;
    el.setAttribute("role", "tab");
    el.setAttribute("aria-selected", i === 0 ? "true" : "false");
    el.setAttribute("aria-controls", "panel-" + t.id);
    el.setAttribute("tabindex", i === 0 ? "0" : "-1");
    el.innerHTML = t.label;   // label 可含图标 SVG（manifest 声明）
    bar.appendChild(el);
  });
}

/** 按 manifest 建面板容器并注入模板（#panel-<id> 不存在则创建，放在 .container 里 #tabs 之后）。 */
export function mountPanels(tabs: { id: string; html?: string }[]) {
  const container = $(".container");
  if (!container) return;
  tabs.forEach((t, i) => {
    let panel = $("#panel-" + t.id);
    if (!panel) {
      panel = document.createElement("div");
      panel.className = "tab-panel" + (i === 0 ? " active" : "");
      panel.id = "panel-" + t.id;
      container.appendChild(panel);
    }
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", "tab-" + t.id);
    panel.setAttribute("aria-hidden", i === 0 ? "false" : "true");
    if (t.html !== undefined) panel.innerHTML = t.html;   // 未提供 html 时保留页面原有内容
  });
}
