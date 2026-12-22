#!/usr/bin/env node
// Round 3, item 4 (the owner, 2026-12-07, answers 1 to 9): the move to one root, ~/Ladoa. A script he runs himself,
// with Ladoa quit:
//
//   node move-to-root.mjs --dry-run              what would move where, and the settings split; writes nothing
//   node move-to-root.mjs                        the move, after he types "move": a backup archive first, read back
//                                                and compared, then each folder renamed into ~/Ladoa, the settings
//                                                written as the 8 files, the old places removed
//   node move-to-root.mjs --restore <archive> [--dry-run]
//                                                everything back as it was; ~/Ladoa is set aside (not deleted)
//
// It stops when Ladoa, pi or a test run of Ladoa is going. A move that was interrupted is found again by its
// journal (beside the archive) and is finished by running the move again, or undone with --restore. Nothing here
// reaches the network, and the archive is never deleted. Only node's own modules and paths.mjs are used.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { SETTINGS_FILES, fileKeyOf, newPathOf, placesOf } from './paths.mjs';

const TAR = '/usr/bin/tar';
const PS = '/bin/ps';
const TAR_MS = 60 * 60_000; // an archive of a large vault: up to an hour
const JUNK = new Set(['.DS_Store']);

/** Who is running that the move must wait for: [line]. Ladoa (the app or its sidecar), pi, a test run of Ladoa. */
export function runningNow({ ps = PS, self = process.pid } = {}) {
  const r = spawnSync(ps, ['-axo', 'pid=,ppid=,args='], { encoding: 'utf8', timeout: 10_000 });
  if (r.status !== 0) return ['the process list can\'t be read, so I can\'t tell whether Ladoa is running'];
  const found = new Set(), rows = r.stdout.split('\n').map((l) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(l)).filter(Boolean);
  // itself and what started it (the shell its command was typed in) aren't what it waits for
  const parent = new Map(rows.map(([, p, pp]) => [Number(p), Number(pp)])), mine = new Set();
  for (let p = self; p && !mine.has(p); p = parent.get(p)) mine.add(p);
  for (const [, pid, ppid, args] of rows) {
    if (mine.has(Number(pid)) || Number(ppid) === self) continue;
    if (/(?:Ladoa|Roamies)\.app\/Contents\/MacOS\/(?:ladoa|roamies)(\s|$)|\/(?:target\/(?:debug|release)\/)(?:ladoa|roamies)(\s|$)|sidecar\/(?:dist\/)?sidekick\.mjs/.test(args)) found.add('ladoa');
    else if (/(?:^|\/)pi(?:\s|$)|\/bin\/pi\s|pi-coding-agent/.test(args)) found.add('pi');
    else if (/(?:^|\s|\/)test\/[\w-]+\.test\.mjs|run test:all|npm (?:run )?test\b/.test(args)) found.add('test');
  }
  return [...found];
}
const RUNNING_LINE = { ladoa: 'Quit Ladoa first.', pi: 'pi is running: let it finish, or stop it, first.', test: 'A test run of Ladoa is going: wait for it to end first.' };

