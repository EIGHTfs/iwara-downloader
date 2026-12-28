// 搜索面板外壳（内核共享）：日期默认值/最早按钮、停止/清空、保存、全选/全不选、导出/导入。
// 两产品搜索面板的 HTML 元素 id 完全一致（#searchStart #searchEnd #earliestBtn #stopSearchBtn
//   #clearSearchBtn #saveSearchBtn #searchStatus #exportSearchBtn #importSearchBtn #importSearchFile
//   #selectAllBtn #selectNoneBtn #searchResultList），所以这段骨架可以共享。
// 差异用策略注入（见 SearchShellStrategy）：结果渲染、全选。
// 启动搜索（按时间/关键词）、下载选中项、轮询、结果渲染仍留各产品（骨架不同）。
import { searchResults, setSearchResults, brand } from "./state.ts";
import { $, setStatus, confirmDanger } from "./utils.ts";
import { setStatusIcon } from "./icons.ts";
import { api, withAuth } from "./api.ts";

export interface SearchShellStrategy {
  /** 结果渲染：reset=true 表示结果集被整体替换（gbmd 的增量渲染据此全量重建；iwara 可忽略该参数） */
  renderResults(reset?: boolean): void;
  /** 全选（按普通/NSFW 筛选）：勾选键约定各产品不同（gbmd id="cb-<modId>"；iwara data-id） */
  selectAll(): void;
}

/** 搜索面板外壳统一入口：日期 → 停止/清空 → 导出/导入 → 全选 → 保存 */
export function bindSearchShell(strategy: SearchShellStrategy): void {
  bindSearchDates();
  bindSearchStopClear(strategy);
  bindSearchExportImport(strategy);
  bindSearchSelectAll(strategy);
  bindSearchSave();
}

function localDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// 搜索日期初始化 + 最早日期按钮
function bindSearchDates() {
  // 开始和结束都默认今天（bindInputs 内部也会兜底，这里提前填好防闪烁）
  const today = (window.SearchDateRange && SearchDateRange.todayYmd()) || localDate(new Date());
  if ($("#searchStart") && !$("#searchStart").value) $("#searchStart").value = today;
  if ($("#searchEnd") && !$("#searchEnd").value) $("#searchEnd").value = today;
  if (window.SearchDateRange && $("#searchStart") && $("#searchEnd")) {
    SearchDateRange.bindInputs($("#searchStart"), $("#searchEnd"), function () {
      setStatus($("#searchStatus"), "已自动修正日期范围");
    });
  }

  $("#earliestBtn").addEventListener("click", () => {
    $("#searchStart").value = (window.SearchDateRange && SearchDateRange.EARLIEST) || "2000-01-01";
    if (window.SearchDateRange && $("#searchEnd")) {
      const r = SearchDateRange.enforceDateRules($("#searchStart").value, $("#searchEnd").value);
      $("#searchStart").value = r.startDate;
      $("#searchEnd").value = r.endDate;
    }
    setStatus($("#searchStatus"), "开始日期已设为最早（2000-01-01）");
  });
}

// 停止 / 清空搜索
function bindSearchStopClear(strategy: SearchShellStrategy) {
  $("#stopSearchBtn").addEventListener("click", async () => {
    await api("/api/search/stop", "POST", {});
    $("#stopSearchBtn").style.display = "none";
    $("#searchBtn").disabled = false;
    setStatus($("#searchStatus"), "已停止搜索（保留已找到的结果）");
  });

  $("#clearSearchBtn").addEventListener("click", async () => {
    if (!confirmDanger("清空搜索列表？当前结果会被删除，无法恢复。")) return;
    setSearchResults([]);
    strategy.renderResults(true);   // 清空 → 结果集整体替换（增量渲染要全量重建）
    await api("/api/search/clear", "POST", {});
    setStatus($("#searchStatus"), "列表已清空");
  });
}

// 导出 / 导入搜索记录（导出文件 = JSONL；导入兼容旧 JSON：数组 / {results:[…]} / {records:[…]}）
function bindSearchExportImport(strategy: SearchShellStrategy) {
  $("#exportSearchBtn").addEventListener("click", async () => {
    try {
      const r = await fetch("/api/search/export", withAuth({}));
      if (r.status === 401) { location.href = "/login.html"; return; }
      const blob = await r.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${brand.prefix}-search-records-${new Date().toISOString().slice(0, 10)}.jsonl`;
      a.click();
      URL.revokeObjectURL(a.href);
      setStatus($("#searchStatus"), "已导出搜索记录 JSONL", "ok");
    } catch (e) {
      setStatus($("#searchStatus"), "导出失败: " + e.message, "err");
    }
  });

  $("#importSearchBtn").addEventListener("click", () => { $("#importSearchFile").click(); });
  $("#importSearchFile").addEventListener("change", async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    setStatus($("#searchStatus"), "正在导入 " + file.name + " …");
    try {
      const text = await file.text();
      if (!text.trim()) { setStatus($("#searchStatus"), "导入失败: 文件是空的", "err"); ev.target.value = ""; return; }
      // 搜索记录导出就是 JSONL：原文交给服务端解析（不在浏览器 JSON.parse —— JSONL 整体不是合法 JSON）。
      const r = await api("/api/search/import", "POST", { json: text });
      if (r.ok !== true) throw new Error(r.error || "导入失败");
      // 刷新显示：重新拉取合并后的 cache（结果集整体替换 → renderResults(true)）
      const c = await api("/api/search/cache");
      if (c.ok && c.cache && c.cache.results) { setSearchResults(c.cache.results); strategy.renderResults(true); }
      setStatusIcon($("#searchStatus"), "check", `导入完成：新增 ${r.added} 条，覆盖 ${r.replaced} 条，当前共 ${r.total} 条`, "ok");
    } catch (e) {
      setStatus($("#searchStatus"), "导入失败: " + e.message, "err");
    } finally {
      ev.target.value = ""; // 允许再次选择同一文件
    }
  });
}

// 全选 / 全不选（全选逻辑走策略：勾选键约定各产品不同）
function bindSearchSelectAll(strategy: SearchShellStrategy) {
  $("#selectAllBtn").addEventListener("click", () => strategy.selectAll());
  $("#selectNoneBtn").addEventListener("click", () => {
    document.querySelectorAll("#searchResultList input[type=checkbox]").forEach((cb) => (cb.checked = false));
  });
}

// 保存搜索结果（覆盖写入 search_cache.json）
function bindSearchSave() {
  $("#saveSearchBtn").addEventListener("click", async () => {
    try {
      const r = await api("/api/search/save", "POST", { results: searchResults });
      if (r.ok !== true) throw new Error(r.error || "保存失败");
      setStatusIcon($("#searchStatus"), "check", `已保存 ${r.total} 条到 search_cache.json`, "ok");
    } catch (e) {
      setStatus($("#searchStatus"), "保存失败: " + e.message, "err");
    }
  });
}
