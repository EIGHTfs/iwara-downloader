# iwara-downloader API 契约（自动生成，勿手改）

> 本文件由 `node scripts/gen-api-doc.mjs --out docs/API字段表.md` 从 `shared/api-contract.json` 生成；改字段请改契约并重新生成，不要在这里手改。
> 契约 formatVersion：1 ｜ 端点数：57

## 端点总览

| 端点 | 鉴权 | 状态码 | 说明（首句） |
|---|---|---|---|
| `POST /api/login` | public（无需登录） | 200 / 401 | 登录 |
| `POST /api/logout` | public（无需登录） | 200 | 登出：按当前请求的会话 token 销毁会话，并调用框架 clearSessionCookie 清 cookie（含 SameSite=Lax） |
| `GET /api/status` | public（无需登录） | 200 | 运行状态/登录态探测 |
| `GET /api/video-state` | public（无需登录） | 200 / 400 | 播放页「收藏/关注」按钮初始状态（公开，内部用 iwaraApi 调官方详情，再与本地 like_state 合并；官方列表 liked/following 恒 false、详情才真实） |
| `GET /api/index-sidecar` | public（无需登录） | 200 / 404 | 公开取某视频的 sidecar JSON 字节（供同机 aria2 / 播放侧直接拉，不走登录；靠 id + HMAC 短链 key 校验） |
| `GET /api/index` | public（无需登录） | 200 | 公开本地播放目录：videoIndex |
| `GET /api/thumb` | public（无需登录） | 200 / 404 | 封面图：只读本地 thumbs/<id> |
| `GET /api/thumbnail-sprite` | public（无需登录） | 200 / 404 | 进度条预览雪碧图（只读本地 thumbs/<id>-thumb |
| `GET /api/thumbnail-vtt` | public（无需登录） | 200 / 404 | 进度条预览 VTT（只读本地 thumbs/<id>-thumb |
| `GET /api/play-info` | public（无需登录） | 200 / 400 / 401 / 404 | 播放页信息（路由公开注册，但 **playPublic=false 且已设密码时 handler 内要求已登录**，否则 401） |
| `GET /api/play` | public（无需登录） | 200 / 206 / 400 / 401 / 404 | 本地视频流（GET/HEAD；Range 请求可得 206） |
| `GET /avatar/:uuid/:uuid.jpg` | public（无需登录） | 200 / 404 | 项目根 avatar 目录头像（公开，路由注册为**正则 `^\/avatar\/`**，契约路径用 :uuid 模板代表；GET/HEAD） |
| `POST /api/change-password` | login（需会话 Cookie） | 200 / 400 / 403 | 设置/修改访问密码（长度 <4 → 400） |
| `POST /api/token` | login（需会话 Cookie） | 200 / 400 | 单独保存 iwaraToken（refresh_token，配合油猴凭证获取器推送；与 Cookie 同样用于登录） |
| `GET /api/aria2-device` | login（需会话 Cookie） | 200 | 检测 aria2 路径与本服务是否同设备（判断 aria2 能否直接看到下载文件） |
| `GET /api/settings` | login（需会话 Cookie） | 200 | 读取脱敏站点配置：按键名（githubtoken/token/accesstoken/secret/password/passwordhash/passwordsalt/credential(s)/privatekey/apikey）**递归剥离**凭据类字段（含嵌套对象里的，如 autoUpdate |
| `POST /api/settings` | login（需会话 Cookie） | 200 / 400 | 保存站点设置（字段白名单，未出现字段不动） |
| `GET /api/account-check` | login（需会话 Cookie） | 200 | 账号/凭据检测：始终返回 cred 元数据 |
| `GET /api/cred` | login（需会话 Cookie） | 200 | **明文**回传 iwaraCookie、iwaraToken、iwaraAccessToken（供油猴「注入登录态到浏览器」；仅登录会话 + 局域网场景调用，网页前端不调用） |
| `GET /api/following` | login（需会话 Cookie） | 200 | 我的关注列表 |
| `GET /api/videos` | login（需会话 Cookie） | 200 | 按条件列视频（sort/page/limit/user/search/rating/type/subscribed，参数原样交给 iwaraApi |
| `GET /api/video-info` | login（需会话 Cookie） | 200 / 400 | 解析单个视频（直链/文件名预览） |
| `GET /api/liked-state` | login（需会话 Cookie） | 200 | 本地已赞视频 id 与已关注作者列表（官方列表接口 liked/following 恒 false，页面 badge 与搜索合并以此为真相源） |
| `POST /api/like` | login（需会话 Cookie） | 200 / 400 | 点赞视频（幂等：已赞/409 视为成功） |
| `DELETE /api/like` | login（需会话 Cookie） | 200 / 400 | 取消点赞（备用；前端暂无入口） |
| `POST /api/follow` | login（需会话 Cookie） | 200 / 400 | 关注作者（幂等） |
| `DELETE /api/follow` | login（需会话 Cookie） | 200 / 400 | 取消关注 |
| `POST /api/search` | login（需会话 Cookie） | 200 / 400 | 按时间范围启动后台搜索任务（POST /videos?sort=date 翻页 + createdAt 过滤 + rating 过滤；每页间隔限速；MAX 80 页 / 2000 条） |
| `GET /api/search-status` | login（需会话 Cookie） | 200 | 当前搜索任务（内存态，结果按本地 like_state 合并 liked/following）；没有任务（未启动/已 clear）→ task:null |
| `POST /api/search/stop` | login（需会话 Cookie） | 200 | 停止正在跑的搜索任务：置 done、保留已找到结果并写回 search_task/search_cache；无任务/已结束也返回 {ok:true}（幂等） |
| `GET /api/search/cache` | login（需会话 Cookie） | 200 | 读 json/search_cache |
| `POST /api/search/clear` | login（需会话 Cookie） | 200 | 删除 search_cache |
| `POST /api/search/import` | login（需会话 Cookie） | 200 / 400 | 导入搜索记录（支持 JSON/JSONL 文本、JSON 数组、{results/records:[…]}） |
| `POST /api/search/save` | login（需会话 Cookie） | 200 | 把当前搜索结果列表规范化后覆盖写入 search_cache |
| `GET /api/search/export` | login（需会话 Cookie） | 200 | 导出搜索缓存为 JSONL 附件：首行 meta {_:"meta",schema:2,kind:"search-records",可选 startDate/endDate/contentFilter/queryTime/count/updatedAt}，每行一条 NormalizedVideo 记录；缓存形状未知时整份放进一行绝不丢数据 |
| `GET /api/data/export` | login（需会话 Cookie） | 200 / 500 | 导出用户数据为 zip（fflate 纯 JS 回退或 zip 二进制；清单 userdata-manifest |
| `POST /api/data/import` | login（需会话 Cookie） | 200 / 400 | 导入用户数据备份：body |
| `GET /api/index/export` | login（需会话 Cookie） | 200 | 导出本地视频索引总表为 JSONL（与磁盘 json/index/iwara-index |
| `POST /api/index/import` | login（需会话 Cookie） | 200 / 400 | 导入索引（接受导出的 JSONL 文本、{json}、旧 {videos/items/dump}、数组等），合并进总表并写 sidecar |
| `POST /api/index/scan` | login（需会话 Cookie） | 200 / 400 | 扫描下载目录里的 JSON/sidecar，合并进总表并写回（不读视频本体） |
| `GET /api/browse` | login（需会话 Cookie） | 200 / 400 / 403 | 本机目录浏览（设置页选下载路径）：只列子目录（过滤系统残留目录名 isSystemJunkName），按名排序 |
| `GET /api/task` | login（需会话 Cookie） | 200 | 读取下载任务（**整份 task，含 items 与 totalSpeed**，不是只回摘要）；初始 idle 任务也返回 |
| `POST /api/download` | login（需会话 Cookie） | 200 / 400 | 提交下载项：items 可为字符串（iwara 视频链接或纯 id）或对象 {url/id,title,author,file,size,thumbnail…}；解析 id 规则见 parseDownloadItems（链接匹配 /video\|v/<id> 或去域名尾部；id 只允许 [\w-]） |
| `POST /api/receive` | login（需会话 Cookie） | 200 / 400 | 油猴脚本专用接收口：与 /api/download 同一套解析与启动逻辑，额外接受 {url} / {urls:[…]} / {text:每行一条} 并统一成 items；响应多一个 received=有效项数 |
| `POST /api/task/pause` | login（需会话 Cookie） | 200 | 暂停任务（可带 id 只暂停单项；这里主要契约是不带 id）：置 status=paused、abort 在途直连并 await aria2 |
| `POST /api/task/resume` | login（需会话 Cookie） | 200 | 继续任务（可带 id 只继续单项）：仅当 status=paused 或有暂停项时置 running 并启动下载循环；否则不改状态直接返回当前 status（仍 {ok:true,status}） |
| `POST /api/task/stop` | login（需会话 Cookie） | 200 | 终止任务（可带 id 只终止单项）：abort 直连请求、aria2 |
| `POST /api/task/retry` | login（需会话 Cookie） | 200 | 重试失败项（id 来自 body |
| `POST /api/task/remove-completed` | login（需会话 Cookie） | 200 | 从任务列表移除 done/skipped/submitted 项（不删磁盘文件/索引），返回 {ok:true,removed,remaining} |
| `POST /api/task/clear-failed` | login（需会话 Cookie） | 200 | 从任务列表移除 failed/error 项（不删磁盘文件），返回 {ok:true,removed,remaining} |
| `POST /api/task/remove-item` | login（需会话 Cookie） | 200 / 400 | 按 id 从任务列表移除单项（不删磁盘文件），返回 {ok:true,removed,remaining}；id 来自 body |
| `POST /api/rename-files` | login（需会话 Cookie） | 200 | 按当前 fileNameTemplate 批量重命名已下载视频（id 只认 json/index 总表，不猜文件名方括号；目标已存在默认跳过不覆盖，forceFrom 可强制覆盖单条） |
| `GET /api/auto-update/status` | login（需会话 Cookie） | 200 | 自动更新配置（脱敏：githubToken 被剥离，只回 hasGithubToken）与运行状态 |
| `POST /api/auto-update/config` | login（需会话 Cookie） | 200 | 写独立自动更新配置并重启监控（stop→start） |
| `POST /api/auto-update/check` | login（需会话 Cookie） | 200 / 400 | 手动触发一次 GitHub 检查（**仅 enabled=true 且 mode=github** 否则 400） |
| `POST /api/auto-update/apply` | login（需会话 Cookie） | 200 / 400 | 应用已检测到的新版本（仅 enabled 且 mode=github 且 lastCheck |
| `POST /api/auto-update/restart` | login（需会话 Cookie） | 200 | 手动计划重启（2 秒后，不依赖文件变更检测） |

