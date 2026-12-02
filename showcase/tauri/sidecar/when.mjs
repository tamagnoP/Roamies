// Ours (the owner, 2026-12-02): one wording for dates and times everywhere, in the 24-hour form: a day is "Thursday 3
// December", a day with a time "Thursday 3 December, 09:00", a time "09:00". "today at 16:30" and "tomorrow at 16:30"
// stay as they are. Pure: the Mac's own clock and time zone, never its locale's wording.

export const WEEKDAYS = Object.freeze(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
export const MONTHS = Object.freeze(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']);
const pad = (n) => String(n).padStart(2, '0');

/** "09:00"; with seconds, "09:00:45" when they aren't zero. */
export function hm(ms, { seconds = false } = {}) {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}${seconds && d.getSeconds() ? `:${pad(d.getSeconds())}` : ''}`;
}
/** "Thursday 3 December". */
export function dayWords(ms) {
  const d = new Date(ms);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
/** "Thursday 3 December, 09:00" (seconds: "09:00:45" when they aren't zero). */
export const whenWords = (ms, { seconds = false } = {}) => `${dayWords(ms)}, ${hm(ms, { seconds })}`;
/** The stamp on each of his messages to Claude: "Wednesday 2 December 2026, 20:41:07 Europe/Lisbon". */
export function stampWords(ms, timeZone) {
  const d = new Date(ms);
  return `${dayWords(ms)} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${timeZone ? ` ${timeZone}` : ''}`;
}
/** The list on screen, short: "09:00" today, "yday 09:00" within the last day, "Thu 09:00" within six days ahead,
 *  else "3 Dec". */
export function shortWhen(ms, now = Date.now()) {
  const d = new Date(ms), t = hm(ms);
  if (ms < now && now - ms < 864e5 && new Date(now).toDateString() !== d.toDateString()) return `yday ${t}`;
  if (d.toDateString() === new Date(now).toDateString()) return t;
  if (ms - now < 6 * 864e5 && ms > now) return `${WEEKDAYS[d.getDay()].slice(0, 3)} ${t}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}
