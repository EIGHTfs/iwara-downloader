// 界面元素命名前缀（唯一来源）：改版新增的顶栏 / 菜单等 DOM id 与 class 统一用这里的前缀拼，
// 不在调用处写死前缀。静态 HTML / CSS 无法 import，字面量以这里的 ELEMENT_PREFIX 为准。
// 服务端对应 server/config/prefix.ts 的 domId()。
export const ELEMENT_PREFIX = "app";

/** DOM id：<ELEMENT_PREFIX>-<name>（与静态 HTML 里的写法一致） */
export function elementId(name: string): string {
  return `${ELEMENT_PREFIX}-${name}`;
}
