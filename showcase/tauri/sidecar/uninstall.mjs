#!/usr/bin/env node
// Round 5, T4 (section 4 of the plan, the owner's Q15 and Q16): taking Ladoa off this Mac. A script he runs himself
// from Terminal with the app's node, with Ladoa quit:
//
//   node uninstall.mjs --dry-run     every place, its size, and "removed" or "kept"; changes nothing
//   node uninstall.mjs               the same list, then after he types "remove" it removes what the list says
//
// It works on ~/Ladoa only. It never removes the vault, the memory, his settings, the earlier versions of his notes or
// pi's workspace, whatever is answered: a place that holds the vault or the memory (as the settings name them) is
// kept. It never touches ~/Roamies, ~/.gg, ~/.pi, the model cache, his projects or anything not on its list. It ends
// by telling him to drag Ladoa.app to the Trash (Q16 b). Nothing here reaches the network.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { placesOf } from './paths.mjs';
import { measure, runningNow, size } from './move-to-root.mjs';

export const APP_ID = 'io.github.tamagnop.ladoa';
export const HANDS = '/Applications/Ladoa.app/Contents/MacOS/ladoa-hands';
export const TCCUTIL = '/usr/bin/tccutil';
export const PERMISSIONS = Object.freeze(['ScreenCapture', 'Accessibility', 'Microphone', 'SpeechRecognition']);
const RUNNING_LINE = { ladoa: 'Quit Ladoa first.', pi: 'pi is running: let it finish, or stop it, first.', test: 'A test run is going: wait for it to end first.' };
export const HAND_STEPS = Object.freeze([
  'Before quitting Ladoa, turn Open at Login off in its menu, if it was on (a script can\'t undo another app\'s login item).',
  'Drag Ladoa.app from Applications to the Trash.',
]);
export const ALWAYS_LEFT = Object.freeze([
  '~/.cache/huggingface/hub (the models; shared with your other tools)',
  'your projects, with their undo snapshots (refs/ladoa/, refs/roamies/)',
  '~/.pi (pi\'s own)', '~/.gg (GG Coder\'s)', '~/Roamies, if it is still there', '~/Documents/roamies-reports',
  'Super Productivity and its token', 'the claude program\'s own Keychain item, if it keeps one',
]);

const tilde = (p, home) => (p === home ? '~' : p.startsWith(home + path.sep) ? `~${p.slice(home.length)}` : p);
const lstat = (p) => { try { return fs.lstatSync(p); } catch { return null; } };
const inside = (p, dir) => p === dir || p.startsWith(dir + path.sep);

/** The vault as his settings name it (read only), else the root's. */
function vaultOf(home, P) {
  try { const v = JSON.parse(fs.readFileSync(path.join(P.settings, 'day.json'), 'utf8')).vault; if (typeof v === 'string' && v.trim()) return path.resolve(v.trim().replace(/^~(?=$|\/)/, home)); } catch { /* the default */ }
  return P.vault;
}

/** The list: { removed: [{ path, what, bytes }], kept: [{ path, what, why }], temp: [path], home, P }. Reads only. */
export function planUninstall({ home = os.homedir(), tmp = os.tmpdir() } = {}) {
  const P = placesOf(home), vault = vaultOf(home, P), never = [vault, P.vault, P.memory];
  const REMOVE = [
    [P.python, 'the Python environment (the setup can make it again)'], [P.signIn, 'the sign-in and the claude program'],
    [P.reference, 'the defaults (written again at each start)'], [P.state, 'the app\'s state'], [P.conversations, 'Claude\'s conversations'],
    [P.records, 'the records and logs'], [P.reports, 'diagnostics files'], [P.piRecords, 'pi\'s records'], [P.pending, 'the questions waiting'],
    [path.join(P.pi, 'private'), 'pi\'s folder for private mode'],
    [path.join(home, 'Library', 'WebKit', APP_ID), 'the window\'s storage'], [path.join(home, 'Library', 'Caches', APP_ID), 'the window\'s cache'],
  ];
  const KEEP = [
    [P.settings, 'your settings'], [P.versions, 'the earlier versions of your notes'], [P.workspace, 'pi\'s workspace (its work may be yours)'],
    [vault, 'the vault'], [P.memory, 'the memory'], [path.join(P.root, 'from-before-the-move'), 'round 3\'s archive'], [P.voiceModels, 'Parakeet (Linux)'],
  ];
  const removed = [], kept = [];
  for (const [p, what] of REMOVE) {
    const st = lstat(p);
    if (!st) continue;
    const holds = never.find((n) => inside(n, p));
    if (holds) { kept.push({ path: p, what, why: `it holds ${holds === P.memory ? 'the memory' : 'the vault'}` }); continue; }
    removed.push({ path: p, what, bytes: st.isSymbolicLink() ? 0 : measure(p).bytes, link: st.isSymbolicLink() });
  }
  for (const [p, what] of KEEP) if (lstat(p) && !kept.some((k) => k.path === p)) kept.push({ path: p, what, why: 'never removed' });
  let temp = [];
  try {
    const uid = process.getuid?.();
    temp = fs.readdirSync(tmp).filter((n) => /^ladoa-[\w.-]+$/.test(n)).map((n) => path.join(tmp, n)).filter((p) => { const st = lstat(p); return st && !st.isSymbolicLink() && (uid == null || st.uid === uid); });
  } catch { /* none */ }
  return { home, P, removed, kept, temp };
}

