import { api, okBody } from "../shared/src/api.ts";
import { formatIwaraLoginBlock, refreshIwaraBadge, updateIwaraUserBadge } from "./iwara-login.ts";
import { loadFollowingUsers } from "./liked.ts";
import { kwType } from "./search.ts";
import { setSettings, settings } from "../shared/src/state.ts";
import { browseTargetInput, setBrowseTargetInput } from "./state.ts";
import { $, diffArrow, esc, setStatus, showToast } from "../shared/src/utils.ts";
import { showFeedback } from "./utils.ts";
import { BRAND } from "../product/brand.ts";
import { icon, setStatusIcon, showToastIcon } from "../shared/src/icons.ts";

export async function checkAria2Device(pathStr) {
  const badge = $("#aria2SameBadge");
  if (!badge) return;
  const p = String(pathStr || "").trim();
  if (!p) { badge.style.display = "none"; badge.textContent = ""; return; }
  try {
    const r = await api("/api/aria2-device?path=" + encodeURIComponent(p));
    badge.style.display = "";
    if (r && r.same === true) { badge.textContent = "同一设备"; badge.className = "badge normal"; }
    else if (r && r.same === false) { badge.textContent = "跨设备"; badge.className = "badge nsfw"; }
    else { badge.textContent = "无法判断"; badge.className = "badge"; }
  } catch (_) {
    badge.style.display = "";
    badge.textContent = "判断失败"; badge.className = "badge nsfw";
  }
}

export function fillSettings(s) {
  setSettings(s || {});
  $("#set-downloadPath").value = settings.downloadPath || "";
  $("#set-fileNameTemplate").value = (settings.fileNameTemplate || "Iwara_-_{TITLE}_[{ID}]_[{QUALITY}]").replace(/\.(mp4|webm|mov)$/i, "");
  if ($("#set-showLikedInSearch")) $("#set-showLikedInSearch").checked = settings.showLikedInSearch !== false;
  if ($("#set-autoLike")) $("#set-autoLike").checked = !!settings.autoLike;
  if ($("#set-autoFollow")) $("#set-autoFollow").checked = !!settings.autoFollow;
  // 2026-09-03 playPublic：默认 true（免登录播放）
  if ($("#set-playPublic")) $("#set-playPublic").checked = settings.playPublic !== false;
  $("#set-downloadBackend").value = settings.downloadBackend || "direct";
  $("#set-concurrency").value = settings.concurrency || 3;
  const tog = settings.downloadToggles || {};
  if ($("#set-dlVideo")) $("#set-dlVideo").checked = tog.video !== false;
  if ($("#set-dlJson")) $("#set-dlJson").checked = tog.json !== false;
  $("#set-aria2Path").value = settings.aria2Path || "";
  if (!$("#set-aria2Token").value) {
    $("#set-aria2Token").placeholder = settings.hasAria2Token ? "已保存则留空不改" : "RPC 密钥";
  }
  checkAria2Device($("#set-aria2Path").value);
  $("#set-iwaraCfgIp").value = settings.iwaraCfgIp || "104.26.12.12";
  $("#set-aria2Dns").value = settings.aria2Dns || "";
  // Cookie 框只在空着时回填一次：保存后不要把旧值盖回刚贴进去的新凭证
  const cookieEl = $("#cookieInput");
  if (cookieEl && !cookieEl.value.trim()) {
    cookieEl.placeholder = settings.hasCookie
      ? "已保存 Cookie（再贴新凭证才会覆盖；留空不改）"
      : "粘贴 Cookie 或油猴组合文本后点保存";
  }
}

export function openBrowse(input) {
  setBrowseTargetInput(input);
  $("#browseMask").style.display = "flex";
  if ($("#browseHint")) $("#browseHint").textContent = "";
  const start = (input && input.value && input.value.trim().startsWith("/")) ? input.value.trim() : "/";
  loadBrowse(start);
}

