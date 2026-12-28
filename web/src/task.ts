import { api } from "../shared/src/api.ts";
import { refreshLikedMeta, updateLikedBadges } from "./liked.ts";
import { searchResults, setTaskPollTimer, taskPollTimer } from "../shared/src/state.ts";
import { lastBytes } from "./state.ts";
import { switchTab } from "../shared/src/tabs.ts";
import { $, esc, fmtSize, fmtSpeed, setStatus } from "../shared/src/utils.ts";
import { parseVideoIds, showFeedback, updateSpeedHud } from "./utils.ts";

export function bindBatch() {
  $("#batchBtn").addEventListener("click", async () => {
    const ids = parseVideoIds($("#batchInput").value);
    if (!ids.length) { setStatus($("#batchStatus"), "请输入链接或 ID", "err"); return; }
    $("#batchBtn").disabled = true;
    setStatus($("#batchStatus"), "启动中…");
    try {
      const items = ids.map((id) => ({ id }));
      const r = await api("/api/download", "POST", { items });
      if (r.ok !== true) throw new Error(r.error || "启动失败");
      setStatus($("#batchStatus"), "已启动后台下载（" + ids.length + " 个），进度见「下载进度」", "ok");
      switchTab("progress");
    } catch (e) {
      setStatus($("#batchStatus"), "失败：" + e.message, "err");
    }
    $("#batchBtn").disabled = false;
  });
  $("#clearBtn").addEventListener("click", () => {
    $("#batchInput").value = "";
    setStatus($("#batchStatus"), "");
  });
}

// 点完立刻拉 /api/task 重绘，不等 1.5s 轮询（对照 gbmd refreshTask）

export async function refreshTask() {
  try {
    const t = await api("/api/task");
    if (t.ok !== true) return;
    renderTask(t.task);
  } catch (_) {}
}

// 行内按钮 → 接口/反馈文案 的映射；单条操作走同一套分发

export const ROW_ACTIONS = {
  "mm-retry-btn": { path: "/api/task/retry", ok: "已重试", err: "重试失败", refresh: true },
  "mm-pause-btn": { path: "/api/task/pause", refresh: true },
  "mm-resume-btn": { path: "/api/task/resume", refresh: true },
  "mm-stop-btn": { path: "/api/task/stop", refresh: true },
  // 2026-09-04：下载完单项从列表拿掉，文案叫「移除」不是「跳过」；接口仍是 remove-item，不删文件
  "mm-skip-btn": { path: "/api/task/remove-item", ok: "已移除（文件仍在）", err: "移除失败" },
};

// 顶部整任务按钮：暂停/继续/终止需禁用防连点，重试/清除只回反馈

export function bindTaskButtons() {
  const manual = [
    ["#pauseBtn", "/api/task/pause"], ["#resumeBtn", "/api/task/resume"], ["#stopBtn", "/api/task/stop"],
  ];
  for (const [sel, path] of manual) {
    const el = $(sel);
    if (!el) continue;
    el.addEventListener("click", async () => {
      el.disabled = true;
      await api(path, "POST", {});
      await refreshTask();
    });
  }
  const simple: any[] = [
    ["#retryBtn", "/api/task/retry", (r) => "已重试失败项", "重试失败"],
    ["#clearFailBtn", "/api/task/clear-failed", (r) => "已清除失败 " + (r.removed || 0) + " 项（文件仍在）", "清除失败"],
    ["#clearDoneBtn", "/api/task/remove-completed", (r) => "已清除完成 " + (r.removed || 0) + " 项（文件仍在）", "清除失败"],
  ];
  for (const [sel, path, okMsg, errMsg] of simple) {
    const el = $(sel);
    if (!el) continue;
    el.addEventListener("click", async () => {
      const r = await api(path, "POST", {});
      if (r && r.ok) showFeedback(okMsg(r), "ok");
      else showFeedback((r && r.error) || errMsg, "err");
    });
  }
}

// 下载列表行内按钮：事件委托（行是动态重绘的，逐个绑定会随重绘失效）

export function bindRowActions() {
  const list = $("#taskList");
  if (!list || list._rmBound) return;
  list._rmBound = true;
  list.addEventListener("click", async (ev) => {
    const target = ev.target;
    if (!target || !target.closest) return;
    const hit = Object.keys(ROW_ACTIONS).find((cls) => target.closest("button." + cls));
    if (!hit) return;
    const id = target.closest("button." + hit).getAttribute("data-id");
    if (!id) return;
    const act = ROW_ACTIONS[hit];
    const r = await api(act.path, "POST", { id });
    if (act.ok) showFeedback(r && r.ok ? act.ok : ((r && r.error) || act.err), r && r.ok ? "ok" : "err");
    if (act.refresh) await refreshTask();
  });
}

