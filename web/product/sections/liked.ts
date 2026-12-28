// iwara 设置分区「liked」：HTML 模板（由 manifest 声明、内核注入 #panel-settings）。
import { icon } from "../../shared/src/icons.ts";
export const html = `
<div class="card">
      <h2>点赞 / 关注</h2>
      <p class="hint">需已登录 Iwara。下载时自动点赞/关注失败不会中断下载。搜索标注依赖接口返回的 liked 字段。</p>
      <div class="row">
        <label class="toggle-button"><input type="checkbox" id="set-showLikedInSearch">搜索列表标注已点赞</label>
      </div>
      <div class="row mt">
        <label class="toggle-button"><input type="checkbox" id="set-autoLike">下载视频时自动点赞</label>
      </div>
      <div class="row mt">
        <label class="toggle-button"><input type="checkbox" id="set-autoFollow">下载视频时自动关注作者</label>
      </div>
      <div class="row mt">
        <button class="primary" id="saveLikedBtn" type="button">${icon("save")} 保存点赞/关注设置</button>
        <span class="status" id="likedStatus"></span>
      </div>
    </div>
`;