export async function loadBrowse(p) {
  const el = $("#browsePath");
  if (!el) return;
  el.textContent = "读取中…";
  let r;
  try { r = await api("/api/browse?path=" + encodeURIComponent(p)); }
  catch (e) { el.textContent = "读取失败: " + e.message; return; }
  if (!r || !r.ok) { el.textContent = (r && r.error) || "读取失败"; return; }
  el.textContent = r.path;
  $("#browseSelect").dataset.path = r.path;
  let html = "";
  if (r.parent) html += `<div class="browse-item" data-path="${esc(r.parent)}">${icon("upload")} 上级目录</div>`;
  if (!r.dirs || !r.dirs.length) html += '<div class="hint">（无子目录）</div>';
  (r.dirs || []).forEach((d) => {
    const full = r.path === "/" ? "/" + d : r.path + "/" + d;
    html += `<div class="browse-item" data-path="${esc(full)}">${icon("folder")} ${esc(d)}</div>`;
  });
  $("#browseList").innerHTML = html;
  $("#browseList").querySelectorAll(".browse-item").forEach((el2) => {
    el2.addEventListener("click", () => loadBrowse(el2.dataset.path));
  });
}

export function bindBrowse() {
  if (!$("#browseMask")) return;
  $("#browsePathBtn").addEventListener("click", () => openBrowse($("#set-downloadPath")));
  $("#browseClose").addEventListener("click", () => { $("#browseMask").style.display = "none"; });
  $("#browseMask").addEventListener("click", (e) => { if (e.target === $("#browseMask")) $("#browseMask").style.display = "none"; });
  $("#browseSelect").addEventListener("click", () => {
    const p = $("#browseSelect").dataset.path || "";
    if (browseTargetInput && p) { browseTargetInput.value = p; $("#browseMask").style.display = "none"; }
  });
}

export function bindSettings() {
  bindSettingsFields();
  bindSettingsSave();
  bindSettingsPassword();
  bindSettingsAccountCheck();
  bindSettingsIndex();
  bindSettingsRename();
  bindSettingsData();
}

// aria2 同机判断徽标 + 文件名模板 {ID} 校验

export function bindSettingsFields() {
  // 2026-09-01 aria2 同机判断：输入框改动后即时刷新徽标
  const aria2Input = $("#set-aria2Path");
  if (aria2Input) {
    aria2Input.addEventListener("blur", () => checkAria2Device(aria2Input.value));
    aria2Input.addEventListener("input", () => checkAria2Device(aria2Input.value));
  }
  const tplEl = $("#set-fileNameTemplate");
  if (tplEl) {
    tplEl.addEventListener("input", () => {
      const ok = tplEl.value.indexOf("{ID}") >= 0;
      tplEl.style.outline = ok ? "" : "2px solid var(--fail)";
    });
  }
}

// 保存设置（2026-09-28 改为每卡片小保存）：
//   - 每张功能卡自己的「保存」按钮只提交本卡字段（服务端按字段增量更新）
//   - 底部「保存设置」兼容保留（提交全部字段，行为与旧版一致）
// 模板缺 {ID} 时返回 null（调用方负责报错）——仅路径与命名卡校验。
// 路径与命名卡：downloadPath / fileNameTemplate（校验 {ID}）

export function readPathSettings() {
  const tpl = $("#set-fileNameTemplate").value.trim().replace(/\.(mp4|webm|mov|mkv|m4v)$/i, "");
  if (tpl.indexOf("{ID}") < 0) return null;
  return {
    downloadPath: $("#set-downloadPath").value.trim(),
    fileNameTemplate: tpl
  };
}
// 点赞/关注卡：showLikedInSearch / autoLike / autoFollow

export function readLikedSettings() {
  return {
    showLikedInSearch: $("#set-showLikedInSearch") ? $("#set-showLikedInSearch").checked : true,
    autoLike: $("#set-autoLike") ? $("#set-autoLike").checked : false,
    autoFollow: $("#set-autoFollow") ? $("#set-autoFollow").checked : false
  };
}
// 播放卡：playPublic

export function readPlaySettings() {
  return {
    playPublic: $("#set-playPublic") ? $("#set-playPublic").checked : true
  };
}
// 下载后端卡：downloadBackend / concurrency / downloadToggles / aria2 相关 / CF IP / DNS