export function bindProgress() {
  bindTaskButtons();
  bindRowActions();
  startTaskPoll();
}

export function startTaskPoll() {
  if (taskPollTimer) clearInterval(taskPollTimer);
  let inFlight = false;
  const tick = async () => {
    if (inFlight) return;
    inFlight = true;
    try {
      const r = await api("/api/task");
      if (r.ok !== true) return;
      renderTask(r.task);
      // 下载完成自动收藏后，liked_state mtime 变化 → 搜索列表已赞 badge 局部刷新（不整表重建）
      if (searchResults.length) {
        const meta = await refreshLikedMeta();
        if (meta && meta.changed) updateLikedBadges();
      }
    } catch (_) {}
    finally { inFlight = false; }
  };
  tick();
  setTaskPollTimer(setInterval(tick, 1500));
}

// function renderTask(task) {
//   const stateText = { running: "下载中", idle: "空闲", paused: "已暂停" };
//   $("#taskState").textContent = task ? (stateText[task.status] || task.status) : "无任务";
//   if (!task || !(task.items || []).length) {
//     $("#progressFill").style.width = "0%";
//     $("#taskMeta").textContent = "尚未开始下载";
//     $("#taskList").innerHTML = '<div class="empty">暂无任务</div>';
//     $("#pauseBtn").disabled = true;
//     $("#resumeBtn").disabled = true;
//     $("#stopBtn").disabled = true;
//     $("#retryBtn").disabled = true;
//     if ($("#clearFailBtn")) $("#clearFailBtn").disabled = true;
//     if ($("#clearDoneBtn")) $("#clearDoneBtn").disabled = true;
//     return;
//   }
//   const items = task.items || [];
//   const doneN = items.filter((it) => it.state === "done" || it.state === "skipped" || it.state === "submitted").length;
//   const failN = items.filter((it) => it.state === "failed" || it.state === "error" || it.state === "retry-wait").length;
//   const runN = items.filter((it) => it.state === "downloading").length;
//   const pct = items.length ? Math.round((doneN / items.length) * 100) : 0;
//   $("#progressFill").style.width = pct + "%";
//   $("#taskMeta").textContent = "完成 " + doneN + " / " + items.length + "，失败 " + failN + (task.backend ? " · 后端 " + task.backend : "");
//   $("#pauseBtn").disabled = task.status !== "running";
//   $("#resumeBtn").disabled = task.status !== "paused";
//   $("#stopBtn").disabled = task.status === "idle";
//   $("#retryBtn").disabled = failN === 0;
//   if ($("#clearFailBtn")) $("#clearFailBtn").disabled = failN === 0;
//   if ($("#clearDoneBtn")) $("#clearDoneBtn").disabled = doneN === 0;
// 
//   const now = Date.now();
//   const listHtml = [];
//   for (const it of items) {
//     const bytes = it.doneBytes || 0;
//     let speedStr = "";
//     if (it.state === "downloading") {
//       const prev = lastBytes.get(it.id);
//       if (prev && now > prev.t) {
//         const sp = (bytes - prev.bytes) / ((now - prev.t) / 1000);
//         speedStr = fmtSpeed(sp);
//       }
//       lastBytes.set(it.id, { t: now, bytes });
//     }
//     const icon = it.state === "done" || it.state === "skipped" || it.state === "submitted" ? "✅"
//       : (it.state === "failed" || it.state === "error" ? "❌" : (it.state === "downloading" ? "⬇" : "•"));
//     const cls = it.state === "failed" || it.state === "error" ? "fail" : (it.state === "downloading" ? "" : "ok");
//     const barCls = it.state === "failed" || it.state === "error" ? "row-bar-fail"
//       : (it.state === "downloading" ? "row-bar-active"
//         : (it.state === "done" || it.state === "skipped" || it.state === "submitted" ? "row-bar-ok" : "row-bar-pending"));
//     const p = Math.max(0, Math.min(100, it.progress || 0));
//     const displayName = it.file || it.title || it.id;
//     // 文件名模板已含标题，后面不再重复标题，只显示作者
//     const meta = [it.author, speedStr, it.error].filter(Boolean).join(" · ");
//     const thumb = it.id
//       ? `<img class="row-thumb" src="/api/thumb?id=${encodeURIComponent(it.id)}" alt="" loading="lazy" onerror="this.style.display='none'">`
//       : `<div class="row-thumb"></div>`;
//     let actBtns = "";
//     if (it.id) {
//       actBtns += `<a class="mm-play-btn" href="/play.html?id=${encodeURIComponent(it.id)}" target="_blank" rel="noopener" title="本地播放">▶ 播放</a>`;
//     }
//     if (it.id && (it.state === "failed" || it.state === "error")) {
//       actBtns += `<button type="button" class="mm-retry-btn" data-id="${esc(it.id)}" title="重试下载此视频">🔄 重试</button>` +
//         `<button type="button" class="mm-skip-btn" data-id="${esc(it.id)}" title="从列表拿掉（不删文件）">🚫 跳过</button>`;
//     } else if (it.id && (it.state === "done" || it.state === "skipped" || it.state === "submitted")) {
//       actBtns += `<button type="button" class="mm-skip-btn" data-id="${esc(it.id)}" title="从列表拿掉（不删文件）">🚫 跳过</button>`;
//     }
//     const row = `<div class="item ${cls}">
//       ${thumb}
//       <span class="icon">${icon}</span>
//       <span class="item-name">${esc(displayName)}
//         <span class="row-bar ${barCls}"><span class="row-bar-fill" style="width:${p}%"></span></span>
//       </span>
//       <span class="status-text">${esc(it.state || "")} ${p}% ${esc(speedStr)} ${fmtSize(it.doneBytes)}${it.total ? " / " + fmtSize(it.total) : ""}${actBtns}<br>${esc(meta)}</span>
//     </div>`;
//     listHtml.push(row);
//   }
//   $("#taskList").innerHTML = listHtml.join("") || '<div class="empty">暂无任务</div>';
// }

