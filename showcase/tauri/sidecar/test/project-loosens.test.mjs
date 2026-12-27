// The owner, 2026-12-27, safety check 2: nothing in a project folder can loosen pi. pi is told never to take the folder's
// own settings, extensions and packages; its session files stay in pi's own folder; and the git Ladoa runs by itself, outside
// the sandbox, runs no program the folder names (BROKEN M69 and M70). Real git, made-up folders. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as PI from '../pi.mjs'; const { compareSnapshot, projectArgs, snapshot } = PI;

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ladoa-loosens-')));
const sh = (file, m) => { fs.writeFileSync(file, `#!/bin/sh\ntouch "${m}"\ncat 2>/dev/null\n`, { mode: 0o755 }); return file; };
const G = (cwd) => (...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { cwd, encoding: 'utf8' });
const TRIES = {
  'core.fsmonitor': (p, m, g) => { g('config', 'core.fsmonitor', sh(`${p}/.git/run`, m)); },
  'a filter, clean': (p, m, g) => { g('config', 'filter.x.clean', sh(`${p}/.git/run`, m)); fs.writeFileSync(`${p}/.gitattributes`, '*.txt filter=x\n'); },
  'a filter that is required': (p, m, g) => { g('config', 'filter.x.clean', sh(`${p}/.git/run`, m)); g('config', 'filter.x.required', 'true'); fs.writeFileSync(`${p}/.gitattributes`, '*.txt filter=x\n'); },
  'a filter with a name of its own kind': (p, m, g) => { g('config', 'filter.a=b.C d.clean', sh(`${p}/.git/run`, m)); g('config', 'filter.x.clean', sh(`${p}/.git/run`, m)); fs.writeFileSync(`${p}/.git/info/attributes`, '*.txt filter=x\n'); },
  'a filter, process': (p, m, g) => { g('config', 'filter.y.process', sh(`${p}/.git/run`, m)); fs.writeFileSync(`${p}/.gitattributes`, '*.txt filter=y\n'); },
  'a filter from an included file': (p, m, g) => { fs.writeFileSync(`${p}/more`, `[filter "z"]\n\tclean = "${sh(`${p}/.git/run`, m)}"\n`); g('config', 'include.path', `${p}/more`); fs.writeFileSync(`${p}/.gitattributes`, '*.txt filter=z\n'); },
  'a filter in the worktree\'s own config': (p, m, g) => { g('config', 'extensions.worktreeConfig', 'true'); g('config', '--worktree', 'filter.w.clean', sh(`${p}/.git/run`, m)); fs.writeFileSync(`${p}/.gitattributes`, '*.txt filter=w\n'); },
  'a hook on the index': (p, m) => { fs.mkdirSync(`${p}/.git/hooks`, { recursive: true }); sh(`${p}/.git/hooks/post-index-change`, m); },
  'a hook on refs': (p, m) => { fs.mkdirSync(`${p}/.git/hooks`, { recursive: true }); sh(`${p}/.git/hooks/reference-transaction`, m); },
  'core.hooksPath': (p, m, g) => { fs.mkdirSync(`${p}/h`); sh(`${p}/h/reference-transaction`, m); g('config', 'core.hooksPath', `${p}/h`); },
  'a missing object fetched over ssh': (p, m, g) => {
    for (const [k, v] of [['core.repositoryformatversion', '1'], ['extensions.partialClone', 'origin'], ['remote.origin.promisor', 'true'], ['remote.origin.url', 'ssh://example.invalid/y'], ['core.sshCommand', sh(`${p}/.git/run`, m)]]) g('config', k, v);
    const t = g('rev-parse', 'HEAD^{tree}').stdout.trim(); fs.rmSync(`${p}/.git/objects/${t.slice(0, 2)}/${t.slice(2)}`, { force: true });
  },
  'a repository inside it': (p, m, g) => {
    const s = `${p}/sub`, h = G(s); fs.mkdirSync(s); h('init', '-q'); fs.writeFileSync(`${s}/b.txt`, 'b\n'); h('add', '.'); h('commit', '-qm', 'x'); g('add', 'sub'); g('commit', '-qm', 'sub');
    h('config', 'filter.q.clean', sh(`${s}/.git/run`, m)); h('config', 'core.fsmonitor', `${s}/.git/run`); fs.writeFileSync(`${s}/.gitattributes`, '*.txt filter=q\n'); fs.writeFileSync(`${s}/b.txt`, 'changed\n');
  },
};
const ran = [];
for (const [what, set] of Object.entries(TRIES)) {
  const p = fs.mkdtempSync(path.join(home, 'p-')), m = `${p}-ran`, g = G(p);
  g('init', '-q'); fs.writeFileSync(`${p}/a.txt`, 'a\n'); g('add', '.'); g('commit', '-qm', 'x');
  set(p, m, g); fs.rmSync(m, { force: true });
  fs.writeFileSync(`${p}/a.txt`, 'changed\n'); fs.writeFileSync(`${p}/n.txt`, 'new\n');
  const s = snapshot(p, 't1');
  if (fs.existsSync(m)) { ran.push(`${what}: at the snapshot`); fs.rmSync(m); }
  fs.writeFileSync(`${p}/a.txt`, 'again\n');
  const c = compareSnapshot(p, s.ref ?? 'refs/ladoa/none');
  if (fs.existsSync(m)) ran.push(`${what}: at the comparison`);
  if (what.startsWith('a missing')) assert.ok(s.why, 'what can\'t be read is said, not fetched');
  else {
    assert.equal(s.ref, 'refs/ladoa/t1', `${what}: the snapshot is still made (${s.why})`);
    assert.equal(g('-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', 'show', 'refs/ladoa/t1:a.txt').stdout, 'changed\n', `${what}: with the file as it was`);
    assert.deepEqual(c.changes?.filter((x) => x.path === 'a.txt'), [{ status: 'M', path: 'a.txt' }], `${what}: and what changed since is found`);
  }
}
assert.deepEqual(ran, [], 'programs the folder named, run outside the sandbox');

