// ============================================================
// iwara-downloader-server - Iwara API 封装（零依赖 Node 18+）
// 移植自 IwaraDownloadTool 油猴脚本：src/network/auth.ts + video.ts + xVersion.ts
//
// 关键机制（逆向自油猴脚本）：
//   1. X-Version 请求头 = SHA1([pathname末尾段, expires, 密钥].join('_'))
//      密钥: mSvL05GfEmeEmsEYfGCnVpEjYgTJraJN
//   2. 视频直链：/api/video/{id} → RAW.fileUrl → 源列表 JSON → 按优先级选 src.download
//      DownloadUrl = decodeURIComponent("https:" + src.download)
//   3. 登录态：refresh_token(localStorage 'token') → POST /user/token → access_token
//   4. ⚠️ CF 挑战：必须用 Node 原生 https（OpenSSL TLS 指纹）——Cloudflare 对
//      undici fetch 指纹触发 JS 挑战，对 OpenSSL 指纹放行（2026-08 实测）。
//      无需 cf_clearance cookie 即可直连 api.iwara.tv。
// ============================================================
"use strict";

const crypto = require("crypto");
const { PREFIX } = require("../../config/prefix.ts");
const fs = require("fs");
const path = require("path");
const https = require("https");
const zlib = require("zlib");

const cfg = require("../../config");
const jsonDir = require("../../shared/store/json-dir.js");
const likeState = require("../like/like-state");
const DATA_DIR = jsonDir.SERVER_DIR;
const JSON_DIR = jsonDir.JSON_DIR;

const API_HOST = "api.iwara.tv";
// X-Version 签名密钥：SHA1(路径段_expires_密钥) 生成 X-Version 请求头，
// 证明"我是官方客户端"（与 iwara 官网前端/油猴脚本同源，全客户端共享），
// 非用户凭据——用户数据访问靠 Cookie/Bearer token。公开仓库可保留。
const X_VERSION_SECRET = "mSvL05GfEmeEmsEYfGCnVpEjYgTJraJN"; // dsh-skip-sensitive
// ⚠️ UA 必须不带 "AppleWebKit/537.36 (KHTML, like Gecko)" 片段！
// 实测（2026-08）：完整 Chrome UA 被 CF 挑战拦截(403)，
// 而精简 UA "Mozilla/5.0 ... Chrome/126.0.0.0 Safari/537.36" 直接放行(200/401)。
// CF 的 bot 检测对常见抓包 UA 反而更警惕。
const DEFAULT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0 Safari/537.36";
// Cloudflare 边缘 IP：从 config.json 的 iwaraCfgIp 读取（默认 104.26.12.12）。
// Virtual Hosts APK 原理：本地 DNS 拦截 → 命中规则返回固定 IP → 应用层直连该 IP
// 这里在应用层做同样的事：跳过系统 DNS（防污染），用 IP 直连 + SNI/Host header
// 兜底 IP 必须保留：留空时若改为按域名解析，会失去防 DNS 污染能力，功能不可用
function getCfIp() {
  const v = String(cfg.readConfig().iwaraCfgIp || "").trim();
  return v || "104.26.12.12";
}
const HTTPS_AGENT = new https.Agent({ keepAlive: true, keepAliveMsecs: 60000, maxSockets: 32 });

// ---------- X-Version 签名（与油猴 xVersion.ts 完全一致） ----------
function getXVersion(urlString) {
  const u = new URL(urlString);
  const file = u.pathname.split("/").pop() || "";
  const expires = u.searchParams.get("expires") || "";
  const data = Buffer.from([file, expires, X_VERSION_SECRET].join("_"), "utf8");
  return crypto.createHash("sha1").update(data).digest("hex");
}

// ---------- 请求头 ----------
/** 发给 Iwara 的 Cookie：丢掉 deleted / 空值。IP 直连 + 精简 UA 不依赖 cf_clearance；残 Cookie 才可能害事。 */
function cookieForRequest(raw) {
  // ⚠️ 必须先清洗控制字符：Cookie 值里混入的换行/制表符（油猴回传的组合文本、
  // 手工粘贴的多行内容都可能带）会让 https.request() 直接同步抛 ERR_INVALID_CHAR，
  // 请求还没发出就失败——且旧实现此时超时定时器已建、req 尚未赋值，定时器回调
  // 引用未初始化的 req 会抛 ReferenceError 把整个进程带崩（2026-10-08 线上崩溃根因）。
  // 处理：换行/制表按 RFC 6265 视为「项分隔」（值内不允许出现），其余 C0 控制字符与 DEL 剔除。
  const ck = String(raw || "")
    .replace(/[\r\n\t]+/g, "; ")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim();
  if (!ck) return "";
  return ck.split(";").map((s) => s.trim()).filter((p) => {
    if (!p) return false;
    if (/deleted/i.test(p)) return false;
    const eq = p.indexOf("=");
    const v = eq >= 0 ? p.slice(eq + 1).trim() : "";
    return !!v;
  }).join("; ");
}

/** 生效 UA：优先用「用户浏览器回传的 UA」（配置 iwaraUA），未配置时回退内置精简 UA。
 *  为什么必须可配：Cloudflare 的 cf_clearance 与**生成它的那个浏览器的 UA** 绑定——
 *  浏览器能过挑战、服务端拿同一 cookie 却吃 403，差别就在 UA（历史上「精简 UA 更稳」
 *  只适用于不需要 cf_clearance 的阶段；现在 CF 强制挑战，UA 必须与浏览器一致）。 */
