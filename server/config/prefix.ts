/**
 * 前缀与命名：全项目**只有这一个地方**出现品牌前缀。
 *
 * 改前缀 = 只改下面 PREFIX 这一行；其余位置一律通过 helper 取名，不写死字面量。
 * test/prefix.test.cjs 会扫源码验证（前缀字面量除本文件外不得出现）。
 *
 * 为什么集中：前缀散落各处时，换一次就得全仓替换，漏一处就会和别的脚本撞 id / 撞存储键。
 * RETIRED_PREFIXES 是「用过的旧前缀」——改名时追加进来，门禁禁止它们再出现在源码里
 * （自动替换改不到注释、测试标题、文档里的旧前缀，它们会安静地变成错误的文档）。
 *
 * 与 GameBanana 项目（server/config/prefix.ts）同一套 helper 形状，只改 PREFIX。
 *
 * 门禁豁免（不是「前缀命名」，同形但不是品牌前缀）：站点域名 `iwara.tv`、项目名
 * `iwara-downloader`、模块/日志名 `iwara-api` —— 见 test/prefix.test.cjs 的 ALLOW 列表。
 */
export const PREFIX = "iwara";

/** 用过的旧前缀（源码与注释里出现任何一个都会被门禁拦下） */
export const RETIRED_PREFIXES = ["gbmd", "gb"];

/** 页面内标识（DOM id、自定义元素标签名等） */
export function domId(name) { return `${PREFIX}-${name}`; }

/** localStorage 键 */
export function storageKey(name) { return `${PREFIX}-${name}`; }

/** 页面内 class（topbar 登录徽章三态） */
export function className(name) { return `${PREFIX}-${name}`; }

/** cookie 名（iwara_session） */
export function cookieName(name) { return `${PREFIX}_${name}`; }

/** 环境变量名（IWARA_XXX） */
export function envName(name) { return `${PREFIX.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_${name}`; }

/** 内嵌索引的 script 标签 id（iwara-index） */
export function scriptTagId(name) { return `${PREFIX}-${name}`; }

/** API 路径（/api/iwara-xxx；iwara 目前没有前缀型 API 路径，保留 helper 与 gbmd 对齐） */
export function apiPath(name) { return `/api/${PREFIX}-${name}`; }

/** 通用：前缀 + 连字符 + 名字（文件后缀 / schema 名 / 导出文件前缀等） */
export function prefixed(name) { return `${PREFIX}-${name}`; }
