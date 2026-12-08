// Local-only build, feature 42 (queue item 8b): the self-check. Roamies gathers what is already known about its own
// parts into one list, a minute after it starts and every "selfCheck.everyMinutes" after that. Nothing is started, and
// nothing is asked of a model or a server to find out: the settings, Super Productivity closed at the last sync, the
// last Claude request failing at sign-in, the local model failing to start, the voice helper stopped for good, a
// permission lost after it had been given, a shortcut another app holds, the vault or a project folder gone, the disk
// nearly full, and the claude program's machine-wide policy file pointing Claude elsewhere.
//
//   - One line when something needs him (two or more: one line naming them, the bubble listing each with its remedy),
//     unasked, through the speaking budget (quiet.mjs, kind "selfCheck"). Each problem is said once a day at most
//     (calendar.dayTurnsAt); what was said is kept in state.json by kind, never with its text.
//   - The settings, the local model and a taken shortcut already say themselves when they happen: the self-check lists
//     them and doesn't say them again.
//   - "Jarvis, is everything all right?" (said or typed alone) is answered here, by code, from the last check, with
//     the folders, the disk and the policy file read again.
//   - The vault (the owner, 2026-11-30): the folder set in settings/day.json, whether or not Obsidian ever opened it
//     (.obsidian is not looked at). It counts as gone when the folder, once seen, isn't there, or when it is there but
//     what Roamies wrote in it is missing: its daily-note folder holds no daily note (YYYY-MM-DD.md) from before today,
//     once one was seen there. Roamies writes today's note again in a vault folder made anew, so today's doesn't count.
//     An empty or brand-new vault is not a problem. The project counts as gone once it was seen; each folder in
//     "projects" always.
//
// The policy file (guarantee 12): only four values are read from it, env.ANTHROPIC_BASE_URL and the three
// CLAUDE_CODE_USE_* switches, and only whether each is set is kept, for the self-check's line. Nothing else of it is
// read into the check, kept or logged.
//
// The log gets kinds and counts only: self_check {n, kinds}, self_check_said {kinds}.
import fs from 'node:fs';
import path from 'node:path';
import { SMALL_WORDS, saidAlone } from './phrases.mjs';
import { dayKey } from './company.mjs';

export const START_SECONDS = 60;
export const GB = 1e9;
export const POLICY_FILE = '/Library/Application Support/ClaudeCode/managed-settings.json';
export const POLICY_KEYS = Object.freeze(['ANTHROPIC_BASE_URL', 'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CODE_USE_FOUNDRY']);
export const ANTHROPIC_ADDRESS = 'https://api.anthropic.com';
/** Every kind of problem, in the order they are listed. */
const DATED = /^\d{4}-\d{2}-\d{2}\.md$/;
export const KINDS = Object.freeze(['settings', 'superProductivity', 'signIn', 'localModel', 'voiceHelper', 'screen', 'accessibility', 'microphone', 'speech', 'shortcut', 'vault', 'project', 'projects', 'disk', 'policy']);
/** Kinds that say themselves when they happen (settingsproblem, modelserver, the shortcut notice): listed, not said. */
export const SAID_ELSEWHERE = Object.freeze(['settings', 'localModel', 'shortcut']);
/** The permissions the shell reads (the voice helper's --perms, the hands helper's trusted). */
export const PERMS = Object.freeze({ screen: 'screen', accessibility: 'accessibility', microphone: 'mic', speech: 'speech' });
export const CHECK_PHRASES = Object.freeze(['is everything all right', 'is everything alright', 'is everything ok', 'is everything okay', 'everything all right', 'everything alright', 'everything ok', 'everything okay', 'are we all right', 'are we alright', 'all systems go']);
/** Said or typed alone, with the small words every phrase answered by code shares. */
export const isCheckAsk = (text, fill = SMALL_WORDS) => saidAlone(text, CHECK_PHRASES, fill);

const NUMBER = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const count = (n) => NUMBER[n] ?? String(n);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const and = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
const gb = (bytes) => (Math.floor((bytes / GB) * 10) / 10).toFixed(1);
const SHORTCUT_DOES = { summon: 'showing Roamies by key', snap: 'asking about an area by key', list: 'showing the list by key', stand: 'standing down by key' };
const PERM_WORDS = {
  screen: ['Screen Recording', "I can't see the screen", 'Screen Recording'],
  accessibility: ['Accessibility', "I can't read or use other apps", 'Accessibility'],
  microphone: ['The microphone', "I can't hear you", 'Microphone'],
  speech: ['Speech Recognition', "I can't understand what you say", 'Speech Recognition'],
};