## POST /api/login

- 鉴权：`public`（public（无需登录））
- 说明：登录。未设密码直接放行（noPassword:true 仍签发 session）；已设密码校验 scrypt 哈希，错误 401。**响应体除 Set-Cookie 外同时回传 token 与 cookieName**（HttpOnly 的会话 Cookie 油猴/脚本读不到，供手动拼 Cookie 头）；remember=true 用 sessionRememberHours（默认 720h），否则 sessionHours（默认 72h）。cookieName 由 app.js auth.init 设为 iwara_session。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `password` | string | 否 | 访问密码（未设密码忽略） |
| `remember` | boolean | 否 | 记住此设备 |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `noPassword` | boolean | 否 | 仅未设密码分支出现 true |
| `token` | string | 是 | 会话 token（同值写入 Set-Cookie） |
| `cookieName` | string | 是 | 会话 cookie 名（iwara_session） |
| `message` | string | 否 | 仅 noPassword 分支的提示文案 |

#### 401

- 类型：`object`
- 说明：密码错误

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## POST /api/logout

- 鉴权：`public`（public（无需登录））
- 说明：登出：按当前请求的会话 token 销毁会话，并调用框架 clearSessionCookie 清 cookie（含 SameSite=Lax）。无有效会话也返回 ok:true。

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |

---

## GET /api/status

- 鉴权：`public`（public（无需登录））
- 说明：运行状态/登录态探测。路由按 `*` 注册（任意 HTTP method 均可，此处以 GET 为契约代表）。**authed 才是当前是否已登录**；needsAuth 只是已设密码（把 needsAuth 当登录态会在设密码后恒判未登录）。port 取本次请求 socket.localPort，而不是配置里的默认端口；version 读 package.json。

**响应**

#### 200

- 类型：`object`
- 结构：→ `StatusResponse`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `needsSetup` | boolean | 是 | 尚未设密码 |
| `needsAuth` | boolean | 是 | **只=已设密码**，不是当前已登录 |
| `authed` | boolean | 是 | 当前请求的会话是否有效（按 Authorization/Cookie 会话 token 判定） |
| `port` | number | 是 | 本次请求 socket.localPort（不是配置旧值） |
| `uptimeSec` | number | 是 | 进程启动至今秒数 |
| `version` | string | 是 | package.json version（读不到为空串） |

---

## GET /api/video-state

- 鉴权：`public`（public（无需登录））
- 说明：播放页「收藏/关注」按钮初始状态（公开，内部用 iwaraApi 调官方详情，再与本地 like_state 合并；官方列表 liked/following 恒 false、详情才真实）。缺 id → 400；查不到视频 → 200 ok:false；**联网失败不回 5xx**：200 ok:true + online:false + 本地兜底 liked/following + 原 error 文本。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 视频 id（必填） |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 | true 正常/兜底；false 视频不存在 |
| `error` | string | 否 | 失败原因/兜底时的上游错误 |
| `id` | string | 否 |  |
| `liked` | boolean | 否 |  |
| `following` | boolean | 否 |  |
| `authorId` | string | 否 |  |
| `author` | string | 否 |  |
| `username` | string | 否 |  |
| `title` | string | 否 |  |
| `online` | boolean | 否 | false=官方接口不可用，值来自本地兜底 |

#### 400

- 类型：`object`
- 说明：缺视频 id

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## GET /api/index-sidecar

- 鉴权：`public`（public（无需登录））
- 说明：公开取某视频的 sidecar JSON 字节（供同机 aria2 / 播放侧直接拉，不走登录；靠 id + HMAC 短链 key 校验）。key=HMAC-SHA256(secret=passwordSalt\|\|aria2Token\|\|"iwara-index", id) 前 16 位 hex；**key 不符或文件不存在都 404**（json error）。成功返回 JSON 原文并带 inline Content-Disposition。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 视频 id |
| `k` | string | 是 | sidecarKey(id) 的 16 位 hex |

**响应**

#### 200

- 类型：`binary`
- Content-Type：`application/json; charset=utf-8`
- 说明：sidecar JSON 原文：{ [id]: IndexEntry }

#### 404

- 类型：`object`
- 说明：key 不符/无 sidecar（not found）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## GET /api/index

- 鉴权：`public`（public（无需登录））
- 说明：公开本地播放目录：videoIndex.listCatalog(downloadPath) 的结果（只列下载目录里 JSON 有记录**且本机存在视频文件**的项；没视频的跳过）。失败/无下载目录时 catalog 为 {count:0,videos:{}}。响应还会顺带把缺封面的项入队后台补封面（side effect，不阻塞响应）。

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `count` | number | 是 | 视频数 |
| `videos` | object<string, → CatalogEntry> | 是 | 键=视频 id → CatalogEntry（含 rel 目录） |

---

## GET /api/thumb

- 鉴权：`public`（public（无需登录））
- 说明：封面图：只读本地 thumbs/<id>.jpg。缺图不返回 JSON——**404 空 body 且 Content-Type=image/jpeg**（<img> 收到 application/json 会 onerror 把图藏掉）；缺图时会入队官方补图。路由按 GET/HEAD 注册（契约代表 GET）；HEAD 命中 ETag 可 304、无 body。GET 恒带 JPEG body（不 304）。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 否 | 视频 id |
| `file` | string | 否 | 上游 fileId（缺 id 索引时补图用） |
| `n` | string | 否 | 缩略图序号（默认 0） |

**响应**

#### 200

- 类型：`binary`
- Content-Type：`image/jpeg`
- 说明：JPEG 字节；带 Content-Length/Cache-Control/ETag/Last-Modified

#### 404

- 类型：`binary`
- Content-Type：`image/jpeg`
- 说明：空 body（Content-Length:0），故意不是 JSON

---

## GET /api/thumbnail-sprite

- 鉴权：`public`（public（无需登录））
- 说明：进度条预览雪碧图（只读本地 thumbs/<id>-thumb.jpg；需同时存在 .vtt 才算生成完成）。路由 GET/HEAD；缺图 404 空 body + image/jpeg。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 否 | 视频 id |

**响应**

#### 200

- 类型：`binary`
- Content-Type：`image/jpeg`
- 说明：雪碧图 JPEG 字节

#### 404

- 类型：`binary`
- Content-Type：`image/jpeg`
- 说明：空 body

---

## GET /api/thumbnail-vtt

- 鉴权：`public`（public（无需登录））
- 说明：进度条预览 VTT（只读本地 thumbs/<id>-thumb.vtt）。路由 GET/HEAD；缺图 404 空 body + text/vtt。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 否 | 视频 id |

**响应**

#### 200

- 类型：`binary`
- Content-Type：`text/vtt; charset=utf-8`
- 说明：WEBVTT 文本字节

#### 404

- 类型：`binary`
- Content-Type：`text/vtt`
- 说明：空 body

---

## GET /api/play-info

- 鉴权：`public`（public（无需登录））
- 说明：播放页信息（路由公开注册，但 **playPublic=false 且已设密码时 handler 内要求已登录**，否则 401）。floating 语义：只知道索引但本机无文件的目录可能仍 200（hasFile:false）；partial=true 表示 .part 或 size<expected 还在增长；thumbVtt 仅当 file 存在、非 partial 且 duration>0 时出现，并在后台生成雪碧图；头像只读项目根 avatar/<uuid>/<uuid>.jpg 的相对路径。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 视频 id（必填） |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `id` | string | 是 |  |
| `hasFile` | boolean | 是 | 本地存在且非空视频文件 |
| `partial` | boolean | 是 | 未下载完/正在增长 |
| `thumbVtt` | string | 是 | 雪碧图 VTT URL（无则空串） |
| `name` | string | 是 | 作者显示名 |
| `username` | string | 是 | 作者 username |
| `avatar` | string | 是 | 头像相对路径（无则空串） |
| `title` | string | 是 |  |
| `fileId` | string | 是 |  |
| `duration` | number | 是 |  |
| `tags` | array<→ TagItem> | 是 |  |
| `createdAt` | string | 是 |  |
| `size` | number | 是 | 本地文件字节（无 0） |
| `expected` | number | 是 | 预计总字节（hint.total 或 size） |
| `ext` | string | 是 | 扩展名小写（含点，无则空串） |

#### 400

- 类型：`object`
- 说明：缺 id

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

#### 401

- 类型：`object`
- 说明：未登录但 playPublic=false 且已设密码

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

#### 404

- 类型：`object`
- 说明：下载目录里没有这个视频

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## GET /api/play