function effectiveUA() {
  const ua = String(cfg.readConfig().iwaraUA || "").trim();
  return ua || DEFAULT_UA;
}

function configHeaders(urlString, withAuth) {
  const c = cfg.readConfig();
  const headers = {
    "User-Agent": effectiveUA(),
    Accept: "application/json, text/plain, */*",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
    "Referer": "https://www.iwara.tv/",
    "Sec-Fetch-Dest": "empty",
    "Sec-Fetch-Mode": "cors",
    "Sec-Fetch-Site": "same-site"
  };
  const ck = cookieForRequest(c.iwaraCookie);
  if (ck) headers["Cookie"] = ck;
  if (c.iwaraAccessToken) headers["Authorization"] = "Bearer " + c.iwaraAccessToken;
  if (withAuth && urlString) headers["X-Version"] = getXVersion(urlString);
  // 诊断日志：确认发送了什么（不打印完整敏感值，只打标记）
  try {
    const ck = headers["Cookie"] || "";
    console.log(`[iwara-api] → ${urlString && urlString.split("?")[0]} | UA: ${(headers["User-Agent"] || "").slice(0, 40)}... | cookie ${ck.length}B | cf_clearance: ${ck.includes("cf_clearance") ? "YES" : "NO"}`);
  } catch (_) {}
  return headers;
}

// ---------- 原生 https JSON 请求（替代 undici fetch，规避 CF 挑战） ----------
function httpsJson(url, opts = {}) {
  const { retries = 3, timeoutMs = 30000, withAuth = true, method = "GET", body } = opts;
  const headers = Object.assign({}, configHeaders(url, withAuth), opts.headers || {});

  return new Promise((resolve, reject) => {
    let attempt = 0;
    let timer = null;

    const done = (err, data) => {
      if (timer) clearTimeout(timer);
      if (err) reject(err);
      else resolve(data);
    };

    const attemptOnce = () => {
      const u = new URL(url);
      const isPost = method === "POST" || method === "PUT" || method === "PATCH";
      const payload = body === undefined ? null : (typeof body === "string" ? body : JSON.stringify(body));
      if (payload && isPost) headers["Content-Type"] = headers["Content-Type"] || "application/json";

      if (timer) clearTimeout(timer);
      // 超时兜底：req 必须先声明、后进闭包。旧写法把 const req 放在 setTimeout 之后——
      // 一旦 https.request() 同步抛错（典型：header 含控制字符 → ERR_INVALID_CHAR），
      // 异常抛出时定时器已建且不会走到 done() 的清理，稍后回调访问处于 TDZ 的 req
      // 抛 ReferenceError（未捕获）→ 整个 Node 进程退出。2026-10-08 线上崩溃根因。
      timer = setTimeout(() => {
        try { if (req) req.destroy(new Error("超时: " + url)); } catch (_) {}
      }, timeoutMs);

      let req = null;
      try { req = https.request(
        {
          host: getCfIp(),
          port: u.port || 443,
          path: u.pathname + u.search,
          method,
          headers: Object.assign({ Host: u.hostname }, headers),
          agent: HTTPS_AGENT,
          servername: u.hostname
        },
        (res) => {
          const chunks = [];
          const collect = (s) => {
            s.on("data", (c) => chunks.push(c));
            s.on("end", () => {
              let buf = Buffer.concat(chunks);
              const enc = String(res.headers["content-encoding"] || "");
              const finish = (finalBuf) => {
                const text = finalBuf.toString("utf8");
                if (res.statusCode === 403) {
                  // 2026-10-14 修复：**403 不一定是 Cloudflare 挑战**。
                  // 实测：iwara 对「已设为私有/不可用」的视频同样返回 403，但响应体是**业务 JSON**：
                  //   {"message":"errors.privateVideo","data":{"user":{...,"name":"NJC","username":"njc_609"}}}
                  // 旧实现只看 "Just a moment" 字样，把这类业务错误一律标成 CF_CHALLENGE:http 403，
                  // 把排查方向误导到「CF/鉴权」上（用户看到的是作者名 NJC，还以为是 CDN 子域）。
                  // 新逻辑：先尝试把响应体解析成带 message 的 JSON ⇒ 报业务原因（可操作）；
                  //         只有**非 JSON**（真正的挑战页/WAF 页）才按 CF 挑战处理。
                  // 原实现（保留痕迹便于回退）：
                  //   return done(new Error("CF_CHALLENGE:" + (text.includes("Just a moment") ? "cloudflare js challenge" : "http 403")));
                  let bizMessage = "";
                  try {
                    const j = JSON.parse(text);
                    if (j && typeof j.message === "string" && j.message) bizMessage = j.message;
                  } catch (_) {}
                  if (bizMessage) {
                    return done(new Error(PREFIX.toUpperCase() + "_API:" + bizMessage + "（HTTP 403，非 Cloudflare 挑战）"));
                  }
                  const looksCf = /Just a moment|cloudflare|cf-chl|Attention Required/i.test(text) || !text.trim();
                  return done(new Error("CF_CHALLENGE:" + (looksCf ? "cloudflare js challenge" : "http 403") +
                    (text ? " | body: " + text.replace(/\s+/g, " ").slice(0, 160) : " | body 空")));
                }
                if (res.statusCode === 204 || res.statusCode === 201) return done(null, text ? (() => { try { return JSON.parse(text); } catch (_) { return null; } })() : null);
                if (res.statusCode >= 400) {
                  return done(new Error(`HTTP ${res.statusCode} for ${url}`));
                }
                try {
                  done(null, text ? JSON.parse(text) : null);
                } catch (e) {
                  done(new Error(`响应非 JSON (HTTP ${res.statusCode}): ${text.slice(0, 120)}`));
                }
              };
              if (enc === "gzip") zlib.gunzip(buf, (e, out) => finish(e ? buf : out));
              else if (enc === "deflate") zlib.inflate(buf, (e, out) => finish(e ? buf : out));
              else finish(buf);
            });
          };
          collect(res);
        }
      ); } catch (e) { if (timer) clearTimeout(timer); return done(e); }
      req.on("error", (e) => {
        if (timer) clearTimeout(timer);
        const netErr = e instanceof TypeError || /ECONNRESET|ETIMEDOUT|ENOTFOUND|EPIPE|socket hang up|超时/i.test(String(e.message || ""));
        const maxAttempts = netErr ? retries + 2 : retries;
        if (attempt >= maxAttempts) return done(e);
        attempt++;
        const delay = netErr ? 1200 * Math.pow(2, Math.min(attempt, 4)) : 800 * Math.pow(2, Math.min(attempt, 4));
        setTimeout(attemptOnce, delay);
      });
      if (payload) req.write(payload);
      req.end();
    };

    attemptOnce();
  });
}

