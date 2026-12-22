// Round 5, T4 (5.3, Q17): every place Ladoa touches is on one of two lists in paths.mjs: placesOf (inside the root,
// ~/Ladoa) and OUTSIDE (everything else). This test reads the sidecar's files, the shell's and the Swift helpers', and
// fails on a place in the home folder, in ~/Library, /Library or /Applications, or a temporary name, that is on
// neither list. Places named only to refuse them, or for pi's sandbox, are listed below with the reason.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { OUTSIDE, ROOT_NAME, ROOT_PLACES, placesOf } from '../paths.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname, SRC = path.join(SIDECAR, '..', 'src-tauri');
const files = [
  ...fs.readdirSync(SIDECAR).filter((f) => /\.(mjs|py|sh)$/.test(f)).map((f) => path.join(SIDECAR, f)),
  ...fs.readdirSync(path.join(SRC, 'src')).filter((f) => f.endsWith('.rs')).map((f) => path.join(SRC, 'src', f)),
  ...['hands', 'voice', 'shared'].flatMap((d) => fs.readdirSync(path.join(SRC, d)).filter((f) => f.endsWith('.swift')).map((f) => path.join(SRC, d, f))),
];

// Named, never touched by Ladoa: [place, the files that may name it, why].
const NAMED_ONLY = [
  [['~/.anaconda', '~/.cache/chroma', '~/.cache/fontconfig', '~/.cache/huggingface', '~/.cache/tree-sitter', '~/.cache/uv', '~/.cargo', '~/.cellpose', '~/.conda', '~/.condarc', '~/.config/git', '~/.config/rstudio', '~/.continuum', '~/.duckdb', '~/.ipython', '~/.jupyter', '~/.local', '~/.matplotlib', '~/.npm', '~/Library/Caches/pip', '~/Library/Fonts', '~/Library/Jupyter'], ['pi.mjs'], "pi's sandbox: where pi's own commands may write"],
  [['~/.ssh', '~/.gnupg', '~/.claude', '~/.config/gh', '~/.orbstack', '/Library/Keychains', '~/Library/Keychains', '~/Library/Application Support/superProductivity'], ['pi.mjs'], "pi's sandbox: blocked"],
  [['~/Desktop', '~/Documents', '~/Downloads', '~/Library', '~/AppData', '/Library', '/Applications/', '/System/Applications/', '/System/Library/CoreServices/', '/Applications'], ['safety.mjs', 'tools.mjs', 'pi.mjs', 'main.swift'], 'refused or passed over by the safety rules and the find helper'],
  [['/opt/homebrew/bin', '/usr/local/bin'], ['sidecar.rs'], 'the folders on the PATH the shell gives the sidecar'],
  [['/Applications/', '/Applications/Ladoa.app/', '/usr/local/bin/ladoa'], ['main.rs', 'linux.rs'], 'where the app itself was started from'],
  [['~/.config'], ['linux.rs'], 'the XDG settings folder, for its autostart entry (on OUTSIDE: Open at Login)'],
  [['tmp:ladoa-diagnostics-'], ['diagnostics.mjs'], 'a file name in ~/Ladoa/reports, not a temporary one'],
  [['~/Documents/roamies-reports', '~/.gg', '~/.pi', '~/Roamies', '~/.cache/huggingface/hub'], ['uninstall.mjs', 'setup.mjs'], 'named by the setup and the uninstall as places they never touch'],
];

