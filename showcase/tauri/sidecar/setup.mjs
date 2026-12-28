#!/usr/bin/env node
// Round 5, T4 (the owner's answers Q1 to Q14 and B1, 2026-12-20 and 2026-12-21): the compact install's setup. A script
// he runs himself from Terminal with the app's node, once per Mac; the app never runs it:
//
//   node setup.mjs --dry-run       everything it would make, everything already there, every download with its size,
//                                  the model files missing, the notes Ladoa wrote before its folders; writes nothing
//   node setup.mjs                 the same list, then after he types "yes" it makes only what is missing; the
//                                  Python environment is a second yes, with its downloads named first
//   --python <path>                the Python to make the environment with (else the first one found that the list
//                                  covers); --no-python leaves the environment out
//
// Guarantee 2: it writes only where nothing is there yet: the root's folders, each settings file with its defaults
// (with the environment's Python in kokoro.python and local.start.python when the environment is made), an empty
// memory, the vault's four folders and its two Bases, and after his yes the Python environment in ~/Ladoa/python.
// Files are made with exclusive create and links are never followed. A note is never moved. Guarantee 1: its only
// downloads are the files in python-lock.json, each pinned with its hash, after his yes: the packages from
// files.pythonhosted.org and the voice's English language model from github.com. No model is downloaded (Q14: the
// command to fetch one is printed). ~/.gg is never read (Q9, Q10).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { SETTINGS_FILES, moveCommandOf, oldThere, placesOf } from './paths.mjs';
import { settingsDefaults } from './pi.mjs';
import { DRAFTS, MODELS, TESTED, filesProblem, modelOf } from './localserver.mjs';
import { TESTED_VOICE, modelPlace } from './kokorovoice.mjs';
import { installedVersion } from './pyversion.mjs';
import { byLadoa } from './header.mjs';
import { NOTES_FOLDER, PROJECTS_FOLDER, TASKS_FOLDER } from './notes.mjs';
import { runningNow } from './move-to-root.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const LOCK = JSON.parse(fs.readFileSync(path.join(HERE, 'python-lock.json'), 'utf8'));
/** The Pythons looked for when none is named: Homebrew's and python.org's, the versions the list covers first. The
 *  Xcode tools' /usr/bin/python3 (3.9) is never run: no version of it is covered, and on a Mac without the tools
 *  running it opens their installer. */
export const PYTHONS = Object.freeze(['/opt/homebrew/bin', '/usr/local/bin'].flatMap((d) => Object.keys(LOCK.pythons).map((v) => `${d}/python${v}`)).concat(['/opt/homebrew/bin/python3', '/usr/local/bin/python3']));
const RUNNING_LINE = { ladoa: 'Quit Ladoa first.', pi: 'pi is running: let it finish, or stop it, first.', test: 'A test run is going: wait for it to end first.' };
export const HAND_STEPS = Object.freeze([
  'Sign in to Claude: menu → Sign In…. The claude program is downloaded then, into ~/Ladoa/sign-in, after your yes.',
  'Venice, only if you use it: menu → Add a Venice Key….',
  'Super Productivity: turn on its local REST API in Super Productivity; Ladoa reads its token from its own file.',
  'The macOS permissions, in System Settings → Privacy & Security: Screen Recording, Accessibility, Microphone and Speech Recognition, for Ladoa.',
  'Open at Login, if you want it: menu → Open at Login.',
]);
const MEMORY = { version: 1, commitments: [], facts: [] };

const tilde = (p, home) => (p === home ? '~' : p.startsWith(home + path.sep) ? `~${p.slice(home.length)}` : p);
const lstat = (p) => { try { return fs.lstatSync(p); } catch { return null; } };
const mb = (n) => `${Math.round(n / 1e6)} MB`;
const expand = (v, home) => path.resolve(String(v).replace(/^~(?=$|\/)/, home));

