// Whether the sidecar may start (the owner, 2026-12-09, after it was started in his real home folder by an import;
// LESSONS.md). startcheck.mjs, which sidekick.mjs imports second (after the network guard), asks it before anything
// else of the sidecar loads. The sidecar starts only when it is run as the program (node sidekick.mjs), and then only:
//   - by the shell, which sets ROAMIES_SHELL=1 (sidecar.rs); or
//   - in a throwaway home, as the tests and benches run it: HOME is another folder than this account's own home
//     folder (os.userInfo(), which HOME doesn't change), and ROAMIES_ROOT, when set, is outside the account's home
//     folder, or inside that throwaway HOME or the temporary folder (on Windows the temporary folder is inside it).
// An import starts nothing: it fails with WHY_IMPORT. A run by hand in the real home starts nothing: it prints
// WHY_HOME and exits. Either way nothing is read or written.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const WHY_IMPORT = 'sidekick.mjs is the sidecar: importing it starts nothing. The app runs it, and a test runs it as a program in a throwaway home (HOME a temporary folder).';
export const WHY_HOME = 'The sidecar starts only when the app runs it, or in a throwaway home (HOME another folder than your home folder, and ROAMIES_ROOT, if set, outside your home folder). Nothing was started, read or written.';

const ownHome = () => { try { return os.userInfo().homedir; } catch { return ''; } };
const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
const inside = (p, dir) => { const a = real(p), b = real(dir); return a === b || a.startsWith(b.endsWith(path.sep) ? b : b + path.sep); };

/** → null when the sidecar may start, else { why, imported }. entry: sidekick.mjs's path; argv1: the program node
 *  runs; env; home: HOME as node sees it; own: the account's own home folder (from the user database, not HOME). */
export function mayStart({ entry, argv1, env = process.env, home = os.homedir(), own = ownHome(), tmp = os.tmpdir() }) {
  if (!argv1 || real(argv1) !== real(entry)) return { why: WHY_IMPORT, imported: true };
  if (env.ROAMIES_SHELL === '1') return null;
  const throwaway = !!own && !inside(own, home); // not his home, nor a folder that holds it
  const root = env.ROAMIES_ROOT, rootOk = !root || !inside(root, own) || inside(root, home) || inside(root, tmp);
  return throwaway && rootOk ? null : { why: WHY_HOME, imported: false };
}
