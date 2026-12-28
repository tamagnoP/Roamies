// The owner, 2026-12-20: bench/venice-all.sh runs the before commit's app with the after commit's bench. When the
// before commit lacks a file that bench imports, every run on that side fails (ERR_MODULE_NOT_FOUND), so the script
// says which files and stops before anything is run (bench/needs.mjs). Nothing leaves the Mac.
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { lacking, missing } from '../bench/needs.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'benchneeds-')));
const put = (root, rel, text) => { const p = path.join(root, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };

try {
  // ---- the sidecar as it is: everything the bench's run imports is there
  assert.deepEqual(missing(SIDECAR), [], 'this commit has every file its own bench imports');

  // ---- a before commit older than round 4's B1 has no kinds.mjs: only the local route uses it, so his Venice runs can still start
  // from the commit of his last one (2026-12-28: they couldn't)
  { const only = path.join(dir, 'only'); fs.cpSync(path.join(SIDECAR, 'bench'), path.join(only, 'bench'), { recursive: true }); const all = missing(only); assert.ok(all.includes('lite.mjs')); assert.ok(!all.includes('kinds.mjs'), 'optional'); }

  // ---- a made-up sidecar: what counts as an import, and what doesn't
  const s = path.join(dir, 'side');
  put(s, 'bench/both.mjs', [
    "import fs from 'node:fs';",
    "import { a } from '../a.mjs';",
    "import {",
    "  b,",
    "  c,",
    "} from '../b.mjs';",
    "import { SETS } from './local/sets.mjs';",
    "export { d } from '../d.mjs';",
    "const { e } = await import('../e.mjs');",
    "const OPTIONAL = await import('../optional.mjs').catch(() => null);",
    "const script = `",
    "  import { x } from './test/inside-a-string.mjs';",
    "`;",
    "// import { y } from '../in-a-comment.mjs';",
  ].join('\n'));
  put(s, 'bench/local/sets.mjs', "import { f } from '../../f.mjs';\nimport { g } from '../helper.mjs';\n");
  put(s, 'bench/helper.mjs', "import { h } from '../h.mjs';\n");
  put(s, 'a.mjs', 'export const a = 1;\n');
  put(s, 'f.mjs', 'export const f = 1;\n');
  assert.deepEqual(missing(s), ['b.mjs', 'd.mjs', 'e.mjs', 'h.mjs'], 'followed through bench/, checked outside it');
  put(s, 'b.mjs', ''); put(s, 'd.mjs', ''); put(s, 'e.mjs', ''); put(s, 'h.mjs', '');
  assert.deepEqual(missing(s), [], 'all there');
  fs.rmSync(path.join(s, 'bench/helper.mjs'));
  assert.deepEqual(missing(s), [], 'a file inside bench/ is the bench\'s own, copied with it, so it is not asked of the app');

  // ---- the owner, 2026-12-25 (his run of 9b033d3 against f29d9a5): a file that is there and lacks a name the bench imports
  // fails every run too ("does not provide an export named 'nameHas'"); each name is said, with its file
  assert.deepEqual(lacking(SIDECAR), [], 'this commit has every name its own bench imports');
  const n = path.join(dir, 'names');
  put(n, 'bench/both.mjs', [
    "import def, { a, b as c } from '../files.mjs';",
    "import * as ALL from '../files.mjs';",
    "import {",
    "  gone, // a comment, with a comma",
    "  a as again,",
    "} from '../files.mjs';",
    "export { moved as here } from '../files.mjs';",
    "const { late, a: other } = await import('../files.mjs');",
    "const MAYBE = await import('../files.mjs').catch(() => null);",
    "import { inside } from './own.mjs';",
    "import { x } from '../nofile.mjs';",
  ].join('\n'));
  put(n, 'bench/own.mjs', "import { through } from '../again.mjs';\nexport const inside = 1;\n");
  put(n, 'files.mjs', 'export const a = 1;\n'); put(n, 'again.mjs', "export * from './deep.mjs';\n"); put(n, 'deep.mjs', 'export const through = 1;\n');
  assert.deepEqual(missing(n), ['nofile.mjs']);
  assert.deepEqual(lacking(n), ['b in files.mjs', 'default in files.mjs', 'gone in files.mjs', 'late in files.mjs', 'moved in files.mjs']);

  // ---- the script: a before commit without a file the bench imports is said and nothing is run
  const repo = path.join(dir, 'repo'), side = path.join(repo, 'showcase/tauri/sidecar');
  const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' }).trim();
  fs.mkdirSync(side, { recursive: true });
  git('init', '-q'); git('config', 'user.email', 'bench@example.invalid'); git('config', 'user.name', 'bench');
  put(side, 'old.mjs', 'export const old = 1;\n');
  git('add', '-A'); git('commit', '-q', '-m', 'before');
  const before = git('rev-parse', '--short', 'HEAD');
  put(side, 'appread.mjs', 'export const read = 1;\n');
  put(side, 'bench/both.mjs', "import { onlyTheOwner } from './owneronly.mjs';\nimport { read } from '../appread.mjs';\nconsole.log('TOTAL venice: {} of 0; model qwen-4-35b-a3b, named by MODEL  → none');\n");
  put(side, 'bench/compare.mjs', "console.log('Tasks that changed: none');\n");
  for (const f of ['venice-all.sh', 'needs.mjs', 'owneronly.mjs', 'log-errors.sh']) fs.copyFileSync(path.join(SIDECAR, 'bench', f), path.join(side, 'bench', f));
  git('add', '-A'); git('commit', '-q', '-m', 'after');
  const after = git('rev-parse', '--short', 'HEAD');

  let requests = 0;
  const server = http.createServer((req, res) => { requests++; req.resume(); res.writeHead(404); res.end(); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const run = (b, a, out) => new Promise((ok) => execFile('bash', [path.join(side, 'bench/venice-all.sh'), b, a], {
    cwd: side, timeout: 120_000,
    env: { ...process.env, OUT: out, HANDS: '/nonexistent', VENICE_BASE: `http://127.0.0.1:${server.address().port}` },
  }, (e, so, se) => ok({ code: e ? e.code : 0, out: String(so) + String(se) })));
  try {
    const out1 = path.join(dir, 'out1');
    const r1 = await run(before, after, out1);
    assert.equal(r1.code, 2, r1.out);
    assert.ok(r1.out.includes(`before: ${before} has no appread.mjs, which ${after}'s bench imports, so every run on that side would fail.`), r1.out);
    assert.match(r1.out, /Nothing was run\./);
    assert.doesNotMatch(r1.out, /^(before|after) [A-Z,]+: exit/m, 'no set is run');
    assert.equal(requests, 0, 'nothing is asked of Venice');
    assert.ok(!fs.existsSync(path.join(out1, 'before')) && !fs.existsSync(path.join(out1, 'after')), 'no run folders');

    // the file is there, a name it should export is not: said, with the oldest commit that can be the before, and nothing is run
    put(side, 'files.mjs', 'export const nameOf = 1;\n'); git('add', '-A'); git('commit', '-q', '-m', 'files, no nameHas');
    const noName = git('rev-parse', '--short', 'HEAD');
    put(side, 'files.mjs', 'export const nameOf = 1;\nexport const nameHas = 1;\n'); git('add', '-A'); git('commit', '-q', '-m', 'files, nameHas');
    const first = git('rev-parse', '--short', 'HEAD');
    put(side, 'other.mjs', 'export const other = 1;\n'); git('add', '-A'); git('commit', '-q', '-m', 'something else');
    put(side, 'bench/both.mjs', "import { onlyTheOwner } from './owneronly.mjs';\nimport { nameHas, nameOf } from '../files.mjs';\nconsole.log('TOTAL venice: {} of 0');\n"); git('add', '-A'); git('commit', '-q', '-m', 'the bench uses nameHas');
    const uses = git('rev-parse', '--short', 'HEAD'), out6 = path.join(dir, 'out6');
    const r6 = await run(noName, uses, out6);
    assert.equal(r6.code, 2, r6.out);
    assert.ok(r6.out.includes(`before: ${noName} has no nameHas in files.mjs, which ${uses}'s bench imports, so every run on that side would fail.`), r6.out);
    assert.ok(r6.out.includes(`The oldest commit that can be the before: ${first} (`), r6.out);
    assert.match(r6.out, /Nothing was run\./);
    assert.doesNotMatch(r6.out, /^(before|after) [A-Z,]+: exit/m, 'no set is run');
    assert.equal(requests, 0, 'nothing is asked of Venice');
    assert.ok(!fs.existsSync(path.join(out6, 'before')), 'no run folders');
    const r7 = await run(first, uses, path.join(dir, 'out7'));
    assert.match(r7.out, /^before U: exit 0$/m, 'the commit named runs');
    git('reset', '-q', '--hard', after);

    // the check itself can't run (here: no needs.mjs beside the script): said, and nothing is run — never taken as "none missing"
    const keep = fs.readFileSync(path.join(side, 'bench/needs.mjs'));
    fs.rmSync(path.join(side, 'bench/needs.mjs'));
    const out3 = path.join(dir, 'out3');
    const r3 = await run(after, after, out3);
    fs.writeFileSync(path.join(side, 'bench/needs.mjs'), keep);
    assert.equal(r3.code, 2, r3.out);
    assert.match(r3.out, /The check of the before commit's files could not run.*Nothing was run/s);
    assert.doesNotMatch(r3.out, /^(before|after) [A-Z,]+: exit/m, 'no set is run');
    assert.equal(requests, 0, 'nothing is asked of Venice');
    assert.ok(!fs.existsSync(path.join(out3, 'before')), 'no run folders');

    // the check is the script's own (beside it), not the after commit's: an after commit with no needs.mjs is checked too
    put(side, 'bench/both.mjs', "import { onlyTheOwner } from './owneronly.mjs';\nimport { read } from '../appread.mjs';\nimport { more } from '../newer.mjs';\n");
    put(side, 'newer.mjs', 'export const more = 1;\n');
    git('rm', '-q', '--cached', 'showcase/tauri/sidecar/bench/needs.mjs'); git('add', '-A'); git('commit', '-q', '-m', 'after, no needs.mjs');
    const later = git('rev-parse', '--short', 'HEAD');
    const r4 = await run(after, later, path.join(dir, 'out4'));
    assert.equal(r4.code, 2, r4.out);
    assert.ok(r4.out.includes(`before: ${after} has no newer.mjs, which ${later}'s bench imports`), r4.out);
    assert.equal(requests, 0, 'nothing is asked of Venice');
    git('reset', '-q', '--hard', after); put(side, 'bench/needs.mjs', keep);

    // an after commit whose bench is older than the owner's guard (bench/owneronly.mjs): said, and nothing is run
    put(side, 'bench/both.mjs', "import { read } from '../appread.mjs';\n");
    git('add', '-A'); git('commit', '-q', '-m', 'after, no guard');
    const old = git('rev-parse', '--short', 'HEAD');
    const out5 = path.join(dir, 'out5');
    const r5 = await run(after, old, out5);
    assert.equal(r5.code, 2, r5.out);
    assert.ok(r5.out.includes(`after: ${old}'s bench is older than the owner's guard (bench/owneronly.mjs)`) && /Nothing was run\./.test(r5.out), r5.out);
    assert.equal(requests, 0, 'nothing is asked of Venice');
    assert.ok(!fs.existsSync(path.join(out5, 'before')), 'no run folders');
    git('reset', '-q', '--hard', after); put(side, 'bench/needs.mjs', keep);

    // the same commit on both sides has every file: the runs go ahead
    const r2 = await run(after, after, path.join(dir, 'out2'));
    assert.equal(r2.code, 0, r2.out);
    assert.match(r2.out, /^before U: exit 0$/m);
    assert.match(r2.out, /^after L: exit 0$/m);
  } finally { server.close(); }
  console.log('bench/needs.mjs and venice-all.sh\'s check of the before commit: passed');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