- 鉴权：`public`（public（无需登录））
- 说明：本地视频流（GET/HEAD；Range 请求可得 206）。路由公开注册，条件同 play-info（playPublic=false 且已设密码时需登录 401）。文件不存在 404 JSON；返回带 Accept-Ranges/Content-Range/X-Playback-Partial 等头的原始视频流（200/206，Content-Type 按扩展名，常见 video/mp4）。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 视频 id（必填） |

**响应**

#### 200

- 类型：`binary`
- Content-Type：`video/*`
- 说明：完整视频流字节

#### 206

- 类型：`binary`
- Content-Type：`video/*`
- 说明：Range 部分内容

#### 400

- 类型：`object`
- 说明：缺 id

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

#### 401

- 类型：`object`
- 说明：未登录但 playPublic=false 且已设密码

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

#### 404

- 类型：`object`
- 说明：本机下载目录没有这个视频文件

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## GET /avatar/:uuid/:uuid.jpg

- 鉴权：`public`（public（无需登录））
- 说明：项目根 avatar 目录头像（公开，路由注册为**正则 `^\/avatar\/`**，契约路径用 :uuid 模板代表；GET/HEAD）。仅认 `/avatar/<uuid>/<uuid>.jpg`（同一 uuid、36 位 uuid 形态，大小写不敏感）；**形态不合法 → 404 JSON {ok:false,error}；形态合法但文件不存在 → 404 纯文本 "Not Found"**（两种 404 body 不同，契约 404 按 text 只校验状态码/不解析 body）。存在 → 200 image/jpeg 字节，HEAD 只发头。

**响应**

#### 200

- 类型：`binary`
- Content-Type：`image/jpeg`
- 说明：头像 JPEG 字节

#### 404

- 类型：`text`
- 说明：两种 404：形态不合法 JSON {ok:false,error}；文件缺失纯文本 Not Found（content-type 可能无）

---

## POST /api/change-password

- 鉴权：`login`（login（需会话 Cookie））
- 说明：设置/修改访问密码（长度 <4 → 400）。**已设密码时改密必须带正确 oldPassword，否则 403**；首次设置无需旧密码。只写 passwordHash/passwordSalt，不吊销现有会话。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `password` | string | 是 | 新密码（至少 4 位） |
| `oldPassword` | string | 否 | 旧密码：已设密码时必填 |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |

#### 400

- 类型：`object`
- 说明：密码至少 4 位

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

#### 403

- 类型：`object`
- 说明：旧密码错误

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## POST /api/token

- 鉴权：`login`（login（需会话 Cookie））
- 说明：单独保存 iwaraToken（refresh_token，配合油猴凭证获取器推送；与 Cookie 同样用于登录）。body.iwaraToken 缺省（undefined）→ 400；空串是合法值（会清空）。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `iwaraToken` | string | 是 | refresh_token 字符串 |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |

#### 400

- 类型：`object`
- 说明：缺 iwaraToken

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## GET /api/aria2-device

- 鉴权：`login`（login（需会话 Cookie））
- 说明：检测 aria2 路径与本服务是否同设备（判断 aria2 能否直接看到下载文件）。query.path 优先于配置 aria2Path；响应 path 是实际检测用的路径（空串则空）。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `path` | string | 否 | 临时检测路径（设置页未保存时传输入框值） |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `same` | boolean | 是 | 是否同设备 |
| `path` | string | 是 | 实际检测路径 |

---

## GET /api/settings

- 鉴权：`login`（login（需会话 Cookie））
- 说明：读取脱敏站点配置：按键名（githubtoken/token/accesstoken/secret/password/passwordhash/passwordsalt/credential(s)/privatekey/apikey）**递归剥离**凭据类字段（含嵌套对象里的，如 autoUpdate.githubToken）；另外剔除 4 类明文凭据（改给 hasCookie/hasToken/hasAria2Token）与 autoUpdate 块（其对外视图走 /api/auto-update/status，只回 hasGithubToken）。settings 形态见 PublicSettings。

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `settings` | → PublicSettings | 是 |  |

---

## POST /api/settings

- 鉴权：`login`（login（需会话 Cookie））
- 说明：保存站点设置（字段白名单，未出现字段不动）。隐藏语义：① **iwaraCookie 支持整段组合文本**（多行 Cookie=…/Token=…/AccessToken=…），解析后分别写 iwaraCookie/iwaraToken/iwaraAccessToken；② Cookie/Token/AccessToken/aria2Token 提交空串或纯空白时**跳过不覆盖**（防止误清）；③ fileNameTemplate 必须含 {ID} 否则 400；读取时还会拒绝绝对路径/.. 并回落默认模板；④ downloadToggles 归一为 {video,json}；⑤ 布尔项接受 true/"true"/1/"1"；⑥ 提交了新凭据会 setTimeout 1.5s 后后台 checkLogin→全量回填收藏/关注（不阻塞响应）；⑦ 改 downloadPath 会 warmupAll 封面缓存。parsedFromText 表示本次 iwaraCookie 是否为组合文本解析成功。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `iwaraCookie` | string | 否 | 完整 Cookie 或 多行组合文本 Cookie=…/Token=…/AccessToken=…（空串跳过） |
| `iwaraToken` | string | 否 | refresh_token（空串跳过） |
| `iwaraAccessToken` | string | 否 | access_token（空串跳过） |
| `iwaraUA` | string | 否 | 自定义 User-Agent |
| `downloadBackend` | string | 否 | direct \| aria2 |
| `concurrency` | number | 否 |  |
| `aria2Path` | string | 否 |  |
| `aria2Token` | string | 否 | aria2 RPC token（空串跳过） |
| `downloadPath` | string | 否 |  |
| `fileNameTemplate` | string | 否 | 文件名模板（必须含 {ID}） |
| `showLikedInSearch` | boolean\|string\|number | 否 | 布尔开关（接受 true/"true"/1/"1"） |
| `autoLike` | boolean\|string\|number | 否 | 布尔开关 |
| `autoFollow` | boolean\|string\|number | 否 | 布尔开关 |
| `sessionHours` | number | 否 |  |
| `port` | number | 否 |  |
| `checkDownloadLink` | boolean\|string\|number | 否 | 布尔开关 |
| `iwaraCfgIp` | string | 否 |  |
| `aria2Dns` | string | 否 |  |
| `downloadToggles` | object（开放） | 否 | {video,json} 开关，非 false 归一 true |
| `playPublic` | boolean\|string\|number | 否 | 布尔开关 |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `settings` | → PublicSettings | 是 |  |
| `parsedFromText` | boolean | 是 | iwaraCookie 提交的组合文本是否解析成功 |

#### 400

- 类型：`object`
- 说明：fileNameTemplate 不含 {ID}（其他白名单字段不校验错误）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## GET /api/account-check

- 鉴权：`login`（login（需会话 Cookie））
- 说明：账号/凭据检测：始终返回 cred 元数据。**未配置 Cookie 且未配置 Token 时不联网**，返回 cookieSet:false,checked:false,message；否则调用 checkLogin 并把结果（含 expiry 元数据）合并进响应。checkLogin 失败也 200（ok:false/loggedIn:false+error）；HTTP 4xx 仅来自路由鉴权门（contract auth）。

**响应**

#### 200

- 类型：`object`
- 说明：未配置分支只有 ok/cookieSet/checked/message/cred；已配置分支再合并 checkLogin 的 loggedIn/error/…/expiry 字段。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 |  |
| `cookieSet` | boolean | 是 | 是否配置了 Cookie 或 Token |
| `checked` | boolean | 是 | 是否真的调用过 checkLogin |
| `message` | string | 否 | 未配置时的提示 |
| `cred` | → CredInfo | 是 |  |
| `loggedIn` | boolean | 否 |  |
| `error` | string | 否 |  |
| `cfChallenge` | boolean | 否 |  |
| `user` | string | 否 |  |
| `userId` | string | 否 |  |
| `username` | string | 否 |  |
| `expiresAt` | number | 否 |  |
| `remainingMs` | number | 否 |  |
| `remainingDays` | number? | 否 |  |
| `warnLevel` | string | 否 |  |
| `warnDays` | number | 否 |  |

---

## GET /api/cred

- 鉴权：`login`（login（需会话 Cookie））
- 说明：**明文**回传 iwaraCookie、iwaraToken、iwaraAccessToken（供油猴「注入登录态到浏览器」；仅登录会话 + 局域网场景调用，网页前端不调用）。

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `cookie` | string | 是 | Cookie 原文 |
| `token` | string | 是 | refresh_token 原文 |
| `accessToken` | string | 是 | access_token 原文 |

---

## GET /api/following

- 鉴权：`login`（login（需会话 Cookie））
- 说明：我的关注列表。默认分页（page/limit，limit 1..50 缺省 50，page 缺省 0）；all=1 走增量全量同步（refresh=1 强制重拉）。**上游异常时仍是 HTTP 200 + ok:false+error**（路由 catch 不改状态码）；成功字段见 FollowingResponse。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `all` | string | 否 | 1=走全量/增量同步 listFollowing |
| `refresh` | string | 否 | 1=强制刷新缓存（仅 all=1 用） |
| `page` | string | 否 | 页码（默认 0） |
| `limit` | string | 否 | 每页条数 1..50（默认 50） |

**响应**

#### 200