export function readBackendSettings() {
  return {
    downloadBackend: $("#set-downloadBackend").value,
    concurrency: parseInt($("#set-concurrency").value, 10) || 3,
    downloadToggles: {
      video: $("#set-dlVideo") ? $("#set-dlVideo").checked : true,
      json: $("#set-dlJson") ? $("#set-dlJson").checked : true
    },
    aria2Path: $("#set-aria2Path").value.trim(),
    aria2Token: $("#set-aria2Token").value,
    iwaraCfgIp: $("#set-iwaraCfgIp").value.trim(),
    aria2Dns: $("#set-aria2Dns").value.trim()
  };
}
// 凭证卡：iwaraCookie（留空 = 不覆盖已存凭证）

export function readCredSettings() {
  const credText = $("#cookieInput").value;
  if (!credText || !credText.trim()) return {};
  return { iwaraCookie: credText };
}

// 保存成功后的收尾：清空凭证输入框（改提示语）、回填、状态与刷新
// 每卡片小保存（2026-09-28）：路径/点赞/播放/后端/凭证各卡独立保存按钮，
// 只提交本卡字段（服务端按字段增量更新，不覆盖其它卡）。
// 2026-10-15：移除底部「保存设置」统一按钮 —— 各卡已即时保存，该按钮是多余入口。

export function bindSettingsSave() {
  // 通用绑定器：按钮 + 分组读取函数 + 状态元素 + 成功后回调
  function bindCard(btnId, readFn, statusId, onOk = null) {
    const btn = $("#" + btnId);
    if (!btn) return;
    btn.addEventListener("click", async () => {
      const st = statusId ? $("#" + statusId) : null;
      try {
        const body = readFn();
        if (!body) {
          if (st) setStatus(st, "文件名模板必须含 {ID}，封面和 json 靠这个 id 对视频", "err");
          showToast("文件名模板必须含 {ID}", "err");
          return;
        }
        const r = await api("/api/settings", "POST", body);
        if (r.ok !== true) throw new Error(r.error || "保存失败");
        if (st) setStatus(st, "已保存", "ok");
        showToastIcon("check", "已保存设置", "ok");
        if (onOk) onOk(r);
        else afterCardSaved(r);
      } catch (e) {
        if (st) setStatus(st, e.message, "err");
        showToastIcon("x", "保存失败：" + e.message, "err");
      }
    });
  }
  bindCard("savePathBtn", readPathSettings, "pathStatus");
  bindCard("saveLikedBtn", readLikedSettings, "likedStatus");
  bindCard("savePlayBtn", readPlaySettings, "playStatus");
  bindCard("saveBackendBtn", readBackendSettings, "backendStatus");
  bindCard("saveCookieBtn", readCredSettings, "cookieStatus", afterCredSaved);

  // 2026-10-15：移除页面底部「保存设置」统一按钮的绑定 —— 各卡片已各自即时保存（见上），
  //   该按钮提交全部字段属于重复入口，其专用读取函数 readSettingsForm 与回调 afterSettingsSaved 一并移除。
}

// 卡片保存后的收尾：回填设置（凭证卡走 afterCredSaved 单独处理清空）

export function afterCardSaved(r) {
  fillSettings(r.settings);
  if (kwType() === "users") loadFollowingUsers();
  refreshIwaraBadge();
}
// 凭证卡保存后：清空凭证输入框（改提示语）+ 回填

export function afterCredSaved(r) {
  const cookieEl = $("#cookieInput");
  if (cookieEl) {
    cookieEl.value = "";
    cookieEl.placeholder = "已保存（再贴新凭证才会覆盖；留空不改）";
    cookieEl.dataset.filled = "1";
  }
  afterCardSaved(r);
}

// 修改登录密码

export function bindSettingsPassword() {
  $("#changePwdBtn").addEventListener("click", async () => {
    const pwd = $("#newPwd").value;
    if (!pwd || pwd.length < 4) { setStatus($("#pwdStatus"), "密码至少 4 位", "err"); return; }
    try {
      // 2026-09-28：已设过密码时须传 oldPassword（服务端校验旧密码，缺省拒绝）——
      // 修复「前端漏字段」：iwara 只发 { password } 导致老用户改密被拒。
      const oldPwd = $("#oldPwd").value;
      const r = await api("/api/change-password", "POST", { password: pwd, oldPassword: oldPwd });
      if (r.ok !== true) throw new Error(r.error || "失败");
      setStatus($("#pwdStatus"), "已修改", "ok");
      $("#newPwd").value = "";
      $("#oldPwd").value = "";
    } catch (e) {
      setStatus($("#pwdStatus"), e.message, "err");
    }
  });
}

