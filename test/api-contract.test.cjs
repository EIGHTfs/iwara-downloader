// ============================================================
// test/api-contract.test.cjs —— iwara API 契约门禁（阶段 3）
//
// 三件事（缺一不可）：
//   1. 契约自检：shared/api-contract.json 结构合法；契约端点 ↔ 真实注册路由表双向相等
//      （含 method 规范化：["GET","HEAD"]→GET、通配 "*"→GET、正则 /^\/avatar\//→/avatar/:uuid/:uuid.jpg），
//      并校验 publicRoutes↔auth=public、routes↔auth=login；
//   2. 真实 handler 响应校验：通过真实 route 注册函数把 server/features 全部 handler 装进注册表，
//      用 mock req/res 逐个调用，真实响应比对契约（未声明状态码/未声明字段/缺 required/类型/enum/nullable 不符都失败）；
//   3. 覆盖门禁：契约声明过的 57 个端点必须全部被本测试实际打到（neverExercised 即失败）。
//
// 自证：故意造漂移样本（字段改名/多必填/缺必填/错类型/错枚举）必须被校验器判失败；覆盖门禁抽掉一个端点必须报缺。
//
// 隔离：DATA_DIR 指向临时沙箱 + fs 路径重定向（json/、avatar/、server/config.json、auto-update 配置/状态），
// 不碰真实 json/config；网络/重活全部打桩（iwaraApi / autoUpdate / downloader.startDownloadTask|resumeTask /
// thumbCache.prefetchOfficialFromList / deviceCheck / fflate 走 DATA_BACKUP_FORCE_JS=1），只调用真实路由 handler。
// ============================================================
"use strict";

const { makeLog, loggedTest } = require("./helpers/test-log.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after } = require("node:test");
const { Writable } = require("node:stream");

const log = makeLog("api-contract");
const ROOT = path.join(__dirname, "..");
const CONTRACT_PATH = path.join(ROOT, "shared", "api-contract.json");
const contract = JSON.parse(fs.readFileSync(CONTRACT_PATH, "utf8"));
const contractDefs = contract.$defs || {};
const contractEndpoints = contract.endpoints || {};
const contractKeys = Object.keys(contractEndpoints);
const SESSION_COOKIE_NAME = "iwara_session";

// ───────────────────────── 临时沙箱与 fs 重定向 ─────────────────────────
const TMP_BASE = process.platform === "win32" ? os.tmpdir() : "/tmp";
const SANDBOX = fs.mkdtempSync(path.join(TMP_BASE, "iwara-contract-"));
const SANDBOX_JSON = path.join(SANDBOX, "json");
const SANDBOX_AVATAR = path.join(SANDBOX, "avatar");
const SANDBOX_SERVER = path.join(SANDBOX, "server");
const SANDBOX_UPDATES = path.join(SANDBOX, "update");
const SANDBOX_VIDEOS = path.join(SANDBOX, "videos");
const SANDBOX_BROWSE = path.join(SANDBOX, "browse");
const SANDBOX_THUMBS = path.join(SANDBOX_SERVER, "thumbs");
const REPO_JSON_DIR = path.join(ROOT, "json");
const REPO_AVATAR_DIR = path.join(ROOT, "avatar");
const REPO_CONFIG_FILE = path.join(ROOT, "server", "config.json");
const REPO_AUTO_UPDATE_FILE = path.join(ROOT, "server", "shared", "update", "auto-update-config.json");
const REPO_AUTO_UPDATE_STATE_FILE = path.join(ROOT, ".auto-update-state.json");
const SANDBOX_AUTO_UPDATE_FILE = path.join(SANDBOX_UPDATES, "auto-update-config.json");
const SANDBOX_AUTO_UPDATE_STATE_FILE = path.join(SANDBOX, ".auto-update-state.json");
const VIDEO_ID = "vid1";
const AVATAR_UUID = "11111111-1111-1111-1111-111111111111";

function writeSandboxFile(relativePath, content) {
  const target = path.join(SANDBOX, relativePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
  return target;
}

const JPEG_BYTES = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 7)]);
writeSandboxFile("server/config.json", "{}");
writeSandboxFile(`avatar/${AVATAR_UUID}/${AVATAR_UUID}.jpg`, JPEG_BYTES);
writeSandboxFile("videos/video_[vid1].mp4", Buffer.alloc(40, 1));
writeSandboxFile("videos/video_[vid1].json", JSON.stringify({
  vid1: { name: "作者", username: "author", title: "标题", fileId: "f1", duration: 12, tags: ["tag1"], createdAt: "2025-01-01T00:00:00Z" },
}));
writeSandboxFile("browse/sub/keep.txt", "x");
writeSandboxFile("browse/readme.txt", "not a directory");
writeSandboxFile("server/thumbs/vid1.jpg", JPEG_BYTES);
writeSandboxFile("server/thumbs/vid1-thumb.jpg", JPEG_BYTES);
writeSandboxFile("server/thumbs/vid1-thumb.vtt", "WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nx\n");

// 环境变量必须在 require server 模块之前设置（config/json-dir/task 文件路径在 require 时解析）
process.env.DATA_DIR = SANDBOX_SERVER;
process.env.AUTO_UPDATE_CONFIG_FILE = SANDBOX_AUTO_UPDATE_FILE;
process.env.DATA_BACKUP_FORCE_JS = "1"; // 走 fflate 纯 JS zip，不依赖系统 zip/unzip

