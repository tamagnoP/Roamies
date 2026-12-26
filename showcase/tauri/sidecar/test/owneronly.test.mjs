// The owner, 2026-12-20: Venice runs are his, and his key is used only when he starts a run. Every entry point that can
// reach Venice with the real key (bench/venice-daily.sh, bench/venice-all.sh, bench/both.mjs and bench/wordings.mjs on
// ROUTE=venice) refuses to start unless its standard input and output are both a terminal, says so in one line and
// exits before the key is read (bench/owneronly.mjs). A stand-in address (VENICE_BASE on loopback) is the only way
// around it, for tests. Nothing here can reach Venice: the key helper is a stand-in that records each call and has no
// key, so even a broken guard sends nothing.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { OWNERS_LINE, ownersTerminal, standIn } from '../bench/owneronly.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'owneronly-')));
const record = path.join(dir, 'hands-calls');
const hands = path.join(dir, 'hands');
fs.writeFileSync(hands, `#!/bin/sh\necho "$@" >> '${record}'\nprintf '%s\\n' '{"ok":true,"found":false}'\n`, { mode: 0o755 });
const env = (more = {}) => { const e = { ...process.env, HANDS: hands, MAX: '3', ...more }; for (const k of ['VENICE_BASE', 'LOG', 'TASKS']) if (!(k in more)) delete e[k]; return e; };
const run = (cmd, args, more, stdin = 'pipe') => new Promise((ok) => {
  const c = spawn(cmd, args, { cwd: SIDECAR, env: env(more), timeout: 180_000, stdio: [stdin, 'pipe', 'pipe'] });
  let out = '';
  c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
  c.on('close', (code) => ok({ code, out: out.trim() }));
  c.stdin?.end();
});
const reads = () => (fs.existsSync(record) ? fs.readFileSync(record, 'utf8').trim().split('\n') : []);