/** A problem's words: short (for the line naming several), line (said: problem, so what, remedy) and shown (the line,
 *  with a path where there is one: shown, never said). */
export function words(p) {
  const w = (short, line, where = '') => ({ short, line, shown: where ? `${line} (${where})` : line });
  switch (p.kind) {
    case 'settings': return w("the settings can't be used", "The settings can't be used, so requests are refused. The bubble about it says what to change.");
    case 'superProductivity': return w("Super Productivity isn't running", "Super Productivity isn't running, so the plan can't sync. Opening it puts that right.");
    case 'signIn': return w("Claude's sign-in has expired", `Claude's sign-in has expired, so Claude can't answer. ${p.where ?? 'Sign In… in the icon\'s menu'} renews it.`);
    case 'localModel': return w("the local model can't be started", p.text ? String(p.text) : "The local model can't be started, so the local route can't answer. Check \"local.start\" in settings/models.json.");
    case 'voiceHelper': return w('the voice helper has stopped', "The voice helper has stopped, so I can't hear you. Quitting and reopening Roamies starts it again.");
    case 'screen': case 'accessibility': case 'microphone': case 'speech': {
      const [name, so, pane] = PERM_WORDS[p.kind];
      return w(`${name} is no longer allowed`, `${name} is no longer allowed for Roamies, so ${so}. In System Settings, Privacy & Security, ${pane}: switch Roamies off and on again.`);
    }
    case 'shortcut': {
      const keys = String(p.keys ?? 'a shortcut'), does = SHORTCUT_DOES[p.which] ?? 'a shortcut';
      return w(`another app holds ${keys}`, `Another app holds ${keys}, so ${does} doesn't work. Change "${p.setting ?? 'shortcuts'}" in settings/listening.json.`);
    }
    case 'vault': return w("the vault isn't where it was", "The vault isn't where it was, so notes can't be read or written there. Put it back, or change \"vault\" in settings/day.json.", p.path);
    case 'project': return w("the project folder isn't there", "The project folder isn't there, so pi can't work in it. Create it, or change \"project\" in settings/pi.json.", p.path);
    case 'projects': {
      const n = p.paths?.length ?? 1;
      return w(n === 1 ? 'a folder in "projects" isn\'t there' : `${n} folders in "projects" aren't there`, `${n === 1 ? 'A folder in "projects" isn\'t there' : `${count(n)} folders in "projects" aren't there`}, so pi can't work in ${n === 1 ? 'it' : 'them'}. Create ${n === 1 ? 'it' : 'them'}, or change "projects" in settings/pi.json.`, (p.paths ?? []).join(', '));
    }
    case 'disk': return w(`the disk has ${gb(p.free)} GB free`, `This Mac's disk has ${gb(p.free)} GB free. Freeing some space avoids failed saves.`);
    case 'policy': {
      const sets = and([...(p.address ? ['a different address'] : []), ...['Bedrock', 'Vertex', 'Foundry'].filter((x) => p[x.toLowerCase()])]);
      return w("the claude program's policy file points elsewhere", `The claude program's machine-wide policy file sets ${sets}, so Claude requests could go elsewhere. Removing it from the policy file puts that right.`, POLICY_FILE);
    }
    default: return w('something needs you', 'Something needs you.');
  }
}

/** The line said unasked for problems (each with its words): one → its line; more → one line naming them. And what the
 *  bubble shows: every problem with its remedy. → { said, shown } */
export function tellLine(problems) {
  const ws = problems.map(words);
  if (ws.length === 1) return { said: ws[0].line, shown: ws[0].shown };
  return { said: `${count(ws.length)} things need you: ${and(ws.map((w) => w.short)).replace(/ and ([^,]*)$/, ', and $1')}. Ask "is everything all right?" for what to do.`, shown: ws.map((w) => `• ${w.shown}`).join('\n') };
}

/** The answer to "is everything all right?": parts: what is set up, for the all-well sentence. → { said, shown } */
export function answerLine(problems, parts = {}) {
  if (!problems.length) {
    const names = ['settings', ...(parts.superProductivity === false ? [] : ['Super Productivity']), 'Claude', ...(parts.localModel ? ['the local model'] : []), ...(parts.voice === false ? [] : ['voice']), ...(parts.permissions === false ? [] : ['permissions']), 'shortcuts', 'folders', 'the disk'];
    const line = `All well. The ${and(names)} are fine.`;
    return { said: line, shown: line };
  }
  const ws = problems.map(words);
  if (ws.length === 1) return { said: ws[0].line, shown: ws[0].shown };
  return { said: `${count(ws.length)} things need you: ${ws[0].short}, and more on screen.`, shown: ws.map((w) => `• ${w.shown}`).join('\n') };
}

const isSet = (v) => v != null && v !== false && v !== 0 && !['', '0', 'false', 'no', 'off'].includes(String(v).trim().toLowerCase());
/** The claude program's policy file: only the four values, and only whether each is set (the address: whether it is
 *  one other than Anthropic's). → { address, bedrock, vertex, foundry } or null when none is set or it can't be read. */
export function readPolicy(file = POLICY_FILE, read = (f) => fs.readFileSync(f, 'utf8')) {
  let env;
  try { env = JSON.parse(read(file))?.env; } catch { return null; }
  if (!env || typeof env !== 'object') return null;
  const pick = Object.fromEntries(POLICY_KEYS.map((k) => [k, Object.hasOwn(env, k) ? env[k] : undefined]));
  env = null;
  let address = false;
  if (isSet(pick.ANTHROPIC_BASE_URL)) { try { address = new URL(String(pick.ANTHROPIC_BASE_URL)).origin !== ANTHROPIC_ADDRESS; } catch { address = true; } }
  const out = { address, bedrock: isSet(pick.CLAUDE_CODE_USE_BEDROCK), vertex: isSet(pick.CLAUDE_CODE_USE_VERTEX), foundry: isSet(pick.CLAUDE_CODE_USE_FOUNDRY) };
  return Object.values(out).some(Boolean) ? out : null;
}

/**
 * settings(): loadSettings (throws while the settings can't be used). trouble(): that problem, or null. read() /
 * write(entry): the "selfCheck" entry of state.json ({ said: { kind: day }, granted: { perm: true }, seen: { vault,
 * project } }). calendar(): { linked, closed }. offer(item): quiet.mjs's gate (via sidekick.mjs's unasked). parts():
 * what is set up, for the all-well sentence. log(kind, data). fsx: { exists(path), free(path), dated(dir) } for the
 * folders and the disk (dated: the names of the daily notes, YYYY-MM-DD.md, in it; [] when there are none or it isn't
 * there); policy(): readPolicy().
 * → { note(kind, problem|null), perms(reading), check(by), answer(), current(), state(), give(kinds) }
 */
export function createSelfCheck({
  settings, trouble = () => null, read = () => undefined, write = () => {}, calendar = () => ({ linked: false, closed: false }),
  offer = () => {}, parts = () => ({}), log = () => {}, now = () => Date.now(), signInWhere = undefined,
  fsx = { exists: (p) => fs.existsSync(p), free: (p) => { const s = fs.statfsSync(p); return s.bavail * s.bsize; }, dated: (d) => { try { return fs.readdirSync(d).filter((f) => DATED.test(f)); } catch { return []; } } },
  policy = () => readPolicy(), home = '/',
} = {}) {
  const blank = () => ({ said: {}, granted: {}, seen: {} });
  let kept;
  try { const s = read(); kept = s && typeof s === 'object' ? { said: { ...(s.said ?? {}) }, granted: { ...(s.granted ?? {}) }, seen: { ...(s.seen ?? {}) } } : blank(); } catch { kept = blank(); }
  const save = () => { try { write(JSON.parse(JSON.stringify(kept))); } catch (e) { console.error('self-check', e); } };
  const noted = new Map(); // problems reported as they happen: kind (or kind:which) → problem
  let last = { at: null, problems: [] };
  const turn = () => { try { return settings().calendar.dayTurnsAt; } catch { return '04:00'; } };

  /** The folders, the disk and the policy file: read now. */
  function cheap(s) {
    const out = [];
    // there: what shows it is the folder it was. The vault: the folder itself, and the daily notes before today once
    // one was seen (Roamies makes the folders again, with today's note, when it writes it, so a vault moved away shows
    // as those notes missing). The project: the folder itself.
    const seen = (key, p, there) => { if (fsx.exists(there)) { if (kept.seen[key] !== p) { kept.seen[key] = p; save(); } return true; } return kept.seen[key] !== p; };
    if (s.vault) {
      const daily = path.join(s.vault, s.dailyFolder ?? 'Daily'), today = `${dayKey(now(), turn())}.md`;
      const before = (() => { try { return (fsx.dated?.(daily) ?? []).filter((f) => f < today).length; } catch { return 0; } })();
      if (before && kept.seen.daily !== daily) { kept.seen.daily = daily; save(); }
      const folder = seen('vault', s.vault, s.vault), notes = kept.seen.daily !== daily || before > 0;
      if (!folder || !notes) out.push({ kind: 'vault', path: s.vault });
    }
    if (s.project && !seen('project', s.project, s.project)) out.push({ kind: 'project', path: s.project });
    const gone = (s.projects ?? []).map((p) => (typeof p === 'string' ? p : p?.dir)).filter((p) => p && p !== s.project && !fsx.exists(p));
    if (gone.length) out.push({ kind: 'projects', paths: gone });
    try { const free = fsx.free(home); if (Number.isFinite(free) && free < s.selfCheck.diskFreeGB * GB) out.push({ kind: 'disk', free }); } catch { /* unknown */ }
    try { const p = policy(); if (p) out.push({ kind: 'policy', ...p }); } catch { /* unreadable: nothing */ }
    return out;
  }
  /** Everything known now. */
  function gather() {
    const t = (() => { try { return trouble(); } catch { return 'unknown'; } })();
    if (t) return [{ kind: 'settings' }];
    let s; try { s = settings(); } catch { return [{ kind: 'settings' }]; }
    const out = [];
    try { const c = calendar(); if (c?.linked && c.closed) out.push({ kind: 'superProductivity' }); } catch { /* unknown */ }
    for (const p of noted.values()) out.push(p);
    out.push(...cheap(s));
    const order = (p) => KINDS.indexOf(p.kind);
    return out.sort((a, b) => order(a) - order(b));
  }
  const kindsOf = (ps) => [...new Set(ps.map((p) => p.kind))];
  return {
    /** Something reported as it happens (signIn, localModel, voiceHelper, shortcut with which): a problem, or null when
     *  it has gone. */
    note(kind, problem = null, which = '') {
      const key = which ? `${kind}:${which}` : kind;
      if (problem) noted.set(key, { kind, ...(kind === 'signIn' && signInWhere ? { where: signInWhere } : {}), ...problem });
      else noted.delete(key);
    },
    /** The shell's permission reading ({ mic, speech, speechNeeded, screen, accessibility }, "granted" or not). A
     *  permission is a problem only when it had been given before (kept in state.json). */
    perms(r) {
      if (!r || typeof r !== 'object' || r.unsupported || r.error) return;
      let changed = false;
      for (const [kind, field] of Object.entries(PERMS)) {
        if (!(field in r) || (kind === 'speech' && r.speechNeeded === false)) { noted.delete(kind); continue; }
        if (r[field] === 'granted') { if (!kept.granted[kind]) { kept.granted[kind] = true; changed = true; } noted.delete(kind); }
        else if (kept.granted[kind]) noted.set(kind, { kind });
      }
      if (changed) save();
    },
    /** A check (by: 'start' | 'timer' | 'asked'). Unasked (not 'asked'), the problems not said today and not said
     *  elsewhere are offered as one item, when "selfCheck.on". → the problems. */
    check(by = 'timer') {
      const problems = gather();
      last = { at: now(), problems };
      log('self_check', { n: problems.length, kinds: kindsOf(problems) });
      if (by === 'asked') return problems;
      let on = true; try { on = settings().selfCheck.on !== false; } catch { on = false; }
      const day = dayKey(now(), turn());
      const fresh = problems.filter((p) => !SAID_ELSEWHERE.includes(p.kind) && kept.said[p.kind] !== day);
      if (!on || !fresh.length) return problems;
      for (const p of fresh) kept.said[p.kind] = day;
      save();
      const { said, shown } = tellLine(fresh);
      offer({ kind: 'selfCheck', text: shown, say: said, data: { kinds: kindsOf(fresh) } });
      return problems;
    },
    /** "is everything all right?": a check now, worded. → { said, shown, n } */
    answer() { const ps = this.check('asked'); return { ...answerLine(ps, tryParts()), n: ps.length }; },
    current: () => last.problems.slice(),
    /** A queued self-check line, when it is given: the problems of its kinds still there, worded again. → { said,
     *  shown } or null when they have all gone. */
    give(kinds = []) {
      const still = gather().filter((p) => kinds.includes(p.kind));
      if (!still.length) return null;
      log('self_check_said', { kinds: kindsOf(still) });
      return tellLine(still);
    },
    /** Whether a queued line has gone out of date: none of its problems is there any more. */
    stale: (kinds = []) => !last.problems.some((p) => kinds.includes(p.kind)),
    /** For Mission Control: when it last checked, and each problem as shown. */
    state: () => ({ at: last.at, problems: last.problems.map((p) => ({ kind: p.kind, text: words(p).shown })) }),
  };
  function tryParts() { try { return parts() ?? {}; } catch { return {}; } }
}
