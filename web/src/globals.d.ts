// 浏览器全局声明（2026-12-23，从 app.js 拆 TS 时补）
// - 其它脚本（search-date-range.js）暴露在 window 上的对象
// - 页面/脚本互访的 window 动态属性（partialRefresh 等）
//   统一用索引签名兜底：这些是历史遗留的全局约定，逐个补类型不划算，后续整理时再收。
declare global {
  interface Window { [key: string]: any }
  // 从 app.js 拆 TS 时这批代码仍是「老 JS 风格」：从 querySelector / event.target 拿到的通用
  // Element 上直接读 value/checked/dataset/closest。逐处补 as HTMLInputElement 太吵，
  // 先给 Element/EventTarget 加索引签名让它们放行；后续整理时再逐个收窄。
  interface Element { [key: string]: any }
  interface EventTarget { [key: string]: any }
  const SearchDateRange: any;
}
export {};