/** 兼容旧接口签名（async fetchJson） */
async function fetchJson(url, opts = {}) {
  // CF 挑战不重试
  const inline = (o) =>
    httpsJson(url, o).catch((e) => {
      if (String(e.message || "").startsWith("CF_CHALLENGE")) throw e;
      throw e;
    });
  return inline(opts);
}

// ============================================================
// 认证
// ============================================================

/** refresh_token → access_token（油猴 localStorage token） */
async function ensureAccessToken(force) {
  const c = cfg.readConfig();
  const exp = jwtExpMs(c.iwaraAccessToken);
  const stillGood = c.iwaraAccessToken && exp && exp - Date.now() > 60 * 1000;
  if (!force && stillGood) return c.iwaraAccessToken;
  if (!c.iwaraToken) return c.iwaraAccessToken || "";
  const data = await fetchJson(`https://${API_HOST}/user/token`, {
    method: "POST",
    withAuth: false,
    retries: 1,
    headers: { Authorization: "Bearer " + c.iwaraToken },
    body: {}
  });
  const access = data && data.accessToken;
  if (!access) throw new Error("刷新 accessToken 失败");
  c.iwaraAccessToken = access;
  cfg.writeConfig(c);
  return access;
}

function unwrapUser(raw) {
  if (!raw) return null;
  if (raw.user && (raw.user.id || raw.user.username)) return raw.user;
  if (raw.id || raw.username) return raw;
  return null;
}

function jwtExpMs(token) {
  try {
    const part = String(token || "").split(".")[1];
    if (!part) return 0;
    const json = Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    const p = JSON.parse(json);
    return p && p.exp ? p.exp * 1000 : 0;
  } catch (_) { return 0; }
}

const LOGIN_WARN_DAYS = 7;

function loginExpiryMeta(c) {
  const expiresAt = jwtExpMs(c && c.iwaraToken) || jwtExpMs(c && c.iwaraAccessToken) || 0;
  const remainingMs = expiresAt ? expiresAt - Date.now() : 0;
  const remainingDays = expiresAt ? remainingMs / 86400000 : null;
  let warnLevel = "unknown";
  if (!expiresAt) warnLevel = "unknown";
  else if (remainingMs <= 0) warnLevel = "expired";
  else if (remainingDays <= LOGIN_WARN_DAYS) warnLevel = "warn";
  else warnLevel = "ok";
  return { expiresAt, remainingMs, remainingDays, warnLevel, warnDays: LOGIN_WARN_DAYS };
}

function withExpiry(base) {
  return Object.assign({}, base, loginExpiryMeta(cfg.readConfig()));
}

function packUser(raw) {
  const user = unwrapUser(raw);
  const id = user && user.id;
  const loggedIn = !!(id && user.role !== "anonymous");
  return {
    ok: loggedIn,
    loggedIn,
    user: loggedIn ? (user.name || user.username || user.id) : "",
    userId: loggedIn ? id : "",
    username: loggedIn ? (user.username || "") : ""
  };
}

async function fetchUserMe() {
  return fetchJson(`https://${API_HOST}/user`, { withAuth: false, retries: 1 });
}

