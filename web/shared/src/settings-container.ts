// 内核：设置分区挂载 —— 按 manifest 顺序把各分区的 HTML 注入 #panel-settings，再逐个调 mount。
import type { SettingsSectionDecl, KernelContext } from "./types.ts";
import { $ } from "./utils.ts";

export async function mountSettingsSections(sections: SettingsSectionDecl[], ctx: KernelContext) {
  const host = $("#panel-settings");
  // 先把所有分区 HTML 注入（mount 里可能跨分区绑同一元素，如 settings.ts 的 bindSettingsCookie 也绑「默认下载位置」）
  // 只有 manifest 给了 html 才重建；没给（页面里已有静态 HTML）就保持原样
  if (host && sections.some((section) => section.html)) {
    host.innerHTML = "";
    for (const section of sections) {
      if (section.html) host.insertAdjacentHTML("beforeend", section.html);
    }
  }
  for (const section of sections) {
    if (section.mount) await section.mount(ctx);
  }
}