const tilde = (p, home) => (p === home ? '~' : p.startsWith(home + path.sep) ? `~${p.slice(home.length)}` : p);
const exists = (p) => { try { fs.lstatSync(p); return true; } catch { return false; } };
const stamp = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`;
const expand = (p, home) => (typeof p === 'string' ? path.resolve(p.trim().replace(/^~(?=$|[/\\])/, home)) : null);
/** Files and folders under p: { files, bytes }. Links are counted, never followed. */
export function measure(p) {
  let files = 0, bytes = 0;
  const walk = (q) => { let st; try { st = fs.lstatSync(q); } catch { return; } if (st.isDirectory()) { for (const n of fs.readdirSync(q)) walk(path.join(q, n)); return; } files++; bytes += st.size; };
  walk(p);
  return { files, bytes };
}
export const size = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : b >= 1e3 ? `${Math.round(b / 1e3)} KB` : `${b} bytes`);

/** The plan of the move: { steps: [{ from, to, what }], settings, values, unknown, junk, archived, stays, inTheWay, problems }. */
export function planMove(home = os.homedir()) {
  const P = placesOf(home, path.join(home, 'Ladoa')), old = (...p) => path.join(home, ...p);
  const steps = [], problems = [], junk = [], unknown = [], archived = [], inTheWay = [];
  const step = (from, to, what) => { if (exists(from)) steps.push({ from, to, what }); };
  // the settings: read, split, values naming an old place given the new one
  const settingsFile = old('Documents', 'roamies-pi', 'settings.json');
  let settings = null, values = [], found = [], homeless = [];
  if (exists(settingsFile)) {
    try { settings = JSON.parse(fs.readFileSync(settingsFile, 'utf8')); } catch (e) { problems.push(`${tilde(settingsFile, home)} isn't valid JSON (${e.message.replace(/^.*?:\s*/, '')}). Fix it, then run this again.`); }
    if (settings && (typeof settings !== 'object' || Array.isArray(settings))) { problems.push(`${tilde(settingsFile, home)} doesn't hold one JSON object. Fix it, then run this again.`); settings = null; }
  }
  // the vault: the one settings.json names, else the default; it moves to ~/Ladoa/vault (answer 5)
  const vaultWas = settings?.vault ? expand(settings.vault, home) : old('Documents', 'roamies-vault');
  if (exists(vaultWas)) {
    let real = vaultWas; try { real = fs.realpathSync(vaultWas); } catch { /* there */ }
    if (fs.lstatSync(vaultWas).isSymbolicLink()) problems.push(`The vault, ${tilde(vaultWas, home)}, is a link: move the folder it leads to into ~/Ladoa/vault yourself, or make it a folder, then run this again.`);
    else if (!real.startsWith(fs.realpathSync(home) + path.sep)) problems.push(`The vault, ${vaultWas}, is outside the home folder, so it isn't moved: set "vault" to a folder in the home folder, then run this again.`);
    else if ([home, old('Documents'), old('Desktop'), old('Downloads'), old('Library'), old('.gg'), old('Documents', 'roamies-pi'), old('Documents', 'roamies-reports'), old('Documents', 'Roamies')].some((p) => vaultWas === p || p.startsWith(vaultWas + path.sep))) problems.push(`The vault is set to ${tilde(vaultWas, home)}, which holds more than notes, so it isn't moved: set "vault" to the notes folder itself, then run this again.`);
    else if (fs.statSync(vaultWas).dev !== fs.statSync(home).dev) problems.push(`The vault, ${tilde(vaultWas, home)}, is on another disk, so it can't be moved by a rename: move it into the home folder's disk first.`);
    else steps.push({ from: vaultWas, to: P.vault, what: 'the vault' });
  }
  if (settings) {
    const split = Object.fromEntries(Object.keys(SETTINGS_FILES).map((k) => [k, {}]));
    const swap = (v, where) => {
      if (typeof v === 'string') { const now = newPathOf(expand(v, home), home) ?? (expand(v, home) === vaultWas || expand(v, home)?.startsWith(vaultWas + path.sep) ? P.vault + expand(v, home).slice(vaultWas.length) : null); if (now && /^~|^\//.test(v.trim())) { const t = tilde(now, home); values.push({ where, was: v, now: t }); return t; } return v; }
      if (Array.isArray(v)) return v.map((x, i) => swap(x, `${where}[${i}]`));
      if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x, `${where}.${k}`)]));
      return v;
    };
    // the owner, 2026-12-08: every top-level setting found is listed, and one with no file to go to stops the move
    found = Object.keys(settings);
    for (const [name, v] of Object.entries(settings)) {
      const key = fileKeyOf(name);
      if (!key) { homeless.push(name); continue; }
      split[key][name] = swap(v, name);
    }
    settings = split;
  }
  // ~/Documents/roamies-pi
  const pi = old('Documents', 'roamies-pi');
  if (exists(pi)) for (const n of fs.readdirSync(pi)) {
    const f = path.join(pi, n);
    if (JUNK.has(n)) { junk.push(f); continue; }
    if (n === 'settings.json' || n === 'settings.default.json') { archived.push(f); continue; }
    const to = { 'state.json': P.stateFile, 'shapes.json': P.shapesFile, log: P.piRecords, 'pending.txt': P.pending, workspace: P.workspace, 'note-versions': P.versions }[n];
    if (to) step(f, to, { log: 'pi\'s hand-off records', workspace: 'pi\'s workspace', 'note-versions': 'the previous versions of notes' }[n] ?? n);
    else { unknown.push(f); step(f, path.join(P.root, 'from-before-the-move', 'roamies-pi', n), 'yours, kept as it was'); }
  }
  // ~/.gg/sidekick and the files beside it
  const gg = old('.gg', 'sidekick');
  if (exists(gg)) for (const n of fs.readdirSync(gg)) {
    const f = path.join(gg, n);
    if (JUNK.has(n)) { junk.push(f); continue; }
    if (n === 'memory.json' || n.startsWith('memory.json.')) { step(f, path.join(P.memory, n), n === 'memory.json' ? 'memory' : 'a copy of memory'); continue; }
    const to = { sessions: P.conversations, logs: P.activity, 'ledger.jsonl': P.ledger, 'usage.jsonl': P.usage, stuck: P.stuck, models: P.voiceModels }[n];
    if (to) step(f, to, { sessions: 'conversations', logs: 'the activity log', stuck: 'what the watchdog kept', models: 'the voice model' }[n] ?? n);
    else { unknown.push(f); step(f, path.join(P.root, 'from-before-the-move', 'sidekick', n), 'yours, kept as it was'); }
  }
  for (const [n, to] of [['sidekick.json', P.appFile], ['sidekick.json.bak', `${P.appFile}.bak`], ['sidekick.log', P.sidecarLog], ['sidekick-voice.log', P.voiceLog], ['sidekick-guide.log', P.guideLog]]) step(old('.gg', n), to, n);
  // ~/Ladoa already there: only the records (and a diagnostics report) of starts before the move may be in it; they
  // go in the archive
  if (exists(P.root)) {
    for (const n of fs.readdirSync(P.root)) if (!(n === 'records' || n === 'reports' || JUNK.has(n))) inTheWay.push(path.join(P.root, n));
    if (exists(P.records)) for (const n of fs.readdirSync(P.records)) if (!['activity', 'sidecar.log', 'voice.log', 'guide.log', 'stuck', 'ledger.jsonl', 'usage.jsonl', '.DS_Store'].includes(n)) inTheWay.push(path.join(P.records, n));
  }
  const stays = [[old('.gg', 'auth.json'), 'the sign-in, shared with GG Coder (answer 7)'], [old('.gg', 'claude-code'), 'the claude program and its sign-in (answer 7)'], [old('.pi'), 'pi\'s own'], [old('Documents', 'roamies-reports'), 'not Ladoa\'s own']].filter(([p]) => exists(p));
  const sources = [pi, gg, vaultWas, ...['sidekick.json', 'sidekick.json.bak', 'sidekick.log', 'sidekick-voice.log', 'sidekick-guide.log'].map((n) => old('.gg', n))].filter(exists);
  return { home, P, steps, settings, values, found, homeless, unknown, junk, archived, stays, inTheWay, problems, sources, settingsFile: exists(settingsFile) ? settingsFile : null, priorRecords: exists(P.root) && !inTheWay.length ? P.root : null };
}

