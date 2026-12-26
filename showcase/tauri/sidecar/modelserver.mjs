// Local-only build, feature 23 (stage 6): Ladoa starts the local model server itself, like the natural voice.
//
//   - Only when local.start.python is a full path and local.address is http://127.0.0.1:<local.start.port>/v1. Any
//     other address is the owner's own server or tunnel, and is never started or stopped here.
//   - Before it starts: the checks of localserver.mjs (the tested version, the pinned model files, the drafter's).
//     A problem is said once in a notice, and the local model is not used.
//   - The Python by its full path, started directly (no shell) under sandbox-exec, with the fixed arguments of
//     serverCommand and the offline variables. The sandbox denies every kind of network except listening on
//     127.0.0.1 at its port; it may write only in its own temporary folder; in the home folder it may read only the
//     pinned models' files (and its Python, if that lives there); it starts no other program.
//   - Only its own child is used (the owner, 2026-11-26): if anything else answers or listens at local.start.port
//     before it starts, a notice says so, the request gets NO_START, and nothing is sent. Whatever answers at an
//     address Ladoa doesn't start (the owner's own server or tunnel) is used as it is.
//   - Started on first need (a request to the local model), stopped after local.start.sleepAfterMinutes without one
//     (0: never), and at quit. Its output is thrown away.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { OFFLINE, SANDBOX_EXEC } from './kokorovoice.mjs';
import { localAddress, probe } from './local.mjs';
import { modelLabel, modelOf, serverCommand, snapshotDir, startProblems } from './localserver.mjs';

// What a request is told when the server Ladoa starts could not start, for whatever reason (the reason is logged,
// and a problem found before starting is a notice of its own, said once): only what is true.
export const NO_START = 'The local model could not start, so nothing was sent.';
/** The notice when something else is at the port Ladoa starts its own server on. */
export const otherAtPort = (port) => `Something else is answering at 127.0.0.1:${port}, where Ladoa starts its own local model (local.start.port), so the local model was not used and nothing was sent to it. Stop that program, or set local.start.port to a free port.`;
/** Whether anything accepts a connection at 127.0.0.1:port. */
export function portBusy(port, ms = 800) {
  return new Promise((resolve) => {
    const c = net.createConnection({ host: '127.0.0.1', port });
    const done = (v) => { c.destroy(); resolve(v); };
    c.setTimeout(ms, () => done(false)); c.once('connect', () => done(true)); c.once('error', () => done(false));
  });
}
const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
const inside = (p, dir) => p === dir || p.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep);
/** Every file a pinned repository's snapshot holds: each link on the way (the cache links a snapshot's file to a
 *  blob, which may link again to a shared store) and the file it ends at, by real paths. */
function snapshotFiles(dir) {
  const out = new Set();
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return []; }
  for (const f of names) {
    let p = path.join(dir, f);
    try {
      for (let k = 0; k < 8 && fs.lstatSync(p).isSymbolicLink(); k++) { out.add(path.join(real(path.dirname(p)), path.basename(p))); p = path.resolve(path.dirname(p), fs.readlinkSync(p)); }
      const r = fs.realpathSync(p);
      if (fs.statSync(r).isFile()) out.add(r);
    } catch { /* a link to nothing */ }
  }
  return [...out];
}

