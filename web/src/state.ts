// 产品专属状态（iwara）—— 通用状态（settings / searchResults / 两个 poll 定时器 / toastTimer）
// 在 ../shared/src/state.ts；ES 模块 import 绑定只读，赋值走 setXxx()。
export let followingLoaded = false;

export let likedMeta = { liked: new Set(), followed: new Set() };

export let likedMetaLoaded = false;

export let lastLikedMtime = 0; // liked_state.json 的 mtime；变了 → 只局部刷 badge，不整表重建

export let followingUsers = [];

export let browseTargetInput = null;

export const lastBytes = new Map(); // id -> { t, bytes } 用于算速度

// 本地点赞/关注状态（/api/liked-state）：搜索列表「已赞 / 已关注」badge 以搜索 json 的
// liked/following 字段为唯一渲染数据源（服务端 mergeLikedState 已补真实值），
// likedMeta 仅保留给播放页/下载勾选等其余场景兜底 + mtime 变化检测（驱动搜索行局部刷新）。

// 搜索结果增量渲染：已渲染过的行 key（结果只增不减时保留已有 DOM 与用户勾选）
export let renderedIds = new Set();

export function setRenderedIds(value) { renderedIds = value; }

export function setFollowingLoaded(value) { followingLoaded = value; }
export function setLikedMeta(value) { likedMeta = value; }
export function setLikedMetaLoaded(value) { likedMetaLoaded = value; }
export function setLastLikedMtime(value) { lastLikedMtime = value; }
export function setFollowingUsers(value) { followingUsers = value; }
export function setBrowseTargetInput(value) { browseTargetInput = value; }
