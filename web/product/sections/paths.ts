// iwara 设置分区「paths」：HTML 模板（由 manifest 声明、内核注入 #panel-settings）。
import { icon } from "../../shared/src/icons.ts";
export const html = `
<div class="card">
      <h2>下载路径与命名</h2>
      <p class="hint">直连后端填本机路径；Aria2 后端填 Aria2 所在机器上的路径。模板不要写 <code>.mp4</code>，保存时自动补扩展名。</p>
      <div class="row" style="align-items:flex-end">
        <label style="flex:1">下载根目录
          <input type="text" id="set-downloadPath" placeholder="下载路径根目录" style="width:100%">
        </label>
        <button class="ghost" id="browsePathBtn" type="button" title="读取本地选择目录" aria-label="读取本地选择目录">${icon("folder-open")}</button>
      </div>
      <div class="row mt">
        <label style="flex:1">文件名模板
          <input type="text" id="set-fileNameTemplate" placeholder="Iwara_-_{TITLE}_[{ID}]_[{QUALITY}]" style="width:100%">
        </label>
      </div>
      <p class="hint" style="margin-top:8px">必须含 <code>{ID}</code>：封面 <code>&lt;id&gt;.jpg</code>、json、视频文件都靠这个 id 对上。其它变量：<code>{TITLE}</code> 标题　<code>{ALIAS}</code> 作者显示名　<code>{AUTHOR}</code> 作者用户名　<code>{QUALITY}</code> 清晰度　<code>{UPLOADTIME}</code> 上传时间　<code>{NOWTIME}</code> 下载时间</p>
        <p class="hint">模板里的 <code>/</code> 是目录分隔：写 <code>{AUTHOR}/Iwara_-_{TITLE}_[{ID}]</code> 即按作者分目录；不写 <code>/</code> 则直接存下载根目录。</p>
      <div class="row mt">
        <button class="primary" id="savePathBtn" type="button">${icon("save")} 保存路径与命名</button>
        <span class="status" id="pathStatus"></span>
      </div>
      <h3 style="margin:14px 0 8px;font-size:14px;color:var(--primary)">${icon("pencil")} 按模板重命名文件</h3>
      <p class="hint" style="margin:4px 0 8px">只认 json/index 里的 id。预览后点确认执行（无弹窗）。目标已存在会失败，可对那一条点「强制执行」覆盖重复。</p>
      <div class="row">
        <button id="renamePreviewBtn" type="button">预览重命名计划</button>
        <button id="renameGoBtn" type="button">确认执行</button>
        <span class="status" id="renameStatus"></span>
      </div>
      <div id="renamePlan"></div>
    </div>
`;
