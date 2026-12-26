// iwara 的 composition root：声明本产品的 tab / 设置分区 / 品牌 —— 内核 boot(manifest) 按此挂载。
import type { ProductManifest } from "../shared/src/types.ts";
import { api } from "../shared/src/api.ts";
import { $ } from "../shared/src/utils.ts";
import { searchResults, setSearchResults } from "../shared/src/state.ts";
import { bindBatch, bindProgress } from "../src/task.ts";
import { bindSearch, kwType, renderSearchResults, startSearchPoll } from "../src/search.ts";
import { bindBrowse, bindSettings, fillSettings } from "../src/settings.ts";
import { tickClock } from "../src/clock.ts";
import { refreshIwaraBadge } from "../src/iwara-login.ts";
import { ensureLikedMeta, loadFollowingUsers } from "../src/liked.ts";

export const manifest: ProductManifest = {
  id: "iwara",
  brand: { prefix: "iwara", title: "iwara 下载器", themeKey: "iwara-theme" },
  tabs: [
    { id: "download", label: "⬇ 下载", mount: () => { bindBatch(); } },
    { id: "progress", label: "📊 下载进度", mount: () => { bindProgress(); } },
    { id: "search", label: "🔍 搜索", mount: () => { bindSearch(); } },
    { id: "settings", label: "⚙ 设置", mount: () => { bindSettings(); bindBrowse(); } },
  ],
  settings: {
    sections: [
      { id: "paths", title: "下载路径与命名" },
      { id: "liked", title: "点赞 / 关注" },
      { id: "play", title: "播放" },
      { id: "backend", title: "下载后端" },
      { id: "cred", title: "登录凭证" },
      { id: "password", title: "修改密码" },
      { id: "index", title: "视频索引" },
      { id: "data", title: "📦 数据备份 / 恢复" },
    ],
  },
  afterInit: async () => {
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
      if (c.cache && Array.isArray(c.cache.results) && c.cache.results.length) {
        setSearchResults(c.cache.results);
        renderSearchResults();
      }
    } catch (_) {}
    try {
      const st = await api("/api/search-status");
      if (st.task && st.task.status === "running") {
        setSearchResults(st.task.results || searchResults);
        renderSearchResults();
        $("#stopSearchBtn").style.display = "inline-block";
        $("#searchBtn").disabled = true;
        startSearchPoll();
      }
    } catch (_) {}
  },
};
