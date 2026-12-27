// Diagnostics: one plain .log file a user can send (a GitHub issue, an email, a chat) when something goes wrong.
// Made only when they ask and saved on their computer; nothing is uploaded. Keys, tokens, emails, their home
// folder and user name are scrubbed before it's written.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { placesOf } from './paths.mjs';

// BROKEN M73 (the owner, 2026-12-27): a token is known by its maker's prefix, by the name beside it, or by its look, so one
// whose maker isn't listed goes too. What is quoted inside JSON inside JSON has backslashes before its quotes (Q).
const Q = String.raw`\\*["'` + '`]?';
const NAMED = String.raw`(?:[\w-]*(?:api[_-]?key|access[_-]?key|secret|token|passw(?:or)?d|passphrase|credentials?|private[_-]?key|session[_-]?(?:id|key))(?![a-z])[\w-]*|[\w-]*[_-]key|key|sid)`;
const PLAIN_VALUE = /^(?:[\d.,]+|true|false|null|none|undefined|yes|no|on|off|missing|refused|required|expired|invalid|wrong|empty|failed|unknown)$/i;
const named = (all, name, value) => (PLAIN_VALUE.test(value) || value.startsWith('<') ? all : `${name}<redacted>`);
const KEYS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[^]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '<key>'],
  [/\b((?:set-)?cookie["']?\s*[:=]\s*)[^\r\n]+/gi, '$1<redacted>'],
  [/\b(?:sk|rk|pk)-(?:ant-|proj-|or-|svcacct-)?[A-Za-z0-9_-]{16,}/g, '<key>'],
  [/\bxai-[A-Za-z0-9_-]{16,}/g, '<key>'],
  [/\bAIza[0-9A-Za-z_-]{30,}/g, '<key>'],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}/g, '<key>'],
  [/\b(?:github_pat|glpat|gldt|xox[a-z]|xapp|hf|npm|pypi|dop_v1|[srp]k_(?:live|test)|whsec|shpat|r8|gsk|tvly|lin_api|ntn|figd)[_-][A-Za-z0-9_-]{12,}/g, '<key>'],
  [/\b(?:AKIA|ASIA|AROA|AIDA)[A-Z0-9]{12,}\b/g, '<key>'],
  [/\beyJ[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9_-]{8,}){1,2}/g, '<token>'],
  [/\b(Bearer|Basic)\s+(?!<)[A-Za-z0-9._~+/=-]{6,}/gi, '$1 <token>'],
  [/(:\/\/[^/\s:@"']*:)[^/\s@"']+@/g, '$1<redacted>@'],
  [/([?&](?:key|token|access_token|refresh_token|api_key|apikey|code|sig|signature)=)[^&\s"'#]+/gi, '$1<redacted>'],
  [new RegExp(String.raw`\b(authorization${Q}\s*[:=,]\s*${Q}(?:(?:token|digest|negotiate|apikey)\s+)?)(?!(?:Bearer|Basic)\b)([^\s"'\\,;}]{6,})`, 'gi'), named],
  [new RegExp(String.raw`((?<![\w-])${NAMED}${Q}\s*[:=]\s*${Q})([^\s"'\\,;&}<\[{(]{6,})`, 'gi'), named],
  [new RegExp(String.raw`((?<![\w-])["'](?:x-)?${NAMED}["']\s*,\s*["'])([^"']{6,})`, 'gi'), named],
  [new RegExp(String.raw`(--?${NAMED}\s+${Q})((?=[^\s]*\d)[^\s"'\\,;]{6,})`, 'gi'), named],
  [/(\b(?:token|password|passphrase|secret|key)\s+(?:is|was)\s+["']?)((?=[^\s]*\d)[^\s"',;]{6,})/gi, named],
];
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const has = (s, ...res) => res.every((re) => re.test(s)), LETTER = /[A-Za-z]/, DIGIT = /\d/;
/** Whether a run of letters, digits, "_" and "-" looks made by a machine: a long piece with letters and digits mixed all through
 *  it, or several short ones of one length. A name, a date and time, a version and a file's name don't. */
function opaque(run) {
  const parts = run.split(/[_-]+/).filter(Boolean);
  const mixed = (p) => has(p, LETTER, DIGIT) && (p.match(/[A-Za-z]\d|\d[A-Za-z]|[a-z][A-Z]/g) ?? []).length >= 4;
  if (parts.some((p) => (p.length >= 16 && mixed(p)) || /^\d{20,}$/.test(p) || (p.length >= 24 && /^[0-9a-f]+$/i.test(p) && DIGIT.test(p)))) return true;
  const short = parts.filter((p) => p.length >= 4 && p.length <= 15 && has(p, /[a-z]/i, DIGIT) && !/^\d{1,2}T\d|^\d+[A-Za-z]$|^[A-Za-z]+\d{1,4}$/.test(p));
  return run.length >= 20 && short.length >= 3 && (short.every((p) => p.length === short[0].length) || short.reduce((n, p) => n + p.length, 0) >= 24);
}
const B64 = /(?<![A-Za-z0-9+/])[A-Za-z0-9+/]{32,}={0,2}/g;
const base64 = (run) => has(run, /[a-z]/, /[A-Z]/, DIGIT) && /[+/]/.test(run) && run.replace(/=+$/, '').length / run.split('/').length >= 12 && (run.match(/[a-z][A-Z]|[A-Za-z]\d|\d[A-Za-z]/g) ?? []).length >= run.length / 6;
/** Text with every key and token in it taken out, whatever its form; everything else as it was. */
export function withoutTokens(text) {
  let s = String(text ?? '');
  for (const [re, to] of KEYS) s = s.replace(re, to);
  s = s.replace(UUID, '<token>').replace(B64, (r) => (base64(r) ? '<token>' : r));
  return s.replace(/[A-Za-z0-9_-]{16,}={0,2}/g, (r) => (opaque(r.replace(/=+$/, '')) ? '<token>' : r));
}
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Scrubs secrets and personal details from text: keys and tokens, emails, the home folder (as ~) and the user name. */
export function redact(text, { home = os.homedir(), user = safeUser() } = {}) {
  let s = String(text);
  if (home && home.length > 3) {
    // As written, with forward slashes, and JSON-escaped (Windows paths in logged JSON).
    for (const h of new Set([home, home.replace(/\\/g, '/'), home.replace(/\\/g, '\\\\')])) s = s.replace(new RegExp(escapeRe(h), 'gi'), '~');
  }
  s = withoutTokens(s).replace(EMAIL, '<email>');
  if (user && user.length > 2) s = s.replace(new RegExp(`(?<![A-Za-z0-9])${escapeRe(user)}(?![A-Za-z0-9])`, 'gi'), '<user>');
  return s;
}

function safeUser() {
  try { return os.userInfo().username; } catch { return ''; }
}

/** The settings, minus anything secret or personal (keys, tokens, names, emails). */
export function scrubConfig(value, key = '') {
  if (Array.isArray(value)) return value.map((v) => scrubConfig(v, key));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrubConfig(v, k)]));
  if (typeof value === 'string' && /key|token|secret|password|auth|cookie|name$|email/i.test(key) && !/^keys?$/i.test(key)) return value ? '<redacted>' : '';
  return value;
}

/** The last `max` bytes of a file, from the first whole line; '' when it's missing. One that can't be read says so. */
export async function tail(file, max) {
  let fh;
  try {
    fh = await fs.open(file, 'r');
    const { size } = await fh.stat();
    const start = Math.max(0, size - max);
    const buf = Buffer.alloc(size - start);
    await fh.read(buf, 0, buf.length, start);
    let text = buf.toString('utf8');
    if (start > 0) text = `[… ${Math.round(start / 1024)} KB of older lines left out …]\n${text.slice(text.indexOf('\n') + 1)}`;
    return text;
  } catch (e) {
    return e?.code === 'ENOENT' ? '' : `(there, but it couldn't be read: ${e?.code ?? e?.message ?? 'no reason given'})`; // BROKEN M75
  } finally {
    await fh?.close().catch(() => {});
  }
}

const line = (title) => `\n${'-'.repeat(8)} ${title} ${'-'.repeat(Math.max(4, 72 - title.length))}\n`;
const show = (v) => (typeof v === 'string' ? v : JSON.stringify(v, null, 2));

/** The report as text: a header, then each section ([title, text or object]) in order, all of it redacted. */
export function buildReport({ now = new Date(), version = '0.0.0', sections = [] }, scrub = {}) {
  let out = `Ladoa diagnostics\nMade ${now.toISOString()} by Ladoa ${version}.\n`
    + 'Send this file to whoever is helping you.\n'
    + 'Keys, tokens, emails, your home folder and user name have been removed. Look it over before sending if you like.\n';
  for (const [title, body] of sections) {
    const text = body == null || body === '' ? '(none)' : show(body);
    out += line(title) + text.replace(/\s+$/, '') + '\n';
  }
  return redact(out, scrub);
}

/** Runs a command and returns what it printed (or why it couldn't), never throwing. */
export function run(cmd, args, timeout = 8000) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout, maxBuffer: 4 << 20 }, (err, stdout, stderr) => {
      const out = `${stdout ?? ''}${stderr ? `\n${stderr}` : ''}`.trim();
      resolve(err && !out ? `(couldn't run ${cmd}: ${err.code ?? err.message})` : out);
    });
  });
}

