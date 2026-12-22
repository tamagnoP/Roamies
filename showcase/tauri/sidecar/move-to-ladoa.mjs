#!/usr/bin/env node
// Round 5, T3, item 3: the move from ~/Roamies to ~/Ladoa, for a copy installed before the rename. A script he runs
// himself with the app's node, with the old app and the new one quit:
//
//   node move-to-ladoa.mjs --dry-run     every change, as a list; writes nothing and doesn't ask the Keychain
//   node move-to-ladoa.mjs               after he types "move": a backup archive of ~/Roamies first, read back and
//                                        compared; then ~/Roamies renamed to ~/Ladoa; then Venice's key copied from
//                                        the old Keychain entry to the new one, never printed or put in a command line
//
// His settings' values are never changed: one that names ~/Roamies is listed with the value to put in its place. The
// old app and what it left (its Keychain entry, permissions, Login Items entry, web storage) are only listed, for him
// to take off himself. It stops while Ladoa, the old app, pi or a test run is going. Nothing here reaches the network,
// and the archive is never deleted. Only node's own modules, paths.mjs and move-to-root.mjs are used.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { makeArchive, measure, runningNow, size } from './move-to-root.mjs';

export const OLD_HANDS = '/Applications/Roamies.app/Contents/MacOS/roamies-hands';
export const NEW_HANDS = '/Applications/Ladoa.app/Contents/MacOS/ladoa-hands';
const OLD_APP = '/Applications/Roamies.app';
const OLD_ID = 'com.kenkai.roamies';
const RECORDS_ONLY = new Set(['records', 'reports', '.DS_Store']);
const RUNNING_LINE = { ladoa: 'Quit Ladoa and the old Roamies app first.', pi: 'pi is running: let it finish, or stop it, first.', test: 'A test run is going: wait for it to end first.' };
export const KEY_AGAIN = 'If you use Venice, add its key again: menu → Add a Venice Key.';

