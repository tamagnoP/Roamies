// Local-only build: no setting has a value the owner can't see (reference.mjs, and the settings part of pi.mjs).
//   1. ~/Ladoa/reference holds every setting loadSettings reads, with its default (one file per settings file), and
//      what stays in code (fixed-in-the-app.json). Round 3, item 4.
//   2. A setting a settings file lacks, or has a value for that can't be used, is named in the start-up notice, and
//      the default is used. A wrong value in a setting that protects something (PROTECTING) refuses requests instead,
//      with a line naming the file, the setting and what it should be (the owner, 2026-11-28).
//   3. No settings file is ever written (not even the first time), and no reference file is ever read.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { writeSettings, writeSettingsText, placesIn } from './settingsfiles.mjs'; // round 3, item 4: the 8 settings files
import { fileKeyOf, SETTINGS_FILES } from '../paths.mjs';

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reference-home-')));
const dir = placesIn(home).settings, refDir = placesIn(home).reference, refFile = path.join(refDir, 'pi.json'), file = path.join(dir, 'pi.json');
const src = path.join(path.dirname(new URL(import.meta.url).pathname), '..');

// ---- the watch: every write aimed at a settings file and every read aimed at a reference file, from here on
const wrote = [], read = [];
const is = (p, folder) => { try { return (typeof p === 'string' || p instanceof URL || Buffer.isBuffer(p)) && path.resolve(String(p instanceof URL ? p.pathname : p)).startsWith(folder + path.sep); } catch { return false; } };
const writing = (flags) => (typeof flags === 'number' ? (flags & (fs.constants.O_WRONLY | fs.constants.O_RDWR | fs.constants.O_CREAT | fs.constants.O_TRUNC | fs.constants.O_APPEND)) !== 0 : /[wa+]/.test(String(flags ?? 'r')));
const reading = (flags) => (typeof flags === 'number' ? (flags & fs.constants.O_WRONLY) === 0 : /r|\+/.test(String(flags ?? 'r')));
const WRITES = { writeFile: [0], appendFile: [0], rename: [0, 1], copyFile: [1], cp: [1], rm: [0], unlink: [0], truncate: [0], symlink: [1], link: [1], chmod: [0], chown: [0], utimes: [0], createWriteStream: [0] };
const READS = { readFile: [0], createReadStream: [0], copyFile: [0], cp: [0], rename: [0], link: [0], readlink: [0] };
const wrap = (obj, name, label) => {
  const real = obj[name], plain = name.replace(/Sync$/, '');
  if (typeof real !== 'function') return;
  obj[name] = function (...args) {
    if (WRITES[plain]?.some((i) => is(args[i], dir)) || (plain === 'open' && is(args[0], dir) && writing(args[1]))) wrote.push(`${label}${name}`);
    if (READS[plain]?.some((i) => is(args[i], refDir)) || (plain === 'open' && is(args[0], refDir) && reading(args[1]))) read.push(`${label}${name}`);
    return real.apply(this, args);
  };
};
for (const name of new Set([...Object.keys(WRITES), ...Object.keys(READS), 'open'])) { wrap(fs, name, 'fs.'); wrap(fs, `${name}Sync`, 'fs.'); wrap(fs.promises, name, 'fs.promises.'); }
// the watch works (the test's own look at the reference file goes through peek, which switches it off)
fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(refDir, { recursive: true });
fs.writeFileSync(refFile, 'x'); fs.readFileSync(refFile, 'utf8'); fs.closeSync(fs.openSync(refFile, 'r')); fs.writeFileSync(file, 'x'); fs.rmSync(file);
assert.deepEqual(read, ['fs.readFileSync', 'fs.openSync']); assert.deepEqual(wrote, ['fs.writeFileSync', 'fs.rmSync']);
fs.writeFileSync(refFile, 'y'); fs.closeSync(fs.openSync(refFile, 'w')); fs.rmSync(refFile);
assert.equal(read.length, 2, 'writing the reference file is not reading it');
// the reference files read back together, as one object: each file's settings (its "about" aside), then "reference"
const peek = () => { const n = read.length; const out = {}; for (const k of Object.keys(SETTINGS_FILES)) { const { about, ...rest } = JSON.parse(fs.readFileSync(path.join(refDir, `${k}.json`), 'utf8')); assert.match(about, /never reads this file/); Object.assign(out, rest); } out.reference = JSON.parse(fs.readFileSync(path.join(refDir, 'fixed-in-the-app.json'), 'utf8')); read.length = n; return JSON.stringify(out); };
wrote.length = 0; read.length = 0;