/** A Python: { path, version: "3.12", full, arch } or { path, problem }. It is run once, with fixed arguments. */
export function pythonInfo(p, { run = spawnSync } = {}) {
  if (!path.isAbsolute(p)) return { path: p, problem: 'not a full path' };
  let st; try { st = fs.statSync(p); } catch { return { path: p, problem: 'not there' }; }
  if (!st.isFile()) return { path: p, problem: 'not a program' };
  const r = run(p, ['-I', '-c', 'import sys, platform; print(f"{sys.version_info[0]}.{sys.version_info[1]} {platform.python_version()} {sys.platform} {platform.machine()}")'], { encoding: 'utf8', timeout: 20_000, env: { PATH: '/usr/bin:/bin', HOME: os.homedir(), LANG: 'en_US.UTF-8' } });
  const m = /^(\d+\.\d+) (\S+) (\S+) (\S+)\s*$/.exec(r.stdout ?? '');
  if (r.status !== 0 || !m) return { path: p, problem: 'it didn\'t say its version' };
  return { path: p, version: m[1], full: m[2], platform: m[3], arch: m[4] };
}
/** Whether the list covers it: one of its Python versions, on macOS with Apple silicon. */
export const covered = (py) => !!py.version && !!LOCK.pythons[py.version] && py.platform === 'darwin' && py.arch === 'arm64';
const pythonLine = (py) => (py.problem ? `${py.path}: ${py.problem}` : `${py.path} is Python ${py.full} (${py.platform}, ${py.arch})`);
export const coverLine = () => `Python ${Object.keys(LOCK.pythons).join(' or ')} on a Mac with Apple silicon`;

/** The files to download for a covered Python: [{ name, version, url, sha256, size }], and pip's list. */
export function downloadsFor(version) {
  const files = LOCK.pythons[version] ?? [];
  const hosts = [...new Set(files.map((f) => new URL(f.url).hostname))].sort().map((h) => (h === 'github.com' ? 'github.com (which hands the file over from release-assets.githubusercontent.com)' : h));
  return { files, total: files.reduce((n, f) => n + f.size, 0), hosts, requirements: files.map((f) => `${f.name} @ ${f.url} --hash=sha256:${f.sha256}\n`).join('') };
}

/** The settings file of `key` with its defaults, the environment's Python written in when given. */
export function settingsText(key, home, python = '') {
  const d = JSON.parse(JSON.stringify(settingsDefaults(home)));
  if (python) { d.kokoro.python = python; d.local.start.python = python; }
  return `${JSON.stringify(Object.fromEntries(SETTINGS_FILES[key].map((n) => [n, d[n]])), null, 2)}\n`;
}

/** The two Bases (Q6): plain-text Obsidian views (1.9 or later) of the task pages and the free notes. */
export const BASES = Object.freeze({
  'Tasks.base': `filters:\n  and:\n    - file.inFolder("${TASKS_FOLDER}")\nviews:\n  - type: table\n    name: Tasks\n    order:\n      - file.name\n      - note.todo\n      - note.created\n      - file.mtime\n`,
  'Notes.base': `filters:\n  and:\n    - file.inFolder("${NOTES_FOLDER}")\nviews:\n  - type: table\n    name: Notes\n    order:\n      - file.name\n      - note.kind\n      - note.about\n      - note.tags\n      - note.project\n      - note.day\n      - note.created\n`,
});

/** What a settings file of his says, read only (the vault and its daily folder, the models); defaults otherwise. */
function current(home, P) {
  const d = settingsDefaults(home), read = (key) => { try { return JSON.parse(fs.readFileSync(path.join(P.settings, `${key}.json`), 'utf8')); } catch { return {}; } };
  const day = read('day'), models = read('models'), voice = read('voice-and-persona');
  return { vault: typeof day.vault === 'string' ? day.vault : d.vault, dailyFolder: typeof day.dailyFolder === 'string' && day.dailyFolder ? day.dailyFolder : d.dailyFolder, localModel: models.local?.start?.model ?? d.local.start.model, draft: models.local?.start?.draft ?? d.local.start.draft, kokoroModel: typeof voice.kokoro?.model === 'string' ? voice.kokoro.model : d.kokoro.model, kokoroPython: voice.kokoro?.python, localPython: models.local?.start?.python };
}

/** Whether his settings name another Python than the environment's, and the line that says what to put there: the
 *  full path, since kokoro.python must be one. */
const notPointed = (cur, P) => cur.kokoroPython !== P.pythonBin || cur.localPython !== P.pythonBin;
const pointLine = (P) => `To use ~/Ladoa/python, put "${P.pythonBin}" (the full path) in kokoro.python (settings/voice-and-persona.json) and local.start.python (settings/models.json) yourself: the setup never changes a settings file that is there.`;

/** The notes at the vault's top level whose header Ladoa wrote, before its four folders (his 2026-12-21 addition):
 *  listed, never moved. [title]. */
