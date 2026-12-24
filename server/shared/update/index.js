// ============================================================
// 自动更新（通用包装层）：具体实现在 server/shared/update/auto-update.js，
// 本文件只负责把项目参数接上，不重复实现更新逻辑。
// 项目参数是项目专属数据（不同项目内容不同），不放 shared/：从项目侧
// server/features/update/auto-update-params.json 读取（独立文件，不占用 config.json）。
// ============================================================
"use strict";

const fs = require("fs");
const path = require("path");

const { createAutoUpdate } = require("./auto-update.js");

// 项目参数文件在项目特性目录：server/features/update/auto-update-params.json
// （本文件在 server/shared/update/，上两级到 server/，再进 features/update/）
let params = {};
const paramsPath = path.join(__dirname, "..", "..", "features", "update", "auto-update-params.json");
try {
  params = JSON.parse(fs.readFileSync(paramsPath, "utf8"));
} catch (_) {
  // 参数文件缺失（首次未配置）：用空参数，工厂默认值兜底
}

module.exports = createAutoUpdate({
  projectName: params.projectName || "",
  defaultRepo: params.defaultRepo || "",
  extraExclude: params.extraExclude || [],
  extraChmodScripts: params.extraChmodScripts || [],
});