// Iwara 账号登录状态检测

export function bindSettingsAccountCheck() {
  $("#loginCheckBtn").addEventListener("click", async () => {
    const el = $("#loginStatus");
    el.textContent = "检测中…";
    try {
      const r = okBody(await api("/api/account-check"));
      updateIwaraUserBadge(r);
      el.innerHTML = formatIwaraLoginBlock(r);
      el.className = "login-detect " + (r.warnLevel === "expired" || !r.loggedIn || !r.cookieSet ? "err" : (r.warnLevel === "warn" ? "warn" : "ok"));
      if (r.loggedIn && kwType() === "users") loadFollowingUsers();
    } catch (e) {
      el.textContent = e.message;
      el.className = "status err";
    }
  });
}

// 索引：导出 / 导入 / 扫描下载目录

export function bindSettingsIndex() {
  $("#exportIndexBtn").addEventListener("click", async () => {
    const st = $("#indexStatus");
    setStatus(st, "正在导出索引…");
    try {
      const r = await fetch("/api/index/export", { credentials: "same-origin" });
      if (r.status === 401) { location.href = "/login.html"; return; }
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || "导出失败"); }
      const blob = await r.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = BRAND.prefix + "-index-" + new Date().toISOString().slice(0, 10) + ".jsonl";
      a.click();
      URL.revokeObjectURL(a.href);
      setStatus(st, "已导出 " + BRAND.prefix + "-index.jsonl", "ok");
    } catch (e) {
      setStatus(st, "导出失败: " + (e && e.message || e), "err");
    }
  });
  $("#importIndexBtn").addEventListener("click", () => { $("#importIndexFile").click(); });
  $("#importIndexFile").addEventListener("change", async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    const st = $("#indexStatus");
    if (!file) return;
    setStatus(st, "正在导入 " + file.name + " …");
    try {
      const text = await file.text();
      // 索引导出就是 JSONL：原文直接发过去由服务端按 JSONL 解析（不在这里 JSON.parse —— JSONL 整体不是合法 JSON）
      const r = await api("/api/index/import", "POST", { json: text });
      if (r.ok !== true) throw new Error(r.error || "导入失败");
      setStatus(st, "导入完成：新增 " + r.added + "，更新 " + r.updated + "，合计 " + r.count, "ok");
    } catch (e) {
      setStatus(st, "导入失败: " + (e && e.message || e), "err");
    } finally {
      ev.target.value = "";
    }
  });
  $("#scanIndexBtn").addEventListener("click", async () => {
    const st = $("#indexStatus");
    setStatus(st, "正在扫描下载目录…");
    try {
      const r = await api("/api/index/scan", "POST", {});
      if (r.ok !== true) throw new Error(r.error || "扫描失败");
      setStatus(st, "扫描完成：读 " + r.filesRead + " 个 json，用 " + r.filesUsed + " 个；新增 " + r.added + "，更新 " + r.updated + "，合计 " + r.count, "ok");
    } catch (e) {
      setStatus(st, "扫描失败: " + (e && e.message || e), "err");
    }
  });
}

// 批量改名：预览 / 执行 / 单条强制覆盖

export function bindSettingsRename() {
  if ($("#renamePreviewBtn")) $("#renamePreviewBtn").addEventListener("click", () => runRenameFiles(true));
  if ($("#renameGoBtn")) $("#renameGoBtn").addEventListener("click", () => {
    // 确认执行后不弹窗；项目禁止原生弹窗
    // 禁止 window.confirm / alert / prompt，用页面内 toast + 状态行。
    runRenameFiles(false);
  });
  if ($("#renamePlan")) $("#renamePlan").addEventListener("click", async (ev) => {
    const btn = ev.target && ev.target.closest && ev.target.closest(".rename-force-btn");
    if (!btn) return;
    const from = btn.getAttribute("data-from");
    if (!from) return;
    btn.disabled = true;
    await runRenameFiles(false, { forceFrom: from });
  });
}

// 重命名错误行（可单条强制执行）

export function renderRenameErrors(errors) {
  return (errors || []).map((e) => {
    const force = e.canForce
      ? '<button type="button" class="mm-retry-btn rename-force-btn" data-from="' + esc(e.from) + '">强制执行</button>'
      : "";
    return '<div class="item fail"><span class="item-name">' + esc(e.from) + " → " + esc(e.to || "") + "：" + esc(e.error) + "</span>" + force + "</div>";
  }).join("");
}

