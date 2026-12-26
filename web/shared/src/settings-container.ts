// 内核：设置分区挂载（按 manifest 声明顺序执行各分区的 mount）。
// 目前设置卡片的 HTML 仍由产品页面提供（index.html），mount 负责绑定行为；
// 后续把卡片改成内核渲染时，这里再补 card 容器渲染与字段渲染。
import type { SettingsSectionDecl, KernelContext } from "./types.ts";

export async function mountSettingsSections(sections: SettingsSectionDecl[], ctx: KernelContext) {
  for (const section of sections) {
    if (section.mount) await section.mount(ctx);
  }
}