const tilde = (p, home) => (p === home ? '~' : p.startsWith(home + path.sep) ? `~${p.slice(home.length)}` : p);
const exists = (p) => { try { fs.lstatSync(p); return true; } catch { return false; } };
const stamp = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`;

/** Every string value in his settings that names ~/Roamies: [{ file, where, was, now }]. Read only. */
function valuesNaming(from, to, home) {
  const out = [], dir = path.join(from, 'settings');
  let names = [];
  try { names = fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort(); } catch { return out; }
  for (const n of names) {
    let o; try { o = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')); } catch { continue; }
    const walk = (v, where) => {
      if (typeof v === 'string') {
        const abs = /^~(?=$|\/)/.test(v.trim()) ? path.join(home, v.trim().slice(1)) : v.trim();
        if (abs === from || abs.startsWith(from + path.sep)) out.push({ file: n, where, was: v, now: tilde(to + abs.slice(from.length), home) });
      } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, where ? `${where}.${k}` : k);
    };
    walk(o, '');
  }
  return out;
}

/** The plan: { home, from, to, sources, priorRecords, values, problems, leftovers }. */
export function planMove(home = os.homedir()) {
  const from = path.join(home, 'Roamies'), to = path.join(home, 'Ladoa'), problems = [];
  if (!exists(from)) return { home, from, to, sources: [], priorRecords: null, values: [], problems, leftovers: leftovers(home) };
  const st = fs.lstatSync(from);
  if (st.isSymbolicLink()) problems.push(`~/Roamies is a link: make it a folder, or move the folder it leads to to ~/Ladoa yourself, then run this again.`);
  else if (!st.isDirectory()) problems.push('~/Roamies isn\'t a folder, so there is nothing of the app\'s in it to move.');
  let priorRecords = null;
  if (exists(to)) {
    const there = fs.readdirSync(to), more = there.filter((n) => !RECORDS_ONLY.has(n));
    if (more.length) problems.push(`~/Ladoa is already there and holds more than the records of starts refused before the move (${more.map((n) => `~/Ladoa/${n}`).join(', ')}). Move it aside first.`);
    else priorRecords = to;
  }
  return { home, from, to, sources: problems.length ? [] : [from], priorRecords, values: st.isDirectory() ? valuesNaming(from, to, home) : [], problems, leftovers: leftovers(home), vault: exists(path.join(from, 'vault')) };
}

/** What the old app left outside ~/Roamies, for him to take off himself: [line]. */
function leftovers(home) {
  const out = [];
  if (exists(OLD_APP)) out.push(`${OLD_APP}: drag it to the Trash.`);
  out.push('Its Keychain entry, "Roamies (venice)", if it has one: delete it in Keychain Access once Ladoa has the key.');
  out.push('Its permissions: System Settings → Privacy & Security → Microphone, Speech Recognition, Screen Recording and Accessibility: select Roamies and press −.');
  out.push('Open at Login: System Settings → General → Login Items: select Roamies and press −.');
  for (const d of [path.join(home, 'Library', 'WebKit', OLD_ID), path.join(home, 'Library', 'Caches', OLD_ID)]) if (exists(d)) out.push(`Its web storage: ${tilde(d, home)}: drag it to the Trash.`);
  return out;
}

/** What the dry run says. */
export function describe(plan) {
  const { home } = plan, out = ['The move from ~/Roamies to ~/Ladoa, as a dry run: nothing has been written, and the Keychain wasn\'t asked.', ''];
  if (!exists(plan.from)) { out.push('There is nothing to move: there is no ~/Roamies here.'); return out; }
  const m = plan.sources.length ? measure(plan.from) : { files: 0, bytes: 0 };
  out.push('Moved (one rename, on this disk):', `  ~/Roamies  →  ~/Ladoa   (${m.files} ${m.files === 1 ? 'file' : 'files'}, ${size(m.bytes)}; every folder in it keeps its name and its contents)`);
  if (plan.priorRecords) out.push('', '~/Ladoa is already there, with only the records of starts refused before the move: they go in the archive, and are replaced.');
  out.push('', `The backup first: one archive, ~/Ladoa-move-backup-<date>-<time>.tar (about ${size(m.bytes)}), only you can open it, never deleted.`);
  out.push('', 'Venice\'s key: copied from the old app\'s Keychain entry to Ladoa\'s, if one is saved. It is never shown, written to a file or put in a command line.');
  out.push(`  This needs ${OLD_APP} and /Applications/Ladoa.app both installed. If it can't be done, the move says so, and: ${KEY_AGAIN}`);
  if (plan.values.length) {
    out.push('', 'Settings that name ~/Roamies. They aren\'t changed: after the move, put the new value in their place yourself.');
    for (const v of plan.values) out.push(`  settings/${v.file}: ${v.where}: ${v.was}  →  ${v.now}`);
  } else out.push('', 'No setting names ~/Roamies, so no setting needs a new value.');
  out.push('', 'Stays where it is: ~/.gg, ~/.pi, ~/Documents/roamies-reports, the cache of downloaded models, your Pythons, Super Productivity\'s token.');
  out.push('', 'Left for you to take off when Ladoa works (nothing here does it):');
  for (const l of plan.leftovers) out.push(`  ${l}`);
  for (const p of plan.problems) out.push('', `In the way: ${p}`);
  out.push('', plan.problems.length ? 'The move would stop here.' : `To move, run the same command without --dry-run, with Ladoa and the old app quit.${plan.vault ? ' Quit Obsidian too if it has the vault open.' : ''}`);
  return out;
}

const lastJson = (s) => { try { return JSON.parse(String(s).trim().split('\n').pop() || '{}'); } catch { return {}; } };
const run = (cmd, args, input) => { const r = spawnSync(cmd, args, { input: input ?? '', encoding: 'utf8', timeout: 60_000 }); return r.status === 0 ? lastJson(r.stdout) : { ok: false }; };

/** Venice's key from the old entry to the new one. → the line that says what happened. The key stays in this
 *  function: never printed, logged, written to a file or put in arguments (the helpers take it on stdin). */
