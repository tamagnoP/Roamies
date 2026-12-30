// Local-only build: file work is handed to pi (the pi coding agent), never done by Ladoa itself.
//
// How a hand-off goes:
//   1. The model calls ask_pi with a prompt. Nothing is sent yet.
//   2. The exact prompt, the folder and the mode are shown in a bubble with Send / Don't send, and read aloud.
//      Only a click on Send, the Y key, or saying "send" lets it through.
//   3. pi runs in the background, in the project folder, as `pi --mode json` (its JSON event stream).
//   4. Each step pi takes shows in a bubble. Its reply (an answer, or a question back) is shown in full and read
//      aloud by the app itself, not retold by the model.
//   5. Everything is kept in ~/Ladoa/pi/records, one .jsonl file per hand-off.
// pi runs under a macOS sandbox (see sandboxProfile): it writes only in the project, reads only the folders the owner
// listed, and never the settings, the records, or keys.
//
// ~/Ladoa/settings/pi.json holds the project folder pi starts in and the list of projects to pick from.
// Only the user edits that file: Ladoa makes it the first time and never writes it again. The model can switch
// between listed projects, after a yes; that choice is kept beside it, in state.json.
// While pi is working, Ladoa's other tools are refused (gateTools): it can talk, keep the to-do list, or stop pi.
import { BARE_NO_LINE, BARE_NO_PHRASES, CLOSING_PHRASES, DISMISS_PHRASES, FILLER_ONLY_WORDS, FILLER_WORDS, MOVE_WORDS, NEW_WORDS, NO_WORDS, SECOND_WORDS, THAT_WORDS, UNCLEAR_LINE, UNCLEAR_OTHER, Unanswered, YES_WORDS, firstButton, heardLine, heardShape, isFillerOnly, only, plain, spokenAnswer, unfilled } from './answers.mjs';
import { TESTED_VOICE, WAKE_BEFORE_BRIEFING_MINUTES, voiceNames, voiceProblem } from './kokorovoice.mjs'; // feature 24: shown in the reference files; the owner, 2026-11-29: a blend of two voices
import { MEASURE_SECONDS, SETTLE_HOLD_SECONDS } from './rebuild.mjs'; // feature 24, fix 6: shown in the reference files
import { CHFLAGS, EXTENSION, PS, PS_ARGS, RECORD, START_SLACK, endedNotice, offNotice, prepareLeftovers } from './leftovers.mjs'; // feature 24
import { COMING_DAYS, DROP_WORDS, KEEP_DAYS, LEAVE_WORDS, REVIEW_PHRASES } from './daily.mjs';
import { KEEP_EDITS, KEEP_NOTE_WORDS, KEEP_PAGES, NOTES_FOLDER, PROJECTS_FOLDER, SAVE_WORDS, TASKS_FOLDER, VERSIONS_FOLDER } from './notes.mjs';
import { ABOUT_FILE_WORDS, FILE_TOOLS, NAME_SMALL_WORDS, SKIPPED_FOLDERS } from './files.mjs'; // feature 14: shown in the reference files
import { DONE_WORDS, GO_ALL_WORDS, GO_WORDS, HANDOVER_WORDS, HEADINGS, KEEP_ALL_WORDS, KEEP_WORDS, LINE_CHARS, PART_TWO_LINES, PART_TWO_SECONDS, TICKS_MINUTES } from './handover.mjs'; // feature 18: shown in the reference files
import { STAND_CAUGHT, STAND_FILL, WAKE_PHRASES } from './standdown.mjs'; // feature 33: shown in the reference files
import { MISSION_CLOSE_PHRASES, MISSION_OPEN_PHRASES, SMALL_PAIRS, SMALL_WORDS } from './phrases.mjs'; // the owner, 2026-11-28 21:26: one table of small words
import { BACK_PHRASES, PRIVATE_PHRASES } from './route.mjs';
import { LEARN, MEANINGS, TOOL_OF, isMissionControl } from './meaning.mjs'; // the owner's second queue, item 5 (39a): shown in the reference files
import { FIXED_WORDS, WORD_LIST } from './hearing.mjs'; // the owner's second queue, item 6, step 5: shown in the reference files
import { QUEUE_ORDER, WAITING_PHRASES, WHY } from './quiet.mjs'; // feature 31: shown in the reference files
import { CHECK_AGAIN_TIMES, DONE_WORDS as CHECK_DONE_WORDS, NOT_YET_WORDS, SKIP_BEFORE_START_MINUTES, STILL_WORDS } from './checkin.mjs'; // feature 25: shown in the reference files
import { samePair, writeChords } from './platform.mjs'; // queue item 5: the shortcuts in settings/listening.json
import { MOVED, STRICT } from './switches.mjs';
import { withoutTokens } from './diagnostics.mjs'; // BROKEN M73
import { createLines, rowsOf } from './lines.mjs'; // BROKEN M74
import { StringDecoder } from 'node:string_decoder';
import { isRunnableName } from './safety.mjs'; // MINI-1, M2: a runnable name is never an app name
import { SHOW_CHOICES as LAYING_CHOICES, SKIP_WHY as LAYING_SKIPS } from './layingout.mjs'; // feature 45: shown in the reference files
import { FORGET_WORDS, KEEP_DAYS as FACT_KEEP_DAYS, LIST_AGAIN_DAYS, STALE_DAYS, STATE_WORDS, TEST_WORDS, WHY as FACT_WHY } from './facts.mjs'; // the owner's second queue, item 3: shown in the reference files
import { RETURN_IDLE_SECONDS, SETTLE_SECONDS, SKIP_WHY as WELCOME_SKIPS } from './welcome.mjs'; // feature 43: shown in the reference files
import { CHECK_PHRASES, KINDS as CHECK_KINDS, POLICY_FILE, POLICY_KEYS, SAID_ELSEWHERE, START_SECONDS as CHECK_START_SECONDS } from './selfcheck.mjs'; // feature 42: shown in the reference files
import { COMPANY_OFF_LINE, COMPANY_OFF_PHRASES, COMPANY_ON_LINE, COMPANY_ON_PHRASES, COMPANY_STILL_LINE, NEUTRAL, REPEAT_SECONDS } from './company.mjs'; // feature 44: shown in the reference files
import { MODELS, MODELS_SHOULD, SPOKEN_USE, crossCheck } from './models.mjs'; // round 3, item 3, step 1 (feature 48): the models that may be chosen
import { VENICE, VENICE_SHOULD } from './venice.mjs'; // round 3, item 3, step 4 (feature 46): Venice, off unless set up
import { fullModelWhy, isFullModel, localAddress } from './local.mjs'; // feature 23: the one address the local model may have
import { GROUPS as MASK_GROUPS, LABELS as MASK_LABELS, MASK_NOTE, WEB_OFF, cleanMask, listedCount } from './mask.mjs'; // feature 34: masking
import { SettingsProblem, isSettingsProblem, jsonError, placeOf, readWhy } from './settingsproblem.mjs'; // the owner, 2026-11-28: a settings file that can't be used
import { BRIEFING_WORDS } from './briefing.mjs'; // the owner's second queue, item 4: the briefings worded by code
import CATALOGUE from './catalogue.json' with { type: 'json' }; // round 2, item 3: the names tools.core may hold
import { VARIANTS } from './variants.mjs'; // round 3, item 2, part 9: shown in the reference files
import { ONE_CALL_TOOLS } from './onecall.mjs'; // the owner's second queue, item 4: one call after a fixed-shape tool
import { MAX_SENTENCES as UPDATE_SENTENCES, NOT_SEEN, RECOGNISED, UPDATE_MODES, URGENT_KINDS, URGENT_SECONDS, createSchedule, createWatch } from './piwatch.mjs'; // feature 41: pi's updates in plain words
import { SETTINGS_FILES, blockedInRoot, fileKeyOf, makeRoot, oldPathLine, oldThere, bothLine, placesOf, settingFile, shownFile, unmoved, unmovedLine } from './paths.mjs'; // round 3, item 4: one root
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { SCOPE as SHAPE_SCOPE, SHAPES as SHAPE_LIMITS } from './shapes.mjs'; // round 3, item 6

const READ_TOOLS = 'read,grep,find,ls';
// The sizes, times and counts are settings ("limits" in settings/limits.json, see LIMITS below); none lives only here.
// The folder Ladoa keeps beside the owner's settings, and what is in it.
// Round 3, item 4: the places are paths.mjs's; state.json and shapes.json are in ~/Ladoa/state.
const PATHS = { state: 'state.json', shapes: 'shapes.json', routines: 'routines.json', workspace: 'workspace' };

// Tools taken out of Ladoa: files and commands are pi's job.
export const REMOVED = new Set(['read_file', 'list_files', 'search_files', 'write_file', 'edit_file', 'run_command', 'fetch_url']);
// What still works while pi is busy.
const DURING = new Set(['stop_pi', 'remember_commitment', 'update_commitment', 'forget_fact', 'list_commitments', 'show_list', 'write_note', 'search_notes', 'read_note', 'link_note', 'notes_for', 'item_dealt_with', 'show_pending', 'edit_note', 'undo_note_edit', 'sync_todos', 'schedule_block', 'move_block', 'unschedule_block', 'show_day', 'plan_day', 'set_priority', 'sort_tasks', 'read_app', 'close_mission_control', 'review_day', 'whats_waiting', 'what_left', 'self_check', 'give_briefing', 'what_carried_over', 'stand_down', 'open_mission_control']);

// Super Productivity (calendar.mjs): the to-do list is mirrored there through that app's local REST API. Where it
// The nudge for a to-do that has come due is worded by code (nudgeLine in calendar.mjs), never by the model: how many
// are named in one nudge before the rest are counted, and after how many minutes "is due" becomes "was due".
export const NUDGE = { named: 3, lateMinutes: 5 };
// listens, where its access token is kept (read when a request is made, never stored), the two tags its Eisenhower
// matrix goes by, how long the "is it there?" check may take, and the only requests Ladoa sends (never DELETE).
export const SP = {
  app: 'Super Productivity', // round 4, E3: the name it is opened by (settings/apps.json; guarantee 2)
  host: '127.0.0.1', port: 3876, tokenFile: 'Library/Application Support/superProductivity/local-rest-api-token',
  urgentTag: 'EM_URGENT', importantTag: 'EM_IMPORTANT', healthSeconds: 1,
  titlesShown: 10, // how many titles the first-time question about the app's tasks shows, and a list for the model holds, before "and N more"
  requests: ['GET /health', 'GET /tasks', 'GET /tasks/:id', 'GET /projects', 'GET /tags', 'POST /tasks', 'PATCH /tasks/:id'], // round 4, E3 added the two reads; there is still no DELETE
};

const SEND_WORDS = ['send', 'send it', 'send now', 'yes', 'yeah', 'yep', 'yup', 'ok', 'okay', 'go', 'go ahead', 'do it', 'approve', 'approved', 'confirm'];
// Said to the Send bubble, or typed to a yes/no question. It sends only when what was said is nothing but send
// words: one alone, repeated or combined ("yes, send it", "ok go ahead"), with "please" if they like. It declines
// only when it is nothing but don't-send words, by the same rule. Anything else leaves the bubble open: a send word
// followed by other words ("ok, wait, change the prompt", "go back") and mixed ones ("yes no") included.
const DONT_WORDS = ['no', 'nope', "don't", 'do not', "don't send", "don't send it", 'do not send', 'do not send it', 'cancel', 'stop', 'never mind'];
const SEND = only(SEND_WORDS), DONT = only(DONT_WORDS);
const said = (text) => plain(text).split(' ').filter((w) => w && w !== 'please').join(' ');
export const isSend = (text) => SEND.test(said(text));
export const isDontSend = (text) => DONT.test(said(text));
// Feature 22. Heard hands-free, in an answer window, a hand-off that can edit goes only on one of these, said alone
// ("please" may come with it): no "ok", no "yes", no filler words. After a key press the wider send words above
// count, and filler words before or after them don't spoil the answer (answers.mjs).
export const HANDS_FREE_SEND = ['send', 'send it'];
export const isHandsFreeSend = (text) => HANDS_FREE_SEND.includes(said(text));
// Round 3, item 2 (the owner, 2026-12-06). With "editYesByVoice" on, a hand-off that can edit is asked with HANDOFF_ASK,
// and a yes from the yes family (answers.mjs, the words heard: never the recogniser's alternatives), heard hands-free
// in its answer window, sends it only when all of these hold (YES_WHY names each that failed, for the log and the
// bubble): the bubble was drawn before the question was said (the overlay's report, within SHOWN_WAIT_MS), the question
// was said in full (not cut, not company's neutral line), there is no company (when it was asked, and now), and no other
// app has used a microphone since it was asked (presence.rs, per process). Otherwise "send", "send it" or a click
// still send it, and YES_SEND_LINE is said once. A read-only hand-off takes the yes family in its window too.
export const HANDOFF_ASK = 'Shall I go ahead and send it to pi?';
export const YES_SEND_LINE = 'Say send, or click.';
export const SHOWN_WAIT_MS = 2000;
export const YES_WHY = {
  off: 'A yes sends this only with "editYesByVoice" on',
  unshown: "The bubble wasn't on screen before the question",
  cut: "The question wasn't heard in full",
  company: 'Not while you have company',
  mic: 'Another app may be using the microphone',
  alts: 'Only the words heard count here',
};
// How long after an answer window's end a phrase that was finished inside it may still arrive and be judged (the
// microphone is closed by then: only the recogniser is finishing), and the least time left for which the microphone
// is opened again after a phrase that wasn't an answer.
export const WINDOW = { graceSeconds: 3, reopenMinSeconds: 1 }; // how long a window waits past its end while he is still speaking is a setting: limits.answerFinishSeconds
/** A hand-off's prompt as it is said aloud: its first sentence, cut to max characters, and that there is more. */
export function briefly(text, max) {
  const all = forVoice(text), first = (/^.*?[.!?](?=\s|$)/s.exec(all)?.[0] ?? all).trim();
  const cut = first.length > max ? `${first.slice(0, max).replace(/\s+\S*$/, '')}…` : first;
  return cut.length < all.length ? `${cut} The rest is on screen.` : cut;
}

const tilde = (p, home) => (p === home ? '~' : p.startsWith(home + path.sep) ? `~${p.slice(home.length)}` : p);
const expand = (p, home) => path.resolve(String(p).replace(/^~(?=$|\/)/, home));
const clip = (s, n) => (s.length > n ? `${s.slice(0, n)}…` : s);
/** A prompt's first sentence, the task when the owner's own words aren't known (a routine, a pending hand-off). */
const firstSentence = (text) => { const all = forVoice(text); const first = (/^.*?[.!?](?=\s|$)/s.exec(all)?.[0] ?? all).trim(); return clip(first, 200); };
const base = (p) => path.basename(String(p ?? '')) || String(p ?? '');

/** One line for a step pi takes, from a tool_execution_start event. */
export function describeStep(tool, args = {}) {
  const file = base(args.path ?? args.file_path ?? args.file ?? '');
  switch (tool) {
    case 'read': return `reading ${file || 'a file'}`;
    case 'edit': return `editing ${file || 'a file'}`;
    case 'write': return `writing ${file || 'a file'}`;
    case 'bash': return `running ${clip(String(args.command ?? 'a command').replace(/\s+/g, ' ').trim(), 70)}`;
    case 'grep': return `searching for "${clip(String(args.pattern ?? ''), 40)}"`;
    case 'find': return `finding ${clip(String(args.pattern ?? 'files'), 40)}`;
    case 'ls': return `listing ${file || 'the folder'}`;
    default: return `using ${tool}`;
  }
}

