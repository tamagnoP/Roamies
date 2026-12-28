// Round 3, item 4 (the owner, 2026-12-07, answers 1 to 9): one root folder. Every place Ladoa reads or writes of
// its own is named here, and only here; every other module asks this one. test/paths.test.mjs fails on a path to
// Ladoa's own files written anywhere else, and checks that the shell (src-tauri) names the same places.
//
//   ~/Ladoa/                 only the owner can open it (0700)
//     settings/                his: 8 files; Ladoa never writes one
//     reference/               the defaults, one file per settings file; written by Ladoa, never read
//     vault/                   the Obsidian vault
//     note-versions/           the previous version of each note Ladoa changed; never deleted
//     state/                   state.json, app.json, shapes.json, routines.json
//     memory/                  memory.json and its backups
//     conversations/           Claude's conversations
//     records/                 activity/, ledger.jsonl, usage.jsonl, sidecar.log, voice.log, guide.log, stuck/, move.log
//     pi/                      records/, pending.txt, workspace/
//     voice-models/            Parakeet (Linux)
//     reports/                 diagnostics reports
//     sign-in/                 auth.json, the claude program and its config (round 5, T4: no longer ~/.gg)
//     python/                  the Python environment, made by the setup script after his yes (never by the app)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const ROOT_NAME = 'Ladoa';

/** The 8 settings files and the settings each holds, by today's names (answer 3). Each setting is in one file. */
export const SETTINGS_FILES = {
  'voice-and-persona': ['persona', 'ownerName', 'closingReply', 'voice', 'voiceEngine', 'kokoro', 'speaking', 'speakNotices', 'orb', 'home'],
  listening: ['talkKeys', 'shortcuts', 'autoListenQuestions', 'muteWhileTalking', 'standDown', 'company'],
  day: ['calendar', 'routines', 'briefings', 'briefingWords', 'vault', 'dailyFolder', 'layingOut', 'welcomeBack', 'selfCheck'],
  privacy: ['masking', 'mask', 'neverLook', 'files', 'fileContents', 'findAnywhere', 'findDrives', 'findLeaveOut', 'allowActions', 'understanding', 'missionControl'],
  pi: ['project', 'projects', 'pi', 'private', 'maxMinutes', 'keepLogsDays', 'autoSendReadOnly', 'editYesByVoice', 'progressSeconds', 'piUpdates', 'piUpdatesOwnWork', 'piWatch', 'sandbox', 'readOnly', 'toolFolders', 'toolFoldersOff', 'docker'],
  models: ['models', 'claude', 'local', 'tools', 'venice'],
  limits: ['limits'],
  measuring: ['measurePageRebuild', 'measureRequests'],
  apps: ['openApps'], // round 4, E3 (the owner, 2026-12-13): the apps Ladoa may open itself, to read what is kept in them
};
/** What each file covers, in a few words (Mission Control's Settings page). */
export const FILE_ABOUT = {
  'voice-and-persona': 'the persona, your name, the voice and how it speaks, the orb and its home spot',
  listening: 'talk keys and shortcuts, listening for answers, standing down, company',
  day: 'the calendar and working day, routines, briefings, the vault and the daily note, laying out, welcome back, the self-check',
  privacy: 'masking, never looked at, file reading, finding files, actions, learning wordings, Mission Control',
  pi: 'pi: projects, time limits, sending, updates, the sandbox, tool folders, Docker',
  models: 'the models that may be chosen, Claude, the local model, the tools sent, Venice',
  limits: 'the sizes, times and counts',
  measuring: 'measuring page rebuilds and requests',
  apps: 'the apps Ladoa may open by itself, to read what is kept in them',
};
const OWNER = Object.fromEntries(Object.entries(SETTINGS_FILES).flatMap(([f, names]) => names.map((n) => [n, f])));
/** The file a setting is in ("models.choices" → "models"), or null for a name that isn't a setting. */
export const fileKeyOf = (name) => OWNER[String(name).split('.')[0]] ?? null;
/** How a settings file is named in a line: "settings/models.json". */
export const shownFile = (key) => `settings/${key}.json`;
/** The file a setting is in, as named in a line: "settings/models.json" (one function for every line that names it). */
export const settingFile = (name) => shownFile(fileKeyOf(name) ?? 'voice-and-persona');
/** "models.choices in settings/models.json". */
export const settingAt = (name) => `${name} in ${settingFile(name)}`;
/** How a settings file is said (the owner, 2026-12-08): "your models settings file". */
export const saidFile = (key) => `your ${key.replace(/-/g, ' ')} settings file`;
const SAID_FILE = new RegExp(String.raw`(?:\b(the|your)\s+)?(?<![\w~/\\:.-])(?:[~\w.:\\/-]*[\\/])?settings[\\/](${Object.keys(SETTINGS_FILES).join('|')})\.json\b(?:\s+file\b)?`, 'gi');
/** A line as it is said: each settings file it names ("settings/models.json", "~/Ladoa/settings/pi.json", "the
 *  settings/models.json file") said as "your models settings file"; the bubble and Mission Control keep the path. */