/** The line that stops the dry run and the move: a setting in settings.json with no file to go to (the owner,
 *  2026-12-08: the move never drops a setting). */
export function homelessLine(plan) {
  const n = plan.homeless, one = n.length === 1, names = n.map((x) => `"${x}"`).join(', ');
  return `${one ? 'The setting' : 'The settings'} ${names} in ${tilde(plan.settingsFile, plan.home)} ${one ? 'has' : 'have'} no file to go to among the 8, so the move would drop ${one ? 'it' : 'them'}. Take ${one ? 'it' : 'them'} out of settings.json, or correct ${one ? 'its name' : 'their names'}, then run this again.`;
}

/** What the dry run says. */
export function describe(plan) {
  const { home } = plan, t = (p) => tilde(p, home), out = [];
  out.push('The move to ~/Ladoa, as a dry run: nothing has been written.', '');
  if (!plan.sources.length && !plan.settingsFile) { out.push('There is nothing to move: no Ladoa files from before are here.'); return out; }
  out.push('Moved (each by a rename, on this disk):');
  for (const s of plan.steps) { const m = measure(s.from); out.push(`  ${t(s.from)}  →  ${t(s.to)}   (${s.what}; ${m.files} ${m.files === 1 ? 'file' : 'files'}, ${size(m.bytes)})`); }
  if (plan.settings) {
    out.push('', `The settings: ${t(plan.settingsFile)} holds ${plan.found.length} top-level ${plan.found.length === 1 ? 'setting' : 'settings'}:`, `  ${plan.found.join(', ')}`);
    if (plan.homeless.length) { out.push('', homelessLine(plan), '', 'The dry run stops here; nothing has been written.'); return out; }
    out.push('', 'They are written as 8 files in ~/Ladoa/settings, each setting with its value unchanged:');
    for (const [k, o] of Object.entries(plan.settings)) out.push(`  settings/${k}.json: ${Object.keys(o).length ? Object.keys(o).join(', ') : '(none of its settings: an empty file, so they take their defaults)'}`);
    const placed = Object.values(plan.settings).reduce((n, o) => n + Object.keys(o).length, 0);
    out.push(`  ${placed} of the ${plan.found.length} settings found are in a file, each in one; none is dropped.`);
    if (plan.values.length) { out.push('', 'Values that name an old place, given the new one:'); for (const v of plan.values) out.push(`  ${v.where}: ${v.was}  →  ${v.now}`); }
  }
  if (plan.archived.length || plan.junk.length) out.push('', `Kept only in the archive (Ladoa makes them anew or never needs them): ${[...plan.archived, ...plan.junk].map(t).join(', ')}`);
  if (plan.unknown.length) out.push('', `Not Ladoa's own, kept as they were in ~/Ladoa/from-before-the-move: ${plan.unknown.map(t).join(', ')}`);
  if (plan.priorRecords) out.push('', '~/Ladoa is already there, with only the records of starts that were refused before the move: they go in the archive, and are replaced.');
  out.push('', 'Stays where it is:');
  for (const [p, why] of plan.stays) out.push(`  ${t(p)} (${why})`);
  out.push('  the Keychain, the cache of downloaded models, your Pythons, Super Productivity\'s token, the app itself');
  const total = plan.sources.reduce((n, p) => n + measure(p).bytes, 0);
  out.push('', `The backup first: one archive, ~/Ladoa-backup-<date>-<time>.tar (about ${size(total)}), only you can open it, never deleted.`);
  if (plan.inTheWay.length) out.push('', `In the way: ${plan.inTheWay.map(t).join(', ')}. ~/Ladoa holds more than the records of refused starts, so the move would stop. Move that aside first.`);
  for (const p of plan.problems) out.push('', `In the way: ${p}`);
  out.push('', plan.inTheWay.length || plan.problems.length ? 'The move would stop here.' : `To move, run the same command without --dry-run, with Ladoa quit.${plan.steps.some((x) => x.to === plan.P.vault) ? ' Quit Obsidian too if it has the vault open.' : ''}`);
  return out;
}

