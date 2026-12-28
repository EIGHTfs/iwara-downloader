/* eslint-disable */
// ============================================================
// ⚠️ 自动生成，勿手改：node scripts/gen-api-types.mjs
// 来源：shared/api-contract.json（契约是唯一事实源；改字段请改契约再重新生成）
// 本文件是 TS 声明（无运行时代码），供 // @ts-check 的 JS 通过 JSDoc import("../shared/api-types") 引用。
// ============================================================

// ─── 共享结构（$defs） ───

/** 凭证元数据（只含计数/布尔，绝不含 Cookie/Token 明文）：供账号检测/设置页展示。 */
export interface CredInfo {
  /** config.iwaraCookie 是否有非空值 */
  hasCookie: boolean;
  /** iwaraCookie 原始字符串长度（不 trim 后的长度） */
  cookieChars: number;
  /** 按分号切分并 trim 后的非空项数 */
  cookieItems: number;
  /** Cookie 中是否含 cf_clearance= 项（Cloudflare 挑战通过凭据） */
  hasCfClearance: boolean;
  /** iwaraToken 是否非空（refresh_token） */
  hasToken: boolean;
  /** iwaraAccessToken 是否非空（由 refresh_token 换来的 access_token） */
  hasAccessToken: boolean;
}

/** 下载内容开关；非 false 一律归一成 true（缺省全开）。 */
export interface DownloadToggles {
  /** 是否下载视频文件（false 才关闭） */
  video: boolean;
  /** 是否下载 sidecar JSON（false 才关闭） */
  json: boolean;
}