try {
  // ---- the rule
  const t = (a, b) => (fd) => (fd === 0 ? a : fd === 1 ? b : false);
  assert.equal(ownersTerminal({ env: {}, isatty: t(true, true) }), true, 'both a terminal');
  assert.equal(ownersTerminal({ env: {}, isatty: t(true, false) }), false, 'output not a terminal');
  assert.equal(ownersTerminal({ env: {}, isatty: t(false, true) }), false, 'input not a terminal');
  assert.equal(ownersTerminal({ env: {}, isatty: t(false, false) }), false, 'neither');
  assert.equal(ownersTerminal({ env: { VENICE_BASE: 'http://127.0.0.1:8771' }, isatty: t(false, false) }), true, 'a stand-in on loopback');
  for (const base of ['https://api.venice.ai', 'http://localhost:8771', 'http://127.0.0.1', 'http://127.0.0.1:8771/', 'http://10.0.0.1:8771', 'http://127.0.0.1:8771@api.venice.ai', ' http://127.0.0.1:8771', ''])
    assert.equal(standIn({ VENICE_BASE: base }), false, `not a stand-in: ${JSON.stringify(base)}`);
  assert.ok(!OWNERS_LINE.includes('\n') && /^Venice runs are the owner's/.test(OWNERS_LINE), 'one line');

  // ---- without a terminal (here: pipes), on the real address: the line, exit 2, no key read, nothing written
  const ENTRIES = [
    ['bash', ['bench/venice-daily.sh', 'J'], 'venice-daily.sh'],
    ['bash', ['bench/venice-all.sh', 'HEAD', 'HEAD'], 'venice-all.sh'],
    [process.execPath, ['bench/both.mjs'], 'both.mjs', { ROUTE: 'venice', SETS: 'J' }],
    [process.execPath, ['bench/wordings.mjs'], 'wordings.mjs', { ROUTE: 'venice' }],
  ].filter(([cmd]) => cmd !== 'bash' || process.platform !== 'win32');
  for (const base of [undefined, 'https://api.venice.ai', 'http://localhost:8771']) {
    for (const [cmd, args, name, more = {}] of ENTRIES) {
      const out = path.join(dir, `out-${name}`);
      const r = await run(cmd, args, { ...more, OUT: out, ...(base ? { VENICE_BASE: base } : {}) });
      assert.equal(r.code, 2, `${name}, ${base ?? 'no VENICE_BASE'}: ${r.out}`);
      assert.equal(r.out, OWNERS_LINE, `${name}: the one line`);
      assert.deepEqual(reads(), [], `${name}: nothing read from the Keychain`);
      assert.ok(!fs.existsSync(out), `${name}: nothing written`);
    }
  }

  // ---- with a terminal (a pseudo-terminal from script(1)), on macOS: the Keychain is read there only
  const hasScript = process.platform === 'darwin' && (() => { try { execFileSync('sh', ['-c', 'command -v script'], { stdio: 'ignore' }); return true; } catch { return false; } })();
  if (hasScript) {
    const q = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
    const pty = (line, more) => run('script', ['-q', '/dev/null', 'sh', '-c', line], more, 'ignore');
    // stdin 'ignore': macOS's script(1) can't set up its terminal on the socket node gives a child by default
    const node = q(process.execPath);

    // only one of the two a terminal: refused, no key read
    for (const [line, what] of [[`${node} bench/both.mjs > ${q(path.join(dir, 'o.txt'))} 2>&1; echo "exit $?"`, 'output to a file'], [`${node} bench/both.mjs < /dev/null; echo "exit $?"`, 'input from /dev/null']]) {
      const r = await pty(line, { ROUTE: 'venice', SETS: 'J', OUT: path.join(dir, 'out-half') });
      const said = fs.existsSync(path.join(dir, 'o.txt')) ? fs.readFileSync(path.join(dir, 'o.txt'), 'utf8') + r.out : r.out;
      assert.ok(said.includes(OWNERS_LINE) && /exit 2/.test(said), `${what}: ${said}`);
      assert.deepEqual(reads(), [], `${what}: nothing read from the Keychain`);
      fs.rmSync(path.join(dir, 'o.txt'), { force: true });
    }

    // both a terminal: the guard lets it through to the key read (the stand-in helper has no key, so nothing is sent)
    let r = await pty(`${node} bench/both.mjs`, { ROUTE: 'venice', SETS: 'J', OUT: path.join(dir, 'out-pty') });
    assert.ok(!r.out.includes(OWNERS_LINE), r.out);
    assert.deepEqual(reads(), ['secret-get venice'], `both.mjs in a terminal reads the key: ${r.out}`);
    fs.rmSync(record);
    // the owner, 2026-12-25: it runs a commit he names, so here a made-up repository holds this sidecar as one commit
    const repo = path.join(dir, 'repo'), side = path.join(repo, 'showcase/tauri/sidecar'), git = (...a) => execFileSync('git', ['-C', repo, ...a], { stdio: 'ignore' });
    fs.cpSync(SIDECAR, side, { recursive: true, filter: (f) => !/\/(?:node_modules|dist)$/.test(f) });
    git('init', '-q'); git('config', 'user.email', 'bench@example.invalid'); git('config', 'user.name', 'bench'); git('add', '-A'); git('commit', '-q', '-m', 'the sidecar');
    fs.symlinkSync(fs.realpathSync(path.join(SIDECAR, 'node_modules')), path.join(side, 'node_modules'));
    r = await pty(`bash ${q(path.join(side, 'bench/venice-daily.sh'))} HEAD J`, { OUT: path.join(dir, 'out-daily') });
    assert.ok(!r.out.includes(OWNERS_LINE), r.out);
    assert.deepEqual(reads(), ['secret-get venice', 'secret-get venice', 'secret-get venice'], `venice-daily.sh in a terminal: ${r.out}`);
    assert.ok(fs.readFileSync(path.join(dir, 'out-daily', 'run1-J.log'), 'utf8').length > 0, 'the run\'s output goes to its log');
    fs.rmSync(record);
    r = await pty('bash bench/venice-all.sh no-such-commit HEAD', { OUT: path.join(dir, 'out-all') });
    assert.ok(!r.out.includes(OWNERS_LINE) && r.out.length > 0, `venice-all.sh in a terminal goes past the guard: ${r.out}`);
  } else console.log('not macOS: the terminal cases were not run');

  console.log('Venice runs only from the owner\'s terminal (bench/owneronly.mjs): passed');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
