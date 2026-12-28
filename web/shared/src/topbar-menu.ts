// 顶栏「更多」面板（内核共享）：桌面右上角下拉，手机底部操作面板。
// 手机端把顶栏的用户徽章/服务器时间（app-bar-info）挪进面板里展示（关闭时面板不显示），
// 窗口跨断点时放回顶栏。既有 id（#UserBadge/#serverTime/#btn-userscript/#logoutBtn）不变，
// user-badge / session / theme 的绑定零改动。
import { $ } from "./utils.ts";
import { elementId } from "./element-prefix.ts";

const MOBILE_MEDIA_QUERY = "(max-width: 899px)";

export function bindTopbarMenu() {
  const moreButton = $("#" + elementId("more-button"));
  const menu = $("#" + elementId("bar-menu"));
  const backdrop = $("#" + elementId("bar-backdrop"));
  const barInfo = $("#" + elementId("bar-info"));
  if (!moreButton || !menu) return;
  const topbarRight = moreButton.parentElement;
  const topbar = menu.closest(".app-bar");
  const mobileQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
  let opened = false;

  // 手机把 barInfo 挪进面板；桌面放回顶栏最前面
  const placeBarInfo = () => {
    if (!barInfo || !topbarRight) return;
    if (mobileQuery.matches) {
      if (barInfo.parentElement !== menu) menu.insertBefore(barInfo, menu.firstElementChild);
    } else if (barInfo.parentElement !== topbarRight) {
      topbarRight.insertBefore(barInfo, topbarRight.firstElementChild);
    }
  };

  const setOpened = (nextOpened: boolean) => {
    if (nextOpened === opened) return;
    opened = nextOpened;
    menu.classList.toggle("open", nextOpened);
    // 顶栏是 sticky + z-index 的层叠上下文，面板的 fixed + 高 z-index 逃不出去：
    // 打开时给顶栏加类抬高它自己，手机的底部导航才不会压在面板上面
    if (topbar) topbar.classList.toggle("app-bar-menu-open", nextOpened);
    moreButton.setAttribute("aria-expanded", nextOpened ? "true" : "false");
    if (backdrop) backdrop.hidden = !(nextOpened && mobileQuery.matches);
    if (nextOpened) {
      const firstFocusable = menu.querySelector("a[href], button:not([disabled])") as HTMLElement | null;
      if (firstFocusable) firstFocusable.focus();
    } else {
      moreButton.focus();
    }
  };

  moreButton.addEventListener("click", () => setOpened(!opened));
  if (backdrop) backdrop.addEventListener("click", () => setOpened(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && opened) setOpened(false);
  });
  document.addEventListener("click", (event) => {
    if (!opened || mobileQuery.matches) return;
    const target = event.target as Node | null;
    if (!menu.contains(target) && !moreButton.contains(target)) setOpened(false);
  });
  mobileQuery.addEventListener("change", () => {
    if (opened) setOpened(false);
    placeBarInfo();
  });
  placeBarInfo();
}
