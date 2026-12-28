// iwara 设置分区「index」：HTML 模板（由 manifest 声明、内核注入 #panel-settings）。
import { BRAND } from "../brand.ts";
import { icon } from "../../shared/src/icons.ts";
export const html = `
<div class="card">
      <h2>视频索引</h2>
      <p class="hint">总表 <code>${BRAND.prefix}-index.json</code>：以视频 id 为键，只存作者名/用户名、标题、fileId、时长、tags、上传日。不算 hash。下载目录本机可写则写到那里；Aria2 远程路径写不了时写到服务数据目录。可导入别人 dump，或扫描下载目录 json。</p>
      <div class="row">
        <button class="primary" id="exportIndexBtn" type="button">${icon("download")} 导出索引</button>
        <button class="ghost" id="importIndexBtn" type="button">${icon("upload")} 导入索引</button>
        <button class="ghost" id="scanIndexBtn" type="button">扫描下载目录</button>
        <input type="file" id="importIndexFile" accept=".json,application/json" aria-label="导入索引 json" style="display:none">
      </div>
      <div class="status" id="indexStatus"></div>
    </div>
`;
