// 共享状态（2026-12-23 从 app.js 拆出）—— ES 模块的 import 绑定只读，
// 所以赋值走 setXxx()：各模块读 import 的 let（实时绑定），写调 setter。

export let settings = null;

export let searchResults = [];

export let followingLoaded = false;

export let taskPollTimer = null;

export let searchPollTimer = null;

export let likedMeta = { liked: new Set(), followed: new Set() };

export let likedMetaLoaded = false;

export let lastLikedMtime = 0; // liked_state.json 的 mtime；变了 → 只局部刷 badge，不整表重建

export let _toastTimer = null;

export let followingUsers = [];

export let browseTargetInput = null;

export const lastBytes = new Map(); // id -> { t, bytes } 用于算速度

// 本地点赞/关注状态（/api/liked-state）：搜索列表「❤️ 已赞 / 已关注」badge 以搜索 json 的
// liked/following 字段为唯一渲染数据源（服务端 mergeLikedState 已补真实值），
// likedMeta 仅保留给播放页/下载勾选等其余场景兜底 + mtime 变化检测（驱动搜索行局部刷新）。

export function setSettings(value) { settings = value; }
export function setSearchResults(value) { searchResults = value; }
export function setFollowingLoaded(value) { followingLoaded = value; }
export function setTaskPollTimer(value) { taskPollTimer = value; }
export function setSearchPollTimer(value) { searchPollTimer = value; }
export function setLikedMeta(value) { likedMeta = value; }
export function setLikedMetaLoaded(value) { likedMetaLoaded = value; }
export function setLastLikedMtime(value) { lastLikedMtime = value; }
export function setToastTimer(value) { _toastTimer = value; }
export function setFollowingUsers(value) { followingUsers = value; }
export function setBrowseTargetInput(value) { browseTargetInput = value; }
