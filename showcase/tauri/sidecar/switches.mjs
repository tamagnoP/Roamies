// Local-only build (the owner's queue, item 5, 2026-11-29): the tray menu's switches that protect something moved to
// settings.json, where only the owner changes them; the menu shows them greyed. The shortcuts moved there too.
//
// While one of the four isn't in settings.json yet, the stricter of its default and what the menu had is used, so
// nothing gets looser. What the menu had is kept in sidekick.json as it was when this build first started
// ("moved"), read for this and never written again. autoListenQuestions was already in settings.json, where it meant
// "with Auto-Listen on in the menu"; it now decides alone, so what the menu's Auto-Listen had is kept as a cap on it
// until the other three are in the file too: the block that adds them is the owner's decision about all four.
// While settings.json can't be used, the strict side holds for all four.
import { samePair, writeChord } from './platform.mjs';

export const MOVED = ['allowActions', 'autoListenQuestions', 'muteWhileTalking', 'talkKeys'];
/** The strict side of each, used while settings.json can't be used. */
export const STRICT = Object.freeze({ allowActions: false, autoListenQuestions: false, muteWhileTalking: true, talkKeys: false });
/** The menu's old ids and the guide's old messages: they change nothing now (logged as switch_refused). */
export const REFUSED_MENU = ['actions', 'autolisten', 'mutetalk', 'voice'];
export const REFUSED_GUIDE = ['set_actions', 'set_keys'];
/** The shortcuts in settings.json and their old names in sidekick.json's "keys". */
export const SHORTCUT_KEYS = { talk: 'talk', typeToAsk: 'write', show: 'summon', askAboutArea: 'snap', list: 'list' };

const stricter = (name, a, b) => (STRICT[name] ? a || b : a && b);

/** What the menu had, from sidekick.json as it was read (its defaults for what it lacked). */
export function menuHad(saved) {
  const o = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  return {
    switches: { allowActions: o.allowActions === true, autoListenQuestions: o.autoListen === true, muteWhileTalking: o.muteWhileTalking !== false, talkKeys: o.voice !== false },
    keys: o.keys && typeof o.keys === 'object' && !Array.isArray(o.keys) ? { ...o.keys } : null,
  };
}

const lacks = (s, name) => s.missing.some((m) => m === name || name.startsWith(`${m}.`));
/** The four not yet decided in settings.json: those it lacks, and autoListenQuestions while any other one is lacking. */
export function undecided(s) {
  const out = MOVED.filter((n) => lacks(s, n));
  if (out.length && !out.includes('autoListenQuestions')) out.push('autoListenQuestions');
  return MOVED.filter((n) => out.includes(n));
}

/** The values in use. s: loadSettings's result, or null when settings.json can't be used; had: menuHad(...).switches. */
export function applied(s, had) {
  if (!s) return { ...STRICT };
  const u = undecided(s), h = had ?? menuHad({}).switches;
  return Object.fromEntries(MOVED.map((n) => [n, u.includes(n) ? stricter(n, !!s[n], !!h[n]) : !!s[n]]));
}

const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** The start-up line while any of the four isn't decided; '' when all are. */
export function movedLine(s) {
  const u = undecided(s);
  if (!u.length) return '';
  return `Four switches moved to settings.json, where only you change them: ${MOVED.join(', ')}. Until you add ${u.length === MOVED.length ? 'them' : list(u)}, the stricter value is used.`;
}
/** The start-up line while a shortcut isn't in settings.json; '' when all are. */
export function shortcutsLine(s) {
  const gone = Object.keys(SHORTCUT_KEYS).filter((n) => lacks(s, `shortcuts.${n}`));
  if (!gone.length) return '';
  return `Your shortcuts moved to settings.json ("shortcuts"). Until you add ${gone.length === 5 ? 'them' : list(gone.map((n) => `shortcuts.${n}`))}, the ones you set before are used.`;
}
/** Whether a name is one the two lines above speak for, so the usual "doesn't have" line leaves it out. */
export const spokenFor = (name) => MOVED.includes(name) || name === 'shortcuts' || name.startsWith('shortcuts.');

const accel = (a) => String(a).toLowerCase();
/** The shortcuts in use, in sidekick's names ({ talk, write, summon, snap, list }). s: loadSettings's result; old:
 *  what sidekick.json had ("keys"); ok: loadSettings's checks for each part; stand: standDown.shortcut. A part
 *  settings.json lacks is the one set before, when it still passes the checks and clashes with none written. */
export function appliedKeys(s, old, { ok, platform, stand }) {
  const out = {}, fromOld = new Set();
  for (const [n, k] of Object.entries(SHORTCUT_KEYS)) {
    if (!lacks(s, `shortcuts.${n}`) || !old || !ok[n](old[k])) { out[k] = s.shortcuts[n]; continue; }
    out[k] = Array.isArray(old[k]) ? [...old[k]] : old[k]; fromOld.add(k);
  }
  if (fromOld.has('write') && samePair(out.write, out.talk)) { out.write = s.shortcuts.typeToAsk; fromOld.delete('write'); }
  if (fromOld.has('talk') && samePair(out.write, out.talk)) { out.talk = s.shortcuts.talk; fromOld.delete('talk'); }
  for (const k of ['summon', 'snap', 'list']) {
    if (!fromOld.has(k)) continue;
    const others = ['summon', 'snap', 'list'].filter((o) => o !== k).map((o) => accel(out[o]));
    if (others.includes(accel(out[k])) || accel(out[k]) === accel(stand)) out[k] = s.shortcuts[{ summon: 'show', snap: 'askAboutArea', list: 'list' }[k]];
  }
  return { ...out, write: writeChord(platform, out.talk, out.write) };
}