export function earlierNotes(vault) {
  let names = [];
  try { names = fs.readdirSync(vault, { withFileTypes: true }).filter((e) => e.isFile() && /\.md$/i.test(e.name)).map((e) => e.name).sort(); } catch { return []; }
  return names.filter((n) => { try { const fd = fs.openSync(path.join(vault, n), fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW); try { const b = Buffer.alloc(4000); return byLadoa(b.subarray(0, fs.readSync(fd, b, 0, 4000, 0)).toString('utf8')); } finally { fs.closeSync(fd); } } catch { return false; } }).map((n) => n.replace(/\.md$/i, ''));
}

/** The plan: what is there, what would be made, and what can't be. Reads only. */
export function planSetup({ home = os.homedir(), python = null, noPython = false, findPython = pythonInfo } = {}) {
  const P = placesOf(home), problems = [], make = [], there = [], notes = [];
  const old = oldThere(home);
  if (old.length) problems.push(`Your Ladoa files are still in ${old.join(', ')}. Run the move first (nothing here is changed): ${moveCommandOf(home)}`);
  const rootSt = lstat(P.root);
  if (rootSt && (rootSt.isSymbolicLink() || !rootSt.isDirectory())) problems.push(`${tilde(P.root, home)} is a link or a file, so the setup leaves it alone.`);
  const cur = current(home, P);
  // the root's folders
  for (const d of [P.root, P.settings, P.reference, P.state, P.memory, P.conversations, P.records, P.activity, P.pi, P.piRecords, P.workspace, P.versions, P.reports, P.signIn]) {
    const st = lstat(d);
    if (!st) make.push({ kind: 'folder', path: d });
    else if (st.isSymbolicLink() || !st.isDirectory()) problems.push(`${tilde(d, home)} is a link or a file, so the setup leaves it alone.`);
    else if (d !== P.root) there.push(tilde(d, home));
  }
  // the Python environment (Q8, Q11, B1)
  let env = { state: 'off', local: cur.localPython, voice: cur.kokoroPython };
  const envSt = lstat(P.python);
  if (envSt) env = { state: 'there', python: P.pythonBin, versions: { mlx_vlm: installedVersion(P.pythonBin, 'mlx_vlm'), mlx: installedVersion(P.pythonBin, 'mlx'), mlx_audio: installedVersion(P.pythonBin, 'mlx_audio') } };
  else if (!noPython) {
    const tried = python ? [findPython(python)] : PYTHONS.map((p) => findPython(p)).filter((x) => x.problem !== 'not there');
    const ok = tried.find(covered);
    if (ok) env = { state: 'make', with: ok, ...downloadsFor(ok.version) };
    else {
      env = { state: 'none', tried };
      const line = `No Python here is one the list covers (${coverLine()})${tried.length ? `: ${tried.map(pythonLine).join('; ')}` : ''}.`;
      problems.push(`${line} Install one (Homebrew's python@3.12, for example) and run this again, name one with --python <path>, or leave the environment out with --no-python.`);
    }
  }
  const envPython = env.state === 'make' ? P.pythonBin : '';
  // the settings files (Q2): only where none is there
  for (const key of Object.keys(SETTINGS_FILES)) {
    const f = path.join(P.settings, `${key}.json`), st = lstat(f);
    if (!st) make.push({ kind: 'settings', path: f, key, text: settingsText(key, home, envPython) });
    else if (st.isSymbolicLink() || !st.isFile()) problems.push(`${tilde(f, home)} is a link or a folder, so the setup leaves it alone.`);
    else there.push(tilde(f, home));
  }
  if (env.state === 'there' && notPointed(cur, P)) notes.push(pointLine(P));
  else if (env.state === 'make' && ['voice-and-persona', 'models'].some((k) => lstat(path.join(P.settings, `${k}.json`))) && notPointed(cur, P)) notes.push(`Once the environment is made: ${pointLine(P)}`);
  // an empty memory
  const memSt = lstat(P.memoryFile);
  if (!memSt) make.push({ kind: 'memory', path: P.memoryFile, text: `${JSON.stringify(MEMORY)}\n` });
  else there.push(tilde(P.memoryFile, home));
  // the vault: its four folders and its two Bases, only where missing; no note is ever moved (1.4)
  const vault = expand(cur.vault, home);
  if (vault !== home && !vault.startsWith(home + path.sep)) problems.push(`The vault (${cur.vault}) isn't inside your home folder, so the setup leaves it alone.`);
  else {
    let link = false;
    for (let at = vault; at !== home; at = path.dirname(at)) { const st = lstat(at); if (st?.isSymbolicLink()) link = true; }
    if (link) problems.push(`The vault (${cur.vault}) is, or is inside, a link, so the setup leaves it alone.`);
    else {
      if (!lstat(vault)) make.push({ kind: 'folder', path: vault }); else there.push(tilde(vault, home));
      for (const d of [cur.dailyFolder, TASKS_FOLDER, PROJECTS_FOLDER, NOTES_FOLDER]) {
        const p = path.join(vault, d), st = lstat(p);
        if (!st) make.push({ kind: 'folder', path: p });
        else if (st.isSymbolicLink() || !st.isDirectory()) problems.push(`${tilde(p, home)} is a link or a file, so the setup leaves it alone.`);
        else there.push(tilde(p, home));
      }
      for (const [name, text] of Object.entries(BASES)) { const p = path.join(vault, name); if (!lstat(p)) make.push({ kind: 'base', path: p, text }); else there.push(tilde(p, home)); }
    }
  }
  // the model files (Q14): checked, never downloaded
  const models = [];
  const local = modelOf(cur.localModel);
  for (const pin of [local?.pin, cur.draft ? local?.draft : null].filter(Boolean)) {
    const why = filesProblem(home, pin);
    models.push({ what: pin === local?.pin ? `the local model (${local.label})` : 'its drafter', ok: !why, fetch: why ? `hf download ${pin.repo} --revision ${pin.revision}` : null });
  }
  if (cur.kokoroModel.includes('/') && !cur.kokoroModel.startsWith('/') && !cur.kokoroModel.startsWith('~/')) {
    const ok = fs.existsSync(modelPlace(cur.kokoroModel, home).dir);
    models.push({ what: 'the natural voice (Kokoro)', ok, fetch: ok ? null : `hf download ${cur.kokoroModel}` });
  }
  return { home, P, problems, make, there, env, models, notes, earlier: lstat(vault)?.isDirectory() ? earlierNotes(vault) : [], vault };
}