export function rowDisplayName(it) {
  // 2026-09-03：列表闪名根因之一是 displayName = file || title || id，解析中途 title/file 轮换。
  // 任务名在列表闪动。稳定优先级：已解析模板文件名 > 标题 > id。
  const id = String(it.id || "");
  const file = String(it.file || "");
  const title = String(it.title || "");
  if (file && id && file.indexOf(id) >= 0 && file !== id + ".mp4") return file;
  if (title && title !== id) return title;
  return file || title || id;
}

export function ensureTaskRow(listEl, it) {
  // 2026-09-21：行骨架创建收敛进模板通用局部刷新模块 partial-refresh.js 的 patchList；
  // 这里保留为 createRow 回调（只建骨架；查行/复用/差集删除交给 patchList）。
  const row = document.createElement("div");
  row.className = "item";
  row.innerHTML =
    '<div class="row-thumb"></div>' +
    '<span class="icon"></span>' +
    '<span class="item-name"></span>' +
    '<span class="status-text"></span>';
  return row;
}

export function renderTask(task) {
  // 2026-09-03 修改：任务列表按行更新，不再每 1.5s innerHTML 整表重绘。
  // 2026-09-21：重绘骨架收敛进模板通用 partial-refresh.js（patchList：按 data-task-id
  //   复用行、renderRow 只更新变化行、差集删除旧行）——与 gbmd 指纹缓存思路一致，
  //   口径统一到模板层，iwara/gbmd/gallery 共用一份。
  const items = renderTaskHeader(task);
  if (!items || !items.length) return;

  const now = Date.now();
  const listEl = $("#taskList");
  if (listEl.querySelector(".empty")) listEl.innerHTML = "";
  const pr = window.partialRefresh;
  if (pr && typeof pr.patchList === "function") {
    pr.patchList(listEl, items, {
      key: "task",
      createRow: ensureTaskRow,
      renderRow: function (row, it) { renderTaskRow(row, it, now); },
      removeStale: true,
    });
    return;
  }
  // 兜底：partial-refresh.js 未加载时退回原有手写增量逻辑（查/建/删）
  const seen = new Set();
  for (const it of items) {
    if (!it.id) continue;
    seen.add(it.id);
    let row = listEl.querySelector('[data-task-id="' + CSS.escape(it.id || "") + '"]');
    if (!row) {
      row = ensureTaskRow(listEl, it);
      row.setAttribute("data-task-id", it.id || "");
      listEl.appendChild(row);
    }
    renderTaskRow(row, it, now);
  }
  Array.from(listEl.querySelectorAll("[data-task-id]")).forEach((el: any) => {
    if (!seen.has(el.getAttribute("data-task-id"))) el.remove();
  });
}

// 任务头部：状态/进度/meta/按钮禁用；无任务返回 null，有任务返回 items