export function carryKey({ oldHands = OLD_HANDS, newHands = NEW_HANDS } = {}) {
  if (!exists(oldHands)) return `The old app isn't in /Applications, so Venice's key couldn't be read from its Keychain entry. ${KEY_AGAIN}`;
  if (!exists(newHands)) return `Ladoa isn't in /Applications yet, so Venice's key couldn't be copied. ${KEY_AGAIN}`;
  const old = run(oldHands, ['secret-get', 'venice']);
  if (!old.ok) return `The old Keychain entry couldn't be read. ${KEY_AGAIN}`;
  if (!old.found || typeof old.value !== 'string' || !old.value) return 'No Venice key was saved by the old app, so there is none to copy.';
  const there = run(newHands, ['secret-get', 'venice']);
  if (there.ok && there.found) return 'Ladoa already has a Venice key in the Keychain; it was left as it is.';
  if (!run(newHands, ['secret-set', 'venice'], old.value).ok) return `Venice's key couldn't be saved in Ladoa's Keychain entry. ${KEY_AGAIN}`;
  const back = run(newHands, ['secret-get', 'venice']);
  if (!(back.ok && back.found && back.value === old.value)) return `Venice's key couldn't be read back from Ladoa's Keychain entry. ${KEY_AGAIN}`;
  return 'Venice\'s key is copied to Ladoa\'s Keychain entry, and read back the same; it wasn\'t shown anywhere.';
}

/** The move. opts: { home, dryRun, ask (→ the typed answer), say, running, hands: { oldHands, newHands } }. → exit code. */
export async function move({ home = os.homedir(), dryRun = false, ask = askLine, say = (l) => console.log(l), running = runningNow, hands = {} } = {}) {
  const busy = running();
  if (busy.length && !dryRun) { for (const b of busy) say(RUNNING_LINE[b] ?? b); return 2; }
  if (busy.length) say(`Before the move: ${busy.map((b) => RUNNING_LINE[b] ?? b).join(' ')}`, '');
  const plan = planMove(home);
  if (dryRun) { for (const l of describe(plan)) say(l); return 0; }
  if (!exists(plan.from)) { say('There is nothing to move: there is no ~/Roamies here.'); return 0; }
  if (plan.problems.length) { for (const p of plan.problems) say(`In the way: ${p}`); say('Nothing was changed.'); return 1; }
  const total = measure(plan.from).bytes, free = (() => { try { const s = fs.statfsSync(home); return s.bavail * s.bsize; } catch { return Infinity; } })();
  if (free < total * 1.2 + 50e6) { say(`There isn't room for the archive: it needs about ${size(total)}, and ${size(free)} is free.`); return 1; }
  if (plan.vault) say('Quit Obsidian too if it has the vault open.');
  if ((await ask('Type "move" to move ~/Roamies to ~/Ladoa (a backup archive first), or anything else to stop: ')).trim().toLowerCase() !== 'move') { say('Nothing was changed.'); return 1; }
  const st = stamp(), archive = path.join(home, `Ladoa-move-backup-${st}.tar`);
  say(`Making the archive: ${tilde(archive, home)} …`);
  try { makeArchive(plan, archive, say); } catch (e) { say(`The backup archive failed its check (${e.message}), so nothing was moved. What was written of it is kept at ${tilde(archive, home)}.`); return 1; }
  if (plan.priorRecords) fs.rmSync(plan.to, { recursive: true, force: true }); // in the archive
  fs.renameSync(plan.from, plan.to);
  try { fs.chmodSync(plan.to, 0o700); } catch { /* as it was */ }
  try { fs.mkdirSync(path.join(plan.to, 'records'), { recursive: true, mode: 0o700 }); fs.appendFileSync(path.join(plan.to, 'records', 'move.log'), `${new Date().toISOString()} moved ~/Roamies to ~/Ladoa (archive ${path.basename(archive)})\n`, { mode: 0o600 }); } catch { /* only a record */ }
  say(`Moved: ~/Roamies is ~/Ladoa now. The archive is ${tilde(archive, home)}.`);
  say(carryKey(hands));
  if (plan.values.length) { say('Settings that name ~/Roamies, to change yourself (Ladoa refuses them until then):'); for (const v of plan.values) say(`  settings/${v.file}: ${v.where}: ${v.was}  →  ${v.now}`); }
  say('Left for you to take off when Ladoa works (nothing here does it):');
  for (const l of plan.leftovers) say(`  ${l}`);
  say(`Start Ladoa.${plan.vault ? ' If the vault is open in Obsidian, open ~/Ladoa/vault there once.' : ''}`);
  return 0;
}

async function askLine(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try { return await new Promise((r) => rl.question(q, r)); } finally { rl.close(); }
}

// BROKEN 44: only when this file is the one started; inside another script's bundle, import.meta.url is that bundle's.
if (process.argv[1] && path.basename(process.argv[1]) === 'move-to-ladoa.mjs' && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  process.exit(await move({ dryRun: process.argv.slice(2).includes('--dry-run') }));
}