/** What the archive holds, read from its own headers: Map(name → { kind, bytes }). Names are taken as stored (a pax
 *  "path" record keeps the name's bytes as they are on disk), so they don't depend on the locale or on how tar prints
 *  them: bsdtar prints a name with accents decomposed (NFD), and with LANG=C as octal escapes (\303\247), and a
 *  verbose listing can't tell " -> " in a name from a link. Each header's checksum is checked. */
export function readArchive(file) { // → Map(name → { kind, bytes, link (of a symbolic link) })
  const fd = fs.openSync(file, 'r'), end = fs.fstatSync(fd).size, out = new Map(), h = Buffer.alloc(512);
  const str = (b) => { const z = b.indexOf(0); return (z < 0 ? b : b.subarray(0, z)).toString('utf8'); };
  const num = (b) => { if (b[0] & 0x80) { let n = 0; for (let i = 1; i < b.length; i++) n = n * 256 + b[i]; return n; } const t = str(b).trim(); return t ? parseInt(t, 8) : 0; };
  const pax = (b) => { const o = {}; for (let i = 0; i < b.length;) { const sp = b.indexOf(0x20, i), len = Number(b.subarray(i, sp).toString()); if (!(len > 0)) break; const r = b.subarray(sp + 1, i + len - 1).toString('utf8'), eq = r.indexOf('='); o[r.slice(0, eq)] = r.slice(eq + 1); i += len; } return o; };
  let pos = 0, ext = {}, longName = null;
  try {
    for (;;) {
      if (pos + 512 > end) throw new Error('it ends before its last entry');
      fs.readSync(fd, h, 0, 512, pos); pos += 512;
      if (h.every((b) => b === 0)) return out;
      let sum = 0; for (let i = 0; i < 512; i++) sum += i >= 148 && i < 156 ? 32 : h[i];
      if (sum !== num(h.subarray(148, 156))) throw new Error(`an entry's header is damaged, after ${out.size} entries`);
      const type = h[156] ? String.fromCharCode(h[156]) : '0', size = num(h.subarray(124, 136));
      const body = () => { if (pos + size > end) throw new Error('it ends inside an entry'); const b = Buffer.alloc(size); fs.readSync(fd, b, 0, size, pos); return b; };
      if (type === 'x') ext = { ...ext, ...pax(body()) };
      else if (type === 'L') longName = str(body());
      else if (type !== 'g' && type !== 'K') {
        const prefix = h.subarray(257, 262).toString() === 'ustar' ? str(h.subarray(345, 500)) : '';
        const name = ext.path ?? longName ?? (prefix ? `${prefix}/${str(h.subarray(0, 100))}` : str(h.subarray(0, 100)));
        const bytes = ext.size !== undefined ? Number(ext.size) : size;
        out.set(name.replace(/\/+$/, ''), type === '2' ? { kind: type, bytes, link: ext.linkpath ?? str(h.subarray(157, 257)) } : { kind: type, bytes });
        ext = {}; longName = null;
        pos += '1256'.includes(type) ? 0 : Math.ceil(bytes / 512) * 512;
        continue;
      }
      pos += Math.ceil(size / 512) * 512;
    }
  } finally { fs.closeSync(fd); }
}

