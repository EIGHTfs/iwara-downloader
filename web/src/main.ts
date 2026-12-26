import { api } from "../shared/src/api.ts";
import { tickClock } from "./clock.ts";
import { refreshIwaraBadge } from "./iwara-login.ts";
import { ensureLikedMeta, loadFollowingUsers } from "./liked.ts";
import { bindSearch, kwType, renderSearchResults, startSearchPoll } from "./search.ts";
import { bindBrowse, bindSettings, fillSettings } from "./settings.ts";
import { searchResults, setSearchResults, settings } from "../shared/src/state.ts";
import { bindTabs } from "../shared/src/tabs.ts";
import { bindBatch, bindProgress } from "./task.ts";
import { bindTheme } from "../shared/src/theme.ts";
import { bindLogout } from "../shared/src/session.ts";
import { $ } from "../shared/src/utils.ts";

export async function init() {
  bindTabs();
  bindTheme("iwara-theme");
  bindBatch();
  bindProgress();
  bindSearch();
  bindSettings();
  bindBrowse();
  bindLogout();
  tickClock();
  setInterval(tickClock, 1000);
  try {
    const st = await api("/api/status");
    const w = $("#noPwdWarn");
    if (w && st.needsSetup) w.style.display = "block";
  } catch (_) {}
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
}

init();
