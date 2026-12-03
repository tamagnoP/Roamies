// The recordings helper (the owner, 2026-12-03). Not in the app: nothing imports it and bundle.sh copies none of
// bench/. Run in Terminal:  node ~/Documents/Roamies/showcase/tauri/sidecar/bench/record.mjs
//
// Reads the lines of jarvis-plan/recordings/sentences.tsv (a file name, a tab, the words) and shows one at a time.
// Enter records from the default microphone until any key; the recording is saved under that file name in
// my-recordings/ (first as a hidden .part file, renamed when finished, so an interrupted one leaves nothing), then the
// next line comes. s skips, r records the last one again, t types what was really said in the last one into
// my-recordings/sentences.tsv (copied once from the plan's, never overwritten after), q stops. A line is done when its
// file exists, so a new run goes on where the last stopped; skipped lines are kept in my-recordings/.skipped and
// offered at the end. A line with no words is the room's silence: 5 s, recorded by itself after Enter.
// The recorder is record.swift (AVFoundation), compiled here with /usr/bin/swiftc on the first run. Nothing reaches
// the network and nothing is downloaded.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SILENCE_SECONDS = 5;
const REPORTS = path.join(os.homedir(), 'Documents', 'roamies-reports');
export const PLAN_TSV = path.join(REPORTS, 'jarvis-plan', 'recordings', 'sentences.tsv');
export const OUT_DIR = path.join(REPORTS, 'my-recordings');
const SKIPPED = '.skipped';

/** The lines of a sentences.tsv: [{ name, words }], blank lines left out. */
export function parseTsv(text) {
  return String(text).split('\n').map((l) => l.replace(/\r$/, '')).filter((l) => l.split('\t')[0].trim())
    .map((l) => { const tab = l.indexOf('\t'); return { name: (tab < 0 ? l : l.slice(0, tab)).trim(), words: tab < 0 ? '' : l.slice(tab + 1).trim() }; });
}

export const partName = (name) => `.${name.replace(/\.m4a$/i, '')}.part.m4a`;
export const isSilence = (line) => !line.words;

/** my-recordings/ and its own sentences.tsv, copied from the plan's only when it isn't there yet. */
export function ensureCopy(plan, out) {
  fs.mkdirSync(out, { recursive: true });
  const mine = path.join(out, 'sentences.tsv');
  if (!fs.existsSync(mine)) fs.copyFileSync(plan, mine);
}

export function readSkipped(out) {
  try { return new Set(fs.readFileSync(path.join(out, SKIPPED), 'utf8').split('\n').map((s) => s.trim()).filter(Boolean)); } catch { return new Set(); }
}
export function writeSkipped(out, set) {
  const f = path.join(out, SKIPPED);
  if (set.size) fs.writeFileSync(f, [...set].join('\n') + '\n'); else fs.rmSync(f, { force: true });
}

/** What he said in a file, written into my-recordings/sentences.tsv: only that file's line changes. */
export function setWords(out, name, words) {
  const f = path.join(out, 'sentences.tsv');
  const text = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  const rows = text.split('\n');
  const end = rows.length && rows[rows.length - 1] === '' ? rows.pop() : null;
  const clean = String(words).replace(/[\t\r\n]+/g, ' ').trim();
  const at = rows.findIndex((r) => r.split('\t')[0].trim() === name);
  if (at >= 0) rows[at] = `${name}\t${clean}`; else rows.push(`${name}\t${clean}`);
  const tmp = `${f}.tmp`;
  fs.writeFileSync(tmp, rows.join('\n') + (end === null && at >= 0 ? '' : '\n'));
  fs.renameSync(tmp, f);
}

export function wordsIn(out, name) {
  try { return parseTsv(fs.readFileSync(path.join(out, 'sentences.tsv'), 'utf8')).find((l) => l.name === name)?.words ?? null; } catch { return null; }
}

/** The next line to record from index `from`: not recorded yet and, in mode 'new', not skipped; in mode 'skipped',
 *  only skipped ones. -1 when there is none. */
export function nextIndex(lines, out, skipped, from, mode = 'new') {
  for (let j = Math.max(0, from); j < lines.length; j++) {
    const n = lines[j].name;
    if (fs.existsSync(path.join(out, n))) continue;
    if ((mode === 'new') === skipped.has(n)) continue;
    return j;
  }
  return -1;
}

/** Keys as they come: push(k) from the keyboard, next() for the one after; drop() withdraws a next() that lost a race,
 *  flush() forgets keys pressed while none was asked for; interrupt, when set, takes Ctrl-C instead of the queue. */