/** The archive: every old file, read back and compared by name and size. hooks.archived(file) for the rehearsal of a
 *  damaged archive (test/move-run.test.mjs); nothing else calls it. */
export function makeArchive(plan, file, say, hooks = {}) {
  const rel = [...plan.sources, ...(plan.priorRecords ? [plan.priorRecords] : [])].map((p) => path.relative(plan.home, p));
  const r = spawnSync(TAR, ['-cf', file, '-C', plan.home, ...rel], { encoding: 'utf8', timeout: TAR_MS });
  if (r.status !== 0) throw new Error(`it couldn't be made: ${(r.stderr || '').trim().split('\n').at(-1) || r.status}`);
  fs.chmodSync(file, 0o600);
  hooks.archived?.(file);
  // tar reads it to its end; the names and sizes are then taken from the archive itself (readArchive)
  const l = spawnSync(TAR, ['-tf', file], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: TAR_MS });
  if (l.status !== 0) throw new Error(`tar can't read it back: ${(l.stderr || '').trim().split('\n').at(-1) || l.status}`);
  const listed = readArchive(file);
  let n = 0;
  const walk = (abs) => {
    const st = fs.lstatSync(abs), name = path.relative(plan.home, abs), got = listed.get(name) ?? listed.get(name.normalize('NFD')) ?? listed.get(name.normalize('NFC'));
    if (!got) throw new Error(`it lacks ${name}`);
    if (st.isFile() && got.kind !== '1' && got.bytes !== st.size) throw new Error(`${name} has another size in it`);
    n++;
    if (st.isDirectory()) for (const c of fs.readdirSync(abs)) walk(path.join(abs, c));
  };
  for (const r0 of rel) walk(path.join(plan.home, r0));
  say(`The archive is made and read back: ${n} entries, each there with its size.`);
}

/** Moves along a path, as one rename; a folder already there with the same name is merged into, file by file. */
function rename(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true, mode: 0o700 });
  if (!exists(to)) { fs.renameSync(from, to); return; }
  if (fs.lstatSync(from).isDirectory() && fs.lstatSync(to).isDirectory()) { for (const n of fs.readdirSync(from)) rename(path.join(from, n), path.join(to, n)); fs.rmdirSync(from); return; }
  throw new Error(`${to} is already there`);
}