/** The text of an assistant message from pi's event stream. */
export function messageText(message) {
  const c = message?.content;
  if (typeof c === 'string') return c.trim();
  if (!Array.isArray(c)) return '';
  return c.filter((b) => b?.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('').trim();
}

/** A reply as it's read aloud: code and tables stay on screen, markup is dropped. */
export function forVoice(text) {
  return String(text ?? '')
    .replace(/```[\s\S]*?```/g, ' (code, shown on screen) ')
    .replace(/^\s*\|.*\|\s*$/gm, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/[*_~]{1,3}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---- the sandbox pi runs in
// pi, its login shell and everything they start run under a macOS sandbox profile (sandbox-exec), so the file limits
// below are enforced by the system, not by pi's instructions. The profile is built here from the project folder and
// the settings, with real paths, and handed to sandbox-exec as an argument: nothing is written to disk.
const SANDBOX_EXEC = '/usr/bin/sandbox-exec';
// Folders developer and ML tools keep in the home folder, which pi may read and never write. "toolFolders" in the
// settings adds to these; "toolFoldersOff" drops one.
export const TOOL_FOLDERS = [
  '~/.anaconda', '~/.conda', '~/.condarc', '~/.continuum', '~/.cargo', '~/.local', '~/.npm',
  '~/.cache/huggingface', '~/.cache/uv', '~/.cache/fontconfig', '~/.cache/tree-sitter', '~/.cache/chroma',
  '~/.cellpose', '~/.matplotlib', '~/.ipython', '~/.jupyter', '~/.duckdb',
  '~/.config/git', '~/.config/rstudio',
  '~/Library/Jupyter', '~/Library/Fonts', '~/Library/Caches/pip',
];
// What the login shell and git read on the way to starting pi. Readable always.
const STARTUP = ['.bash_profile', '.bashrc', '.bash_login', '.profile', '.zshenv', '.zprofile', '.zshrc', '.zlogin', '.gitconfig'];
// Inside pi's own folder (~/.pi/agent), all of which it can read, the only things it can write: its session files; its
// sign-in (refreshed tokens); and the lock folders it makes and removes beside its sign-in, settings and trust files
// while it reads them (without the trust lock it doesn't start; without the settings lock it ignores its settings).
// A lock is an empty folder: the settings and trust files themselves, and pi's instructions, skills, packages,
// extensions and tools, are not writable.
const PI_WRITES = [['subpath', 'sessions'], ['literal', 'auth.json'], ['subpath', 'auth.json.lock'], ['subpath', 'settings.json.lock'], ['subpath', 'trust.json.lock']];
// Never readable or writable, wherever they sit and whatever lists a folder around them. (home, Ladoa's own folders
// in the root: all of it but pi's workspace and the vault, round 3, item 4)
const BLOCKED = (h, own) => [
  ...own,
  ['subpath', `${h}/.ssh`], ['subpath', `${h}/.gnupg`], ['subpath', `${h}/.gg`], ['subpath', `${h}/.claude`],
  ['subpath', `${h}/Library/Keychains`], ['subpath', '/Library/Keychains'],
  ['subpath', `${h}/Library/Application Support/superProductivity`],
  ['subpath', `${h}/.config/gh`], ['literal', `${h}/.cache/huggingface/token`], ['subpath', `${h}/.cache/huggingface/stored_tokens`],
  ['subpath', `${h}/.orbstack/ssh`], ['subpath', `${h}/.orbstack/config`],
  // saved sign-ins that sit inside readable tool folders (~/.cargo, ~/.config/git)
  ['literal', `${h}/.cargo/credentials.toml`], ['literal', `${h}/.cargo/credentials`], ['literal', `${h}/.config/git/credentials`],
];
// Where external drives are mounted. Nothing under it is readable but the folders the owner listed.
const VOLUMES = '/Volumes';
// Programs that reach outside the sandbox by asking the system or another app to act.
const NO_EXEC = ['/usr/bin/security', '/usr/bin/osascript', '/usr/bin/open'];
// Always readable: pi's own folder (in the home folder). Always writable: devices and the temporary folders (the
// user's own temporary folder and its cache folder are added when the profile is built).
const PI_HOME = '.pi';
const WRITE_ALWAYS = ['/dev'], TEMP = ['/private/tmp', '/private/var/tmp'];
// With Docker allowed for the project: what docker reads in the home folder. Without it, the sockets pi can't reach.
const DOCKER_READS = ['.docker', '.orbstack/bin', '.orbstack/run', '.orbstack/shell'];
const DOCKER_SOCKETS = { home: ['.orbstack/run', '.docker/run'], system: ['/private/var/run/docker.sock', '/var/run/docker.sock'] };

/** A path with its symbolic links resolved, as the sandbox sees it. One that doesn't exist (yet) is resolved as far
 *  as it does exist. */
function realPath(p) {
  const rest = [];
  for (let cur = path.resolve(String(p)); ;) {
    try { return path.join(fs.realpathSync(cur), ...rest); } catch { /* go up */ }
    const up = path.dirname(cur);
    if (up === cur) return path.resolve(String(p));
    rest.unshift(path.basename(cur)); cur = up;
  }
}
/** Feature 14: the sandbox's blocked list as Ladoa's own file reading uses it (files.mjs): [kind, real path], kind
 *  'literal' (that file) or 'subpath' (that folder and all in it). The same list, never a copy. */
export const blockedPaths = (home) => BLOCKED(realPath(home), ownBlocked(home));
/** Ladoa's own folders in the root as the sandbox blocks them, as real paths. */
const ownBlocked = (home) => blockedInRoot(home).map(([k, p]) => [k, realPath(p)]);
const inside = (p, dir) => p === dir || p.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep);

/** The sandbox profile for a hand-off in `project`: { profile, reads, docker }. reads is how many of the owner's
 *  folders pi can read (the project, the other "projects" and "readOnly"); docker is whether this project is in "docker".
 *  In the profile a later rule wins over an earlier one, so the order is the policy: the blocked paths come last. */
export function sandboxProfile({ home, project, settings, tmpdir = os.tmpdir(), volumes = VOLUMES, privatePort = 0 }) {
  const q = (p) => { if (/[\0\n\r]/.test(p)) throw new Error(`a folder name with a line break in it (${JSON.stringify(p)})`); return `"${p.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`; };
  const rule = ([kind, p]) => `(${kind} ${q(p)})`;
  const sub = (list) => list.map((p) => rule(['subpath', p])).join(' ');
  const uniq = (list) => [...new Set(list)];
  const h = realPath(home), proj = realPath(project), vol = realPath(volumes);
  const others = uniq(settings.projects.map((p) => realPath(p.dir))).filter((p) => p !== proj);
  const readOnly = uniq((settings.readOnly ?? []).map(realPath)).filter((p) => p !== proj);
  const tools = uniq((settings.toolFolders ?? []).map(realPath));
  const docker = (settings.docker ?? []).some((d) => realPath(d) === proj);
  const agent = realPath(path.join(home, PI_HOME, 'agent'));
  const temp = uniq([...TEMP, realPath(tmpdir)].flatMap((t) => (path.basename(t) === 'T' && t.startsWith('/private/var/folders/') ? [t, path.join(path.dirname(t), 'C')] : [t])));
  // Readable inside the home folder, beyond the owner's listed folders: pi's own folder, the shell's start-up files,
  // the tool folders, the folder an absolute "pi" command sits in, and (with Docker allowed) what docker reads.
  const own = [realPath(path.join(home, PI_HOME)), ...STARTUP.map((f) => path.join(h, f)), ...tools];
  if (path.isAbsolute(settings.pi)) own.push(path.dirname(realPath(settings.pi)), path.dirname(path.resolve(settings.pi)));
  const dockerReads = DOCKER_READS.map((d) => `${h}/${d}`);
  const dockerSockets = [...DOCKER_SOCKETS.home.map((d) => rule(['subpath', `${h}/${d}`])), ...DOCKER_SOCKETS.system.map((d) => rule(['literal', d]))].join(' ');
  const listed = uniq([proj, ...others, ...readOnly]);
  // A folder listed through a symbolic link (~/gdrive) is allowed by its real path; the link itself has to be readable
  // too, for the path as the owner wrote it to work.
  const links = [];
  const below = (at, top) => inside(at, top) && at !== top;
  for (const p of [project, ...settings.projects.map((x) => x.dir), ...(settings.readOnly ?? []), ...(settings.toolFolders ?? [])]) {
    for (let at = path.resolve(String(p)); below(at, path.resolve(home)) || below(at, path.resolve(volumes)); at = path.dirname(at)) {
      try { if (fs.lstatSync(at).isSymbolicLink()) links.push(path.join(realPath(path.dirname(at)), path.basename(at))); } catch { /* not there */ }
    }
  }
  // The startup disk also appears among the external drives, as a link to "/". The link stays readable, so a path
  // written through it works; what it leads to is under the other rules.
  let startup = [];
  try { startup = fs.readdirSync(vol).map((n) => path.join(vol, n)).filter((p) => { try { return fs.lstatSync(p).isSymbolicLink() && fs.realpathSync(p) === path.parse(p).root; } catch { return false; } }); } catch { /* no such folder */ }
  const readable = uniq([...own, ...(docker ? dockerReads : []), ...listed]);
  // The folders above a readable one can be seen to exist (so a path can be walked), but not listed or read. The
  // same goes for the drives folder itself, and the folders above a listed folder on an external drive.
  const above = new Set([vol]);
  const climb = (p, top) => { for (let up = path.dirname(p); inside(up, top); up = path.dirname(up)) { above.add(up); if (up === top) break; } };
  for (const p of [...readable, ...links]) { climb(p, h); climb(p, vol); }
  // Listed folders pi must not write: every one but the project. One that holds the project is left to the
  // deny-everything rule; one inside the project, or anywhere else, is denied after the project is allowed, so
  // "readOnly" and other projects win over the project they sit in.
  const noWrite = uniq([...others, ...readOnly, ...tools]).filter((p) => !inside(proj, p));
  const lines = [
    '(version 1)',
    '(allow default)', // the network, processes and everything outside the rules below are left as they are
    // Round 4, E6d: in private mode pi's run reaches one address and no other. The kernel refuses the rest, so this
    // is not a promise about pi's own settings but a limit on the process (guarantee 12).
    ...(privatePort ? [';; private mode: no connection but the local model on this Mac',
      '(deny network*)',
      `(allow network-outbound (remote ip "localhost:${Number(privatePort)}"))`,
      '(allow network-outbound (remote unix-socket))',
      '(allow network-bind (local ip "localhost:*"))'] : []),
    ';; writing: nowhere, but temporary folders, what pi must write of its own, and the project',
    '(deny file-write* (subpath "/"))',
    `(allow file-write* ${sub([...WRITE_ALWAYS, ...temp])})`,
    `(allow file-write* ${PI_WRITES.map(([kind, f]) => rule([kind, path.join(agent, f)])).join(' ')})`,
    `(allow file-write* (subpath ${q(proj)}))`,
    ...(noWrite.length ? [`(deny file-write* ${sub(noWrite)})`] : []),
    ';; reading: nothing in the home folder, but pi\'s own folder, start-up files, tool folders and the listed folders',
    `(deny file-read* (subpath ${q(h)}))`,
    ';; nor on an external drive, but in a listed folder there',
    `(deny file-read* (subpath ${q(vol)}))`,
    `(allow file-read-metadata ${[...above].map((p) => rule(['literal', p])).join(' ')})`,
    `(allow file-read* ${sub(readable)})`,
    ...(links.length || startup.length ? [`(allow file-read* ${uniq([...links, ...startup]).map((p) => rule(['literal', p])).join(' ')})`] : []),
    ';; programs that act outside the sandbox, Apple Events, and Docker',
    `(deny process-exec* ${NO_EXEC.map((p) => rule(['literal', p])).join(' ')})`,
    '(deny appleevent-send)',
    ...(docker ? [] : [`(deny network-outbound (remote unix-socket ${dockerSockets}))`]),
    ';; blocked whatever is listed above',
    `(deny file-read* file-write* ${BLOCKED(h, ownBlocked(home)).map(rule).join(' ')})`,
  ];
  return { profile: `${lines.join('\n')}\n`, reads: listed.length, docker, private: !!privatePort };
}

// ---- private mode (round 4, E6d, the owner, 2026-12-19)
// pi works in private mode too, on the local model he names in settings/pi.json. Ladoa never reads or rewrites
// pi's own settings: it starts that one run with an agent directory of its own, holding nothing but the model list
// it writes itself, and passes his skills, extensions and prompt templates by path (pi loads them for the run; the
// paths are passed, never opened). Nothing is switched back afterwards, because nothing of pi's was switched.
export const PRIVATE_NO_MODEL = 'In private mode pi only runs on a local model, and none is set. Put its address and name under "private" in ~/Ladoa/settings/pi.json. Nothing was sent.';
export const PRIVATE_OFF_ADDRESS = 'In private mode pi only runs on a local model on this Mac: "private" in ~/Ladoa/settings/pi.json needs an address like http://127.0.0.1:8080/v1. Nothing was sent.';
export const PRIVATE_NO_SANDBOX = 'In private mode pi runs sandboxed or not at all, and the sandbox is off ("sandbox" in ~/Ladoa/settings/pi.json). Nothing was sent.';
export const PRIVATE_NO_COMMAND = 'In private mode pi is started without your shell, so it needs its full path: put it as "pi" in ~/Ladoa/settings/pi.json (from `which pi` in Terminal). Nothing was sent.';
/** Said aloud and shown in the Send bubble: the model, by name, never its address. */
export const privateModelLine = (name) => `In private mode, pi will use the local model ${name}.`;
const PRIVATE_PROVIDER = 'ladoa-local';
// Everything else is left out of pi's environment in private mode, so no key, token or address of a provider is in
// reach even if pi were somehow asked for another model.
const KEEP_ENV = ['PATH', 'HOME', 'TMPDIR', 'TMP', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TERM', 'USER', 'LOGNAME', 'SHELL'];
const RESOURCES = [['--skill', 'skills'], ['--extension', 'extensions'], ['--prompt-template', 'prompts']];
/** His own pi folder, from pi's own rule: PI_CODING_AGENT_DIR, or ~/.pi/agent. Nothing in it is opened or changed. */
export const piAgentDir = (env = process.env, home = os.homedir()) => String(env.PI_CODING_AGENT_DIR ?? '').trim() || path.join(home, PI_HOME, 'agent');
/** What pi is given for one private run: the agent directory of Ladoa's own, the model named for that run, his
 *  resources by path, and the environment, built from an allowlist. → { why } when pi is refused in private mode. */
export function privateRun({ home, settings, env = process.env, exists = (p) => { try { return fs.existsSync(p); } catch { return false; } } }) {
  const p = settings?.private ?? {};
  const name = String(p.name ?? '').trim(), address = String(p.address ?? '').trim();
  if (!address && !name) return { why: PRIVATE_NO_MODEL };
  const base = localAddress(address);
  if (!base) return { why: PRIVATE_OFF_ADDRESS };
  if (!name) return { why: PRIVATE_NO_MODEL };
  if (settings?.sandbox === false) return { why: PRIVATE_NO_SANDBOX };
  const port = Number(/:(\d+)/.exec(base)[1]);
  const agentDir = path.join(placesOf(home).pi, 'private');
  const models = { providers: { [PRIVATE_PROVIDER]: { name: 'The local model on this Mac', api: 'openai-completions', baseUrl: base, apiKey: 'local', models: [{ id: name, name }] } } };
  const his = piAgentDir(env, home);
  const resources = RESOURCES.flatMap(([flag, d]) => (exists(path.join(his, d)) ? [flag, path.join(his, d)] : []));
  const args = ['--agent-dir', agentDir, '--model', `${PRIVATE_PROVIDER}/${name}`, '--offline', ...resources];
  const out = {};
  for (const k of KEEP_ENV) if (env[k] !== undefined) out[k] = env[k];
  out.PI_OFFLINE = '1';
  return { agentDir, name, address: base, port, args, env: out, models, resources };
}

/** Why a profile can't be applied on this Mac, or '' when it can: sandbox-exec is run once with it, on /usr/bin/true. */
export function sandboxProblem(profile, exec = SANDBOX_EXEC) {
  try {
    const r = spawnSync(exec, ['-p', profile, '/usr/bin/true'], { encoding: 'utf8', timeout: 10_000 });
    if (r.error) return r.error.code === 'ENOENT' ? `${exec} is missing` : r.error.message;
    if (r.status !== 0) return clip((r.stderr || '').trim().split('\n').filter(Boolean).at(-1) || `sandbox-exec exited with ${r.status ?? r.signal}`, 160);
    return '';
  } catch (e) { return e.message; }
}

// ---- the settings
// Every setting has its default here and nowhere else, and every one is written to the reference files beside the
// owner's the settings files at start-up (reference.mjs), so none has a value the owner can't see.
// voice: the Mac voice when the natural one isn't used ('' = the system voice). Feature 21: one look, so the one voice;
// Daniel (British English, shipped with macOS) by default, as the JARVIS look had. "voices" (one per look) is no longer read.
const HOME_CORNERS = ['bottom-left', 'bottom-right', 'top-left', 'top-right']; // the first is the default
// How far the character keeps from the screen's edges, in body radii: the same numbers as the overlay's home.js
// (settings.test.mjs checks they match).
const HOME_MARGINS = { corner: { side: 2.4, top: 2.4, bottom: 1.9 }, edge: { side: 1.6, top: 1.8, bottom: 1.5 } };
export const NEVER_LOOK = ['1Password', 'Bitwarden', 'KeePassXC', 'Keychain Access', 'Passwords', 'Messages']; // guard.mjs
/** The sizes, times and counts, set under "limits": each a number from min to max (whole: no fractions). One that is
 *  missing or out of range uses its default and is named at start-up. */
export const LIMITS = {
  approvalBubbleChars: { default: 600, min: 200, max: 5000, whole: true }, // characters of a prompt the Send bubble holds; longer ones are also saved to pending.txt
  promptChars: { default: 8000, min: 500, max: 100_000, whole: true }, // the longest prompt ask_pi takes
  piReplyChars: { default: 3000, min: 200, max: 50_000, whole: true }, // characters of pi's last reply the model is given
  stepBubbleSeconds: { default: 4, min: 0.5, max: 60 }, // between step bubbles: a burst of steps shows as one line, the latest
  answerWaitMinutes: { default: 10, min: 1, max: 120 }, // how long a Send bubble waits for an answer (read when Ladoa starts)
  gitTimeoutSeconds: { default: 30, min: 5, max: 600 }, // each git command of an undo snapshot
  morningBriefingWindowHours: { default: 4, min: 0.25, max: 24 }, // how long after its time the morning briefing is still given
  snapshotMaxFileMB: { default: 2, min: 0.1, max: 100 }, // a new file bigger than this is left out of an undo snapshot
  snapshotMaxFiles: { default: 5000, min: 1, max: 100_000, whole: true }, // new files in one undo snapshot
  routinesShown: { default: 12, min: 1, max: 100, whole: true }, // routines the model is told about
  piUpdateChars: { default: 220, min: 80, max: 600, whole: true }, // feature 41: the longest update on pi's work accepted from the model
  piSummaryChars: { default: 400, min: 120, max: 1200, whole: true }, // feature 41: the longest closing summary accepted from the model
  piStatements: { default: 3, min: 0, max: 10, whole: true, zero: 'pi\'s own statements are left out of the digest' }, // feature 41: pi's own statements in one digest
  piStatementChars: { default: 300, min: 50, max: 2000, whole: true }, // feature 41: the length of each
  piNamesSaid: { default: 3, min: 1, max: 20, whole: true }, // feature 41: file or package names said in one line before "and N more"
  piUpdateSeconds: { default: 15, min: 3, max: 60 }, // feature 41: the time an update's request may take before code's own sentence is used
  noteMaxChars: { default: 20_000, min: 1000, max: 1_000_000, whole: true }, // characters of a note written or read in one go
  notesSearched: { default: 5000, min: 10, max: 100_000, whole: true }, // notes looked through in a search
  noteTitleOnlyBytes: { default: 300_000, min: 1000, max: 10_000_000, whole: true }, // a bigger note is searched by its title only
  notesShown: { default: 5, min: 1, max: 20, whole: true }, // round 4, E4: notes a search gives a model, with their matching lines (was 8, fixed)
  frontLookupMs: { default: 900, min: 100, max: 5000, whole: true }, // how long the look-up of the app in front may take
  frontReuseSeconds: { default: 8, min: 1, max: 60 }, // how long the look-up made when you stop talking stays good
  calendarTimeoutSeconds: { default: 20, min: 2, max: 60 }, // each request to Super Productivity (not the 1-second "is it there?" check)
  answerWindowSeconds: { default: 10, min: 3, max: 30 }, // how long the microphone stays open by itself after Ladoa has asked something
  answerFinishSeconds: { default: 12, min: 1, max: 30 }, // round 4, E6 (the owner, 2026-12-17): the longest a window waits past its end while he is still speaking, so he is never cut off mid-answer
  questionSeconds: { default: 120, min: 30, max: 600, whole: true }, // the owner, 2026-12-05: how long a request's question waits for an answer; then nothing is saved and the request ends
  mentionedMinutes: { default: 5, min: 0, max: 60, whole: true, zero: 'off: "it", "that one" and the like go on as said' }, // follow-ups (the owner, 2026-12-09, item 3): how long the to-dos Jarvis named are kept for "that one", "the first one" and the like in his next request
  routineGapMinutes: { default: 2, min: 1, max: 30, whole: true }, // the memory plan, step 3.2 (routines.mjs): requests further apart than this aren't one after the other
  routineDays: { default: 3, min: 2, max: 14, whole: true }, // on how many days he must have asked for the same in the same order
  routineKeepDays: { default: 30, min: 7, max: 120, whole: true }, // how long a day it was seen on counts
  ownQuestionGapSeconds: { default: 120, min: 0, max: 1800, whole: true, zero: 'no gap: one may follow the last at once, and come right after start-up' }, // round 3, item 1 (the owner, 2026-12-06): questions code starts by itself (a wording to learn, the open items, check-ins, the calendar's, a pending one asked again) come one at a time, this long after the last one ended and after start-up
  exchangeEndSeconds: { default: 20, min: 5, max: 600 }, // quiet time after Ladoa's last reply that ends an exchange (a pending question is then raised)
  pendingKeepHours: { default: 24, min: 1, max: 720 }, // a question nobody answered is dropped when it is older than this
  missionRefreshSeconds: { default: 5, min: 1, max: 60, whole: true }, // feature 21, part b: how often Mission Control's time-driven values (the clock, the now line, memory) refresh while a page with one is shown
  ledgerDays: { default: 90, min: 7, max: 3650, whole: true }, // feature 32: days of lines the ledger keeps (ledger.jsonl: one line per request to any model, never its content)
  spokenQuestionChars: { default: 200, min: 40, max: 1000, whole: true }, // characters of a question (or of a hand-off's first sentence) that are said aloud
  heardLineChars: { default: 80, min: 20, max: 300, whole: true }, // characters of a phrase that wasn't taken, as shown in the bubble's last line
  kokoroTimeoutSeconds: { default: 20, min: 2, max: 120 }, // how long the natural voice may take over one sentence (and, six times that, to start) before the macOS voice takes over
  historyTokens: { default: 40_000, min: 20_000, max: 500_000, whole: true }, // feature 24: tokens sent in one request at which the older part of the conversation is folded into a summary (never later than three quarters of what a request may hold)
  kokoroSentenceChars: { default: 120, min: 40, max: 1000, whole: true }, // a sentence longer than this is split at a clause before the natural voice makes it
  openItemAskDays: { default: 7, min: 1, max: 60, whole: true }, // feature 18: days an open item stays open before the evening review asks whether to keep it or let it go
  reviewQuestions: { default: 3, min: 1, max: 20, whole: true }, // feature 18: questions about to-dos that need a new time, asked at most each time (after the review, in the morning)
  pageRebuildQuietMinutes: { default: 15, min: 0, max: 1440, whole: true, zero: 'never' }, // feature 24: quiet minutes, with the character at rest at home and nothing on screen, after which the overlay page is rebuilt (rebuild.mjs)
  checkInsPerDay: { default: 6, min: 1, max: 30, whole: true }, // feature 25: check-ins ("Is it done?") at most in a day
  checkInAgainMinutes: { default: 30, min: 5, max: 240, whole: true }, // feature 25: after "still on it", the check-in comes again this much later
  atRiskHours: { default: 24, min: 1, max: 168, whole: true }, // feature 31: a to-do due within this many hours with no block that ends before its due time is a deadline at risk
  queueGiveMost: { default: 3, min: 1, max: 20, whole: true }, // feature 31: things from the quiet queue given at most at one exchange's end; the rest wait, counted on the character
  fileReadChars: { default: 20_000, min: 1000, max: 100_000, whole: true }, // feature 14: characters of a file in one read; the rest comes in further parts
  fileListEntries: { default: 300, min: 20, max: 2000, whole: true }, // feature 14: entries in one listing of a folder
  fileSearchFiles: { default: 2000, min: 100, max: 20_000, whole: true }, // feature 14: files looked through in one search or find
  fileSearchBytes: { default: 1_000_000, min: 10_000, max: 20_000_000, whole: true }, // feature 14: a larger file is skipped by a search
  fileMatches: { default: 50, min: 5, max: 500, whole: true }, // feature 14: matching lines (or files found) given back by one search or find
  filesPerRequest: { default: 10, min: 1, max: 50, whole: true }, // feature 14: reads (a part of a file, or a search's lines) in one request
  localFileChars: { default: 6000, min: 1000, max: 20_000, whole: true }, // feature 14: characters of a file in one read on the local route
  factsPerRequest: { default: 15, min: 0, max: 40, whole: true, zero: 'no remembered fact is sent' }, // the owner's second queue, item 3: remembered facts sent with a request at most; round 2, item 4: only those sharing words with it, once in a conversation
  noteEditLines: { default: 40, min: 5, max: 200, whole: true }, // feature 14: changed lines shown in a note edit's bubble before "and N more lines"
  findMatches: { default: 8, min: 1, max: 20, whole: true }, // feature 40: matches on the card of a search for a file anywhere
  findSeconds: { default: 3, min: 1, max: 15 }, // feature 40: how long Spotlight is waited for
  maskEntries: { default: 500, min: 1, max: 5000, whole: true }, // feature 34: entries on the masking list that are used
  watchdogSeconds: { default: 60, min: 20, max: 600, whole: true, off: true, zero: 'off: the shell watches no heartbeat' }, // the owner, 2026-12-03: seconds without a line from the sidecar after which the shell ends and restarts it (watchdog.mjs, watchdog.rs)
};
// Feature 14: what may send a file's contents to a model ("fileContents"). ask: his own words in that request name
// the file, or he said yes to a bubble naming exactly the files; free: any read at his request in that turn.
export const FILE_CONTENTS = ['ask', 'free'];
// The voice that speaks ("voiceEngine"): Kokoro, kept loaded in a helper process (kokorovoice.mjs), or the macOS voice.
export const VOICE_ENGINES = ['kokoro', 'system'];
const text = (max) => (v) => typeof v === 'string' && !!v.trim() && v.length <= max && !/[\0\n\r]/.test(v);
/** The parts of "kokoro". python: the Python that has mlx_audio (used only if it is a full path to a program that
 *  exists, with the versions tested, TESTED_VOICE; "" by default, round 5, T4); model: its name as downloaded, or a folder; voice: one that ships with the model; lang: the model's
 *  language letter; speed: 1 is the voice's own pace. */
export const KOKORO = {
  python: { default: '', ok: (v) => v === '' || text(1000)(v) }, // round 5, T4 (Q13): off until the setup or he names one
  model: { default: 'mlx-community/Kokoro-82M-bf16', ok: (v) => text(300)(v) && (/^[\w.-]+\/[\w.-]+$/.test(v) || v.startsWith('/') || v.startsWith('~/')) },
  // One voice, or two of one language joined by a comma, blended equally (the owner, 2026-11-29); why: the plain line.
  voice: { default: 'bm_george', ok: (v) => !voiceProblem(v), why: voiceProblem },
  lang: { default: 'b', ok: (v) => typeof v === 'string' && /^[a-z]$/.test(v) },
  speed: { default: 1.05, min: 0.5, max: 2, ok: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0.5 && v <= 2 },
  // Feature 24: what the helper tells MLX when it starts. cacheMB: freed memory MLX keeps for reuse (0: none).
  // memoryMB: what MLX aims to stay under while it makes a sentence; it goes over when one step needs more.
  cacheMB: { default: 0, min: 0, max: 16384, ok: (v) => Number.isInteger(v) && v >= 0 && v <= 16384 },
  memoryMB: { default: 400, min: 100, max: 16384, ok: (v) => Number.isInteger(v) && v >= 100 && v <= 16384 },
  // Feature 24: minutes without a sentence after which the helper is ended to give its memory back (0: never).
  sleepAfterMinutes: { default: 0, min: 0, max: 1440, ok: (v) => Number.isInteger(v) && v >= 0 && v <= 1440 },
  // The owner, 2026-11-28: how long a reply ready while the helper is still loading at start waits for it before the
  // Mac's voice speaks it. (The helper is started with Ladoa, as since feature 16.)
  waitAtStartSeconds: { default: 8, min: 0, max: 30, ok: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 30 },
};
/** Feature 21: the orb. size: across, in points (the owner, 2026-11-28); the rest of its design stays in code (orb.js). */
/** The owner's values for the orb's look (2026-11-17), as orb.js draws them. Shown in reference/voice-and-persona.json. */
export const ORB_DESIGN = { disc: 100, line: 1, ticks: 36, hue: 194, count: 700, thick: 20, size: 1, speed: 50 };
export const ORB = {
  size: { default: 100, min: 80, max: 140, ok: (v) => Number.isInteger(v) && v >= 80 && v <= 140 },
};
/** Feature 21, part b (the owner, 2026-11-28 17:53): Mission Control's window. hideFromSharing: macOS is asked to
 *  leave the window out of other apps' screen sharing and screenshots (content protection). Not claimed anywhere
 *  until the owner has checked it in a real call. */
export const MISSION_CONTROL = {
  hideFromSharing: { default: true, ok: (v) => typeof v === 'boolean' },
};
/** Round 2, item 7 (the owner, 2026-12-04): "claude", Claude's route. confirmChanges: a change Claude chose to a to-do
 *  or the calendar is shown for a yes before it is saved (false: saved at once, still with code's times, one change per
 *  request and code's line). Separate from local.confirmChanges. Protecting: a wrong value refuses requests. */
export const CLAUDE = {
  confirmChanges: { default: true, ok: (v) => typeof v === 'boolean' },
  // Round 3, item 2: the change shown for a yes is said in Claude's own words (the ask field of the same call), when
  // code's checks pass (worded.mjs); the bubble keeps code's question. false: code's question is said. On by default:
  // set W showed the question's bubble no later with the field (median +0.09 s, the owner's limit 0.3 s).
  wordQuestions: { default: true, ok: (v) => typeof v === 'boolean' },
};
/** Feature 44 (queue item 8a): "company". on: the phrase "we have company" is matched by code (company.mjs); false: it
 *  isn't, and company kept from before is ignored. Protecting: a wrong value refuses requests. */
export const COMPANY = {
  on: { default: true, ok: (v) => typeof v === 'boolean' },
};
/** Feature 42 (queue item 8b): "selfCheck". on: what needs the owner is said unasked (false: only shown in Mission
 *  Control and given when asked "is everything all right?"); everyMinutes: how often it looks; diskFreeGB: below this
 *  much free space on the disk, it is a problem. */
export const SELF_CHECK = {
  on: { default: true, ok: (v) => typeof v === 'boolean' },
  everyMinutes: { default: 15, min: 5, max: 240, ok: (v) => Number.isInteger(v) && v >= 5 && v <= 240 },
  diskFreeGB: { default: 10, min: 1, max: 500, ok: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 1 && v <= 500 },
};
/** Feature 45 (queue item 8c): "layingOut". on: one line before each of today's blocks; minutesBefore: how long before
 *  it starts; spokeMinutes: a block whose to-do he (or a check-in, reminder or briefing) named this recently is skipped. */
export const LAYING_OUT = {
  on: { default: true, ok: (v) => typeof v === 'boolean' },
  minutesBefore: { default: 5, min: 1, max: 60, ok: (v) => Number.isInteger(v) && v >= 1 && v <= 60 },
  spokeMinutes: { default: 15, min: 0, max: 120, ok: (v) => Number.isInteger(v) && v >= 0 && v <= 120 },
};
/** Feature 43 (queue item 8d): "welcomeBack". on: one line on his return after an absence; afterMinutes: how long
 *  without keyboard or mouse input counts as an absence. */
export const WELCOME_BACK = {
  on: { default: true, ok: (v) => typeof v === 'boolean' },
  afterMinutes: { default: 30, min: 5, max: 480, ok: (v) => Number.isInteger(v) && v >= 5 && v <= 480 },
};
/** Round 2, item 3 (the catalogue plan's step 4, with the owner's answers of 2026-12-01): "tools". core: the tools sent
 *  with every request on Claude's route; the others are reached through the look-up (more_tools, use_tool), which is
 *  always sent. Read when a conversation starts, so the list never changes during one: a change takes effect at the next
 *  fresh conversation. Not protecting: a name that isn't a tool's gives the notice and the default. */
export const LOOKUP_TOOLS = Object.freeze(['more_tools', 'use_tool']);
const CORE_NAMES = new Set(CATALOGUE.rows.filter((r) => (r.kind === 'tool' || r.kind === 'server') && !LOOKUP_TOOLS.includes(r.name)).map((r) => r.name));
const CORE_WHY = (v) => {
  if (!Array.isArray(v) || !v.every((n) => typeof n === 'string')) return 'should be a list of tool names, each in quotes';
  const bad = v.filter((n) => !CORE_NAMES.has(n));
  if (bad.length) return `${bad.slice(0, 5).map((n) => JSON.stringify(n.slice(0, 40))).join(', ')} ${bad.length === 1 ? 'is not a tool' : 'are not tools'} (Mission Control lists them, under Systems → Tools)`;
  if (new Set(v).size !== v.length) return 'a name is there twice';
  return null;
};
export const TOOLS = {
  core: { default: ['take_screenshot', 'read_window', 'open', 'show_day', 'list_commitments', 'remember_commitment', 'update_commitment', 'schedule_block', 'unschedule_block', 'move_block', 'show_list', 'write_note', 'search_notes', 'read_note', 'read_file', 'find_files', 'ask_pi', 'stop_pi', 'open_mission_control', 'close_mission_control', 'stand_down', 'review_day', 'whats_waiting', 'what_left', 'self_check', 'give_briefing', 'what_carried_over', 'web_search'],
    ok: (v) => !CORE_WHY(v), why: CORE_WHY },
};
/** The owner's second queue, item 5 (39a): "understanding". on: the harmless actions are matched by meaning
 *  (meaning.mjs, meanings.json), the wordings he taught among them; false: today's phrase tables only. nearly: near words
 *  (one target word heard exactly, the other near). learn: "ask" (a wording the model's tool acted on is learned after
 *  his yes), "quiet" (learned without asking), "off". learn is protecting (his words are kept on disk until Forget):
 *  a wrong value refuses requests. privateTitles (item 6, step 5): the private to-dos' titles go into the recogniser's
 *  word list too (hearing.mjs); left out by default (the owner, 2026-12-01). */
export const LEARN_MODES = Object.freeze(['ask', 'quiet', 'off']);
export const UNDERSTANDING = {
  on: { default: true, ok: (v) => typeof v === 'boolean' },
  nearly: { default: true, ok: (v) => typeof v === 'boolean' },
  learn: { default: 'ask', ok: (v) => LEARN_MODES.includes(v) },
  // Round 3, item 6 (the owner, 2026-12-07, answer 4): the sentence shapes (shapes.mjs), apart from the wordings. "ask":
  // a shape is kept after his yes to a bubble; "quiet": kept without asking; "off": none kept, and those kept aren't
  // used. Protecting: the frame words are kept on disk, in shapes.json, until Forget.
  learnShapes: { default: 'ask', ok: (v) => LEARN_MODES.includes(v) },
  privateTitles: { default: false, ok: (v) => typeof v === 'boolean' },
};
/** The parts of "persona": how Ladoa speaks, and nothing about what it may do (persona.mjs). address may be "". */
export const PERSONA = {
  name: { default: 'Jarvis', ok: text(40) },
  address: { default: 'sir', ok: (v) => v === '' || (text(30)(v) && /^[\p{L}\p{M}' .-]+$/u.test(v)) },
  manner: { default: 'calm, precise, formally polite, loyal', ok: text(200) },
  humour: { default: 'dry and rare', ok: text(100) },
  maxSentences: { default: 2, min: 1, max: 5, ok: (v) => Number.isInteger(v) && v >= 1 && v <= 5 },
  beats: { default: ['One moment, sir.', 'Checking now, sir.', 'Right away, sir.'], ok: (v) => Array.isArray(v) && v.length >= 1 && v.length <= 40 && v.every(text(60)) },
  // How often the form of address is used, by the app's lines and the model's replies together; 0: always.
  addressEverySeconds: { default: 180, min: 0, max: 86400, ok: (v) => Number.isInteger(v) && v >= 0 && v <= 86400 },
};
/** Feature 33: the parts of "standDown". phrase: one to four words, letters only, none of them a phrase Ladoa already
 *  acts on (STAND_RESERVED) and not only small words. shortcut: a key with at least one modifier, as the shell's
 *  shortcuts are written ("Control+Alt+Period"). endsAtDayTurn: it ends by itself at calendar.dayTurnsAt. waitSeconds:
 *  how long the phrase must have been all that was heard, with nothing more said, before it counts. */
const STAND_MODS = ['control', 'ctrl', 'alt', 'option', 'shift', 'super', 'command', 'cmd', 'meta', 'cmdorctrl', 'commandorcontrol'];
const standPlain = (t) => String(t ?? '').toLowerCase().replace(/['’`]/g, '').split(/[^\p{L}]+/u).filter(Boolean).join(' ');
export const STAND_RESERVED = () => [...YES_WORDS, ...NO_WORDS, ...SEND_WORDS, ...DONT_WORDS, ...HANDS_FREE_SEND, ...CLOSING_PHRASES, ...DISMISS_PHRASES, ...BARE_NO_PHRASES, ...WAKE_PHRASES.map((p) => p.join(' ')), ...[...MISSION_OPEN_PHRASES, ...MISSION_CLOSE_PHRASES].map((p) => p.join(' ')), ...PRIVATE_PHRASES, ...BACK_PHRASES, ...SPOKEN_USE.map((p) => p.toLowerCase()), ...[...COMPANY_ON_PHRASES, ...COMPANY_OFF_PHRASES, ...CHECK_PHRASES].map(standPlain), ...LEAVE_WORDS, ...DROP_WORDS, ...REVIEW_PHRASES, ...KEEP_WORDS, ...GO_WORDS, ...KEEP_ALL_WORDS, ...GO_ALL_WORDS, ...MOVE_WORDS, ...SECOND_WORDS, ...THAT_WORDS, ...NEW_WORDS, ...WAITING_PHRASES, ...CHECK_DONE_WORDS, ...STILL_WORDS, ...NOT_YET_WORDS].map(standPlain);
export const STAND_DOWN = {
  phrase: { default: 'stand down', ok: (v) => { if (!text(40)(v) || !/^[\p{L}' -]+$/u.test(v)) return false; const w = standPlain(v); const n = w.split(' ').length; return !!w && n <= 4 && !STAND_RESERVED().includes(w) && !w.split(' ').every((x) => [...STAND_FILL, ...FILLER_WORDS].includes(x)); } },
  shortcut: { default: 'Control+Alt+Period', ok: (v) => { if (!text(60)(v)) return false; const p = v.split('+').map((x) => x.trim()); return p.length >= 2 && p.slice(0, -1).every((m) => STAND_MODS.includes(m.toLowerCase())) && /^[A-Za-z][A-Za-z0-9]{0,19}$/.test(p.at(-1)) && !STAND_MODS.includes(p.at(-1).toLowerCase()); } },
  endsAtDayTurn: { default: true, ok: (v) => typeof v === 'boolean' },
  waitSeconds: { default: 1.5, min: 0.5, max: 3, ok: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0.5 && v <= 3 },
};
/** Features 25 and 31: the parts of "speaking". What Ladoa says unasked comes only for the kinds switched on here, and
 *  at most perHour times an hour (0: none; it all waits in the quiet queue). Reminders the owner set always speak and
 *  don't count. awayMinutes: with no keyboard or mouse input for that long, what is said unasked waits (0: off).
 *  quietInCalls: while another app uses the microphone, it waits too. */
export const SPEAKING_KINDS = ['briefing', 'review', 'checkIn', 'deadlineAtRisk', 'calendarLine', 'notice'];
const onOff = { default: true, ok: (v) => typeof v === 'boolean' };
export const SPEAKING = {
  perHour: { default: 3, min: 0, max: 30, ok: (v) => Number.isInteger(v) && v >= 0 && v <= 30 },
  ...Object.fromEntries(SPEAKING_KINDS.map((k) => [k, { ...onOff }])),
  awayMinutes: { default: 10, min: 0, max: 240, ok: (v) => Number.isInteger(v) && v >= 0 && v <= 240 },
  quietInCalls: { ...onOff },
};
/** Feature 23: the parts of "local", the local model. address: "" (off) or http://127.0.0.1:<port>/v1, nothing else;
 *  model: the model's id as the server lists it ("" for the first it lists); whenOffline: used when the provider
 *  can't be reached; historyExchanges: its own last exchanges it is given; maxSteps: tool steps in one request;
 *  confirmChanges: a change the model chose is shown for a yes before it is saved (false: saved at once); start: how
 *  Ladoa starts the server itself (LOCAL_START). */
export const LOCAL_MODELS = ['e4b', 'e2b'];
export const LOCAL_START = {
  python: { default: '', ok: (v) => v === '' || (text(1000)(v) && v.startsWith('/')) },
  model: { default: 'e4b', ok: (v) => LOCAL_MODELS.includes(v) || isFullModel(v), why: (v) => (v && typeof v === 'object' ? fullModelWhy(v) : '') || undefined }, // round 3, item 3, step 2: or written out in full
  port: { default: 8080, min: 1024, max: 65535, ok: (v) => Number.isInteger(v) && v >= 1024 && v <= 65535 },
  sleepAfterMinutes: { default: 10, min: 0, max: 1440, ok: (v) => Number.isInteger(v) && v >= 0 && v <= 1440 },
  draft: { default: true, ok: (v) => typeof v === 'boolean' },
  waitSeconds: { default: 45, min: 10, max: 300, ok: (v) => Number.isInteger(v) && v >= 10 && v <= 300 },
};
export const LOCAL = {
  address: { default: '', ok: (v) => v === '' || (typeof v === 'string' && localAddress(v) !== null) },
  model: { default: '', ok: (v) => v === '' || (text(200)(v) && /^[\w./:@-]+$/.test(v)) },
  whenOffline: { default: true, ok: (v) => typeof v === 'boolean' },
  historyExchanges: { default: 4, min: 0, max: 20, ok: (v) => Number.isInteger(v) && v >= 0 && v <= 20 },
  maxSteps: { default: 4, min: 1, max: 8, ok: (v) => Number.isInteger(v) && v >= 1 && v <= 8 },
  confirmChanges: { default: true, ok: (v) => typeof v === 'boolean' },
  start: { default: null, ok: (v) => v !== null && typeof v === 'object' && !Array.isArray(v) },
};
/** The owner's queue, item 5 (2026-11-29): the shortcuts, in settings/listening.json. talk and typeToAsk: a pair of modifier
 *  keys from the pairs offered (writeChords), not the same pair; show, askAboutArea and list: at least one of
 *  Control, Alt or Command plus one key, as the shell takes them ("Control+Alt+KeyS"), none the same as another or
 *  as standDown.shortcut. A part settings/listening.json lacks is the one set before in the setup guide (switches.mjs). */
const DEFAULT_SHORTCUTS = { show: 'Control+Alt+KeyS', askAboutArea: 'Control+Alt+KeyA', list: 'Control+Alt+KeyL' };
const PAIR_WHY = (v) => (Array.isArray(v) && writeChords(process.platform).some((c) => samePair(c, v)) ? '' : `it should be one of the pairs ${writeChords(process.platform).map((c) => JSON.stringify(c)).join(', ')}`);
export const ACCEL_OK = (v) => typeof v === 'string' && v.length <= 60 && /^((Control|Alt|Shift|Command)\+)+[A-Za-z0-9]+$/.test(v) && /(Control|Alt|Command)\+/.test(v);
const ACCEL_WHY = (v) => (ACCEL_OK(v) ? '' : 'it should be at least one of Control, Alt or Command, then one key, like "Control+Alt+KeyS"');
export const SHORTCUTS = {
  talk: { default: ['control', 'option'], ok: (v) => !PAIR_WHY(v), why: PAIR_WHY },
  typeToAsk: { default: [...writeChords(process.platform)[0]], ok: (v) => !PAIR_WHY(v), why: PAIR_WHY },
  show: { default: DEFAULT_SHORTCUTS.show, ok: ACCEL_OK, why: ACCEL_WHY },
  askAboutArea: { default: DEFAULT_SHORTCUTS.askAboutArea, ok: ACCEL_OK, why: ACCEL_WHY },
  list: { default: DEFAULT_SHORTCUTS.list, ok: ACCEL_OK, why: ACCEL_WHY },
};
function partDefaults(table) { return Object.fromEntries(Object.entries(table).map(([k, v]) => [k, Array.isArray(v.default) ? [...v.default] : table === LOCAL && k === 'start' ? partDefaults(LOCAL_START) : v.default])); }
const limitDefaults = () => Object.fromEntries(Object.entries(LIMITS).map(([k, v]) => [k, v.default]));
const limitOk = (name, v) => typeof v === 'number' && Number.isFinite(v) && ((v === 0 && LIMITS[name].off === true) || (v >= LIMITS[name].min && v <= LIMITS[name].max)) && (!LIMITS[name].whole || Number.isInteger(v)); // off: 0 is allowed too (watchdogSeconds)
// pi's own folder is a subfolder, so the settings file isn't in the folder pi is started in. "projects" is empty
// because the current project is always on the list, whatever it holds.
const DEFAULTS = (dir) => ({ project: `${dir}/pi/${PATHS.workspace}`, projects: [], pi: 'pi', private: { address: '', name: '' }, maxMinutes: 60, keepLogsDays: 30, autoSendReadOnly: 5, editYesByVoice: false, progressSeconds: 90, piUpdates: UPDATE_MODES[0], briefingWords: BRIEFING_WORDS[0], piUpdatesOwnWork: true, piWatch: { installs: [], network: [], pushes: [] }, routines: {}, briefings: {}, voice: 'Daniel', vault: `${dir}/vault`, dailyFolder: 'Daily', neverLook: [...NEVER_LOOK], sandbox: true, readOnly: [], calendar: calendarDefaults(), toolFolders: [], toolFoldersOff: [], docker: [], home: HOME_CORNERS[0], autoListenQuestions: false, allowActions: false, muteWhileTalking: true, talkKeys: true, shortcuts: partDefaults(SHORTCUTS), closingReply: 'Any time.', ownerName: '', speakNotices: true, files: true, fileContents: FILE_CONTENTS[0], findAnywhere: true, findDrives: true, findLeaveOut: [], masking: true, mask: Object.fromEntries(MASK_GROUPS.map((g) => [g, []])), measurePageRebuild: false, measureRequests: false, openApps: ['Super Productivity'], voiceEngine: VOICE_ENGINES[0], kokoro: partDefaults(KOKORO), orb: partDefaults(ORB), missionControl: partDefaults(MISSION_CONTROL), company: partDefaults(COMPANY), claude: partDefaults(CLAUDE), models: partDefaults(MODELS), venice: partDefaults(VENICE), selfCheck: partDefaults(SELF_CHECK), layingOut: partDefaults(LAYING_OUT), welcomeBack: partDefaults(WELCOME_BACK), understanding: partDefaults(UNDERSTANDING), tools: partDefaults(TOOLS), persona: partDefaults(PERSONA), standDown: partDefaults(STAND_DOWN), speaking: partDefaults(SPEAKING), local: partDefaults(LOCAL), limits: limitDefaults() });
/** The owner, 2026-11-28: the settings that protect something. A wrong value in one of these (or in a part of one) is
 *  treated like a file that can't be read: requests are refused until it is fixed (SettingsProblem). A wrong value in
 *  any other setting gets a notice and that setting's default, as before. "limits" itself, when it isn't an object,
 *  counts too: it holds the protecting limits. */
export const PROTECTING = ['mask', 'masking', 'neverLook', 'sandbox', 'readOnly', 'toolFoldersOff', 'findLeaveOut', 'files', 'fileContents', 'findAnywhere', 'findDrives', 'autoSendReadOnly', 'editYesByVoice', 'local', 'standDown', 'missionControl', 'company', 'claude', 'models', 'venice', 'piUpdates', 'briefingWords', 'maxMinutes', 'keepLogsDays', 'autoListenQuestions', 'allowActions', 'muteWhileTalking', 'talkKeys', 'limits.maskEntries', 'limits.fileReadChars', 'limits.localFileChars', 'limits.filesPerRequest', 'limits.piReplyChars', 'limits.piStatements', 'limits.piStatementChars', 'limits.factsPerRequest', 'understanding.learn', 'understanding.learnShapes'];
// A group that holds a protecting setting protects too, when it isn't an object at all ("understanding": its learn).
export const protects = (name) => name === 'limits' || PROTECTING.some((p) => name === p || name.startsWith(`${p}.`) || p.startsWith(`${name}.`));
const BOOL = 'should be true or false', FOLDERS = 'should be a list of folders, each in quotes', OBJ = 'should be an object, in { }';
const range = (t, whole = true) => `should be a ${whole ? 'whole ' : ''}number from ${t.min} to ${t.max}`;
/** What a protecting setting should be, in words, for the refusal line (never its value: it could be a private word). */
export const SHOULD = {
  mask: 'should be an object with the groups people, organisations, projects and other', masking: BOOL,
  neverLook: 'should be a list of app names, each in quotes', openApps: 'should be a list of app names, each in quotes', sandbox: BOOL,
  readOnly: FOLDERS, toolFoldersOff: FOLDERS, findLeaveOut: FOLDERS,
  files: BOOL, fileContents: `should be ${FILE_CONTENTS.map((v) => `"${v}"`).join(' or ')}`, findAnywhere: BOOL, findDrives: BOOL,
  autoSendReadOnly: 'should be a number of seconds, 0 or more', editYesByVoice: BOOL, get piUpdates() { return `should be ${UPDATE_MODES.map((v) => `"${v}"`).join(', ').replace(/, ([^,]*)$/, ' or $1')}`; }, // read when used: piwatch.mjs may still be loading
  briefingWords: `should be ${BRIEFING_WORDS.map((v) => `"${v}"`).join(' or ')}`, // the owner's second queue, item 4
  maxMinutes: 'should be a number of minutes above 0', keepLogsDays: 'should be a number of days, 0 or more', autoListenQuestions: BOOL, allowActions: BOOL, muteWhileTalking: BOOL, talkKeys: BOOL,
  local: OBJ, standDown: OBJ, limits: OBJ, 'local.start': OBJ, missionControl: OBJ, 'missionControl.hideFromSharing': BOOL, company: OBJ, 'company.on': BOOL, claude: OBJ, 'claude.confirmChanges': BOOL, 'claude.wordQuestions': BOOL, models: OBJ, ...MODELS_SHOULD, ...VENICE_SHOULD,
  understanding: OBJ, 'understanding.learn': `should be ${LEARN_MODES.map((v) => `"${v}"`).join(', ').replace(/, ([^,]*)$/, ' or $1')}`, 'understanding.learnShapes': `should be ${LEARN_MODES.map((v) => `"${v}"`).join(', ').replace(/, ([^,]*)$/, ' or $1')}`,
  'local.address': 'should be "" or http://127.0.0.1:<port>/v1', 'local.model': 'should be "" or the model\'s id as its server lists it',
  'local.whenOffline': BOOL, 'local.confirmChanges': BOOL, 'local.historyExchanges': range(LOCAL.historyExchanges), 'local.maxSteps': range(LOCAL.maxSteps),
  'local.start.python': 'should be "" or a full path, starting with /', 'local.start.model': `should be ${LOCAL_MODELS.map((v) => `"${v}"`).join(' or ')}, or a model written out in full: { "repo": "<owner>/<name>", "revision": "<40-character commit>", "sha256": "<64 characters>" }, with "draft" if it has a drafter`,
  'local.start.port': range(LOCAL_START.port), 'local.start.sleepAfterMinutes': range(LOCAL_START.sleepAfterMinutes), 'local.start.draft': BOOL, 'local.start.waitSeconds': range(LOCAL_START.waitSeconds),
  'standDown.phrase': 'should be one to four words, letters only, and not a phrase Ladoa already acts on', 'standDown.shortcut': 'should be a key with at least one modifier, like "Control+Alt+Period"',
  'standDown.endsAtDayTurn': BOOL, 'standDown.waitSeconds': range(STAND_DOWN.waitSeconds, false),
  ...Object.fromEntries(PROTECTING.filter((p) => p.startsWith('limits.')).map((p) => [p, range(LIMITS[p.slice(7)], !!LIMITS[p.slice(7)].whole)])),
};
/** Every setting with its default, as the settings files are first made and as the reference files shows it. */
export const settingsDefaults = (home) => DEFAULTS(tilde(placesOf(home).root, home));

// What a setting may be, and what is used when it isn't. Each takes the value as written and the default, and gives
// [the value used, whether that is what was written]. A value that can't be used gives the default; in a list, the
// entries that can be used are kept and the rest left out. Either way the setting is named at start-up, with what is
// used instead. The safety settings fall back to the safe side: the sandbox on, the built-in never-look list.
const isStr = (v) => typeof v === 'string';
// Round 3, item 4: the settings whose values are places; one that names a place from before the move is a wrong value.
const OLD_CHECKED = ['project', 'projects', 'vault', 'readOnly', 'toolFolders', 'toolFoldersOff', 'docker', 'findLeaveOut'];
const full = (v) => isStr(v) && !!v.trim();
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const strs = (v) => Array.isArray(v) && v.every(full);
const clock = (v) => { const m = /^(\d{1,2}):(\d{2})$/.exec(isStr(v) ? v.trim() : ''); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
const when = (ok) => (v, d) => (ok(v) ? [v, true] : [d, false]);
const number = (low) => (v, d) => ((typeof v === 'number' || full(v)) && Number.isFinite(Number(v)) && low(Number(v)) ? [Number(v), true] : [d, false]);
const list = (v) => { const kept = Array.isArray(v) ? v.filter(full) : []; return [kept, Array.isArray(v) && kept.length === v.length]; };
const CLEAN = {
  project: when(full),
  projects: (v) => {
    if (Array.isArray(v)) return list(v);
    if (!isObj(v)) return [[], false];
    const kept = Object.entries(v).filter(([n, p]) => n.trim() && full(p));
    return [Object.fromEntries(kept), kept.length === Object.keys(v).length];
  },
  pi: when(full),
  // Round 4, E6d: the local model pi runs on in private mode. Empty (or wrong) means pi is refused there, in one line.
  private: (v, d) => {
    if (!isObj(v)) return [d, false];
    const extra = Object.keys(v).filter((k) => !['address', 'name'].includes(k));
    const address = isStr(v.address) ? v.address.trim() : null, name = isStr(v.name) ? v.name.trim() : null;
    const ok = !extra.length && address !== null && name !== null && (address === '' || !!localAddress(address));
    return [ok ? { address, name } : d, ok];
  },
  maxMinutes: number((n) => n > 0),
  keepLogsDays: number((n) => n >= 0),
  autoSendReadOnly: number((n) => n >= 0),
  editYesByVoice: when((v) => typeof v === 'boolean'), // round 3, item 2: a yes by voice sends a hand-off that can edit
  progressSeconds: number((n) => n >= 0),
  piUpdates: when((v) => UPDATE_MODES.includes(v)), // feature 41: "worded", "plain" or "off"
  briefingWords: when((v) => BRIEFING_WORDS.includes(v)), // the owner's second queue, item 4: "plain" (code) or "worded" (the model)
  piUpdatesOwnWork: when((v) => typeof v === 'boolean'), // feature 41: Ladoa speaks of pi's work as its own
  piWatch: (v, d) => { // feature 41: programs the owner adds to what code recognises, "program" or "program subcommand"
    if (!isObj(v)) return [d, false];
    let ok = Object.keys(v).every((k) => k in d);
    const kept = Object.fromEntries(Object.keys(d).map((k) => { const l = v[k] ?? []; const good = Array.isArray(l) ? l.filter(full).map((x) => x.trim()) : []; if (!Array.isArray(l) || good.length !== l.length) ok = false; return [k, good]; }));
    return [kept, ok];
  },
  routines: (v, d) => {
    if (!isObj(v)) return [d, false];
    let ok = true;
    const kept = Object.entries(v).map(([n, steps]) => { const all = Array.isArray(steps) ? steps : [steps], good = all.filter(full); if (good.length !== all.length) ok = false; return [n, good]; }).filter(([n, good]) => (n.trim() && good.length ? true : (ok = false)));
    return [Object.fromEntries(kept), ok];
  },
  briefings: (v, d) => {
    if (!isObj(v)) return [d, false];
    const kept = {}; let ok = true;
    for (const k of ['morning', 'evening']) { if (v[k] === undefined || v[k] === null || v[k] === '') continue; if (clock(v[k]) === null) ok = false; else kept[k] = v[k]; }
    return [kept, ok];
  },
  voice: when(isStr),
  vault: when(full),
  dailyFolder: when((v) => isStr(v) && /^[^/\\:*?"<>|#^[\]\u0000-\u001f]{1,60}$/.test(v) && !v.startsWith('.') && v.trim() === v),
  neverLook: when(strs),
  sandbox: when((v) => typeof v === 'boolean'),
  readOnly: list, toolFolders: list, toolFoldersOff: list, docker: list,
  home: when((v) => (isStr(v) && HOME_CORNERS.includes(v.trim().toLowerCase())) || (isObj(v) && typeof v.x === 'number' && typeof v.y === 'number' && Number.isFinite(v.x) && Number.isFinite(v.y))),
  autoListenQuestions: when((v) => typeof v === 'boolean'),
  allowActions: when((v) => typeof v === 'boolean'), // queue item 5: the switches that protect something, from the menu
  muteWhileTalking: when((v) => typeof v === 'boolean'),
  talkKeys: when((v) => typeof v === 'boolean'),
  shortcuts: when(isObj),
  closingReply: when(full),
  ownerName: when((v) => isStr(v) && v.trim() === v && v.length <= 40 && !/["\\\n\r]/.test(v)), // the owner's second queue, item 3 (Q15): his name in the prompts ("" is "the owner")
  speakNotices: when((v) => typeof v === 'boolean'),
  files: when((v) => typeof v === 'boolean'), // feature 14: Ladoa's own file reading, on or off
  fileContents: when((v) => FILE_CONTENTS.includes(v)), // feature 14: see FILE_CONTENTS
  findAnywhere: when((v) => typeof v === 'boolean'), // feature 40: "where is <file>?" answered by code from Spotlight, on or off
  findDrives: when((v) => typeof v === 'boolean'), // feature 40: the local external drives searched too
  findLeaveOut: list, // feature 40: his own folders never searched
  masking: when((v) => typeof v === 'boolean'), // feature 34: masking on or off (off: as if the list were empty)
  mask: (v, d) => (isObj(v) ? [v, true] : [d, false]), // feature 34: the list; its entries are checked by mask.mjs (cleanMask), and the start-up bubble names those it can't use
  measurePageRebuild: when((v) => typeof v === 'boolean'),
  measureRequests: when((v) => typeof v === 'boolean'), // feature 23: timings and memory per request, numbers only, in the activity log
  openApps: when(strs), // round 4, E3: the apps Ladoa may open without asking, to read what is kept in them (guarantee 2; Super Productivity alone until he adds to it)
  voiceEngine: when((v) => VOICE_ENGINES.includes(v)),
  kokoro: when(isObj),
  orb: when(isObj),
  missionControl: when(isObj),
  company: when(isObj),
  claude: when(isObj), // round 2, item 7
  models: when(isObj), // round 3, item 3, step 1
  venice: when(isObj), // round 3, item 3, step 4
  selfCheck: when(isObj),
  layingOut: when(isObj),
  welcomeBack: when(isObj),
  understanding: when(isObj),
  tools: when(isObj), // round 2, item 3
  persona: when(isObj),
  standDown: when(isObj),
  speaking: when(isObj),
  local: when(isObj),
  limits: when(isObj),
  calendar: when(isObj),
};
/** The parts of "calendar": the working day a day plan fills, the lunch break kept free ([] or null: none), the
 *  minutes left between blocks, and how often the to-do list is synced with Super Productivity. One that is missing
 *  or can't be used takes its default and is named at start-up, like a limit. */
const whole = (v, lo, hi) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
export const CALENDAR = {
  dayStart: { default: '09:00', ok: (v) => clock(v) !== null },
  dayEnd: { default: '18:00', ok: (v) => clock(v) !== null },
  lunch: { default: ['12:30', '13:30'], ok: (v) => v === null || (Array.isArray(v) && (v.length === 0 || (v.length === 2 && clock(v[0]) !== null && clock(v[1]) !== null && clock(v[0]) < clock(v[1])))) },
  gapMinutes: { default: 0, min: 0, max: 240, ok: (v) => whole(v, 0, 240) },
  syncSeconds: { default: 60, min: 15, max: 3600, ok: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 15 && v <= 3600 },
  // Feature 18. dayTurnsAt: when one day's note ends and the next one's starts (and, later, the conversation turns
  // over); not after dayStart. reviewAt: when the day's review is written and its questions asked; "" for only when
  // asked. When it is missing it is dayEnd's value.
  dayTurnsAt: { default: '04:00', ok: (v) => clock(v) !== null },
  reviewAt: { default: '18:00', ok: (v) => v === '' || clock(v) !== null },
};
function calendarDefaults() { return Object.fromEntries(Object.entries(CALENDAR).map(([k, v]) => [k, Array.isArray(v.default) ? [...v.default] : v.default])); }

/** What Ladoa itself keeps in ~/Ladoa/state/state.json: the project chosen with switch_project, and the
 *  days the briefings were given. {} when there's none or it can't be read. */
export function readState(dir) {
  try { const s = JSON.parse(fs.readFileSync(path.join(dir, PATHS.state), 'utf8')); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; }
}
/** Why state.json is there and can't be used, or '' (BROKEN M75): "damaged", or the system's reason. readState gives {} for it, which
 *  is not the same as nothing planned. */
export function stateProblem(dir) {
  try { const s = JSON.parse(fs.readFileSync(path.join(dir, PATHS.state), 'utf8')); return s && typeof s === 'object' && !Array.isArray(s) ? '' : 'damaged'; } catch (e) { return e.code === 'ENOENT' ? '' : String(e.code ?? 'damaged'); }
}
// Round 3, item 4 (answer 8): before the move the sidecar writes nothing in the root but its records (holdWrites).
let writesHeld = false;
export const holdWrites = () => { writesHeld = true; };
/** The follow-ups' review (the owner, 2026-12-09): state.json and shapes.json are written whole, never in place: a
 *  temporary file beside the old one (written, flushed to disk, closed), then renamed over it, so a read or a crash
 *  mid-write sees the old file or the new one, never half of one. A write that fails leaves the old file and no
 *  temporary one. */
export function writeWhole(file, text) {
  const tmp = `${file}.${process.pid}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.tmp`;
  try {
    const fd = fs.openSync(tmp, 'w', 0o600);
    try { fs.writeSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, file);
  } catch (e) { try { fs.rmSync(tmp, { force: true }); } catch { /* not made */ } throw e; }
}
export const writeState = (dir, state) => {
  if (writesHeld) return;
  const file = path.join(dir, PATHS.state);
  if (stateProblem(dir)) { try { fs.renameSync(file, `${file}.unread-${Date.now()}`); } catch { /* the write below says why */ } } // kept beside it, never written over
  writeWhole(file, `${JSON.stringify(state, null, 2)}\n`);
};
/** Round 3, item 6: the sentence shapes Ladoa learned (shapes.mjs), in their own plain file beside state.json. */
export function readShapes(dir) {
  try { const s = JSON.parse(fs.readFileSync(path.join(dir, PATHS.shapes), 'utf8')); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; }
}
/** The memory plan, step 3.2: what he asks for in the same order, by key only (routines.mjs). */
export function readRoutines(dir) {
  try { const s = JSON.parse(fs.readFileSync(path.join(dir, PATHS.routines), 'utf8')); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; }
}
export const writeRoutines = (dir, data) => { if (!writesHeld) writeWhole(path.join(dir, PATHS.routines), `${JSON.stringify(data, null, 2)}\n`); };
export const writeShapes = (dir, data) => { if (!writesHeld) writeWhole(path.join(dir, PATHS.shapes), `${JSON.stringify(data, null, 2)}\n`); };

/** Round 3, item 4: reads the 8 settings files in ~/Ladoa/settings (paths.mjs SETTINGS_FILES). Ladoa never writes
 *  one (answer 2): a file that isn't there means its settings take their defaults. Each setting is read from its own
 *  file only; written in another, it isn't used (`misplaced`), and when it protects something requests are refused
 *  until it is moved (answer 4). A file that can't be read, isn't valid JSON or isn't one object: when it holds a
 *  protecting setting, requests are refused (SettingsProblem, naming the file); else its defaults are used and
 *  `fileNotices` says so. Before the move (an old place there, no ~/Ladoa/settings) nothing is read (answer 8).
 *  A setting the file lacks, or holds a value for that can't be used, takes its default: `missing` names the first
 *  kind and `invalid` the second ({ name, using }), for the start-up bubble. Safety settings fall back to the safe
 *  side: the sandbox on, the built-in never-look list. */
export function loadSettings(home) {
  if (unmoved(home)) throw new SettingsProblem({ kind: 'unmoved', line: unmovedLine(home) });
  const P = makeRoot(home), dir = P.state;
  const defaults = DEFAULTS(tilde(P.root, home));
  const raw = {}, files = {}, fileNotices = [], misplaced = [], fileProblems = [];
  for (const [key, names] of Object.entries(SETTINGS_FILES)) {
    const file = path.join(P.settings, `${key}.json`), shownAt = tilde(file, home), guards = names.some(protects);
    const fault = (problem) => { if (guards) fileProblems.push(problem); else { files[key] = { state: 'problem', line: new SettingsProblem(problem).problemText }; fileNotices.push(`${files[key].line} Its settings take their defaults until it is fixed.`); } };
    let text, obj;
    try { text = fs.readFileSync(file, 'utf8'); } catch (e) {
      if (e?.code === 'ENOENT') { files[key] = { state: 'absent' }; continue; }
      fault({ kind: 'read', file: shownAt, why: readWhy(e) }); continue;
    }
    try { obj = JSON.parse(text); } catch {
      const at = jsonError(text) ?? { offset: 0, comma: false, end: false, empty: false };
      fault({ kind: 'json', file: shownAt, ...placeOf(text, at.offset), comma: at.comma, end: at.end, empty: at.empty }); continue;
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) { fault({ kind: 'object', file: shownAt }); continue; }
    const extra = {};
    for (const [name, v] of Object.entries(obj)) {
      const owner = fileKeyOf(name);
      if (owner === key) raw[name] = v;
      else if (owner) misplaced.push({ name, in: key, belongs: owner });
      else extra[name] = v;
    }
    files[key] = { state: 'read', has: names.filter((n) => Object.hasOwn(obj, n)), extra };
  }
  if (fileProblems.length) throw new SettingsProblem(fileProblems[0]);
  const absent = Object.keys(files).filter((k) => files[k].state === 'absent');
  const skipped = new Set(Object.keys(files).filter((k) => files[k].state !== 'read'));
  // set: each setting as the file has it when it's there and usable, else its default.
  // set: each setting as the file has it when it's there and usable, else its default.
  const missing = [], invalid = [], set = {};
  for (const name of Object.keys(defaults)) {
    if (!Object.hasOwn(raw, name)) { if (!skipped.has(fileKeyOf(name))) missing.push(name); set[name] = defaults[name]; continue; }
    // Round 3, item 4: a value that names a place from before the move is a wrong value, with a line naming the new one.
    const old = OLD_CHECKED.includes(name) ? [raw[name]].flat(2).concat(name === 'projects' && isObj(raw[name]) ? Object.values(raw[name]) : []).map((v) => (isStr(v) ? oldPathLine(v.trim(), home, name) : null)).find(Boolean) : null;
    if (old) { set[name] = defaults[name]; invalid.push({ name, using: defaults[name], why: old.replace(/^\S+ names /, 'it names ').replace(/\.$/, '') }); continue; }
    const [value, asWritten] = CLEAN[name](raw[name], defaults[name]);
    set[name] = value;
    if (!asWritten) invalid.push({ name, using: value });
  }
  // limits: one by one. A file without "limits" at all lacks one setting, not fifteen.
  const limits = limitDefaults();
  if (set.limits !== defaults.limits) {
    for (const name of Object.keys(LIMITS)) {
      if (!Object.hasOwn(set.limits, name)) missing.push(`limits.${name}`);
      else if (!limitOk(name, set.limits[name])) invalid.push({ name: `limits.${name}`, using: LIMITS[name].default });
      else limits[name] = set.limits[name];
    }
  }
  // calendar: part by part, the same way. A day that doesn't start before it ends is the default day.
  const cal = calendarDefaults();
  if (set.calendar !== defaults.calendar) {
    for (const name of Object.keys(CALENDAR)) {
      if (!Object.hasOwn(set.calendar, name)) missing.push(`calendar.${name}`);
      else if (!CALENDAR[name].ok(set.calendar[name])) invalid.push({ name: `calendar.${name}`, using: CALENDAR[name].default });
      else cal[name] = set.calendar[name];
    }
    if (clock(cal.dayStart) >= clock(cal.dayEnd)) {
      for (const name of ['dayStart', 'dayEnd']) { cal[name] = CALENDAR[name].default; if (!invalid.some((i) => i.name === `calendar.${name}`)) invalid.push({ name: `calendar.${name}`, using: cal[name] }); }
    }
    if (!Object.hasOwn(set.calendar, 'reviewAt')) cal.reviewAt = cal.dayEnd;
    if (clock(cal.dayTurnsAt) > clock(cal.dayStart)) {
      cal.dayTurnsAt = clock(CALENDAR.dayTurnsAt.default) <= clock(cal.dayStart) ? CALENDAR.dayTurnsAt.default : '00:00';
      if (!invalid.some((i) => i.name === 'calendar.dayTurnsAt')) invalid.push({ name: 'calendar.dayTurnsAt', using: cal.dayTurnsAt });
    }
  }
  // kokoro, persona, standDown (feature 33) and speaking (features 25 and 31): part by part, the same way.
  const parts = {};
  for (const [group, given, table] of [['kokoro', set.kokoro, KOKORO], ['orb', set.orb, ORB], ['missionControl', set.missionControl, MISSION_CONTROL], ['company', set.company, COMPANY], ['claude', set.claude, CLAUDE], ['models', set.models, MODELS], ['venice', set.venice, VENICE], ['selfCheck', set.selfCheck, SELF_CHECK], ['layingOut', set.layingOut, LAYING_OUT], ['welcomeBack', set.welcomeBack, WELCOME_BACK], ['understanding', set.understanding, UNDERSTANDING], ['tools', set.tools, TOOLS], ['persona', set.persona, PERSONA], ['standDown', set.standDown, STAND_DOWN], ['speaking', set.speaking, SPEAKING], ['local', set.local, LOCAL], ['shortcuts', set.shortcuts, SHORTCUTS]]) {
    parts[group] = partDefaults(table);
    if (given === defaults[group]) continue;
    for (const name of Object.keys(table)) {
      if (!Object.hasOwn(given, name)) missing.push(`${group}.${name}`);
      else if (!table[name].ok(given[name])) invalid.push({ name: `${group}.${name}`, using: table[name].default, ...(table[name].why ? { why: table[name].why(given[name]) } : {}) });
      else parts[group][name] = Array.isArray(given[name]) ? [...given[name]] : given[name];
    }
  }
  parts.kokoro.python = parts.kokoro.python.trim(); // as written: it is used only if it is a full path (kokorovoice.mjs)
  parts.kokoro.voice = voiceNames(parts.kokoro.voice).join(','); // "bm_george, bm_daniel" as the helper takes it
  // Queue item 5: two shortcuts written the same, or one written as the stand-down shortcut: the later one takes its default.
  if (set.shortcuts !== defaults.shortcuts) {
    const k = parts.shortcuts, written = (n) => Object.hasOwn(set.shortcuts, n) && !invalid.some((i) => i.name === `shortcuts.${n}`);
    if (written('talk') && written('typeToAsk') && samePair(k.talk, k.typeToAsk)) { k.typeToAsk = [...writeChords(process.platform).find((c) => !samePair(c, k.talk))]; invalid.push({ name: 'shortcuts.typeToAsk', using: k.typeToAsk, why: 'it is the same pair as shortcuts.talk' }); }
    // It takes the first of the three defaults no other shortcut has; none free (all three taken): no shortcut.
    const keyed = ['show', 'askAboutArea', 'list'], low = (a) => String(a).toLowerCase(), seen = [['standDown.shortcut', parts.standDown.shortcut]];
    for (const n of keyed) {
      const same = written(n) && seen.find(([, a]) => low(a) === low(k[n]));
      if (same) {
        const taken = [parts.standDown.shortcut, ...keyed.filter((o) => o !== n).map((o) => k[o])].map(low);
        k[n] = [n, ...keyed.filter((o) => o !== n)].map((o) => SHORTCUTS[o].default).find((d) => !taken.includes(low(d))) ?? null;
        invalid.push({ name: `shortcuts.${n}`, using: k[n] ?? 'no shortcut', why: `it is the same as ${same[0]}` });
      }
      seen.push([`shortcuts.${n}`, k[n]]);
    }
  }
  // Feature 23: local.start, part by part, the same way; local.address as the one form it may take.
  { const given = parts.local.start, start = partDefaults(LOCAL_START);
    if (set.local !== defaults.local && given !== null && typeof given === 'object') {
      for (const name of Object.keys(LOCAL_START)) {
        if (!Object.hasOwn(given, name)) missing.push(`local.start.${name}`);
        else if (!LOCAL_START[name].ok(given[name])) { const why = LOCAL_START[name].why?.(given[name]); invalid.push({ name: `local.start.${name}`, using: LOCAL_START[name].default, ...(why ? { why } : {}) }); }
        else start[name] = given[name];
      }
    }
    parts.local.start = start; parts.local.address = parts.local.address ? localAddress(parts.local.address) : ''; }
  // Round 3, item 3, step 1: "local" among models.choices needs local.address; models.default must be one of them.
  { const [m, problems] = crossCheck(parts.models, { written: set.models !== defaults.models ? set.models : {}, localAddress: parts.local.address, veniceUse: parts.venice.use }); parts.models = m; invalid.push(...problems); }
  // The owner, 2026-11-28: a wrong value in a setting that protects something refuses requests until it is fixed;
  // so does an entry on the masking list that would leave a word unmasked (while masking is on).
  const wrong = invalid.filter((i) => protects(i.name)).map((i) => ({ name: i.name, what: i.why?.startsWith('it names ') ? i.why.slice(3) : SHOULD[i.name] ?? 'has a value that can\'t be used' }));
  if (set.masking !== false && !invalid.some((i) => i.name === 'mask')) wrong.push(...cleanMask(set.mask, { maxEntries: limits.maskEntries }).wrong.map((w) => ({ ...w, file: 'privacy' })));
  // Round 3, item 4: a protecting setting written in another file than its own refuses requests until it is moved (answer 4).
  for (const m of misplaced) if (protects(m.name)) wrong.push({ name: m.name, what: `belongs in ${shownFile(m.belongs)}, so the one here isn't used`, file: m.in });
  if (wrong.length) {
    const order = Object.keys(SETTINGS_FILES), keyOf = (w) => w.file ?? fileKeyOf(w.name) ?? 'privacy', first = order.find((k) => wrong.some((w) => keyOf(w) === k));
    throw new SettingsProblem({ kind: 'value', file: tilde(path.join(P.settings, `${first}.json`), home), wrong: wrong.filter((w) => keyOf(w) === first).map(({ name, what }) => ({ name, what })) });
  }
  const calendar = { dayStart: clock(cal.dayStart), dayEnd: clock(cal.dayEnd), lunch: cal.lunch?.length ? cal.lunch.map(clock) : null, gapMinutes: cal.gapMinutes, syncSeconds: cal.syncSeconds, dayTurnsAt: clock(cal.dayTurnsAt), reviewAt: cal.reviewAt === '' ? null : clock(cal.reviewAt) };
  // projects: a list of folders (named by their last part), or { name: folder }.
  const listed = Array.isArray(set.projects) ? set.projects.map((p) => [base(expand(p, home)), p]) : Object.entries(set.projects);
  // The root itself can't be pi's project (pi could rewrite the settings in it), so it means pi's workspace.
  const moved = (p) => (p === P.root ? P.workspace : p);
  const projects = listed.map(([name, p]) => { const d = moved(expand(p.trim(), home)); return { name: d === P.workspace ? PATHS.workspace : String(name), dir: d }; });
  const fileProject = moved(expand(set.project.trim(), home));
  // The project chosen with switch_project (state.json) counts while it's still listed under "projects" and "project"
  // in the settings file is what it was when the switch was made. A "project" the owner has edited since wins.
  const state = readState(dir);
  const at = (v) => (typeof v === 'string' && v.trim() ? moved(expand(v.trim(), home)) : null);
  const chosen = at(state.project);
  const project = chosen && at(state.projectWas) === fileProject && projects.some((p) => p.dir === chosen) ? chosen : fileProject;
  if (!projects.some((p) => p.dir === project)) projects.unshift({ name: base(project), dir: project });
  const vault = expand(set.vault.trim(), home); // the Obsidian vault Ladoa keeps notes in (notes.mjs)
  const neverLook = set.neverLook.map((n) => n.trim());
  // routines: { "what you say": ["step", "step"] }; briefings: { "morning": "09:00", "evening": "18:30" }
  const routines = Object.entries(set.routines).map(([name, steps]) => ({ name: name.trim(), steps: (Array.isArray(steps) ? steps : [steps]).map((x) => x.trim()) }));
  const briefings = { morning: clock(set.briefings.morning), evening: clock(set.briefings.evening) };
  // The sandbox (all four are read from this file only). sandbox: on unless it says false. readOnly: more folders pi
  // may read. toolFolders: more tool folders, added to the built-in ones; toolFoldersOff: built-in ones to drop.
  // docker: the projects where pi may reach Docker.
  const folders = (v) => v.map((p) => expand(p.trim(), home));
  const off = new Set(folders(set.toolFoldersOff));
  const toolFolders = [...new Set([...TOOL_FOLDERS.map((p) => expand(p, home)).filter((p) => !off.has(p)), ...folders(set.toolFolders)])];
  // home: where the character rests on the desktop in its default and small sizes (the overlay's home.js): a corner,
  // or { x, y } in screen points.
  const homeSpot = isObj(set.home) ? { x: set.home.x, y: set.home.y } : set.home.trim().toLowerCase();
  // Round 3, item 4: dir is where state.json is (~/Ladoa/state); root, piDir and workspace the other places; files
  // each settings file's state; fileOf(name) the file a setting is in, as a full path.
  const fileOf = (name) => path.join(P.settings, `${fileKeyOf(name) ?? 'voice-and-persona'}.json`);
  const old = oldThere(home);
  return { dir, root: P.root, piDir: P.pi, workspace: P.workspace, settingsDir: P.settings, file: P.settings, fileOf, fileStates: files, absent, lacking: [...missing, ...absent.flatMap((k) => SETTINGS_FILES[k])], fileNotices, misplaced, oldNotice: old.length ? bothLine(home) : '', raw, missing, invalid, limits, calendar, home: homeSpot, project, fileProject, projects, sandbox: set.sandbox, readOnly: folders(set.readOnly), toolFolders, docker: folders(set.docker), vault, dailyFolder: set.dailyFolder, neverLook, routines, briefings, autoSendReadOnly: Number(set.autoSendReadOnly), editYesByVoice: set.editYesByVoice, progressSeconds: Number(set.progressSeconds), piUpdates: set.piUpdates, briefingWords: set.briefingWords, piUpdatesOwnWork: set.piUpdatesOwnWork, piWatch: set.piWatch, keepLogsDays: Number(set.keepLogsDays), voice: set.voice.trim(), pi: set.pi.trim(), private: { address: String(set.private?.address ?? '').trim(), name: String(set.private?.name ?? '').trim() }, maxMinutes: Number(set.maxMinutes), autoListenQuestions: set.autoListenQuestions, closingReply: set.closingReply.trim(), ownerName: set.ownerName, speakNotices: set.speakNotices, files: set.files, fileContents: set.fileContents, findAnywhere: set.findAnywhere, findDrives: set.findDrives, findLeaveOut: folders(set.findLeaveOut), masking: set.masking, mask: set.mask, measurePageRebuild: set.measurePageRebuild, measureRequests: set.measureRequests, openApps: (Array.isArray(set.openApps) ? set.openApps : []).map((x) => String(x ?? '').trim()).filter(Boolean), voiceEngine: set.voiceEngine, kokoro: parts.kokoro, orb: parts.orb, missionControl: parts.missionControl, company: parts.company, claude: parts.claude, models: parts.models, venice: parts.venice, selfCheck: parts.selfCheck, layingOut: parts.layingOut, welcomeBack: parts.welcomeBack, understanding: parts.understanding, tools: parts.tools, persona: parts.persona, standDown: parts.standDown, speaking: parts.speaking, local: parts.local, allowActions: set.allowActions, muteWhileTalking: set.muteWhileTalking, talkKeys: set.talkKeys, shortcuts: parts.shortcuts };
}

/** The owner, 2026-11-28: why the settings can't be used now (a SettingsProblem: its message is the line shown, its
 *  spoken the line said), or null when they can. Never throws. */
export function settingsProblem(home = os.homedir()) {
  try { loadSettings(home); return null; } catch (e) { return isSettingsProblem(e) ? e : new SettingsProblem({ kind: 'read', file: tilde(placesOf(home).settings, home), why: readWhy(e) }); }
}
/** The folder state.json is in (~/Ladoa/state), known without reading the settings. */
export const stateFolder = (home = os.homedir()) => placesOf(home).state;

/** Where the character rests on the desktop (the "home" setting): a corner, or { x, y }. Never throws. */
export function homeFor(home = os.homedir()) {
  try { return loadSettings(home).home; } catch { return HOME_CORNERS[0]; }
}

/** The Mac voice (a name from `say -v '?'`), or '' for the system voice. Never throws. */
export function macVoice(home = os.homedir()) {
  try { return loadSettings(home).voice || ''; } catch { return ''; }
}

/** The sizes, times and counts ("limits") as they stand now. Never throws: the defaults if the settings can't be read. */
export function limitsFor(home = os.homedir()) {
  try { return loadSettings(home).limits; } catch { return limitDefaults(); }
}

/** Why a folder can't be pi's project, or '' when it can: it must exist, and be inside the home folder. */
export function projectProblem(dir, home) {
  let real;
  try { real = fs.realpathSync(dir); } catch { return `The folder ${tilde(dir, home)} doesn't exist.`; }
  if (!fs.statSync(real).isDirectory()) return `${tilde(dir, home)} isn't a folder.`;
  const realHome = fs.realpathSync(home);
  if (real === realHome) return 'The whole home folder can\'t be a project: pick a folder inside it.';
  if (!real.startsWith(realHome + path.sep)) return `${dir} is outside the home folder.`;
  // Guarantee 7 (round 3, item 4): never ~/Ladoa, a folder inside it but pi's workspace, or a folder holding it.
  const P = placesOf(home);
  let root, ws; try { root = fs.realpathSync(P.root); } catch { root = null; } try { ws = fs.realpathSync(P.workspace); } catch { ws = P.workspace; }
  if (root && (real === root || root.startsWith(real + path.sep))) return `${tilde(dir, home)} holds Ladoa's own files, so it can't be a project. Use another folder, or ${tilde(P.workspace, home)}.`;
  if (root && real.startsWith(root + path.sep) && real !== ws && !real.startsWith(ws + path.sep)) return `${tilde(dir, home)} is one of Ladoa's own folders, so it can't be a project. Use another folder, or ${tilde(P.workspace, home)}.`;
  return '';
}

// Round 5, T3 (the owner's answer 2 to T1's third list): pi's records are written as ladoa_handoff and ladoa_result;
// records from before the rename keep roamies_handoff and roamies_result, and are still read.
export const isHandoffRow = (r) => r?.type === 'ladoa_handoff' || r?.type === 'roamies_handoff';
export const isResultRow = (r) => r?.type === 'ladoa_result' || r?.type === 'roamies_result';

/** Today's hand-offs from pi's records in dir (one file per hand-off, its first line the hand-off, a result line at the end), the
 *  last 20, for Mission Control. unread: how many couldn't be read, the folder itself counting as one (BROKEN M75). */
export function handoffsIn(dir, now) {
  const d = new Date(now), key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}_`, out = Object.assign([], { unread: 0 });
  let names = [];
  try { names = fs.readdirSync(dir); } catch (e) { if (e.code !== 'ENOENT') out.unread = 1; }
  for (const f of names.filter((x) => x.startsWith(key) && x.endsWith('.jsonl')).sort().slice(-20)) {
    let rows; try { rows = rowsOf(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { out.unread++; continue; }
    const first = rows[0], last = rows.at(-1);
    if (!isHandoffRow(first)) continue;
    out.push({ at: Date.parse(first.at), task: first.prompt, mode: first.mode, status: isResultRow(last) ? `${last.status}${last.ms ? ` · ${Math.round(last.ms / 1000)} s` : ''}` : 'running', undo: first.undo ?? null, end: last?.type === 'ladoa_result' && Number.isFinite(last.ms) ? Date.parse(first.at) + last.ms : null });
  }
  return out;
}

/** A snapshot of a project as it is now, kept as a git ref (refs/ladoa/<stamp>) without touching the branch, the
 *  index or any file: the tracked files as they are, plus new files up to 2 MB each that .gitignore doesn't exclude.
 *  { ref } on success, { why } when there's none (not a git repository, git missing, or it failed). */
// Local-only build (feature 41, guarantee 2): git is started by its full path, with fixed arguments, never through a shell.
export const GIT = '/usr/bin/git';
// Local-only build (the watchdog, the owner, 2026-12-03): git runs synchronously, so the loop is blocked; the most
// git commands each of the two makes, times limits.gitTimeoutSeconds, is announced to the shell first (hold).
export const SNAPSHOT_GIT_CALLS = 14, COMPARE_GIT_CALLS = 10;
// BROKEN M70 (the owner, 2026-12-27): this git runs outside the sandbox, so nothing the folder's own .git names may run: no
// hook, file watcher, filter, ssh or other transport, and nothing of a repository inside it. A filter defined in his own git
// settings (git-lfs) stays; one defined in the folder is left empty, by the values git reads last.
const GIT_OFF = [['core.fsmonitor', 'false'], ['core.hooksPath', '/dev/null'], ['core.sshCommand', '/usr/bin/false'], ['core.gitProxy', ''], ['core.alternateRefsCommand', ''], ['credential.helper', ''], ['protocol.allow', 'never'],
  ['submodule.recurse', 'false'], ['diff.ignoreSubmodules', 'all'], ['gc.auto', '0'], ['maintenance.auto', 'false']];
function gitIn(project, limits, first) {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (!/^GIT_/.test(k) || /^GIT_(?:CONFIG_(?:GLOBAL|SYSTEM|NOSYSTEM)|CEILING_DIRECTORIES|DISCOVERY_ACROSS_FILESYSTEM)$/.test(k)) env[k] = v;
  Object.assign(env, { GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0', GIT_SSH_COMMAND: '/usr/bin/false', GIT_ASKPASS: '/usr/bin/false', GIT_OPTIONAL_LOCKS: '0' });
  const off = (list) => { env.GIT_CONFIG_COUNT = String(list.length); list.forEach(([k, v], i) => { env[`GIT_CONFIG_KEY_${i}`] = k; env[`GIT_CONFIG_VALUE_${i}`] = v; }); };
  const git = (args, opts = {}) => spawnSync(GIT, [...first, ...args], { cwd: project, encoding: 'utf8', timeout: limits.gitTimeoutSeconds * 1000, maxBuffer: 64 * 1024 * 1024, ...opts, env: { ...env, ...opts.env } });
  off(GIT_OFF);
  // scope, then name and value, each ended by a zero byte; "local" and "worktree" are the folder's own, with what they include
  const parts = String(git(['config', '--show-scope', '-z', '--get-regexp', '^filter\\.']).stdout ?? '').split('\0'), mine = new Set();
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const m = /^filter\.([^]*)\.[^.]+$/.exec(parts[i + 1].split('\n')[0]);
    if (m && !['global', 'system'].includes(parts[i])) mine.add(m[1]);
  }
  off([...GIT_OFF, ...[...mine].flatMap((n) => [['clean', ''], ['smudge', ''], ['process', ''], ['required', 'false']].map(([k, v]) => [`filter.${n}.${k}`, v]))]);
  return git;
}
/** The repositories inside a project (its index's own word for them): left out, so git never looks into one. */
const inner = (git, env) => String(git(['ls-files', '-s', '-z'], { env }).stdout ?? '').split('\0').filter((l) => l.startsWith('160000 ')).map((l) => l.slice(l.indexOf('\t') + 1));
const tracked = (git, env) => { const list = inner(git, env); return git(['add', '-u', ...(list.length ? ['--', '.', ...list.map((p) => `:(exclude,literal,top)${p}`)] : [])], { env }); };
/** What pi is told about the folder it works in (BROKEN M69): never the folder's own settings, extensions, packages, programs or
 *  system prompt, whatever was trusted in Terminal before (AGENTS.md and CLAUDE.md are still read: words, not permissions). pi
 *  reads "sessionDir" from the folder even so, so a folder that names one gets pi's own place for its session files, by path. */
export function projectArgs(project, agentDir) {
  let names = false;
  try { const s = fs.readFileSync(path.join(project, '.pi', 'settings.json'), 'utf8'); try { names = 'sessionDir' in JSON.parse(s); } catch { names = true; } } catch (e) { names = e.code !== 'ENOENT' && e.code !== 'ENOTDIR'; }
  let cwd = project; try { cwd = fs.realpathSync(project); } catch { /* as it is written */ }
  return ['--no-approve', ...(names ? ['--session-dir', path.join(agentDir, 'sessions', `--${cwd.replace(/^[/\\]/, '').replace(/[/\\:]/g, '-')}--`)] : [])];
}
export function snapshot(project, stampText, { init = false, limits = limitDefaults() } = {}) {
  const git = gitIn(project, limits, ['-c', 'user.name=Ladoa', '-c', 'user.email=ladoa@localhost']);
  try {
    let inside = git(['rev-parse', '--is-inside-work-tree']);
    if (inside.error) return { why: 'git isn\'t installed' };
    if (inside.status !== 0 && init) { git(['init', '-q']); inside = git(['rev-parse', '--is-inside-work-tree']); }
    if (inside.status !== 0 || inside.stdout.trim() !== 'true') return { why: 'not a git repository' };
    const gitDir = path.resolve(project, git(['rev-parse', '--git-dir']).stdout.trim());
    const index = path.join(gitDir, `ladoa-index-${process.pid}-${Date.now()}`);
    const env = { GIT_INDEX_FILE: index };
    try {
      const head = git(['rev-parse', '--verify', '-q', 'HEAD']).stdout.trim();
      if (head && git(['read-tree', head], { env }).status !== 0) return { why: 'git couldn\'t read the last commit' };
      if (tracked(git, env).status !== 0) return { why: 'git couldn\'t record the changed files' };
      const fresh = git(['ls-files', '-o', '--exclude-standard', '-z'], { env }).stdout.split('\0').filter(Boolean)
        .filter((f) => { try { const st = fs.lstatSync(path.join(project, f)); return st.isFile() && st.size <= limits.snapshotMaxFileMB * 1024 * 1024; } catch { return false; } }).slice(0, limits.snapshotMaxFiles);
      if (fresh.length && git(['add', '--pathspec-from-file=-', '--pathspec-file-nul'], { env, input: fresh.join('\0') }).status !== 0) return { why: 'git couldn\'t record the new files' };
      const tree = git(['write-tree'], { env }).stdout.trim();
      if (!tree) return { why: 'git couldn\'t write the snapshot' };
      const commit = git(['commit-tree', tree, ...(head ? ['-p', head] : []), '-m', `Ladoa snapshot before pi could edit (${stampText})`]).stdout.trim();
      const ref = `refs/ladoa/${stampText}`;
      if (!commit || git(['update-ref', ref, commit]).status !== 0) return { why: 'git couldn\'t save the snapshot' };
      return { ref };
    } finally { fs.rmSync(index, { force: true }); fs.rmSync(`${index}.lock`, { force: true }); }
  } catch (e) { return { why: e.message }; }
}
/** Feature 41: what changed in a project since its snapshot (ref), however it changed: the project as it is now is
 *  written to a tree the way the snapshot was (a temporary index; no branch, index or file touched, nothing kept but
 *  git's own objects) and compared with the snapshot's. A new file too big for a snapshot is listed as added when it
 *  was modified after since (ms). → { changes: [{ status: 'M'|'A'|'D'|'R', path, from }] } or { why }. */
export function compareSnapshot(project, ref, { limits = limitDefaults(), since = 0 } = {}) {
  const git = gitIn(project, limits, ['-c', 'core.quotepath=off']);
  try {
    const gitDir = path.resolve(project, git(['rev-parse', '--git-dir']).stdout.trim());
    if (!ref || git(['rev-parse', '--verify', '-q', `${ref}^{commit}`]).status !== 0) return { why: 'no snapshot' };
    const index = path.join(gitDir, `ladoa-index-${process.pid}-${Date.now()}-after`);
    const env = { GIT_INDEX_FILE: index };
    try {
      if (git(['read-tree', ref], { env }).status !== 0) return { why: 'git couldn\'t read the snapshot' };
      if (tracked(git, env).status !== 0) return { why: 'git couldn\'t record the changed files' };
      const big = [];
      const fresh = git(['ls-files', '-o', '--exclude-standard', '-z'], { env }).stdout.split('\0').filter(Boolean).filter((f) => {
        try { const st = fs.lstatSync(path.join(project, f)); if (!st.isFile()) return false; if (st.size <= limits.snapshotMaxFileMB * 1024 * 1024) return true; if (st.mtimeMs >= since) big.push(f); return false; } catch { return false; }
      }).slice(0, limits.snapshotMaxFiles);
      if (fresh.length && git(['add', '--pathspec-from-file=-', '--pathspec-file-nul'], { env, input: fresh.join('\0') }).status !== 0) return { why: 'git couldn\'t record the new files' };
      const tree = git(['write-tree'], { env }).stdout.trim();
      if (!tree) return { why: 'git couldn\'t write the tree' };
      const out = git(['diff-tree', '-r', '-z', '--name-status', '-M', `${ref}^{tree}`, tree]);
      if (out.status !== 0) return { why: 'git couldn\'t compare' };
      const f = out.stdout.split('\0').filter((x, i, a) => !(x === '' && i === a.length - 1));
      const changes = [];
      for (let i = 0; i < f.length;) {
        const st = f[i++] ?? '';
        if (!st) break;
        if (st[0] === 'R' || st[0] === 'C') { const from = f[i++], to = f[i++]; changes.push({ status: st[0] === 'R' ? 'R' : 'A', path: to, from }); } else changes.push({ status: st[0], path: f[i++] });
      }
      return { changes: [...changes, ...big.map((f) => ({ status: 'A', path: f }))] };
    } finally { fs.rmSync(index, { force: true }); fs.rmSync(`${index}.lock`, { force: true }); }
  } catch (e) { return { why: e.message }; }
}

// ---- feature 24: ending pi and everything it started
export const KILL_AFTER_MS = 2000; // after being asked to end, what is left of pi's group is killed
export const EXIT_DRAIN_MS = 300; // after pi exits, how long its last output may take to arrive
const groups = new Set();
const groupAlive = (pid) => { try { process.kill(-pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
/** child was started detached, so its pid is its process group. end(): the group is asked to end (SIGTERM) and
 *  killed after killAfterMs if any of it is left; resolves when none is. kill(): at once. */
export function endGroup(child, { killAfterMs = KILL_AFTER_MS } = {}) {
  const pid = child.pid;
  let ending = null;
  const signal = (sig) => { if (!pid) return; try { process.kill(-pid, sig); } catch { try { child.kill(sig); } catch { /* gone */ } } };
  const g = {
    pid,
    alive: () => !!pid && groupAlive(pid),
    kill() { signal('SIGKILL'); groups.delete(g); },
    end() {
      ending ??= new Promise((done) => {
        if (!g.alive()) { groups.delete(g); return done(); }
        signal('SIGTERM');
        const t0 = Date.now();
        const tick = setInterval(() => {
          if (g.alive() && Date.now() - t0 < killAfterMs) return;
          clearInterval(tick);
          if (g.alive()) signal('SIGKILL');
          groups.delete(g); done();
        }, 50);
      });
      return ending;
    },
  };
  if (pid) groups.add(g);
  return g;
}
/** A small watcher outside this process: when this process is gone (killed, crashed) it ends pi's group the same
 *  way, and the groups recorded for the hand-off (leftovers.mjs: $3 is its folder, or empty), then removes that
 *  folder and ends itself. It runs /bin/sh with a fixed script; the two numbers and the folder are its only arguments.
 *  The recorded groups are found as leftovers.mjs finds them: /bin/ps with fixed arguments (pid, group, elapsed time),
 *  its output read by awk and dropped; a pid now held by a process started at another time is left alone. */
const AWK_ENDABLE = `BEGIN { while ((getline l < rec) > 0) if (l ~ /^[0-9]+ [0-9]+$/) { split(l, a, " "); if (a[1] > 1) t[a[1]] = a[2] } }
{ n = split($3, e, /[-:]/); s = e[n] + 60 * e[n - 1]; if (n > 2) s += 3600 * e[n - 2]; if (n > 3) s += 86400 * e[n - 3]; st[$1] = now - s; m[$2] = 1 }
END { for (p in t) if ((p in m) && !((p in st) && (st[p] < t[p] - ${START_SLACK.before} || st[p] > t[p] + ${START_SLACK.after}))) print p }`;
export const WATCH_SCRIPT = [
  'while kill -0 "$1" 2>/dev/null && kill -0 -- "-$2" 2>/dev/null; do sleep 1; done',
  'kill -0 "$1" 2>/dev/null && exit 0',
  'p=""; kill -0 -- "-$2" 2>/dev/null && p="$2"',
  `g=""; [ -n "$3" ] && g=$(${PS} ${PS_ARGS.join(' ')} | /usr/bin/awk -v now="$(/bin/date +%s)" -v rec="$3/${RECORD}" '${AWK_ENDABLE}')`,
  'for x in $p $g; do kill -TERM -- "-$x" 2>/dev/null; done',
  '[ -n "$p$g" ] && sleep 2',
  'for x in $p $g; do kill -KILL -- "-$x" 2>/dev/null; done',
  `[ -n "$3" ] && { ${CHFLAGS} nouappnd "$3/${RECORD}"; /bin/rm -f "$3/${RECORD}" "$3/${EXTENSION}"; /bin/rmdir "$3"; } 2>/dev/null`,
  'exit 0',
].join('\n');
export function watchParent(groupPid, spawnImpl = spawn, dir = '') {
  if (!groupPid) return { stop() {} };
  let w = null;
  try { w = spawnImpl('/bin/sh', ['-c', WATCH_SCRIPT, 'sh', String(process.pid), String(groupPid), dir], { stdio: 'ignore', detached: true, env: { PATH: '/usr/bin:/bin' } }); w.unref?.(); w.on?.('error', () => {}); } catch { /* no watcher: the exit handler still ends the group */ }
  return { stop() { try { if (w?.pid) process.kill(-w.pid, 'SIGKILL'); } catch { /* gone */ } } };
}

/** How a hand-off that ended done or error is told (sidekick.mjs onDone). With spoken replies on, Ladoa first says
 *  the gist in its own turn (summarise; the model is given pi's reply, never the notice); then the full text goes on
 *  screen; then, once the gist has finished playing, the leftovers notice (feature 24) is said, worded by code. */
export async function tellResult(r, { voiceOn, summarise, show, speak, played, plainLines = () => '' }) {
  if (voiceOn) await summarise(r);
  // Feature 41: with spoken replies off, no request: code's lines for the events go above pi's reply.
  const lines = voiceOn ? '' : plainLines(r);
  show(lines ? `${lines}\n\n${r.shown}` : r.shown);
  if (voiceOn && r.notice) { await played(); speak(r.notice); }
}

/** The Send bubble's line while the local model is chosen (the owner, 2026-12-07). */
export const PI_OWN_PROVIDER = "pi uses its own provider, which Ladoa doesn't set.";
/** The Send bubble's first line: what pi is being asked to do, where, and the notes. One wording for the app and for
 *  the bench (round 4, E6d), so what is measured is the line he really sees. */
export const bubbleHead = ({ auto = 0, mode = 'read', where = '', followUp = false, notes = [] } = {}) =>
  `${auto ? `Asking pi in ${auto} s` : 'Send to pi?'}  ${mode === 'edit' ? 'CAN EDIT files and run commands' : 'Read only'} · in ${where}${followUp ? ' · continues the last pi task' : ''}${notes.map((n) => `\n${n}`).join('')}`;
const tryLocal = (f) => { try { return f() === true; } catch { return false; } };

export function createPi({ home = os.homedir(), userName = 'the user', hold = () => {}, say = () => {}, tell = () => {}, onDone = null, update = null, taskWords = () => '', ask, askYesNo = null, turn = null, hidden = () => false, question = null, retext = () => {}, log = () => {}, onChange = () => {}, company = () => false, micFree = () => false, localChosen = () => false, spawnImpl = spawn, shell = process.env.SHELL || '/bin/zsh', sandboxExec = SANDBOX_EXEC, volumes = VOLUMES, now = () => Date.now(), leftoversTmp = os.tmpdir(), leftoversSpawnSync = spawnSync } = {}) {
  let job = null; // the hand-off pi is working on
  const openLeftovers = new Set(); // feature 24: hand-off folders not yet removed (leftovers.mjs)
  let last = null; // the one before: { prompt, mode, project, status, reply, at }
  let approval = null; // an approval waiting for Send: { answer(text) }
  const sessions = new Map(); // project folder -> pi session id of the last hand-off there
  let seq = 0;
  let seen = null; // the settings file as it was at the last hand-off, to notice a change made behind Ladoa's back
  const settingsText = (s) => { try { return fs.readFileSync(s.fileOf('project'), 'utf8'); } catch { return ''; } }; // settings/pi.json

  const stamp = (d = new Date(now())) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`;

  /** Shows the hand-off and waits for Send (a click, the Y key, or the word "send"). */
  // Feature 22: with `question` (flow.mjs) the bubble's question is said through it, and in an exchange started by
  // voice the microphone then opens by itself for the answer. If that window runs out with no answer the bubble
  // closes, nothing is sent, the hand-off is kept as a pending question and approve rejects with Unanswered.
  // kept: the pending question this is, when it is being asked again (it keeps its age).
  async function approve({ prompt, mode, project, followUp, dir, notes = [], auto = 0, limits = limitDefaults(), kept = null, task = '', sandboxed = null, yesByVoice = false, listed = 0, privateLine = '' }, signal) {
    const where = tilde(project, home);
    const head = bubbleHead({ auto, mode, where, followUp, notes });
    let body = prompt;
    const pendingFile = placesOf(home).pending;
    if (prompt.length > limits.approvalBubbleChars) {
      fs.writeFileSync(pendingFile, `${head}\n\n${prompt}\n`);
      body = `${prompt.slice(0, limits.approvalBubbleChars - 100)}… (the whole text is in ${tilde(pendingFile, home)})`;
    }
    // Said briefly: what it is and the prompt's first sentence. The whole prompt is in the bubble. Round 3, item 2: with
    // "editYesByVoice" on, a hand-off that can edit names its folder, says how many words on the masking list the prompt
    // holds (never which), and asks HANDOFF_ASK.
    const brief = briefly(prompt, limits.spokenQuestionChars);
    const editYes = mode === 'edit' && !!yesByVoice;
    const masked = editYes && listed ? ` It holds ${listed} word${listed === 1 ? '' : 's'} from your masking list, and pi gets ${listed === 1 ? 'it' : 'them'} as ${listed === 1 ? 'it is' : 'they are'}.` : '';
    // Round 4, E6d: in private mode the spoken question names the local model pi will run on, as the bubble does.
    const line = auto ? `Asking pi: ${brief}` : `For pi, ${mode === 'edit' ? 'with editing allowed' : 'read only'}${followUp ? ', continuing the last task' : ''}${editYes ? `, in ${path.basename(project)}` : ''}. ${brief}${masked}${privateLine ? ` ${privateLine}` : ''} ${editYes ? HANDOFF_ASK : 'Say send to send it.'}`;
    let noAnswer = () => {}, answered = false;
    const unanswered = new Promise((_, reject) => { noAnswer = () => reject(new Unanswered('nothing went to pi')); });
    unanswered.catch(() => {});
    const keep = { ...(kept ? { id: kept.id, at: kept.at } : {}), kind: 'handoff', brief: `For pi, ${mode === 'edit' ? 'with editing allowed' : 'read only'}: ${briefly(prompt, limits.heardLineChars)}`, data: { prompt, mode, followUp: !!followUp, project, ...(task ? { task } : {}), ...(privateLine ? { privateMode: true } : {}) } };
    // MINI-1, M2 (the owner, 2026-12-20): first come, first served. The Send bubble is shown, and its question said,
    // only after the question on screen is answered; until then it has no approval, so nothing said reaches it.
    const release = turn ? await turn(signal, keep) : () => {};
    if (release === null) { fs.rmSync(pendingFile, { force: true }); throw new Unanswered('nothing went to pi'); } // stand down: kept
    if (signal?.aborted) { release(); fs.rmSync(pendingFile, { force: true }); return { ok: false, by: 'closed' }; }
    try {
      const closing = new AbortController();
      const signals = signal ? AbortSignal.any([signal, closing.signal]) : closing.signal;
      let by = 'click', window = null, shownFirst = false, askedAt = now(), companyAsked = false, toldSend = false, toldUnclear = false;
      // Round 3, item 2: why a yes from the yes family can't send this hand-off, or null when it can.
      const yesBlocked = () => (!editYes ? 'off' : !shownFirst ? 'unshown' : companyAsked || company() ? 'company' : !window?.whole?.() ? 'cut' : !micFree(askedAt) ? 'mic' : null);
      const once = (line_) => { try { return !!window?.again?.(line_); } catch { return false; } };
      // What is said while the bubble is open: only send words send, only don't-send words decline, and anything else
      // (or nothing heard) leaves the bubble as it was, ready for the next thing said or a click, any number of times.
      const voiced = new Promise((resolve) => {
        approval = {
          // Feature 21, part b: Mission Control's card shows the same hand-off, and its Send and Don't send are clicks.
          card: { prompt: body, mode, project: where, followUp: !!followUp, auto, sandboxed: sandboxed === null ? null : !!sandboxed },
          decide: (ok) => { by = 'click'; resolve(ok === true); },
          listening: false, closed: false, talked: false, // talked: they have said something, so the countdown is off for good
          // handsFree: heard in the answer window, not after a key press. Then a hand-off that can edit goes only on
          // "send" or "send it", or a yes under round 3, item 2's conditions; a read-only one on the send words or the yes
          // family. After a key press: the send words, and filler words before or after them don't count.
          answer: (text, { handsFree = false, alts = [] } = {}) => {
            approval.listening = false;
            if (String(text ?? '').trim()) approval.talked = true;
            const words = handsFree ? text : unfilled(text);
            let send = handsFree && mode === 'edit' ? isHandsFreeSend(text) : isSend(words), viaYes = false, blocked = null;
            const family = handsFree ? spokenAnswer(text) : null;
            if (!send && family === 'yes') {
              if (mode !== 'edit') send = true;
              else { blocked = yesBlocked(); log?.('handoff_yes', { taken: !blocked, why: blocked }); if (!blocked) { send = true; viaYes = true; } }
            } else if (!send && handsFree && mode === 'edit' && family == null && spokenAnswer(text, { alts }) === 'yes') { blocked = 'alts'; log?.('handoff_yes', { taken: false, why: 'alts' }); }
            const no = isDontSend(words) || family === 'no';
            // The bubble itself is gone (it closed while they talked): there is nothing left to answer later.
            if (!send && !no && !approval.closed) {
              log?.('send_heard', { taken: false, ...heardShape(text), sendWord: plain(text).split(' ').includes('send'), ...(handsFree ? { handsFree: true } : {}) });
              // Shown, not swallowed: the bubble's last line says what was heard, until the next phrase. Screen only.
              if (String(text ?? '').trim()) {
                const h = blocked ? `${heardLine(text, 'send or no', limits.heardLineChars).replace(/ Say send or no\.$/, '')} ${YES_WHY[blocked]}: say send, or click.` : heardLine(text, 'send or no', limits.heardLineChars);
                retext(`${head}\n\n${body}\n${h}`, h);
                // Round 3, item 2: said once in the window: why a yes didn't send, or that it wasn't an answer.
                if (handsFree && blocked && !toldSend) { if (once(YES_SEND_LINE)) { toldSend = true; log?.('answer_unclear', { pi: true, why: blocked }); } }
                else if (handsFree && !blocked && !toldUnclear && !toldSend && !isFillerOnly(text)) { if (once(UNCLEAR_LINE)) { toldUnclear = true; log?.('answer_unclear', { pi: true }); } }
              }
              return;
            }
            by = viaYes ? 'voice-yes' : 'voice'; resolve(send);
          },
        };
      });
      // Once the user has started talking, the answer is what they say: a bubble that closes meanwhile isn't a "no".
      // A click is judged by which button it was, never by its label: the first sends, the other doesn't.
      const buttons = [auto ? 'Send now' : 'Send', "Don't send"];
      // Feature 21, part b: the same bubble in the artboard's layout (send-card.js): the parts as fields, the text as before.
      const card = { canEdit: mode === 'edit', sandboxed: sandboxed === null ? null : !!sandboxed, where, prompt: body, followUp: !!followUp, notes: notes.map(String), auto };
      // Round 3, item 2: the bubble first; with a yes by voice possible, its question is said once the overlay has reported
      // it drawn (or after SHOWN_WAIT_MS without that report: said, but then a yes doesn't send).
      let shown = () => {};
      const drawn = new Promise((r) => { shown = () => { shownFirst = true; r(); }; });
      const clicked = ask({ placeholder: `${head}\n\n${body}`, choices: buttons, send: card, ...(editYes ? { onShown: () => shown() } : {}) }, signals).then((a) => { if (a == null && approval?.listening) { approval.closed = true; return new Promise(() => {}); } return firstButton(a, buttons); });
      if (editYes && question) { let t = null; await Promise.race([drawn, new Promise((r) => { t = setTimeout(r, SHOWN_WAIT_MS); })]); clearTimeout(t); }
      askedAt = now(); companyAsked = editYes && !!company();
      window = question ? question({ brief: line, always: true, pending: keep, onTimeout: () => noAnswer() }) : (tell(null, line), null);
      // The countdown. Once the user starts talking it no longer counts: what they say decides.
      let timer = null;
      const timed = auto ? new Promise((resolve) => { timer = setTimeout(() => { if (approval?.talked) return; by = 'auto'; resolve(true); }, auto * 1000); }) : new Promise(() => {});
      try {
        const ok = await Promise.race([clicked, voiced, timed, unanswered]);
        answered = !signal?.aborted; // a bubble taken down with its request is not an answer
        return { ok, by };
      } finally {
        clearTimeout(timer);
        window?.close(answered); // answered: every pending copy of this hand-off is cleared (flow.mjs)
        approval = null;
        closing.abort(); // closes the bubble if it was answered by voice or went by itself
        fs.rmSync(pendingFile, { force: true });
      }
    } finally {
      release();
    }
  }

  function start({ prompt, mode, project, followUp, settings, by, snap = null, box = null, leftovers = true, task = '', priv = null }) {
    const id = ++seq, t0 = now();
    // Feature 24: a hand-off that can edit gets the extension that records its commands (leftovers.mjs). macOS only.
    const lf = mode === 'edit' && leftovers && process.platform === 'darwin' ? prepareLeftovers({ tmpdir: leftoversTmp, spawnSyncImpl: leftoversSpawnSync, log }) : null;
    const lfOff = mode === 'edit' && process.platform === 'darwin' && !lf ? (leftovers ? 'setup' : 'load') : null; // why it runs without
    const dropLf = () => { lf.remove(); openLeftovers.delete(lf); };
    if (lf) openLeftovers.add(lf);
    // Old records go: keepLogsDays in the settings (30 unless it says otherwise; 0 keeps them all).
    if (settings.keepLogsDays > 0) {
      try {
        const logs = placesOf(home).piRecords, cutoff = t0 - settings.keepLogsDays * 864e5;
        for (const f of fs.readdirSync(logs)) { const p = path.join(logs, f); if (f.endsWith('.jsonl') && fs.statSync(p).mtimeMs < cutoff) fs.rmSync(p, { force: true }); }
      } catch { /* best effort */ }
    }
    const record = path.join(placesOf(home).piRecords, `${stamp()}_${String(id).padStart(3, '0')}_${mode}.jsonl`); // one file per hand-off
    const write = (o) => { try { fs.appendFileSync(record, `${typeof o === 'string' ? o : JSON.stringify(o)}\n`); } catch { /* the record is best effort */ } };
    const session = followUp ? sessions.get(project) : null;
    // "--" ends pi's options; a leading @ would attach a file, so it's kept off the front.
    const text = prompt.startsWith('@') ? ` ${prompt}` : prompt;
    // Round 4, E6d: a private run is given the agent directory of Ladoa's own, the local model for that one run and
    // his own resources by path (privateRun). Ladoa's own extension, the read-only tool list and the session are
    // unchanged, and so is everything after "--".
    if (priv) { try { fs.mkdirSync(priv.agentDir, { recursive: true }); fs.writeFileSync(path.join(priv.agentDir, 'models.json'), `${JSON.stringify(priv.models, null, 2)}\n`); } catch (e) { log('pi_private_failed', { why: e.message }); } }
    const args = [...(priv ? priv.args : []), '--mode', 'json', ...projectArgs(project, priv?.agentDir ?? piAgentDir(process.env, home)), ...(mode === 'read' ? ['--tools', READ_TOOLS] : []), ...(lf ? ['-e', lf.extension] : []), ...(session ? ['--session', session] : []), '--', text];
    write({ type: 'ladoa_handoff', at: new Date(t0).toISOString(), project, mode, follow_up: !!session, approved_by: by, snapshot: snap?.ref ?? null, undo: snap?.ref ? `git -C "${project}" restore --source=${snap.ref} --worktree -- .` : null, prompt, command: [settings.pi, ...args.slice(0, -1), '<prompt>'], sandbox: box ? 'on' : settings.sandbox ? 'not applied' : 'off', docker: box ? box.docker : undefined });
    const env = priv ? { ...priv.env } : { ...process.env };
    if (path.isAbsolute(settings.pi)) env.PATH = `${path.dirname(settings.pi)}${path.delimiter}${env.PATH ?? ''}`; // node sits beside it
    // A login shell, so pi and node are found the way they are in Terminal. The prompt travels as an argument, never as shell text.
    // Under the sandbox it's sandbox-exec that starts the shell, so the shell's start-up, pi and all they run are confined.
    // Round 4, E6d: a private run has no login shell, because its start-up files could put a provider's key back into
    // the environment the allowlist just emptied. pi is started directly, by the full path the settings give.
    const line = priv ? [settings.pi, ...args] : [shell, '-lc', 'exec "$0" "$@"', settings.pi, ...args];
    const [cmd, ...cmdArgs] = box ? [sandboxExec, '-p', lf ? `${box.profile}${lf.rules().join('\n')}\n` : box.profile, ...line] : line;
    // Local-only build (feature 24): pi is started as the leader of a process group of its own, so everything it
    // starts can be ended with it. The command and the sandbox are unchanged.
    const child = spawnImpl(cmd, cmdArgs, { cwd: project, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const group = endGroup(child, { killAfterMs: KILL_AFTER_MS });
    const guard = watchParent(child.pid, spawnImpl, lf?.dir ?? ''); // ends the group (and the recorded ones) if this process dies without a chance to
    if (lfOff) log('pi_leftovers_off', { why: lfOff });
    const j = job = { id, prompt, mode, project, at: t0, child, snapshot: snap?.ref ?? null, stopped: false, reply: '', problem: '', stderr: '', steps: 0, record, leftovers: lf, events: 0 };
    log('pi_start', { mode, followUp: !!session, chars: prompt.length });
    onChange();
    // Feature 41: the digest of the work (piwatch.mjs), and the updates: at most one every progressSeconds, only when
    // something changed since the last; a package installed, a deletion or move, the network or a push brings the
    // next one forward. Worded and said by the app (update); none without one, or with piUpdates "off".
    const watch = createWatch({ task: task || firstSentence(prompt), prompt, project, mode, extra: settings.piWatch, limits: settings.limits, now });
    j.watch = watch;
    const updates = createSchedule({ seconds: update && settings.piUpdates !== 'off' ? settings.progressSeconds : 0, due: () => { if (job === j && watch.pending()) update(watch, j); } });
    let stepAt = 0, stepTimer = null, stepText = '';
    const step = (line) => {
      j.steps++;
      const next = `Pi's ${line}…`;
      if (next === stepText) return; // the same thing again: nothing new to show
      stepText = next;
      const wait = stepAt + settings.limits.stepBubbleSeconds * 1000 - now();
      if (wait <= 0) { stepAt = now(); say(stepText); } else if (!stepTimer) stepTimer = setTimeout(() => { stepTimer = null; stepAt = now(); if (job === j) say(stepText); }, wait);
    };
    const onEvent = (e) => {
      try { const r = watch.event(e); if (r.urgent) updates.urgent(); else if (r.ended && !r.running) updates.settled(); } catch (err) { console.error('pi watch', err); }
      if (e.type === 'session' && typeof e.id === 'string') sessions.set(project, e.id);
      else if (e.type === 'tool_execution_start') step(describeStep(e.toolName, e.args));
      else if (e.type === 'auto_retry_start') step('trying again after an error');
      else if (e.type === 'compaction_start') step('tidying its memory');
      else if (e.type === 'message_end' && e.message?.role === 'assistant') {
        const t = messageText(e.message);
        if (t) j.reply = t;
        j.problem = e.message.stopReason === 'error' ? String(e.message.errorMessage ?? 'the model returned an error') : '';
      }
    };
    const events = createLines((line) => { // BROKEN M74
      let e;
      try { e = JSON.parse(line); } catch { write({ type: 'ladoa_unparsed', line: clip(line, 2000) }); return; }
      j.events++;
      if (e.type !== 'message_update') write(line); // the streaming deltas are left out; message_end has the whole text
      try { onEvent(e); } catch (err) { console.error('pi event', err); }
    });
    child.stdout.on('data', (d) => events.push(d));
    const errs = new StringDecoder('utf8');
    child.stderr.on('data', (d) => { j.stderr = (j.stderr + errs.write(d)).slice(-4000); });
    const timer = setTimeout(() => { j.problem = `it ran for over ${settings.maxMinutes} minutes, so I stopped it`; j.stopped = 'timeout'; group.end(); }, settings.maxMinutes * 60_000);
    let finished = false;
    const finish = (code, spawnError) => {
      if (finished) return;
      finished = true;
      events.end(); // a last line with no line break after it
      clearTimeout(timer); clearTimeout(stepTimer); updates.stop();
      group.end(); // pi has gone: nothing it started stays, whatever still holds its output open
      // Feature 24: pi couldn't load the extension (it stops before doing anything): started again without it.
      if (lf && !j.stopped && !j.events && code !== 0 && j.stderr.includes('Failed to load extension') && j.stderr.includes(path.basename(lf.dir))) {
        guard.stop(); dropLf();
        write({ type: 'ladoa_retry', why: 'pi could not load the extension that records its commands' });
        if (job === j) job = null;
        start({ prompt, mode, project, followUp, settings, by, snap, box, leftovers: false, task });
        return;
      }
      // Feature 24: what its commands left running (leftovers.mjs), then the watcher and the folder go.
      let leftNotice = lfOff ? offNotice : '', ended = 0;
      if (lf) {
        const ran = lf.ready() || !j.events;
        const { count, done } = lf.end('pi_end');
        done.then(dropLf, dropLf);
        ended = count; // feature 33: how many, for the line said when stand down ends
        if (count) leftNotice = endedNotice(count);
        else if (!ran) { leftNotice = offNotice; log('pi_leftovers_off', { why: 'hook' }); }
      }
      guard.stop();
      const errText = spawnError ? spawnError.message : j.stderr.trim().split('\n').filter(Boolean).slice(-3).join(' ');
      let status = 'done';
      if (j.stopped === true) status = 'stopped';
      else if (code === 127 || /command not found|No such file or directory/i.test(spawnError?.message ?? (code ? errText : ''))) { status = 'error'; j.problem = `I couldn't start pi ("${settings.pi}" wasn't found). Put its full path, from \`which pi\` in Terminal, as "pi" in ${tilde(settings.file, home)}.`; }
      else if (code && !j.events && /--no-approve/.test(j.stderr)) { status = 'error'; j.problem = 'This pi is too old to be kept from a project folder\'s own settings and extensions, so nothing was run. Update pi to 0.79 or newer.'; }
      else if (j.problem || code || !j.reply) { status = 'error'; j.problem ||= errText || (code ? `pi exited with code ${code}` : 'pi finished without a reply'); }
      // Feature 41: after an edit hand-off, what changed since the snapshot, however it changed (git, by its full path).
      if (j.snapshot && status !== 'stopped') {
        hold(COMPARE_GIT_CALLS * settings.limits.gitTimeoutSeconds, 'compare');
        const cmp = compareSnapshot(project, j.snapshot, { limits: settings.limits, since: t0 });
        if (cmp.changes) watch.compare(cmp.changes); else log('pi_compare_failed', { why: clip(String(cmp.why), 80) });
      }
      last = { prompt: j.prompt, mode: j.mode, project: j.project, snapshot: j.snapshot, status, reply: j.reply, problem: status === 'error' ? withoutTokens(j.problem) : '', at: now(), told: '' };
      write({ type: 'ladoa_result', at: new Date(now()).toISOString(), status, exit: code ?? null, ms: now() - t0, steps: j.steps, reply: j.reply, problem: last.problem || undefined });
      log('pi_end', { status, ms: now() - t0, steps: j.steps, chars: j.reply.length });
      if (job === j) job = null;
      onChange();
      // What's put on screen: pi's own words, whole and unchanged.
      const shown = `${status === 'stopped' ? 'Stopped pi.' : status === 'error' ? `Pi hit a problem: ${j.problem}${j.reply ? `\n\nBefore that it said:\n\n${j.reply}` : ''}` : `Here's what pi came back with:\n\n${j.reply}`}${leftNotice ? `\n\n${leftNotice}` : ''}`;
      const result = { status, reply: j.reply, problem: last.problem, prompt: j.prompt, mode: j.mode, snapshot: j.snapshot, shown, notice: leftNotice, ended, watch };
      // The app decides how it's told (sidekick.mjs: Ladoa says the gist in its own voice, then the full reply goes on
      // screen). Without one, it's shown and read out as it is.
      if (onDone) Promise.resolve().then(() => onDone(result)).catch((e) => { console.error('pi relay', e); tell(shown, null); });
      else tell(shown, status === 'done' ? `Pi says: ${forVoice(j.reply)}${leftNotice ? ` ${leftNotice}` : ''}` : forVoice(shown));
    };
    child.on('error', (e) => finish(null, e));
    child.on('close', (code) => finish(code));
    // Finished when pi exits, not when its output closes: something pi started can hold that open for as long as
    // it runs. A moment is left for pi's last lines to arrive.
    child.on('exit', (code) => setTimeout(() => finish(code), EXIT_DRAIN_MS));
    j.group = group;
    return j;
  }

  function stop() {
    if (!job) return false;
    job.stopped = true;
    job.group.end();
    return true;
  }

  /** At quit: everything pi started is ended now. Resolves when it has gone (at the latest after the kill). */
  function stopAll() {
    const g = job?.group;
    if (!g) return Promise.resolve();
    job.stopped = true;
    const left = job.leftovers?.end('quit'); // feature 24: what pi's commands left running ends with it
    return Promise.all([g.end(), left?.done]);
  }
  /** As this process ends, whatever the reason: no waiting is possible, so the group is killed outright, and what
   *  pi's commands left running too. */
  function killNow() { for (const g of groups) g.kill(); for (const lf of openLeftovers) { lf.endNow(); lf.remove(); } }

  /** One hand-off: its checks, the Send bubble, and pi started on a yes. → { ok, mode, project }. kept: the pending
   *  question this is, when it is asked again: then there is no countdown, whatever its mode, so a hand-off is never
   *  sent because it was pending. Throws Unanswered when the answer window ran out (it is kept, or kept again). */
  async function handoff({ text, mode, followUp, task = '', privateMode = false, byCode = false }, signal, { kept = null } = {}) {
        if (!text) throw new Error('The prompt is empty.');
        const settings = loadSettings(home);
        if (text.length > settings.limits.promptChars) throw new Error(`The prompt is over ${settings.limits.promptChars} characters. Make it shorter: name the files instead of pasting them.`);
        const problem = projectProblem(settings.project, home);
        if (problem) throw new Error(`${problem} Tell ${userName} to fix "project" in ${tilde(settings.fileOf('project'), home)}.`);
        const cont = !!followUp && sessions.has(settings.project);
        const m = mode === 'edit' ? 'edit' : 'read';
        // Round 4, E6d: in private mode pi runs on the local model he named, or not at all. Refused before anything
        // is shown, started or written.
        let priv = null;
        if (privateMode) {
          priv = privateRun({ home, settings });
          if (priv.why) { log('pi_private_refused', { why: priv.why.slice(0, 40) }); throw new Error(priv.why); }
          if (!path.isAbsolute(settings.pi)) { log('pi_private_refused', { why: 'command' }); throw new Error(PRIVATE_NO_COMMAND); }
        }
        // Things the Send bubble points out: settings changed by something other than Ladoa, an unusual pi command,
        // and (for edits) whether there's a snapshot to go back to.
        const notes = [];
        const now_ = settingsText(settings);
        if (seen !== null && seen !== now_) notes.push(`⚠ ${settingFile('project')} has changed since the last hand-off. Check the folder above.`);
        seen = now_;
        if (settings.pi !== 'pi') notes.push(`⚠ pi is started with: ${settings.pi}`);
        let snap = null;
        if (m === 'edit') {
          hold(SNAPSHOT_GIT_CALLS * settings.limits.gitTimeoutSeconds, 'snapshot');
          snap = snapshot(settings.project, stamp(), { init: settings.project === settings.workspace, limits: settings.limits });
          notes.push(snap.ref ? 'Undo snapshot taken.' : `No undo snapshot (${snap.why}).`);
        }
        // The sandbox: built and tried before anything is shown, so the bubble says what will really happen. If it
        // can't be applied the hand-off is not sent by itself, and not confined if it is sent: the owner decides.
        let box = null, unconfined = false;
        if (!settings.sandbox) notes.push('⚠ Sandbox is off: pi is not confined.');
        else {
          let why;
          try { box = sandboxProfile({ home, project: settings.project, settings, volumes, privatePort: priv ? priv.port : 0 }); why = sandboxProblem(box.profile, sandboxExec); } catch (e) { why = e.message; }
          if (why) { box = null; unconfined = true; notes.push(`⚠ The sandbox could not be applied (${why}). If you send, pi runs unconfined.`); }
          else {
            notes.push(`Sandboxed: pi can read ${box.reads} folder${box.reads === 1 ? '' : 's'} and write only in this project.`);
            if (box.docker) notes.push('Docker allowed: containers can reach folders outside this project.');
          }
        }
        // Feature 34: pi isn't masked. The bubble says how many words on the masking list the prompt holds (a count
        // only), and such a hand-off is never sent by the countdown.
        const listed = settings.masking === false ? 0 : listedCount(text, cleanMask(settings.mask, { maxEntries: settings.limits.maskEntries }).entries);
        if (listed) notes.push(`⚠ pi isn't masked: ${listed} word${listed === 1 ? '' : 's'} on your masking list ${listed === 1 ? 'is' : 'are'} in this prompt.`);
        // Round 3, item 3 (the owner's answer, 2026-12-07): while the local model is chosen nothing of Ladoa's goes to
        // Anthropic, but pi talks to the provider in its own settings, so the bubble says so.
        if (!priv && tryLocal(localChosen)) notes.push(PI_OWN_PROVIDER);
        // Round 4, E6d: in private mode the run is confined to the local model's own address, so it is only sent
        // sandboxed; and the bubble and the spoken question name the model.
        if (priv && unconfined) { log('pi_private_refused', { why: 'sandbox' }); throw new Error(PRIVATE_NO_SANDBOX); }
        const privateLine = priv ? privateModelLine(priv.name) : '';
        if (priv) notes.push(privateLine, 'No extensions or saved keys of pi\'s own in private mode: your skills, extensions and prompt templates are loaded by path.');
        // A hand-off code made from his own words never counts down, whatever its mode: his Send decides (guarantee 3).
        const auto = !kept && !byCode && m === 'read' && !unconfined && !listed ? settings.autoSendReadOnly : 0;
        const { ok, by } = await approve({ prompt: text, mode: m, project: settings.project, followUp: cont, dir: settings.dir, notes, auto, limits: settings.limits, kept, task, sandboxed: settings.sandbox ? !!box : false, yesByVoice: settings.editYesByVoice === true, listed, privateLine }, signal);
        if (!ok) { log('pi_declined', { mode: m }); return { ok: false, mode: m, project: settings.project }; }
        start({ prompt: text, mode: m, project: settings.project, followUp: cont, settings, by, snap, box, task, priv });
        return { ok: true, mode: m, project: settings.project };
  }
  /** A pending hand-off (flow.mjs). Looked at first, without asking: it is lost when its prompt can't be read or pi
   *  now works in another folder (said in one line). Otherwise ask() asks it again in full: a new Send bubble with
   *  the whole prompt, and no countdown. */
  async function reask(q) {
    if (job) return { later: true };
    const d = q?.data ?? {};
    let settings;
    try { settings = loadSettings(home); } catch { return { later: true }; }
    if (typeof d.prompt !== 'string' || !d.prompt.trim()) return { dropped: 'A task for pi was waiting for your answer, but I can no longer read it, so it was not sent.' };
    if (settings.project !== d.project || projectProblem(settings.project, home)) return { dropped: 'A task for pi was waiting for your answer, but pi now works in another folder, so it was not sent.' };
    return { ask: async () => {
      const r = await handoff({ text: d.prompt.trim(), mode: d.mode, followUp: d.followUp, task: typeof d.task === 'string' ? d.task : '', privateMode: d.privateMode === true }, undefined, { kept: q });
      if (r.ok) tell('Sent to pi.', 'Sent to pi.');
      return {};
    } };
  }
  /** The folder pi works in, changed after a yes. → what to say. A no throws (declined: true). */
  async function switchTo(name, signal, kept = null) {
        const settings = loadSettings(home);
        const want = String(name ?? '').trim().toLowerCase();
        const hit = settings.projects.find((p) => p.name.toLowerCase() === want) ?? settings.projects.find((p) => p.name.toLowerCase().includes(want) && want.length > 2);
        if (!hit) throw new Error(`No project called "${name}". The list: ${settings.projects.map((p) => p.name).join(', ')}. ${userName} adds projects in ${tilde(settings.fileOf('projects'), home)}.`);
        const problem = projectProblem(hit.dir, home);
        if (problem) throw new Error(problem);
        if (hit.dir === settings.project) return { same: true, text: `pi already works in ${hit.name} (${tilde(hit.dir, home)}).` };
        const buttons = ['Switch', "Don't switch"]; // answered by which button it was, not by its words
        const opts = { placeholder: `Have pi work in ${hit.name} (${tilde(hit.dir, home)}) from now on?`, choices: buttons };
        // Feature 22: with askYesNo (answers.mjs) it also takes a spoken yes or no, and is kept when nobody answers.
        const answer = askYesNo ? await askYesNo({ ...opts, pending: { ...(kept ? { id: kept.id, at: kept.at } : {}), kind: 'project', brief: `Have pi work in ${hit.name} from now on?`, data: { name: hit.name } } }, signal) : await ask(opts, signal);
        const a = firstButton(answer, buttons);
        if (!a) throw Object.assign(new Error(`${userName} said no, so pi stays in ${tilde(settings.project, home)}.`), { declined: true });
        // Kept in state.json, never settings/pi.json (that file is the owner's), with "project" as the settings file has it
        // now: if the owner edits that later, their value wins over this choice.
        writeState(settings.dir, { ...readState(settings.dir), project: tilde(hit.dir, home), projectWas: tilde(settings.fileProject, home) });
        log('pi_project', {});
        onChange();
        return { text: `pi now works in ${hit.name} (${tilde(hit.dir, home)}).` };
  }
  /** A pending folder question (flow.mjs). pi already works there: done, cleared without a word. The project is
   *  gone from the list: said in one line. Otherwise ask() asks it again. */
  async function reswitch(q) {
    if (job) return { later: true };
    let settings;
    try { settings = loadSettings(home); } catch { return { later: true }; }
    const want = String(q?.data?.name ?? '').trim().toLowerCase();
    const hit = settings.projects.find((p) => p.name.toLowerCase() === want);
    if (hit && hit.dir === settings.project) return { done: true };
    if (!hit || projectProblem(hit.dir, home)) return { dropped: `You hadn't answered whether pi should work in ${q?.data?.name ?? 'another folder'}. That project can no longer be used, so pi stays where it is.` };
    return { ask: async () => {
      try {
        const r = await switchTo(hit.name, undefined, q);
        if (!r.same) tell(r.text, r.text);
      } catch (e) { if (!e.declined) throw e; }
      return {};
    } };
  }

  const tools = [
    {
      name: 'ask_pi',
      description: `Hand a task to pi, ${userName}'s coding agent: the only way anything is read from, searched in, written to or run on ${userName}'s files. Write prompt as a complete instruction in ${userName}'s own words and intent, adding nothing they didn't ask for; pi has not seen this conversation or the screen, so include what it needs (file names, what was said, text you read on screen if they asked about it). mode "read" lets pi only read and search; "edit" also lets it change files and run commands: use "edit" only when ${userName} asked for something to be changed, made or run. follow_up true continues the last pi task in this project, e.g. to pass on ${userName}'s answer to a question pi asked. ${userName} always sees the exact prompt first: a read-only task then goes by itself after a few seconds unless they stop it, and one that can edit goes only when they say send. pi then works in the background and the app shows its steps. Don't wait for it: you're told when pi has finished.`,
      parameters: z.object({ prompt: z.string(), mode: z.enum(['read', 'edit']), follow_up: z.boolean().optional() }),
      executionMode: 'sequential', timeoutMs: limitsFor(home).answerWaitMinutes * 60_000, // time to read the prompt and answer; pi itself runs in the background
      execute: async ({ prompt, mode, follow_up: followUp }, ctx) => {
        if (job) throw new Error('pi is still working on the last task. Wait for its reply, or stop it with stop_pi.');
        const r = await handoff({ text: String(prompt ?? '').trim(), mode, followUp, task: String(taskWords() ?? '').trim() }, ctx?.signal);
        if (!r.ok) throw new Error(`${userName} didn't say send, so nothing went to pi. Don't ask again unless they bring it up.`);
        return `Sent to pi (${r.mode === 'edit' ? 'editing allowed' : 'read only'}, in ${tilde(r.project, home)}). It's working in the background and the app shows ${userName} its steps. Say in a few words, your own way, that pi is on it, and stop: you'll be told when it has finished.`;
      },
    },
    {
      name: 'stop_pi', description: `Stop the task pi is working on. Use when ${userName} says to stop or cancel pi.`,
      parameters: z.object({}),
      execute: async () => (stop() ? 'Stopping pi.' : 'pi isn\'t working on anything.'),
    },
    {
      name: 'switch_project',
      description: `Change the folder pi works in, to one of the projects listed in the <live-state> block (${userName} keeps that list in ~/Ladoa/settings/pi.json; you can't add to it). Only when ${userName} asks to work on another project. They're asked to confirm.`,
      parameters: z.object({ name: z.string() }), executionMode: 'sequential',
      execute: async ({ name }, ctx) => {
        if (job) throw new Error('pi is working. Switch projects after it finishes, or stop it first.');
        return (await switchTo(name, ctx?.signal)).text;
      },
    },
  ];

  /** Lines for the model's live state: where pi works, whether it's busy, what it last said. */
  function live() {
    let s;
    try { s = loadSettings(home); } catch (e) { return `- pi: its settings file has a problem (${e.message}).`; }
    const others = s.projects.filter((p) => p.dir !== s.project).map((p) => p.name);
    const lines = [`- pi works in: ${tilde(s.project, home)}${others.length ? `. Other projects ${userName} listed: ${others.join(', ')}` : ''}.`];
    for (const r of s.routines.slice(0, s.limits.routinesShown)) lines.push(`- Routine "${r.name}": ${r.steps.map((x, i) => `${i + 1}) ${x}`).join('  ')}`);
    if (job) lines.push(`- pi is WORKING now (${job.mode === 'edit' ? 'editing allowed' : 'read only'}) on: "${clip(job.prompt, 300)}". Until it replies you can only talk, keep the to-do list and notes, or stop_pi.`);
    else if (last && last.project === s.project) {
      const said = last.reply ? ` pi's reply (the app puts it on screen for ${userName} in full): <<<${clip(last.reply, s.limits.piReplyChars)}>>>` : '';
      lines.push(`- Last pi task (${last.status}${last.problem ? `: ${clip(last.problem, 200)}` : ''}; ${last.mode === 'edit' ? 'editing allowed' : 'read only'}): "${clip(last.prompt, 300)}".${said}${last.snapshot ? ` A snapshot from before pi's edits is kept as ${last.snapshot}; to undo, ${userName} runs in Terminal: git -C "${last.project}" restore --source=${last.snapshot} --worktree -- .` : ''}${/\?\s*$/.test(last.reply) ? ` It ended with a question: ${userName}'s answer goes to pi with ask_pi and follow_up true.` : ''}${last.told ? ` What you told ${userName} about it: "${clip(last.told, 600)}".` : ''}`);
    }
    return lines.join('\n');
  }

  /** What was handed to pi on a day (a Date): [{ time, mode, prompt, status }], oldest first, from the records. */
  function tasksOn(day) {
    const out = [];
    try {
      const s = loadSettings(home), prefix = stamp(day).slice(0, 10);
      for (const f of fs.readdirSync(placesOf(home).piRecords).filter((n) => n.startsWith(prefix) && n.endsWith('.jsonl')).sort()) {
        const rows = rowsOf(fs.readFileSync(path.join(placesOf(home).piRecords, f), 'utf8')), first = rows[0], lastRow = rows.at(-1);
        if (!isHandoffRow(first)) continue;
        out.push({ time: `${f.slice(11, 13)}:${f.slice(13, 15)}`, mode: first.mode, prompt: clip(String(first.prompt ?? ''), 160), status: isResultRow(lastRow) ? lastRow.status : 'unfinished' });
      }
    } catch (e) { if (e.code !== 'ENOENT') out.unread = true; } // BROKEN M75: not the same as nothing
    return out;
  }

  /** The briefing that's due now, if any: { kind, note } (note is the system note for the model). A morning one is
   *  due from its time for four hours, an evening one from its time until midnight, each once a day. done(kind)
   *  marks it given. */
  function briefing(d = new Date(now())) {
    let s; try { s = loadSettings(home); } catch { return null; }
    const mins = d.getHours() * 60 + d.getMinutes(), today = stamp(d).slice(0, 10);
    const given = readState(s.dir).briefings ?? {};
    const list = (tasks) => (tasks.length ? tasks.map((t) => `- ${t.time} (${t.mode === 'edit' ? 'could edit' : 'read only'}, ${t.status}): ${t.prompt}`).join('\n') : tasks.unread ? '- not known: pi\'s records couldn\'t be read (say that, never that there was nothing)' : '- nothing');
    const due = (kind, until) => s.briefings[kind] !== null && mins >= s.briefings[kind] && mins < until && given[kind] !== today;
    if (due('morning', s.briefings.morning + s.limits.morningBriefingWindowHours * 60)) {
      const y = new Date(d); y.setDate(y.getDate() - 1);
      return { kind: 'morning', note: `(System, not ${userName}: it's time for the morning briefing they set up. In a few short spoken sentences, in character: greet them, say how their to-do list stands and what is planned today, from the outline at the end of this note (its numbers and today's plan; call no tool, and name no to-do that isn't in it), and what pi worked on yesterday, from this list. Don't read the list out line by line.)\nWhat pi was asked yesterday:\n${list(tasksOn(y))}` };
    }
    if (due('evening', 24 * 60)) {
      return { kind: 'evening', note: `(System, not ${userName}: it's time for the end-of-day summary they set up. Tell them in one or two spoken sentences what pi was asked today, from this list, and what stood out. The app writes the day's review in their daily note and tells them its counts itself: don't repeat them, write no note, and call no tool.)\nWhat pi was asked today:\n${list(tasksOn(d))}` };
    }
    return null;
  }
  /** Feature 31: whether a briefing of this kind is still due (its window open, not given today): one in the quiet
   *  queue is dropped as out of date when it isn't. */
  briefing.open = (kind, d = new Date(now())) => {
    let s; try { s = loadSettings(home); } catch { return false; }
    const mins = d.getHours() * 60 + d.getMinutes(), given = readState(s.dir).briefings ?? {};
    const until = kind === 'morning' ? s.briefings.morning + s.limits.morningBriefingWindowHours * 60 : 24 * 60;
    return s.briefings[kind] != null && mins >= s.briefings[kind] && mins < until && given[kind] !== stamp(d).slice(0, 10);
  };
  briefing.done = (kind, d = new Date(now())) => {
    try {
      const s = loadSettings(home), state = readState(s.dir);
      writeState(s.dir, { ...state, briefings: { ...(state.briefings ?? {}), [kind]: stamp(d).slice(0, 10) } });
    } catch { /* best effort */ }
  };

  return {
    tools, live, stop, stopAll, killNow, tasksOn, briefing,
    /** Round 4, E6d: the hand-off code makes from his own words (piframe.mjs), on every route. Same checks, same
     *  Send bubble, same guarantees as the tool's: this is the tool's own path, called by code. */
    handoff: (o, signal) => handoff({ ...o, byCode: true }, signal),
    busy: () => !!job,
    /** Feature 41: the closing summary that was said, kept for the live state ("what did pi decide?"). */
    told(text) { if (last) last.told = String(text ?? ''); },
    /** Feature 41: the digest of the hand-off pi is working on, or null. */
    watching: () => job?.watch ?? null,
    /** Something said while a Send bubble is open is for the bubble: "send" sends, "no" doesn't, anything else leaves
     *  it open. True when a bubble was open. */
    heard(text, opts) { if (!approval || hidden()) return false; approval.answer(text, opts); return true; }, // MINI-1, M2: never while off the screen
    /** Pending questions of these kinds, asked again (flow.mjs): a hand-off, and the folder pi works in. */
    resume: { handoff: reask, project: reswitch },
    /** The user started talking. True while a Send bubble is open: what they say will answer it. */
    listening() { if (!approval || hidden()) return false; approval.listening = approval.talked = true; return true; },
    /** They stopped and nothing was heard: nothing is sent, and the bubble stays open. True when one was listening. */
    unheard() { if (!approval?.listening) return false; approval.answer(''); return true; },
    /** The Send bubble: null (none), 'listening' (open, and they are talking) or 'idle' (open, waiting). */
    bubble: () => (approval ? (approval.listening ? 'listening' : 'idle') : null),
    /** Feature 21, part b: the hand-off waiting for Send, as Mission Control shows it, or null; and its two buttons. */
    waiting: () => (approval?.card ? { ...approval.card } : null),
    decide: (ok) => { approval?.decide?.(ok); },
    state: () => ({ working: job ? { prompt: job.prompt, mode: job.mode, project: job.project, since: job.at } : null, last }),
  };
}

/** What stays in code, for the owner to see (the "reference" part of reference/pi.json): the sandbox's lists and
 *  the guards and fixed facts no setting changes. Built from the constants themselves; paths are written with ~. */
export function codeReference() {
  const h = '~', show = (p) => p.replace(placesOf('/HOME').root, '~/Ladoa');
  const blocked = BLOCKED(h, blockedInRoot('/HOME').map(([k, p]) => [k, show(p)]));
  return {
    refusedWhenWrong: { settings: [...PROTECTING, 'limits (when it isn\'t an object)', 'an entry on the masking list that would leave a word unmasked (while masking is on)'], what: 'a wrong value in one of these is treated like a file that can\'t be read: every request gets one line saying which setting and what it should be, and nothing else, until it is fixed; a wrong value in any other setting gets a notice and its default' },
    limitRanges: Object.fromEntries(Object.entries(LIMITS).map(([k, v]) => [k, { min: v.min, max: v.max, ...(v.whole ? { wholeNumber: true } : {}), ...(v.zero ? { zero: v.zero } : {}) }])),
    kokoroRanges: { python: '"" (off: the macOS voice speaks), or a full path to a program that exists, with the versions tested (pythonTested); started directly, never through a shell', pythonTested: { ...TESTED_VOICE }, model: 'a name as downloaded ("owner/name"), or a folder', voice: 'a voice that ships with the model, such as bm_george, or two of one language joined by a comma, blended equally, such as "bm_george,bm_daniel"', lang: 'one letter', speed: { min: KOKORO.speed.min, max: KOKORO.speed.max }, cacheMB: { min: KOKORO.cacheMB.min, max: KOKORO.cacheMB.max, wholeNumber: true, zero: 'MLX keeps no freed memory for reuse' }, memoryMB: { min: KOKORO.memoryMB.min, max: KOKORO.memoryMB.max, wholeNumber: true }, memory: 'read when the helper starts', sleepAfterMinutes: { min: KOKORO.sleepAfterMinutes.min, max: KOKORO.sleepAfterMinutes.max, wholeNumber: true, zero: 'it never sleeps', wakes: `on the talk key, an answer window, a spoken request, and ${WAKE_BEFORE_BRIEFING_MINUTES} minutes before a briefing; meanwhile the Mac's voice speaks` } },
    personaRanges: { name: 'up to 40 characters', address: 'up to 30 letters, or "" for none', manner: 'up to 200 characters', humour: 'up to 100 characters', maxSentences: { min: PERSONA.maxSentences.min, max: PERSONA.maxSentences.max, wholeNumber: true }, beats: 'one to forty short lines', addressEverySeconds: { min: PERSONA.addressEverySeconds.min, max: PERSONA.addressEverySeconds.max, wholeNumber: true, zero: 'the form of address is used every time' }, rule: 'the persona changes how Ladoa speaks and nothing about what it may do' },
    voiceEngines: [...VOICE_ENGINES],
    // Feature 21: the orb's design, fixed in the app (orb.js, which test/orb.test.mjs checks against this); only its
    // size on screen is a setting (orb.size).
    orb: { design: { ...ORB_DESIGN }, size: { min: ORB.size.min, max: ORB.size.max, unit: 'points across' }, stillAtRest: true, framesPerSecondAtMost: 30, dial: 'the working day, calendar.dayStart to calendar.dayEnd, redrawn every five minutes and when a block starts or ends' },
    localRanges: { address: '"" (off) or http://127.0.0.1:<port>/v1 (port 1024 to 65535); no other host, name or https', model: 'the id the server lists, or "" for the first one', historyExchanges: { min: LOCAL.historyExchanges.min, max: LOCAL.historyExchanges.max, wholeNumber: true }, maxSteps: { min: LOCAL.maxSteps.min, max: LOCAL.maxSteps.max, wholeNumber: true }, confirmChanges: 'true: a change the local model chose is shown as a question and saved only on a yes; what code decided from fixed words is saved at once either way', start: { python: 'a full path to the Python that has mlx-vlm, or "" (Ladoa starts no server)', model: [...LOCAL_MODELS], modelInFull: '{ "repo": "<owner>/<name>", "revision": "<40-character commit>", "sha256": "<64 characters>" }, with "draft": { repo, revision, sha256, blockSize 1 to 8 } if it has one; MLX only; sha256 left out: the notice gives the hash found; not used until rated ("rate the local model")', port: { min: LOCAL_START.port.min, max: LOCAL_START.port.max, wholeNumber: true }, sleepAfterMinutes: { min: 0, max: LOCAL_START.sleepAfterMinutes.max, wholeNumber: true, zero: 'it never sleeps' }, draft: 'the pinned drafter, when its files are on this Mac; never downloaded', waitSeconds: { min: LOCAL_START.waitSeconds.min, max: LOCAL_START.waitSeconds.max, wholeNumber: true, means: 'how long a start may take to load the model and answer; then the request gets "The local model could not start, so nothing was sent."' } } },
    // Queue item 5 (the owner, 2026-11-29): the switches that protect something and the shortcuts, moved from the menu.
    movedSwitches: { settings: [...MOVED], menu: 'shown greyed under "Set in the settings files"; clicking one changes nothing', whileMissing: 'the stricter of the default and what the menu had when this build first started; autoListenQuestions, when in the file, decides alone; one start-up line names what to add', whenUnusable: STRICT, applies: 'at the next use; talkKeys and muteWhileTalking reach the voice helper within 30 seconds' },
    shortcutsRanges: { talk: `a pair of modifier keys, one of ${writeChords(process.platform).map((c) => JSON.stringify(c)).join(', ')}`, typeToAsk: 'the same, and not the pair of talk', show: 'at least one of Control, Alt or Command, then one key, like "Control+Alt+KeyS"', askAboutArea: 'the same', list: 'the same', rule: 'no two the same, and none the same as standDown.shortcut', whileMissing: 'the one set before in the setup guide', takenByAnotherApp: 'a bubble names the setting' },
    calendarRanges: { dayStart: 'HH:MM', dayEnd: 'HH:MM, after dayStart', lunch: '["HH:MM", "HH:MM"], or [] or null for no break', gapMinutes: { min: CALENDAR.gapMinutes.min, max: CALENDAR.gapMinutes.max, wholeNumber: true }, syncSeconds: { min: CALENDAR.syncSeconds.min, max: CALENDAR.syncSeconds.max }, dayTurnsAt: 'HH:MM, not after dayStart: when one day\'s note ends and the next one\'s starts', reviewAt: 'HH:MM, or "" for only when asked; when it is missing it is dayEnd\'s value' },
    superProductivity: {
      address: `http://${SP.host}:${SP.port}`, tokenFile: `${h}/${SP.tokenFile}`, tokenKept: 'read from that file for each request; never stored, logged or shown',
      requestsSent: [...SP.requests], neverSent: 'DELETE',
      urgentTag: SP.urgentTag, importantTag: SP.importantTag, isItThereCheckSeconds: SP.healthSeconds,
      synced: ['title', 'done', 'start time', 'length', 'urgent', 'important', 'due time (the app\'s deadline)'],
      adopted: 'after the owner\'s yes, every open task in the app that is not a sub-task has a to-do, in any project, with or without a time; a task added in the app later is adopted by the next sync',
      readFromAnAdoptedTask: ['title', 'done', 'start time', 'length', 'urgent', 'important', 'due time (the app\'s deadline)', 'whether it repeats (not the rule)'],
      neverRead: ['notes', 'attachments', 'sub-tasks', 'the repeat rule'],
      // Round 4, E3 (the owner, 2026-12-13): his questions about what is kept in the app are answered by code, from
      // the app, never from a screenshot. These reads keep nothing: the answer is worded and the lists are dropped.
      readForHisQuestions: { what: ['the inbox', 'the Eisenhower matrix (the app\'s own two tags)', 'the projects and their tasks', 'the tags'], from: ['GET /tasks', 'GET /projects', 'GET /tags'], notGiven: ['boards (kanban)', 'the planner'], kept: 'nothing: the lists are read, the answer is worded by code, and they are dropped', ofATask: ['title', 'done', 'project', 'tags', 'length'] },
      written: 'only linked tasks, only the seven synced fields, only what was changed in Ladoa; a task is never deleted, and none is created for an adopted to-do',
      dayCleared: 'the owner, 2026-11-29: when Ladoa takes a block off a task it made, the task\'s day (dueDay) is cleared too, if it is still the day the app gave the task when Ladoa made it (kept in state.json until then); a day changed since, and any task from the app, are left',
      takenOffLadoaList: 'a task that came from the app stays there exactly as it is, time included, and is not adopted again while it stays open; a task Ladoa made loses its time and stays',
      fromTasksWithoutAToDo: ['title', 'start time', 'length', 'done'],
      titlesShown: SP.titlesShown,
    },
    dueNudge: { for: 'reminders; a to-do whose due time passes gets a check-in instead (feature 25)', wording: '"<title> is due at <time>." ("was due" once it is late; with the day when that isn\'t today), built by the app, shown and spoken, whatever the speaking budget says', sentToTheModel: 'nothing', namedInOne: NUDGE.named, thenCounted: 'and N more are due: the list shows them', wasDueAfterMinutes: NUDGE.lateMinutes },
    sandbox: {
      builtInToolFolders: [...TOOL_FOLDERS],
      blockedFolders: blocked.filter(([kind]) => kind === 'subpath').map(([, p]) => p),
      blockedFiles: blocked.filter(([kind]) => kind === 'literal').map(([, p]) => p),
      startupFilesReadable: STARTUP.map((f) => `${h}/${f}`),
      piMayWriteInItsOwnFolder: PI_WRITES.map(([kind, f]) => `${h}/${PI_HOME}/agent/${f}${kind === 'subpath' ? '/' : ''}`),
      programsPiCannotRun: [...NO_EXEC],
      externalDrives: VOLUMES,
      dockerReadableWhenAllowed: DOCKER_READS.map((d) => `${h}/${d}`),
      dockerSocketsClosedOtherwise: [...DOCKER_SOCKETS.home.map((d) => `${h}/${d}`), ...DOCKER_SOCKETS.system],
      alwaysReadable: [`${h}/${PI_HOME}`, 'the folder of the "pi" command, when "pi" is a full path'],
      alwaysWritable: [...WRITE_ALWAYS, ...TEMP, 'your temporary folder ($TMPDIR) and the cache folder beside it'],
      sandboxProgram: SANDBOX_EXEC,
    },
    tools: { removed: [...REMOVED], piReadOnly: READ_TOOLS.split(','), allowedWhilePiWorks: [...DURING] },
    files: {
      tools: [...FILE_TOOLS], madeBy: 'Ladoa\'s own (files.mjs), in place of upstream\'s, which stay removed; no program is started and nothing is written',
      switch: '"files": false turns them off (each then says so and reads nothing)',
      where: 'the current project, the folders under "projects" and "readOnly", by real path (links resolved first)',
      refused: ['anything on the sandbox\'s blocked list (sandbox.blockedFolders and blockedFiles)', 'what safety.mjs never reads: keys, passwords, tokens, .env files, other apps\' data', 'the notes vault (notes have their own tools)', 'Ladoa\'s own files in ~/Ladoa (pi\'s workspace aside)', 'a file with more than one hard link', 'a file that isn\'t text (a NUL byte in its first 8 KB)', 'a search of a whole home folder, Library or drive'],
      links: 'a listing marks a link and never follows it; a find or a search never goes through one; a file is opened without following a final link and checked to be the file its path led to',
      skippedInFindsAndSearches: [...SKIPPED_FOLDERS],
      when: 'only in a request the owner typed or spoke; never in one the app makes (a briefing, pi\'s summary, a system note), never on Ladoa\'s own initiative; refused while pi works',
      names: 'list_files and find_files give names and paths only, in any request he typed or spoke',
      contents: { ask: 'the default: a file\'s text (a read, or a search\'s matching lines) goes to a model only when his own words in that request name the file, or he said yes to a bubble naming exactly the files; no answer reads nothing; each further read (a further part too) needs his words or his yes again; a file\'s text never counts as his words; after a no, that file is not asked about again in that request', free: 'any read in a request he typed or spoke', search: 'with "ask", the files with matches that his words don\'t name are listed in one bubble; with no yes, nothing from them is sent, not even their names' },
      namedBy: 'his words name a file when the whole file name, with or without its extension, is in them as words ("segment.py", "segment dot py", "segment"), or every word of the name is (split at _ - . spaces, capitals and digits), these small words aside; a name of one word counts without its extension only when the sentence also has one of aboutFileWords (a note\'s title: "note" too)', smallWords: [...NAME_SMALL_WORDS], aboutFileWords: [...ABOUT_FILE_WORDS],
      privateMode: 'a private request goes to the local model only, so a file\'s text read in it never reaches the provider',
      localRoute: 'read_file and find_files, with limits.localFileChars a part; "read <file name>" as the whole sentence is read by code first and the local model words the answer',
      shown: 'the bubble\'s tool tag and the activity list name the file read, the folder listed, the name found or the words searched for',
      logged: 'the tool, the characters and whether it was refused; never a path, a name or any text',
      ledger: 'each request\'s line counts the file texts and their characters (fileTexts, fileChars); "what left the Mac today?" says them',
    },
    noteEdits: {
      tools: ['edit_note', 'undo_note_edit'], what: 'exact replacements (each piece of text found once in the note); a whole new text only when his words in that request say rewrite',
      named: 'the note\'s title, judged as files.namedBy, in his words in that request', notEditable: ['daily notes and task pages', 'on the provider\'s route, a private note', 'a link, or a file with more than one hard link'],
      shown: '"Change <title>?" with the removed (-) and added (+) lines, limits.noteEditLines at most, then "and N more lines"; buttons Save it and Keep it as it is',
      saveWords: [...SAVE_WORDS], keepWords: [...KEEP_NOTE_WORDS], saveRule: 'only these, said alone, with the filler words and the persona\'s name around them, hands-free too; nothing else saves (not "yes")',
      noAnswer: 'nothing is saved, and the question is not kept',
      written: 'the previous version first, then the note through the vault\'s one writer: a temporary file beside it renamed over it, only when the note still holds exactly what was shown; never empty; no note is ever deleted or renamed',
      versions: `~/Ladoa/${VERSIONS_FOLDER}/, with the vault's folders below it, "<title> <YYYY-MM-DD HHMM>.md", outside the vault, never deleted`,
      undo: `undo_note_edit, only when his words in that request say undo, revert, restore or put back: the last edit (or the named note's) is put back, shown and saved like an edit, and the version it replaces is kept too; the last ${KEEP_EDITS} edits are remembered in state.json "noteEdits"`,
      log: 'a line "Edited: [[<title>]]" in the daily note\'s Log', ledger: 'a note\'s text sent to the provider (read_note, search_notes) is counted as noteTexts and noteChars',
    },
    findAnywhere: {
      what: '"where is <name>?", "find the file <name>", "which folder is <name> in?": decided and answered by code alone on either route (findany.mjs); no model is asked and no file name or path goes to any model',
      when: '"where is …" only when the name looks like a file or a folder (an extension, or a type word: file, folder, document, PDF and the like); "find the file …" and "which folder is … in?" always; anything else goes the usual way',
      how: 'Spotlight, by name only, through the hands helper (ladoa-hands find and reveal, started per command like every hands command); contents are never read; macOS only',
      where: 'the home folder, and the local external drives when "findDrives" is true (network drives never)',
      leftOut: ['~/Library (iCloud Drive and the cloud folders with it)', 'hidden files and folders (the Trash with them)', 'the sandbox\'s blocked list', 'Ladoa\'s own folders (~/Ladoa, ~/.gg)', 'the notes vault', 'what safety.mjs never reads (keys, passwords, .env files, other apps\' data)', 'apps, and the insides of packages', 'Time Machine backups', 'node_modules, .git and virtual environments', 'the folders in "findLeaveOut"'],
      ranked: 'the name is his words, then starts with them, then holds each as a whole word, then as part of a word; within each: the last opened, the last changed, the fewest folders deep, a project folder first',
      shown: 'a card of limits.findMatches matches at most, each with its name and folder, folders marked; what is said is the count and the first one or two names only',
      picked: 'by voice in the answer window ("the second one", "number two", its name) or by a click on the card until it closes or the next request; the picked file is shown in Finder, selected, never opened; nothing happens without a pick',
      logged: 'counts only (find_file, find_pick): never what he said, a name or a folder',
      off: '"findAnywhere": false sends these sentences the usual way',
    },
    masking: {
      what: 'the words in "mask" (people, organisations, projects, other) are swapped by code for stand-ins in everything sent to the provider, and swapped back in everything that comes back before it is shown, spoken, written or passed to a tool (mask.mjs); "masking": false, or an empty list, masks nothing',
      standIns: Object.fromEntries(MASK_GROUPS.map((g) => [g, `${MASK_LABELS[g]} 1, ${MASK_LABELS[g]} 2, …`])),
      numbers: 'per group; a word gets the next free number the first time it is listed and keeps it for good, even when moved, removed or listed again; a number is never given to another word; a spelling fix is a new word; kept in state.json "masks"',
      entries: 'text, or { "name": "…", "also": ["other spellings, sharing its stand-in"], "exactCase": true }; at least 2 characters and a letter; no quotation mark or backslash; not a stand-in\'s own word; a word listed twice: the first is used; at most limits.maskEntries entries',
      matching: ['case is not told apart (an entry with "exactCase" matches only as written)', 'accents and the kinds of apostrophe are not told apart', 'a word inside another never matches; _ - . / a digit or a lower-to-upper change is an edge ("AnaNotes", "acme.com")', '"\'s", "s" and "es" after a word stay outside its stand-in', 'the words of a longer entry may be split by spaces, a line break or a hyphen', 'the longest entry wins'],
      case: 'a stand-in keeps the case of what it replaced ("acme" → "organisation 2", "ACME" → "ORGANISATION 2"); coming back, it becomes the form last sent for it, else the main form in its case; text that already looks like a stand-in in use ("Term 2") is sent spelled out ("Term two")',
      sent: ['his requests, typed or spoken', 'requests the app makes (briefings, pi\'s gist, check-ins)', 'the instructions and the tool descriptions', 'the live state', 'the earlier conversation', 'tool results (notes, files, window texts, the calendar)', 'the fold, the memory pass and the handover\'s part two'],
      back: ['the reply as it streams (a stand-in split between pieces is held until it is whole)', 'tool arguments, before the tool runs', 'the side calls\' answers, before they are kept', 'the conversation as saved'],
      kept: 'the conversation, notes, the daily note, the handover and memory stay in his words on the Mac',
      instruction: MASK_NOTE,
      listChanged: 'read at each request: the agent is made again from the conversation masked with the new list; the claude program starts a fresh session, given the conversation again, and the transcript of the one it replaces is deleted; on the API route the conversation is sent again in full, and the provider\'s cache keeps the part before the first message that changed; reasoning made under the old list is dropped; the order the list is written in is no change',
      everydayWords: 'an entry of one word without "exactCase" that is a lower-case word in /usr/share/dict/words (macOS) is named in the start-up bubble, once for each set of such words (state.json "masks.warned")',
      webSearch: `off while the list has words (API route); a request for one gets the app's line: "${WEB_OFF}"`,
      pi: 'not masked: the Send bubble says how many listed words the prompt holds (a count only), and such a hand-off never goes on the countdown',
      notMasked: ['pictures (screen captures, marked areas, photos)', 'what pi sends to its own provider', 'words not on the list', 'words misheard by the voice helper', 'what was sent before a word was on the list', 'the local model, which gets his words as they are, wherever local.address leads'],
      limits: ['the model doesn\'t know who or what a stand-in is, so answers about them can be worse', 'details left around a stand-in can still point to who or what it is', 'a stand-in the model writes its own way ("Person One", "P1") is shown as written (counted in the log as mask_leftover)', 'his own text shaped like a stand-in comes back spelled out', 'the claude program keeps the masked transcripts of its sessions (30 days, its own setting); a side call\'s session is kept the same way'],
      ledger: 'swaps (words swapped out in what a request newly sent) and swapsBack (stand-ins swapped back in what came back): numbers only',
      logged: 'mask_list { entries, ignored } when the list changes, mask_changed when that makes the agent again, mask_leftover { count }, web_off: never a word, a stand-in or a group',
    },
    // The owner's second queue, item 4 (his yes to Q22 and Q23, 2026-11-30).
    oneCall: {
      what: 'a request ends after a tool, with a line worded by code instead of a second call to the model, when the model\'s call has that one tool and the tool\'s result has a fixed shape (onecall.mjs): nothing more in it (no line a sync added, no question, no instruction for the model) and no private title',
      tools: ONE_CALL_TOOLS,
      otherwise: 'the model reads the result and words the reply, as before; a request whose call has two tools or more is never ended this way',
      logged: 'one_call { tool, ended }',
    },
    briefingWords: {
      plain: 'the morning and evening briefings are worded by code (briefing.mjs), with no request: the to-do list\'s numbers and today\'s plan (a private block\'s title left out), what pi did, the questions waiting; a few wordings each, turning over by the day; the same with Claude, the local model or no network',
      worded: 'the model words them from the same outline in one request, as before (the local model in private mode or offline)',
      setting: '"briefingWords": "plain" (default) or "worded"; it protects what leaves the Mac',
    },
    // Feature 41: pi's updates in plain words (piwatch.mjs).
    piUpdates: {
      what: 'while pi works and when it finishes, a short spoken line in plain words: never a command; the commands and full detail stay on screen as before',
      digest: 'made by code: the task in your words (the prompt\'s first sentence when the app made the request), the kinds of steps and their counts, pi\'s own statements since the last update (code, commands, web addresses, paths and long tokens taken out), and the events below; never a command, its output or a file\'s text',
      worded: `one small request to the provider\'s summary model (the local model in private mode or offline; none when that is off): ${UPDATE_SENTENCES.update} sentences at most for an update, ${UPDATE_SENTENCES.summary} for the closing summary (the outcome, the decisions made, what you have to do next), masked like any other request and counted in the ledger as piUpdate or piSummary`,
      alwaysSaid: { install: 'a package installed', removed: 'a file deleted or moved', unnamed: 'a file changed that the task didn\'t name', network: 'a command that reaches the network', pushed: 'anything pushed' },
      recognisedBy: RECOGNISED,
      named: 'a file is named when your words or the prompt you approved name it (feature 14\'s rule: its name with the extension, its path, or every word of a name of two words or more), or name a folder it is inside as a folder ("the tests folder", "tests/")',
      notSeen: `command words only: code does not see ${NOT_SEEN}`,
      checks: ['at most the sentences above and limits.piUpdateChars or piSummaryChars characters (longer: cut to the sentences; still too long: code\'s own sentence)', 'no backquote, $, option, |, &&, <, >, path, web address or two words in a row from a command pi ran (else code\'s own sentence)', 'no event claimed that did not happen (else code\'s own sentence)', 'each event not mentioned, or mentioned only negated, gets code\'s own plain line after the sentence'],
      when: `at most one every progressSeconds, and only when something changed since the last; ${URGENT_KINDS.join(', ')} bring the next one forward, to within ${URGENT_SECONDS} seconds; not over a reply, an open answer window, a running request or stand down (it rolls into the next); none with spoken replies off`,
      spokenRepliesOff: 'no request: code\'s lines for the events are shown above pi\'s reply',
      settings: '"piUpdates": "worded", "plain" (code\'s sentence and lines only, no request) or "off" (nothing while pi works; the closing summary is still given); "piUpdatesOwnWork": true (Ladoa speaks of pi\'s work as its own) or false ("pi has…"); "piWatch": programs you add, as "program" or "program subcommand"',
      logged: 'pi_update and pi_summary { ms, how, why, chars, events, added, cut, route }: numbers and names of kinds only, never the sentence, a name or the digest',
    },
    // Round 3, item 2, part 9: the question for a yes, said in turn in these ways on both routes; the bubble shows code's.
    questionVariants: { ...Object.fromEntries(Object.entries(VARIANTS).map(([k, v]) => [k, [...v]])), rule: 'what is said for each of code\'s questions; the bubble shows code\'s own. Each holds exactly the pieces of code\'s question (titles, days, times, numbers); taken in turn per kind, never the same twice running. Code\'s clipped form ("Book …?", "Which day?") is not said; a question about what Ladoa would do is said "Shall I …?" or "…: shall I …?". For a change, Claude\'s own sentence first when it passes code\'s checks (claude.wordQuestions)' },
    sendWords: [...SEND_WORDS],
    handsFreeSendWords: { edit: [...HANDS_FREE_SEND], optional: 'please', readOnly: 'the send words', rule: 'heard in an answer window, a hand-off that can edit is sent only on one of these, said alone' },
    fillerWords: [...FILLER_WORDS],
    fillerRule: 'after a key press, these words before or after an answer are ignored; never hands-free for a hand-off that can edit',
    closingPhrases: [...CLOSING_PHRASES],
    dismissPhrases: { words: [...DISMISS_PHRASES], rule: 'said alone while the reply that asked a question is on screen: the card closes, the exchange ends, nothing is said or sent' },
    wakePhrases: { words: WAKE_PHRASES.map((p) => p.join(' ')), rule: 'said alone, typed or spoken: stood down, it ends and what was held is given; otherwise "I\'m here."; never sent to a model' },
    bareNo: { words: [...BARE_NO_PHRASES], line: BARE_NO_LINE, rule: 'said alone with no question with buttons open: the exchange ends, the line is said with the form of address, nothing is sent to a model' },
    hesitation: { words: [...FILLER_ONLY_WORDS], rule: 'what was said or typed is only these (with the persona\'s name and form of address): never sent to a model, nothing said; in an answer window the microphone opens again for the rest' },
    smallWordsForPhrases: { words: [...SMALL_WORDS], pairs: SMALL_PAIRS.map((p) => p.join(' ')), alsoSmall: 'the persona\'s name and form of address', rule: 'every phrase answered by code counts only when it is all that was said or typed, these words around it aside; a pair counts only as the pair', usedBy: ['standDown.phrase (and the shell)', 'wakePhrases', 'Mission Control', 'private mode and back to Claude', 'closingPhrases', 'dismissPhrases', 'bareNo', 'the done words', 'reviewPhrases', 'waitingPhrases', 'what left the Mac today'] },
    answerWindow: { judgedAfterTheEndSeconds: WINDOW.graceSeconds, reopenedWhenAtLeastSecondsLeft: WINDOW.reopenMinSeconds, waitsWhileSpeakingSeconds: 'limits.answerFinishSeconds', endOfSpeech: 'reported by the overlay when the last sample has played', microphoneClosedBy: ['the voice helper, at the window\'s end, unless he is still speaking: then when the phrase ends, at most waitsWhileSpeakingSeconds later', 'the sidecar\'s own timer, which waits the same way', 'a phrase from a window that is over is discarded'] },
    pendingQuestions: { keptIn: PATHS.state, kinds: ['handoff', 'project', 'start', 'overlap', 'plan', 'sort', 'deleted', 'day', 'same', 'near', 'adopt', 'offer', 'closeToo'], onceEach: 'The same question is pending once: asked again, the new one takes the old one\'s place. An answer clears every copy.', sameQuestion: { handoff: 'the same prompt, for the same folder, in the same mode', project: 'the same project', start: 'there is only one', overlap: 'the same to-do', plan: 'the same day', sort: 'there is only one', deleted: 'the same to-do', day: 'the same block: the same to-do, or the same title when it has no to-do yet', same: 'the same to-do that is already booked', near: 'the same title, asked about the same to-do', adopt: 'there is only one', offer: 'the same to-do', closeToo: 'the same to-do' } },
    dontSendWords: [...DONT_WORDS],
    spokenAnswers: { yes: [...YES_WORDS], no: [...NO_WORDS], whenABubbleIsOpen: 'only these phrases answer a yes/no bubble: one alone, or several of one family, with filler words around them and "thanks" after, said (hands-free too) or typed; when the words heard are neither, the recogniser\'s alternatives, if all those that are one agree; anything else, a mix of the two included, is never a yes and leaves it open', unclear: `in an answer window, words that are no answer: the microphone closes, "${UNCLEAR_LINE}" (a question with answers of its own: "${UNCLEAR_OTHER}") is said once, and it opens again for the rest of the window; after a key press they close the question and go on as a new request`, questionOpensMicrophone: 'only when it is said: with replies not spoken it is shown with no answer window', sendBubble: 'pi\'s Send bubble keeps its own words (sendWords)', betweenTwoDays: 'a question between two days ("next friday") is answered by the day of the month ("the 20th", "Friday the twentieth"), by "the first one" or "the later one", or by a no word for neither', moveOrSecond: { move: [...MOVE_WORDS], second: [...SECOND_WORDS], rule: 'a block asked for by the title of an open to-do that already has a block: these phrases, alone, say whether it moves or a second to-do is made; a no word changes nothing' }, thatOrNew: { that: [...THAT_WORDS], new: [...NEW_WORDS], rule: 'a block asked for by a title that holds the title of an open to-do, or is held by it, as whole words: these phrases, alone, say whether it is that to-do or a new task; a no word changes nothing' }, titleMatch: 'a title is matched with an open to-do ignoring capitals, the spaces around it and a leading "the". A title that is not the same but holds an open to-do\'s title as whole words, or is held by it, is asked about; titles of fewer than two words never match that way' },
    pageRebuild: { settleHoldSeconds: SETTLE_HOLD_SECONDS, settle: 'the new page puts the character on its home spot at once, with no entrance and no glide; for settleHoldSeconds after that, a change of the home spot moves it there at once too', oldWindowsGo: 'once the new page reports that it has drawn the character, or 10 seconds after it has its settings if it never does', measureSeconds: MEASURE_SECONDS, measured: 'with measurePageRebuild on: from the rebuild until measureSeconds after the old windows have gone, both windows\' position, size and visibility, their events (created, moved, resized, focus, close, destroyed), the character\'s drawn position in every frame on both pages, the page\'s edges and size, and every change of the home spot with its cause; numbers only, in the activity log (~/Ladoa/records/activity) as rebuild_measure' },
    dailyNote: { place: 'the vault\'s "dailyFolder" folder, one note a day named YYYY-MM-DD.md', writtenBy: 'the app alone, through the vault\'s one writer: only ever added to', dayTurnsAt: 'calendar.dayTurnsAt', plan: 'the to-dos with a block or a due time on the day, the ones whose every time has passed (Needs a new time), and the deadlines coming up; written by the morning briefing, whose note for the model counts the ones that need a new time without naming them, or by the first thing written that day', comingUpDays: COMING_DAYS, logAfterReview: 'Log lines after the review go under "## Log (after the review)"', log: ['Done: a to-do finished, in Ladoa or in Super Productivity', 'Note: a note taken, linked', 'Rescheduled: a new time given in answer to a question', 'Let go: no more questions about a to-do', 'Check-in: a check-in answered "still on it", "not yet" with no time, or not at all (feature 25)', 'Edited: a note changed, or put back, at the owner\'s request (feature 14)'], planBoxes: 'feature 25: each line of the Plan\'s three lists is a checkbox carrying the to-do\'s id (^td-<id>); one ticked in Obsidian marks the to-do done (the recent notes are read every few minutes at most)', review: 'at calendar.reviewAt, by the evening briefing when that comes first (not when reviewAt is ""), or when asked by one of reviewPhrases said alone: each planned to-do as done, missed or still open today, two sentences worded by the app, and the missed ones under Needs a new time; a second review adds only what changed', reviewPhrases: [...REVIEW_PHRASES], questions: { when: 'after the review (the missed to-dos), and in the morning (the ones that need a new time): after the morning briefing, or, with none, at the end of the first exchange of the day', mostEachTime: 'limits.reviewQuestions, oldest first; one line says how many are left', wording: '"<title> was planned for <time> and isn\'t done. When will you do it?", or "<title> needs a new time: it was <day>, <time>. When will you do it?"', answers: { aTime: 'a day and a time ("tomorrow at 10", "Friday 14:30"; an hour without am or pm is the one inside the working day): the block moves there, or the due time is set when there is no block', aDay: 'a day alone ("Monday", "the 28th"): the due time is set to that day at calendar.dayEnd', nextDay: '"next friday", with a time or not: which of the two Fridays is asked first (the calendar\'s question between two days), then taken as that date; no pick changes nothing', leave: [...LEAVE_WORDS], drop: [...DROP_WORDS], buttons: ['Leave it', 'Drop it'] }, leave: 'nothing changes; asked again the next morning', drop: 'no more questions about it while it keeps that time, and a "Let go" line; the to-do itself stays exactly as it is, never deleted or marked done', noAnswer: 'nothing changes, and the round ends; not kept as a pending question', judgedBy: 'the app, never the model; Ladoa never picks a time' }, counted: 'to-dos only; reminders and timers never appear', notIn: 'pi\'s work (it stays in the records folder)', keptDaysInState: KEEP_DAYS, sentToTheModel: 'nothing' },
    handover: { when: 'the first request of a new day (calendar.dayTurnsAt), typed, spoken or a briefing; that request waits for it', partOne: 'written by code in the last day of the conversation that ends: the to-dos and reminders made, changed, done or dropped that day (each linked to its task page), the questions still waiting, the blocks kept', partTwo: { by: 'one model request, by the same route as the fold', given: 'the ending conversation, and the open items\' text', headings: [...HEADINGS], mostLines: PART_TWO_LINES, lineChars: LINE_CHARS, leftOpen: 'only new lines; a line matching an open item makes nothing', waitSeconds: PART_TWO_SECONDS, whileWaiting: 'a line worded by the app: "One moment: I\'m wrapping up yesterday."', failed: 'part one stays written, the old conversation carries on, and part two is tried again at the next request' }, newConversation: { firstMessage: `part two\'s Decided and Worth remembering, and the open items with their ids, oldest first, marked as background; at most ${HANDOVER_WORDS} words`, neverIn: 'part one, the daily note, the to-do list', oldOne: 'the usual memory pass' }, quietDay: 'a day with no conversation makes no request; after a gap of days the new conversation gets the most recent handover and the open items', inState: 'state.json "handover"', openItems: { madeFrom: 'each new Left open line, unless it matches an open item (the same words, small words aside, or all of one\'s words in the other\'s; a duplicate is harmless, a lost item is not)', inTheNote: 'every handover lists them oldest first, as a checkbox with its id: - [ ] … ^oi-…', closedWhen: ['the to-do or reminder it is about is done', `its box is ticked in one of the last ${KEEP_DAYS} daily notes (read every ${TICKS_MINUTES} minutes at most)`, 'the owner says so: item_dealt_with'], dealtWith: { closesAtOnce: 'only when the owner\'s own words in that message say so, checked by the app against doneWords (not after a "not" in the three words before, not in a question)', doneWords: [...DONE_WORDS], otherwise: 'the app asks yes or no', said: 'the app says which item it closed' }, logged: 'once, ticked, in that day\'s note: Closed (and how), or Let go; earlier notes are not rewritten', askedAfter: 'limits.openItemAskDays, at the evening review: keep it (asked again after as many days) or let it go', keep: [...KEEP_WORDS], letGo: [...GO_WORDS], keepAll: [...KEEP_ALL_WORDS], letAllGo: [...GO_ALL_WORDS], allOfThem: 'round 3, item 1: a plural answer is for this item and the ones the round would ask next; the first question says how many ("the first of 3"); the items let go are named in one line; logged as counts and all: keep or go, never a title', yesFamily: 'a yes keeps it; of the no family only no, nope and nah let it go', mostEachTime: 'limits.reviewQuestions' } },
    vaultLayout: { writtenIn: ['the daily notes\' folder (dailyFolder)', TASKS_FOLDER, PROJECTS_FOLDER, NOTES_FOLDER], freeNotes: `the vault's "${NOTES_FOLDER}" folder`, elsewhere: 'the owner\'s: read and searched, never made in or added to, and a note of his with the same title is never added to; a note he names is changed anywhere only after he has seen the change and said save, with the old version kept', byCode: 'the vault\'s one writer (createVault in notes.mjs)', since: 'round 5, T4 (the owner\'s Q4 and Q5); notes already in the vault stay where they are' },
    taskPages: { place: `the vault's "${TASKS_FOLDER}" folder, one page per to-do or reminder, named for its title`, madeWhen: 'the first time a note is linked to it (write_note with task, or link_note)', sameTitle: '"Title (2)", "Title (3)"…', page: 'the title, the due time if any, and a line for each note linked and each day it was planned or finished, linking that day\'s daily note; a new title adds a line (nothing is renamed in the vault)', note: 'a new note made with task has the page and the day in its front matter; a note in Ladoa\'s folders linked or added to gets one line at its end linking the page and the day (a note of the owner\'s is linked from the page only)', notesFor: 'the notes the page links to, and the notes that link to the page, links added by hand included; task pages and daily notes are not counted', keptInState: `state.json "taskPages": the to-do → page name and title, the newest ${KEEP_PAGES}`, tools: ['link_note', 'notes_for'], sentToTheModel: 'the note titles notes_for finds; never a page\'s text or the to-do\'s title' },
    selfCheck: { kinds: [...CHECK_KINDS], saidByThemselves: [...SAID_ELSEWHERE], firstAfterSeconds: CHECK_START_SECONDS, everyMinutes: { min: SELF_CHECK.everyMinutes.min, max: SELF_CHECK.everyMinutes.max, wholeNumber: true }, diskFreeGB: { min: SELF_CHECK.diskFreeGB.min, max: SELF_CHECK.diskFreeGB.max }, asked: [...CHECK_PHRASES], askedRule: 'said or typed alone (the small words aside); answered by code from a check made then; never sent to a model', said: 'once a day at most for each kind of problem (calendar.dayTurnsAt), through the speaking budget as "selfCheck"; what was said is kept in state.json by kind only', folders: 'the vault counts as gone once Obsidian\'s folder (.obsidian) has been seen in it and is not there any more (Ladoa makes the vault folder again when it writes a note); the project once it has been seen; each folder in "projects" always', permissions: 'a problem only once it had been given', policyFile: { place: POLICY_FILE, readOnly: [...POLICY_KEYS], kept: 'only whether each is set (the address: whether it is other than Anthropic\'s); nothing else of the file is read into the check, kept or logged' }, startsNothing: 'nothing is started and no model or server is asked to find out' },
    layingOut: { when: 'layingOut.minutesBefore before each of today\'s blocks of an open to-do (Super Productivity\'s, or a slot kept for one)', line: '"<title> starts at HH:MM.", and with notes linked "N notes are linked to it. Shall I show them?"; a private to-do\'s block is said as "A private block starts at HH:MM."', choices: [...LAYING_CHOICES], show: 'the notes\' titles on the card of found files; a pick shows that note in Finder, selected; nothing is opened or read aloud', notes: 'the ones notes_for finds: on the to-do\'s task page, or linking to it', skipped: [...LAYING_SKIPS], spoke: 'his words, a check-in, a reminder or a briefing named its to-do in the last layingOut.spokeMinutes (0: never skipped for that); kept in memory only', minutesBefore: { min: LAYING_OUT.minutesBefore.min, max: LAYING_OUT.minutesBefore.max, wholeNumber: true }, spokeMinutes: { min: LAYING_OUT.spokeMinutes.min, max: LAYING_OUT.spokeMinutes.max, wholeNumber: true }, queue: 'through the speaking budget as "layingOut"; out of date in the queue once its block starts, moves, or its to-do is done', kept: 'state.json "layingOut": the to-do id and start of each block laid out, for a day; no title', noModel: 'worded by code; nothing of it goes to a model' },
    memory: { onDisk: '"the owner" instead of the Mac account\'s name (ownerName, when set, is used in the prompts), the persona\'s name instead of "the companion"; shown in Mission Control with persona.address', setAside: [...FACT_WHY], setAsideMeans: 'never sent to a model and never deleted by code; listed in Mission Control, Memory, for Keep or Forget', dateTie: 'a date on or after the day the fact was saved: it ends at the end of the day after; not a birthday, an anniversary, "since", "founded", anything repeating, a month or a year alone', todoTie: 'shares at least 2 content words with an open to-do\'s title, and at least 60 % of the title\'s: it ends when the to-do is done or dropped', corrects: 'a new fact that shares at least half the content words of an older one, both tied to a date or both with one of these words, sets the older one aside', stateWords: [...STATE_WORDS], testing: 'a fact or a new "Left open" line naming one of Ladoa\'s tools, or naming the persona, Ladoa, Mission Control, pi, the app, the assistant or the companion with one of these words, is not kept', testWords: [...TEST_WORDS], forgetWords: [...FORGET_WORDS], forget: 'forget_fact sets a fact aside at once only when the owner\'s own words in that request say one of forgetWords (not after "not" and the like, not in a question); otherwise after his yes', oldList: { staleDays: STALE_DAYS, keepDays: FACT_KEEP_DAYS, againDays: LIST_AGAIN_DAYS, shows: 'from the 1st of each month, or againDays after it was last gone through; shown only, never said' }, keptMost: 150 },
    welcomeBack: { away: 'welcomeBack.afterMinutes without keyboard or mouse input (the shell\'s idle reading)', back: `input again (idle below ${RETURN_IDLE_SECONDS} seconds)`, waits: `${SETTLE_SECONDS} seconds after the return; a request begun meanwhile drops it`, names: 'what pi finished, the reminders that came due (a private one unnamed), how many things wait in the quiet queue; nothing happened: nothing said', line: '"Welcome back. While you were away, pi finished, a reminder came due at HH:MM (title), and N things are waiting."', neverQueued: 'dropped, with one word in the log', dropped: [...WELCOME_SKIPS], kept: 'nothing: memory only', budget: 'counted against speaking.perHour and the one-a-minute gap' },
    understanding: { actions: Object.fromEntries(Object.entries(MEANINGS.actions).map(([k, a]) => [k, { ...a, tool: TOOL_OF[k] ?? null }])), neverNear: [...MEANINGS.neverNear], verbClasses: MEANINGS.verbClasses,
      rule: 'a sentence typed or said alone matches an action when every word of it is accounted for: the target once, at most one of the action\'s verbs, its frame words, the small words and the persona\'s name; a must-not word, a word left over or two actions: not sure, and it goes to the model as an ordinary request, which has the action\'s tool. Checked after the fixed phrases and the phrase tables, a learned wording first. Never for the fixed phrases, the closing words, the dismissals or the bare no; for the mark and find rows only their verbs (the title and the name stay as said)',
      near: `understanding.nearly: one target word heard exactly, the other near: a single word ${'4 letters or fewer: none; 5 to 7: 1 letter off; 8 or more: 2'}; or 1 to 3 heard words whose sound key holds two thirds of the target word's, in order, with letters within half of its; never for a phrase on neverNear, nor with a must-not word outside the misheard words`,
      recogniser: 'the voice helper is told the word list and gives its alternatives with the words it heard; they are tried for matching only (a learned wording or the table, exactly, one action among them), never sent, logged or kept',
      wordList: { most: WORD_LIST.most, longest: WORD_LIST.longest, keptForNotes: WORD_LIST.notes, order: ['the persona\'s name', 'ownerName', ...FIXED_WORDS.map((w) => `"${w}"`), 'standDown.phrase', 'the projects\' names', 'the masking list\'s names and forms', 'the open to-dos\' titles, soonest due first, undated last'], privateTitles: 'understanding.privateTitles: the private to-dos\' titles too (default false: left out)', sent: 'to the voice helper when the voice starts, and again when it has changed, checked once a minute; kept in the helper\'s memory for its next session; never logged, written or sent anywhere else' },
      nearTitle: 'understanding.nearly: where the done words expect a title, a title in the word list near what was heard (about as many words and letters; the letters a few off, or the sound keys three quarters alike with one word heard exactly) is asked about, "Did you mean …?", with None of these; never marked done without his pick',
      nearName: 'understanding.nearly: heard words near the persona\'s name (the letters a few off, or at most a third off with the sound key all but one alike) where a name is said to Ladoa (first before a comma, last after one, or alone) are read as the name, before anything else; heard words only, never typed ones',
      learn: { when: 'the model called one of these tools and nothing else in a request he typed or spoke (no picture, no marked area, not an answer in a question\'s window), and the action ran', words: `${LEARN.maxWords} at most after the small words; no number, no to-do title, no word on the masking list; not another action\'s, none of the action\'s must-not words, not a fixed phrase`, ask: 'understanding.learn "ask": the yes/no bubble "Shall I take \"<words>\" as <action> from now on?"; not with company, not stood down; a no or no answer keeps nothing, and the same wording isn\'t asked again for 30 days (only a key of it is kept)', kept: `state.json "wordings": the words, the action, when learned, how often used; ${LEARN.keep} at most, the oldest unused dropped first; matched only whole; Mission Control's Settings → Keys and wordings lists them, with Forget`, logged: 'wording_learned, wording_used, wording_forgotten: the action only, never the words' },
      // Round 3, item 6 (the owner, 2026-12-07)
      shapes: { tools: [...SHAPE_SCOPE], learnedWhen: 'the model chose one of these changes and no other change (reads aside), in a request he typed or spoke (no picture, no marked area, not an answer in a question\'s window, not private), it was shown for his yes, he said yes and it ran, and code\'s replay of the shape on his sentence gives the same call (the tool, the to-do, the day, the time and the length; the same length in another form, minutes or a start and an end that give it, is the same)', frame: `his words with two blanks: [when] (a run of day, time and length words, placed by code) and [text] (a to-do\'s title or a new entry\'s words, never kept); at most ${SHAPE_LIMITS.maxFixed} other words, at least two, not only small words; none of them a number, a to-do\'s title or a word on the masking list`, fit: `the frame\'s words in order, one [when] where it has one, 1 to ${SHAPE_LIMITS.maxText} words in [text]; after the fixed phrases, the meaning table, his wordings, the missing piece and code\'s own requests, before the model, on both routes; two shapes that fit differently, a to-do that isn\'t there or a time code would ask about: the model, as before`, asked: 'a fit is always shown for his yes (code\'s question); no model, no request, no ledger line', counted: `his yes and no to each shape, as counts; ${SHAPE_LIMITS.noes} noes forget it, said in one line`, learnShapes: 'understanding.learnShapes: "ask" (kept after his yes to "Shall I take \"<frame>\" as <action> from now on?"), "quiet" (kept at once), "off" (none kept, and those kept aren\'t used); none kept with company or stood down; a shape he declined is offered again only after 30 days (only a key of it is kept)', kept: `shapes.json beside state.json: the frame, the tool, the status, when learned, the counts; ${SHAPE_LIMITS.keep} at most, the oldest unused dropped first; Mission Control\'s Settings → Keys and wordings lists them, with Forget`, logged: 'shape_learned, shape_used, shape_forgotten, shape_asked: the tool only, never the words' } },
    company: { on: [...COMPANY_ON_PHRASES], off: [...COMPANY_OFF_PHRASES], rule: 'said or typed alone (the small words aside), never as a question; matched before the settings gate and never sent to a model; company.on false: not matched', lines: { on: COMPANY_ON_LINE, off: COMPANY_OFF_LINE, stillOn: COMPANY_STILL_LINE }, spokenInstead: { ...NEUTRAL }, repeat: `the same neutral line is not spoken again within ${REPEAT_SECONDS} s; later ones are shown only`, meanwhile: 'everything works and answers; what would be said is shown in its bubble as usual; replies are written for the screen; the persona\'s beats are said as they are; Mission Control opens as usual, private titles hide and "Show them here" is refused', ends: 'only with the phrase: kept across a restart and the day turn; stand down silences everything, and company is still on when it ends', stillOn: 'at the first request of a new day (calendar.dayTurnsAt) while it is on, one line says so', look: 'COMPANY under the orb (PRIVATE · COMPANY with private mode)', keptIn: `${PATHS.state} "company" while it lasts`, logged: 'company {on, by} and company_still: true/false only' },
    standDown: { phrase: 'standDown.phrase: one to four words, letters only; not a phrase Ladoa already acts on, and not only small words', alone: 'it counts only when it is all that was said, these small words around it aside, in any order', smallWords: [...STAND_FILL], alsoSmall: 'the persona\'s name and form of address', heardFor: 'matched on what the voice helper has heard so far, once it has been all that was heard for standDown.waitSeconds with nothing more said, or at once in the final words; never logged', waitSeconds: { min: STAND_DOWN.waitSeconds.min, max: STAND_DOWN.waitSeconds.max }, shortcut: 'standDown.shortcut: a key with at least one modifier, held for as long as Ladoa runs; refused when another app or another Ladoa shortcut has it (a bubble says so)', stops: ['speech', 'the microphone and any answer window', 'the request to the model', 'pi and what its commands left running', 'bubbles, cards and drawings'], questions: 'an open question is closed unanswered: one that is kept when unanswered is kept, and a hand-off whose countdown was stopped is asked again later, never sent by itself', meanwhile: 'nothing is said or shown unasked: what would be waits in the quiet queue (see speaking), the reason logged as "stood"; questions wait for a quiet moment; reminders are given late. A briefing whose window passes is skipped, and one chosen just before, still waiting behind a request, is not marked given: it is held like the others; a calendar line whose block has ended is dropped and counted; the day\'s review is written in the note at its time and its line waits', caughtLinesKept: STAND_CAUGHT, ends: 'the next request, spoken or typed; or at calendar.dayTurnsAt when standDown.endsAtDayTurn is true (then nothing is said aloud)', after: 'at the end of the owner\'s next exchange (when it ended at the day turn: the first one after it), the quiet queue says in one line worded by the app what it stopped and what went out of date, shown, and said when speakNotices is true; then what was held, under the usual rules', look: 'resting, grey and dim and still; JARVIS\'s heart a flat dash', keptIn: `${PATHS.state} "standDown" while it lasts, and what it held in "quiet": a restart and a new overlay page keep both`, logged: 'stand_down when it starts and stand_down_end when it ends: true/false and counts only; nothing in the daily note' },
    speaking: {
      kinds: [...SPEAKING_KINDS], perHour: { min: SPEAKING.perHour.min, max: SPEAKING.perHour.max, wholeNumber: true, zero: 'nothing is given unasked: it all waits in the queue' }, awayMinutes: { min: SPEAKING.awayMinutes.min, max: SPEAKING.awayMinutes.max, wholeNumber: true, zero: 'off' },
      rule: 'something said or shown unasked is given only when its kind is switched on, the hour\'s budget allows it (what was given unasked in the last 60 minutes, spoken or shown, is counted), Ladoa is not stood down, the owner is not away (no keyboard or mouse input for speaking.awayMinutes) and, with speaking.quietInCalls, no other app is using a microphone; else it waits in the quiet queue',
      why: [...WHY], whyLogged: 'one word, in this order: stood down, kind off, away, on a call, budget',
      neverCounted: 'reminders the owner set (always spoken; after a stand down, late), what the owner asked for, and giving the queue',
      queue: 'nothing said, nothing shown; a small count on the character, hidden while stood down; kept in state.json "quiet"', order: [...QUEUE_ORDER], givenMost: 'limits.queueGiveMost at a time; one line says how many still wait',
      given: 'at the end of the owner\'s next exchange (a typed request\'s reply, or a spoken exchange\'s end), before the morning questions and a pending question; or when they ask one of waitingPhrases, said alone (answered by the app: "Nothing is waiting." when nothing is)', waitingPhrases: [...WAITING_PHRASES],
      outOfDate: { calendarLine: 'its block has ended', checkIn: 'the to-do was done or moved, the review has run, or the day turned', deadlineAtRisk: 'the to-do was done, has a block ending before its due time, or the due time passed', briefing: 'its window closed', review: 'the day turned', notice: 'never' },
      outOfDateSaid: 'dropped and counted; one line worded by the app says so before the rest ("Dropped as out of date: …"), with what a stand down stopped',
      away: 'the shell reads the seconds since the last keyboard or mouse input (macOS, no permission); only that number', inACall: 'the shell reads whether any input device is running for some app (macOS, no permission; nothing is recorded); Ladoa\'s own listening, and 10 seconds after it, is left out',
      sentToTheModel: 'nothing: not the items, the count, the question or its answer',
    },
    checkIns: {
      when: 'a to-do\'s block today ends, or, with no block today, its due time today passes (it takes the due-time nudge\'s place for to-dos); once for each time it had; limits.checkInsPerDay at most; none after the day\'s review',
      startedLate: `none for a block or due time that ended more than ${SKIP_BEFORE_START_MINUTES} minutes before the app started; the review lists it as missed`,
      notMidBlock: 'a block\'s own check-in comes at its end even when the next block starts then; one for a due time, and one asked again, waits until a block has ended or none is running',
      wording: ['Your block for <title> has ended. Is it done?', '<title> was due at <time>. Is it done?', 'Is <title> done now? (asked again)'], buttons: ['Done', 'Still on it', 'Not yet'],
      answers: { done: [...CHECK_DONE_WORDS], stillOnIt: [...STILL_WORDS], notYet: [...NOT_YET_WORDS], notYetWithATime: '"not yet" followed by a day and a time, read as the answers to "When will you do it?" are' },
      done: 'the to-do is marked done (its Done line follows in the daily note); a block it still had to come is taken off the calendar',
      notYet: 'with a time: the block moves there, or the due time is set (a "Rescheduled" line); alone: "When will you do it?" is asked',
      stillOnIt: `asked again limits.checkInAgainMinutes later, at most ${CHECK_AGAIN_TIMES} times; at the review it is still open, not missed; not done by the day turn, it needs a new time the next morning`,
      noAnswer: 'nothing changes; not kept as a pending question; a "Check-in: <title>: no answer" line',
      ticked: 'a box ticked in the daily note\'s Plan (each line carries ^td-<id>) marks that to-do done; an untick does nothing',
      deadlineAtRisk: '"<title> is due <when> and has no time planned before then.": an open to-do due within limits.atRiskHours with no block ending before its due time, said once for each due time',
      judgedBy: 'the app, never the model', sentToTheModel: 'nothing',
    },
    home: { corners: [...HOME_CORNERS], cornerMargins: { ...HOME_MARGINS.corner }, pointMargins: { ...HOME_MARGINS.edge }, marginsUnit: 'body radii' },
    paths: Object.fromEntries(Object.entries(placesOf('/HOME')).map(([k, p]) => [k, show(p)])), // round 3, item 4: the one root
  };
}
/** Where the reference files is. */
export const referenceFile = (home) => placesOf(home).reference;

// What the open tool may be given: an app's name. Not a link, a web address, a file or folder path, or a name ending
// in a runnable extension.
export const isAppName = (target) => {
  const t = String(target ?? '').trim();
  if (!t || isRunnableName(t) || /^[~/.\\]/.test(t) || /^[a-z]:[\\/]/i.test(t) || /^[a-z][a-z0-9+.-]*:/i.test(t)) return false;
  if (/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?$/i.test(t) && !/\.app$/i.test(t)) return false; // example.com
  return !/[/\\]/.test(t);
};

/** Ladoa's own tools for this build: file and command tools out, pi's in, the rest refused while pi works, and
 *  the app tools narrowed: open takes an app's name only, act_in_app works the app in front only, and a drawing
 *  can't open a link, by itself or from a button. (tools.mjs is left as upstream wrote it, so its own tests still hold.) missionControl:
 *  what open does when the app it names is Mission Control, which is always Ladoa's own window, never macOS's (the
 *  owner, 2026-12-03, turn 3): the open_mission_control tool's own execute. */
export function gateTools(tools, pi, extra = [], { forgetFact = null, missionControl = null } = {}) {
  const narrowed = tools.filter((t) => !REMOVED.has(t.name)).map((t) => {
    // the owner's second queue, item 3 (K7): the model's forget_fact sets a fact aside (facts.mjs createForget), at once
    // only when his own words say forget, otherwise after his yes; it never deletes
    if (t.name === 'forget_fact' && forgetFact) return { ...t, execute: forgetFact };
    if (t.name === 'open') {
      return { ...t,
        description: 'Open an app by name (e.g. "Zotero", "Inkscape"), only when the user names the app to open. This build opens nothing else: no websites, files or folders.',
        execute: async (args, ...rest) => {
          if (!isAppName(args?.target)) throw new Error('This build only opens apps by name, not websites, files or folders. Say so.');
          if (isMissionControl(args.target)) { if (missionControl) return missionControl({}, ...rest); throw new Error('Mission Control here is Ladoa\'s own window: use open_mission_control.'); }
          return t.execute({ target: String(args.target).trim() }, ...rest);
        } };
    }
    if (t.name === 'act_in_app') return { ...t, execute: async (args, ...rest) => t.execute({ ...args, target: 'front' }, ...rest) };
    if (t.name === 'draw') {
      return { ...t, execute: async (args, ...rest) => {
        // round 4, the owner's answers to A1 (2026-12-11): a button (on any mark) that would open a link is refused too
        if ((args?.beats ?? []).some((b) => (b?.marks ?? []).some((m) => m?.kind === 'open' || m?.action?.do === 'open'))) throw new Error('This build doesn\'t open links from a drawing. Leave the open mark and any open button out.');
        return t.execute(args, ...rest);
      } };
    }
    return t;
  });
  return [...narrowed, ...extra, ...pi.tools].map((t) => (DURING.has(t.name) ? t : {
    ...t,
    execute: async (...a) => {
      if (pi.busy() && t.name !== 'ask_pi' && t.name !== 'switch_project') throw new Error('pi is working on a task, and until it replies I only talk, keep the to-do list and notes, or stop pi (stop_pi). Say so in a few words.');
      return t.execute(...a);
    },
  }));
}