const { LIMITS, codeReference, createPi, limitsFor, loadSettings, sandboxProfile, settingsDefaults, TOOL_FOLDERS, NEVER_LOOK, PROTECTING, SHOULD, protects } = await import('../pi.mjs');
const { isSettingsProblem, WHERE } = await import('../settingsproblem.mjs');
const { MOVED } = await import('../switches.mjs');
const LINE = (names) => `Your settings file has ${names.length === 1 ? 'a wrong value' : 'wrong values'}, in ~/Ladoa/settings/${fileKeyOf(names[0])}.json: ${names.map((n) => `${n} ${SHOULD[n]}`).join('; ')}. I won't act on requests until it's fixed. ${WHERE}`; // round 4, E6: where it is fixed
const refused = (names, what) => { assert.throws(() => loadSettings(home), (e) => isSettingsProblem(e) && e.problem.kind === 'value' && e.message === LINE(names) && !e.spoken.includes('settings/'), what); assert.equal(settingsNotice(home), LINE(names), what); };
const { heldNotice, settingsNotice, settingsReference, startupSettings, writeReference } = await import('../reference.mjs');
const { createNotes } = await import('../notes.mjs');
const { createGuard } = await import('../guard.mjs');

// ---- 1. the reference file
assert.equal(startupSettings(home), '', 'a first start: no settings file, every default, so there is nothing to say');
assert.deepEqual(wrote, [], 'no settings file is made (answer 2)'); assert.deepEqual(fs.readdirSync(dir), []);
const made = settingsDefaults(home), ref = JSON.parse(peek());
assert.deepEqual(fs.readdirSync(refDir).sort(), [...Object.keys(SETTINGS_FILES), 'fixed-in-the-app'].map((k) => `${k}.json`).sort(), 'one reference file per settings file, and the fixed part');
for (const f of fs.readdirSync(refDir)) assert.equal(fs.statSync(path.join(refDir, f)).mode & 0o777, 0o600, `${f}: for the owner only`);
assert.deepEqual(ref, JSON.parse(JSON.stringify(settingsReference(home))), 'it is what settingsReference gives');
const { reference, ...refSettings } = ref;
assert.deepEqual(refSettings, made, 'every setting with its default');
assert.deepEqual(refSettings, settingsDefaults(home));
// every setting loadSettings reads is in it: its source takes settings from `set` (filled from the defaults' names) and
// reads nothing off the raw file by name
const piSrc = fs.readFileSync(path.join(src, 'pi.mjs'), 'utf8');
const body = piSrc.slice(piSrc.indexOf('export function loadSettings('), piSrc.indexOf('export function homeFor('));
const readNames = [...new Set([...body.matchAll(/\bset\.(\w+)/g)].map((m) => m[1]))].sort();
assert.deepEqual(readNames, Object.keys(refSettings).sort(), 'loadSettings reads exactly the settings the reference file holds');
assert.deepEqual([...body.matchAll(/\braw\.(\w+)/g)].map((m) => m[1]), [], 'and none straight from the file, past the checks');
assert.ok(body.includes('for (const name of Object.keys(defaults))') && body.includes('CLEAN[name](raw[name], defaults[name])'), 'each goes through its check');
// the limits: all of them, each a default inside its range; every one is used somewhere, and nothing uses another
assert.deepEqual(Object.keys(ref.limits), Object.keys(LIMITS)); assert.equal(Object.keys(LIMITS).length, 60); // the memory plan, step 3.2 (2026-12-28): routineGapMinutes, routineDays, routineKeepDays; round 4, E6 (the owner, 2026-12-17): answerFinishSeconds; E4: notesShown; follow-ups (2026-12-09): mentionedMinutes (0 is off); round 3, item 1: ownQuestionGapSeconds; the owner, 2026-12-05: questionSeconds; 2026-12-03: watchdogSeconds (0 is off, else 20 to 600: limitRanges says so); the owner's second queue, item 3: factsPerRequest; feature 21 (b)'s missionRefreshSeconds; feature 41's six; feature 34's masking entries; feature 40's two; feature 14's eight; 16, feature 22's five, feature 16's two, feature 24's fold point and page rebuild, feature 18's questions and open items, features 25 and 31's check-ins, their repeat, deadlines at risk and the queue's share, and feature 32's ledger days
// a limit starts above 0, unless 0 is a value of its own, said in the reference file (pageRebuildQuietMinutes: never)
assert.deepEqual(Object.keys(LIMITS).filter((n) => LIMITS[n].min === 0), ['piStatements', 'mentionedMinutes', 'ownQuestionGapSeconds', 'pageRebuildQuietMinutes', 'factsPerRequest']); assert.match(reference.limitRanges.mentionedMinutes.zero, /^off/); assert.match(reference.limitRanges.ownQuestionGapSeconds.zero, /no gap/); assert.match(reference.limitRanges.factsPerRequest.zero, /no remembered fact/); assert.equal(reference.limitRanges.pageRebuildQuietMinutes.zero, 'never'); assert.deepEqual(reference.limitRanges.watchdogSeconds, { min: 20, max: 600, wholeNumber: true, zero: 'off: the shell watches no heartbeat' }); assert.match(reference.limitRanges.piStatements.zero, /left out/);
for (const [name, l] of Object.entries(LIMITS)) { assert.equal(ref.limits[name], l.default); assert.ok(l.min <= l.default && l.default <= l.max && (l.min > 0 || !!l.zero), `${name}: a positive range around its default`); assert.deepEqual(reference.limitRanges[name], { min: l.min, max: l.max, ...(l.whole ? { wholeNumber: true } : {}), ...(l.zero ? { zero: l.zero } : {}) }); }
const used = new Set();
for (const f of ['pi.mjs', 'notes.mjs', 'files.mjs', 'sidekick.mjs', 'calendar.mjs', 'flow.mjs', 'kokorovoice.mjs', 'daily.mjs', 'checkin.mjs', 'quiet.mjs', 'findany.mjs', 'piwatch.mjs']) for (const m of fs.readFileSync(path.join(src, f), 'utf8').matchAll(/\b(?:limits|limitsFor\(\w*\))\.(?!json\b)(\w+)/g)) used.add(m[1]);
assert.deepEqual([...used].sort(), Object.keys(LIMITS).sort(), 'the limits the code uses are the limits there are');
// what stays in code is there, built from the constants: the sandbox's lists as the profile really has them
assert.match(reference.about, /never reads this file/i);
assert.deepEqual(reference.sandbox.builtInToolFolders, TOOL_FOLDERS);
const s0 = loadSettings(home);
fs.mkdirSync(path.join(home, 'Documents', 'cells'), { recursive: true });
const tildeOut = (p) => (p.startsWith('~') ? path.join(home, p.slice(1)) : p), real = (p) => (fs.existsSync(p) ? fs.realpathSync(p) : p);
const profileFor = (docker) => sandboxProfile({ home, project: path.join(home, 'Documents', 'cells'), settings: { ...s0, docker: docker ? [path.join(home, 'Documents', 'cells')] : [] } }).profile;
const profile = profileFor(false), last = profile.trim().split('\n').at(-1);
const inLast = [...last.matchAll(/\((subpath|literal) "([^"]+)"\)/g)].map((m) => [m[1], m[2]]);
assert.deepEqual(inLast.filter(([k]) => k === 'subpath').map(([, p]) => p), reference.sandbox.blockedFolders.map(tildeOut), 'the blocked folders are the profile\'s, all of them');
assert.deepEqual(inLast.filter(([k]) => k === 'literal').map(([, p]) => p), reference.sandbox.blockedFiles.map(tildeOut), 'and the blocked files');
assert.ok(reference.sandbox.blockedFolders.includes('~/Ladoa/reference') && reference.sandbox.blockedFolders.includes('~/Ladoa/settings'), 'pi can read neither the settings nor the defaults');
for (const p of reference.sandbox.startupFilesReadable) assert.ok(profile.includes(`(subpath "${tildeOut(p)}")`), `start-up file: ${p}`);
for (const p of reference.sandbox.piMayWriteInItsOwnFolder) assert.ok(profile.includes(`(${p.endsWith('/') ? 'subpath' : 'literal'} "${tildeOut(p.replace(/\/$/, ''))}")`), `pi may write: ${p}`);
for (const p of reference.sandbox.programsPiCannotRun) assert.ok(profile.includes(`(literal "${p}")`), `cannot run: ${p}`);
assert.ok(profile.includes(`(deny file-read* (subpath "${real(reference.sandbox.externalDrives)}"))`));
for (const p of reference.sandbox.dockerSocketsClosedOtherwise) assert.ok(profile.split('\n').find((l) => l.startsWith('(deny network-outbound')).includes(`"${tildeOut(p)}")`), `socket closed: ${p}`);
for (const p of reference.sandbox.dockerReadableWhenAllowed) { assert.ok(profileFor(true).includes(`(subpath "${tildeOut(p)}")`), `docker reads: ${p}`); }
assert.ok(!profileFor(true).includes('(deny network-outbound'));
assert.ok(profile.includes(`(subpath "${tildeOut(reference.sandbox.alwaysReadable[0])}")`));
for (const p of reference.sandbox.alwaysWritable.filter((x) => x.startsWith('/'))) assert.ok(profile.split('\n').find((l) => l.startsWith('(allow file-write* (subpath "/dev")')).includes(`(subpath "${p}")`), `always writable: ${p}`);
// the guards and fixed facts
const { REMOVED, isSend } = await import('../pi.mjs');
assert.deepEqual(reference.tools.removed, [...REMOVED]); assert.deepEqual(reference.tools.piReadOnly, ['read', 'grep', 'find', 'ls']);
assert.ok(reference.tools.allowedWhilePiWorks.includes('stop_pi'));
for (const w of reference.sendWords) assert.ok(isSend(w) && isSend(`  ${w.toUpperCase()}, please`), `"${w}" counts as send`);
for (const w of ['no', 'sender', 'don\'t send', 'gone', '']) assert.ok(!isSend(w), `"${w}" does not`);
const window = {}; vm.runInNewContext(fs.readFileSync(path.join(src, '..', '..', 'ladoa', 'home.js'), 'utf8'), { window, Math, Number });
assert.deepEqual(reference.home.corners, [...window.Ladoa.homeFacts.corners], 'the corner names are the overlay\'s');
assert.deepEqual(reference.home.cornerMargins, { ...window.Ladoa.homeFacts.corner }); assert.deepEqual(reference.home.pointMargins, { ...window.Ladoa.homeFacts.edge });
assert.equal(reference.paths.root, '~/Ladoa'); assert.equal(reference.paths.settings, '~/Ladoa/settings'); assert.equal(reference.paths.workspace, '~/Ladoa/pi/workspace'); assert.equal(reference.paths.pending, '~/Ladoa/pi/pending.txt');
const voice = await import('../localvoice.mjs');
assert.deepEqual(reference.voice, { program: voice.SAY, sampleRate: voice.RATE, fallbackVoiceVariable: 'LADOA_SAY_VOICE' });
assert.deepEqual(Object.keys(codeReference()).sort(), Object.keys(reference).filter((k) => k !== 'about' && k !== 'voice').sort());
// written afresh each start, whatever was there, owner-only, and never read on the way
fs.writeFileSync(refFile, '{"maxMinutes": 1, "sandbox": false}\n', { mode: 0o644 }); fs.chmodSync(refFile, 0o644);
writeReference(home);
assert.equal(fs.statSync(refFile).mode & 0o777, 0o600); assert.deepEqual(JSON.parse(peek()), ref);

// ---- 2. a setting that is missing or can't be used
// round 3, item 4: every file written (an empty one is {}), so a setting taken out is missing from its file
const put = (o) => (typeof o === 'string' ? writeSettingsText(home, 'models', o) : writeSettings(home, o, { every: true }));
const quiet = (s) => { const { raw, missing, invalid, fileStates, absent, lacking, fileNotices, misplaced, fileOf, oldNotice, ...rest } = s; return rest; };
const whole = quiet(loadSettings(home));
for (const name of Object.keys(made)) {
  const { [name]: gone, ...rest } = made;
  put(rest);
  const s = loadSettings(home);
  assert.deepEqual(s.missing, [name], `${name}: missing, and only it`); assert.deepEqual(s.invalid, []);
  assert.deepEqual(quiet(s), whole, `${name}: its reference value is used`);
  // queue item 5: the moved switches and the shortcuts have their own line (switches.mjs)
  if (MOVED.includes(name)) assert.equal(settingsNotice(home), `Four switches moved to the settings files (settings/privacy.json and settings/listening.json), where only you change them: allowActions, autoListenQuestions, muteWhileTalking, talkKeys. Until you add ${name}, the stricter value is used.`, 'the one missing, alone (the owner, 2026-11-30, Q6: autoListenQuestions no longer comes with it)');
  else if (name === 'shortcuts') assert.equal(settingsNotice(home), 'Your shortcuts moved to settings/listening.json ("shortcuts"). Until you add them, the ones you set before are used.');
  else assert.equal(settingsNotice(home), `settings/${fileKeyOf(name)}.json doesn't have: ${name}. I'm using the values in reference/${fileKeyOf(name)}.json until you add them.`);
  put({ ...made, [name]: null });
  if (protects(name)) { refused([name], `${name}: null refuses the file`); continue; }
  const t = loadSettings(home);
  assert.deepEqual(t.missing, []); assert.deepEqual(t.invalid.map((i) => i.name), [name], `${name}: null can't be used`);
  assert.deepEqual(quiet(t), whole, `${name}: its default is used instead`);
  assert.match(settingsNotice(home), new RegExp(`^settings/${fileKeyOf(name)}\\.json has a value I can't use for: ${name}\\. `));
}
// several at once: one line for what's missing, then one line for each value that can't be used
put({ project: '~/Ladoa/pi/workspace', progressSeconds: -1, vault: '', pi: '' });
const othersMissing = Object.keys(made).filter((k) => !['project', 'progressSeconds', 'vault', 'pi', ...MOVED, 'shortcuts'].includes(k));
assert.deepEqual(settingsNotice(home).split('\n'), [
  ...Object.keys(SETTINGS_FILES).map((key) => [key, othersMissing.filter((n) => fileKeyOf(n) === key)]).filter(([, l]) => l.length).map(([key, l]) => `settings/${key}.json doesn't have: ${l.join(', ')}. I'm using the values in reference/${key}.json until you add them.`),
  'Four switches moved to the settings files (settings/privacy.json and settings/listening.json), where only you change them: allowActions, autoListenQuestions, muteWhileTalking, talkKeys. Until you add them, the stricter value is used.',
  'Your shortcuts moved to settings/listening.json ("shortcuts"). Until you add them, the ones you set before are used.',
  'settings/pi.json has a value I can\'t use for: pi. I\'m using "pi".',
  'settings/pi.json has a value I can\'t use for: progressSeconds. I\'m using 90.',
  'settings/day.json has a value I can\'t use for: vault. I\'m using "~/Ladoa/vault".',
]);
// two that protect something: both named, in the order of the file's settings
assert.ok(loadSettings(home).missing.includes('limits') && !loadSettings(home).missing.some((n) => n.startsWith('limits.')), 'no "limits" at all is one missing setting, not fifteen');
assert.equal(loadSettings(home).maxMinutes, 60, 'a missing setting that protects something takes its default, as before');
put({ project: '~/Ladoa/pi/workspace', maxMinutes: 0, keepLogsDays: 'soon' });
refused(['maxMinutes', 'keepLogsDays'], 'maxMinutes and keepLogsDays');
// the safety settings: a wrong value refuses the file (the owner, 2026-11-28)
for (const v of ['false', 'off', 0, null, [], {}]) { put({ ...made, sandbox: v }); refused(['sandbox'], `sandbox: ${JSON.stringify(v)}`); }
put({ ...made, sandbox: false }); assert.equal(loadSettings(home).sandbox, false); assert.equal(settingsNotice(home), '', 'a plain false is the owner\'s choice');
for (const v of ['Signal', ['Signal', 7], [''], {}, null, 5]) { put({ ...made, neverLook: v }); refused(['neverLook'], `neverLook: ${JSON.stringify(v)}`); }
{ // and the guard, which can't read the list, uses the built-in one
  put({ ...made, neverLook: 'none' });
  const guard = createGuard({ home, windows: async () => [{ id: 1, app: 'Messages', title: 'Ana', frontApp: true }] });
  await assert.rejects(guard.check('front'), /never-look list/);
}
put({ ...made, neverLook: [] }); assert.deepEqual(loadSettings(home).neverLook, []); assert.equal(settingsNotice(home), '', 'an empty list is the owner\'s choice');
// a list with an entry that can't be used: the rest is kept, and the setting is named with what is used
put({ ...made, toolFolders: ['~/.mytool', 7, ''], docker: 'everywhere', home: 'middle', voices: { jarvis: 'Daniel', anime: 3 } });
{
  const s = loadSettings(home);
  assert.ok(s.toolFolders.includes(path.join(home, '.mytool'))); assert.deepEqual(s.docker, []); assert.equal(s.home, 'bottom-left'); assert.ok(!('voices' in s), 'feature 21: "voices" is not read');
  assert.deepEqual(settingsNotice(home).split('\n'), [
    'settings/pi.json has a value I can\'t use for: toolFolders. I\'m using ["~/.mytool"].',
    'settings/pi.json has a value I can\'t use for: docker. I\'m using [].',
    'settings/voice-and-persona.json has a value I can\'t use for: home. I\'m using "bottom-left".',
    'A settings file still has "voices", which is no longer read: there is one look, so one voice. You can take it out.',
  ]);
}
// feature 21: "voices" with a voice "voice" doesn't say: the line to add
put({ ...made, voice: '', voices: { jarvis: 'Daniel' } });
assert.equal(settingsNotice(home), 'A settings file still has "voices", which is no longer read: there is one look, so one voice. To keep "Daniel", add the line "voice": "Daniel" to settings/voice-and-persona.json, and take "voices" out.');
put({ ...made, voices: { sarah: 'Samantha' } });
assert.match(settingsNotice(home), /To keep "Samantha", add the line "voice": "Samantha"/, 'the first one, when JARVIS has none');
put(made); assert.equal(settingsNotice(home), '', 'gone once it is taken out');
// one in a list that protects something refuses the file, whichever entry it is
for (const name of ['readOnly', 'toolFoldersOff', 'findLeaveOut']) { put({ ...made, [name]: ['~/Documents/cells', 7] }); refused([name], name); put({ ...made, [name]: ['~/Documents/cells', ''] }); refused([name], name); }
// the other protecting settings, with an everyday wrong value each; their right values pass
for (const [name, bad, good] of [['editYesByVoice', 'yes', true], ['masking', 'yes', false], ['files', 'off', false], ['fileContents', 'always', 'free'], ['findAnywhere', 1, false], ['findDrives', 'no', false], ['autoSendReadOnly', -5, 0], ['piUpdates', 'Off', 'off'], ['maxMinutes', 0, 10], ['keepLogsDays', 'week', 0], ['autoListenQuestions', 'false', false]]) {
  put({ ...made, [name]: bad }); refused([name], `${name}: ${JSON.stringify(bad)}`);
  put({ ...made, [name]: good }); assert.equal(loadSettings(home)[name === 'autoSendReadOnly' ? 'autoSendReadOnly' : name], good, `${name}: ${JSON.stringify(good)} is his choice`); assert.equal(settingsNotice(home), '');
}
// the parts of local and standDown, and local.start
for (const [part, bad] of [['local.address', 'http://example.com:8080/v1'], ['local.model', 'a b'], ['local.whenOffline', 'yes'], ['local.historyExchanges', 21], ['local.maxSteps', 0], ['local.confirmChanges', 1], ['claude.confirmChanges', 'no'], ['claude.wordQuestions', 1], ['local.start', 'go'], ['standDown.phrase', 'yes'], ['standDown.shortcut', 'Period'], ['standDown.endsAtDayTurn', 'no'], ['standDown.waitSeconds', 9]]) {
  const [group, key] = part.split('.');
  put({ ...made, [group]: { ...made[group], [key]: bad } }); refused([part], `${part}: ${JSON.stringify(bad)}`);
}
// round 2, item 7 (the owner, 2026-12-04): claude, Claude's route, protecting; true by default
put({ ...made, claude: 'yes' }); refused(['claude'], 'claude: "yes"');
put(made); assert.deepEqual(loadSettings(home).claude, { confirmChanges: true, wordQuestions: true }); // round 3, item 2: wordQuestions, on by default (set W's time)
assert.equal(loadSettings(home).editYesByVoice, false, 'round 3, item 2: a yes by voice sends an edit only once he switches it on');
for (const [key, bad] of [['python', 'python3'], ['model', 'e9b'], ['port', 80], ['sleepAfterMinutes', -1], ['draft', 'yes'], ['waitSeconds', 5]]) {
  put({ ...made, local: { ...made.local, start: { ...made.local.start, [key]: bad } } }); refused([`local.start.${key}`], `local.start.${key}`);
}
// more than three: three named, then how many more; and the list in the reference
put({ ...made, sandbox: 'x', files: 'x', findDrives: 'x', masking: 'x', findAnywhere: 'x' });
assert.throws(() => loadSettings(home), (e) => /; and 1 more\. I won't act/.test(e.message), 'the first file in order with wrong values: privacy.json, with four');
assert.match(settingsNotice(home), /^Your settings file has wrong values, in ~\/Ladoa\/settings\/privacy\.json: \w+ should be true or false; \w+ should be true or false; \w+ should be true or false; and 1 more\. I won't act on requests until it's fixed\. Mission Control → Settings → Files shows all of it\.$/);
assert.ok(codeReference().refusedWhenWrong.settings.slice(0, PROTECTING.length).every((n, i) => n === PROTECTING[i]));
for (const name of PROTECTING) assert.ok(SHOULD[name], `${name} has its words`);
for (const n of ['mask', 'masking', 'neverLook', 'sandbox', 'readOnly', 'toolFoldersOff', 'findLeaveOut', 'files', 'fileContents', 'findAnywhere', 'findDrives', 'autoSendReadOnly', 'local', 'standDown']) assert.ok(PROTECTING.includes(n), `the owner's list: ${n}`);
// limits: each on its own, by name
for (const [name, l] of Object.entries(LIMITS)) {
  const { [name]: gone, ...others } = made.limits;
  put({ ...made, limits: others });
  assert.deepEqual(loadSettings(home).missing, [`limits.${name}`]); assert.equal(loadSettings(home).limits[name], l.default);
  for (const bad of [...(l.min > 0 && !l.off ? [0] : []), ...(l.off ? [1] : []), -1, l.min - (l.whole ? 1 : l.min / 2), l.max + 1, String(l.default), null, NaN, true, ...(l.whole ? [l.min + 0.5] : [])]) {
    put(JSON.parse(JSON.stringify({ ...made, limits: { ...made.limits, [name]: bad } })));
    if (protects(`limits.${name}`)) { refused([`limits.${name}`], `limits.${name}: ${bad}`); continue; }
    const s = loadSettings(home);
    assert.deepEqual(s.invalid, [{ name: `limits.${name}`, using: l.default }], `limits.${name}: ${bad} is out`); assert.equal(s.limits[name], l.default);
    assert.equal(settingsNotice(home), `settings/limits.json has a value I can't use for: limits.${name}. I'm using ${l.default}.`);
  }
  for (const good of [l.min, l.max, ...(l.off ? [0] : [])]) { put({ ...made, limits: { ...made.limits, [name]: good } }); const s = loadSettings(home); assert.equal(s.limits[name], good, `limits.${name}: ${good} is in`); assert.deepEqual([s.missing, s.invalid], [[], []]); }
}
put({ ...made, limits: [600] }); refused(['limits'], 'limits that aren\'t an object hold the protecting ones');
// and they are what the code goes by
put({ ...made, routines: { one: ['a'], two: ['b'], three: 'c' }, limits: { ...made.limits, promptChars: 500, noteMaxChars: 1000, routinesShown: 2, approvalBubbleChars: 200, frontLookupMs: 450 } });
{
  const asked = [];
  const pi = createPi({ home, userName: 'Tiago', ask: async (q) => { asked.push(q.placeholder); return null; } });
  await assert.rejects(pi.tools.find((t) => t.name === 'ask_pi').execute({ prompt: 'x'.repeat(501), mode: 'read' }, {}), /over 500 characters/);
  await assert.rejects(pi.tools.find((t) => t.name === 'ask_pi').execute({ prompt: 'y'.repeat(300), mode: 'read' }, {}), /didn't say send/);
  assert.ok(asked[0].includes(`${'y'.repeat(100)}… (the whole text is in`) && !asked[0].includes('y'.repeat(101)), 'the Send bubble holds what approvalBubbleChars says');
  assert.equal(pi.live().split('\n').filter((l) => l.startsWith('- Routine')).length, 2, 'routinesShown');
  const notes = createNotes({ home, userName: 'Tiago' });
  await assert.rejects(notes.tools.find((t) => t.name === 'write_note').execute({ title: 'Long', content: 'z'.repeat(1001) }, {}), /over 1000 characters/);
  assert.equal(limitsFor(home).frontLookupMs, 450);
}
// a file that can't be read at all: the notice is what's wrong with it, the limits are the defaults, the reference file is still written
put('{ broken'); fs.rmSync(refFile);
assert.match(startupSettings(home), /isn't valid JSON/); assert.deepEqual(limitsFor(home), made.limits); assert.deepEqual(JSON.parse(peek()), ref);

// ---- the bubble is held until it can be shown, shown once, and never dropped
{
  const shown = [];
  const offer = heldNotice('settings/voice-and-persona.json doesn\'t have: home.', (t) => shown.push(t));
  assert.equal(offer(false), false); assert.equal(offer(false), false); assert.deepEqual(shown, [], 'held while the overlay can\'t show it');
  assert.equal(offer(true), true); assert.deepEqual(shown, ['settings/voice-and-persona.json doesn\'t have: home.']);
  assert.equal(offer(true), false); assert.equal(shown.length, 1, 'once per start-up');
  const none = heldNotice('', (t) => shown.push(t)); assert.equal(none(true), false); assert.equal(shown.length, 1, 'nothing to say, nothing shown');
  // sidekick.mjs offers it when the overlay is up and when the setup guide closes, and works it out once, at start-up
  const side = fs.readFileSync(path.join(src, 'sidekick.mjs'), 'utf8');
  assert.equal(side.match(/startupSettings\(/g).length, 1); assert.equal(side.match(/offerSettingsNotice\(\)/g).length, 2, 'offered at ui_ready and at ob_closed');
  // feature 31: a notice is said unasked: it goes through the speaking budget, and waits in the quiet queue when it
  // can't be given (stood down among others), so it is no longer held back for stand down here
  assert.ok(side.includes('settingsNotice(uiReady && !onboarding && (!!config.onboarded || guideClosed || UNMOVED))'), 'his finding 1 (2026-12-09): before the move there is no guide to wait for');
  assert.match(side, /const startNotice = \[startupSettings\(HOME\), /);
  assert.match(side, /: heldNotice\(startNotice, \(text\) => \{ logLine\('settings_notice', \{ chars: text\.length \}\); unasked\(\{ kind: 'notice', text, mood: 'concerned' \}\); \}\);/);
  // the owner, 2026-11-28: a file that can't be used gives the refusal line instead, said too, outside the budget
  assert.match(side, /\? heldNotice\(startTrouble\.message, \(\) => \{ const p = trouble\(\); if \(!p\) return; settingsBad = true; logLine\('settings_notice', \{ chars: p\.message\.length, refused: true \}\); settingsSay\(p\.message, p\.spoken\); \}\)/);
}

// ---- 3. no settings file was written, and no reference file read
put(made); wrote.length = 0;
const before = fs.readFileSync(file, 'utf8'), stat0 = fs.statSync(file);
startupSettings(home); settingsNotice(home); writeReference(home); loadSettings(home); limitsFor(home);
{
  const pi = createPi({ home, userName: 'Tiago', ask: async () => null });
  pi.live(); pi.briefing(new Date(2026, 10, 12, 9, 0)); pi.tasksOn(new Date());
  await assert.rejects(pi.tools.find((t) => t.name === 'ask_pi').execute({ prompt: 'hello', mode: 'read' }, {}), /didn't say send/);
  const notes = createNotes({ home, userName: 'Tiago' });
  await notes.tools.find((t) => t.name === 'write_note').execute({ title: 'A note', content: 'hello' }, {}); await notes.tools.find((t) => t.name === 'search_notes').execute({ query: 'hello' }, {});
  const guard = createGuard({ home, windows: async () => [{ id: 1, app: 'Safari', title: 'x', frontApp: true }] });
  await guard.check('front'); guard.front('In front: Safari', 'Safari');
}
assert.deepEqual(wrote, [], `a settings file was written by: ${wrote.join(', ')}`);
assert.equal(fs.readFileSync(file, 'utf8'), before); assert.equal(fs.statSync(file).mtimeMs, stat0.mtimeMs); assert.equal(fs.statSync(file).ino, stat0.ino);
assert.deepEqual(read, [], `a reference file was read by: ${read.join(', ')}`);
// a reference file that says otherwise changes nothing: it is not read as settings
put({ ...made, maxMinutes: 45 }); const mine = quiet(loadSettings(home));
fs.writeFileSync(refFile, JSON.stringify({ ...made, maxMinutes: 1, sandbox: false, neverLook: [], limits: { ...made.limits, promptChars: 1 } }));
assert.deepEqual(quiet(loadSettings(home)), mine); assert.equal(loadSettings(home).maxMinutes, 45);
{ const { maxMinutes, sandbox, neverLook, ...rest } = made; put(rest); const s = loadSettings(home); assert.deepEqual([s.maxMinutes, s.sandbox, s.neverLook], [60, true, NEVER_LOOK], 'missing settings take the values in code, not the file\'s'); }
assert.deepEqual(read, []);
// the source (comments aside): the file's name and path are used to block it and to write it, and by nothing that reads
const mentions = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (['node_modules', 'dist', 'target', 'test', '.git', 'move-to-root.mjs'].includes(e.name) || e.name.startsWith('.sbx-')) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(mjs|js|rs|swift|html|sh)$/.test(e.name)) fs.readFileSync(p, 'utf8').split('\n').map((l) => l.replace(/\s\/\/ .*$/, '')).forEach((line, i) => { if (/settings\.default|PATHS\.reference|referenceFile\(/.test(line) && !/^\s*(\/\/|\*|\/\*)/.test(line)) mentions.push([path.relative(path.join(src, '..', '..'), p), i + 1, line.trim()]); }); } };
walk(path.join(src, '..', '..'));
// feature 21, part b: and Mission Control's "Open the reference", which opens it in the owner's editor (never read)
assert.deepEqual(mentions.filter(([f]) => f === 'tauri/sidecar/sidekick.mjs').map(([, , l]) => l.match(/reference: referenceFile\(HOME\)/)?.[0]), ['reference: referenceFile(HOME)'], 'sidekick.mjs names it once, to open it');
assert.deepEqual([...new Set(mentions.map(([f]) => f).filter((f) => f !== 'tauri/sidecar/sidekick.mjs'))].sort(), ['tauri/sidecar/paths.mjs', 'tauri/sidecar/reference.mjs'], 'only these two files know of it otherwise (paths.mjs names the old file to say where it is now)');
for (const [f, n, line] of mentions) assert.ok(!/\b(read\w*|open\w*|createReadStream|copyFile\w*|cp\w*|access\w*|exists\w*|stat\w*|import|require)\s*\(/.test(line.replace(/referenceFile\(/g, '')), `${f}:${n} does not read it: ${line.slice(0, 90)}`);
const refSrc = fs.readFileSync(path.join(src, 'reference.mjs'), 'utf8');
const writer = refSrc.slice(refSrc.indexOf('export function writeReference('), refSrc.indexOf('const shown ='));
assert.deepEqual([...writer.matchAll(/fs\.(\w+)\(/g)].map((m) => m[1]), ['mkdirSync', 'rmSync', 'writeFileSync'], 'writeReference makes its folder, removes and writes; nothing else');
assert.deepEqual([...refSrc.matchAll(/fs\.(\w+)\(/g)].map((m) => m[1]), ['mkdirSync', 'rmSync', 'writeFileSync'], 'and reference.mjs touches no other file');
assert.equal(refSrc.match(/referenceFile\(/g).length, 1); assert.equal(piSrc.match(/referenceFile\b/g).length, 1, 'the path is handed to the writer alone');

// ---- the owner, 2026-11-29: kokoro.voice takes one voice, or two of one language blended equally; anything else is
// refused with a plain line saying why, and the default voice speaks
{ const withVoice = (v) => { put({ ...made, kokoro: { ...made.kokoro, voice: v } }); return loadSettings(home); };
  assert.equal(withVoice('bm_george,bm_daniel').kokoro.voice, 'bm_george,bm_daniel'); assert.deepEqual(loadSettings(home).invalid, []);
  assert.equal(withVoice('bm_daniel, bm_lewis').kokoro.voice, 'bm_daniel,bm_lewis', 'as the helper takes it, with no space');
  assert.equal(withVoice('bm_lewis').kokoro.voice, 'bm_lewis', 'one name still works');
  for (const [v, why] of [['bm_george,bm_daniel,bm_lewis', 'it names 3 voices; it takes one, or two to blend equally'],
    ['bm_george,am_adam', 'bm_george is British English and am_adam is American English; a blend takes two voices of one language'],
    ['bm_george,bm_george', 'it names bm_george twice; a blend takes two different voices']]) {
    const t = withVoice(v);
    assert.equal(t.kokoro.voice, 'bm_george', `${v}: the default voice speaks`); assert.deepEqual(t.invalid, [{ name: 'kokoro.voice', using: 'bm_george', why }]);
    assert.equal(settingsNotice(home), `settings/voice-and-persona.json has a value I can't use for: kokoro.voice (${why}). I'm using "bm_george".`);
  }
  assert.match(JSON.stringify(settingsReference(home).reference.kokoroRanges.voice), /or two of one language joined by a comma, blended equally, such as \\"bm_george,bm_daniel\\"/);
  put(made); }

fs.rmSync(home, { recursive: true, force: true });
console.log('settings reference tests: passed');
