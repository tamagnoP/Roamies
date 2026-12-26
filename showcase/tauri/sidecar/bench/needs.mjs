// The owner, 2026-12-20: bench/venice-all.sh runs the before commit's app with the after commit's bench, so a before
// commit older than a file that bench imports fails on every run (ERR_MODULE_NOT_FOUND). This lists those files first.
// The owner, 2026-12-25: and the names. His run of 9b033d3 against f29d9a5 had every file, but files.mjs had no nameHas yet,
// so every run on the before side failed as it loaded, with no request made. Each file the bench imports is loaded, as the
// run itself would load it, and asked for the names (in a process of its own; nothing is run and nothing is sent).
//   node bench/needs.mjs <sidecar folder>   prints each missing file (relative to the sidecar) and each missing name
//   ("nameHas in files.mjs"), one a line; exit 3 if any, 0 if none. Any other exit (node's own 1 for a file it can't
//   load, a crash) means the check did not run.
//   node bench/needs.mjs --oldest <repository> <before> <after>   prints the oldest commit between the two (first parents)
//   that has all the after commit's bench imports, found by halving; nothing when there is none.
// The run's own entry is bench/both.mjs. Imports are followed through bench/ (the after commit's, copied whole) and
// checked outside it. Counted: top-level `import … from`, `export … from` and `await import('…')`; not counted: one
// written inside a string or a comment, an import with `.catch(…)` (optional), names read off `import * as`, and node's own
// and installed packages.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const STATIC = /^(?:import|export)\b([^;'"`]*?)\bfrom\s*['"]([^'"]+)['"]|^import\s*['"]([^'"]+)['"]/gm;
const DYNAMIC = /^[^\S\n]*(?:const|let|var)\b([^=\n]*)=\s*await\s+import\(\s*['"]([^'"]+)['"]\s*\)(?!\s*\.catch)/gm;

/** The names an import takes ("def, { a, b as c }" → default, a, b). `* as X` and `export *` take none by name. */
function namesIn(clause) {
  const c = String(clause ?? '').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ''), braces = /\{([\s\S]*)\}/.exec(c)?.[1] ?? '';
  const out = braces.split(',').map((x) => x.trim().split(/\s+as\s+|\s*[:=]\s*/)[0].trim()).filter(Boolean);
  const def = /^\s*([A-Za-z_$][\w$]*)\s*(?:,|$)/.exec(c);
  return def ? ['default', ...out] : out;
}
function importsOf(file) {
  const text = fs.readFileSync(file, 'utf8'), found = [];
  for (const m of text.matchAll(STATIC)) found.push({ spec: m[2] ?? m[3], names: namesIn(m[1]) });
  for (const m of text.matchAll(DYNAMIC)) found.push({ spec: m[2], names: /\{/.test(m[1]) ? namesIn(m[1]) : [] });
  return found.filter((x) => x.spec.startsWith('.'));
}
/** What the bench's run takes from outside bench/: file (absolute) → the names. */
function wanted(sidecar, entry) {
  const root = path.resolve(sidecar), bench = path.join(root, 'bench') + path.sep;
  const seen = new Set(), want = new Map(), todo = [path.join(root, entry)];
  while (todo.length) {
    const file = todo.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    if (!fs.existsSync(file)) continue;
    for (const { spec, names } of importsOf(file)) {
      const target = path.resolve(path.dirname(file), spec);
      if (target.startsWith(bench)) { todo.push(target); continue; }
      const had = want.get(target) ?? new Set();
      for (const n of names) had.add(n);
      want.set(target, had);
    }
  }
  return want;
}

/** The files outside bench/ that the bench's run imports and the sidecar folder lacks, relative to it, sorted. */
export function missing(sidecar, entry = 'bench/both.mjs') {
  const root = path.resolve(sidecar);
  return [...wanted(sidecar, entry).keys()].filter((f) => !fs.existsSync(f)).map((f) => path.relative(root, f)).sort();
}
/** The names the bench's run imports that a file which is there doesn't export: "nameHas in files.mjs", sorted. A file that
 *  can't be loaded throws: the check did not run. */
export function lacking(sidecar, entry = 'bench/both.mjs') {
  const root = path.resolve(sidecar);
  const ask = [...wanted(sidecar, entry)].filter(([f, names]) => names.size && /\.m?js$/.test(f) && fs.existsSync(f)).map(([f, names]) => [pathToFileURL(f).href, path.relative(root, f), [...names]]);
  if (!ask.length) return [];
  const code = `const out = []; for (const [url, rel, names] of ${JSON.stringify(ask)}) { const m = await import(url); for (const n of names) if (!(n in m)) out.push(n + ' in ' + rel); } process.stdout.write('NEEDS ' + JSON.stringify(out.sort()), () => process.exit(0));`;
  const said = execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 });
  return JSON.parse(said.slice(said.lastIndexOf('NEEDS ') + 6));
}
const allLacking = (sidecar) => [...missing(sidecar), ...lacking(sidecar)];

const REL = 'showcase/tauri/sidecar';
/** The oldest commit from before to after (first parents) that has all the after commit's bench imports, by halving, or null. */
export function oldest(repo, before, after) {
  const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const list = git('rev-list', '--first-parent', '--reverse', `${before}..${after}`).split('\n').filter(Boolean);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'needs-'));
  const take = (commit) => { const d = fs.mkdtempSync(path.join(dir, 'c-')); execFileSync('bash', ['-c', 'set -o pipefail; git -C "$1" archive "$2" "$3" | tar -x -C "$4"', '-', repo, commit, REL, d], { stdio: 'ignore' }); return path.join(d, REL); };
  try {
    const bench = path.join(take(after), 'bench'), mods = path.join(repo, REL, 'node_modules');
    const can = (commit) => {
      try {
        const side = take(commit);
        fs.rmSync(path.join(side, 'bench'), { recursive: true, force: true }); fs.cpSync(bench, path.join(side, 'bench'), { recursive: true });
        if (fs.existsSync(mods)) fs.symlinkSync(mods, path.join(side, 'node_modules'));
        return !allLacking(side).length;
      } catch { return false; }
    };
    let lo = 0, hi = list.length - 1, found = null;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (can(list[mid])) { found = list[mid]; hi = mid - 1; } else lo = mid + 1; }
    return found;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv[2] === '--oldest') { const c = oldest(...process.argv.slice(3, 6)); if (c) console.log(c); process.exit(0); }
  const lack = allLacking(process.argv[2] ?? '.');
  for (const f of lack) console.log(f);
  process.exit(lack.length ? 3 : 0);
}