/** The environment left out: what the settings name for the local model and the natural voice, and what stays off (BROKEN 46). */
function leftOut({ local, voice }, home) {
  const start = 'The Python environment is left out (--no-python)', named = (v) => typeof v === 'string' && !!v.trim(), at = (v) => expand(v, home);
  if (!named(local) && !named(voice)) return `${start}: the local model and the natural voice stay off until kokoro.python and local.start.python name a Python.`;
  if (named(local) && local === voice && fs.existsSync(at(local))) return `${start}. The local model and the natural voice keep the Python your settings name: ${tilde(at(local), home)}.`;
  const say = (what, key, v) => (!named(v) ? `${what} stays off until ${key} names a Python.` : fs.existsSync(at(v)) ? `${what} keeps the Python your settings name: ${tilde(at(v), home)}.` : `${what} stays off: the Python ${key} names, ${tilde(at(v), home)}, isn't there.`);
  return `${start}. ${say('The local model', 'local.start.python', local)} ${say('The natural voice', 'kokoro.python', voice)}`;
}

/** The plan as lines. */
export function planLines(plan) {
  const { home, P } = plan, out = [];
  const t = (p) => tilde(p, home);
  out.push(`Ladoa's setup, in ${t(P.root)}.`);
  if (plan.problems.length) { out.push('', 'It stops here, and nothing was made:'); for (const p of plan.problems) out.push(`  - ${p}`); }
  out.push('', !plan.make.length ? 'Nothing is missing: it makes nothing.' : plan.problems.length ? 'Once that is done, it would make (only what isn\'t there):' : 'It makes (only what isn\'t there):');
  for (const m of plan.make) out.push(`  - ${t(m.path)}${m.kind === 'folder' ? '/' : ''}${m.kind === 'settings' ? ' (the defaults)' : m.kind === 'memory' ? ' (empty)' : ''}`);
  if (plan.env.state === 'make') {
    out.push(`  - ${t(P.python)}/: a Python environment made with ${plan.env.with.path} (Python ${plan.env.with.full}), after a second yes.`);
    out.push(`    It downloads ${plan.env.files.length} packages, ${mb(plan.env.total)}, from ${plan.env.hosts.join(', ')}: each file pinned with its hash, nothing else. The settings files it makes name its Python in kokoro.python and local.start.python.`);
  }
  if (plan.there.length) out.push('', `Already there, left as it is: ${plan.there.join(', ')}.`);
  if (plan.env.state === 'there') out.push('', `The Python environment is there, left as it is: mlx_vlm ${plan.env.versions.mlx_vlm ?? 'not installed'}, mlx ${plan.env.versions.mlx ?? 'not installed'}, mlx_audio ${plan.env.versions.mlx_audio ?? 'not installed'} (tested: ${TESTED.mlx_vlm}, ${TESTED.mlx}, ${TESTED_VOICE.mlx_audio}).`);
  if (plan.env.state === 'off') out.push('', leftOut(plan.env, home));
  for (const n of plan.notes) out.push('', n);
  if (plan.models.length) {
    out.push('', 'The model files, in ~/.cache/huggingface/hub (the setup downloads none):');
    for (const m of plan.models) out.push(`  - ${m.what}: ${m.ok ? 'there' : `missing; to fetch it: ${m.fetch}`}`);
    if (plan.models.some((m) => !m.ok)) out.push(`  hf is in ${t(path.join(P.python, 'bin'))} once the environment is made.`);
  }
  if (plan.earlier.length) {
    out.push('', `Notes Ladoa wrote before its folders, at the vault's top level (${plan.earlier.length}): ${plan.earlier.join(', ')}.`);
    out.push(`  They count as yours now: Ladoa no longer adds to them. You can move them into ${NOTES_FOLDER}/ yourself; the setup never moves one.`);
  }
  out.push('', 'Then, by hand, on this Mac:'); HAND_STEPS.forEach((s, i) => out.push(`  ${i + 1}. ${s}`));
  return out;
}