/** 检测登录态：先刷 access_token，再 GET /user。导入配置后应 force 刷新。 */
async function checkLogin(opts) {
  const force = !!(opts && opts.force);
  try {
    try { await ensureAccessToken(force); } catch (e) {
      const msg = String(e.message || e);
      if (msg.startsWith("CF_CHALLENGE")) return withExpiry({ ok: false, loggedIn: false, cfChallenge: true, error: "Cloudflare 挑战未通过（Node TLS 指纹，与 Cookie 无关）" });
      if (!cfg.readConfig().iwaraToken) return withExpiry({ ok: false, loggedIn: false, error: msg });
    }
    const raw = await fetchUserMe();
    return withExpiry(packUser(raw));
  } catch (e) {
    const msg = String(e.message || e);
    if (msg.startsWith("CF_CHALLENGE")) return withExpiry({ ok: false, loggedIn: false, cfChallenge: true, error: "Cloudflare 挑战未通过（Node TLS 指纹，与 Cookie 无关）" });
    if (/HTTP 401/.test(msg) && cfg.readConfig().iwaraToken) {
      try {
        await ensureAccessToken(true);
        const raw = await fetchUserMe();
        return withExpiry(packUser(raw));
      } catch (e2) {
        const m2 = String(e2.message || e2);
        if (m2.startsWith("CF_CHALLENGE")) return withExpiry({ ok: false, loggedIn: false, cfChallenge: true, error: "Cloudflare 挑战未通过（Node TLS 指纹，与 Cookie 无关）" });
        return withExpiry({ ok: false, loggedIn: false, error: m2 });
      }
    }
    return withExpiry({ ok: false, loggedIn: false, error: msg });
  }
}

/**
 * 关注列表：按关注时间新→旧。落盘增量同步，不要每次全量翻页。
 * 端点：GET /user/{id}/following
 *
 * 增量规则（列表按时间序）：
 *   1. 从第 0 页往后拉，直到碰上本地已有的用户 = 新增
 *   2. 合并 = 新增 + 原有（从重合点起）
 *   3. 若合并条数 < 远端 total → 中间有删关注，才继续往更旧的页找
 */
const FOLLOW_FILE = jsonDir.migrateRuntimeJson("following_cache.json"); //userdata-manifest.json file json/following_cache.json 关注列表增量缓存
const FOLLOW_LIMIT = 50;
let followingMem = null;

function mapFollowRow(r) {
  const u = unwrapUser(r) || r;
  const id = String((u && u.id) || "");
  const username = String((u && (u.username || u.name)) || "");
  if (!username && !id) return null;
  return {
    id,
    username,
    name: String((u && (u.name || u.username)) || username),
    following: true,
    createdAt: (r && r.createdAt) || (u && u.createdAt) || ""
  };
}

function followKey(u) {
  return String((u && (u.id || u.username)) || "");
}

function loadFollowingStore() {
  if (followingMem && followingMem.following) return followingMem;
  try {
    if (fs.existsSync(FOLLOW_FILE)) {
      const d = JSON.parse(fs.readFileSync(FOLLOW_FILE, "utf8"));
      if (d && Array.isArray(d.following)) {
        followingMem = d;
        return followingMem;
      }
    }
  } catch (_) {}
  followingMem = null;
  return null;
}

function saveFollowingStore(packed) {
  followingMem = packed;
  try {
    jsonDir.ensureJsonDir();
    fs.writeFileSync(FOLLOW_FILE, JSON.stringify({
      me: packed.me,
      following: packed.following,
      count: packed.count,
      updatedAt: new Date().toISOString()
    }), "utf8");
  } catch (e) {
    console.error("[iwara-api] 写入 following_cache.json 失败:", e && e.message);
  }
}

async function currentUser() {
  await ensureAccessToken(false);
  const meRaw = await fetchJson(`https://${API_HOST}/user`, { withAuth: false, retries: 1 });
  const me = unwrapUser(meRaw);
  if (!me || !me.id) throw new Error("未登录，无法获取关注列表");
  return me;
}

async function listFollowingPage(page, limit, meOpt) {
  const me = meOpt || await currentUser();
  const lim = Math.max(1, Math.min(50, parseInt(limit, 10) || 50));
  const pg = Math.max(0, parseInt(page, 10) || 0);
  const data = await fetchJson(`https://${API_HOST}/user/${encodeURIComponent(me.id)}/following?page=${pg}&limit=${lim}`, { withAuth: false, retries: 1 });
  const following = ((data && data.results) || []).map(mapFollowRow).filter(Boolean);
  return {
    me: { id: me.id, username: me.username, name: me.name },
    following,
    count: Number(data && data.count) || following.length,
    page: pg,
    limit: lim
  };
}

function packFollowing(me, list, total, extra) {
  return Object.assign({
    me,
    following: list,
    count: total != null ? total : list.length
  }, extra || {});
}

async function fetchFollowingPages(me, startPage, total, seen, out, maxPages) {
  let pages = 0;
  for (let page = startPage; page < maxPages && out.length < total; page++) {
    const data = await listFollowingPage(page, FOLLOW_LIMIT, me);
    pages++;
    if (Number.isFinite(data.count)) total = data.count;
    if (!data.following.length) break;
    for (const u of data.following) {
      const k = followKey(u);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(u);
    }
    if (data.following.length < FOLLOW_LIMIT) break;
  }
  return { total, pages };
}

/**
 * 增量同步：列表按关注时间新→旧。
 * 从 page0 拉到与本地重合 = 新增；合并 = 新增 + 原有（从重合点起）。
 * 仅当「原有+新增 < 远端总数」才继续往更旧的页找（中间有删关注或本地不完整）。
 */
