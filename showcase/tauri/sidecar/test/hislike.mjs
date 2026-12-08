// Round 3, item 4: a throwaway home built like the owner's (test/move-run.test.mjs): his folders as they are on his Mac
// on 2026-12-08, their names and about as many files (counted, never read), with made-up contents.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { settingsDefaults } from '../pi.mjs';

const TMP = fs.realpathSync(os.tmpdir());
/** A throwaway home built like his (made-up contents). */
export function hisLikeHome(name, T) {
  const home = fs.realpathSync(fs.mkdtempSync(path.join(TMP, `move-run-${name}-`)));
  const put = (rel, text, mode) => { const f = path.join(home, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text, mode ? { mode } : undefined); return f; };
  const d = JSON.parse(JSON.stringify(settingsDefaults(home)));
  // as his file has them: the old places, written by hand
  Object.assign(d, { voiceEngine: 'system', project: '~/Documents/roamies-pi/workspace', projects: ['~/Documents/roamies-pi/workspace', '~/Projects/thesis'], vault: '~/Documents/roamies-vault', readOnly: ['~/Documents/roamies-vault/Daily'], ownerName: 'Pat' });
  d.mask = { people: ['Zorbina Quell'], organisations: ['Fennick Labs'], projects: [], other: [] };
  d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.briefings = {};
  delete d.measureRequests; // his file lacks one setting
  d.voices = { jarvis: 'Daniel' }; // and one that is no longer read
  put('Documents/roamies-pi/settings.json', `${JSON.stringify(d, null, 2)}\n`);
  put('Documents/roamies-pi/settings.default.json', '{ "reference": "written by the old build" }\n');
  put('Documents/roamies-pi/settings.json.before-2026-12-08', '{ "his": "own copy" }\n');
  put('Documents/roamies-pi/.DS_Store', 'x');
  put('Documents/roamies-pi/state.json', JSON.stringify({ calendar: { started: true, adopt: true }, privateNotes: ['Clinic'], models: { chosen: 'claude-haiku-5-5' } }));
  put('Documents/roamies-pi/shapes.json', JSON.stringify({ shapes: [], asked: {} }));
  for (let i = 0; i < 20; i++) put(`Documents/roamies-pi/log/2026-11-${String(10 + i).padStart(2, '0')}_101500_001_read.jsonl`, `${JSON.stringify({ type: 'roamies_handoff', mode: 'read', prompt: `made-up task ${i}` })}\n`);
  for (let i = 0; i < 12; i++) put(`Documents/roamies-pi/workspace/part${i}/notes.md`, `made-up ${i}\n`);
  execFileSync('/usr/bin/git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'init', '-q'], { cwd: path.join(home, 'Documents', 'roamies-pi', 'workspace') });
  execFileSync('/usr/bin/git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'add', '.'], { cwd: path.join(home, 'Documents', 'roamies-pi', 'workspace') });
  execFileSync('/usr/bin/git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'start'], { cwd: path.join(home, 'Documents', 'roamies-pi', 'workspace') });
  for (let i = 0; i < 26; i++) put(`Documents/roamies-vault/Note ${i}.md`, `# Note ${i}\n\nmade-up\n`);
  put('Documents/roamies-vault/Daily/2026-11-24.md', '## Plan\n'); put('Documents/roamies-vault/Daily/2026-11-25.md', '## Plan\n');
  put('Documents/roamies-vault/.obsidian/app.json', '{}'); put('Documents/roamies-vault/.obsidian/workspace.json', '{}');
  put('.gg/auth.json', JSON.stringify({ anthropic: { type: 'claude-code' } }), 0o600); put('.gg/auth.json.lock', '{"pid":1}');
  put('.gg/claude-code/2.1.318/claude', '#!/bin/sh\n', 0o755); put('.gg/claude-code/config/settings.json', '{}');
  const todo = { id: 'c1', text: 'Book the lab', due: null, createdAt: T, status: 'open', remindedAt: null, kind: 'commitment' };
  const mem = JSON.stringify({ version: 1, facts: [{ id: 'f1', text: 'Pat prefers short replies.', at: T }], commitments: [todo] });
  for (const n of ['memory.json', 'memory.json.bak', 'memory.json.before-names', 'memory.json.my-backup']) put(`.gg/sidekick/${n}`, mem, 0o600);
  put('.gg/sidekick/.DS_Store', 'x');
  put('.gg/sidekick/ledger.jsonl', '{"at":1,"kind":"request","where":"provider"}\n'); put('.gg/sidekick/usage.jsonl', '{"at":1}\n');
  for (const day of ['2026-11-23', '2026-11-24']) put(`.gg/sidekick/logs/${day}.log`, `${day}T10:00:00.000Z start {"version":"0.1.34"}\n`);
  for (let i = 0; i < 6; i++) put(`.gg/sidekick/sessions/2026112${i}-100000-abc00${i}.json`, JSON.stringify({ id: `2026112${i}-100000-abc00${i}`, messages: [] }), 0o600);
  put('.gg/sidekick/sessions/20261120-100000-abc000.folded.jsonl', '{}\n', 0o600);
  put('.gg/sidekick.json', JSON.stringify({ onboarded: true, onboardStep: 0, setupVersion: 2, filesAsked: true, voice: false, sound: false, replies: 'text' }), 0o600);
  put('.gg/sidekick.json.bak', '{}', 0o600); put('.gg/sidekick.log', 'old sidecar log\n'); put('.gg/sidekick-voice.log', 'old voice log\n');
  put('Documents/roamies-reports/2026-12-08_report.md', '# not Roamies\' own\n'); put('.pi/agent/settings.json', '{}');
  put('Projects/thesis/README.md', 'thesis\n');
  return home;
}

/** Every file and link under home: { rel: 'f:<size>:<sha1>' | 'l:<target>' | 'd' }, with the tmp folder and what is
 *  set aside by a restore left out. */
export function tree(home, skip = /^(tmp|Roamies-set-aside-[^/]*|Roamies-backup-[^/]*)(\/|$)/) {
  const out = {};
  const walk = (abs) => {
    const rel = path.relative(home, abs);
    if (rel && skip.test(rel)) return;
    const st = fs.lstatSync(abs);
    if (st.isSymbolicLink()) out[rel] = `l:${fs.readlinkSync(abs)}`;
    else if (st.isDirectory()) { if (rel) out[rel] = 'd'; for (const n of fs.readdirSync(abs)) walk(path.join(abs, n)); }
    else out[rel] = `f:${st.size}:${createHash('sha1').update(fs.readFileSync(abs)).digest('hex')}`;
  };
  walk(home);
  return out;
}
/** Places before the move and after it: the same bytes in each. */
export const MOVED_PAIRS = [['Documents/roamies-pi/state.json', 'Roamies/state/state.json'], ['Documents/roamies-pi/shapes.json', 'Roamies/state/shapes.json'], ['Documents/roamies-vault/Note 3.md', 'Roamies/vault/Note 3.md'], ['Documents/roamies-vault/.obsidian/app.json', 'Roamies/vault/.obsidian/app.json'],
    ['Documents/roamies-pi/workspace/part3/notes.md', 'Roamies/pi/workspace/part3/notes.md'], ['Documents/roamies-pi/workspace/.git/HEAD', 'Roamies/pi/workspace/.git/HEAD'], ['.gg/sidekick/memory.json.my-backup', 'Roamies/memory/memory.json.my-backup'],
    ['.gg/sidekick/sessions/20261123-100000-abc003.json', 'Roamies/conversations/20261123-100000-abc003.json'], ['.gg/sidekick/logs/2026-11-23.log', 'Roamies/records/activity/2026-11-23.log'], ['.gg/sidekick/ledger.jsonl', 'Roamies/records/ledger.jsonl'],
    ['.gg/sidekick.json', 'Roamies/state/app.json'], ['.gg/sidekick.json.bak', 'Roamies/state/app.json.bak'], ['.gg/sidekick-voice.log', 'Roamies/records/voice.log'], ['Documents/roamies-pi/settings.json.before-2026-12-08', 'Roamies/from-before-the-move/roamies-pi/settings.json.before-2026-12-08']];
