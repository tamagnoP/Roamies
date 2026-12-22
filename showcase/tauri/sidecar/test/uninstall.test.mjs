// Round 5, T4 (section 4, the owner's Q15 and Q16): the uninstall, in throwaway homes. It removes only what its list
// says, never the vault, the memory, his settings, the earlier versions of his notes or pi's workspace, and nothing
// outside ~/Ladoa but its own Library folders and temporary folders; the Keychain and the permissions by stand-ins.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { APP_ID, PERMISSIONS, TCCUTIL, planUninstall, uninstall } from '../uninstall.mjs';
import { placesOf } from '../paths.mjs';

delete process.env.LADOA_ROOT;
const TMP = fs.realpathSync(os.tmpdir());
const fresh = (n) => fs.realpathSync(fs.mkdtempSync(path.join(TMP, `uninstall-${n}-`)));
const put = (p, t = 'x') => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); };
const quiet = () => { const lines = []; return { say: (l) => lines.push(String(l)), text: () => lines.join('\n') }; };
const none = () => [];

function installed(h) {
  const P = placesOf(h);
  put(path.join(P.settings, 'models.json'), '{}'); put(path.join(P.reference, 'models.json')); put(P.stateFile); put(P.memoryFile, '{"version":1}');
  put(path.join(P.conversations, 'a.json')); put(path.join(P.activity, 'x.log')); put(path.join(P.reports, 'r.log')); put(path.join(P.piRecords, 'r.jsonl')); put(P.pending);
  put(path.join(P.pi, 'private', 'x')); put(path.join(P.workspace, 'work.md')); put(path.join(P.versions, 'Lab.md')); put(path.join(P.vault, 'Notes', 'Lab.md'));
  put(P.authFile, '{}'); put(path.join(P.claudeCode, '2.1.318', 'claude')); put(path.join(P.python, 'bin', 'python'));
  put(path.join(P.root, 'from-before-the-move', 'x'));
  put(path.join(h, 'Library', 'WebKit', APP_ID, 'x')); put(path.join(h, 'Library', 'Caches', APP_ID, 'x'));
  put(path.join(h, 'Library', 'WebKit', 'com.kenkai.roamies', 'x')); put(path.join(h, 'Roamies', 'x')); put(path.join(h, '.gg', 'auth.json')); put(path.join(h, '.pi', 'agent', 'x'));
  put(path.join(h, '.cache', 'huggingface', 'hub', 'x'));
  return P;
}

