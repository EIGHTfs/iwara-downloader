// 内核共享状态（产品无关部分）—— ES 模块 import 绑定只读，赋值走 setXxx()。
// 产品专属状态（如 gbmd 的 renderedIds / mergePlan、iwara 的 likedMeta / followingUsers）留在各产品的 state.ts。

export let settings = null;

export let searchResults = [];

export let searchPollTimer = null;

export let taskPollTimer = null;

export let _toastTimer = null;

// 品牌声明（boot 时由 manifest.brand 注入）：共享模块拼下载文件名 / 主题键等用
export let brand = null;

export function setSettings(value) { settings = value; }
export function setSearchResults(value) { searchResults = value; }
export function setSearchPollTimer(value) { searchPollTimer = value; }
export function setTaskPollTimer(value) { taskPollTimer = value; }
export function setToastTimer(value) { _toastTimer = value; }
export function setBrand(value) { brand = value; }
