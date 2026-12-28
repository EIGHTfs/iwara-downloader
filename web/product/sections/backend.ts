// iwara 设置分区「backend」：HTML 模板（由 manifest 声明、内核注入 #panel-settings）。
import { icon } from "../../shared/src/icons.ts";
export const html = `
<div class="card">
      <h2>下载后端</h2>
      <div class="row">
        <label>后端
          <select id="set-downloadBackend">
            <option value="direct">直连（Node 下载，断点续传）</option>
            <option value="aria2">Aria2（JSON-RPC 推送）</option>
          </select>
        </label>
        <label>并发数 <input type="number" id="set-concurrency" min="1" max="32" style="width:70px"></label>
      </div>
      <div class="row mt">
        <label class="toggle-button"><input type="checkbox" id="set-dlVideo" checked>视频</label>
        <label class="toggle-button"><input type="checkbox" id="set-dlJson" checked>json（自己生成的索引）</label>
      </div>
      <p class="hint">下载内容只在设置里改；进度页不再改并发。</p>
      <div class="row mt">
        <label style="flex:1">Aria2 RPC <span class="badge" id="aria2SameBadge" style="display:none"></span>
          <input type="text" id="set-aria2Path" placeholder="RPC 地址" style="width:100%">
        </label>
      </div>
      <div class="row mt">
        <label style="flex:1">Aria2 Token
          <input type="password" id="set-aria2Token" placeholder="已保存则留空不改" style="width:100%">
        </label>
      </div>
      <div class="row mt">
        <label style="flex:1">Cloudflare 边缘 IP（直连 api.iwara.tv 目标）
          <input type="text" id="set-iwaraCfgIp" placeholder="104.26.12.12" style="width:100%">
        </label>
      </div>
      <div class="row mt">
        <label style="flex:1">Aria2 DNS（解析 *.iwara.tv；留空 = 不传）
          <input type="text" id="set-aria2Dns" placeholder="192.168.1.1" style="width:100%">
        </label>
      </div>
      <div class="row mt">
        <button class="primary" id="saveBackendBtn" type="button">${icon("save")} 保存下载后端</button>
        <span class="status" id="backendStatus"></span>
      </div>
    </div>
`;