async function syncFollowing(force) {
  const me = await currentUser();
  const meInfo = { id: me.id, username: me.username, name: me.name };
  const store = loadFollowingStore();
  const cached = (!force && store && store.me && store.me.id === me.id && Array.isArray(store.following))
    ? store.following
    : [];

  const first = await listFollowingPage(0, FOLLOW_LIMIT, me);
  const total = first.count || first.following.length;
  const maxPages = Math.min(120, Math.ceil((total || 1) / FOLLOW_LIMIT) + 2);

  if (!cached.length) {
    const out = first.following.slice();
    const seen = new Set(out.map(followKey).filter(Boolean));
    const r = await fetchFollowingPages(me, 1, total, seen, out, maxPages);
    const packed = packFollowing(meInfo, out, r.total, { synced: "full", fetchedPages: 1 + r.pages, added: out.length });
    saveFollowingStore(packed);
    console.log(`[iwara-api] following sync full: local=${out.length} remote=${r.total} pages=${1 + r.pages}`);
    return packed;
  }

  const cachedKey = new Set(cached.map(followKey).filter(Boolean));
  const prefix = [];
  const seen = new Set();
  let overlapKey = null;
  let page = 0;

  outer:
  for (; page < maxPages; page++) {
    const data = page === 0 ? first : await listFollowingPage(page, FOLLOW_LIMIT, me);
    const rows = data.following || [];
    if (!rows.length) break;
    for (const u of rows) {
      const k = followKey(u);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      if (cachedKey.has(k)) {
        overlapKey = k;
        break outer;
      }
      prefix.push(u);
    }
    if (rows.length < FOLLOW_LIMIT) break;
  }

  let merged;
  if (overlapKey) {
    const idx = cached.findIndex((u) => followKey(u) === overlapKey);
    const tail = idx >= 0 ? cached.slice(idx) : cached;
    const seen2 = new Set();
    merged = prefix.concat(tail).filter((u) => {
      const k = followKey(u);
      if (!k || seen2.has(k)) return false;
      seen2.add(k);
      return true;
    });
    for (const k of seen2) seen.add(k);
  } else {
    merged = prefix;
  }

  const added = prefix.length;
  let fetchedPages = page + 1;
  let mode = overlapKey ? "incr" : "no-overlap";

  // 原有+新增 < 总数 → 有删关注或本地不完整：才往更旧的页找（从当前重合页起，seen 去重）
  if (merged.length < total) {
    mode = overlapKey ? "incr-backfill" : "backfill";
    const r = await fetchFollowingPages(me, page, total, seen, merged, maxPages);
    fetchedPages += r.pages;
  }

  const packed = packFollowing(meInfo, merged, total, { synced: mode, added, fetchedPages });
  saveFollowingStore(packed);
  console.log(`[iwara-api] following sync ${mode}: added=${added} local=${merged.length} remote=${total} pages=${fetchedPages}`);
  return packed;
}

async function listFollowing(force) {
  return syncFollowing(!!force);
}

/**
 * 全量拉「我的已赞」视频 id（官方 /videos?liked=1，按时间新→旧）。
 * 只在「保存凭证验证登录成功」时调用一次做历史回填，之后本地增量，不频繁全量拉。
 * 返回 { total, ids, pages }。
 */
async function listLikedAll() {
  await ensureAccessToken(false);
  const LIMIT = 50; // 官方上限：limit>50 一律截断成 50（实测 limit=96 也只返回 50 条），用 96 会提前 break 只回填一页
  const ids = [];
  let pages = 0;
  let total = 0;
  for (let page = 0; page < 120; page++) {
    const data = await fetchJson(`https://${API_HOST}/videos?liked=1&page=${page}&limit=${LIMIT}`, { withAuth: false, retries: 1 });
    pages++;
    const rows = ((data && data.results) || []);
    if (!rows.length) break;
    total = Number(data && data.count) || total;
    for (const v of rows) {
      const id = String((v && v.id) || "").trim();
      if (id && ids.indexOf(id) < 0) ids.push(id);
    }
    if (rows.length < LIMIT) break;
  }
  return { total: total || ids.length, ids, pages };
}

/**
 * 全量拉「我的关注」并写入 like_state（官方 /user/{id}/following 分页）。
 * 只在「保存凭证验证登录成功」时调用一次做历史回填，之后本地增量。
 * 返回 { total, count, pages }。
 */
async function syncFollowedAll() {
  const me = await currentUser();
  const LIMIT = 50; // 官方上限：limit>50 一律截断成 50，用 96 会提前 break 只回填一页
  let count = 0;
  let pages = 0;
  const list = [];
  for (let page = 0; page < 120; page++) {
    const data = await fetchJson(`https://${API_HOST}/user/${encodeURIComponent(me.id)}/following?page=${page}&limit=${LIMIT}`, { withAuth: false, retries: 1 });
    pages++;
    const rows = ((data && data.results) || []).map(mapFollowRow).filter(Boolean);
    if (!rows.length) break;
    count = Number(data && data.count) || count;
    for (const u of rows) {
      list.push({ userId: u.id, username: u.username || u.name || "" });
    }
    if (rows.length < LIMIT) break;
  }
  const { markFollowedBatch } = likeState;
  markFollowedBatch(list);
  return { total: count || list.length, count: list.length, pages };
}