/** 脱敏后的站点配置：剔除 passwordHash/passwordSalt/iwaraCookie/iwaraToken/iwaraAccessToken/aria2Token 明文，改以 has* 布尔告知。**publicSettings 是对 config.json 键的非白名单透传**（只挑掉上述密钥），所以配置文件里若有其它键（如旧 autoUpdate 块）也会出现——此处显式 additionalProperties:true；已知字段见 properties。 */
export interface PublicSettings {
  /** 配置里的监听端口（实际生效端口看 /api/status 的 port） */
  port: number;
  /** api.iwara.tv 直连 IP（Cloudflare 边缘） */
  iwaraCfgIp: string;
  /** aria2 解析 *.iwara.tv 用的 DNS server（空=系统 DNS） */
  aria2Dns: string;
  /** 下载后端：direct | aria2 */
  downloadBackend: string;
  /** 下载并发数 */
  concurrency: number;
  /** aria2 RPC 地址 */
  aria2Path: string;
  /** 下载根目录（空=未配置） */
  downloadPath: string;
  /** 文件名模板（必须含 {ID}） */
  fileNameTemplate: string;
  /** 搜索结果标已赞 */
  showLikedInSearch: boolean;
  /** 下载时自动点赞 */
  autoLike: boolean;
  /** 下载时自动关注作者 */
  autoFollow: boolean;
  /** 普通会话时长（小时，默认 72） */
  sessionHours: number;
  /** 网盘链接探测（预留） */
  checkDownloadLink: boolean;
  /** 播放页是否公开免登录（false 且已设密码时播放相关接口需登录） */
  playPublic: boolean;
  downloadToggles: DownloadToggles;
  /** 是否存有 iwaraCookie（只回布尔） */
  hasCookie: boolean;
  /** 是否存有 iwaraToken（只回布尔） */
  hasToken: boolean;
  /** 是否存有 aria2Token（只回布尔） */
  hasAria2Token: boolean;
  /** 自定义 User-Agent（可选；设置接口允许写入后才会出现） */
  iwaraUA?: string;
  /** 可选：配置文件中旧版遗留的 autoUpdate 块（原样透传，不受当前自动更新配置管理；新版配置在独立 auto-update-config.json） */
  autoUpdate?: {
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

/** checkLogin 结果：成功带 user/userId/username；失败带 error（CF 挑战带 cfChallenge:true）；withExpiry 分支附 expiry 元数据。注入的登录被检查时也会带这些字段；路由兜底 catch 生成的最小对象只有 ok/loggedIn/error。 */
export interface LoginResult {
  /** 是否成功 */
  ok: boolean;
  /** 是否判定已登录 */
  loggedIn: boolean;
  /** 失败原因（失败分支） */
  error?: string;
  /** Cloudflare 挑战未通过（出现时 true） */
  cfChallenge?: boolean;
  /** 登录用户名/显示名（成功时） */
  user?: string;
  /** 登录用户 id（成功时） */
  userId?: string;
  /** 登录用户 username（成功时） */
  username?: string;
  /** JWT 到期时间戳（无 token 时 0） */
  expiresAt?: number;
  /** 距到期毫秒数（无 token 时 0） */
  remainingMs?: number;
  /** 距到期天数；无到期时间时 null */
  remainingDays?: number | null;
  /** 到期告警：unknown / expired / warn / ok */
  warnLevel?: string;
  /** 告警阈值天数（当前 7） */
  warnDays?: number;
}

/** 规范化后的文件信息（字段可能缺省/空串）。 */
export interface MediaFile {
  /** 上游 file id */
  id?: string;
  /** 上游文件名 */
  name?: string;
  /** 字节数 */
  size?: number;
}

/** 作者对象：来自上游 user 或规范化兜底，其余上游字段可额外透传。 */
export interface VideoUser {
  /** 作者 id */
  id?: string;
  /** 作者 username */
  username?: string;
  /** 作者显示名 */
  name?: string;
  /** 是否已关注 */
  following?: boolean;
  /** 头像字段（上游透传） */
  avatar?: string;
  [key: string]: unknown;
}

/** 规范化标签对象（asTags 输出；index/play-info 的 tags 用此形态）。 */
export interface TagItem {
  /** 标签 id/文本 */
  id: string;
  /** 标签类型（可为空串） */
  type: string;
  /** 是否敏感标签 */
  sensitive: boolean;
}

/** 索引条目（sidecar/总表 v）。normalizeEntry 规范化后的稳定字段；额外字段不保留。 */
export interface IndexEntry {
  /** 作者显示名（Author） */
  name: string;
  /** 作者 username */
  username: string;
  /** 作品标题 */
  title: string;
  /** 文件 id */
  fileId: string;
  /** 时长（秒，未知 0） */
  duration: number;
  tags: TagItem[];
  /** 创建时间（上游字符串，可空） */
  createdAt: string;
}

/** GET /api/index 的 videos 值：索引条目 + rel（视频所在目录相对下载根，统一 /；根目录为空串）。 */
export interface CatalogEntry {
  /** 视频所在目录相对下载根（统一 /；根目录为空串） */
  rel: string;
  /** 作者显示名（Author） */
  name: string;
  /** 作者 username */
  username: string;
  /** 作品标题 */
  title: string;
  /** 文件 id */
  fileId: string;
  /** 时长（秒，未知 0） */
  duration: number;
  tags: TagItem[];
  /** 创建时间（上游字符串，可空） */
  createdAt: string;
}

/** 搜索/缓存/导出规范化后的视频记录（search-cache normalizeVideo 输出）。**liked/following 恒以本地 like_state 兜底合并**（官方列表接口这两项恒 false）。 */
export interface NormalizedVideo {
  /** 视频 id */
  id: string;
  /** 同 id（兼容原下载器字段名） */
  modId: string;
  /** 标题 */
  title: string;
  /** 同 title（兼容） */
  name: string;
  /** 作者显示名 */
  author: string;
  user: VideoUser;
  /** 上游 created/published 时间字符串（可空） */
  createdAt: string;
  /** 创建时间戳秒（0=未知） */
  dateAdded: number;
  /** 内容分级（general/ecchi/...） */
  rating: string;
  /** 是否 NSFW */
  isNsfw: boolean;
  /** 是否已赞（合并本地 like_state 后） */
  liked: boolean;
  /** 是否已关注作者（合并本地 like_state 后） */
  following: boolean;
  /** 作者 id（可空串） */
  authorId: string;
  /** 点赞数（上游缺省 0） */
  numLikes: number;
  /** 上游 thumbnail 原样透传（数字版本号/URL 等） */
  thumbnail?: string | number | Record<string, unknown> | null;
  /** 上游 file 存在时出现 */
  file?: MediaFile;
  /** 封面 URL（thumbnailUrl() 生成；无 file 时可能空串） */
  thumbnailUrl: string;
}

/** 按时间搜索的后台任务（内存态 + json/search_task.json 持久化）。列表接口 liked/following 恒 false 的坑由前端靠 results 合并值呈现。 */
export interface SearchTask {
  /** running / done / error */
  status: "running" | "done" | "error";
  /** 当前翻到第几页（0 起） */
  page: number;
  /** 开始日期 YYYY-MM-DD */
  startDate: string;
  /** 结束日期 YYYY-MM-DD */
  endDate: string;
  /** normal/nsfw 过滤 */
  contentFilter: string[];
  /** 起始时间戳秒 */
  startTs: number;
  /** 结束时间戳秒（次日 0 点） */
  endTs: number;
  /** 限定作者 username（空=全站） */
  user: string;
  /** 搜索词（按时间搜索恒空串） */
  search: string;
  /** 命中的记录（已按时间/分级过滤） */
  results: NormalizedVideo[];
  /** 进度文案 */
  message: string;
  /** 任务开始时间戳 ms */
  startedAt: number;
  /** 最近更新时间戳 ms */
  updatedAt: number;
}

/** json/search_cache.json 缓存对象。**getCache 读不到文件为 null**；runQueryLoop 每页/结束时 saveCache 写入，手动 import/save 也会写。 */
export interface SearchCache {
  results: NormalizedVideo[];
  /** 搜索起始日期（可空串） */
  startDate: string;
  /** 搜索结束日期（可空串） */
  endDate: string;
  /** normal/nsfw */
  contentFilter: string[];
  /** 最近查询/写入时间戳 ms */
  queryTime: number;
  /** 最近一次手动导入时间戳 ms（importCache 写入后出现） */
  importedAt?: number;
  /** 可选统计（导出 meta 用） */
  count?: number;
  /** 可选更新时间戳 ms（导出 meta 用） */
  updatedAt?: number;
}

/** search/export 的 JSONL 行：首行 meta（_/schema/kind/+缓存元信息），其余每行一个 NormalizedVideo 记录；键合并声明、全可空以覆盖两种行。 */
export interface SearchExportLine {
  /** meta 行标记 */
  _?: string;
  /** 2（meta 行） */
  schema?: number;
  /** search-records（meta 行） */
  kind?: string;
  startDate?: string;
  endDate?: string;
  contentFilter?: string[];
  queryTime?: number;
  count?: number;
  updatedAt?: number;
  id?: string;
  modId?: string;
  title?: string;
  name?: string;
  author?: string;
  user?: VideoUser;
  createdAt?: string;
  dateAdded?: number;
  rating?: string;
  isNsfw?: boolean;
  liked?: boolean;
  following?: boolean;
  authorId?: string;
  numLikes?: number;
  thumbnail?: string | number | Record<string, unknown> | null;
  file?: MediaFile;
  thumbnailUrl?: string;
}

/** index/export 的 JSONL 行：首行 meta {_:"meta",schema:2,shape:"flat"}，其后每行 {t:"video",k:id,v:IndexEntry}。 */
export interface IndexExportLine {
  /** meta（首行） */
  _?: string;
  /** 2（首行） */
  schema?: number;
  /** flat（首行） */
  shape?: string;
  /** 记录类型（video） */
  t?: string;
  /** 视频 id */
  k?: string;
  v?: IndexEntry;
}

/** 关注列表项（mapFollowRow 输出）。 */
export interface FollowUser {
  /** 用户 id */
  id: string;
  /** username */
  username: string;
  /** 显示名 */
  name: string;
  /** 恒 true */
  following: boolean;
  /** 关注时间（上游字段，可空串） */
  createdAt: string;
}

export interface FollowMe {
  id: string;
  username: string;
  name: string;
}

/** GET /api/following 的 200：成功带 count/me/following（all=1 与分页字段二选一出现）；**上游失败也是 HTTP 200 + ok:false+error**（路由 catch 不改成 4xx/5xx）。 */
export interface FollowingResponse {
  /** 成功 true / 失败 false */
  ok: boolean;
  /** 失败原因（ok:false 时） */
  error?: string;
  /** 关注总数 */
  count?: number;
  me?: FollowMe;
  following?: FollowUser[];
  /** 仅分页接口：当前页（0 起） */
  page?: number;
  /** 仅分页接口：每页条数（1..50） */
  limit?: number;
  /** 仅 all=1 增量同步：full/incr/incr-backfill/backfill/no-overlap 等 */
  synced?: string;
  /** 仅 all=1：本次新增数 */
  added?: number;
  /** 仅 all=1：本次翻页次数 */
  fetchedPages?: number;
}

/** liked-state 的 followed 元素。 */
export interface FollowedUser {
  /** 被关注用户 id */
  userId: string;
  /** username（可能空串） */
  username?: string;
  /** 本地记录时间戳 ms */
  ts?: number;
}

/** 下载任务项（makeTaskItem + 运行期字段）。**file 是相对路径（可能含「作者/文件名」目录层），savePath 由 downloadPath + 文件模板推出**；state 覆盖 10 种。 */
export interface TaskItem {
  /** 视频 id */
  id: string;
  /** 标题 */
  title: string;
  /** 作者显示名 */
  author: string;
  /** 作者 id */
  authorId: string;
  /** 相对下载根的文件路径（sanitize 后） */
  file: string;
  /** 视频页 URL */
  url: string;
  /** 落盘绝对路径 */
  savePath: string;
  /** pending/downloading/done/failed/error/skipped/paused/stopped/submitted/retry-wait */
  state: "pending" | "downloading" | "done" | "failed" | "error" | "skipped" | "paused" | "stopped" | "submitted" | "retry-wait";
  /** 进度百分比（0..100） */
  progress: number;
  /** 已下载字节 */
  doneBytes: number;
  /** 总字节（未知 0） */
  total: number;
  /** 重试次数 */
  retries: number;
  /** 错误/状态文案（成功为空串） */
  error: string;
  /** 上游 file id（可空串） */
  fileId: string;
  /** 上游封面字段透传 */
  thumbnail?: string | number | Record<string, unknown> | null;
  /** aria2 模式下的 gid（可空） */
  aria2Gid?: string;
  /** 作者别名（applyParsedName 后可能加） */
  alias?: string;
  /** 画质名（applyParsedName 后可能加） */
  quality?: string;
  /** 断点续传起点字节 */
  baseBytes?: number;
  /** 瞬时速度（字节/秒，采样后才加） */
  speed?: number;
  /** 内部：暂停/终止标记 paused/stopped */
  _halt?: string;
  /** 内部：速度采样时间戳 */
  _spT?: number;
  /** 内部：上次采样字节 */
  _spLast?: number;
}

/** 下载任务（getTask 输出）：**直接回整份 task（含 items 与 totalSpeed），不是只回摘要**。启动/导入接口不回 task，控制接口只回 status。 */
export interface TaskSummary {
  /** 任务状态：idle | running | paused */
  status: "idle" | "running" | "paused";
  items: TaskItem[];
  /** 下一个要处理的项下标 */
  idx: number;
  /** 已完成项数 */
  completed: number;
  /** 失败项数 */
  failed: number;
  /** 任务总字节（所有项 total 之和） */
  totalBytes: number;
  /** 已下载总字节 */
  doneBytes: number;
  /** 活跃下载项速度之和（getTask 计算） */
  totalSpeed: number;
  /** 下载后端（首次 startDownloadTask 后写入：direct/aria2） */
  backend?: string;
}

export interface TaskEnvelope {
  ok: true;
  task: TaskSummary;
}

export interface DownloadResponse {
  ok: true;
  /** 当前任务总项数（含历史项） */
  total: number;
  /** 本次新入队项数 */
  added: number;
  /** 本次重新入队（原非完成状态）项数 */
  resumed: number;
}

export interface ReceiveResponse {
  ok: true;
  total: number;
  added: number;
  resumed: number;
  /** 本次解析出的有效项数（items.length） */
  received: number;
}

export interface TaskStatusResponse {
  ok: true;
  /** 操作后的 task.status */
  status: "idle" | "running" | "paused";
}

export interface TaskCountResponse {
  ok: true;
  /** 重新入队的失败项数 */
  retried: number;
}

export interface TaskRemoveResponse {
  ok: true;
  /** 移除项数 */
  removed: number;
  /** 剩余项数 */
  remaining: number;
}

export interface RenamePlanItem {
  /** 视频 id */
  id: string;
  /** 源绝对路径 */
  from: string;
  /** 目标绝对路径 */
  to: string;
  /** 相对下载根 */
  fromName: string;
  /** 相对下载根 */
  toName: string;
  /** 目标已存在 */
  exists: boolean;
  /** 源文件名带 (N) 副本后缀 */
  copySuffix: boolean;
}

export interface RenameErrorItem {
  from: string;
  to: string;
  error: string;
  canForce: boolean;
}

export interface RenameRenamedItem {
  from: string;
  to: string;
  id: string;
  forced: boolean;
}

export interface RenameSkippedSample {
  from: string;
  reason: string;
  /** 有 id 时出现 */
  id?: string;
}

export interface RenameCollision {
  /** 相对目标名 */
  to: string;
  /** 撞车条数 */
  n: number;
  from: string[];
}

/** POST /api/rename-files 的 200：**只有 body.dryRun === false 才执行**，否则/缺省为预览（dryRun:true + plan…）。预览与执行返回字段不同；失败（未配置下载路径等）也是 200 {ok:false,error}。 */
export interface RenameResponse {
  ok: boolean;
  /** 失败（如未配置下载路径 / 指定 forceFrom 没有对应待改名文件） */
  error?: string;
  dryRun?: boolean;
  root?: string;
  template?: string;
  videoCount?: number;
  indexCount?: number;
  /** 待改名条数 */
  count?: number;
  /** 跳过条数 */
  skipped?: number;
  plan?: RenamePlanItem[];
  skippedSample?: RenameSkippedSample[];
  collisions?: RenameCollision[];
  collisionCount?: number;
  wouldLoseIfOverwrite?: number;
  /** 实际改名条数（dryRun=false） */
  renamed?: number;
  /** 失败条数 */
  failed?: number;
  items?: RenameRenamedItem[];
  errors?: RenameErrorItem[];
  videoCountBefore?: number;
  videoCountAfter?: number;
}

export interface IndexScanResponse {
  ok: true;
  filesRead: number;
  filesUsed: number;
  added: number;
  updated: number;
  /** 总表条数 */
  count: number;
}

export interface IndexImportResponse {
  ok: true;
  added: number;
  updated: number;
  /** 合并后总条数 */
  count: number;
}

/** checkLogin 结果形状（与 LoginResult 一致）。 */
export interface CheckLoginResponse {
  ok: boolean;
  loggedIn: boolean;
  error?: string;
  cfChallenge?: boolean;
  user?: string;
  userId?: string;
  username?: string;
  expiresAt?: number;
  remainingMs?: number;
  remainingDays?: number | null;
  warnLevel?: string;
  warnDays?: number;
}

export interface LastCheck {
  /** 检查时间戳 ms */
  time: number;
  /** skip / error / baseline / latest / available / applying / updated */
  result: string;
  /** 人读文案 */
  message: string;
  /** 远端最新 commit sha（有则出现） */
  latestSha?: string;
  /** 远端最新提交时间（有则出现） */
  latestCommitDate?: number;
}

/** 自动更新配置对外视图（独立 server/shared/update/auto-update-config.json；githubToken 被剥离，只给 hasGithubToken）。 */
export interface AutoUpdateConfig {
  enabled: boolean;
  /** watch / git / github */
  mode: "watch" | "git" | "github";
  /** 检查间隔秒 */
  interval: number;
  /** 是否已配 githubToken（明文永不回传） */
  hasGithubToken: boolean;
  /** GitHub owner/repo（仅配置文件里有，前端不能提交） */
  githubRepo?: string;
  /** GitHub 分支（可空） */
  githubBranch?: string;
}

export interface AutoUpdateStatus {
  /** 是否有监控在跑 */
  enabled: boolean;
  /** watch/git/github/none */
  mode: "watch" | "git" | "github" | "none";
  restarting: boolean;
  hasDebounce: boolean;
  lastSha: string;
  lastCommitDate: string;
  lastUpdatedAt: number;
  lastCheck: LastCheck | null;
}

/** GET/POST（以及任意方法，路由注册为 *）的状态。**authed 必须由服务端按会话算**；needsAuth 只表示已设密码。 */
export interface StatusResponse {
  ok: true;
  /** 尚未设密码 */
  needsSetup: boolean;
  /** **只=已设密码**，不是当前已登录 */
  needsAuth: boolean;
  /** 当前请求的会话是否有效（按 Authorization/Cookie 会话 token 判定） */
  authed: boolean;
  /** 本次请求 socket.localPort（不是配置旧值） */
  port: number;
  /** 进程启动至今秒数 */
  uptimeSec: number;
  /** package.json version（读不到为空串） */
  version: string;
}

// ─── 端点 200 响应 ───

/** POST /api/login → 200 */
export type ApiPostLoginResponse = {
  ok: true;
  /** 仅未设密码分支出现 true */
  noPassword?: boolean;
  /** 会话 token（同值写入 Set-Cookie） */
  token: string;
  /** 会话 cookie 名（iwara_session） */
  cookieName: string;
  /** 仅 noPassword 分支的提示文案 */
  message?: string;
};

/** POST /api/logout → 200 */
export type ApiPostLogoutResponse = {
  ok: true;
};

/** GET /api/status → 200 */
export type ApiGetStatusResponse = StatusResponse;

/** GET /api/video-state → 200 */
export type ApiGetVideoStateResponse = {
  /** true 正常/兜底；false 视频不存在 */
  ok: boolean;
  /** 失败原因/兜底时的上游错误 */
  error?: string;
  id?: string;
  liked?: boolean;
  following?: boolean;
  authorId?: string;
  author?: string;
  username?: string;
  title?: string;
  /** false=官方接口不可用，值来自本地兜底 */
  online?: boolean;
};

/** GET /api/index → 200 */
export type ApiGetIndexResponse = {
  ok: true;
  /** 视频数 */
  count: number;
  /** 键=视频 id → CatalogEntry（含 rel 目录） */
  videos: {
    [key: string]: CatalogEntry;
  };
};

/** GET /api/play-info → 200 */
export type ApiGetPlayInfoResponse = {
  ok: true;
  id: string;
  /** 本地存在且非空视频文件 */
  hasFile: boolean;
  /** 未下载完/正在增长 */
  partial: boolean;
  /** 雪碧图 VTT URL（无则空串） */
  thumbVtt: string;
  /** 作者显示名 */
  name: string;
  /** 作者 username */
  username: string;
  /** 头像相对路径（无则空串） */
  avatar: string;
  title: string;
  fileId: string;
  duration: number;
  tags: TagItem[];
  createdAt: string;
  /** 本地文件字节（无 0） */
  size: number;
  /** 预计总字节（hint.total 或 size） */
  expected: number;
  /** 扩展名小写（含点，无则空串） */
  ext: string;
};

/** POST /api/change-password → 200 */
export type ApiPostChangePasswordResponse = {
  ok: true;
};

/** POST /api/token → 200 */
export type ApiPostTokenResponse = {
  ok: true;
};

/** GET /api/aria2-device → 200 */
export type ApiGetAria2DeviceResponse = {
  ok: true;
  /** 是否同设备 */
  same: boolean;
  /** 实际检测路径 */
  path: string;
};

/** GET /api/settings → 200 */
export type ApiGetSettingsResponse = {
  ok: true;
  settings: PublicSettings;
};

/** POST /api/settings → 200 */
export type ApiPostSettingsResponse = {
  ok: true;
  settings: PublicSettings;
  /** iwaraCookie 提交的组合文本是否解析成功 */
  parsedFromText: boolean;
};

/** GET /api/account-check → 200 */
export type ApiGetAccountCheckResponse = {
  ok: boolean;
  /** 是否配置了 Cookie 或 Token */
  cookieSet: boolean;
  /** 是否真的调用过 checkLogin */
  checked: boolean;
  /** 未配置时的提示 */
  message?: string;
  cred: CredInfo;
  loggedIn?: boolean;
  error?: string;
  cfChallenge?: boolean;
  user?: string;
  userId?: string;
  username?: string;
  expiresAt?: number;
  remainingMs?: number;
  remainingDays?: number | null;
  warnLevel?: string;
  warnDays?: number;
};

/** GET /api/cred → 200 */
export type ApiGetCredResponse = {
  ok: true;
  /** Cookie 原文 */
  cookie: string;
  /** refresh_token 原文 */
  token: string;
  /** access_token 原文 */
  accessToken: string;
};

/** GET /api/following → 200 */
export type ApiGetFollowingResponse = FollowingResponse;

/** GET /api/videos → 200 */
export type ApiGetVideosResponse = {
  ok: boolean;
  error?: string;
  hint?: string;
  count?: number;
  page?: number;
  limit?: number;
  results?: ({
    id?: string;
    title?: string;
    user?: VideoUser;
    file?: MediaFile;
    thumbnail?: string | number | Record<string, unknown> | null;
    createdAt?: string;
    rating?: string;
    liked?: boolean;
    numLikes?: number;
    tags?: (string | Record<string, unknown>)[];
    isNsfw?: boolean;
    [key: string]: unknown;
  })[];
};

/** GET /api/video-info → 200 */
export type ApiGetVideoInfoResponse = {
  ok: boolean;
  error?: string;
  hint?: string;
  /** full | external */
  type?: string;
  id?: string;
  title?: string;
  author?: string;
  alias?: string;
  authorId?: string;
  uploadTime?: number;
  description?: string;
  private?: boolean;
  unlisted?: boolean;
  thumbnail?: string | number | Record<string, unknown> | null;
  file?: MediaFile;
  quality?: string;
  liked?: boolean;
  following?: boolean;
  downloadUrl?: string;
  embedUrl?: string;
  /** 上游原始视频对象（原样透传） */
  raw?: {
    [key: string]: unknown;
  };
};

/** GET /api/liked-state → 200 */
export type ApiGetLikedStateResponse = {
  ok: true;
  liked: string[];
  followed: FollowedUser[];
  /** 状态文件 mtimeMs（无 0） */
  mtime: number;
};

/** POST /api/like → 200 */
export type ApiPostLikeResponse = {
  ok: boolean;
  error?: string;
  /** 视频 id */
  id?: string;
};

/** DELETE /api/like → 200 */
export type ApiDeleteLikeResponse = {
  ok: boolean;
  error?: string;
  id?: string;
};

/** POST /api/follow → 200 */
export type ApiPostFollowResponse = {
  ok: boolean;
  error?: string;
  userId?: string;
};

/** DELETE /api/follow → 200 */
export type ApiDeleteFollowResponse = {
  ok: boolean;
  error?: string;
  /** 成功时回传 */
  userId?: string;
};

/** POST /api/search → 200 */
export type ApiPostSearchResponse = {
  ok: true;
  /** 固定 true */
  started: boolean;
  task: SearchTask;
};

/** GET /api/search-status → 200 */
export type ApiGetSearchStatusResponse = {
  ok: true;
  task: SearchTask | null;
};

/** POST /api/search/stop → 200 */
export type ApiPostSearchStopResponse = {
  ok: true;
};

/** GET /api/search/cache → 200 */
export type ApiGetSearchCacheResponse = {
  ok: true;
  cache: SearchCache | null;
};

/** POST /api/search/clear → 200 */
export type ApiPostSearchClearResponse = {
  ok: true;
};

/** POST /api/search/import → 200 */
export type ApiPostSearchImportResponse = {
  ok: boolean;
  added?: number;
  replaced?: number;
  total?: number;
  error?: string;
};

/** POST /api/search/save → 200 */
export type ApiPostSearchSaveResponse = {
  ok: true;
  /** 规范化后写入条数 */
  total: number;
};

/** GET /api/search/export → 200：ndjson 文本，逐行 JSON.parse 后为数组元素类型（响应本身不是 JSON 数组） */
export type ApiGetSearchExportResponse = SearchExportLine[];

/** POST /api/data/import → 200 */
export type ApiPostDataImportResponse = {
  ok: true;
  restored: string[];
  skipped: string[];
  /** 导入后强制 checkLogin 的结果 */
  login: LoginResult;
};

/** GET /api/index/export → 200：ndjson 文本，逐行 JSON.parse 后为数组元素类型（响应本身不是 JSON 数组） */
export type ApiGetIndexExportResponse = IndexExportLine[];

/** POST /api/index/import → 200 */
export type ApiPostIndexImportResponse = IndexImportResponse;

/** POST /api/index/scan → 200 */
export type ApiPostIndexScanResponse = IndexScanResponse;

/** GET /api/browse → 200 */
export type ApiGetBrowseResponse = {
  ok: true;
  /** 实际浏览目录 */
  path: string;
  parent: string | null;
  dirs: string[];
};

/** GET /api/task → 200 */
export type ApiGetTaskResponse = TaskEnvelope;

/** POST /api/download → 200 */
export type ApiPostDownloadResponse = DownloadResponse;

/** POST /api/receive → 200 */
export type ApiPostReceiveResponse = ReceiveResponse;

/** POST /api/task/pause → 200 */
export type ApiPostTaskPauseResponse = TaskStatusResponse;

/** POST /api/task/resume → 200 */
export type ApiPostTaskResumeResponse = TaskStatusResponse;

/** POST /api/task/stop → 200 */
export type ApiPostTaskStopResponse = TaskStatusResponse;

/** POST /api/task/retry → 200 */
export type ApiPostTaskRetryResponse = TaskCountResponse;

/** POST /api/task/remove-completed → 200 */
export type ApiPostTaskRemoveCompletedResponse = TaskRemoveResponse;

/** POST /api/task/clear-failed → 200 */
export type ApiPostTaskClearFailedResponse = TaskRemoveResponse;

/** POST /api/task/remove-item → 200 */
export type ApiPostTaskRemoveItemResponse = TaskRemoveResponse;

/** POST /api/rename-files → 200 */
export type ApiPostRenameFilesResponse = RenameResponse;

/** GET /api/auto-update/status → 200 */
export type ApiGetAutoUpdateStatusResponse = {
  ok: true;
  config: AutoUpdateConfig;
  status: AutoUpdateStatus;
};

/** POST /api/auto-update/config → 200 */
export type ApiPostAutoUpdateConfigResponse = {
  ok: true;
  autoUpdate: AutoUpdateConfig;
};

/** POST /api/auto-update/check → 200 */
export type ApiPostAutoUpdateCheckResponse = {
  ok: true;
  check: LastCheck | null;
};

/** POST /api/auto-update/apply → 200 */
export type ApiPostAutoUpdateApplyResponse = {
  ok: true;
  check: LastCheck | null;
};

/** POST /api/auto-update/restart → 200 */
export type ApiPostAutoUpdateRestartResponse = {
  ok: true;
  /** 固定提示 */
  message: string;
};

// ─── 路由表（供 web 端 api() 泛型收窄；非 JSON 响应端点不入表） ───
export interface ApiRoutes {
  "/api/login": {
    POST: ApiPostLoginResponse;
  };
  "/api/logout": {
    POST: ApiPostLogoutResponse;
  };
  "/api/status": {
    GET: ApiGetStatusResponse;
  };
  "/api/video-state": {
    GET: ApiGetVideoStateResponse;
  };
  "/api/index": {
    GET: ApiGetIndexResponse;
  };
  "/api/play-info": {
    GET: ApiGetPlayInfoResponse;
  };
  "/api/change-password": {
    POST: ApiPostChangePasswordResponse;
  };
  "/api/token": {
    POST: ApiPostTokenResponse;
  };
  "/api/aria2-device": {
    GET: ApiGetAria2DeviceResponse;
  };
  "/api/settings": {
    GET: ApiGetSettingsResponse;
    POST: ApiPostSettingsResponse;
  };
  "/api/account-check": {
    GET: ApiGetAccountCheckResponse;
  };
  "/api/cred": {
    GET: ApiGetCredResponse;
  };
  "/api/following": {
    GET: ApiGetFollowingResponse;
  };
  "/api/videos": {
    GET: ApiGetVideosResponse;
  };
  "/api/video-info": {
    GET: ApiGetVideoInfoResponse;
  };
  "/api/liked-state": {
    GET: ApiGetLikedStateResponse;
  };
  "/api/like": {
    POST: ApiPostLikeResponse;
    DELETE: ApiDeleteLikeResponse;
  };
  "/api/follow": {
    POST: ApiPostFollowResponse;
    DELETE: ApiDeleteFollowResponse;
  };
  "/api/search": {
    POST: ApiPostSearchResponse;
  };
  "/api/search-status": {
    GET: ApiGetSearchStatusResponse;
  };
  "/api/search/stop": {
    POST: ApiPostSearchStopResponse;
  };
  "/api/search/cache": {
    GET: ApiGetSearchCacheResponse;
  };
  "/api/search/clear": {
    POST: ApiPostSearchClearResponse;
  };
  "/api/search/import": {
    POST: ApiPostSearchImportResponse;
  };
  "/api/search/save": {
    POST: ApiPostSearchSaveResponse;
  };
  "/api/data/import": {
    POST: ApiPostDataImportResponse;
  };
  "/api/index/import": {
    POST: ApiPostIndexImportResponse;
  };
  "/api/index/scan": {
    POST: ApiPostIndexScanResponse;
  };
  "/api/browse": {
    GET: ApiGetBrowseResponse;
  };
  "/api/task": {
    GET: ApiGetTaskResponse;
  };
  "/api/download": {
    POST: ApiPostDownloadResponse;
  };
  "/api/receive": {
    POST: ApiPostReceiveResponse;
  };
  "/api/task/pause": {
    POST: ApiPostTaskPauseResponse;
  };
  "/api/task/resume": {
    POST: ApiPostTaskResumeResponse;
  };
  "/api/task/stop": {
    POST: ApiPostTaskStopResponse;
  };
  "/api/task/retry": {
    POST: ApiPostTaskRetryResponse;
  };
  "/api/task/remove-completed": {
    POST: ApiPostTaskRemoveCompletedResponse;
  };
  "/api/task/clear-failed": {
    POST: ApiPostTaskClearFailedResponse;
  };
  "/api/task/remove-item": {
    POST: ApiPostTaskRemoveItemResponse;
  };
  "/api/rename-files": {
    POST: ApiPostRenameFilesResponse;
  };
  "/api/auto-update/status": {
    GET: ApiGetAutoUpdateStatusResponse;
  };
  "/api/auto-update/config": {
    POST: ApiPostAutoUpdateConfigResponse;
  };
  "/api/auto-update/check": {
    POST: ApiPostAutoUpdateCheckResponse;
  };
  "/api/auto-update/apply": {
    POST: ApiPostAutoUpdateApplyResponse;
  };
  "/api/auto-update/restart": {
    POST: ApiPostAutoUpdateRestartResponse;
  };
}

// 以上：$defs 39 个 + 端点 200 响应 50 个 + 路由 45 条
