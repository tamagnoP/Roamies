// The owner, 2026-12-10 (guarantee 2, his yes to the sentence of the follow-ups' review): the names of the applications
// installed on this Mac, for "Did you mean …?" only. The names of the `.app` folders in /Applications,
// /Applications/Utilities, /System/Applications and ~/Applications, and nothing inside them; read by code only when an
// app he named in a request he typed or spoke can't be found by that name. The caller keeps them in memory for that
// question only, never writes, logs or sends them to any model, never lists them to him unasked, and never puts them on
// the hearing word list. macOS only.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

/** The four folders, in order. */
export const APP_FOLDERS = (home = os.homedir()) => ['/Applications', '/Applications/Utilities', '/System/Applications', path.join(home, 'Applications')];

/** The installed applications' names (each `.app` folder's name without ".app"), once each; [] off macOS or when no
 *  folder can be read. readdir(dir) → the folder's entries (names, or Dirents), never what is inside an app. */
export async function installedAppNames({ home = os.homedir(), platform = process.platform, readdir = (d) => fs.readdir(d, { withFileTypes: true }) } = {}) {
  if (platform !== 'darwin') return [];
  const names = new Map();
  for (const dir of APP_FOLDERS(home)) {
    let entries = [];
    try { entries = await readdir(dir); } catch { continue; }
    for (const e of entries) {
      const n = typeof e === 'string' ? e : String(e?.name ?? '');
      if (!/\.app$/i.test(n) || n.startsWith('.')) continue;
      if (typeof e !== 'string' && !(e.isDirectory?.() || e.isSymbolicLink?.())) continue;
      const name = n.slice(0, -4).replace(/\s+/g, ' ').trim();
      if (name && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
    }
  }
  return [...names.values()];
}

/** Whether the app's name is in his words in this request (his own words, not the model's): the guarantee's "an app
 *  the owner named". */
export function namedByHim(target, words) {
  const flat = (x) => ` ${String(x ?? '').toLowerCase().replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
  const t = flat(target).trim();
  return !!t && flat(words).includes(` ${t} `);
}

/** The installed apps nearest to the name heard, at most three, for "Did you mean …?"; [] unless his own words in this
 *  request (words) name it. names() → the installed names (read only here, only then); near(heard, names) → the near
 *  ones (hearing.mjs nearTitles). */
export async function nearInstalled(heard, words, { names = () => installedAppNames(), near }) {
  if (!String(words ?? '').trim() || !namedByHim(heard, words)) return [];
  let list = [];
  try { list = await names(); } catch { return []; }
  return near(heard, list);
}
