# web/ — 前端（纯消费 /api，不再由服务端拼装 HTML）

> 2026-12-23 起从 `server/public/` 迁出（见 `ai-work-archive/开发者文档/gbmd与iwara前后端分离与重构方案-20261221.md`）。
> **迁移进行中**：Phase 0 只建了骨架（本文件 + `api-client.ts`），页面文件在 Phase 1 搬。

## 目录约定

| 路径 | 作用 |
|---|---|
| `index.html` | 完整页面（Phase 1 由原 fragment 一次性合成） |
| `src/` | 模块源码（TS，esbuild 打包） |
| `app.js` | 构建产物（**入库** —— 自动更新只搬文件、不跑构建） |
| `api-client.ts` | 统一 API 客户端（同源 `/api`；cookie + Bearer 兜底；401 → `/login.html`） |
| `components/` | 单文件 Web Components（站点无关的跨项目复用：auto-update-settings 等） |
| `styles/` | 样式 + 主题 token（`themes/day.css`、`night.css`） |

## 约定

- 前端只调 `/api/*`，不依赖服务端拼装的 HTML / `@frag` / `@brand`。
- server 继续托管 `web/`（同源，不做 CORS）。
- 类型检查：`tsc -p tsconfig.web.json`（`npm run typecheck` 会跑）。
- 改 `src/` 后要重建 `app.js`（`scripts/build-web.mjs`，Phase 1 起）。
