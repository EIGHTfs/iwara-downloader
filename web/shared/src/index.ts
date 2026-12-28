// 内核入口：boot(manifest) —— 统一初始化 + 按 manifest 声明挂载 tab / 设置分区。
import { api } from "./api.ts";
import { $, showToast } from "./utils.ts";
import { bindTabs, mountPanels, renderTabBar } from "./tabs.ts";
import { bindTheme } from "./theme.ts";
import { bindLogout } from "./session.ts";
import { mountSettingsSections } from "./settings-container.ts";
import { setBrand } from "./state.ts";
import type { KernelContext, ProductManifest } from "./types.ts";

export async function boot(manifest: ProductManifest): Promise<KernelContext> {
  setBrand(manifest.brand);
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
      if (w) w.style.display = "block";
      const lb = $("#logoutBtn");
      if (lb) lb.style.display = "none";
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

  // 3) 声明式挂载：tabs → settings sections → 产品后置初始化
  for (const tab of manifest.tabs) {
    if (tab.mount) await tab.mount(ctx);
  }
  await mountSettingsSections(manifest.settings.sections, ctx);
  if (manifest.afterInit) await manifest.afterInit(ctx);
  return ctx;
}