- 类型：`object`
- 结构：→ `FollowingResponse`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 | 成功 true / 失败 false |
| `error` | string | 否 | 失败原因（ok:false 时） |
| `count` | number | 否 | 关注总数 |
| `me` | → FollowMe | 否 |  |
| `following` | array<→ FollowUser> | 否 |  |
| `page` | number | 否 | 仅分页接口：当前页（0 起） |
| `limit` | number | 否 | 仅分页接口：每页条数（1..50） |
| `synced` | string | 否 | 仅 all=1 增量同步：full/incr/incr-backfill/backfill/no-overlap 等 |
| `added` | number | 否 | 仅 all=1：本次新增数 |
| `fetchedPages` | number | 否 | 仅 all=1：本次翻页次数 |

---

## GET /api/videos

- 鉴权：`login`（login（需会话 Cookie））
- 说明：按条件列视频（sort/page/limit/user/search/rating/type/subscribed，参数原样交给 iwaraApi.listVideos）。**results 是上游原始 Video 数组**（字段随上游，常含 id,title,user,file,thumbnail,createdAt,rating,liked,numLikes,tags,isNsfw…；这里对 data.results 不做 normalize——`liked/following` 官方恒 false 的坑靠本地合并只发生在搜索缓存/播放状态）。上游失败仍是 200 ok:false+error+hint（CF_CHALLENGE 时 hint 给出更新 cf_clearance 提示）。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `sort` | string | 否 | 默认 date |
| `page` | string | 否 | 默认 0 |
| `limit` | string | 否 | 默认 20 |
| `user` | string | 否 |  |
| `search` | string | 否 |  |
| `rating` | string | 否 | 默认 all |
| `type` | string | 否 | 默认 videos |
| `subscribed` | string | 否 | 1=只看已订阅 |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 |  |
| `error` | string | 否 |  |
| `hint` | string | 否 |  |
| `count` | number | 否 |  |
| `page` | number | 否 |  |
| `limit` | number | 否 |  |
| `results` | array<object（开放）> | 否 |  |

---

## GET /api/video-info

- 鉴权：`login`（login（需会话 Cookie））
- 说明：解析单个视频（直链/文件名预览）。缺 id 400。成功响应为 `{ok:true, ...info}`：**type=full 时带 downloadUrl/quality/file/raw 等；type=external 时带 embedUrl 且无 downloadUrl/quality**；info.raw 是上游原始对象。上游失败仍 200 ok:false+error+hint（CF_CHALLENGE 时 hint）。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 视频 id（必填） |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 |  |
| `error` | string | 否 |  |
| `hint` | string | 否 |  |
| `type` | string | 否 | full \| external |
| `id` | string | 否 |  |
| `title` | string | 否 |  |
| `author` | string | 否 |  |
| `alias` | string | 否 |  |
| `authorId` | string | 否 |  |
| `uploadTime` | number | 否 |  |
| `description` | string | 否 |  |
| `private` | boolean | 否 |  |
| `unlisted` | boolean | 否 |  |
| `thumbnail` | string\|number\|object? | 否 |  |
| `file` | → MediaFile | 否 |  |
| `quality` | string | 否 |  |
| `liked` | boolean | 否 |  |
| `following` | boolean | 否 |  |
| `downloadUrl` | string | 否 |  |
| `embedUrl` | string | 否 |  |
| `raw` | object（开放） | 否 | 上游原始视频对象（原样透传） |

#### 400

- 类型：`object`
- 说明：缺 id

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## GET /api/liked-state

- 鉴权：`login`（login（需会话 Cookie））
- 说明：本地已赞视频 id 与已关注作者列表（官方列表接口 liked/following 恒 false，页面 badge 与搜索合并以此为真相源）。mtime 是 liked_state.json 的 mtimeMs（无文件 0）。

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `liked` | array<string> | 是 |  |
| `followed` | array<→ FollowedUser> | 是 |  |
| `mtime` | number | 是 | 状态文件 mtimeMs（无 0） |

---

## POST /api/like

- 鉴权：`login`（login（需会话 Cookie））
- 说明：点赞视频（幂等：已赞/409 视为成功）。缺 id → 400；成功写本地 like_state 并返回 id；**上游失败仍是 200 ok:false+error**（路由 catch 不改为 5xx）。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 视频 id（必填） |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 |  |
| `error` | string | 否 |  |
| `id` | string | 否 | 视频 id |

#### 400

- 类型：`object`
- 说明：缺视频 id

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## DELETE /api/like

- 鉴权：`login`（login（需会话 Cookie））
- 说明：取消点赞（备用；前端暂无入口）。query.id 必填（400）；成功后同时删本地 like_state；上游失败仍 200 ok:false+error。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 视频 id（必填） |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 |  |
| `error` | string | 否 |  |
| `id` | string | 否 |  |

#### 400

- 类型：`object`
- 说明：缺视频 id

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## POST /api/follow

- 鉴权：`login`（login（需会话 Cookie））
- 说明：关注作者（幂等）。缺 userId → 400；成功写本地 followed（带 username）并返回 userId；上游失败仍 200 ok:false+error。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `userId` | string | 是 | 作者 id（必填） |
| `username` | string | 否 | 作者 username（本地展示用，可空） |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 |  |
| `error` | string | 否 |  |
| `userId` | string | 否 |  |

#### 400

- 类型：`object`
- 说明：缺 userId

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## DELETE /api/follow

- 鉴权：`login`（login（需会话 Cookie））
- 说明：取消关注。缺 userId → 400；成功 → 200 {ok:true,userId}；上游失败 → 200 {ok:false,error}。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `userId` | string | 是 | 作者 id（必填） |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 |  |
| `error` | string | 否 |  |
| `userId` | string | 否 | 成功时回传 |

#### 400

- 类型：`object`
- 说明：缺 userId

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## POST /api/search

- 鉴权：`login`（login（需会话 Cookie））
- 说明：按时间范围启动后台搜索任务（POST /videos?sort=date 翻页 + createdAt 过滤 + rating 过滤；每页间隔限速；MAX 80 页 / 2000 条）。日期由 searchDateRange 解析（可缺省，非法 → 400）；contentFilter 缺省 normal+nsfw。已有 running 任务时抛错 → 400。任务立即返回 task（通常已完成/运行中由后台推进，用 /api/search-status 轮询）。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `startDate` | string | 否 | YYYY-MM-DD |
| `endDate` | string | 否 | YYYY-MM-DD |
| `contentFilter` | array<string> | 否 |  |
| `user` | string | 否 | 可选作者 username |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `started` | boolean | 是 | 固定 true |
| `task` | → SearchTask | 是 |  |

#### 400

- 类型：`object`
- 说明：日期范围非法 / 已有搜索任务进行中

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## GET /api/search-status

- 鉴权：`login`（login（需会话 Cookie））
- 说明：当前搜索任务（内存态，结果按本地 like_state 合并 liked/following）；没有任务（未启动/已 clear）→ task:null。

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `task` | → SearchTask（可 null） | 是 |  |

---

## POST /api/search/stop

- 鉴权：`login`（login（需会话 Cookie））
- 说明：停止正在跑的搜索任务：置 done、保留已找到结果并写回 search_task/search_cache；无任务/已结束也返回 {ok:true}（幂等）。

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |

---

## GET /api/search/cache

- 鉴权：`login`（login（需会话 Cookie））
- 说明：读 json/search_cache.json；**文件不存在/损坏 → cache:null**；存在则结果按 like_state 合并 liked/following 后返回。

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `cache` | → SearchCache（可 null） | 是 |  |

---

## POST /api/search/clear

- 鉴权：`login`（login（需会话 Cookie））
- 说明：删除 search_cache.json 与 search_task.json，并清空内存任务（不删索引/视频文件）。恒 {ok:true}。

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |

---

## POST /api/search/import

- 鉴权：`login`（login（需会话 Cookie））
- 说明：导入搜索记录（支持 JSON/JSONL 文本、JSON 数组、{results/records:[…]}）。找不到记录数组 → 400 {ok:false,error}；导入成功 → 200 {ok:true,added,replaced,total}；解析到但无有效记录 → 200 {ok:false,error}。

**请求体**

请求体：JSON/JSONL 文本（直接 POST 或 {json}/{records}）或对象

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `json` | string | 否 | JSON/JSONL 文本 |
| `records` | array<object（开放）> | 否 |  |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 |  |
| `added` | number | 否 |  |
| `replaced` | number | 否 |  |
| `total` | number | 否 |  |
| `error` | string | 否 |  |

#### 400

- 类型：`object`
- 说明：请求体里找不到记录数组

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## POST /api/search/save

- 鉴权：`login`（login（需会话 Cookie））
- 说明：把当前搜索结果列表规范化后覆盖写入 search_cache.json（无 id 的项丢弃；body.results 非数组按空）。返回有效记录总数。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `results` | array<object（开放）> | 否 |  |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `total` | number | 是 | 规范化后写入条数 |

---

## GET /api/search/export

- 鉴权：`login`（login（需会话 Cookie））
- 说明：导出搜索缓存为 JSONL 附件：首行 meta {_:"meta",schema:2,kind:"search-records",可选 startDate/endDate/contentFilter/queryTime/count/updatedAt}，每行一条 NormalizedVideo 记录；缓存形状未知时整份放进一行绝不丢数据。Content-Type: application/x-ndjson; charset=utf-8；下载文件名 iwara-search-records-YYYY-MM-DD.jsonl。

**响应**

#### 200

- 类型：`ndjson`
- Content-Type：`application/x-ndjson; charset=utf-8`
- 说明：meta 行 + 记录行

