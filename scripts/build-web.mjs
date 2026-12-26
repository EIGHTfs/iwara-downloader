// 前端构建脚本：web/src/ → web/app.js（单文件 IIFE 产物，产物入库）。
//
// 为什么产物要入库：本项目的分发是 GitHub auto-update 搬运文件，不在部署端执行构建。
// 所以 web/app.js 必须是仓库里的真实文件，不能靠部署端本地编译。
//
// 为什么用 esbuild：能把 ES 模块打包成浏览器可直接加载的 IIFE，且同一份源码 + 同一份配置
// 产出的字节完全一致（无时间戳、无随机 id）——"产物可重现" 校验（--check）才成立。
//
// 用法：
//   node scripts/build-web.mjs           生成产物并写盘
//   node scripts/build-web.mjs --check   校验「已入库产物 == 当前源码构建结果」，不一致退出码 1
//
// 本机注意（2026-12-21）：工作区在 CIFS 上（noexec），npm 装出来的 esbuild 二进制无法执行。
// 可用 ESBUILD_PATH 指向一个已装好 esbuild 的目录（如在 $HOME/gbmd-tools/node_modules/esbuild）：
//   ESBUILD_PATH=/path/to/node_modules/esbuild node scripts/build-web.mjs
// 其它机器直接 npm i 后用默认的 "esbuild" 即可（ESBUILD_PATH 不设时按普通依赖解析）。
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const esbuild = require(process.env.ESBUILD_PATH || "esbuild");

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENTRY_FILE = path.join(projectRoot, "web/product/main.ts");
const OUTPUT_FILE = path.join(projectRoot, "web/app.js");

// 产物头部标记：让后来者一眼看出这是生成物，不要直接编辑。
const OUTPUT_BANNER = "/* 本文件由 scripts/build-web.mjs 从 web/src/ 生成，请勿手改。 */";

// 构建参数必须保持不变，否则产物字节会变、--check 会误报不一致。
const BUILD_OPTIONS = {
  bundle: true,
  format: "iife",
  globalName: "IwaraWeb",   // 让测试（vm 沙箱）能取到导出的纯渲染函数
  target: "es2022",
  charset: "utf8",
  minify: false,
  // 源码里的注释要保留（本项目把设计约束写在注释里），但第三方许可注释不打包。
  legalComments: "none",
  banner: { js: OUTPUT_BANNER },
  logLevel: "warning",
};

const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

async function buildTo(outfile) {
  await esbuild.build({ ...BUILD_OPTIONS, entryPoints: [ENTRY_FILE], outfile });
  return readFileSync(outfile);
}

const isCheckMode = process.argv.includes("--check");

if (isCheckMode) {
  const scratchDir = path.join(tmpdir(), `iwara-web-build-${process.pid}`);
  const scratchFile = path.join(scratchDir, "app.js");
  try {
    mkdirSync(scratchDir, { recursive: true });
    const freshBytes = await buildTo(scratchFile);
    const committedBytes = readFileSync(OUTPUT_FILE);
    const freshHash = sha256(freshBytes);
    const committedHash = sha256(committedBytes);
    if (freshHash !== committedHash) {
      console.error("❌ web/app.js 与源码不一致：改了 web/src/ 却忘了重建，或有人手改了产物。");
      console.error(`   已入库产物 sha256: ${committedHash}（${committedBytes.length} 字节）`);
      console.error(`   源码构建  sha256: ${freshHash}（${freshBytes.length} 字节）`);
      console.error("   修复：node scripts/build-web.mjs");
      process.exit(1);
    }
    console.log(`✅ 产物与源码一致（sha256 ${freshHash.slice(0, 16)}…，${freshBytes.length} 字节）`);
  } finally {
    rmSync(scratchDir, { recursive: true, force: true });
  }
} else {
  const bytes = await buildTo(OUTPUT_FILE);
  writeFileSync(OUTPUT_FILE, bytes);
  console.log(`✅ 已生成 web/app.js（${bytes.length} 字节，sha256 ${sha256(bytes).slice(0, 16)}…）`);
}