export function createKeys() {
  const queue = []; let waiter = null;
  const keys = {
    interrupt: null,
    push(k) {
      if (k === 'ctrl-c' && keys.interrupt) { keys.interrupt(); return; }
      if (waiter) { const w = waiter; waiter = null; w(k); } else queue.push(k);
    },
    next() { return queue.length ? Promise.resolve(queue.shift()) : new Promise((r) => { waiter = r; }); },
    drop() { waiter = null; },
    flush() { queue.length = 0; },
  };
  return keys;
}

export function keyName(data) {
  const s = String(data);
  if (s === '\r' || s === '\n' || s === '\r\n') return 'enter';
  if (s === '\u0003') return 'ctrl-c';
  if (s === ' ') return 'space';
  if (s.length === 1) return s.toLowerCase();
  return 'other';
}

const MIC_HELP = [
  'macOS has not let Terminal use the microphone.',
  'Open System Settings > Privacy & Security > Microphone, turn on Terminal, then quit Terminal, open it again and',
  'run the same command.',
];

/** One run through the lines. keys: createKeys(); ask(prompt) → the words typed or ''; record(file, seconds|null) →
 *  { done: Promise<{ ok, seconds, error, cancelled }>, stop(), cancel() }; print(text). */
export async function session({ lines, out, keys, ask, record, print }) {
  const has = (n) => fs.existsSync(path.join(out, n));
  const total = lines.length;
  const count = () => lines.filter((l) => has(l.name)).length;
  const skipped = readSkipped(out);
  let mode = 'new', offered = false, redo = null;
  let i = nextIndex(lines, out, skipped, 0, mode);
  let last = null;
  for (let j = (i < 0 ? total : i) - 1; j >= 0; j--) if (has(lines[j].name)) { last = j; break; }

  const stopped = () => {
    const nx = nextIndex(lines, out, skipped, 0, 'new');
    const left = lines.filter((l) => skipped.has(l.name) && !has(l.name)).map((l) => l.name);
    print(`Stopped. ${count()} of ${total} recorded.` + (nx >= 0 ? ` Run the same command to go on from ${lines[nx].name}.`
      : left.length ? ` Run the same command to record the skipped: ${left.join(', ')}.` : ''));
    return { stopped: true, recorded: count() };
  };

  const take = async (at) => {
    const line = lines[at], part = path.join(out, partName(line.name));
    fs.rmSync(part, { force: true });
    const silence = isSilence(line);
    print(silence ? `  ● Recording ${SILENCE_SECONDS} s of the room… stay quiet.` : '  ● Recording… press any key to stop.');
    const h = record(part, silence ? SILENCE_SECONDS : null);
    let interrupted = false;
    keys.interrupt = () => { interrupted = true; h.cancel(); };
    if (!silence) {
      const r = await Promise.race([keys.next().then((k) => ({ k })), h.done.then(() => ({}))]);
      if (r.k === undefined) keys.drop(); else if (r.k === 'ctrl-c') { interrupted = true; h.cancel(); } else h.stop();
    }
    const res = await h.done;
    keys.interrupt = null;
    if (silence) keys.flush();
    if (interrupted || res.cancelled) { fs.rmSync(part, { force: true }); return { interrupted: true }; }
    if (!res.ok || !fs.existsSync(part)) {
      fs.rmSync(part, { force: true });
      if (res.error === 'microphone') { for (const l of MIC_HELP) print(l); return { fatal: true }; }
      print(`  Not saved: ${res.error ?? 'the recorder gave nothing'}. Press Enter to try again.`);
      return { failed: true };
    }
    fs.renameSync(part, path.join(out, line.name));
    print(`  Saved ${line.name} (${res.seconds} s).`);
    return { saved: true };
  };

  for (;;) {
    if (redo === null && i < 0) {
      const left = lines.filter((l) => skipped.has(l.name) && !has(l.name)).map((l) => l.name);
      if (!left.length) { print(`All ${total} lines are recorded in ${out}.`); return { done: true, recorded: count() }; }
      if (offered || mode === 'skipped') {
        print(`${count()} of ${total} recorded. Still skipped: ${left.join(', ')}. Run the same command to record them.`);
        return { done: false, recorded: count() };
      }
      offered = true;
      print(`${left.length} skipped: ${left.join(', ')}.`);
      print('  Enter record them now · q stop');
      const k = await keys.next();
      if (k !== 'enter') return stopped();
      mode = 'skipped'; i = nextIndex(lines, out, skipped, 0, mode);
      continue;
    }
    const at = redo ?? i, line = lines[at];
    print('');
    print(`[${at + 1}/${total}] ${line.name}${redo !== null ? ' (again)' : ''}`);
    if (isSilence(line)) print(`  Say nothing: ${SILENCE_SECONDS} seconds of the room, recorded by itself after Enter.`);
    else {
      print(`  Say:  ${line.words}`);
      const mine = wordsIn(out, line.name);
      if (mine !== null && mine !== line.words) print(`  (You wrote that you said: ${mine})`);
    }
    const lastName = last !== null && redo === null ? lines[last].name : null;
    print(`  Enter record · s skip${lastName ? ` · r redo ${lastName} · t type what you said in ${lastName}` : ''} · q stop`);
    const k = await keys.next();
    if (k === 'q' || k === 'ctrl-c') return stopped();
    if (k === 'enter') {
      const r = await take(at);
      if (r.fatal) return { stopped: true, recorded: count(), microphone: 'refused' };
      if (r.interrupted) { print('  Not saved.'); return stopped(); }
      if (r.saved) {
        last = at;
        if (skipped.delete(line.name)) writeSkipped(out, skipped);
        if (redo !== null) redo = null; else i = nextIndex(lines, out, skipped, i + 1, mode);
      }
    } else if (k === 's') {
      if (redo !== null) redo = null;
      else {
        if (mode === 'new') { skipped.add(line.name); writeSkipped(out, skipped); }
        print(`  Skipped ${line.name}.`);
        i = nextIndex(lines, out, skipped, i + 1, mode);
      }
    } else if (k === 'r' && lastName) redo = last;
    else if (k === 't' && lastName) {
      const said = String(await ask(`  What did you say in ${lastName}? (Enter alone leaves it as it is) `) ?? '').replace(/[\t\r\n]+/g, ' ').trim();
      if (said) { setWords(out, lastName, said); print(`  Written into ${path.join(out, 'sentences.tsv')}: ${lastName}  ${said}`); }
    }
  }
}