const journalOf = (archive) => archive.replace(/\.tar$/, '.json');
/** A move that was begun and not finished: its journal, or null. */
export function interrupted(home = os.homedir()) {
  for (const n of fs.readdirSync(home).filter((x) => /^Ladoa-backup-.*\.json$/.test(x)).sort().reverse()) {
    try { const j = JSON.parse(fs.readFileSync(path.join(home, n), 'utf8')); if (j.state === 'moving') return { ...j, file: path.join(home, n) }; } catch { /* not ours */ }
  }
  return null;
}

/** The move itself (after the archive): each step in order, the journal kept after each. hooks.afterStep(i) for the
 *  rehearsal of an interrupted move (test/move-run.test.mjs); nothing else calls it. */
function carryOut(plan, journal, say, hooks = {}) {
  const save = () => fs.writeFileSync(journal.file, `${JSON.stringify({ ...journal, file: undefined }, null, 2)}\n`, { mode: 0o600 });
  const P = plan.P;
  if (plan.priorRecords && !journal.priorAside) { const aside = path.join(plan.home, `.Ladoa-records-before-the-move-${journal.stamp}`); if (exists(P.root)) fs.renameSync(P.root, aside); journal.priorAside = aside; save(); }
  fs.mkdirSync(P.root, { recursive: true, mode: 0o700 }); fs.chmodSync(P.root, 0o700);
  for (const d of [P.state, P.memory, P.conversations, P.records, P.pi, P.reference]) fs.mkdirSync(d, { recursive: true, mode: 0o700 });
  journal.steps.forEach((s, i) => {
    if (journal.done.includes(i)) return;
    if (exists(s.from)) rename(s.from, s.to);
    journal.done.push(i); save();
    hooks.afterStep?.(i);
  });
  // the settings, last: their folder is what says the move is made (paths.mjs unmoved), so it appears whole, at once
  if (plan.settings && !exists(P.settings)) {
    const tmp = `${P.settings}.partial`;
    fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true, mode: 0o700 });
    for (const [k, o] of Object.entries(plan.settings)) fs.writeFileSync(path.join(tmp, `${k}.json`), `${JSON.stringify(o, null, 2)}\n`, { mode: 0o600 });
    fs.renameSync(tmp, P.settings);
  } else if (!exists(P.settings)) fs.mkdirSync(P.settings, { mode: 0o700 });
  // the old places: what is left in them is in the archive
  for (const p of plan.sources) fs.rmSync(p, { recursive: true, force: true });
  if (journal.priorAside) fs.rmSync(journal.priorAside, { recursive: true, force: true }); // in the archive
  journal.state = 'done'; journal.doneAt = new Date().toISOString(); save();
  fs.appendFileSync(P.moveLog, `${journal.doneAt} moved to ~/Ladoa (archive ${path.basename(journal.archive)}): ${journal.steps.length} places, the settings as 8 files, the old places removed\n${journal.steps.map((s) => `  ${tilde(s.from, plan.home)} -> ${tilde(s.to, plan.home)}`).join('\n')}\n`, { mode: 0o600 });
}