async function askLine(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try { return await new Promise((res) => rl.question(q, res)); } finally { rl.close(); }
}

/** Makes one thing, never over anything: folders 0700, files 0600 with exclusive create, no link followed. */
function makeOne(m) {
  if (m.kind === 'folder') { fs.mkdirSync(m.path, { mode: 0o700 }); return; }
  const fd = fs.openSync(m.path, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o600);
  try { fs.writeSync(fd, m.text); } finally { fs.closeSync(fd); }
}

/** pip, as the environment's own: only the listed files, by their hashes, no index, no other package, no build. */
export function pipInstall(python, requirementsFile, { run = spawnSync } = {}) {
  const args = ['-I', '-m', 'pip', 'install', '--isolated', '--no-index', '--no-deps', '--require-hashes', '--only-binary', ':all:', '--no-cache-dir', '--disable-pip-version-check', '--no-input', '-r', requirementsFile];
  return run(python, args, { stdio: 'inherit', timeout: 60 * 60_000, env: { PATH: '/usr/bin:/bin', HOME: os.homedir(), TMPDIR: os.tmpdir(), LANG: 'en_US.UTF-8' } });
}

/** Makes the environment: venv from the Python found (no download), then pip with the list. On failure the folder
 *  it made is taken out again. → '' or why it failed. */
