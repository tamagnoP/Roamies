// Local-only build: no setting has a value the owner can't see.
//
// The settings files (~/Roamies/settings, round 3, item 4) are the owner's and Roamies never writes one. So at start-up
// Roamies writes ~/Roamies/reference instead: one file per settings file, each setting with its default, and
// fixed-in-the-app.json with what stays in code (the sandbox's lists, the guards and the fixed facts). Those files are
// for reading and copying from: nothing in Roamies reads them back, and the values used for a setting a file lacks
// come from the same table in pi.mjs they are written from. If a settings file lacks a setting, or holds a value that
// can't be used, Roamies says so once per start-up, in a bubble.
import fs from 'node:fs';
import path from 'node:path';
import { SETTINGS_FILES, fileKeyOf, settingFile, shownFile, unmoved } from './paths.mjs'; // round 3, item 4
import os from 'node:os';
import { codeReference, loadSettings, protects, readState, referenceFile, settingsDefaults, writeState } from './pi.mjs';
import { cleanMask, everydayForms, everydayLine } from './mask.mjs'; // feature 34
import { RATE, SAY } from './localvoice.mjs';
import { MOVED, movedLine, shortcutsLine, spokenFor } from './switches.mjs'; // queue item 5

const about = (key) => `Written by Roamies each time it starts, for you to read and copy from. Roamies never reads this file: your settings are in ${shownFile(key)}, and an edit here changes nothing. Each setting below is shown with its default; a setting that ${shownFile(key)} lacks, or all of them when that file isn't there, uses the value shown here. Copy this file to ${shownFile(key)} (leaving "about" out) to change one.`;
export const FIXED_FILE = 'fixed-in-the-app';
const FIXED_ABOUT = 'Written by Roamies each time it starts, for you to read. Roamies never reads this file. Everything here is fixed in the app and is shown so you can see it; no settings file changes it.';

/** What the reference folder holds, together: every setting with its default, then "reference" (what is fixed in the
 *  app). referenceFiles splits it into the files written. */
export function settingsReference(home = os.homedir()) {
  return { ...settingsDefaults(home), reference: { about: FIXED_ABOUT, ...codeReference(), voice: { program: SAY, sampleRate: RATE, fallbackVoiceVariable: 'ROAMIES_SAY_VOICE' } } };
}
/** The reference files: { <key>: { about, ...each of that file's settings with its default }, [FIXED_FILE]: { ... } }. */
export function referenceFiles(home = os.homedir()) {
  const r = settingsReference(home);
  return {
    ...Object.fromEntries(Object.entries(SETTINGS_FILES).map(([key, names]) => [key, { about: about(key), ...Object.fromEntries(names.map((n) => [n, r[n]])) }])),
    [FIXED_FILE]: r.reference,
  };
}

/** Writes the reference folder afresh, for the owner only (mode 600). What was there is replaced unread: no file in
 *  it is ever opened for reading, here or anywhere else. */
export function writeReference(home = os.homedir()) {
  const dir = referenceFile(home);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  for (const [key, body] of Object.entries(referenceFiles(home))) {
    const file = path.join(dir, `${key}.json`);
    fs.rmSync(file, { force: true }); // a new file each time, so the owner-only mode holds whatever was there
    fs.writeFileSync(file, `${JSON.stringify(body, null, 2)}\n`, { mode: 0o600, flag: 'wx' });
  }
}

const shown = (v) => { const t = JSON.stringify(v); return t.length > 80 ? `${t.slice(0, 79)}…` : t; };

/** The start-up bubble's text: which settings a settings file lacks, and which hold a value that can't be used, one
 *  line each. '' when there's nothing to say. A wrong value in a setting that protects something isn't among them: the
 *  file is then refused as a whole, and the text is the refusal line (the owner, 2026-11-28). */
export function settingsNotice(home = os.homedir()) {
  let s;
  try { s = loadSettings(home); } catch (e) { return e.message; }
  const lines = [];
  // Round 3, item 4: before anything else, the old places when they are still there, and the files that can't be used.
  if (s.oldNotice) lines.push(s.oldNotice);
  lines.push(...s.fileNotices);
  for (const m of s.misplaced) if (!protects(m.name)) lines.push(`${m.name} belongs in ${shownFile(m.belongs)}; the one in ${shownFile(m.in)} isn't used.`);
  const missing = s.missing.filter((n) => !spokenFor(n)); // queue item 5: the moved switches and shortcuts have their own lines
  for (const key of Object.keys(SETTINGS_FILES)) {
    const here = missing.filter((n) => fileKeyOf(n) === key);
    if (here.length) lines.push(`${shownFile(key)} doesn't have: ${here.join(', ')}. I'm using the values in reference/${key}.json until you add them.`);
  }
  for (const line of [movedLine(s), shortcutsLine(s)]) if (line) lines.push(line);
  for (const { name, using, why } of s.invalid) lines.push(`${settingFile(name)} has a value I can't use for: ${name}${why ? ` (${why})` : ''}. I'm using ${shown(using)}.`);
  // Feature 21: one look, so one voice: "voices" is no longer read (the owner, 2026-11-28).
  const voicesIn = Object.values(s.fileStates).find((f) => f.extra && Object.hasOwn(f.extra, 'voices'));
  if (voicesIn) lines.push(voicesLine(voicesIn.extra.voices, s.voice, Object.hasOwn(s.raw, 'voice')));
  // Feature 34: what on the masking list can't be used (these lines name words: shown, never logged).
  if (s.masking !== false) lines.push(...cleanMask(s.mask, { maxEntries: s.limits.maskEntries }).problems);
  return lines.join('\n');
}