const originalFs = new Map();
function mapReadPath(value) {
  if (typeof value !== "string") return value;
  if (!path.isAbsolute(value)) return value;
  const resolved = path.resolve(value);
  const redirectDir = (fromDir, toDir) => {
    if (resolved === fromDir || resolved.startsWith(fromDir + path.sep)) return path.join(toDir, path.relative(fromDir, resolved));
    return null;
  };
  return redirectDir(REPO_JSON_DIR, SANDBOX_JSON)
    || redirectDir(REPO_AVATAR_DIR, SANDBOX_AVATAR)
    || (resolved === REPO_CONFIG_FILE ? path.join(SANDBOX_SERVER, "config.json") : null)
    || (resolved === REPO_AUTO_UPDATE_FILE ? SANDBOX_AUTO_UPDATE_FILE : null)
    || (resolved === REPO_AUTO_UPDATE_STATE_FILE ? SANDBOX_AUTO_UPDATE_STATE_FILE : null)
    || value;
}
function mapWritePath(value) {
  const mapped = mapReadPath(value);
  if (typeof mapped !== "string") return mapped;
  const resolved = path.resolve(mapped);
  // 测试日志目录是测试框架的正常产物，不属于运行时数据，放行写真实 logs/
  const testLogsDir = path.join(ROOT, "test", "logs");
  if (resolved === testLogsDir || resolved.startsWith(testLogsDir + path.sep)) return mapped;
  if (resolved === ROOT || resolved.startsWith(ROOT + path.sep)) return path.join(SANDBOX, "repowrites", path.relative(ROOT, resolved));
  return mapped;
}
const fsPromises = fs.promises;
function patchFsFunction(target, name, mapArgs) {
  const original = target[name];
  if (typeof original !== "function") return;
  const key = target === fsPromises ? `promises.${name}` : name;
  originalFs.set(key, { target, name, original });
  target[name] = function patched(...args) {
    return original.apply(target, mapArgs(args, mapReadPath, mapWritePath));
  };
}
for (const name of ["existsSync", "readFileSync", "readdirSync", "statSync", "lstatSync", "accessSync", "createReadStream", "openSync", "realpathSync", "readlinkSync"]) {
  patchFsFunction(fs, name, (args, mapRead) => { const next = args.slice(); next[0] = mapRead(next[0]); return next; });
}
for (const name of ["writeFileSync", "appendFileSync", "mkdirSync", "unlinkSync", "rmSync", "createWriteStream", "rmdirSync"]) {
  patchFsFunction(fs, name, (args, _mapRead, mapWrite) => { const next = args.slice(); next[0] = mapWrite(next[0]); return next; });
}
patchFsFunction(fs, "renameSync", (args, _mapRead, mapWrite) => { const next = args.slice(); next[0] = mapWrite(next[0]); next[1] = mapWrite(next[1]); return next; });
patchFsFunction(fs, "copyFileSync", (args, mapRead, mapWrite) => { const next = args.slice(); next[0] = mapRead(next[0]); next[1] = mapWrite(next[1]); return next; });
for (const name of ["readFile", "readdir", "stat", "lstat", "access"]) {
  patchFsFunction(fsPromises, name, (args, mapRead) => { const next = args.slice(); next[0] = mapRead(next[0]); return next; });
}
for (const name of ["writeFile", "mkdir", "rm", "unlink"]) {
  patchFsFunction(fsPromises, name, (args, _mapRead, mapWrite) => { const next = args.slice(); next[0] = mapWrite(next[0]); return next; });
}
patchFsFunction(fsPromises, "rename", (args, _mapRead, mapWrite) => { const next = args.slice(); next[0] = mapWrite(next[0]); next[1] = mapWrite(next[1]); return next; });
patchFsFunction(fsPromises, "copyFile", (args, mapRead, mapWrite) => { const next = args.slice(); next[0] = mapRead(next[0]); next[1] = mapWrite(next[1]); return next; });

// ───────────────────────── 加载真实模块与路由注册 ─────────────────────────
const cfg = require(path.join(ROOT, "server", "config.js"));
const auth = require(path.join(ROOT, "server", "shared", "auth", "auth.js"));
auth.init({ sessionFile: path.join(SANDBOX_JSON, "sessions.json"), cookieName: SESSION_COOKIE_NAME, fallbackHours: cfg.readConfig().sessionHours || 72 });
const iwaraApi = require(path.join(ROOT, "server", "features", "iwara-api", "iwara-api.js"));
const downloader = require(path.join(ROOT, "server", "features", "download", "downloader.js"));
const search = require(path.join(ROOT, "server", "features", "search", "search-cache.js"));
const searchDateRange = require(path.join(ROOT, "server", "shared", "search", "search-date-range.cjs"));
const dataBackup = require(path.join(ROOT, "server", "shared", "store", "data-backup.js")).createBackup({
  appName: "iwara-downloader-server",
  appRoot: ROOT,
  toolDir: path.join(ROOT, "tool", "bin"),
});
const autoUpdate = require(path.join(ROOT, "server", "shared", "update", "index.js"));
const videoIndex = require(path.join(ROOT, "server", "features", "videoindex", "video-index.js"));
const renameFiles = require(path.join(ROOT, "server", "features", "rename", "rename-files.js"));
const deviceCheck = require(path.join(ROOT, "server", "features", "download", "device-check.js"));
const thumbCache = require(path.join(ROOT, "server", "features", "play", "thumb-cache.cjs"));
const profileIndex = require(path.join(ROOT, "server", "features", "profile", "profile-index.js"));
const likeState = require(path.join(ROOT, "server", "features", "like", "like-state.js"));
const { sendJson, readBody, parseCredentialText } = require(path.join(ROOT, "server", "shared", "infra", "http-utils.js"));
const { isDeniedBrowseDir, isSystemJunkName } = require(path.join(ROOT, "server", "shared", "infra", "path-safe.js"));
const { createRegistry } = require(path.join(ROOT, "server", "shared", "framework", "route-registry.js"));

// ───────────────────────── 外部网络/重活打桩（只替外部副作用，不改路由逻辑） ─────────────────────────
const loginFixture = {
  ok: true, loggedIn: true, user: "Tester", userId: "u1", username: "tester",
  expiresAt: Date.now() + 86400000, remainingMs: 86400000, remainingDays: 1, warnLevel: "warn", warnDays: 7,
};
const videoFixture = (() => ({
  id: VIDEO_ID, title: "标题", user: { id: "u1", username: "author", name: "作者", following: false },
  file: { id: "f1", name: "v.mp4", size: 100 }, thumbnail: 0, createdAt: "2025-01-01T00:00:00Z",
  rating: "general", liked: false, numLikes: 3, tags: ["tag1"], isNsfw: false,
}))();
let stubMode = { getVideoState: "ok", listVideos: "ok", listFollowing: "ok" };
iwaraApi.checkLogin = async () => Object.assign({}, loginFixture);
iwaraApi.listFollowing = async () => ({
  me: { id: "u1", username: "tester", name: "Tester" },
  following: [{ id: "u2", username: "b", name: "B", following: true, createdAt: "2025-01-01" }],
  count: 1, synced: "full", added: 1, fetchedPages: 1,
});
iwaraApi.listFollowingPage = async () => {
  if (stubMode.listFollowing === "throw") throw new Error("模拟上游失败");
  return {
    me: { id: "u1", username: "tester", name: "Tester" },
    following: [{ id: "u2", username: "b", name: "B", following: true, createdAt: "2025-01-01" }],
    count: 1, page: 0, limit: 50,
  };
};
iwaraApi.getVideoState = async (id) => {
  if (stubMode.getVideoState === "throw") throw new Error("模拟上游失败");
  if (stubMode.getVideoState === "null") return null;
  return { id, liked: false, following: false, authorId: "u1", author: "作者", username: "author", title: "标题", online: true };
};
iwaraApi.likeVideo = async () => {};
iwaraApi.unlikeVideo = async () => {};
iwaraApi.followUser = async () => {};
iwaraApi.unfollowUser = async () => {};
iwaraApi.listVideos = async () => {
  if (stubMode.listVideos === "throw") { const error = new Error("CF_CHALLENGE"); error.code = "CF_CHALLENGE"; throw error; }
  return { results: [videoFixture], count: 1, page: 0, limit: 20, hasNext: false };
};
iwaraApi.getVideoInfo = async (id) => ({
  type: "full", id, title: "标题", author: "author", alias: "作者", authorId: "u1",
  uploadTime: 1700000000000, description: "desc", private: false, unlisted: false, thumbnail: 0,
  file: { id: "f1", name: "v.mp4", size: 100 }, quality: "Source", liked: false, following: false,
  downloadUrl: "https://cdn.example/x.mp4", raw: { id },
});
iwaraApi.getUserProfile = async (username) => ({ id: "u1", username: String(username), name: "作者", avatar: null });
iwaraApi.listLikedAll = async () => ({ total: 0, ids: [], pages: 0 });
iwaraApi.syncFollowedAll = async () => ({ total: 0, count: 0, pages: 0 });
iwaraApi.getXVersion = async () => ({});
iwaraApi.thumbnailUrl = (video) => (video && video.file ? "https://i.example/" + video.file.id : "");

