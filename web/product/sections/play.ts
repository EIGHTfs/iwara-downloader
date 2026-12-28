// iwara 设置分区「play」：HTML 模板（由 manifest 声明、内核注入 #panel-settings）。
import { icon } from "../../shared/src/icons.ts";
export const html = `
<div class="card">
      <h2>播放</h2>
      <div class="row">
        <label class="toggle-button"><input type="checkbox" id="set-playPublic" checked>视频播放公开（选中 = 免登录播放，不选 = 需服务端登录）</label>
      </div>
      <div class="row mt">
        <button class="primary" id="savePlayBtn" type="button">${icon("save")} 保存播放设置</button>
        <span class="status" id="playStatus"></span>
      </div>
    </div>
`;