export const spokenFiles = (text) => String(text ?? '').replace(SAID_FILE, (m, art, key, at, all) => {
  const said = saidFile(key.toLowerCase()), start = art ? /^[A-Z]/.test(art) : /(?:^|[.!?]["'”’)]*\s+)$/.test(all.slice(0, at));
  return start ? said.charAt(0).toUpperCase() + said.slice(1) : said;
});

/** The root: ~/Ladoa. LADOA_ROOT moves it, for tests and benches only (the shell clears it in release builds). */
export function rootOf(home = os.homedir()) {
  const r = process.env.LADOA_ROOT;
  return r ? path.resolve(r) : path.join(home, ROOT_NAME);
}

/** Every place, from the root. */
export function placesOf(home = os.homedir(), root = rootOf(home)) {
  const at = (...p) => path.join(root, ...p);
  return {
    root,
    settings: at('settings'), reference: at('reference'), vault: at('vault'), versions: at('note-versions'),
    state: at('state'), stateFile: at('state', 'state.json'), appFile: at('state', 'app.json'), shapesFile: at('state', 'shapes.json'), routinesFile: at('state', 'routines.json'),
    memory: at('memory'), memoryFile: at('memory', 'memory.json'), conversations: at('conversations'),
    records: at('records'), activity: at('records', 'activity'), ledger: at('records', 'ledger.jsonl'), usage: at('records', 'usage.jsonl'),
    sidecarLog: at('records', 'sidecar.log'), voiceLog: at('records', 'voice.log'), guideLog: at('records', 'guide.log'), stuck: at('records', 'stuck'), moveLog: at('records', 'move.log'),
    pi: at('pi'), piRecords: at('pi', 'records'), pending: at('pi', 'pending.txt'), workspace: at('pi', 'workspace'),
    voiceModels: at('voice-models'), reports: at('reports'),
    signIn: at('sign-in'), authFile: at('sign-in', 'auth.json'), claudeCode: at('sign-in', 'claude-code'), python: at('python'), pythonBin: at('python', 'bin', 'python'),
  };
}
/** The settings file, by key. */
export const settingsFileOf = (key, home = os.homedir()) => path.join(placesOf(home).settings, `${key}.json`);

/** The folders directly in the root, as the sandbox blocks them: every one but pi's workspace and the vault, which
 *  pi reads as any folder of the owner's (when listed). [kind, path]. */
export function blockedInRoot(home = os.homedir()) {
  const p = placesOf(home);
  return [
    ['subpath', p.settings], ['subpath', p.reference], ['subpath', p.versions], ['subpath', p.state], ['subpath', p.memory],
    ['subpath', p.conversations], ['subpath', p.records], ['subpath', p.piRecords], ['literal', p.pending], ['subpath', p.voiceModels], ['subpath', p.reports],
    ['subpath', p.signIn], ['subpath', p.python],
  ];
}

/** Round 5, T4 (5.1, Q17): the root's folders, as Mission Control's Places tab shows them. [key, what, written]. */
export const ROOT_PLACES = Object.freeze([
  ['settings', 'your settings, one file per part', 'never by the app; the setup writes a file only where none is there'],
  ['reference', 'the defaults, one file per settings file', 'written at each start, never read'],
  ['vault', 'the notes: daily notes, task and project pages, free notes', 'made and added to only in its four folders; a note you name is changed after you say save'],
  ['versions', 'the previous version of each note Ladoa changed', 'written, never deleted'],
  ['memory', 'memory.json and its backups', 'written'],
  ['state', 'state.json, app.json, shapes.json, routines.json', 'written'],
  ['conversations', 'Claude\'s conversations', 'written'],
  ['records', 'the activity log, the ledger, the usage, the error output', 'written'],
  ['pi', 'pi\'s records, the questions waiting, pi\'s workspace', 'written'],
  ['reports', 'diagnostics files', 'written when you choose Save Diagnostics…'],
  ['signIn', 'the sign-in, the claude program and its own settings', 'written by gg-core and the claude program'],
  ['python', 'the Python environment for the local model and the natural voice', 'never by the app; made by the setup after your yes'],
  ['voiceModels', 'Parakeet (Linux only, not supported yet)', 'written after your yes'],
]);

/** Round 5, T4 (5.2, 5.3): every place outside the root that Ladoa or its scripts read or write. test/places.test.mjs
 *  fails on a place named in the code that is on neither list. `match`: how the code names it. */
export const OUTSIDE = Object.freeze([
  { place: '/Applications/Ladoa.app', what: 'the app: shell, Node, the helpers, the sidecar, LOCAL-ONLY.md, the setup and uninstall scripts', how: 'read', match: ['/Applications/Ladoa.app'] },
  { place: 'Keychain: io.github.tamagnop.ladoa, venice', what: 'the Venice key', how: 'written when you add a Venice key; removed by the uninstall', match: [] },
  { place: '~/Library/WebKit/io.github.tamagnop.ladoa, ~/Library/Caches/io.github.tamagnop.ladoa', what: 'the window\'s storage and cache, by the app\'s identifier', how: 'written by WebKit; removed by the uninstall', match: ['~/Library/WebKit/io.github.tamagnop.ladoa', '~/Library/Caches/io.github.tamagnop.ladoa'] },
  { place: 'macOS privacy permissions', what: 'Screen Recording, Accessibility, Microphone, Speech Recognition, by identifier', how: 'granted by you; reset by the uninstall', match: [] },
  { place: 'Open at Login', what: 'the login item (Linux: ~/.config/autostart/ladoa.desktop)', how: 'when you switch it on in the menu', match: ['~/.config/autostart'] },
  { place: '~/Library/Application Support/superProductivity/local-rest-api-token', what: 'Super Productivity\'s token, for each request to 127.0.0.1:3876', how: 'read only', match: ['~/Library/Application Support/superProductivity'] },
  { place: '~/.cache/huggingface/hub', what: 'the local model\'s and the natural voice\'s files, at pinned revisions', how: 'read only; the setup checks them and downloads none', match: ['~/.cache/huggingface'] },
  { place: '~/.pi/agent', what: 'pi\'s own folder', how: 'read by pi, never by Ladoa', match: ['~/.pi'] },
  { place: 'your project folders', what: 'pi\'s edits after Send; undo snapshots under refs/ladoa/ (refs/roamies/ still listed and restored); a temporary ladoa-index-* in .git', how: 'written at your hand-off', match: ['ladoa-index-'] },
  { place: 'the system temporary folder', what: 'ladoa-voice-*, ladoa-model-*, ladoa-kokoro-*, ladoa-handoff-*, ladoa-watchdog-*, ladoa-setup-*; screenshots ladoa-look-*, ladoa-screencheck-*, sidekick-*, sidekick-area-*, sidekick-marked-*', how: 'written, removed after use', match: ['ladoa-voice-', 'ladoa-model-', 'ladoa-kokoro-', 'ladoa-handoff-', 'ladoa-watchdog-', 'ladoa-setup-', 'ladoa-look-', 'ladoa-screencheck-', 'sidekick-', 'sidekick-area-', 'sidekick-marked-'] },
  { place: '/Library/Application Support/ClaudeCode/managed-settings.json', what: 'four settings of the claude program, if the file exists', how: 'read only', match: ['/Library/Application Support/ClaudeCode/managed-settings.json'] },
  { place: '/Applications, /System/Applications, ~/Applications', what: 'the names of installed apps (Linux: ~/.local/share and Flatpak\'s)', how: 'read only', match: ['/Applications', '/Applications/Utilities', '/System/Applications', '~/Applications', '~/.local/share'] },
  { place: '/Applications/Roamies.app', what: 'the app before the rename: its hands helper, run by the move script to carry the Venice key across', how: 'run once, by the move script only', match: ['/Applications/Roamies.app'] },
  { place: 'Spotlight', what: 'find_files, by name, when you ask', how: 'read only', match: [] },
  { place: 'a Python already on the Mac', what: 'the Python the setup makes the environment with', how: 'run by the setup script only, to make ~/Ladoa/python', match: ['/opt/homebrew/bin', '/usr/local/bin'] },
  { place: '~/.gg', what: 'GG Coder\'s folder', how: 'never read, copied or removed; on the blocked lists', match: ['~/.gg'] },
  { place: '~/Roamies, ~/Documents/roamies-pi, ~/Documents/roamies-vault, ~/.gg/sidekick*', what: 'places from before the moves', how: 'checked for existence, to say a move is still to be done; read only by the move scripts', match: ['~/Roamies', '~/Documents/roamies-pi', '~/Documents/roamies-vault'] },
]);

/** The places from before the move (they hold nothing Ladoa reads now). [path, what it is]. */
export function oldPlaces(home = os.homedir()) {
  const at = (...p) => path.join(home, ...p);
  return [
    [at('Roamies'), 'everything, from before the app was named Ladoa'], // round 5, T3: the root before the rename
    [at('Documents', 'roamies-pi'), 'settings, state and pi\'s records'],
    [at('Documents', 'roamies-vault'), 'the vault'],
    [at('.gg', 'sidekick'), 'memory, conversations and records'],
    [at('.gg', 'sidekick.json'), 'the app\'s own choices'],
    [at('.gg', 'sidekick.json.bak'), 'the app\'s own choices (backup)'],
    [at('.gg', 'sidekick.log'), 'the sidecar\'s error output'],
    [at('.gg', 'sidekick-voice.log'), 'the voice helper\'s error output'],
    [at('.gg', 'sidekick-guide.log'), 'the setup guide\'s error output'],
  ];
}
const tilde = (p, home) => (p === home ? '~' : p.startsWith(home + path.sep) ? `~${p.slice(home.length)}` : p);
const exists = (p) => { try { fs.lstatSync(p); return true; } catch { return false; } };
/** The old places that are there, as shown (~/...). None while LADOA_ROOT moves the root (tests and benches, which
 *  may run in the real home folder): the old places are then not the root's. */
export const oldThere = (home = os.homedir()) => (process.env.LADOA_ROOT ? [] : oldPlaces(home).filter(([p]) => exists(p)).map(([p]) => tilde(p, home)));
/** Before the move (answer 8): an old place is there and the root holds no settings folder yet. The root's records
 *  folder alone (the logs of starts before the move) doesn't count: the move puts it in the archive. */
export const unmoved = (home = os.homedir()) => oldThere(home).length > 0 && !exists(placesOf(home).settings);
/** The two folders named in the lines: the old settings folder and the old data folder, those that are there. */
const named = (home) => { const t = oldThere(home); const main = ['~/Roamies', '~/Documents/roamies-pi', '~/.gg/sidekick'].filter((x) => t.includes(x)); return main.length ? main : t.slice(0, 2); };
const and = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? '');
export const MOVE_COMMAND = '/Applications/Ladoa.app/Contents/MacOS/node /Applications/Ladoa.app/Contents/Resources/sidecar/move-to-root.mjs --dry-run';
/** Round 5, T3: the move from ~/Roamies to ~/Ladoa, a script of its own (move-to-ladoa.mjs). */
export const RENAME_MOVE_COMMAND = '/Applications/Ladoa.app/Contents/MacOS/node /Applications/Ladoa.app/Contents/Resources/sidecar/move-to-ladoa.mjs --dry-run';
/** The command shown before the move: the rename's while ~/Roamies is there, else round 3's. */
export const moveCommandOf = (home = os.homedir()) => (oldThere(home).includes('~/Roamies') ? RENAME_MOVE_COMMAND : MOVE_COMMAND);
/** The refusal before the move (answer 8). */
export const unmovedLine = (home = os.homedir()) => `Your Ladoa files are still in ${and(named(home))}. Quit Ladoa and run the move (Mission Control, Settings, shows the command). Nothing is read from there.`;
/** The notice when both are there. */
export const bothLine = (home = os.homedir()) => { const t = oldThere(home); return `${and(t)} ${t.length > 1 ? 'are' : 'is'} from before the move and ${t.length > 1 ? 'aren\'t' : 'isn\'t'} read; Ladoa's files are in ${tilde(rootOf(home), home)}.`; };

/** Where an old path is now: the same file under the root, or null when the path isn't in an old place. */
export function newPathOf(p, home = os.homedir()) {
  const P = placesOf(home), abs = path.resolve(String(p).replace(/^~(?=$|[/\\])/, home));
  const map = [
    [path.join(home, 'Documents', 'roamies-pi', 'workspace'), P.workspace], [path.join(home, 'Documents', 'roamies-pi', 'log'), P.piRecords],
    [path.join(home, 'Documents', 'roamies-pi', 'pending.txt'), P.pending], [path.join(home, 'Documents', 'roamies-pi', 'note-versions'), P.versions],
    [path.join(home, 'Documents', 'roamies-pi', 'state.json'), P.stateFile], [path.join(home, 'Documents', 'roamies-pi', 'shapes.json'), P.shapesFile],
    [path.join(home, 'Documents', 'roamies-pi', 'settings.json'), P.settings], [path.join(home, 'Documents', 'roamies-pi', 'settings.default.json'), P.reference],
    [path.join(home, 'Documents', 'roamies-pi'), P.root], [path.join(home, 'Documents', 'roamies-vault'), P.vault],
    [path.join(home, '.gg', 'sidekick', 'memory.json'), P.memoryFile], [path.join(home, '.gg', 'sidekick', 'sessions'), P.conversations],
    [path.join(home, '.gg', 'sidekick', 'logs'), P.activity], [path.join(home, '.gg', 'sidekick', 'ledger.jsonl'), P.ledger],
    [path.join(home, '.gg', 'sidekick', 'usage.jsonl'), P.usage], [path.join(home, '.gg', 'sidekick', 'stuck'), P.stuck],
    [path.join(home, '.gg', 'sidekick', 'models'), P.voiceModels], [path.join(home, '.gg', 'sidekick'), P.root],
    [path.join(home, 'Roamies'), P.root], // round 5, T3: the root before the rename
    [path.join(home, '.gg', 'sidekick.json.bak'), `${P.appFile}.bak`], [path.join(home, '.gg', 'sidekick.json'), P.appFile], [path.join(home, '.gg', 'sidekick.log'), P.sidecarLog], [path.join(home, '.gg', 'sidekick-voice.log'), P.voiceLog], [path.join(home, '.gg', 'sidekick-guide.log'), P.guideLog],
  ];
  for (const [from, to] of map) if (abs === from || abs.startsWith(from + path.sep)) return to + abs.slice(from.length);
  return null;
}
/** The line for a value, request or tool that names an old place: "<what> names <old>, from before the move; it is
 *  <new> now." null when it names none. */
export function oldPathLine(p, home = os.homedir(), what = 'That') {
  const now = newPathOf(p, home);
  if (!now) return null;
  const was = tilde(path.resolve(String(p).replace(/^~(?=$|[/\\])/, home)), home);
  return `${what} names ${was}, from before the move; it is ${tilde(now, home)} now.`;
}

/** Makes the root (0700) and Ladoa's own folders, never a settings file (answer 2: never written by Ladoa). */
export function makeRoot(home = os.homedir()) {
  const p = placesOf(home);
  fs.mkdirSync(p.root, { recursive: true, mode: 0o700 });
  try { fs.chmodSync(p.root, 0o700); } catch { /* not ours to change */ }
  for (const d of [p.settings, p.reference, p.state, p.memory, p.conversations, p.activity, p.piRecords, p.workspace, p.signIn]) fs.mkdirSync(d, { recursive: true, mode: 0o700 });
  return p;
}
