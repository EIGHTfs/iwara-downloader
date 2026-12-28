// 内核入口：boot(manifest) —— 统一初始化 + 按 manifest 声明挂载 tab / 设置分区。
import { api } from "./api.ts";
import { $, esc, showToast } from "./utils.ts";
import { icon, paintIcons } from "./icons.ts";
import { bindTabs, mountPanels, renderTabBar } from "./tabs.ts";
import { bindTheme } from "./theme.ts";
import { bindLogout } from "./session.ts";
import { bindTopbarMenu } from "./topbar-menu.ts";
import { mountSettingsSections } from "./settings-container.ts";
import { setBrand } from "./state.ts";
import type { KernelContext, ProductManifest } from "./types.ts";

export async function boot(manifest: ProductManifest): Promise<KernelContext> {
  setBrand(manifest.brand);
  // 经典脚本（web/components/path-picker.js）不是 ES 模块，需要从 window 取这些工具函数
  window.api = api;
  window.esc = esc;
  window.icon = icon;
  paintIcons();   // 静态 HTML 里的 <span data-icon="…"> 占位统一填图标
  const ctx: KernelContext = {
    api,
    toast: (msg, kind) => showToast(msg, kind),
    brand: manifest.brand,
  };

  // 1) 状态检查：未设密码 → 顶部警告（不强制跳转）；已设密码但未登录 → 去登录页
  try {
    const st = await api("/api/status");
    if (st.ok && st.needsSetup) {
      const w = $("#noPwdWarn");
      if (w) w.hidden = false;
      const lb = $("#logoutBtn");
      if (lb) lb.hidden = true;
    } else if (st.ok && st.needsAuth) {
      const s = await api("/api/settings");
      if (s.ok !== true) { location.href = "/login.html"; return ctx; }
    }
  } catch (_) {}

  // 2) 壳：tab 条按 manifest 渲染 + tab 切换 + 主题 + 登出
  renderTabBar(manifest.tabs);
  mountPanels(manifest.tabs);   // 先建面板（bindTabs 的初始 hash 切换要用到 #panel-<id>）
  bindTabs();
  bindTheme(manifest.brand.themeKey || manifest.brand.prefix + "-theme");
  bindLogout();
  bindTopbarMenu();
  // 「⋯」更多菜单（details.menu-details）：点面板外部自动收起
  document.addEventListener("click", (event) => {
    document.querySelectorAll("details.menu-details[open]").forEach((menu) => {
      if (!menu.contains(event.target as Node)) menu.removeAttribute("open");
    });
  });

  // 3) 声明式挂载：tabs → settings sections → 产品后置初始化
  for (const tab of manifest.tabs) {
    if (tab.mount) await tab.mount(ctx);
  }
  await mountSettingsSections(manifest.settings.sections, ctx);
  if (manifest.afterInit) await manifest.afterInit(ctx);
  return ctx;
}
