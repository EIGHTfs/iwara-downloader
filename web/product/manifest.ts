// iwara 的 composition root：声明本产品的 tab / 设置分区 / 品牌 —— 内核 boot(manifest) 按此挂载。
// 面板与设置分区的 HTML 模板在 ./panels/*、./sections/*（从 index.html 迁出）。
import type { ProductManifest } from "../shared/src/types.ts";
import { BRAND } from "./brand.ts";
import { api } from "../shared/src/api.ts";
import { $ } from "../shared/src/utils.ts";
import { searchResults, setSearchResults } from "../shared/src/state.ts";
import { icon } from "../shared/src/icons.ts";
import { kwType, renderSearchResults, startSearchPoll } from "../src/search.ts";
import { bindBrowse, bindSettings, fillSettings } from "../src/settings.ts";
import { tickClock } from "../src/clock.ts";
import { refreshIwaraBadge } from "../src/iwara-login.ts";
import { ensureLikedMeta, loadFollowingUsers } from "../src/liked.ts";
import * as downloadPanel from "./panels/download.ts";
import * as progressPanel from "./panels/progress.ts";
import * as searchPanel from "./panels/search.ts";
import * as pathsSection from "./sections/paths.ts";
import * as likedSection from "./sections/liked.ts";
import * as playSection from "./sections/play.ts";
import * as backendSection from "./sections/backend.ts";
import * as credSection from "./sections/cred.ts";
import * as passwordSection from "./sections/password.ts";
import * as indexSection from "./sections/index.ts";
import * as dataSection from "./sections/data.ts";
import * as updateSection from "./sections/update.ts";

export const manifest: ProductManifest = {
  id: "iwara",
  brand: BRAND,
  tabs: [
    { id: "download", label: `${icon("download")} 下载`, html: downloadPanel.html, mount: downloadPanel.mount },
    { id: "progress", label: `${icon("chart")} 下载进度`, html: progressPanel.html, mount: progressPanel.mount },
    { id: "search", label: `${icon("search")} 搜索`, html: searchPanel.html, mount: searchPanel.mount },
    { id: "settings", label: `${icon("gear")} 设置` },   // 设置区绑定在 afterInit（等分区 HTML 注入后再 bindSettings）
  ],
  settings: {
    sections: [
      { id: "paths", title: "下载路径与命名", html: pathsSection.html },
      { id: "liked", title: "点赞 / 关注", html: likedSection.html },
      { id: "play", title: "播放", html: playSection.html },
      { id: "backend", title: "下载后端", html: backendSection.html },
      { id: "cred", title: "登录凭证", html: credSection.html },
      { id: "password", title: "修改密码", html: passwordSection.html },
      { id: "index", title: "视频索引", html: indexSection.html },
      { id: "data", title: `${icon("package")} 数据备份 / 恢复`, html: dataSection.html },
      { id: "update", title: "自动更新", html: updateSection.html },
    ],
  },
  afterInit: async () => {
    // 设置区绑定放在这里：内核先注入 settings.sections 的 HTML（mountSettingsSections），再跑 afterInit
    bindSettings();
    bindBrowse();
    tickClock();
    setInterval(tickClock, 1000);
    try {
      const s = await api("/api/settings");
      if (s.ok) fillSettings(s.settings);
    } catch (_) {}
    ensureLikedMeta(); // 初始拉取本地点赞/关注状态（搜索 badge 兜底）
    if (kwType() === "users") loadFollowingUsers();
    refreshIwaraBadge();
    try {
      const c = await api("/api/search/cache");
      if (c.ok && c.cache && Array.isArray(c.cache.results) && c.cache.results.length) {
        setSearchResults(c.cache.results);
        renderSearchResults(true);   // 载入缓存 = 结果集整体替换
      }
    } catch (_) {}
    try {
      const st = await api("/api/search-status");
      if (st.ok && st.task && st.task.status === "running") {
        setSearchResults(st.task.results || searchResults);
        renderSearchResults(true);   // 恢复正在运行的搜索 = 结果集整体替换
        $("#stopSearchBtn").style.display = "inline-block";
        $("#searchBtn").disabled = true;
        startSearchPoll();
      }
    } catch (_) {}
  },
};