/** The newest activity logs (YYYY-MM-DD.log), oldest first, sharing `budget` bytes with the newest given most. */
export async function activityLogs(dir, budget) {
  const names = (await fs.readdir(dir).catch(() => [])).filter((f) => /^\d{4}-\d{2}-\d{2}\.log$/.test(f)).sort().reverse();
  const out = [];
  let left = budget;
  for (const f of names) {
    if (left < 4096) break;
    const text = await tail(path.join(dir, f), left);
    left -= Buffer.byteLength(text);
    out.unshift([`Activity log ${f}`, text]);
  }
  return out;
}

/** Where the report goes (round 3, item 4, answer 6): ~/Ladoa/reports, made owner-only when missing. */
export async function reportDir(home = os.homedir()) {
  const d = placesOf(home).reports;
  await fs.mkdir(d, { recursive: true, mode: 0o700 });
  return d;
}

/** What the model is told about the diagnostics file (BROKEN 41): the place is reportDir's, written with ~. */
export const diagnosticsAbout = (home = os.homedir()) => `When something isn't working (the microphone, voice, a crash, an error), tell them to use Save Diagnostics… in the icon's menu: it saves one .log file in ~${placesOf(home).reports.slice(home.length)} with the logs, system and microphone details, keys and personal details removed, for them to send to whoever is helping them.`;

export const reportName = (now = new Date()) => `ladoa-diagnostics-${now.toISOString().slice(0, 19).replace(/[T:]/g, '-')}.log`;

/** Shows the saved file in Finder, Explorer or the file manager. */
export function reveal(file) {
  if (process.platform === 'darwin') execFile('open', ['-R', file], () => {});
  else execFile('xdg-open', [path.dirname(file)], () => {});
}
