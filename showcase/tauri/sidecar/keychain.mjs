// Round 3, item 3, step 3 (feature 46; the owner's answer 2 of 2026-12-06): Venice's API key in the macOS Keychain.
//
//   - The login keychain, through the signed roamies-hands helper (secret-get, secret-set, secret-delete): encrypted
//     at rest, locked with the Mac login, readable without a prompt only by that helper. Recovered from the store
//     deleted with the cloud voice (b1ef502^, secrets.mjs) and narrowed: one name only ("venice"), macOS only.
//   - The key travels on stdin and stdout, never in a command line, and is never logged.
//   - No other store: no plain file, no Windows or Linux store, no test switch that writes one. Without the helper
//     (another system, or a build without it) nothing can be kept, and saving says so.
//   - Nothing here runs by itself: the Keychain is asked only when a caller asks (Venice, step 4: only while venice.use
//     is on and a key was saved).
import { spawn } from 'node:child_process';

export const SECRET_NAMES = Object.freeze(['venice']);
export const MAX_SECRET_BYTES = 4096;
export const NO_STORE = 'The key can be kept only in the macOS Keychain, so it wasn\'t saved.';

/** Runs a command with `input` on stdin. → { code, stdout, stderr }; never rejects. */
export const runInput = (cmd, args, input = '', timeout = 15000) => new Promise((res) => {
  let p;
  try { p = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'], shell: false }); } catch (e) { return res({ code: -1, stdout: '', stderr: String(e?.code ?? 'spawn') }); }
  let stdout = '', stderr = '';
  const t = setTimeout(() => p.kill(), timeout);
  p.stdout.on('data', (d) => { stdout += d; });
  p.stderr.on('data', (d) => { stderr += d; });
  p.on('error', (e) => { clearTimeout(t); res({ code: -1, stdout, stderr: String(e?.code ?? 'error') }); });
  p.on('close', (code) => { clearTimeout(t); res({ code, stdout, stderr }); });
  p.stdin.on('error', () => {});
  p.stdin.end(input);
});

const lastJson = (s) => { try { return JSON.parse(String(s).trim().split('\n').pop() || '{}'); } catch { return {}; } };
const check = (name) => { if (!SECRET_NAMES.includes(name)) throw new Error('bad secret name'); };
/** The helper's own error, without anything it was given. */
const why = (r) => String(r?.error ?? 'keychain unavailable').replace(/[^\w ().-]/g, '').slice(0, 80);

/** The key store for this Mac. hands: the helper's path (ROAMIES_HANDS); exec: runInput (tests swap it).
 *  → { kind: 'keychain' | 'none', get(name) → the key or null, set(name, value), delete(name) } */
export function createKeychain({ platform = process.platform, hands = '', exec = runInput } = {}) {
  if (platform !== 'darwin' || !hands) {
    return { kind: 'none', get: async (name) => { check(name); return null; }, set: async (name) => { check(name); throw new Error(NO_STORE); }, delete: async (name) => { check(name); } };
  }
  return {
    kind: 'keychain',
    async get(name) {
      check(name);
      const r = lastJson((await exec(hands, ['secret-get', name])).stdout);
      if (!r.ok) throw new Error(why(r));
      return r.found && typeof r.value === 'string' ? r.value : null;
    },
    async set(name, value) {
      check(name);
      const v = String(value ?? '').trim();
      if (!v || Buffer.byteLength(v) > MAX_SECRET_BYTES || /[\r\n\0]/.test(v)) throw new Error('That doesn\'t look like a key, so it wasn\'t saved.');
      const r = lastJson((await exec(hands, ['secret-set', name], v)).stdout);
      if (!r.ok) throw new Error(why(r));
    },
    async delete(name) {
      check(name);
      const r = lastJson((await exec(hands, ['secret-delete', name])).stdout);
      if (!r.ok) throw new Error(why(r));
    },
  };
}
