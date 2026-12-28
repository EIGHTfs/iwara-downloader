// iwara 设置分区「data」：HTML 模板（由 manifest 声明、内核注入 #panel-settings）。
import { icon } from "../../shared/src/icons.ts";
export const html = `
<div class="card">
      <h2>${icon("package")} 数据备份 / 恢复</h2>
      <p class="hint">导出为 zip：包含全部用户数据（配置、搜索记录、下载任务、索引/映射等，按 <code>userdata-manifest.json</code> 清单）。换机/重装后导入即可恢复。</p>
      <div class="row">
        <button class="primary" id="exportDataBtn" type="button">${icon("download")} 导出用户数据</button>
        <button class="ghost" id="importDataBtn" type="button">${icon("upload")} 导入用户数据</button>
        <input type="file" id="importDataFile" accept=".zip" aria-label="导入数据备份 zip" style="display:none">
      </div>
      <div class="status" id="dataStatus"></div>
    </div>
`;