/** The move. opts: { home, dryRun, ask (→ the typed answer), say, running, hooks }. → exit code. */
export async function move({ home = os.homedir(), dryRun = false, ask = askLine, say = (l) => console.log(l), running = runningNow, hooks = {} } = {}) {
  const busy = running();
  // the dry run writes nothing: it goes on, and says what has to stop before the move
  if (busy.length && !dryRun) { for (const b of busy) say(RUNNING_LINE[b] ?? b); return 2; }
  if (busy.length) say(`Before the move: ${busy.map((b) => RUNNING_LINE[b] ?? b).join(' ')}`, '');
  const was = interrupted(home);
  if (was) {
    say(`A move was begun at ${was.begun} and not finished (${was.done.length} of ${was.steps.length} places moved). Its archive: ${tilde(was.archive, home)}.`);
    if (dryRun) { say('Run this without --dry-run to finish it, or with --restore and that archive to put everything back.'); return 0; }
    if ((await ask('Type "finish" to finish it, or anything else to stop: ')).trim().toLowerCase() !== 'finish') { say('Nothing was changed.'); return 1; }
    const plan = { ...planMove(home), steps: was.steps, settings: was.settings, sources: was.sources, priorRecords: was.priorRecords };
    carryOut(plan, { ...was }, say, hooks);
    say('The move is finished. Start Ladoa again.');
    return 0;
  }
  const plan = planMove(home);
  if (dryRun) { for (const l of describe(plan)) say(l); return plan.homeless.length ? 1 : 0; }
  if (plan.homeless.length) { say(homelessLine(plan)); say('Nothing was changed.'); return 1; }
  if (!plan.sources.length && !plan.settingsFile) { say('There is nothing to move: no Ladoa files from before are here.'); return 0; }
  if (plan.inTheWay.length || plan.problems.length) { for (const l of describe(plan).slice(-3)) say(l); return 1; }
  const total = plan.sources.reduce((n, p) => n + measure(p).bytes, 0), free = (() => { try { const s = fs.statfsSync(home); return s.bavail * s.bsize; } catch { return Infinity; } })();
  if (free < total * 1.2 + 50e6) { say(`There isn't room for the archive: it needs about ${size(total)}, and ${size(free)} is free.`); return 1; }
  if (plan.steps.some((x) => x.to === plan.P.vault)) say('Quit Obsidian too if it has the vault open.');
  if ((await ask(`Type "move" to move ${plan.steps.length} places into ~/Ladoa (a backup archive first), or anything else to stop: `)).trim().toLowerCase() !== 'move') { say('Nothing was changed.'); return 1; }
  const st = stamp(), archive = path.join(home, `Ladoa-backup-${st}.tar`);
  say(`Making the archive: ${tilde(archive, home)} …`);
  try { makeArchive(plan, archive, say, hooks); } catch (e) { say(`The backup archive failed its check (${e.message}), so nothing was moved. What was written of it is kept at ${tilde(archive, home)}.`); return 1; }
  const journal = { state: 'moving', stamp: st, begun: new Date().toISOString(), archive, steps: plan.steps, done: [], settings: plan.settings, sources: plan.sources, priorRecords: plan.priorRecords, file: journalOf(archive) };
  fs.writeFileSync(journal.file, `${JSON.stringify({ ...journal, file: undefined }, null, 2)}\n`, { mode: 0o600 });
  carryOut(plan, journal, say, hooks);
  say(`Moved: ${plan.steps.length} places, and the settings as 8 files in ~/Ladoa/settings. The old places are gone; they are in ${tilde(archive, home)}.`);
  say('Start Ladoa again. If the vault is open in Obsidian, open ~/Ladoa/vault there once.');
  return 0;
}

