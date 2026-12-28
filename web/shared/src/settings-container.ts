// 内核：设置分区挂载 —— 按 manifest 顺序把各分区 HTML 包成折叠分组（details.setting-group）注入 #panel-settings，
// 再逐个调 mount。标题统一用 manifest 的 section.title（分区 HTML 里原有的 h2 移除，避免重复标题）。
import type { SettingsSectionDecl, KernelContext } from "./types.ts";
import { $ } from "./utils.ts";

export async function mountSettingsSections(sections: SettingsSectionDecl[], ctx: KernelContext) {
  const host = $("#panel-settings");
  // 先把所有分区 HTML 注入（mount 里可能跨分区绑同一元素，如 settings.ts 的 bindSettingsCookie 也绑「默认下载位置」）
  // 只有 manifest 给了 html 才重建；没给（页面里已有静态 HTML）就保持原样
  if (host && sections.some((section) => section.html)) {
    host.innerHTML = "";
    let opened = false;
    for (const section of sections) {
      if (!section.html) continue;
      const group = document.createElement("details");
      group.className = "setting-group";
      if (!opened) { group.open = true; opened = true; }
      const summary = document.createElement("summary");
      summary.innerHTML = `<span class="setting-group-title">${section.title || section.id}</span>`;
      group.appendChild(summary);
      const body = document.createElement("div");
      body.className = "group-body";
      const content = document.createElement("div");
      content.innerHTML = section.html;
      const heading = content.querySelector("h2");
      if (heading) heading.remove();
      while (content.firstChild) body.appendChild(content.firstChild);
      group.appendChild(body);
      host.appendChild(group);
    }
  }
  for (const section of sections) {
    if (section.mount) await section.mount(ctx);
  }
}