/** The recorder as started for real: record(file, seconds|null) → { done, stop, cancel }. */
export function realRecorder(bin) {
  return (file, seconds) => {
    const child = spawn(bin, seconds ? [file, '--seconds', String(seconds)] : [file], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '', cancelled = false;
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.stdin.on('error', () => {});
    const done = new Promise((resolve) => child.on('close', () => {
      if (cancelled) return resolve({ ok: false, cancelled: true });
      const lastLine = out.trim().split('\n').filter((l) => l.startsWith('{')).pop();
      try { resolve(JSON.parse(lastLine)); } catch { resolve({ ok: false, error: (err.trim().split('\n').pop() || 'the recorder ended without an answer') }); }
    }));
    return { done, stop: () => child.stdin.end('\n'), cancel: () => { cancelled = true; child.kill('SIGKILL'); } };
  };
}

async function main() {
  if (process.platform !== 'darwin') { console.log('The recordings helper runs on macOS only.'); process.exit(1); }
  if (!process.stdin.isTTY) { console.log('Run it in Terminal: it reads single key presses.'); process.exit(1); }
  if (!fs.existsSync(PLAN_TSV)) { console.log(`Not found: ${PLAN_TSV}`); process.exit(1); }
  const here = path.dirname(fileURLToPath(import.meta.url));
  const src = path.join(here, 'record.swift'), bin = path.join(here, 'record');
  if (!fs.existsSync(bin) || fs.statSync(bin).mtimeMs < fs.statSync(src).mtimeMs) {
    console.log('Building the recorder (once, a few seconds)…');
    try { execFileSync('/usr/bin/swiftc', ['-O', '-o', bin, src], { stdio: 'inherit' }); } catch { console.log('The recorder could not be built (/usr/bin/swiftc).'); process.exit(1); }
  }
  let check;
  try { check = JSON.parse(execFileSync(bin, ['--check'], { encoding: 'utf8' }).trim().split('\n').pop()); } catch { check = { access: 'unknown' }; }
  if (check.access !== 'granted') { for (const l of MIC_HELP) console.log(l); process.exit(1); }
  const lines = parseTsv(fs.readFileSync(PLAN_TSV, 'utf8'));
  ensureCopy(PLAN_TSV, OUT_DIR);
  console.log(`Lines from ${PLAN_TSV}`);
  console.log(`Saved into ${OUT_DIR}`);
  console.log(`Microphone: ${check.device || 'the default input'} (change it in System Settings > Sound > Input)`);

  const keys = createKeys();
  const onData = (d) => keys.push(keyName(d));
  process.stdin.setRawMode(true);
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', onData);
  process.stdin.resume();
  const ask = (prompt) => new Promise((resolve) => {
    process.stdin.off('data', onData);
    process.stdin.setRawMode(false);
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(prompt, (a) => {
      rl.close();
      process.stdin.setRawMode(true);
      process.stdin.on('data', onData);
      process.stdin.resume();
      keys.flush();
      resolve(a);
    });
  });
  try { await session({ lines, out: OUT_DIR, keys, ask, record: realRecorder(bin), print: (t) => console.log(t) }); }
  finally { process.stdin.setRawMode(false); process.stdin.pause(); }
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) main();