/** 封面 URL（i.iwara.tv；浏览器侧请走 /api/thumb 以免 DNS 污染） */
function thumbnailUrl(v) {
  if (!v) return "";
  if (typeof v.thumbnailUrl === "string" && v.thumbnailUrl) return v.thumbnailUrl;
  if (typeof v.thumbnail === "string" && /^https?:/i.test(v.thumbnail)) return v.thumbnail;
  const fileId = v.file && v.file.id;
  if (!fileId) return "";
  const n = Number.isFinite(Number(v.thumbnail)) ? Number(v.thumbnail) : 0;
  return `https://i.iwara.tv/image/thumbnail/${fileId}/thumbnail-${n}.jpg`;
}

/** 封面图字节（IP 直连 i.iwara.tv） */
function fetchCdnImage(pathname) {
  const url = "https://i.iwara.tv" + (String(pathname || "").charAt(0) === "/" ? pathname : "/" + pathname);
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = https.request({
      host: getCfIp(),
      port: 443,
      path: u.pathname,
      method: "GET",
      headers: { Host: u.hostname, "User-Agent": effectiveUA(), Referer: "https://www.iwara.tv/", Accept: "image/*,*/*" },
      agent: HTTPS_AGENT,
      servername: u.hostname
    }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error("HTTP " + res.statusCode));
      }
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve({
        buf: Buffer.concat(chunks),
        contentType: res.headers["content-type"] || "image/jpeg"
      }));
    });
    req.setTimeout(15000, () => req.destroy(new Error("图片超时")));
    req.on("error", reject);
    req.end();
  });
}

function fetchAvatar(avatarId) {
  const id = String(avatarId || "").trim();
  if (!id) return Promise.reject(new Error("缺 avatar id"));
  return fetchCdnImage("/image/avatar/" + id + "/" + id + ".jpg");
}

function fetchOneThumbnail(fileId, name) {
  const url = "https://i.iwara.tv/image/thumbnail/" + fileId + "/" + name;
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = https.request({
      host: getCfIp(),
      port: 443,
      path: u.pathname,
      method: "GET",
      headers: { Host: u.hostname, "User-Agent": effectiveUA(), Referer: "https://www.iwara.tv/", Accept: "image/*,*/*" },
      agent: HTTPS_AGENT,
      servername: u.hostname
    }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error("HTTP " + res.statusCode));
      }
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve({
        buf: Buffer.concat(chunks),
        contentType: res.headers["content-type"] || "image/jpeg"
      }));
    });
    req.setTimeout(15000, () => req.destroy(new Error("封面超时")));
    req.on("error", reject);
    req.end();
  });
}

// i.iwara.tv：thumbnail-0.jpg … thumbnail-9.jpg 经常是同一张 4824B 占位图；
// 真封面是补零 thumbnail-00.jpg … thumbnail-09.jpg。10 以上不补零才是真图。
const IWARA_PLACEHOLDER_MD5 = "a244c06f2a6369b23a5e18c9a2cb2a1b";
function isIwaraPlaceholder(buf) {
  if (!buf || buf.length !== 4824) return false;
  return crypto.createHash("md5").update(buf).digest("hex") === IWARA_PLACEHOLDER_MD5;
}