每行一个 JSON：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `_` | string | 否 | meta 行标记 |
| `schema` | number | 否 | 2（meta 行） |
| `kind` | string | 否 | search-records（meta 行） |
| `startDate` | string | 否 |  |
| `endDate` | string | 否 |  |
| `contentFilter` | array<string> | 否 |  |
| `queryTime` | number | 否 |  |
| `count` | number | 否 |  |
| `updatedAt` | number | 否 |  |
| `id` | string | 否 |  |
| `modId` | string | 否 |  |
| `title` | string | 否 |  |
| `name` | string | 否 |  |
| `author` | string | 否 |  |
| `user` | → VideoUser | 否 |  |
| `createdAt` | string | 否 |  |
| `dateAdded` | number | 否 |  |
| `rating` | string | 否 |  |
| `isNsfw` | boolean | 否 |  |
| `liked` | boolean | 否 |  |
| `following` | boolean | 否 |  |
| `authorId` | string | 否 |  |
| `numLikes` | number | 否 |  |
| `thumbnail` | string\|number\|object? | 否 |  |
| `file` | → MediaFile | 否 |  |
| `thumbnailUrl` | string | 否 |  |

---

## GET /api/data/export

- 鉴权：`login`（login（需会话 Cookie））
- 说明：导出用户数据为 zip（fflate 纯 JS 回退或 zip 二进制；清单 userdata-manifest.json 白名单由源码注释扫描生成）。Content-Type: application/zip；下载文件名 iwara-userdata-YYYY-MM-DD.zip。打包抛错 → 500 error。

**响应**

#### 200

- 类型：`binary`
- Content-Type：`application/zip`
- 说明：用户数据 zip 字节

#### 500

- 类型：`object`
- 说明：备份失败: <原因>

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## POST /api/data/import

- 鉴权：`login`（login（需会话 Cookie））
- 说明：导入用户数据备份：body.data（或 body.zip）为 base64 zip；解压到临时目录后按本地 userdata-manifest.json 白名单校验并写回（清单外 skipped）。**导入会覆盖 config 里的 Cookie/Token，所以路由立刻用新凭据 checkLogin({force:true}) 做一次真实验证**，结果放 login（验证抛错也捕获为 {ok:false,loggedIn:false,error}）。缺 zip 数据 → 400；解码/导入失败 → 400 {ok:false,error:"导入失败: …"}。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `data` | string | 否 | base64 编码的 zip（与 zip 二选一） |
| `zip` | string | 否 | data 的别名 |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `restored` | array<string> | 是 |  |
| `skipped` | array<string> | 是 |  |
| `login` | → LoginResult | 是 | 导入后强制 checkLogin 的结果 |

#### 400

- 类型：`object`
- 说明：缺少 zip 数据 / 导入失败

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## GET /api/index/export

- 鉴权：`login`（login（需会话 Cookie））
- 说明：导出本地视频索引总表为 JSONL（与磁盘 json/index/iwara-index.jsonl 同格式）：首行 meta {_:"meta",schema:2,shape:"flat"}，每行 {t:"video",k:id,v:IndexEntry}。Content-Type: application/x-ndjson; charset=utf-8；下载文件名 iwara-index-YYYY-MM-DD.jsonl。

**响应**

#### 200

- 类型：`ndjson`
- Content-Type：`application/x-ndjson; charset=utf-8`
- 说明：meta 行 + 索引记录行

每行一个 JSON：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `_` | string | 否 | meta（首行） |
| `schema` | number | 否 | 2（首行） |
| `shape` | string | 否 | flat（首行） |
| `t` | string | 否 | 记录类型（video） |
| `k` | string | 否 | 视频 id |
| `v` | → IndexEntry | 否 |  |

---

## POST /api/index/import

- 鉴权：`login`（login（需会话 Cookie））
- 说明：导入索引（接受导出的 JSONL 文本、{json}、旧 {videos/items/dump}、数组等），合并进总表并写 sidecar。**不合法/无法识别的 payload 不报错**（如 {videos:123} 被当空对象，返回 ok:true,added:0）；只有 importPayload 抛错才 400 {ok:false,error:"导入失败: …"}。

**请求体**

请求体：JSONL 文本 / 旧 JSON 对象 / 数组

请求体允许额外字段（契约 `additionalProperties: true`）。


**响应**

#### 200

- 类型：`object`
- 结构：→ `IndexImportResponse`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `added` | number | 是 |  |
| `updated` | number | 是 |  |
| `count` | number | 是 | 合并后总条数 |

#### 400

- 类型：`object`
- 说明：导入失败: <原因>

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## POST /api/index/scan

- 鉴权：`login`（login（需会话 Cookie））
- 说明：扫描下载目录里的 JSON/sidecar，合并进总表并写回（不读视频本体）。返回 filesRead/filesUsed/added/updated/count；抛错 → 400 {ok:false,error:"扫描失败: …"}。

**响应**

#### 200

- 类型：`object`
- 结构：→ `IndexScanResponse`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `filesRead` | number | 是 |  |
| `filesUsed` | number | 是 |  |
| `added` | number | 是 |  |
| `updated` | number | 是 |  |
| `count` | number | 是 | 总表条数 |

#### 400

- 类型：`object`
- 说明：扫描失败: <原因>

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## GET /api/browse

- 鉴权：`login`（login（需会话 Cookie））
- 说明：本机目录浏览（设置页选下载路径）：只列子目录（过滤系统残留目录名 isSystemJunkName），按名排序。非绝对路径/缺省按 "/"；**命中系统关键目录黑名单（/etc /proc /sys /usr 等）→ 403**；不存在或非目录 → 400。parent 在根目录为 null。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `path` | string | 否 | 绝对目录（缺省或相对按 /） |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `path` | string | 是 | 实际浏览目录 |
| `parent` | string? | 是 |  |
| `dirs` | array<string> | 是 |  |

#### 400

- 类型：`object`
- 说明：目录不存在/不是目录

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

#### 403

- 类型：`object`
- 说明：系统目录不可浏览

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## GET /api/task

- 鉴权：`login`（login（需会话 Cookie））
- 说明：读取下载任务（**整份 task，含 items 与 totalSpeed**，不是只回摘要）；初始 idle 任务也返回。

**响应**

#### 200

- 类型：`object`
- 结构：→ `TaskEnvelope`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `task` | → TaskSummary | 是 |  |

---

## POST /api/download

- 鉴权：`login`（login（需会话 Cookie））
- 说明：提交下载项：items 可为字符串（iwara 视频链接或纯 id）或对象 {url/id,title,author,file,size,thumbnail…}；解析 id 规则见 parseDownloadItems（链接匹配 /video\|v/<id> 或去域名尾部；id 只允许 [\w-]）。无有效项 400；启动成功 200 返回 {ok:true,total,added,resumed}；**未配置下载路径等 startDownloadTask 抛错 → 400 {ok:false,error}**。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `items` | array<string\|object> | 是 | 下载项数组 |

**响应**

#### 200

- 类型：`object`
- 结构：→ `DownloadResponse`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `total` | number | 是 | 当前任务总项数（含历史项） |
| `added` | number | 是 | 本次新入队项数 |
| `resumed` | number | 是 | 本次重新入队（原非完成状态）项数 |

#### 400

- 类型：`object`
- 说明：无下载项 / 无法识别下载项 / 启动失败（如未配置下载路径）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## POST /api/receive

- 鉴权：`login`（login（需会话 Cookie））
- 说明：油猴脚本专用接收口：与 /api/download 同一套解析与启动逻辑，额外接受 {url} / {urls:[…]} / {text:每行一条} 并统一成 items；响应多一个 received=有效项数。无有效项 → 400。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `items` | array<string\|object> | 否 |  |
| `url` | string | 否 | 单个链接/ID |
| `urls` | array<string> | 否 |  |
| `text` | string | 否 | 按行分隔的链接文本 |

**响应**

#### 200

- 类型：`object`
- 结构：→ `ReceiveResponse`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `total` | number | 是 |  |
| `added` | number | 是 |  |
| `resumed` | number | 是 |  |
| `received` | number | 是 | 本次解析出的有效项数（items.length） |

#### 400

- 类型：`object`
- 说明：无下载项 / 无法识别下载项 / 启动失败

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## POST /api/task/pause

- 鉴权：`login`（login（需会话 Cookie））
- 说明：暂停任务（可带 id 只暂停单项；这里主要契约是不带 id）：置 status=paused、abort 在途直连并 await aria2.pause。返回 {ok:true,status:操作后的 task.status}。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 否 | 可选：只暂停该项 |

**响应**

#### 200

- 类型：`object`
- 结构：→ `TaskStatusResponse`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `status` | "idle" \| "running" \| "paused" | 是 | 操作后的 task.status |

---

## POST /api/task/resume

- 鉴权：`login`（login（需会话 Cookie））
- 说明：继续任务（可带 id 只继续单项）：仅当 status=paused 或有暂停项时置 running 并启动下载循环；否则不改状态直接返回当前 status（仍 {ok:true,status}）。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 否 | 可选：只继续该项 |

**响应**

#### 200

- 类型：`object`
- 结构：→ `TaskStatusResponse`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `status` | "idle" \| "running" \| "paused" | 是 | 操作后的 task.status |

---

## POST /api/task/stop

- 鉴权：`login`（login（需会话 Cookie））
- 说明：终止任务（可带 id 只终止单项）：abort 直连请求、aria2.forceRemove、等待中项挂起；不带 id 时 status 置 idle、停止 aria2 监控。返回 {ok:true,status}。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 否 | 可选：只终止该项 |

**响应**

#### 200

- 类型：`object`
- 结构：→ `TaskStatusResponse`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `status` | "idle" \| "running" \| "paused" | 是 | 操作后的 task.status |

---

## POST /api/task/retry

