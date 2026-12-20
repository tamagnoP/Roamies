// The owner, 2026-12-20: bench/venice-all.sh runs the before commit's app with the after commit's bench, so a before
// commit older than a file that bench imports fails on every run (ERR_MODULE_NOT_FOUND). This lists those files first.
//   node bench/needs.mjs <sidecar folder>   prints each missing file (relative to the sidecar); exit 3 if any,
//   0 if none. Any other exit (node's own 1 for a file it can't load, a crash) means the check did not run.
// The run's own entry is bench/both.mjs. Imports are followed through bench/ (the after commit's, copied whole) and
// checked outside it. Counted: top-level `import … from`, `export … from` and `await import('…')`; not counted: one
// written inside a string or a comment, an import with `.catch(…)` (optional), and node's own and installed packages.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STATIC = /^(?:import|export)\b[^;'"`]*?\bfrom\s*['"]([^'"]+)['"]|^import\s*['"]([^'"]+)['"]/gm;
const DYNAMIC = /^[^\S\n]*(?:const|let|var)\b[^=\n]*=\s*await\s+import\(\s*['"]([^'"]+)['"]\s*\)(?!\s*\.catch)/gm;

function importsOf(file) {
  const text = fs.readFileSync(file, 'utf8');
  const found = [];
  for (const re of [STATIC, DYNAMIC]) for (const m of text.matchAll(re)) found.push(m[1] ?? m[2]);
  return found.filter((s) => s.startsWith('.'));
}

/** The files outside bench/ that the bench's run imports and the sidecar folder lacks, relative to it, sorted. */
export function missing(sidecar, entry = 'bench/both.mjs') {
  const root = path.resolve(sidecar), bench = path.join(root, 'bench') + path.sep;
  const seen = new Set(), lack = new Set(), todo = [path.join(root, entry)];
  while (todo.length) {
    const file = todo.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    if (!fs.existsSync(file)) continue;
    for (const spec of importsOf(file)) {
      const target = path.resolve(path.dirname(file), spec);
      if (target.startsWith(bench)) todo.push(target);
      else if (!fs.existsSync(target)) lack.add(path.relative(root, target));
    }
  }
  return [...lack].sort();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const lack = missing(process.argv[2] ?? '.');
  for (const f of lack) console.log(f);
  process.exit(lack.length ? 3 : 0);
}