/** The owner, 2026-11-28: a save that takes out a setting that protects something, which the file had before. before
 *  and after: loadSettings's `missing` at the two reads (before null: not known, so nothing is said). → the settings
 *  taken out, each named once, the outermost only. */
export function removedProtecting(before, after) {
  if (!Array.isArray(before) || !Array.isArray(after)) return [];
  const had = (name) => !before.some((m) => name === m || name.startsWith(`${m}.`));
  return after.filter((name) => protects(name) && had(name) && !after.some((m) => m !== name && name.startsWith(`${m}.`)));
}
const valueAt = (o, name) => name.split('.').reduce((v, k) => (v && typeof v === 'object' ? v[k] : undefined), o);
/** The default a setting takes, in words for the notice. */
function defaultWords(name, value) {
  if (name === 'mask') return 'an empty list, so no word is masked';
  if (Array.isArray(value)) return value.length ? shown(value) : 'an empty list';
  if (value && typeof value === 'object') return `the values under it in reference/${fileKeyOf(name)}.json`;
  if (value === '') return 'empty ("")';
  return shown(value);
}
/** The notice for settings taken out (removedProtecting), one line each; '' for none. No refusal: each takes its
 *  default. */
export function removedNotice(names, home = os.homedir()) {
  const d = settingsDefaults(home);
  return names.map((n) => (MOVED.includes(n) ? `${n} was taken out of ${settingFile(n)}, so the stricter of its default and what the menu had is used until you add it again.` : `${n} was taken out of ${settingFile(n)}, so it now takes its default: ${defaultWords(n, valueAt(d, n))}.`)).join('\n');
}

/** The notice for a settings file that still has "voices": it is no longer read, and the line to add for the voice it
 *  gave the JARVIS look (or the first one), unless "voice" already says it. */
export function voicesLine(voices, voice, hasVoice) {
  const named = voices && typeof voices === 'object' && !Array.isArray(voices) ? Object.entries(voices).filter(([, v]) => typeof v === 'string' && v.trim()) : [];
  const keep = (named.find(([k]) => k.toLowerCase() === 'jarvis') ?? named[0])?.[1]?.trim() ?? '';
  const head = 'A settings file still has "voices", which is no longer read: there is one look, so one voice.';
  if (!keep || (hasVoice && voice === keep)) return `${head} You can take it out.`;
  return `${head} To keep ${JSON.stringify(keep)}, add the line "voice": ${JSON.stringify(keep)} to ${settingFile('voice')}, and take "voices" out.`;
}

/** At start-up: the reference file is written and the notice worked out. Never throws; → the notice ('' for none). */
export function startupSettings(home = os.homedir()) {
  const notice = [settingsNotice(home), everydayNotice(home)].filter(Boolean).join('\n'); // first: this makes the folder
  try { if (!unmoved(home)) writeReference(home); } catch (e) { return [notice, `I couldn't write the reference files in ~/Roamies/reference (${e.message}).`].filter(Boolean).join('\n'); }
  return notice;
}

/** Feature 34: the masking list's entries that are also everyday words (macOS's word list), said once for each
 *  version of the list (state.json "masks.warned"), not at every start-up. '' when there's nothing to say. */
export function everydayNotice(home = os.homedir(), wordsFile = undefined) {
  try {
    const s = loadSettings(home);
    if (s.masking === false) return '';
    const { entries } = cleanMask(s.mask, { maxEntries: s.limits.maskEntries });
    if (!entries.length) return '';
    const forms = everydayForms(entries, wordsFile), key = JSON.stringify(forms), st = readState(s.dir);
    if (!forms.length || st.masks?.warned === key) return '';
    writeState(s.dir, { ...st, masks: { ...(st.masks ?? {}), warned: key } });
    return everydayLine(forms);
  } catch { return ''; }
}

/** A notice held until it can be shown. The function returned is called whenever that may have changed, with
 *  whether it can be shown now; the first time it can, it is shown, once. A notice is never dropped. */
export function heldNotice(text, show) {
  let left = String(text ?? '');
  return (can) => { if (!left || !can) return false; const t = left; left = ''; show(t); return true; };
}