- 鉴权：`login`（login（需会话 Cookie））
- 说明：重试失败项（id 来自 body.id 或 query.id；缺省=全部 failed/error/retry-wait 项）。置回 pending、清 error/aria2Gid；若重试数 >0 且任务不在 running 会置 running 并启动下载循环。返回 {ok:true,retried:重试项数}。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 否 | 可选：只重试该视频 id（与 body.id 二选一） |

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 否 | 可选：只重试该视频 id |

**响应**

#### 200

- 类型：`object`
- 结构：→ `TaskCountResponse`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `retried` | number | 是 | 重新入队的失败项数 |

---

## POST /api/task/remove-completed

- 鉴权：`login`（login（需会话 Cookie））
- 说明：从任务列表移除 done/skipped/submitted 项（不删磁盘文件/索引），返回 {ok:true,removed,remaining}。

**响应**

#### 200

- 类型：`object`
- 结构：→ `TaskRemoveResponse`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `removed` | number | 是 | 移除项数 |
| `remaining` | number | 是 | 剩余项数 |

---

## POST /api/task/clear-failed

- 鉴权：`login`（login（需会话 Cookie））
- 说明：从任务列表移除 failed/error 项（不删磁盘文件），返回 {ok:true,removed,remaining}。

**响应**

#### 200

- 类型：`object`
- 结构：→ `TaskRemoveResponse`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `removed` | number | 是 | 移除项数 |
| `remaining` | number | 是 | 剩余项数 |

---

## POST /api/task/remove-item

- 鉴权：`login`（login（需会话 Cookie））
- 说明：按 id 从任务列表移除单项（不删磁盘文件），返回 {ok:true,removed,remaining}；id 来自 body.id 或 query.id；缺 id → 400 {ok:false,error:"缺 id"}。

**查询参数**

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 否 | 视频 id（与 body.id 二选一） |

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 否 | 视频 id |

**响应**

#### 200

- 类型：`object`
- 结构：→ `TaskRemoveResponse`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `removed` | number | 是 | 移除项数 |
| `remaining` | number | 是 | 剩余项数 |

#### 400

- 类型：`object`
- 说明：缺 id

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## POST /api/rename-files

- 鉴权：`login`（login（需会话 Cookie））
- 说明：按当前 fileNameTemplate 批量重命名已下载视频（id 只认 json/index 总表，不猜文件名方括号；目标已存在默认跳过不覆盖，forceFrom 可强制覆盖单条）。**body.dryRun === false 才真正执行；缺省/其他值均为预览**。返回 RenameResponse（预览与执行字段不同）；未配置下载路径等失败仍是 200 ok:false+error。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `dryRun` | boolean | 否 | 仅显式 false 才执行；默认 true 预览 |
| `forceFrom` | string | 否 | 只执行该 fromName 的单条（可强制覆盖已存在目标） |

**响应**

#### 200

- 类型：`object`
- 结构：→ `RenameResponse`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 |  |
| `error` | string | 否 | 失败（如未配置下载路径 / 指定 forceFrom 没有对应待改名文件） |
| `dryRun` | boolean | 否 |  |
| `root` | string | 否 |  |
| `template` | string | 否 |  |
| `videoCount` | number | 否 |  |
| `indexCount` | number | 否 |  |
| `count` | number | 否 | 待改名条数 |
| `skipped` | number | 否 | 跳过条数 |
| `plan` | array<→ RenamePlanItem> | 否 |  |
| `skippedSample` | array<→ RenameSkippedSample> | 否 |  |
| `collisions` | array<→ RenameCollision> | 否 |  |
| `collisionCount` | number | 否 |  |
| `wouldLoseIfOverwrite` | number | 否 |  |
| `renamed` | number | 否 | 实际改名条数（dryRun=false） |
| `failed` | number | 否 | 失败条数 |
| `items` | array<→ RenameRenamedItem> | 否 |  |
| `errors` | array<→ RenameErrorItem> | 否 |  |
| `videoCountBefore` | number | 否 |  |
| `videoCountAfter` | number | 否 |  |

---

## GET /api/auto-update/status

- 鉴权：`login`（login（需会话 Cookie））
- 说明：自动更新配置（脱敏：githubToken 被剥离，只回 hasGithubToken）与运行状态。**config 来自独立 auto-update-config.json**（AUTO_UPDATE_CONFIG_FILE 可覆盖），不是站点 config.json；status.enabled=当前真有监控在跑，mode=none 表示没跑。

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `config` | → AutoUpdateConfig | 是 |  |
| `status` | → AutoUpdateStatus | 是 |  |

---

## POST /api/auto-update/config

- 鉴权：`login`（login（需会话 Cookie））
- 说明：写独立自动更新配置并重启监控（stop→start）。只接收 enabled/mode/interval；**githubRepo/githubBranch/githubToken 只从旧配置继承，前端提交不覆盖**；interval 缺省沿用旧值或 3600；mode 缺省 watch。响应 autoUpdate 是脱敏后的新配置。

**请求体**

| 请求体字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `enabled` | boolean | 否 |  |
| `mode` | string | 否 | watch / git / github |
| `interval` | number\|string | 否 | 检查间隔秒 |

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `autoUpdate` | → AutoUpdateConfig | 是 |  |

---

## POST /api/auto-update/check

- 鉴权：`login`（login（需会话 Cookie））
- 说明：手动触发一次 GitHub 检查（**仅 enabled=true 且 mode=github** 否则 400）。发现新版本只记 lastCheck.result=available（带 latestSha），不下载不应用；等查询完成返回 {check: lastCheck\|null}。

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `check` | → LastCheck（可 null） | 是 |  |

#### 400

- 类型：`object`
- 说明：仅 github 模式支持手动检查

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## POST /api/auto-update/apply

- 鉴权：`login`（login（需会话 Cookie））
- 说明：应用已检测到的新版本（仅 enabled 且 mode=github 且 lastCheck.result==="available" 且带 latestSha 才执行，否则 400 不擅自重新检测）；应用完成时 lastCheck=updated 并 2 秒后自动重启。返回 {check: lastCheck\|null}。

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `check` | → LastCheck（可 null） | 是 |  |

#### 400

- 类型：`object`
- 说明：仅 github 模式 / 没有已检测到的新版本（请先检查）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | false | 是 |  |
| `error` | string | 是 | 失败原因（中文文案） |

---

## POST /api/auto-update/restart

- 鉴权：`login`（login（需会话 Cookie））
- 说明：手动计划重启（2 秒后，不依赖文件变更检测）。返回 {ok:true,message:"2 秒后重启"}。

**响应**

#### 200

- 类型：`object`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `message` | string | 是 | 固定提示 |

---

## 共享结构（$defs）

### CredInfo

凭证元数据（只含计数/布尔，绝不含 Cookie/Token 明文）：供账号检测/设置页展示。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `hasCookie` | boolean | 是 | config.iwaraCookie 是否有非空值 |
| `cookieChars` | number | 是 | iwaraCookie 原始字符串长度（不 trim 后的长度） |
| `cookieItems` | number | 是 | 按分号切分并 trim 后的非空项数 |
| `hasCfClearance` | boolean | 是 | Cookie 中是否含 cf_clearance= 项（Cloudflare 挑战通过凭据） |
| `hasToken` | boolean | 是 | iwaraToken 是否非空（refresh_token） |
| `hasAccessToken` | boolean | 是 | iwaraAccessToken 是否非空（由 refresh_token 换来的 access_token） |

### DownloadToggles

下载内容开关；非 false 一律归一成 true（缺省全开）。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `video` | boolean | 是 | 是否下载视频文件（false 才关闭） |
| `json` | boolean | 是 | 是否下载 sidecar JSON（false 才关闭） |

### PublicSettings

脱敏后的站点配置：剔除 passwordHash/passwordSalt/iwaraCookie/iwaraToken/iwaraAccessToken/aria2Token 明文，改以 has* 布尔告知。**publicSettings 是对 config.json 键的非白名单透传**（只挑掉上述密钥），所以配置文件里若有其它键（如旧 autoUpdate 块）也会出现——此处显式 additionalProperties:true；已知字段见 properties。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `port` | number | 是 | 配置里的监听端口（实际生效端口看 /api/status 的 port） |
| `iwaraCfgIp` | string | 是 | api.iwara.tv 直连 IP（Cloudflare 边缘） |
| `aria2Dns` | string | 是 | aria2 解析 *.iwara.tv 用的 DNS server（空=系统 DNS） |
| `downloadBackend` | string | 是 | 下载后端：direct \| aria2 |
| `concurrency` | number | 是 | 下载并发数 |
| `aria2Path` | string | 是 | aria2 RPC 地址 |
| `downloadPath` | string | 是 | 下载根目录（空=未配置） |
| `fileNameTemplate` | string | 是 | 文件名模板（必须含 {ID}） |
| `showLikedInSearch` | boolean | 是 | 搜索结果标已赞 |
| `autoLike` | boolean | 是 | 下载时自动点赞 |
| `autoFollow` | boolean | 是 | 下载时自动关注作者 |
| `sessionHours` | number | 是 | 普通会话时长（小时，默认 72） |
| `checkDownloadLink` | boolean | 是 | 网盘链接探测（预留） |
| `playPublic` | boolean | 是 | 播放页是否公开免登录（false 且已设密码时播放相关接口需登录） |
| `downloadToggles` | → DownloadToggles | 是 |  |
| `hasCookie` | boolean | 是 | 是否存有 iwaraCookie（只回布尔） |
| `hasToken` | boolean | 是 | 是否存有 iwaraToken（只回布尔） |
| `hasAria2Token` | boolean | 是 | 是否存有 aria2Token（只回布尔） |
| `iwaraUA` | string | 否 | 自定义 User-Agent（可选；设置接口允许写入后才会出现） |
| `autoUpdate` | object（开放） | 否 | 可选：配置文件中旧版遗留的 autoUpdate 块（原样透传，不受当前自动更新配置管理；新版配置在独立 auto-update-config.json） |