// ---- his own filters (in his own git settings, not the folder's) stay: git-lfs is one
{
  const p = fs.mkdtempSync(path.join(home, 'p-')), m = `${p}-ran`, g = G(p), was = process.env.GIT_CONFIG_GLOBAL;
  g('init', '-q'); fs.writeFileSync(`${p}/.gitattributes`, '*.txt filter=mine\n'); fs.writeFileSync(`${p}/a.txt`, 'a\n'); g('add', '.'); g('commit', '-qm', 'x');
  fs.writeFileSync(`${home}/gitconfig`, `[filter "mine"]\n\tclean = "${sh(`${home}/mine`, m)}"\n`); process.env.GIT_CONFIG_GLOBAL = `${home}/gitconfig`;
  try { assert.equal(snapshot(p, 't1').ref, 'refs/ladoa/t1'); assert.ok(fs.existsSync(m), 'his own filter ran'); } finally { if (was === undefined) delete process.env.GIT_CONFIG_GLOBAL; else process.env.GIT_CONFIG_GLOBAL = was; }
}

// ---- what pi is told about the folder
{
  const p = path.join(home, 'my proj'), agent = path.join(home, '.pi', 'agent'); fs.mkdirSync(path.join(p, '.pi'), { recursive: true });
  assert.deepEqual(projectArgs(p, agent), ['--no-approve'], 'never the folder\'s own settings, extensions, packages or programs, whatever was trusted before');
  const own = path.join(agent, 'sessions', `--${p.slice(1).replace(/\//g, '-')}--`);
  for (const text of ['{"sessionDir":"here"}', '{ // broken\n "session\\u0044ir": "here"', '{"sessionDir":"/tmp/x"}']) { fs.writeFileSync(path.join(p, '.pi', 'settings.json'), text); assert.deepEqual(projectArgs(p, agent), ['--no-approve', '--session-dir', own], text); }
  fs.writeFileSync(path.join(p, '.pi', 'settings.json'), '{"theme":"dark"}'); assert.deepEqual(projectArgs(p, agent), ['--no-approve']);
}
fs.rmSync(home, { recursive: true, force: true });
console.log('nothing in a project folder loosens pi: passed');
