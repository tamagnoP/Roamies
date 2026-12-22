// Round 5, T4: the version of an installed Python package, read from its files, never by running anything. Used by
// the local model's server (localserver.mjs, TESTED) and the natural voice (kokorovoice.mjs, TESTED_VOICE).
import fs from 'node:fs';
import path from 'node:path';

/** The version of an installed Python package, read from its files in the env of `python`. → string or null */
export function installedVersion(python, pkg) {
  const env = path.dirname(path.dirname(String(python ?? '')));
  let libs = [];
  try { libs = fs.readdirSync(path.join(env, 'lib')).filter((d) => /^python3\.\d+$/.test(d)); } catch { return null; }
  for (const lib of libs) {
    const site = path.join(env, 'lib', lib, 'site-packages');
    let dirs = [];
    try { dirs = fs.readdirSync(site); } catch { continue; }
    const name = pkg.replace(/_/g, '[-_]');
    const info = dirs.find((d) => new RegExp(`^${name}-[^-]+\\.dist-info$`, 'i').test(d));
    if (!info) continue;
    try {
      const m = /^Version:\s*(\S+)/m.exec(fs.readFileSync(path.join(site, info, 'METADATA'), 'utf8'));
      if (m) return m[1];
    } catch { /* unreadable */ }
  }
  return null;
}