/** The sandbox profile the server runs under. A later rule wins over an earlier one. */
export function serverProfile({ home, tmp, python, port, models }) {
  const q = (p) => { if (/[\0\n\r"\\]/.test(p)) throw new Error('a path with a quote or line break in it'); return `"${p}"`; };
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('no port');
  const h = real(home), t = real(tmp), py = real(python);
  const dirs = models.map(real), files = models.flatMap(snapshotFiles).filter((f) => !dirs.some((d) => inside(f, d)));
  const envs = [...new Set([path.dirname(path.dirname(path.resolve(python))), path.dirname(path.dirname(py))])].filter((p) => inside(p, h) && p !== h);
  const above = new Set();
  for (const p of [...dirs, ...files, ...envs]) for (let up = path.dirname(p); inside(up, h); up = path.dirname(up)) { above.add(up); if (up === h) break; }
  const lit = (list) => list.map((p) => `(literal ${q(p)})`).join(' ');
  const sub = (list) => list.map((p) => `(subpath ${q(p)})`).join(' ');
  return `${[
    '(version 1)',
    '(allow default)',
    ';; no network, except listening on 127.0.0.1 at its port',
    '(deny network*)',
    `(allow network-bind network-inbound (local ip "localhost:${port}"))`,
    ';; writing: only its own temporary folder',
    '(deny file-write* (subpath "/"))',
    `(allow file-write* (subpath ${q(t)}) (literal "/dev/null"))`,
    ';; reading in the home folder: only the pinned models\' files' + (envs.length ? ' and its Python' : ''),
    `(deny file-read* (subpath ${q(h)}))`,
    ...(above.size ? [`(allow file-read-metadata ${lit([...above])})`] : []),
    `(allow file-read* ${sub([...dirs, ...envs])})`,
    ...(files.length ? [`(allow file-read* ${lit(files)})`] : []),
    ';; it starts no other program',
    '(deny process-exec*)',
    `(allow process-exec* ${lit([...new Set([path.resolve(python), py])])})`,
  ].join('\n')}\n`;
}

/** settings() → loadSettings's; onNotice(line): a start-up problem, said once; log(kind, data). */
export function createModelServer({ settings, home = os.homedir(), spawnImpl = spawn, sandboxExec = SANDBOX_EXEC, onNotice = () => {}, log = () => {}, now = () => Date.now(), tmpRoot = os.tmpdir(), probeImpl = probe, busyImpl = portBusy, startSeconds = null, every = (fn, ms) => { const t = setInterval(fn, ms); t.unref?.(); return t; } } = {}) {
  let child = null, tmp = null, starting = null, lastUse = 0, told = '', starts = 0, wakeMs = 0; // wakeMs: how long the last start took (round 4, E6c: what private mode costs when it is asleep)
  const mine = () => { const s = settings().local; const a = localAddress(s.address); return s.start.python && a === `http://127.0.0.1:${s.start.port}/v1` ? s : null; };
  function stop(why = 'stopped') {
    const c = child; child = null; starting = null;
    if (c) { try { c.kill('SIGINT'); } catch { /* gone */ } setTimeout(() => { try { c.kill('SIGKILL'); } catch { /* gone */ } }, 3000).unref?.(); log('model_server_stop', { why }); }
    if (tmp) { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* left */ } tmp = null; }
  }
  /** Started if it is Ladoa's to start and isn't running. → '' (ready, or not Ladoa's to start) or a problem line. */
  async function ensure() {
    lastUse = now();
    const s = mine();
    if (!s) return '';
    if (child && !starting) return '';
    if (starting) return starting;
    starting = (async () => {
      const { problems, notes, draft } = startProblems({ python: s.start.python, home, model: s.start.model, draft: s.start.draft });
      for (const n of notes) log('model_server_note', { note: n.slice(0, 160) });
      if (problems.length) { const line = `The local model can't be started: ${problems.join(' ')}`; if (told !== line) { told = line; onNotice(line); } log('model_server_problem', { problems: problems.length }); return NO_START; }
      // Something else at the port (not Ladoa's child): never used.
      if ((await probeImpl(localAddress(s.address), { ms: 800 })) !== null || (await busyImpl(s.start.port))) {
        const line = otherAtPort(s.start.port);
        if (told !== line) { told = line; onNotice(line); }
        log('model_server_other', { port: s.start.port });
        return NO_START;
      }
      try {
        tmp = fs.realpathSync(fs.mkdtempSync(path.join(tmpRoot, 'ladoa-model-')));
        const cmd = serverCommand({ python: s.start.python, home, model: s.start.model, draft, port: s.start.port });
        const o = modelOf(s.start.model), models = [snapshotDir(home, o.pin), ...(draft ? [snapshotDir(home, o.draft)] : [])];
        const profile = serverProfile({ home, tmp, python: s.start.python, port: s.start.port, models });
        child = spawnImpl(sandboxExec, ['-p', profile, cmd.cmd, ...cmd.args], { cwd: tmp, env: { ...cmd.env, ...OFFLINE, TMPDIR: tmp, HF_HOME: path.join(tmp, 'hf'), XDG_CACHE_HOME: tmp }, stdio: ['ignore', 'ignore', 'ignore'], shell: false, detached: false });
      } catch (e) { stop('failed'); log('model_server_failed', { why: String(e.code ?? e.message).slice(0, 80) }); return NO_START; }
      const c = child;
      c.on('error', () => { if (child === c) stop('error'); });
      c.on('exit', (code, signal) => { if (child === c) { child = null; log('model_server_exit', { code, signal }); } });
      starts++;
      log('model_server_start', { model: modelLabel(s.start.model), draft, port: s.start.port });
      const t0 = now(), limit = startSeconds ?? s.start.waitSeconds;
      // (The server lists no model until it has loaded one: an empty list is not ready.)
      while (now() - t0 < limit * 1000) {
        if (child !== c) { log('model_server_failed', { why: 'stopped while starting' }); return NO_START; }
        if ((await probeImpl(localAddress(s.address), { ms: 1000 }))?.length) { wakeMs = now() - t0; log('model_server_ready', { ms: wakeMs }); return ''; }
        await new Promise((r) => setTimeout(r, 1000));
      }
      stop('slow');
      return NO_START;
    })();
    const out = await starting;
    starting = null;
    return out;
  }
  every(() => {
    let s = null;
    try { s = mine(); } catch { return; } // BROKEN M58: the settings can't be used just now: it is left as it is, and looked at again in a minute
    if (!child || starting || !s) return;
    if (s.start.sleepAfterMinutes > 0 && now() - lastUse > s.start.sleepAfterMinutes * 60_000) stop('idle');
  }, 60_000);
  return { ensure, stop, touch: () => { lastUse = now(); }, get pid() { return child?.pid ?? null; }, get running() { return !!child; }, get starts() { return starts; }, get mine() { return !!mine(); }, get wakeSeconds() { const s = mine(); return wakeMs ? wakeMs / 1000 : s ? s.start.waitSeconds : 0; }, get state() { return starting ? 'starting' : child ? 'ready' : 'asleep'; } }; // state: for the watchdog's heartbeat (the owner, 2026-12-03)
}