// 批量改名请求（dryRun=预览；forceFrom=单条强制覆盖）

export async function runRenameFiles(dryRun, extra = null) {
  const st = $("#renameStatus");
  const el = $("#renamePlan");
  extra = extra || {};
  if (st) st.textContent = extra.forceFrom ? "强制覆盖中…" : (dryRun ? "扫描中…" : "执行中…");
  try {
    const body = Object.assign({ dryRun: dryRun }, extra);
    const r = await api("/api/rename-files", "POST", body);
    if (!r.ok) throw new Error(r.error || "失败");
    if (dryRun) {
      const rows = (r.plan || []).slice(0, 200).map((row) => {
        const warn = row.exists ? " " + icon("alert") + "目标已存在（确认执行后可单条强制覆盖）" : "";
        return "<div class=\"item\"><span class=\"item-name\">" + diffArrow(row.fromName, row.toName) + warn + "</span></div>";
      }).join("");
      if (el) el.innerHTML = rows || "<div class=\"empty\">没有需要改名的文件</div>";
      if (st) st.textContent = "视频 " + (r.videoCount || 0) + "，json " + (r.indexCount || 0) + "，待改名 " + (r.count || 0) + (r.skipped ? "，跳过 " + r.skipped : "");
    } else {
      if (st) st.textContent = "已改名 " + (r.renamed || 0) + "，失败 " + (r.failed || 0);
      if (el) {
        const okRows = (r.items || []).map((it) => "<div class=\"item\"><span class=\"item-name\">" + esc(it.from) + " → " + esc(it.to) + "</span></div>").join("");
        el.innerHTML = okRows + renderRenameErrors(r.errors);
      }
      showFeedback("已改名 " + (r.renamed || 0) + "，失败 " + (r.failed || 0), r.failed ? "err" : "ok");
    }
  } catch (e) {
    if (st) st.textContent = e.message || String(e);
    showFeedback(e.message || String(e), "err");
  }
}

// 用户数据：导出 zip / 导入恢复

export function bindSettingsData() {
  $("#exportDataBtn").addEventListener("click", async () => {
    const st = $("#dataStatus");
    setStatus(st, "正在导出…");
    try {
      const r = await fetch("/api/data/export", { credentials: "same-origin" });
      if (r.status === 401) { location.href = "/login.html"; return; }
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || "导出失败"); }
      const blob = await r.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = BRAND.prefix + "-userdata-" + new Date().toISOString().slice(0, 10) + ".zip";
      a.click();
      URL.revokeObjectURL(a.href);
      setStatus(st, "已导出用户数据 zip（含全部清单文件）", "ok");
    } catch (e) {
      setStatus(st, "导出失败: " + (e && e.message || e), "err");
    }
  });
  $("#importDataBtn").addEventListener("click", () => { $("#importDataFile").click(); });
  $("#importDataFile").addEventListener("change", async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    const st = $("#dataStatus");
    if (!file) return;
    setStatus(st, "正在导入 " + file.name + " …");
    try {
      const b64 = await new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result).split(",")[1] || "");
        fr.onerror = reject;
        fr.readAsDataURL(file);
      });
      if (!b64) throw new Error("读取文件失败");
      const r = await api("/api/data/import", "POST", { data: b64 });
      if (r.ok !== true) throw new Error(r.error || "导入失败");
      const login: Partial<typeof r.login> = r.login || {};
      if (login.loggedIn) {
        setStatus(st, "导入完成：恢复 " + r.restored.length + " 个文件。Iwara 已登录 " + (login.username || login.user || "") + (login.remainingDays != null ? "，剩 " + Math.floor(login.remainingDays) + " 天" : ""), "ok");
      } else {
        setStatus(st, "导入完成：恢复 " + r.restored.length + " 个文件。Iwara 登录失败：" + (login.error || "未知") + "。", login.error ? "err" : "ok");
      }
      refreshIwaraBadge();
    } catch (e) {
      setStatus(st, "导入失败: " + (e && e.message || e), "err");
    } finally {
      ev.target.value = "";
    }
  });
}