export function renderTaskHeader(task) {
  const stateText = { running: "下载中", idle: "空闲", paused: "已暂停" };
  $("#taskState").textContent = task ? (stateText[task.status] || task.status) : "无任务";
  updateSpeedHud(task);
  if (!task || !(task.items || []).length) {
    $("#progressFill").style.width = "0%";
    $("#taskMeta").textContent = "尚未开始下载";
    $("#taskList").innerHTML = '<div class="empty">暂无任务</div>';
    $("#pauseBtn").disabled = true;
    $("#resumeBtn").disabled = true;
    $("#stopBtn").disabled = true;
    $("#retryBtn").disabled = true;
    if ($("#clearFailBtn")) $("#clearFailBtn").disabled = true;
    if ($("#clearDoneBtn")) $("#clearDoneBtn").disabled = true;
    return null;
  }
  const items = task.items || [];
  const doneN = items.filter((it) => it.state === "done" || it.state === "skipped" || it.state === "submitted").length;
  const failN = items.filter((it) => it.state === "failed" || it.state === "error").length;
  const pct = items.length ? Math.round((doneN / items.length) * 100) : 0;
  $("#progressFill").style.width = pct + "%";
  $("#taskMeta").textContent = "完成 " + doneN + " / " + items.length + "，失败 " + failN + (task.backend ? " · 后端 " + task.backend : "");
  $("#pauseBtn").disabled = task.status !== "running";
  $("#resumeBtn").disabled = task.status !== "paused";
  $("#stopBtn").disabled = task.status === "idle";
  $("#retryBtn").disabled = failN === 0;
  if ($("#clearFailBtn")) $("#clearFailBtn").disabled = failN === 0;
  if ($("#clearDoneBtn")) $("#clearDoneBtn").disabled = doneN === 0;
  return items;
}

// 单行更新：图标/名称/进度条/缩略图/操作按钮/状态文本（复用已有行）
// 单行更新：图标/名称/进度条/缩略图/操作按钮/状态文本（复用传入的行 row，不再自查）

export function renderTaskRow(row, it, now) {
  const bytes = it.doneBytes || 0;
  let speedStr = "";
  if (it.state === "downloading") {
    const prev = lastBytes.get(it.id);
    if (prev && now > prev.t) {
      const sp = (bytes - prev.bytes) / ((now - prev.t) / 1000);
      speedStr = fmtSpeed(sp);
    }
    lastBytes.set(it.id, { t: now, bytes });
  }
  const icon = it.state === "done" || it.state === "skipped" || it.state === "submitted" ? "✅"
    : (it.state === "failed" || it.state === "error" ? "❌" : (it.state === "downloading" ? "⬇" : "•"));
  const cls = it.state === "failed" || it.state === "error" ? "fail" : (it.state === "downloading" ? "" : "ok");
  const barCls = it.state === "failed" || it.state === "error" ? "row-bar-fail"
    : (it.state === "downloading" ? "row-bar-active"
      : (it.state === "done" || it.state === "skipped" || it.state === "submitted" ? "row-bar-ok" : "row-bar-pending"));
  const p = Math.max(0, Math.min(100, it.progress || 0));
  const displayName = rowDisplayName(it);
  const meta = [it.author, speedStr, it.error].filter(Boolean).join(" · ");
  row.className = "item " + cls;
  const thumbUrl = "/api/thumb?id=" + encodeURIComponent(it.id);
  refreshRowThumb(row, thumbUrl);
  const iconEl = row.querySelector(".icon");
  if (iconEl) iconEl.textContent = icon;
  updateRowName(row, displayName, p, barCls);
  const actBtns = rowActionButtons(it);
  updateRowStatus(row, it, p, speedStr, meta, actBtns);
}

// 缩略图：首次创建 IMG / 失败重试（指数退避）/ 已隐藏重新加载

export function refreshRowThumb(row, thumbUrl) {
  let thumb = row.querySelector(".row-thumb");
  function bindThumbRetry(img) {
    img.onerror = function () {
      var n = Number(this.dataset.try || 0) + 1;
      this.dataset.try = String(n);
      var el = this;
      var wait = n < 8 ? 400 * n : 2000;
      setTimeout(function () { el.style.display = ""; el.src = thumbUrl + "&r=" + Date.now(); }, wait);
    };
    img.onload = function () { this.style.display = ""; this.dataset.try = "0"; };
  }
  if (thumb && thumb.tagName !== "IMG") {
    const img = document.createElement("img");
    img.className = "row-thumb";
    img.alt = "";
    img.loading = "lazy";
    bindThumbRetry(img);
    img.src = thumbUrl;
    row.replaceChild(img, thumb);
  } else if (thumb && thumb.tagName === "IMG" && thumb.style.display === "none") {
    bindThumbRetry(thumb);
    thumb.style.display = "";
    thumb.src = thumbUrl + "&r=" + Date.now();
  }
}