let currentLastCheck = null;
autoUpdate.getStatus = () => ({
  enabled: false, mode: "none", restarting: false, hasDebounce: false,
  lastSha: "", lastCommitDate: "", lastUpdatedAt: 0, lastCheck: currentLastCheck,
});
autoUpdate.checkGitHubUpdate = async () => null;
autoUpdate.applyPendingUpdate = async () => null;
autoUpdate.scheduleRestart = () => {};
autoUpdate.stop = () => {};
autoUpdate.start = () => {};
deviceCheck.aria2SameDevice = async () => true;
thumbCache.prefetchOfficialFromList = () => {};
thumbCache.saveOfficialThumb = async () => null;
downloader.startDownloadTask = async (items) => ({ ok: true, total: items.length, added: items.length, resumed: 0 });
downloader.resumeTask = async () => "running";

// 与 server/app.js 的 api 注入对齐（路由模块通过 api 拿依赖；app.js 不便直接 require——require 即起服务）
const registry = createRegistry();
// 用真实模块（server/features/settings/public-settings.js），不再在测试里复制一份实现（复制品会与真实实现不同步）
const { publicSettings } = require(path.join(ROOT, "server", "features", "settings", "public-settings.js"));
function requireAuth(req) {
  const config = cfg.readConfig();
  if (!config.passwordHash) return true;
  return auth.isValidSession(auth.extractToken(req));
}
function playHint(id) {
  const item = ((downloader.getTask().items || []).find((entry) => entry.id === id)) || {};
  return { savePath: item.savePath || "", expected: item.total || 0, title: item.title || "", author: item.author || "", file: item.file || "" };
}
function streamLocalVideo() {
  throw new Error("契约门禁不测试 /api/play 的 200 流分支（二进制视频流）");
}
const api = {
  route: registry.route,
  routePublic: registry.routePublic,
  sendJson, readBody, parseCredentialText,
  setSessionCookie: auth.setSessionCookie,
  clearSessionCookie: auth.clearSessionCookie,
  requireAuth, publicSettings, streamLocalVideo, playHint, serveStatic: () => {},
  cfg, auth, iwaraApi, downloader, search, searchDateRange, dataBackup, autoUpdate,
  videoIndex, renameFiles, deviceCheck, thumbCache, profileIndex, likeState,
  fs, path, os, isDeniedBrowseDir, isSystemJunkName,
};
const routeModules = [
  "server/shared/framework/routes-auth.js", "server/features/auth/auth.js", "server/features/settings/settings.js", "server/features/account/account.js",
  "server/features/videos/videos.js", "server/features/like/like.js", "server/features/search/search.js", "server/features/backup/data.js",
  "server/features/videoindex/index.js", "server/features/browse/browse.js", "server/features/play/play.js", "server/features/download/download.js",
  "server/features/rename/rename.js", "server/features/update/auto-update.js",
];
for (const modulePath of routeModules) require(path.join(ROOT, modulePath))(api);

// ───────────────────────── req/res mock 与调用器 ─────────────────────────
function makeResponseMock() {
  const chunks = [];
  let resolveEnded;
  const response = new Writable({
    write(chunk, _encoding, callback) { chunks.push(Buffer.from(chunk)); callback(); },
  });
  response.statusCode = 200;
  response.headers = {};
  response.body = null;
  response.ended = new Promise((resolve) => { resolveEnded = resolve; });
  response.writeHead = function writeHead(statusCode, headers) {
    this.statusCode = statusCode;
    if (headers) for (const [key, value] of Object.entries(headers)) this.headers[key.toLowerCase()] = value;
    return this;
  };
  response.setHeader = function setHeader(name, value) { this.headers[String(name).toLowerCase()] = value; return this; };
  response.getHeader = function getHeader(name) { return this.headers[String(name).toLowerCase()]; };
  const nativeEnd = response.end.bind(response);
  response.end = function end(chunk, encoding, callback) {
    if (typeof chunk === "function") { callback = chunk; chunk = undefined; encoding = undefined; }
    else if (typeof encoding === "function") { callback = encoding; encoding = undefined; }
    if (chunk !== undefined && chunk !== null) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), typeof encoding === "string" ? encoding : "utf8"));
    }
    if (!response.finished) { response.finished = true; response.body = Buffer.concat(chunks); resolveEnded(); }
    if (typeof callback === "function") nativeEnd(callback); else nativeEnd();
    return this;
  };
  return response;
}
function makeRequestMock(method, body, headers) {
  const request = { method, headers: headers || {}, socket: { localPort: 8643 } };
  if (method !== "GET" && method !== "HEAD") request._bodyCache = body === undefined ? {} : body;
  return request;
}

