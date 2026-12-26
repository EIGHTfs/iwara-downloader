import { $ } from "../shared/src/utils.ts";

export function tickClock() {
  const dateEl = $("#serverDate");
  const clockEl = $("#serverClock");
  const el = $("#serverTime");
  if (!el && !dateEl && !clockEl) return;
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const date = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const time = pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  if (dateEl) dateEl.textContent = date;
  if (clockEl) clockEl.textContent = time;
  if (!dateEl && el) el.textContent = date + " " + time;
}