### LoginResult

checkLogin 结果：成功带 user/userId/username；失败带 error（CF 挑战带 cfChallenge:true）；withExpiry 分支附 expiry 元数据。注入的登录被检查时也会带这些字段；路由兜底 catch 生成的最小对象只有 ok/loggedIn/error。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 | 是否成功 |
| `loggedIn` | boolean | 是 | 是否判定已登录 |
| `error` | string | 否 | 失败原因（失败分支） |
| `cfChallenge` | boolean | 否 | Cloudflare 挑战未通过（出现时 true） |
| `user` | string | 否 | 登录用户名/显示名（成功时） |
| `userId` | string | 否 | 登录用户 id（成功时） |
| `username` | string | 否 | 登录用户 username（成功时） |
| `expiresAt` | number | 否 | JWT 到期时间戳（无 token 时 0） |
| `remainingMs` | number | 否 | 距到期毫秒数（无 token 时 0） |
| `remainingDays` | number? | 否 | 距到期天数；无到期时间时 null |
| `warnLevel` | string | 否 | 到期告警：unknown / expired / warn / ok |
| `warnDays` | number | 否 | 告警阈值天数（当前 7） |

### MediaFile

规范化后的文件信息（字段可能缺省/空串）。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 否 | 上游 file id |
| `name` | string | 否 | 上游文件名 |
| `size` | number | 否 | 字节数 |

### VideoUser

作者对象：来自上游 user 或规范化兜底，其余上游字段可额外透传。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 否 | 作者 id |
| `username` | string | 否 | 作者 username |
| `name` | string | 否 | 作者显示名 |
| `following` | boolean | 否 | 是否已关注 |
| `avatar` | string | 否 | 头像字段（上游透传） |

### TagItem

规范化标签对象（asTags 输出；index/play-info 的 tags 用此形态）。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 标签 id/文本 |
| `type` | string | 是 | 标签类型（可为空串） |
| `sensitive` | boolean | 是 | 是否敏感标签 |

### IndexEntry

索引条目（sidecar/总表 v）。normalizeEntry 规范化后的稳定字段；额外字段不保留。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `name` | string | 是 | 作者显示名（Author） |
| `username` | string | 是 | 作者 username |
| `title` | string | 是 | 作品标题 |
| `fileId` | string | 是 | 文件 id |
| `duration` | number | 是 | 时长（秒，未知 0） |
| `tags` | array<→ TagItem> | 是 |  |
| `createdAt` | string | 是 | 创建时间（上游字符串，可空） |

### CatalogEntry

GET /api/index 的 videos 值：索引条目 + rel（视频所在目录相对下载根，统一 /；根目录为空串）。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `rel` | string | 是 | 视频所在目录相对下载根（统一 /；根目录为空串） |
| `name` | string | 是 | 作者显示名（Author） |
| `username` | string | 是 | 作者 username |
| `title` | string | 是 | 作品标题 |
| `fileId` | string | 是 | 文件 id |
| `duration` | number | 是 | 时长（秒，未知 0） |
| `tags` | array<→ TagItem> | 是 |  |
| `createdAt` | string | 是 | 创建时间（上游字符串，可空） |

### NormalizedVideo

搜索/缓存/导出规范化后的视频记录（search-cache normalizeVideo 输出）。**liked/following 恒以本地 like_state 兜底合并**（官方列表接口这两项恒 false）。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 视频 id |
| `modId` | string | 是 | 同 id（兼容原下载器字段名） |
| `title` | string | 是 | 标题 |
| `name` | string | 是 | 同 title（兼容） |
| `author` | string | 是 | 作者显示名 |
| `user` | → VideoUser | 是 |  |
| `createdAt` | string | 是 | 上游 created/published 时间字符串（可空） |
| `dateAdded` | number | 是 | 创建时间戳秒（0=未知） |
| `rating` | string | 是 | 内容分级（general/ecchi/...） |
| `isNsfw` | boolean | 是 | 是否 NSFW |
| `liked` | boolean | 是 | 是否已赞（合并本地 like_state 后） |
| `following` | boolean | 是 | 是否已关注作者（合并本地 like_state 后） |
| `authorId` | string | 是 | 作者 id（可空串） |
| `numLikes` | number | 是 | 点赞数（上游缺省 0） |
| `thumbnail` | string\|number\|object? | 否 | 上游 thumbnail 原样透传（数字版本号/URL 等） |
| `file` | → MediaFile | 否 | 上游 file 存在时出现 |
| `thumbnailUrl` | string | 是 | 封面 URL（thumbnailUrl() 生成；无 file 时可能空串） |

### SearchTask

按时间搜索的后台任务（内存态 + json/search_task.json 持久化）。列表接口 liked/following 恒 false 的坑由前端靠 results 合并值呈现。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `status` | "running" \| "done" \| "error" | 是 | running / done / error |
| `page` | number | 是 | 当前翻到第几页（0 起） |
| `startDate` | string | 是 | 开始日期 YYYY-MM-DD |
| `endDate` | string | 是 | 结束日期 YYYY-MM-DD |
| `contentFilter` | array<string> | 是 | normal/nsfw 过滤 |
| `startTs` | number | 是 | 起始时间戳秒 |
| `endTs` | number | 是 | 结束时间戳秒（次日 0 点） |
| `user` | string | 是 | 限定作者 username（空=全站） |
| `search` | string | 是 | 搜索词（按时间搜索恒空串） |
| `results` | array<→ NormalizedVideo> | 是 | 命中的记录（已按时间/分级过滤） |
| `message` | string | 是 | 进度文案 |
| `startedAt` | number | 是 | 任务开始时间戳 ms |
| `updatedAt` | number | 是 | 最近更新时间戳 ms |

### SearchCache

json/search_cache.json 缓存对象。**getCache 读不到文件为 null**；runQueryLoop 每页/结束时 saveCache 写入，手动 import/save 也会写。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `results` | array<→ NormalizedVideo> | 是 |  |
| `startDate` | string | 是 | 搜索起始日期（可空串） |
| `endDate` | string | 是 | 搜索结束日期（可空串） |
| `contentFilter` | array<string> | 是 | normal/nsfw |
| `queryTime` | number | 是 | 最近查询/写入时间戳 ms |
| `importedAt` | number | 否 | 最近一次手动导入时间戳 ms（importCache 写入后出现） |
| `count` | number | 否 | 可选统计（导出 meta 用） |
| `updatedAt` | number | 否 | 可选更新时间戳 ms（导出 meta 用） |

### SearchExportLine

search/export 的 JSONL 行：首行 meta（_/schema/kind/+缓存元信息），其余每行一个 NormalizedVideo 记录；键合并声明、全可空以覆盖两种行。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `_` | string | 否 | meta 行标记 |
| `schema` | number | 否 | 2（meta 行） |
| `kind` | string | 否 | search-records（meta 行） |
| `startDate` | string | 否 |  |
| `endDate` | string | 否 |  |
| `contentFilter` | array<string> | 否 |  |
| `queryTime` | number | 否 |  |
| `count` | number | 否 |  |
| `updatedAt` | number | 否 |  |
| `id` | string | 否 |  |
| `modId` | string | 否 |  |
| `title` | string | 否 |  |
| `name` | string | 否 |  |
| `author` | string | 否 |  |
| `user` | → VideoUser | 否 |  |
| `createdAt` | string | 否 |  |
| `dateAdded` | number | 否 |  |
| `rating` | string | 否 |  |
| `isNsfw` | boolean | 否 |  |
| `liked` | boolean | 否 |  |
| `following` | boolean | 否 |  |
| `authorId` | string | 否 |  |
| `numLikes` | number | 否 |  |
| `thumbnail` | string\|number\|object? | 否 |  |
| `file` | → MediaFile | 否 |  |
| `thumbnailUrl` | string | 否 |  |

### IndexExportLine

index/export 的 JSONL 行：首行 meta {_:"meta",schema:2,shape:"flat"}，其后每行 {t:"video",k:id,v:IndexEntry}。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `_` | string | 否 | meta（首行） |
| `schema` | number | 否 | 2（首行） |
| `shape` | string | 否 | flat（首行） |
| `t` | string | 否 | 记录类型（video） |
| `k` | string | 否 | 视频 id |
| `v` | → IndexEntry | 否 |  |

### FollowUser

关注列表项（mapFollowRow 输出）。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 用户 id |
| `username` | string | 是 | username |
| `name` | string | 是 | 显示名 |
| `following` | boolean | 是 | 恒 true |
| `createdAt` | string | 是 | 关注时间（上游字段，可空串） |

### FollowMe

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 |  |
| `username` | string | 是 |  |
| `name` | string | 是 |  |

### FollowingResponse

GET /api/following 的 200：成功带 count/me/following（all=1 与分页字段二选一出现）；**上游失败也是 HTTP 200 + ok:false+error**（路由 catch 不改成 4xx/5xx）。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 | 成功 true / 失败 false |
| `error` | string | 否 | 失败原因（ok:false 时） |
| `count` | number | 否 | 关注总数 |
| `me` | → FollowMe | 否 |  |
| `following` | array<→ FollowUser> | 否 |  |
| `page` | number | 否 | 仅分页接口：当前页（0 起） |
| `limit` | number | 否 | 仅分页接口：每页条数（1..50） |
| `synced` | string | 否 | 仅 all=1 增量同步：full/incr/incr-backfill/backfill/no-overlap 等 |
| `added` | number | 否 | 仅 all=1：本次新增数 |
| `fetchedPages` | number | 否 | 仅 all=1：本次翻页次数 |