/** 真实注册路由调用（按 app.js 的匹配顺序；handler 异常按 app.js 外层 catch 合成 500 JSON） */
async function invokeRoute(publicRoute, method, pathname, options = {}) {
  const url = new URL("http://localhost" + pathname + (options.query ? "?" + new URLSearchParams(options.query) : ""));
  const parsed = { pathname: url.pathname, query: Object.fromEntries(url.searchParams.entries()) };
  const match = publicRoute ? registry.matchPublic(method, url.pathname) : registry.match(method, url.pathname);
  if (!match) throw new Error(`路由表未匹配 ${method} ${pathname}`);
  const request = makeRequestMock(method, options.body, options.headers);
  const response = makeResponseMock();
  let timer = null;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("handler 超时未结束（5s）")), 5000); });
  try {
    try {
      await match(request, response, parsed);
    } catch (error) {
      if (!response.finished) {
        response.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        response.end(JSON.stringify({ ok: false, error: String(error && error.message || error) }));
      }
    }
    await Promise.race([response.ended, timeout]);
    return response;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// ───────────────────────── 契约校验器（JSON Schema 子集） ─────────────────────────
function jsTypeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}
function validateSchema(schema, value, pointer, errors, seenDepth = 0) {
  if (errors.length > 80 || seenDepth > 30) return;
  if (!schema || typeof schema !== "object") { errors.push(`${pointer}: 契约 schema 非对象`); return; }
  if (schema.nullable === true && value === null) return;
  if (schema.$ref) {
    const refName = String(schema.$ref).replace(/^#\/\$defs\//, "");
    const target = contractDefs[refName];
    if (!target) { errors.push(`${pointer}: 未知 $ref ${schema.$ref}`); return; }
    validateSchema(target, value, pointer, errors, seenDepth + 1);
    return;
  }
  if (value === null) { errors.push(`${pointer}: 值为 null，但契约未声明 nullable`); return; }
  const declaredTypes = schema.type
    ? (Array.isArray(schema.type) ? schema.type : [schema.type])
    : (schema.properties || schema.additionalProperties !== undefined ? ["object"] : null);
  if (declaredTypes && !declaredTypes.some((typeName) => jsTypeOf(value) === typeName)) {
    errors.push(`${pointer}: 期望类型 ${declaredTypes.join("|")}，实际 ${jsTypeOf(value)}（${JSON.stringify(value).slice(0, 80)}）`);
    return;
  }
  if (Array.isArray(schema.enum) && !schema.enum.some((allowed) => Object.is(allowed, value))) {
    errors.push(`${pointer}: 值 ${JSON.stringify(value)} 不在 enum [${schema.enum.map((x) => JSON.stringify(x)).join(", ")}] 中`);
    return;
  }
  if (jsTypeOf(value) === "object") {
    const properties = schema.properties || {};
    for (const requiredKey of schema.required || []) {
      if (!Object.prototype.hasOwnProperty.call(value, requiredKey)) errors.push(`${pointer}: 缺少必填字段 ${requiredKey}`);
    }
    for (const key of Object.keys(value)) {
      const childPointer = `${pointer}.${key}`;
      if (Object.prototype.hasOwnProperty.call(properties, key)) validateSchema(properties[key], value[key], childPointer, errors, seenDepth + 1);
      else if (schema.additionalProperties === true) { /* 显式开放对象 */ }
      else if (schema.additionalProperties && typeof schema.additionalProperties === "object") validateSchema(schema.additionalProperties, value[key], childPointer, errors, seenDepth + 1);
      else errors.push(`${childPointer}: 未在契约声明的字段（闭集对象不允许额外字段）`);
    }
  } else if (jsTypeOf(value) === "array") {
    if (schema.items && typeof schema.items === "object") value.forEach((item, index) => validateSchema(schema.items, item, `${pointer}[${index}]`, errors, seenDepth + 1));
  }
}
function contentTypeMatches(actualHeader, expected) {
  const normalize = (text) => String(text || "").split(";")[0].trim().toLowerCase();
  const actual = normalize(actualHeader);
  const expectedList = Array.isArray(expected) ? expected : [expected];
  return expectedList.some((item) => {
    const candidate = normalize(item);
    if (candidate.endsWith("/*")) return actual.startsWith(candidate.slice(0, -1));
    return actual === candidate;
  });
}

const exercisedEndpoints = new Set();
const contractFailures = [];
function recordFailure(message) { contractFailures.push(message); }

/** 契约端点 key 规范化（与路由表规范化同一规则；路径别名：正则头像路由） */
function contractKeyFor(method, pathname) {
  if (pathname.startsWith("/avatar/")) return "GET /avatar/:uuid/:uuid.jpg";
  return `${method} ${pathname}`;
}

function verifyResponse(endpointKey, response) {
  exercisedEndpoints.add(endpointKey);
  const endpoint = contractEndpoints[endpointKey];
  if (!endpoint) { recordFailure(`${endpointKey}: 契约里没有该端点`); return undefined; }
  const statusKey = String(response.statusCode);
  const responseSchema = endpoint.responses && endpoint.responses[statusKey];
  if (!responseSchema) {
    recordFailure(`${endpointKey}: 返回了契约未声明的状态码 ${statusKey}（body=${response.body.toString("utf8").slice(0, 200)}）`);
    return undefined;
  }
  if (responseSchema.contentType !== undefined) {
    const actualType = response.headers["content-type"];
    if (!contentTypeMatches(actualType, responseSchema.contentType)) {
      recordFailure(`${endpointKey} ${statusKey}: Content-Type 期望 ${JSON.stringify(responseSchema.contentType)}，实际 ${JSON.stringify(actualType)}`);
    }
  }
  const bodyText = response.body.toString("utf8");
  if (responseSchema.type === "binary" || responseSchema.type === "text") return bodyText;
  if (responseSchema.type === "ndjson") {
    const lines = bodyText.split(/\r?\n/).filter((line) => line.trim() !== "");
    const parsedLines = [];
    for (const [index, line] of lines.entries()) {
      let parsedLine;
      try { parsedLine = JSON.parse(line); } catch (error) { recordFailure(`${endpointKey} ${statusKey}: ndjson 第 ${index + 1} 行不是合法 JSON：${error.message}`); continue; }
      const errors = [];
      if (responseSchema.lines) validateSchema(responseSchema.lines, parsedLine, `$[line ${index + 1}]`, errors);
      if (errors.length) recordFailure(`${endpointKey} ${statusKey}: ndjson 第 ${index + 1} 行不符：\n  - ${errors.join("\n  - ")}`);
      parsedLines.push(parsedLine);
    }
    return parsedLines;
  }
  let parsedBody;
  try { parsedBody = JSON.parse(bodyText); }
  catch (error) { recordFailure(`${endpointKey} ${statusKey}: 响应不是 JSON（${error.message}）：${bodyText.slice(0, 200)}`); return undefined; }
  const errors = [];
  validateSchema(responseSchema, parsedBody, "$", errors);
  if (errors.length) recordFailure(`${endpointKey} ${statusKey}: 与契约不符：\n  - ${errors.join("\n  - ")}`);
  return parsedBody;
}

async function callEndpoint(label, publicRoute, method, pathname, options = {}, expectedStatus = 200, contractKeyOverride = "") {
  let response;
  try {
    response = await invokeRoute(publicRoute, method, pathname, options);
  } catch (error) {
    recordFailure(`[${label}] 调用 ${method} ${pathname} 抛错：${error.message}`);
    return null;
  }
  if (response.statusCode !== expectedStatus) {
    recordFailure(`[${label}] ${method} ${pathname} 期望 HTTP ${expectedStatus}，实际 ${response.statusCode}（body=${response.body.toString("utf8").slice(0, 300)}）`);
  }
  const endpointKey = contractKeyOverride || contractKeyFor(method, pathname);
  const parsed = verifyResponse(endpointKey, response);
  log.info(`${label}: ${method} ${pathname} → ${response.statusCode}，失败累计 ${contractFailures.length}`);
  return { response, parsed };
}

// ───────────────────────── 契约自检工具 ─────────────────────────
const ALLOWED_SCHEMA_KEYS = new Set([
  "type", "properties", "required", "items", "enum", "$ref", "nullable", "description", "additionalProperties", "contentType", "lines",
]);
const ALLOWED_TYPES = new Set(["string", "number", "boolean", "object", "array", "null", "binary", "text", "ndjson", "empty"]);
function checkSchemaShape(schema, where, problems) {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) { problems.push(`${where}: schema 必须是对象`); return; }
  for (const key of Object.keys(schema)) if (!ALLOWED_SCHEMA_KEYS.has(key)) problems.push(`${where}: 不支持的 schema 关键字 ${key}`);
  if (schema.$ref !== undefined) {
    if (typeof schema.$ref !== "string" || !schema.$ref.startsWith("#/$defs/")) problems.push(`${where}: $ref 非法 ${schema.$ref}`);
    else if (!contractDefs[schema.$ref.slice("#/$defs/".length)]) problems.push(`${where}: $ref 指向不存在的 $defs ${schema.$ref}`);
  }
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    for (const typeName of types) if (!ALLOWED_TYPES.has(typeName)) problems.push(`${where}: 未知 type ${typeName}`);
  }
  if (schema.enum !== undefined && (!Array.isArray(schema.enum) || schema.enum.length === 0)) problems.push(`${where}: enum 必须是非空数组`);
  if (schema.required !== undefined) {
    if (!Array.isArray(schema.required)) problems.push(`${where}: required 必须是数组`);
    else for (const key of schema.required) {
      if (schema.properties && !Object.prototype.hasOwnProperty.call(schema.properties, key)) problems.push(`${where}: required 字段 ${key} 未在 properties 声明`);
    }
  }
  if (schema.properties !== undefined) for (const [key, sub] of Object.entries(schema.properties)) checkSchemaShape(sub, `${where}.properties.${key}`, problems);
  if (schema.items !== undefined) checkSchemaShape(schema.items, `${where}.items`, problems);
  if (schema.additionalProperties !== undefined && typeof schema.additionalProperties !== "boolean") checkSchemaShape(schema.additionalProperties, `${where}.additionalProperties`, problems);
  if (schema.lines !== undefined) checkSchemaShape(schema.lines, `${where}.lines`, problems);
}