// ---- the dry run changes nothing; the list is the plan's, with his answers
{
  const h = fresh('dry'), tmp = fresh('tmp'), P = installed(h), out = quiet(), ran = [];
  fs.mkdirSync(path.join(tmp, 'ladoa-voice-abc')); fs.mkdirSync(path.join(tmp, 'other-thing'));
  const plan = planUninstall({ home: h, tmp });
  const rel = (l) => l.map((x) => path.relative(h, x.path)).sort();
  assert.deepEqual(rel(plan.removed), ['Ladoa/conversations', 'Ladoa/pi/pending.txt', 'Ladoa/pi/private', 'Ladoa/pi/records', 'Ladoa/python', 'Ladoa/records', 'Ladoa/reference', 'Ladoa/reports', 'Ladoa/sign-in', 'Ladoa/state', `Library/Caches/${APP_ID}`, `Library/WebKit/${APP_ID}`].sort(), 'Q15: sign-in and conversations removed');
  assert.deepEqual(rel(plan.kept), ['Ladoa/from-before-the-move', 'Ladoa/memory', 'Ladoa/note-versions', 'Ladoa/pi/workspace', 'Ladoa/settings', 'Ladoa/vault'].sort(), 'Q15: settings, note-versions and pi\'s workspace kept; the vault and the memory never removed');
  assert.deepEqual(plan.temp, [path.join(tmp, 'ladoa-voice-abc')]);
  const r = await uninstall({ home: h, tmp, dryRun: true, say: out.say, running: none, run: (...a) => { ran.push(a); return { status: 0 }; }, ask: async () => { throw new Error('a dry run asks nothing'); } });
  assert.equal(r.done, false); assert.deepEqual(ran, []);
  assert.ok(fs.existsSync(P.signIn) && fs.existsSync(path.join(tmp, 'ladoa-voice-abc')), 'nothing removed');
  assert.match(out.text(), /Never touched: [^\n]*~\/\.gg \(GG Coder's\)/); assert.match(out.text(), /2\. Drag Ladoa\.app from Applications to the Trash\./, 'Q16 b');
}

// ---- the run: only after "remove", with Ladoa quit; what the list says, and nothing else
{
  const h = fresh('run'), tmp = fresh('tmp'), P = installed(h), ran = [];
  fs.mkdirSync(path.join(tmp, 'ladoa-model-x')); fs.mkdirSync(path.join(tmp, 'other-thing'));
  const hands = path.join(h, 'hands'); put(hands);
  const run = (cmd, args) => { ran.push([cmd, ...args]); return { status: 0, stdout: '{"ok":true}\n' }; };
  let r = await uninstall({ home: h, tmp, say: quiet().say, running: () => ['ladoa'], run, hands, ask: async () => 'remove' });
  assert.equal(r.done, false); assert.ok(fs.existsSync(P.signIn), 'Ladoa running: nothing');
  r = await uninstall({ home: h, tmp, say: quiet().say, running: none, run, hands, ask: async () => 'yes' });
  assert.equal(r.done, false); assert.ok(fs.existsSync(P.signIn), 'not "remove": nothing'); assert.deepEqual(ran, []);
  const out = quiet();
  r = await uninstall({ home: h, tmp, say: out.say, running: none, run, hands, ask: async () => 'remove' });
  assert.equal(r.done, true);
  for (const p of [P.signIn, P.python, P.conversations, P.state, P.records, P.reports, P.reference, P.piRecords, P.pending, path.join(P.pi, 'private'), path.join(h, 'Library', 'WebKit', APP_ID), path.join(h, 'Library', 'Caches', APP_ID), path.join(tmp, 'ladoa-model-x')]) assert.ok(!fs.existsSync(p), `removed: ${p}`);
  for (const p of [path.join(P.settings, 'models.json'), P.memoryFile, path.join(P.vault, 'Notes', 'Lab.md'), path.join(P.versions, 'Lab.md'), path.join(P.workspace, 'work.md'), path.join(P.root, 'from-before-the-move', 'x'), path.join(h, 'Roamies', 'x'), path.join(h, '.gg', 'auth.json'), path.join(h, '.pi', 'agent', 'x'), path.join(h, '.cache', 'huggingface', 'hub', 'x'), path.join(h, 'Library', 'WebKit', 'com.kenkai.roamies', 'x'), path.join(tmp, 'other-thing')]) assert.ok(fs.existsSync(p), `kept: ${p}`);
  assert.deepEqual(ran, [[hands, 'secret-delete', 'venice'], ...PERMISSIONS.map((s) => [TCCUTIL, 'reset', s, APP_ID])], 'the Keychain entry through Ladoa\'s helper; the four permissions for its identifier only');
  assert.match(out.text(), /Venice's key: removed from the Keychain, or there was none\.\nLadoa's permissions are reset\./);
}

// ---- a vault or memory the settings put inside a removed folder: that folder is kept
{
  const h = fresh('inside'), P = placesOf(h);
  put(path.join(P.settings, 'day.json'), JSON.stringify({ vault: '~/Ladoa/state/vault' })); put(path.join(P.state, 'vault', 'Lab.md')); put(path.join(P.records, 'x'));
  const plan = planUninstall({ home: h, tmp: fresh('tmp') });
  assert.ok(!plan.removed.some((r) => r.path === P.state), 'the state folder holds the vault: kept');
  assert.equal(plan.kept.find((k) => k.path === P.state).why, 'it holds the vault');
  assert.ok(plan.removed.some((r) => r.path === P.records));
  // a link is removed as a link, never what it leads to
  const l = fresh('link'), Q = placesOf(l); fs.mkdirSync(Q.root, { recursive: true }); put(path.join(l, 'precious', 'x'));
  fs.symlinkSync(path.join(l, 'precious'), Q.records);
  const r = await uninstall({ home: l, tmp: fresh('tmp'), say: quiet().say, running: none, run: () => ({ status: 0, stdout: '{}' }), hands: '/nonexistent', ask: async () => 'remove' });
  assert.equal(r.done, true); assert.ok(!fs.existsSync(Q.records) && fs.existsSync(path.join(l, 'precious', 'x')), 'the link, not what it leads to');
}
console.log('the uninstall: passed');