/** --restore: the archive put back; ~/Ladoa and what is left of the old places set aside, never deleted. */
export async function restore(archive, { home = os.homedir(), dryRun = false, ask = askLine, say = (l) => console.log(l), running = runningNow } = {}) {
  const busy = running();
  if (busy.length) { for (const b of busy) say(RUNNING_LINE[b] ?? b); return 2; }
  const file = path.resolve(String(archive ?? '').replace(/^~(?=$|\/)/, home));
  if (!archive || !exists(file)) { say(`There is no archive at ${archive ?? '(none given)'}.`); return 1; }
  const l = spawnSync(TAR, ['-tf', file], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: TAR_MS });
  let held, names;
  try { if (l.status !== 0) throw new Error('unreadable'); held = readArchive(file); names = new Set(held.keys()); } catch { say('The archive can\'t be read, so nothing was changed.'); return 1; }
  // what was archived, at its top: an entry whose folder isn't in the archive itself
  const tops = [...names].filter((n) => !names.has(path.posix.dirname(n)) && !(path.posix.basename(n).startsWith('._') && names.has(path.posix.join(path.posix.dirname(n), path.posix.basename(n).slice(2))))); // not the macOS metadata beside a top (._name)
  if (tops.some((t) => !t || t === '.' || t.startsWith('/') || t.split('/').includes('..'))) { say('The archive names a place outside the home folder, so nothing was changed.'); return 1; }
  const P = placesOf(home, path.join(home, 'Ladoa')), now = measure(P.root);
  if (dryRun) {
    say('Putting back, as a dry run: nothing has been written.', '');
    say(`From ${tilde(file, home)}: ${tops.map((t) => `~/${t}`).join(', ')}.`);
    if (exists(P.root)) say(`~/Ladoa (${now.files} files) is set aside as ~/Ladoa-set-aside-<date>-<time>, not deleted: what Ladoa wrote there since the move isn't in the archive.`);
    say('Then install the build from before the move (0.1.34, or round-2) before starting Ladoa again.');
    return 0;
  }
  if ((await ask('Type "restore" to put everything back as it was before the move, or anything else to stop: ')).trim().toLowerCase() !== 'restore') { say('Nothing was changed.'); return 1; }
  const st = stamp(), aside = path.join(home, `Ladoa-set-aside-${st}`);
  if (exists(P.root)) fs.renameSync(P.root, aside);
  for (const t of tops.filter((x) => x !== 'Ladoa')) { const p = path.join(home, t); if (exists(p)) { fs.mkdirSync(path.join(aside, 'left-in-old-places', path.dirname(t)), { recursive: true }); fs.renameSync(p, path.join(aside, 'left-in-old-places', t)); } }
  const x = spawnSync(TAR, ['-xpf', file, '-C', home], { encoding: 'utf8', timeout: TAR_MS });
  if (x.status !== 0) { say(`The archive couldn't be put back (${(x.stderr || '').trim().split('\n').at(-1)}). What was there is in ${tilde(aside, home)}.`); return 1; }
  // each name as the archive holds it: bsdtar on macOS writes names with accents decomposed (NFD) when it extracts
  nameAsArchived(home, held);
  // a refused start's records, put in the archive by the move: back where they were
  const j = journalOf(file);
  if (exists(j)) { try { const o = JSON.parse(fs.readFileSync(j, 'utf8')); o.state = 'restored'; o.restoredAt = new Date().toISOString(); fs.writeFileSync(j, `${JSON.stringify(o, null, 2)}\n`, { mode: 0o600 }); } catch { /* the journal is only a record */ } }
  say(`Put back: ${tops.map((t) => `~/${t}`).join(', ')}.${exists(aside) ? ` ~/Ladoa is in ${tilde(aside, home)}.` : ''}`);
  say('Install the build from before the move (0.1.34, or round-2) before starting Ladoa again.');
  return 0;
}

/** Names put back by tar in another Unicode form than the archive holds are renamed to the archive's form, deepest
 *  first (the disk finds a name in either form, so each rename is of the same file); a link's target likewise. */
function nameAsArchived(home, held) {
  const names = [...held.keys()];
  for (const [n, e] of held) {
    if (e.kind !== '2' || !/[^\x00-\x7f]/.test(e.link)) continue;
    const f = path.join(home, n);
    try { if (fs.readlinkSync(f) !== e.link) { fs.unlinkSync(f); fs.symlinkSync(e.link, f); } } catch { /* not put back */ }
  }
  const listing = new Map(), ls = (d) => { if (!listing.has(d)) { try { listing.set(d, fs.readdirSync(d)); } catch { listing.set(d, []); } } return listing.get(d); };
  for (const n of names.filter((x) => /[^\x00-\x7f]/.test(path.posix.basename(x))).sort((a, b) => b.split('/').length - a.split('/').length)) {
    const dir = path.join(home, path.posix.dirname(n)), base = path.posix.basename(n), here = ls(dir);
    if (here.includes(base)) continue;
    const other = here.find((x) => x.normalize('NFC') === base.normalize('NFC'));
    if (other) { fs.renameSync(path.join(dir, other), path.join(dir, base)); here.splice(here.indexOf(other), 1, base); }
  }
}

async function askLine(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try { return await new Promise((r) => rl.question(q, r)); } finally { rl.close(); }
}

// BROKEN 44: only when this file is the one started; inside another script's bundle, import.meta.url is that bundle's.
if (process.argv[1] && path.basename(process.argv[1]) === 'move-to-root.mjs' && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), dryRun = a.includes('--dry-run'), r = a.indexOf('--restore');
  const code = r >= 0 ? await restore(a[r + 1], { dryRun }) : await move({ dryRun });
  process.exit(code);
}