function fetchThumbnail(fileId, n) {
  // 2026-09-04：用户点名「椿: 要是被发现没穿衣服」和下面 2 个封面网页上一直错。
  // 【原代码】先拉 thumbnail-${idx}.jpg，成功（含占位图）就返回；0-9 不补零全是占位图。
  // 【改为】0-9 先补零；任一张若是 4824B 占位 MD5 则当失败试下一个。
  // 【思路】模拟三条：本地 12 张 jpg 同一 hash a244c06f…；官方 thumbnail-0.jpg=占位，thumbnail-00.jpg 才是图。
  const idx = Number.isFinite(Number(n)) ? Number(n) : 0;
  const unpadded = "thumbnail-" + idx + ".jpg";
  const padded = "thumbnail-" + String(idx).padStart(2, "0") + ".jpg";
  const names = idx < 10 ? [padded, unpadded] : [unpadded, padded];
  const uniq = [];
  for (const name of names) if (uniq.indexOf(name) < 0) uniq.push(name);
  return (async () => {
    let lastErr = null;
    for (const name of uniq) {
      try {
        const img = await fetchOneThumbnail(fileId, name);
        if (!img || !img.buf || img.buf.length <= 32) continue;
        if (isIwaraPlaceholder(img.buf)) continue;
        return img;
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error("无官方封面");
  })();
}

/**
 * 获取视频信息（移植自油猴 src/network/video.ts parseVideoInfo full 分支）
 * @param {string} id - 视频 ID
 * @returns {Promise<Object>} { type:'full', id, title, author, uploadTime, file:{name,size}, downloadUrl, quality, raw }
 */
async function getVideoInfo(id) {
  const raw = await fetchJson(`https://${API_HOST}/video/${id}`, { retries: 2 });

  // 外链视频（embedUrl）→ 无直链
  if (raw.embedUrl) {
    return { type: "external", id, title: raw.title, author: raw.user?.username, embedUrl: raw.embedUrl };
  }

  // 源列表：RAW.fileUrl（如 /file/{hash}）
  const fileUrl = raw.fileUrl;
  if (!fileUrl) throw new Error("视频缺少 fileUrl 字段");

  const sources = await fetchJson(fileUrl.startsWith("http") ? fileUrl : `https://${API_HOST}${fileUrl}`, {
    withAuth: true,
    retries: 2
  });

  if (!Array.isArray(sources) || sources.length === 0) throw new Error("无可用视频源");

  // 优先级：Source(100) > 540(99) > 360(98) > preview(1)；默认优先 source
  const PRIORITY = { Source: 100, "540": 99, "360": 98, preview: 1 };
  const sorted = sources.slice().sort((a, b) => (PRIORITY[b.name] ?? 0) - (PRIORITY[a.name] ?? 0));
  const best = sorted[0];
  if (!best || !best.src || !best.src.download) throw new Error("源缺少 download 字段");

  const downloadUrl = decodeURIComponent(`https:${best.src.download}`);

  return {
    type: "full",
    id,
    title: raw.title,
    author: raw.user?.username,
    alias: raw.user?.name,
    authorId: raw.user?.id,
    uploadTime: new Date(raw.createdAt ?? 0).getTime(),
    description: raw.body,
    private: !!raw.private,
    unlisted: !!raw.unlisted,
    thumbnail: raw.thumbnail,
    file: { id: raw.file && raw.file.id, name: raw.file && raw.file.name, size: raw.file && raw.file.size },
    quality: best.name,
    liked: !!raw.liked,
    following: !!(raw.user && raw.user.following),
    downloadUrl,
    raw
  };
}

async function postAuth(url) {
  await ensureAccessToken(false);
  try {
    return await fetchJson(url, { method: "POST", withAuth: false, retries: 1, body: {} });
  } catch (e) {
    const msg = String(e && e.message || e);
    if (/HTTP 401/.test(msg)) {
      await ensureAccessToken(true);
      return await fetchJson(url, { method: "POST", withAuth: false, retries: 1, body: {} });
    }
    // 已点赞 / 已关注：400/409 视为成功
    if (/HTTP (400|409|422)/.test(msg)) return { ok: true, already: true };
    throw e;
  }
}

/** POST /video/{id}/like → 201 */
async function likeVideo(id) {
  const vid = String(id || "").trim();
  if (!vid) throw new Error("缺视频 id");
  await postAuth(`https://${API_HOST}/video/${encodeURIComponent(vid)}/like`);
  return { ok: true };
}

/** DELETE /video/{id}/like → 200（取消点赞） */
async function unlikeVideo(id) {
  const vid = String(id || "").trim();
  if (!vid) throw new Error("缺视频 id");
  await ensureAccessToken(false);
  try {
    await fetchJson(`https://${API_HOST}/video/${encodeURIComponent(vid)}/like`, { method: "DELETE", withAuth: false, retries: 1 });
  } catch (e) {
    const msg = String(e && e.message || e);
    if (/HTTP 401/.test(msg)) {
      await ensureAccessToken(true);
      await fetchJson(`https://${API_HOST}/video/${encodeURIComponent(vid)}/like`, { method: "DELETE", withAuth: false, retries: 1 });
      return { ok: true };
    }
    // 已取消/不存在：400/404 视为成功
    if (/HTTP (400|404|409|422)/.test(msg)) return { ok: true, already: true };
    throw e;
  }
  return { ok: true };
}

/** POST /user/{userId}/followers → 201 */
async function followUser(userId) {
  const uid = String(userId || "").trim();
  if (!uid) throw new Error("缺用户 id");
  await postAuth(`https://${API_HOST}/user/${encodeURIComponent(uid)}/followers`);
  return { ok: true };
}

/** DELETE /user/{userId}/followers → 200（取消关注） */
async function unfollowUser(userId) {
  const uid = String(userId || "").trim();
  if (!uid) throw new Error("缺用户 id");
  await ensureAccessToken(false);
  try {
    await fetchJson(`https://${API_HOST}/user/${encodeURIComponent(uid)}/followers`, { method: "DELETE", withAuth: false, retries: 1 });
  } catch (e) {
    const msg = String(e && e.message || e);
    if (/HTTP 401/.test(msg)) {
      await ensureAccessToken(true);
      await fetchJson(`https://${API_HOST}/user/${encodeURIComponent(uid)}/followers`, { method: "DELETE", withAuth: false, retries: 1 });
      return { ok: true };
    }
    // 已取消/不存在：400/404/409/422 视为成功
    if (/HTTP (400|404|409|422)/.test(msg)) return { ok: true, already: true };
    throw e;
  }
  return { ok: true };
}

/** 下载时按设置自动点赞/关注；失败只记日志，不抛。成功后写入本地 liked_state（供搜索列表展示真实状态）。 */
async function autoLikeFollow(info) {
  const c = cfg.readConfig();
  const out = { liked: false, followed: false, errors: [] };
  if (!info || info.type === "external") return out;
  if (c.autoLike && !info.liked) {
    try {
      await likeVideo(info.id);
      out.liked = true;
      likeState.markLiked(info.id); // 官方列表接口 liked 恒 false，本地记录真实状态
    } catch (e) {
      out.errors.push("like: " + (e && e.message || e));
      console.error("[iwara-api] autoLike 失败:", e && e.message || e);
    }
  }
  if (c.autoFollow && info.authorId && !info.following) {
    try {
      await followUser(info.authorId);
      out.followed = true;
      likeState.markFollowed(info.authorId, info.author || info.alias || ""); // 同上：本地记录作者已关注
    } catch (e) {
      out.errors.push("follow: " + (e && e.message || e));
      console.error("[iwara-api] autoFollow 失败:", e && e.message || e);
    }
  }
  return out;
}

// ============================================================
// 列表 / 搜索
// ============================================================

/**
 * 视频列表 / 搜索（iwara /videos 接口）
 * @param {Object} q - { sort:'date'|'trending'|'views'|'rating', page, limit, user, subscribed, type, search, rating }
 */
let lastListVideosAt = 0;
const LIST_PAGE_INTERVAL_MS = 2000; // 搜索翻页限制：2 秒一页
async function listVideos(q = {}) {
  // 翻页统一限速：任意 listVideos（关键词/按时间/作者页）间隔至少 2 秒
  if (lastListVideosAt) {
    const wait = lastListVideosAt + LIST_PAGE_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  }
  lastListVideosAt = Date.now();

  const params = new URLSearchParams();
  params.set("page", String(q.page ?? 0));
  params.set("limit", String(q.limit ?? 20));
  if (q.sort && !q.search) params.set("sort", q.sort || "date");
  if (q.user) params.set("user", q.user);
  if (q.subscribed) params.set("subscribed", "true");
  if (q.type) params.set("type", q.type);
  if (q.rating && q.rating !== "all") params.set("rating", q.rating);
  // 关键词搜索必须走 /search 端点（type=videos + query），
  // /videos?search= 的结果不相关（实测「奥黛塔」只返回无关内容）。
  // 参考网页搜索：https://www.iwara.tv/search?type=videos&page=0&query=奥黛塔
  try { await ensureAccessToken(false); } catch (_) {}
  if (q.search) {
    const type = q.type || "videos";
    params.set("type", type);
    params.set("query", q.search);
    if (type === "users") {
      params.set("sort", "relevance");
      params.delete("rating");
      params.delete("user");
    } else {
      params.set("sort", "date");
    }
    const url = `https://${API_HOST}/search?${params.toString()}`;
    console.log(`[iwara-api] listVideos(search): ${url}`);
    const data = await fetchJson(url, { withAuth: false, retries: 2 });
    return data; // { results:[Video|User], count, page, limit }
  }
  const url = `https://${API_HOST}/videos?${params.toString()}`;
  console.log(`[iwara-api] listVideos: ${url}`);
  const data = await fetchJson(url, { withAuth: false, retries: 2 });
  return data; // { results:[Video], count, page, limit }
}

/** 用户资料（含 id → username 转换 / 用户视频） */
async function getUserProfile(usernameOrId) {
  const u = encodeURIComponent(String(usernameOrId || "").trim());
  // 用户主页对应 GET /profile/{username}（/user/{username} 是 404）
  return await fetchJson(`https://${API_HOST}/profile/${u}`, { withAuth: false, retries: 2 });
}

/** 评论分页（每页全部回复递归合并为纯文本，供网盘链接探测） */
async function getComments(id) {
  const out = [];
  let page = 0;
  for (;;) {
    const data = await fetchJson(`https://${API_HOST}/video/${id}/comments?page=${page}&limit=50`, { withAuth: false, retries: 1 });
    const results = data.results || [];
    for (const c of results) {
      out.push(c.body || c.text || "");
      for (const r of c.children || []) out.push(r.body || r.text || "");
    }
    if (!data.hasNext || results.length === 0) break;
    page++;
    if (page > 50) break;
  }
  return out.join("\n");
}


/** 只要封面用的 fileId + 选中序号，不拉下载源、不写视频索引。封面文件名 thumbs/<id>.jpg 就是本地索引。 */
async function getThumbMeta(id) {
  const vid = String(id || "").trim();
  if (!vid) return null;
  const raw = await fetchJson(`https://${API_HOST}/video/${vid}`, { retries: 1 });
  const fileId = raw && raw.file && raw.file.id ? String(raw.file.id) : "";
  const n = Number.isFinite(Number(raw && raw.thumbnail)) ? Number(raw.thumbnail) : 0;
  return { id: vid, fileId, thumbnail: n };
}

/**
 * 轻量视频状态（播放页「收藏/关注」按钮用）：只 GET /video/{id}，不拉文件源。
 * 返回 liked/following（官方详情接口返回值）+ authorId/author 供关注按钮。
 */
async function getVideoState(id) {
  const vid = String(id || "").trim();
  if (!vid) return null;
  const raw = await fetchJson(`https://${API_HOST}/video/${vid}`, { retries: 1 });
  const u = raw && raw.user ? raw.user : {};
  const authorId = String(u.id || "").trim();
  return {
    id: vid,
    liked: !!raw.liked,
    following: !!u.following,
    authorId,
    author: String(u.name || u.username || ""),
    username: String(u.username || u.name || ""),
    title: String(raw.title || ""),
    online: true
  };
}

module.exports = { getXVersion, checkLogin, getVideoInfo, getVideoState, listVideos, getUserProfile, getComments, ensureAccessToken, listFollowing, listFollowingPage, listLikedAll, syncFollowedAll, likeVideo, unlikeVideo, followUser, unfollowUser, autoLikeFollow, thumbnailUrl, fetchThumbnail, fetchAvatar, getThumbMeta, isIwaraPlaceholder, API_HOST, DEFAULT_UA, effectiveUA, getCfIp,
  // 下划线前缀 = 测试专用内部导出（供 test/verify-api-http-guard.cjs 直接驱动真实实现，
  // 而非在测试里复制一份逻辑；业务代码不要引用这两个名字）。
  _httpsJson: httpsJson, _cookieForRequest: cookieForRequest };