/** 注册表规则 → 契约规范 key（同一规则；非预期形态直接抛出） */
function canonicalRouteKey(rule) {
  let method = rule.method;
  if (method === "*") method = "GET";
  else if (Array.isArray(method)) {
    const withoutHead = method.filter((item) => item !== "HEAD");
    if (withoutHead.length !== 1) throw new Error(`注册方法数组无法规范化：${JSON.stringify(method)}（${textOfPath(rule.path)}）`);
    method = withoutHead[0];
  }
  return `${method} ${textOfPath(rule.path)}`;
}
function textOfPath(routePath) {
  if (routePath instanceof RegExp) {
    if (routePath.source === "^\\/avatar\\/") return "/avatar/:uuid/:uuid.jpg";
    throw new Error(`未登记的路径正则：${routePath.source}`);
  }
  return String(routePath);
}
function collectRegisteredRouteKeys() {
  const entries = [];
  for (const rule of registry.publicRoutes) entries.push({ key: canonicalRouteKey(rule), auth: "public" });
  for (const rule of registry.routes) entries.push({ key: canonicalRouteKey(rule), auth: "login" });
  return entries;
}
function assertCoverage(exercisedSet) {
  const missing = contractKeys.filter((key) => !exercisedSet.has(key));
  if (missing.length) throw new Error(`契约声明过的端点未被门禁实际打到（neverExercised ${missing.length} 个）：\n  - ${missing.join("\n  - ")}`);
}