### FollowedUser

liked-state 的 followed 元素。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `userId` | string | 是 | 被关注用户 id |
| `username` | string | 否 | username（可能空串） |
| `ts` | number | 否 | 本地记录时间戳 ms |

### TaskItem

下载任务项（makeTaskItem + 运行期字段）。**file 是相对路径（可能含「作者/文件名」目录层），savePath 由 downloadPath + 文件模板推出**；state 覆盖 10 种。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 视频 id |
| `title` | string | 是 | 标题 |
| `author` | string | 是 | 作者显示名 |
| `authorId` | string | 是 | 作者 id |
| `file` | string | 是 | 相对下载根的文件路径（sanitize 后） |
| `url` | string | 是 | 视频页 URL |
| `savePath` | string | 是 | 落盘绝对路径 |
| `state` | "pending" \| "downloading" \| "done" \| "failed" \| "error" \| "skipped" \| "paused" \| "stopped" \| "submitted" \| "retry-wait" | 是 | pending/downloading/done/failed/error/skipped/paused/stopped/submitted/retry-wait |
| `progress` | number | 是 | 进度百分比（0..100） |
| `doneBytes` | number | 是 | 已下载字节 |
| `total` | number | 是 | 总字节（未知 0） |
| `retries` | number | 是 | 重试次数 |
| `error` | string | 是 | 错误/状态文案（成功为空串） |
| `fileId` | string | 是 | 上游 file id（可空串） |
| `thumbnail` | string\|number\|object? | 否 | 上游封面字段透传 |
| `aria2Gid` | string | 否 | aria2 模式下的 gid（可空） |
| `alias` | string | 否 | 作者别名（applyParsedName 后可能加） |
| `quality` | string | 否 | 画质名（applyParsedName 后可能加） |
| `baseBytes` | number | 否 | 断点续传起点字节 |
| `speed` | number | 否 | 瞬时速度（字节/秒，采样后才加） |
| `_halt` | string | 否 | 内部：暂停/终止标记 paused/stopped |
| `_spT` | number | 否 | 内部：速度采样时间戳 |
| `_spLast` | number | 否 | 内部：上次采样字节 |

### TaskSummary

下载任务（getTask 输出）：**直接回整份 task（含 items 与 totalSpeed），不是只回摘要**。启动/导入接口不回 task，控制接口只回 status。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `status` | "idle" \| "running" \| "paused" | 是 | 任务状态：idle \| running \| paused |
| `items` | array<→ TaskItem> | 是 |  |
| `idx` | number | 是 | 下一个要处理的项下标 |
| `completed` | number | 是 | 已完成项数 |
| `failed` | number | 是 | 失败项数 |
| `totalBytes` | number | 是 | 任务总字节（所有项 total 之和） |
| `doneBytes` | number | 是 | 已下载总字节 |
| `totalSpeed` | number | 是 | 活跃下载项速度之和（getTask 计算） |
| `backend` | string | 否 | 下载后端（首次 startDownloadTask 后写入：direct/aria2） |

### TaskEnvelope

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `task` | → TaskSummary | 是 |  |

### DownloadResponse

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `total` | number | 是 | 当前任务总项数（含历史项） |
| `added` | number | 是 | 本次新入队项数 |
| `resumed` | number | 是 | 本次重新入队（原非完成状态）项数 |

### ReceiveResponse

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `total` | number | 是 |  |
| `added` | number | 是 |  |
| `resumed` | number | 是 |  |
| `received` | number | 是 | 本次解析出的有效项数（items.length） |

### TaskStatusResponse

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `status` | "idle" \| "running" \| "paused" | 是 | 操作后的 task.status |

### TaskCountResponse

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `retried` | number | 是 | 重新入队的失败项数 |

### TaskRemoveResponse

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `removed` | number | 是 | 移除项数 |
| `remaining` | number | 是 | 剩余项数 |

### RenamePlanItem

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 视频 id |
| `from` | string | 是 | 源绝对路径 |
| `to` | string | 是 | 目标绝对路径 |
| `fromName` | string | 是 | 相对下载根 |
| `toName` | string | 是 | 相对下载根 |
| `exists` | boolean | 是 | 目标已存在 |
| `copySuffix` | boolean | 是 | 源文件名带 (N) 副本后缀 |

### RenameErrorItem

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `from` | string | 是 |  |
| `to` | string | 是 |  |
| `error` | string | 是 |  |
| `canForce` | boolean | 是 |  |

### RenameRenamedItem

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `from` | string | 是 |  |
| `to` | string | 是 |  |
| `id` | string | 是 |  |
| `forced` | boolean | 是 |  |

### RenameSkippedSample

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `from` | string | 是 |  |
| `reason` | string | 是 |  |
| `id` | string | 否 | 有 id 时出现 |

### RenameCollision

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `to` | string | 是 | 相对目标名 |
| `n` | number | 是 | 撞车条数 |
| `from` | array<string> | 是 |  |

### RenameResponse

POST /api/rename-files 的 200：**只有 body.dryRun === false 才执行**，否则/缺省为预览（dryRun:true + plan…）。预览与执行返回字段不同；失败（未配置下载路径等）也是 200 {ok:false,error}。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 |  |
| `error` | string | 否 | 失败（如未配置下载路径 / 指定 forceFrom 没有对应待改名文件） |
| `dryRun` | boolean | 否 |  |
| `root` | string | 否 |  |
| `template` | string | 否 |  |
| `videoCount` | number | 否 |  |
| `indexCount` | number | 否 |  |
| `count` | number | 否 | 待改名条数 |
| `skipped` | number | 否 | 跳过条数 |
| `plan` | array<→ RenamePlanItem> | 否 |  |
| `skippedSample` | array<→ RenameSkippedSample> | 否 |  |
| `collisions` | array<→ RenameCollision> | 否 |  |
| `collisionCount` | number | 否 |  |
| `wouldLoseIfOverwrite` | number | 否 |  |
| `renamed` | number | 否 | 实际改名条数（dryRun=false） |
| `failed` | number | 否 | 失败条数 |
| `items` | array<→ RenameRenamedItem> | 否 |  |
| `errors` | array<→ RenameErrorItem> | 否 |  |
| `videoCountBefore` | number | 否 |  |
| `videoCountAfter` | number | 否 |  |

### IndexScanResponse

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `filesRead` | number | 是 |  |
| `filesUsed` | number | 是 |  |
| `added` | number | 是 |  |
| `updated` | number | 是 |  |
| `count` | number | 是 | 总表条数 |

### IndexImportResponse

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `added` | number | 是 |  |
| `updated` | number | 是 |  |
| `count` | number | 是 | 合并后总条数 |

### CheckLoginResponse

checkLogin 结果形状（与 LoginResult 一致）。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | boolean | 是 |  |
| `loggedIn` | boolean | 是 |  |
| `error` | string | 否 |  |
| `cfChallenge` | boolean | 否 |  |
| `user` | string | 否 |  |
| `userId` | string | 否 |  |
| `username` | string | 否 |  |
| `expiresAt` | number | 否 |  |
| `remainingMs` | number | 否 |  |
| `remainingDays` | number? | 否 |  |
| `warnLevel` | string | 否 |  |
| `warnDays` | number | 否 |  |

### LastCheck

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `time` | number | 是 | 检查时间戳 ms |
| `result` | string | 是 | skip / error / baseline / latest / available / applying / updated |
| `message` | string | 是 | 人读文案 |
| `latestSha` | string | 否 | 远端最新 commit sha（有则出现） |
| `latestCommitDate` | number | 否 | 远端最新提交时间（有则出现） |

### AutoUpdateConfig

自动更新配置对外视图（独立 server/shared/update/auto-update-config.json；githubToken 被剥离，只给 hasGithubToken）。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `enabled` | boolean | 是 |  |
| `mode` | "watch" \| "git" \| "github" | 是 | watch / git / github |
| `interval` | number | 是 | 检查间隔秒 |
| `hasGithubToken` | boolean | 是 | 是否已配 githubToken（明文永不回传） |
| `githubRepo` | string | 否 | GitHub owner/repo（仅配置文件里有，前端不能提交） |
| `githubBranch` | string | 否 | GitHub 分支（可空） |

### AutoUpdateStatus

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `enabled` | boolean | 是 | 是否有监控在跑 |
| `mode` | "watch" \| "git" \| "github" \| "none" | 是 | watch/git/github/none |
| `restarting` | boolean | 是 |  |
| `hasDebounce` | boolean | 是 |  |
| `lastSha` | string | 是 |  |
| `lastCommitDate` | string | 是 |  |
| `lastUpdatedAt` | number | 是 |  |
| `lastCheck` | → LastCheck（可 null） | 是 |  |

### StatusResponse

GET/POST（以及任意方法，路由注册为 *）的状态。**authed 必须由服务端按会话算**；needsAuth 只表示已设密码。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ok` | true | 是 |  |
| `needsSetup` | boolean | 是 | 尚未设密码 |
| `needsAuth` | boolean | 是 | **只=已设密码**，不是当前已登录 |
| `authed` | boolean | 是 | 当前请求的会话是否有效（按 Authorization/Cookie 会话 token 判定） |
| `port` | number | 是 | 本次请求 socket.localPort（不是配置旧值） |
| `uptimeSec` | number | 是 | 进程启动至今秒数 |
| `version` | string | 是 | package.json version（读不到为空串） |

