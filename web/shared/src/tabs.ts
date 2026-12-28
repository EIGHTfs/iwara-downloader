// 内核：标签页切换（tab 条 + 面板容器，DOM 约定 .tab[data-tab] / #panel-<id>）
import { $ } from "./utils.ts";

export function bindTabs() {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      $("#panel-" + tab.dataset.tab).classList.add("active");
      try { history.replaceState(null, "", "#" + tab.dataset.tab); } catch (_) {}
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
  const tab = document.querySelector(`.tab[data-tab="${name}"]`);
  if (tab) tab.click();
}

/** 按 manifest 渲染 tab 条（#tabs 容器）；页面 HTML 里不再写死 tab 节点。 */
export function renderTabBar(tabs: { id: string; label: string }[]) {
  const bar = $("#tabs");
  if (!bar) return;
  bar.innerHTML = "";
  tabs.forEach((t, i) => {
    const el = document.createElement("div");
    el.className = "tab" + (i === 0 ? " active" : "");
    el.dataset.tab = t.id;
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
    if (t.html !== undefined) panel.innerHTML = t.html;   // 未提供 html 时保留页面原有内容
  });
}