// 行名 + 进度条更新（复用 span 避免销毁重建导致闪烁）

export function updateRowName(row, displayName, p, barCls) {
  let nameEl = row.querySelector(".item-name");
  if (!nameEl) return;
  let bar = nameEl.querySelector(".row-bar");
  if (!bar) {
    nameEl.textContent = displayName;
    bar = document.createElement("span");
    bar.innerHTML = '<span class="row-bar-fill" style="width:0%"></span>';
    nameEl.appendChild(bar);
  } else if (nameEl.firstChild && nameEl.firstChild.nodeType === 3) {
    if (nameEl.firstChild.textContent !== displayName) nameEl.firstChild.textContent = displayName;
  } else {
    nameEl.insertBefore(document.createTextNode(displayName), bar);
  }
  bar.className = "row-bar " + barCls;
  const fill = bar.querySelector(".row-bar-fill");
  if (fill) fill.style.width = p + "%";
}

// 单行操作按钮：播放/暂停/继续/终止/重试/移除（按状态组合）

export function rowActionButtons(it) {
  let actBtns = "";
  if (it.id) {
    actBtns += '<a class="mm-play-btn btn ghost" href="/' + encodeURIComponent(it.id) + '" target="_blank" rel="noopener" title="本地播放">▶ 播放</a>';
  }
  // 缺单条任务的暂停/继续，且无法通过终止中断
  if (it.id && it.state === "downloading") {
    actBtns += '<button type="button" class="mm-pause-btn" data-id="' + esc(it.id) + '" title="暂停这一条">⏸ 暂停</button>' +
      '<button type="button" class="mm-stop-btn" data-id="' + esc(it.id) + '" title="终止这一条（不删文件）">⏹ 终止</button>';
  } else if (it.id && it.state === "paused") {
    actBtns += '<button type="button" class="mm-resume-btn" data-id="' + esc(it.id) + '" title="继续这一条">▶ 继续</button>' +
      '<button type="button" class="mm-stop-btn" data-id="' + esc(it.id) + '" title="终止这一条（不删文件）">⏹ 终止</button>';
  } else if (it.id && it.state === "stopped") {
    actBtns += '<button type="button" class="mm-resume-btn" data-id="' + esc(it.id) + '" title="重新入队">▶ 继续</button>' +
      '<button type="button" class="mm-skip-btn" data-id="' + esc(it.id) + '" title="从列表移除（不删文件）">🚫 移除</button>';
  } else if (it.id && (it.state === "failed" || it.state === "error" || it.state === "retry-wait")) {
    actBtns += '<button type="button" class="mm-retry-btn" data-id="' + esc(it.id) + '" title="重试下载此视频">🔄 重试</button>' +
      '<button type="button" class="mm-skip-btn" data-id="' + esc(it.id) + '" title="从列表移除（不删文件）">🚫 移除</button>';
  } else if (it.id && (it.state === "done" || it.state === "skipped" || it.state === "submitted")) {
    actBtns += '<button type="button" class="mm-skip-btn" data-id="' + esc(it.id) + '" title="从列表移除（不删文件）">🚫 移除</button>';
  }
  return actBtns;
}

// 行状态文本更新（data-act/data-meta 未变则只更新文本节点）

export function updateRowStatus(row, it, p, speedStr, meta, actBtns) {
  const statusEl = row.querySelector(".status-text");
  if (!statusEl) return;
  const text = (it.state || "") + " " + p + "% " + speedStr + " " + fmtSize(it.doneBytes) + (it.total ? " / " + fmtSize(it.total) : "");
  if (statusEl.getAttribute("data-act") !== actBtns || statusEl.getAttribute("data-meta") !== meta) {
    statusEl.setAttribute("data-act", actBtns);
    statusEl.setAttribute("data-meta", meta);
    statusEl.innerHTML = esc(text) + actBtns + "<br>" + esc(meta);
  } else {
    const first = statusEl.childNodes[0];
    if (first && first.nodeType === 3) first.textContent = text + " ";
    else statusEl.innerHTML = esc(text) + actBtns + "<br>" + esc(meta);
  }
}