const HOMEVAR = String.raw`(?:home|HOME|h|H|os\.homedir\(\)|homedir\(\)|realHome\(\))`;
const FAMILIES = [
  [new RegExp(String.raw`join\(${HOMEVAR},\s*((?:'[^']*'(?:,\s*)?)+)\)`, 'g'), (m) => `~/${[...m[1].matchAll(/'([^']*)'/g)].map((x) => x[1]).join('/')}`],
  [/(?<![\w$])(['"`])(~\/[^'"`\s,()]*)/g, (m) => m[2]],
  [/\$\{h(?:ome)?\}\/([^'"`\s,()]+)/g, (m) => `~/${m[1].replace(/`.*$/, '')}`],
  [/(['"`])(Library\/[^'"`]+)\1/g, (m) => `~/${m[2]}`],
  [/['"`](\/(?:Library|Applications|System\/Applications|System\/Library|opt\/homebrew|usr\/local\/bin|usr\/bin\/python3)[^'"`]*)/g, (m) => m[1]],
  [/['"`]((?:ladoa|sidekick)-[a-z]+(?:-[a-z]+)*-)/g, (m) => `tmp:${m[1]}`],
  [/var_os\("HOME"\)[^;]*?\.join\("([^"]+)"\)/g, (m) => `~/${m[1]}`],
];
const placesIn = (text) => {
  const out = [];
  text.split('\n').forEach((l, i) => {
    if (/^\s*(\/\/|#(?!!)|\*|\/\*)/.test(l) || /^\s*\{ place: '/.test(l)) return; // comments, and OUTSIDE's own entries
    for (const [re, name] of FAMILIES) for (const m of l.matchAll(re)) { const p = name(m).replace(/[.,;:]+$/, ''); if (p !== '~/' && p !== '~') out.push([p, i + 1]); }
  });
  return out;
};
const under = (p, prefix) => p === prefix || p.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`) || (prefix.endsWith('-') && p.startsWith(prefix));
const inRoot = (p) => under(p, `~/${ROOT_NAME}`) || p.startsWith(`~/${ROOT_NAME}/`) || p.startsWith('~/${');
const outside = (p) => OUTSIDE.some((o) => o.match.some((m) => (p.startsWith('tmp:') ? p === `tmp:${m}` || p.startsWith(`tmp:${m}`) : under(p, m))));
const namedOnly = (p, file) => NAMED_ONLY.some(([l, fs_]) => fs_.includes(file) && l.some((x) => p === x || under(p, x)));

// ---- the families find what they should, and the lists catch a new place
{
  const t = placesIn("const a = path.join(home, '.config', 'newapp');\nconst b = '~/Library/NewApp/x';\nconst c = path.join(os.tmpdir(), 'ladoa-newthing-');\nlet d = std::env::var_os(\"HOME\").map(|h| PathBuf::from(h).join(\".newapp\"));\n// '~/In a comment'\n");
  assert.deepEqual(t.map(([p]) => p), ['~/.config/newapp', '~/Library/NewApp/x', 'tmp:ladoa-newthing-', '~/.newapp']);
  for (const [p] of t) assert.ok(!inRoot(p) && !outside(p) && !namedOnly(p, 'x.mjs'), `${p}: on no list`);
  assert.ok(outside('~/.cache/huggingface/hub/models--x') && outside('tmp:ladoa-voice-') && inRoot('~/Ladoa/vault') && !inRoot('~/Ladoathing'));
}

// ---- every place named in the code is on a list
{
  const stray = [];
  for (const f of files) {
    const file = path.basename(f);
    for (const [p, line] of placesIn(fs.readFileSync(f, 'utf8'))) if (!inRoot(p) && !outside(p) && !namedOnly(p, file)) stray.push(`${path.relative(SIDECAR, f)}:${line}: ${p}`);
  }
  assert.deepEqual(stray, [], 'a place on neither list (paths.mjs: placesOf or OUTSIDE)');
}

// ---- the two lists themselves
{
  const P = placesOf('/h', '/h/Ladoa'), top = new Set(Object.entries(P).filter(([k, v]) => k !== 'root' && path.dirname(v) === P.root && !path.extname(v)).map(([k]) => k));
  assert.deepEqual(new Set(ROOT_PLACES.map(([k]) => k)), top, 'every folder directly in the root is shown, once');
  for (const [k, what, written] of ROOT_PLACES) assert.ok(P[k] && what && written, k);
  for (const o of OUTSIDE) { assert.ok(o.place && o.what && o.how && Array.isArray(o.match), o.place); assert.ok(!o.match.some((m) => m.startsWith(`~/${ROOT_NAME}`)), `${o.place}: inside the root`); }
  assert.ok(OUTSIDE.some((o) => o.place === '~/.gg' && /never read, copied or removed/.test(o.how)), 'Q9, Q10');
  assert.equal(OUTSIDE.filter((o) => /updat/i.test(o.place + o.what)).length, 0, 'no update feed (T2)');
}
console.log('the places Ladoa touches, each on a list: passed');
