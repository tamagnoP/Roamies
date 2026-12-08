// Local-only build, feature 44 (queue item 8a): company. "Jarvis, we have company", said or typed alone, is matched by
// code and never sent to a model. Until "we're alone again", Roamies still works and answers, but only neutral lines are
// spoken; what would have been said is shown in its bubble as usual. A line of the persona's beats is said as it is.
// It never ends by itself: it is kept in state.json under "company" across a restart and the day turn, and at the first
// request of a new day one line says it is still on. The switch for the whole feature is "company.on" in settings/listening.json.
//
// What is spoken instead, by kind of line (speaker.mjs asks screen(kind) for every sentence while it is on):
//   reply     a reply on any route, an answer worded by code, a notice, a calendar line, a briefing, the review
//   reminder  a reminder's nudge
//   pi        pi's result
//   question  a question with buttons (pi's Send, a check-in, a calendar question); its answer window still opens
//   welcome   welcome back (feature 43)
// The same neutral line is not spoken again within REPEAT_SECONDS; later lines are shown only.
// The log gets kinds and true/false only: company {on, by}, company_still {}.
import { SMALL_WORDS, saidAlone } from './phrases.mjs';

export const COMPANY_ON_PHRASES = Object.freeze(['we have company', "we've got company"]);
export const COMPANY_OFF_PHRASES = Object.freeze(["we're alone again", 'we are alone again', 'alone again']);
export const COMPANY_ON_LINE = 'Understood.';
export const COMPANY_OFF_LINE = 'Very good. Back to normal.';
export const COMPANY_STILL_LINE = 'Still on screen only.'; // the owner, 2026-11-30 (Q7): never says "company" aloud
export const PRIVATE_REFUSED = 'Not while you have company.';
export const REPEAT_SECONDS = 30;
export const NEUTRAL = Object.freeze({
  reply: 'Something for you on screen.',
  reminder: 'A reminder for you on screen.',
  pi: 'pi has finished; the details are on screen.',
  question: 'A question for you on screen.',
  welcome: 'Welcome back. Some things for you on screen.',
});

/** Whether text is the company phrase said alone: 'on', 'off' or null. A question ("are we alone again?") is neither. */
export function companyAsk(text, fill = SMALL_WORDS) {
  if (/\?/.test(String(text ?? ''))) return null;
  if (saidAlone(text, COMPANY_ON_PHRASES, fill)) return 'on';
  if (saidAlone(text, COMPANY_OFF_PHRASES, fill)) return 'off';
  return null;
}

/** loadSettings gives calendar.dayTurnsAt in minutes since midnight (240); "HH:MM" is taken too. */
const minutesOf = (v) => { if (Number.isInteger(v) && v >= 0 && v < 1440) return v; const m = /^(\d{1,2}):(\d{2})$/.exec(String(v ?? '').trim()); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : 0; };
/** The day a moment belongs to, the day turning at dayTurnsAt (minutes since midnight, as loadSettings gives it, or
 *  "HH:MM"): "YYYY-MM-DD". */
export function dayKey(ms, dayTurnsAt = '00:00') {
  const d = new Date(ms);
  if (d.getHours() * 60 + d.getMinutes() < minutesOf(dayTurnsAt)) d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * read() / write(state): the "company" entry of state.json ({ on, since, day } or undefined). enabled(): "company.on"
 * in settings/day.json. dayTurnsAt(): "calendar.dayTurnsAt". log(kind, data): the activity log.
 * → { enabled(), on(), set(on, by), neutral(kind), newDay() }
 */
export function createCompany({ read = () => undefined, write = () => {}, enabled = () => true, dayTurnsAt = () => '00:00', log = () => {}, now = () => Date.now() } = {}) {
  const usable = (s) => !!s && typeof s === 'object' && s.on === true && typeof s.day === 'string';
  let cur = null;
  try { const s = read(); cur = usable(s) ? { on: true, since: String(s.since ?? ''), day: s.day } : null; } catch { cur = null; }
  const turn = () => { try { return dayTurnsAt(); } catch { return '00:00'; } };
  const save = () => { try { write(cur ? { ...cur } : undefined); } catch (e) { console.error('company', e); } };
  const isEnabled = () => { try { return enabled() !== false; } catch { return true; } };
  const on = () => !!cur?.on && isEnabled();
  const said = new Map();
  let still = false;
  return {
    enabled: isEnabled,
    on,
    /** It starts or ends (by: 'typed' | 'voice'). → whether that changed anything. */
    set(want, by) {
      if (!!cur?.on === !!want) return false;
      cur = want ? { on: true, since: new Date(now()).toISOString(), day: dayKey(now(), turn()) } : null;
      still = false; said.clear();
      save();
      log('company', { on: !!want, by: String(by) });
      return true;
    },
    /** The line spoken instead of a sentence of this kind: undefined when it is off or the kind is said as it is, ''
     *  when the same line was spoken in the last REPEAT_SECONDS, else the line (after the still-on line when it is due). */
    neutral(kind) {
      if (!on() || !Object.hasOwn(NEUTRAL, kind)) return undefined;
      const line = NEUTRAL[kind], t = now(), last = said.get(line);
      if (last != null && t - last < REPEAT_SECONDS * 1000) return '';
      said.set(line, t);
      if (!still) return line;
      still = false;
      return `${COMPANY_STILL_LINE} ${line}`;
    },
    /** At a request of the owner's: → true when it is on and this is the first request of a new day (the still-on line
     *  is then shown by the caller and spoken before the next neutral line). */
    newDay() {
      if (!on()) return false;
      const key = dayKey(now(), turn());
      if (key === cur.day) return false;
      cur.day = key; still = true;
      save();
      log('company_still', {});
      return true;
    },
  };
}
