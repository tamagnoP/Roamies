// Round 3, item 4 (the owner, 2026-12-07, answers 1 to 9): one root folder. Every place Ladoa reads or writes of
// its own is named here, and only here; every other module asks this one. test/paths.test.mjs fails on a path to
// Ladoa's own files written anywhere else, and checks that the shell (src-tauri) names the same places.
//
//   ~/Ladoa/                 only the owner can open it (0700)
//     settings/                his: 8 files; Ladoa never writes one
//     reference/               the defaults, one file per settings file; written by Ladoa, never read
//     vault/                   the Obsidian vault
//     note-versions/           the previous version of each note Ladoa changed; never deleted
//     state/                   state.json, app.json, shapes.json
//     memory/                  memory.json and its backups
//     conversations/           Claude's conversations
//     records/                 activity/, ledger.jsonl, usage.jsonl, sidecar.log, voice.log, guide.log, stuck/, move.log
//     pi/                      records/, pending.txt, workspace/
//     voice-models/            Parakeet (Linux)
//     reports/                 diagnostics reports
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
    state: at('state'), stateFile: at('state', 'state.json'), appFile: at('state', 'app.json'), shapesFile: at('state', 'shapes.json'),
    memory: at('memory'), memoryFile: at('memory', 'memory.json'), conversations: at('conversations'),
    records: at('records'), activity: at('records', 'activity'), ledger: at('records', 'ledger.jsonl'), usage: at('records', 'usage.jsonl'),
    sidecarLog: at('records', 'sidecar.log'), voiceLog: at('records', 'voice.log'), guideLog: at('records', 'guide.log'), stuck: at('records', 'stuck'), moveLog: at('records', 'move.log'),
    pi: at('pi'), piRecords: at('pi', 'records'), pending: at('pi', 'pending.txt'), workspace: at('pi', 'workspace'),
    voiceModels: at('voice-models'), reports: at('reports'),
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
  ];
}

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
  for (const d of [p.settings, p.reference, p.state, p.memory, p.conversations, p.activity, p.piRecords, p.workspace]) fs.mkdirSync(d, { recursive: true, mode: 0o700 });
  return p;
}