// ───────────────────────── 测试 1：契约自检 + 路由表双向对齐 + auth 对齐 ─────────────────────────
loggedTest(log, "契约自检：schema 合规、契约↔真实注册路由表双向相等、public/login 对齐", () => {
  const problems = [];
  for (const [defName, def] of Object.entries(contractDefs)) checkSchemaShape(def, `$defs.${defName}`, problems);
  const seenKeys = new Set();
  for (const [key, endpoint] of Object.entries(contractEndpoints)) {
    if (!["GET", "POST", "DELETE"].includes(endpoint.method)) problems.push(`${key}: method 非 GET/POST/DELETE`);
    if (key !== `${endpoint.method} ${endpoint.path}`) problems.push(`${key}: key 与 method/path 不一致`);
    if (!String(endpoint.path).startsWith("/api/") && !String(endpoint.path).startsWith("/avatar/")) problems.push(`${key}: path 非法`);
    if (endpoint.auth !== "public" && endpoint.auth !== "login") problems.push(`${key}: auth 必须是 public/login`);
    if (typeof endpoint.description !== "string" || endpoint.description.length < 10) problems.push(`${key}: 缺少 description`);
    if (!endpoint.responses || !Object.keys(endpoint.responses).length) problems.push(`${key}: responses 为空`);
    if (seenKeys.has(key)) problems.push(`${key}: 端点重复`);
    seenKeys.add(key);
    if (endpoint.query) checkSchemaShape(endpoint.query, `${key}.query`, problems);
    if (endpoint.body) checkSchemaShape(endpoint.body, `${key}.body`, problems);
    for (const [statusCode, responseSchema] of Object.entries(endpoint.responses || {})) {
      if (!/^[1-5][0-9]{2}$/.test(statusCode)) problems.push(`${key}: 非法状态码 ${statusCode}`);
      checkSchemaShape(responseSchema, `${key}.responses.${statusCode}`, problems);
    }
  }
  assert.deepEqual(problems, [], "契约格式自检失败：\n" + problems.join("\n"));

  const registeredEntries = collectRegisteredRouteKeys();
  const registeredKeys = registeredEntries.map((entry) => entry.key);
  assert.equal(new Set(registeredKeys).size, registeredKeys.length, "注册路由出现重复契约 key（路由表/规范化有误）");
  const registeredSet = new Set(registeredKeys);
  const contractSet = new Set(contractKeys);
  const onlyInCode = [...registeredSet].filter((key) => !contractSet.has(key));
  const onlyInContract = contractKeys.filter((key) => !registeredSet.has(key));
  assert.deepEqual(
    { onlyInCode, onlyInContract },
    { onlyInCode: [], onlyInContract: [] },
    `契约与注册路由不一致（规范化后）：\n只在代码里: ${onlyInCode.join(", ")}\n只在契约里: ${onlyInContract.join(", ")}`
  );
  assert.equal(registeredEntries.length, 57, "真实注册路由（规范化后）应为 57 条");

  // auth 对齐：publicRoutes 的 key 在契约里必须是 public，route 必须是 login
  const authMismatch = [];
  for (const entry of registeredEntries) {
    const declared = contractEndpoints[entry.key] && contractEndpoints[entry.key].auth;
    if (declared !== entry.auth) authMismatch.push(`${entry.key}: 实际注册 ${entry.auth}，契约写 ${declared}`);
  }
  assert.deepEqual(authMismatch, [], "auth 标注与真实注册表不一致：\n" + authMismatch.join("\n"));

  // 覆盖门禁自证
  const sampleKey = contractKeys[0];
  const simulated = new Set(contractKeys.filter((key) => key !== sampleKey));
  assert.throws(() => assertCoverage(simulated), new RegExp(sampleKey.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotThrow(() => assertCoverage(new Set(contractKeys)));
});

// ───────────────────────── 测试 2：校验器自证（漂移一定红） ─────────────────────────
loggedTest(log, "校验器自证：多字段/缺必填/错类型/错枚举/非 nullable null 均判失败", () => {
  const run = (schema, value) => { const errors = []; validateSchema(schema, value, "$", errors); return errors; };
  const statusSchema = contractEndpoints["GET /api/status"].responses["200"];
  const goodBody = { ok: true, needsSetup: false, needsAuth: false, authed: false, port: 8643, uptimeSec: 0, version: "1.0.1" };
  assert.deepEqual(run(statusSchema, goodBody), [], "合法样本应通过");
  assert.ok(run(statusSchema, { ...goodBody, unexpectedField: 1 }).some((line) => line.includes("未在契约声明")), "多字段必须报错");
  assert.ok(run(statusSchema, { ok: true, needsSetup: false, needsAuth: false, authed: false, port: 8643, uptimeSec: 0 }).some((line) => line.includes("缺少必填字段 version")), "缺必填必须报错");
  assert.ok(run(statusSchema, { ...goodBody, uptimeSec: "0" }).some((line) => line.includes("期望类型 number")), "错类型必须报错");
  assert.ok(run(statusSchema, { ...goodBody, authed: null }).some((line) => line.includes("未声明 nullable")), "非 nullable 给 null 必须报错");
  assert.ok(run(contractDefs.TaskSummary, { status: "bogus" }).some((line) => line.includes("不在 enum")), "枚举值非法必须报错");
  assert.ok(run(contractDefs.TaskSummary, { status: "idle" }).some((line) => line.includes("缺少必填字段")), "TaskSummary 缺必填必须报错");
  assert.deepEqual(run(contractDefs.IndexEntry, {
    name: "作者", username: "author", title: "标题", fileId: "f1", duration: 1,
    tags: [{ id: "tag", type: "", sensitive: false }], createdAt: "2025-01-01",
  }), [], "IndexEntry 合法样本应通过");
  assert.ok(run(contractDefs.IndexEntry, { name: "n", username: "u", title: "t", fileId: "f", duration: 1, tags: [{ id: 1 }], createdAt: "" }).length > 0, "嵌套 tags 类型错误必须报错");
});

// ───────────────────────── 测试 3：全端点真实响应校验 + 覆盖门禁 ─────────────────────────
loggedTest(log, "真实 handler 响应逐一比对契约（57 端点）并执行覆盖门禁", async () => {
  exercisedEndpoints.clear();
  contractFailures.length = 0;
  const pub = true;
  const authed = false;
  const originalSetTimeout = global.setTimeout;

  // A. 状态 / 登录（无密码）/ 设置 / 凭据
  await callEndpoint("status.get", pub, "GET", "/api/status");
  await callEndpoint("status.postWildcard", pub, "POST", "/api/status", { body: {} }, 200, "GET /api/status");
  const loginNoPassword = await callEndpoint("login.noPassword", pub, "POST", "/api/login", { body: {} });
  if (loginNoPassword && loginNoPassword.parsed) {
    assert.equal(loginNoPassword.parsed.noPassword, true);
    assert.equal(loginNoPassword.parsed.cookieName, SESSION_COOKIE_NAME);
  }
  const settingsGet = await callEndpoint("settings.get", authed, "GET", "/api/settings");
  if (settingsGet && settingsGet.parsed) {
    assert.equal("autoUpdate" in settingsGet.parsed.settings, false);
    assert.deepEqual(collectSecretKeyHits(settingsGet.parsed.settings), [], "settings 不得含凭据类字段（递归）");
  }
  const settingsSaved = await callEndpoint("settings.post", authed, "POST", "/api/settings", {
    body: { concurrency: 5, playPublic: true, downloadPath: SANDBOX_VIDEOS, autoLike: "true", downloadToggles: { video: true, json: "false" } },
  });
  if (settingsSaved && settingsSaved.parsed) {
    assert.equal(settingsSaved.parsed.settings.concurrency, 5);
    assert.equal(settingsSaved.parsed.settings.autoLike, true);
    assert.equal(settingsSaved.parsed.parsedFromText, false);
  }
  await callEndpoint("settings.badTemplate", authed, "POST", "/api/settings", { body: { fileNameTemplate: "no-id-placeholder" } }, 400);

  // 未配置 Cookie/Token 的账号检测（不联网分支）
  const accountUnconfigured = await callEndpoint("accountCheck.unconfigured", authed, "GET", "/api/account-check");
  if (accountUnconfigured && accountUnconfigured.parsed) {
    assert.equal(accountUnconfigured.parsed.cookieSet, false);
    assert.equal(accountUnconfigured.parsed.checked, false);
  }
  // 组合文本 Cookie=…/Token=…/AccessToken=… 解析（设置里的 1.5s 后台回填定时器在测试中禁用）
  global.setTimeout = () => 0;
  try {
    const settingsCookie = await callEndpoint("settings.comboCookie", authed, "POST", "/api/settings", {
      body: { iwaraCookie: "Cookie: sess=abc; cf_clearance=cf1; x=y\nToken=tt\nAccessToken=aa" },
    });
    if (settingsCookie && settingsCookie.parsed) assert.equal(settingsCookie.parsed.parsedFromText, true);
  } finally {
    global.setTimeout = originalSetTimeout;
  }
  const accountConfigured = await callEndpoint("accountCheck.configured", authed, "GET", "/api/account-check");
  if (accountConfigured && accountConfigured.parsed) assert.equal(accountConfigured.parsed.checked, true);
  await callEndpoint("cred", authed, "GET", "/api/cred");
  await callEndpoint("token.set", authed, "POST", "/api/token", { body: { iwaraToken: "tt" } });
  await callEndpoint("token.missing", authed, "POST", "/api/token", { body: {} }, 400);
  await callEndpoint("aria2Device", authed, "GET", "/api/aria2-device", { query: { path: SANDBOX_VIDEOS } });

  // B. 点赞/关注/视频/播放信息/封面头像
  const videoStateOk = await callEndpoint("videoState.ok", pub, "GET", "/api/video-state", { query: { id: VIDEO_ID } });
  if (videoStateOk && videoStateOk.parsed) assert.equal(videoStateOk.parsed.online, true);
  await callEndpoint("videoState.missingId", pub, "GET", "/api/video-state", {}, 400);
  stubMode.getVideoState = "null";
  await callEndpoint("videoState.notFound", pub, "GET", "/api/video-state", { query: { id: VIDEO_ID } });
  stubMode.getVideoState = "throw";
  await callEndpoint("videoState.fallback", pub, "GET", "/api/video-state", { query: { id: VIDEO_ID } });
  stubMode.getVideoState = "ok";

  await callEndpoint("likedState.initial", authed, "GET", "/api/liked-state");
  await callEndpoint("like.post", authed, "POST", "/api/like", { body: { id: VIDEO_ID } });
  await callEndpoint("like.delete", authed, "DELETE", "/api/like", { query: { id: VIDEO_ID } });
  await callEndpoint("follow.post", authed, "POST", "/api/follow", { body: { userId: "u1", username: "author" } });
  await callEndpoint("likedState.afterFollow", authed, "GET", "/api/liked-state");
  const followDelete = await callEndpoint("follow.delete", authed, "DELETE", "/api/follow", { query: { userId: "u1" } });
  if (followDelete && followDelete.parsed) { assert.equal(followDelete.parsed.ok, true); assert.equal(followDelete.parsed.userId, "u1"); }
  await callEndpoint("following.page", authed, "GET", "/api/following", { query: { limit: "50" } });
  stubMode.listFollowing = "throw";
  await callEndpoint("following.error", authed, "GET", "/api/following", { query: { limit: "50" } });
  stubMode.listFollowing = "ok";
  await callEndpoint("following.all", authed, "GET", "/api/following", { query: { all: "1", refresh: "1" } });
  await callEndpoint("videos", authed, "GET", "/api/videos", { query: { search: "x", page: "0" } });
  stubMode.listVideos = "throw";
  await callEndpoint("videos.error", authed, "GET", "/api/videos", { query: { search: "x" } });
  stubMode.listVideos = "ok";
  await callEndpoint("videoInfo", authed, "GET", "/api/video-info", { query: { id: VIDEO_ID } });
  await callEndpoint("videoInfo.missingId", authed, "GET", "/api/video-info", {}, 400);
  await callEndpoint("playInfo", pub, "GET", "/api/play-info", { query: { id: VIDEO_ID } });
  await callEndpoint("playInfo.missingId", pub, "GET", "/api/play-info", {}, 400);
  await callEndpoint("playInfo.notFound", pub, "GET", "/api/play-info", { query: { id: "nope" } }, 404);
  await callEndpoint("play.missingId", pub, "GET", "/api/play", {}, 400);
  await callEndpoint("play.notFound", pub, "GET", "/api/play", { query: { id: "nope" } }, 404);
  await callEndpoint("thumb.ok", pub, "GET", "/api/thumb", { query: { id: VIDEO_ID } });
  await callEndpoint("thumb.notFound", pub, "GET", "/api/thumb", { query: { id: "nope" } }, 404);
  await callEndpoint("sprite.ok", pub, "GET", "/api/thumbnail-sprite", { query: { id: VIDEO_ID } });
  await callEndpoint("sprite.notFound", pub, "GET", "/api/thumbnail-sprite", { query: { id: "nope" } }, 404);
  await callEndpoint("vtt.ok", pub, "GET", "/api/thumbnail-vtt", { query: { id: VIDEO_ID } });
  await callEndpoint("vtt.notFound", pub, "GET", "/api/thumbnail-vtt", { query: { id: "nope" } }, 404);
  await callEndpoint("avatar.ok", pub, "GET", `/avatar/${AVATAR_UUID}/${AVATAR_UUID}.jpg`);
  await callEndpoint("avatar.invalid", pub, "GET", "/avatar/not-valid/x.jpg", {}, 404);
  await callEndpoint("avatar.missing", pub, "GET", "/avatar/22222222-2222-2222-2222-222222222222/22222222-2222-2222-2222-222222222222.jpg", {}, 404);

  // C. 目录浏览 / 索引 / sidecar
  await callEndpoint("browse.ok", authed, "GET", "/api/browse", { query: { path: SANDBOX_BROWSE } });
  await callEndpoint("browse.blocked", authed, "GET", "/api/browse", { query: { path: "/etc" } }, 403);
  await callEndpoint("browse.missing", authed, "GET", "/api/browse", { query: { path: path.join(SANDBOX, "no-such-dir") } }, 400);
  await callEndpoint("index.scan", authed, "POST", "/api/index/scan", { body: {} });
  await callEndpoint("index", pub, "GET", "/api/index");
  await callEndpoint("index.export", authed, "GET", "/api/index/export");
  await callEndpoint("index.import", authed, "POST", "/api/index/import", {
    body: { videos: { vid2: { title: "T2", username: "u", name: "n", fileId: "f2", duration: 1, tags: [], createdAt: "" } } },
  });
  await callEndpoint("index.import.badShape", authed, "POST", "/api/index/import", { body: { videos: 123 } });
  const sidecar = videoIndex.writeFetchableSidecar(VIDEO_ID, {
    name: "作者", username: "author", title: "标题", fileId: "f1", duration: 12,
    tags: [{ id: "tag1", type: "", sensitive: false }], createdAt: "2025-01-01T00:00:00Z",
  });
  await callEndpoint("indexSidecar.ok", pub, "GET", "/api/index-sidecar", { query: { id: VIDEO_ID, k: sidecar && sidecar.key } });
  await callEndpoint("indexSidecar.notFound", pub, "GET", "/api/index-sidecar", { query: { id: VIDEO_ID, k: "bad" } }, 404);

  // D. 搜索（含已知 bug 的 import；网络全打桩）
  await callEndpoint("searchStatus.empty", authed, "GET", "/api/search-status");
  await callEndpoint("searchCache.none", authed, "GET", "/api/search/cache");
  await callEndpoint("search.badDates", authed, "POST", "/api/search", { body: { startDate: "bad", endDate: "bad" } }, 400);
  const searchStarted = await callEndpoint("search.start", authed, "POST", "/api/search", { body: { startDate: "2024-01-01", endDate: "2024-01-02" } });
  if (searchStarted && searchStarted.parsed) assert.equal(searchStarted.parsed.started, true);
  await new Promise((resolve) => originalSetTimeout(resolve, 120));
  await callEndpoint("searchStatus.loaded", authed, "GET", "/api/search-status");
  await callEndpoint("search.stop", authed, "POST", "/api/search/stop", { body: {} });
  const searchImportBad = await callEndpoint("search.import.badShape", authed, "POST", "/api/search/import", { body: { json: "{}" } }, 400);
  if (searchImportBad && searchImportBad.parsed) assert.match(searchImportBad.parsed.error, /找不到记录数组/);
  const sampleRecord = {
    id: VIDEO_ID, title: "标题", user: { id: "u1", username: "author", name: "作者", following: false },
    file: { id: "f1", name: "v.mp4", size: 100 }, thumbnail: 0, createdAt: "2025-01-01T00:00:00Z",
    rating: "general", liked: false, numLikes: 3, tags: ["tag1"], isNsfw: false,
  };
  const searchImportOk = await callEndpoint("search.import.ok", authed, "POST", "/api/search/import", { body: { json: JSON.stringify([sampleRecord]) } });
  if (searchImportOk && searchImportOk.parsed) assert.equal(searchImportOk.parsed.ok, true);
  await callEndpoint("search.save", authed, "POST", "/api/search/save", { body: { results: [sampleRecord] } });
  await callEndpoint("searchCache.loaded", authed, "GET", "/api/search/cache");
  await callEndpoint("search.export", authed, "GET", "/api/search/export");
  await callEndpoint("search.clear", authed, "POST", "/api/search/clear", { body: {} });
  await callEndpoint("searchCache.cleared", authed, "GET", "/api/search/cache");

  // E. 数据备份（真实 export zip 再 base64 import 回来；fflate 纯 JS，不依赖 zip/unzip 二进制）
  const exportResult = await callEndpoint("data.export", authed, "GET", "/api/data/export");
  if (!exportResult || !exportResult.response) {
    recordFailure("[data.export] 没有拿到响应，无法继续 data.import 真实往返");
  } else {
    const exportedZip = exportResult.response.body;
    const importResult = await callEndpoint("data.import", authed, "POST", "/api/data/import", { body: { data: exportedZip.toString("base64") } });
    if (importResult && importResult.parsed) {
      assert.ok(importResult.parsed.restored.length > 0, "导出 zip 导入应恢复至少一个白名单文件");
      assert.equal(importResult.parsed.login && importResult.parsed.login.ok, true);
    }
  }
  await callEndpoint("data.import.missing", authed, "POST", "/api/data/import", { body: {} }, 400);

  // F. 下载任务（先空任务，再注入真实任务夹具验证 TaskItem 全字段）
  await callEndpoint("task.empty", authed, "GET", "/api/task");
  await callEndpoint("download.bad", authed, "POST", "/api/download", { body: {} }, 400);
  await callEndpoint("receive.bad", authed, "POST", "/api/receive", { body: {} }, 400);
  await callEndpoint("download", authed, "POST", "/api/download", { body: { items: ["https://www.iwara.tv/video/vid1"] } });
  await callEndpoint("receive", authed, "POST", "/api/receive", { body: { url: "https://www.iwara.tv/video/vid1" } });
  await callEndpoint("task.pause", authed, "POST", "/api/task/pause", { body: {} });
  await callEndpoint("task.resume", authed, "POST", "/api/task/resume", { body: {} });
  await callEndpoint("task.stop", authed, "POST", "/api/task/stop", { body: {} });
  await callEndpoint("task.retry", authed, "POST", "/api/task/retry", { body: {} });
  await callEndpoint("task.removeCompleted", authed, "POST", "/api/task/remove-completed", { body: {} });
  await callEndpoint("task.clearFailed", authed, "POST", "/api/task/clear-failed", { body: {} });
  await callEndpoint("task.removeItem.bad", authed, "POST", "/api/task/remove-item", { body: {} }, 400);
  await callEndpoint("task.removeItem.ok", authed, "POST", "/api/task/remove-item", { body: { id: VIDEO_ID } });
  const fixtureTask = {
    status: "paused",
    items: [{
      id: VIDEO_ID, title: "标题", author: "作者", authorId: "u1", file: "author/v.mp4",
      url: "https://www.iwara.tv/video/vid1", savePath: path.join(SANDBOX_VIDEOS, "author", "v.mp4"),
      state: "pending", progress: 0, doneBytes: 0, total: 100, retries: 0, error: "", fileId: "f1",
      thumbnail: 0, aria2Gid: "", _halt: "",
    }],
    idx: 0, completed: 0, failed: 0, totalBytes: 100, doneBytes: 0, backend: "direct",
  };
  writeSandboxFile("json/download_task.json", JSON.stringify(fixtureTask));
  downloader.restorePendingTask();
  await callEndpoint("task.loaded", authed, "GET", "/api/task");

  // G. 重命名（dryRun 预览读的是同一个索引，不真正改文件）
  await callEndpoint("rename.preview", authed, "POST", "/api/rename-files", { body: { dryRun: true } });

  // H. 自动更新（stub 运行态；配置写独立文件 sandbox）
  await callEndpoint("autoUpdate.status", authed, "GET", "/api/auto-update/status");
  await callEndpoint("autoUpdate.check.rejected", authed, "POST", "/api/auto-update/check", { body: {} }, 400);
  await callEndpoint("autoUpdate.apply.rejected", authed, "POST", "/api/auto-update/apply", { body: {} }, 400);
  await callEndpoint("autoUpdate.config", authed, "POST", "/api/auto-update/config", { body: { enabled: true, mode: "github", interval: 60 } });
  await callEndpoint("autoUpdate.check.ok", authed, "POST", "/api/auto-update/check", { body: {} });
  currentLastCheck = { time: Date.now(), result: "available", message: "发现新版本", latestSha: "abc123", latestCommitDate: 1700000000000 };
  await callEndpoint("autoUpdate.apply.ok", authed, "POST", "/api/auto-update/apply", { body: {} });
  currentLastCheck = null;
  await callEndpoint("autoUpdate.restart", authed, "POST", "/api/auto-update/restart", { body: {} });

  // I. 改密 / 登录 / 登出（放最后，避免密码影响前面状态）
  await callEndpoint("changePassword.first", authed, "POST", "/api/change-password", { body: { password: "abcd" } });
  await callEndpoint("login.wrong", pub, "POST", "/api/login", { body: { password: "bad" } }, 401);
  await callEndpoint("login.ok", pub, "POST", "/api/login", { body: { password: "abcd" } });
  await callEndpoint("changePassword.wrongOld", authed, "POST", "/api/change-password", { body: { oldPassword: "bad", password: "abcde" } }, 403);
  await callEndpoint("logout", pub, "POST", "/api/logout", { body: {} });

  // ── 汇总断言 ──
  const summaryProblems = contractFailures.slice();
  try { assertCoverage(exercisedEndpoints); } catch (error) { summaryProblems.push(error.message); }
  log.info(`覆盖门禁：exercised=${exercisedEndpoints.size}/${contractKeys.length}，失败累计=${contractFailures.length}`);
  assert.deepEqual(summaryProblems, [], `API 契约门禁失败 ${summaryProblems.length} 项：\n\n${summaryProblems.join("\n\n")}`);
});

// 测试结束：还原 fs 包装并清理临时沙箱
after(() => {
  for (const { target, name, original } of originalFs.values()) target[name] = original;
  try { fs.rmSync(SANDBOX, { recursive: true, force: true }); } catch (_) { /* 清理失败不影响门禁结论 */ }
});

// 递归找 settings 响应里的凭据类字段名（应永远为空）。
function collectSecretKeyHits(value, pathPrefix = "", depth = 0) {
  const SECRET = new Set(["githubtoken", "token", "accesstoken", "secret", "password", "passwordhash",
    "passwordsalt", "credential", "credentials", "privatekey", "apikey"]);
  const hits = [];
  if (depth > 4 || value === null || typeof value !== "object") return hits;
  for (const [key, item] of Object.entries(value)) {
    const p = pathPrefix ? `${pathPrefix}.${key}` : key;
    if (SECRET.has(String(key).toLowerCase())) hits.push(p);
    hits.push(...collectSecretKeyHits(item, p, depth + 1));
  }
  return hits;
}