export function makeEnv(plan, { run = spawnSync, say = console.log } = {}) {
  const { P } = plan, env = plan.env;
  const v = run(env.with.path, ['-I', '-m', 'venv', P.python], { stdio: 'inherit', timeout: 10 * 60_000, env: { PATH: '/usr/bin:/bin', HOME: os.homedir(), LANG: 'en_US.UTF-8' } });
  if (v.status !== 0) { fs.rmSync(P.python, { recursive: true, force: true }); return 'the environment couldn\'t be made'; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ladoa-setup-'));
  try {
    fs.chmodSync(tmp, 0o700);
    const req = path.join(tmp, 'requirements.txt');
    fs.writeFileSync(req, env.requirements, { mode: 0o600, flag: 'wx' });
    say(`Downloading ${env.files.length} packages (${mb(env.total)}) from ${env.hosts.join(', ')}…`);
    const r = pipInstall(P.pythonBin, req, { run });
    if (r.status !== 0) { fs.rmSync(P.python, { recursive: true, force: true }); return 'pip stopped (the packages were not all installed, so the environment was taken out again)'; }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const got = { mlx_vlm: installedVersion(P.pythonBin, 'mlx_vlm'), mlx: installedVersion(P.pythonBin, 'mlx'), mlx_audio: installedVersion(P.pythonBin, 'mlx_audio') };
  const want = { mlx_vlm: TESTED.mlx_vlm, mlx: TESTED.mlx, mlx_audio: TESTED_VOICE.mlx_audio };
  const off = Object.keys(want).filter((k) => got[k] !== want[k]);
  if (off.length) { fs.rmSync(P.python, { recursive: true, force: true }); return `the environment doesn't have the versions tested (${off.map((k) => `${k} ${got[k] ?? 'missing'}`).join(', ')}), so it was taken out again`; }
  return '';
}

/** The setup. dryRun: lines only. Else after "yes" it makes what is missing; the environment after a second "yes". */
export async function setup({ home = os.homedir(), dryRun = false, python = null, noPython = false, ask = askLine, say = (l) => console.log(l), running = runningNow, findPython = pythonInfo, run = spawnSync } = {}) {
  const tell = (...ls) => { for (const l of ls) say(l); };
  let plan = planSetup({ home, python, noPython, findPython });
  for (const l of planLines(plan)) say(l);
  if (dryRun) { tell('', 'A dry run: nothing was made.'); return { done: false, plan }; }
  if (plan.problems.length) return { done: false, plan };
  const busy = running();
  if (busy.length) { tell('', ...busy.map((b) => RUNNING_LINE[b] ?? `Stopped: ${b}.`)); return { done: false, plan }; }
  if (!plan.make.length && plan.env.state !== 'make') { tell('', 'Nothing to do.'); return { done: true, plan, made: [] }; }
  if (String(await ask('\nType yes to make what is listed: ')).trim().toLowerCase() !== 'yes') { say('Nothing was made.'); return { done: false, plan }; }
  let envMade = false;
  if (plan.env.state === 'make') {
    const yes = String(await ask(`\nDownload ${plan.env.files.length} packages (${mb(plan.env.total)}) from ${plan.env.hosts.join(', ')} into ${tilde(plan.P.python, home)}? Type yes: `)).trim().toLowerCase() === 'yes';
    if (yes) {
      if (!lstat(plan.P.root)) fs.mkdirSync(plan.P.root, { mode: 0o700 });
      const why = makeEnv(plan, { run, say });
      if (why) say(`The Python environment wasn't made: ${why}. The rest is made without it.`); else { envMade = true; say(`The Python environment is in ${tilde(plan.P.python, home)}.`); }
    } else say('The Python environment is left out.');
  }
  // what is made is planned again, so the settings files name the environment only when it was made
  plan = { ...planSetup({ home, noPython: true, findPython }), env: plan.env };
  const made = [];
  for (const m of plan.make) {
    const text = m.kind === 'settings' ? settingsText(m.key, home, envMade ? plan.P.pythonBin : '') : m.text;
    try { makeOne({ ...m, text }); made.push(tilde(m.path, home)); } catch (e) { say(`${tilde(m.path, home)}: ${e.code === 'EEXIST' ? 'it appeared meanwhile, so it was left as it is' : `not made (${e.code ?? e.message})`}.`); }
  }
  try { fs.chmodSync(plan.P.root, 0o700); } catch { /* left as it is */ }
  tell('', made.length ? `Made: ${made.join(', ')}.` : 'Nothing was made.');
  if (envMade && notPointed(current(home, plan.P), plan.P)) tell('', pointLine(plan.P));
  tell('', 'Now, by hand:'); HAND_STEPS.forEach((s, i) => say(`  ${i + 1}. ${s}`));
  return { done: true, plan, made, envMade };
}

// BROKEN 44: only when this file is the one started (inside a bundle, import.meta.url is the bundle's).
if (process.argv[1] && path.basename(process.argv[1]) === 'setup.mjs' && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), at = a.indexOf('--python');
  const known = new Set(['--dry-run', '--no-python', '--python']);
  const bad = a.filter((x, i) => !known.has(x) && a[i - 1] !== '--python');
  if (bad.length || (at >= 0 && !a[at + 1])) { console.error('Usage: setup.mjs [--dry-run] [--python <path>] [--no-python]'); process.exit(2); }
  const r = await setup({ dryRun: a.includes('--dry-run'), noPython: a.includes('--no-python'), python: at >= 0 ? a[at + 1] : null });
  process.exit(r.done || a.includes('--dry-run') ? 0 : 1);
}
