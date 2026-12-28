// 主题初始化（共享内核）：进页面立即应用上次选择的主题，防闪烁。
// 白天模式为默认；夜间模式 = <html data-theme="night">。
// 必须在 <head> 内同步加载（无 defer/async），DOM 解析前生效，避免闪烁。
// 主题存储键由页面在 <html data-theme-key="..."> 上声明（各产品前缀不同，内核不写死品牌名）。
try {
  const key = document.documentElement.getAttribute("data-theme-key");
  if (key && localStorage.getItem(key) === "night") document.documentElement.setAttribute("data-theme", "night");
} catch (_) {}