/** The list as lines. */
export function planLines(plan) {
  const t = (p) => tilde(p, plan.home), out = ['Taking Ladoa off this Mac.', ''];
  out.push(plan.removed.length ? 'Removed:' : 'Nothing of Ladoa\'s to remove in its folders.');
  for (const r of plan.removed) out.push(`  - ${t(r.path)}: ${r.what}, ${r.link ? 'a link (only the link is removed)' : size(r.bytes)}`);
  if (plan.temp.length) out.push(`  - ${plan.temp.length} of Ladoa's temporary folders`);
  out.push('  - Venice\'s key in the Keychain (Ladoa\'s entry), if there is one');
  out.push(`  - Ladoa's macOS permissions (${PERMISSIONS.join(', ')}), reset`);
  out.push('', 'Kept:');
  for (const k of plan.kept) out.push(`  - ${t(k.path)}: ${k.what} (${k.why})`);
  out.push(`  - ${t(plan.P.root)} itself, which holds them`);
  out.push('', `Never touched: ${ALWAYS_LEFT.join('; ')}.`);
  out.push('', 'By hand:'); HAND_STEPS.forEach((s, i) => out.push(`  ${i + 1}. ${s}`));
  return out;
}

async function askLine(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try { return await new Promise((res) => rl.question(q, res)); } finally { rl.close(); }
}
const lastJson = (s) => { try { return JSON.parse(String(s).trim().split('\n').pop() || '{}'); } catch { return {}; } };

/** Venice's key, through Ladoa's own helper (it made the entry). → a line. */
export function dropKey({ hands = HANDS, run = spawnSync } = {}) {
  if (!lstat(hands)) return 'Ladoa isn\'t in /Applications, so its Keychain entry wasn\'t looked at; remove "io.github.tamagnop.ladoa" in Keychain Access yourself if it is there.';
  const r = run(hands, ['secret-delete', 'venice'], { encoding: 'utf8', timeout: 60_000, input: '' });
  return r.status === 0 && lastJson(r.stdout).ok !== false ? 'Venice\'s key: removed from the Keychain, or there was none.' : 'Venice\'s key couldn\'t be removed from the Keychain: remove "io.github.tamagnop.ladoa" in Keychain Access yourself.';
}
/** The four permissions, reset for Ladoa's identifier only. → a line. */
export function resetPermissions({ run = spawnSync } = {}) {
  const failed = PERMISSIONS.filter((s) => run(TCCUTIL, ['reset', s, APP_ID], { encoding: 'utf8', timeout: 30_000 }).status !== 0);
  return failed.length ? `These permissions couldn't be reset: ${failed.join(', ')}. Take Ladoa off them in System Settings → Privacy & Security.` : 'Ladoa\'s permissions are reset.';
}

/** The uninstall. → { done, plan }. */
export async function uninstall({ home = os.homedir(), tmp = os.tmpdir(), dryRun = false, ask = askLine, say = (l) => console.log(l), running = runningNow, run = spawnSync, hands = HANDS } = {}) {
  const tell = (...ls) => { for (const l of ls) say(l); };
  const plan = planUninstall({ home, tmp });
  tell(...planLines(plan));
  if (dryRun) { tell('', 'A dry run: nothing was changed.'); return { done: false, plan }; }
  const busy = running();
  if (busy.length) { tell('', ...busy.map((b) => RUNNING_LINE[b] ?? `Stopped: ${b}.`)); return { done: false, plan }; }
  if (String(await ask('\nType remove to remove what is listed: ')).trim().toLowerCase() !== 'remove') { tell('Nothing was changed.'); return { done: false, plan }; }
  const gone = [];
  for (const r of [...plan.removed.map((x) => x.path), ...plan.temp]) {
    try { if (lstat(r)?.isSymbolicLink()) fs.unlinkSync(r); else fs.rmSync(r, { recursive: true, force: true }); gone.push(tilde(r, home)); } catch (e) { tell(`${tilde(r, home)}: not removed (${e.code ?? e.message}).`); }
  }
  tell('', gone.length ? `Removed: ${gone.join(', ')}.` : 'No folder was removed.', dropKey({ hands, run }), resetPermissions({ run }));
  tell('', 'Now, by hand:'); HAND_STEPS.slice(1).forEach((s, i) => say(`  ${i + 1}. ${s}`));
  return { done: true, plan, gone };
}

// BROKEN 44: only when this file is the one started (inside a bundle, import.meta.url is the bundle's).
if (process.argv[1] && path.basename(process.argv[1]) === 'uninstall.mjs' && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2);
  if (a.some((x) => x !== '--dry-run')) { console.error('Usage: uninstall.mjs [--dry-run]'); process.exit(2); }
  const r = await uninstall({ dryRun: a.includes('--dry-run') });
  process.exit(r.done || a.includes('--dry-run') ? 0 : 1);
}
