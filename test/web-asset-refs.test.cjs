// test/web-asset-refs.test.cjs —— 前端页面引用的静态资源必须都存在
//
// 2026-12-24：iwara 播放页样式丢了 —— 阶段 1 把 style.css 拆成 styles/*.css 后，
// 只改了 assembler 渲染的三页（index/login/setup），play.html 是静态搬过来的、没改，
// 仍引用已不存在的 style.css → 播放页样式 404。本测试防同类漏改再犯：
// 扫 web/*.html 的 link/script/img 静态引用，逐个断言文件存在（动态拼接的引用跳过）。
const { makeLog, loggedTest } = require("./helpers/test-log.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const log = makeLog("web-asset-refs");
const WEB_DIR = path.join(__dirname, "..", "web");

// 收集 html 里写死的本地引用（跳过 http(s)://、data:、以及含拼接的表达式）
function collectStaticRefs(htmlText) {
  const refs = [];
  const re = /(?:href|src)\s*=\s*"([^"]+)"/g;
  let m;
  while ((m = re.exec(htmlText)) !== null) {
    const raw = m[1].trim();
    if (!raw) continue;
    if (/^(https?:)?\/\//.test(raw) || raw.startsWith("data:")) continue;
    if (raw.includes("${") || raw.includes("'") || raw.includes("+")) continue; // 动态拼接，不静态校验
    if (raw.split("?")[0].endsWith(".user.js")) continue; // 油猴脚本由 server 路由从 scripts/ 提供，不是 web/ 静态文件
    refs.push(raw.split("#")[0].split("?")[0]);
  }
  return refs;
}

loggedTest(log, "web/*.html 的静态 link/script/img 引用都能在 web/ 下找到文件", async () => {
  const htmlFiles = fs.readdirSync(WEB_DIR).filter((f) => f.endsWith(".html"));
  assert.ok(htmlFiles.length > 0, "web/ 下应有 html 页面");
  const missing = [];
  let checked = 0;
  for (const file of htmlFiles) {
    const html = fs.readFileSync(path.join(WEB_DIR, file), "utf8");
    for (const ref of collectStaticRefs(html)) {
      const rel = ref.startsWith("/") ? ref.slice(1) : ref;
      const target = path.join(WEB_DIR, rel);
      checked += 1;
      if (!fs.existsSync(target)) missing.push(file + " -> " + ref);
    }
  }
  log.info("扫描 " + htmlFiles.length + " 个 html，" + checked + " 个静态引用");
  assert.deepEqual(missing, [], "存在找不到文件的静态引用（改样式/脚本结构后记得同步所有页面）");
});

loggedTest(log, "html 不得再引用已拆掉的 style.css（样式已改 styles/*.css 分文件）", async () => {
  const htmlFiles = fs.readdirSync(WEB_DIR).filter((f) => f.endsWith(".html"));
  const bad = htmlFiles.filter((f) => fs.readFileSync(path.join(WEB_DIR, f), "utf8").includes('href="style.css"'));
  assert.deepEqual(bad, [], "这些页面还在引用 style.css：" + bad.join(", "));
  assert.equal(fs.existsSync(path.join(WEB_DIR, "style.css")), false, "web/style.css 不应存在（已拆 styles/）");
});
