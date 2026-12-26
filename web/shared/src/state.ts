// 内核共享状态（产品无关部分）—— ES 模块 import 绑定只读，赋值走 setXxx()。
// 产品专属状态（如 gbmd 的 renderedIds / mergePlan、iwara 的 likedMeta / followingUsers）留在各产品的 state.ts。

export let settings = null;

export let searchResults = [];

export let searchPollTimer = null;

export let taskPollTimer = null;

export let _toastTimer = null;

export function setSettings(value) { settings = value; }
export function setSearchResults(value) { searchResults = value; }
export function setSearchPollTimer(value) { searchPollTimer = value; }
export function setTaskPollTimer(value) { taskPollTimer = value; }
export function setToastTimer(value) { _toastTimer = value; }
