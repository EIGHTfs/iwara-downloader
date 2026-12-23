// 公开接口（/api/settings）的脱敏实现 —— 2026-12-23：从 server/app.js 抽出来，
// 让 app.js 与 test/api-contract.test.cjs 用同一份（此前测试里各自复制了一份，会不同步）。
// 做法同 Lumigather publicConfig：按「键名集合」递归剥离凭据类字段，不在顶层逐个 if。
"use strict";

// 公开接口绝不下发的字段名（凭据类，含浏览器不可见的密码哈希）。
// 新增配置项若含凭据，必须补到这里。
// 为什么用键名集合而不是逐个 if：这类字段散落在嵌套对象里（如 autoUpdate.githubToken），
//   写死单点剥离下次加配置又会漏 —— 用键名规则一次性覆盖。
const SECRET_CONFIG_KEYS = new Set([
  "githubtoken", "token", "accesstoken", "secret", "password", "passwordhash",
  "passwordsalt", "credential", "credentials", "privatekey", "apikey",
]);

// 递归剥离凭据类字段（深度上限防止异常嵌套）。
function stripSecretKeys(value, depth = 0) {
  if (depth > 3 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => stripSecretKeys(item, depth + 1));
  const cleaned = {};
  for (const [key, item] of Object.entries(value)) {
    if (SECRET_CONFIG_KEYS.has(String(key).toLowerCase())) continue;
    cleaned[key] = stripSecretKeys(item, depth + 1);
  }
  return cleaned;
}

function publicSettings(c) {
  // 凭据必须按键名递归剥离，不能只在顶层挑几个键删掉：嵌套对象里的凭据一样不能下发。
  // autoUpdate 配置已移到独立文件，不再随站点配置下发；旧 config.json 里残留的 autoUpdate 也显式剔掉。
  const sanitized = stripSecretKeys(c);
  const { passwordHash, passwordSalt, iwaraCookie, iwaraToken, iwaraAccessToken, aria2Token, autoUpdate, ...safe } = sanitized;
  return Object.assign({}, safe, {
    hasCookie: !!(iwaraCookie && String(iwaraCookie).trim()),
    hasToken: !!(iwaraToken && String(iwaraToken).trim()),
    hasAria2Token: !!(aria2Token && String(aria2Token).trim())
  });
}

module.exports = { SECRET_CONFIG_KEYS, stripSecretKeys, publicSettings };
