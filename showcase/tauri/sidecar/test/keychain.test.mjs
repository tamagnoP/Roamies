// Round 3, item 3, step 3 (feature 46; the owner's answer 2 of 2026-12-06): Venice's key in the macOS Keychain
// (keychain.mjs and the hands helper's secret commands). No real keychain is touched: a stand-in helper.
// Run: node test/keychain.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MAX_SECRET_BYTES, NO_STORE, SECRET_NAMES, createKeychain, runInput } from '../keychain.mjs';

const KEY = 'VENICE-test-0123456789abcdef';
assert.deepEqual(SECRET_NAMES, ['venice']);

// ---- not macOS, or no helper: nothing can be kept, and nothing is written anywhere
for (const [platform, hands] of [['linux', '/x/ladoa-hands'], ['win32', 'C:\\x\\ladoa-hands.exe'], ['darwin', '']]) {
  const k = createKeychain({ platform, hands, exec: async () => { throw new Error('never run'); } });
  assert.equal(k.kind, 'none');
  assert.equal(await k.get('venice'), null);
  await assert.rejects(k.set('venice', KEY), { message: NO_STORE });
  await k.delete('venice');
}

// ---- macOS: the helper, the key on stdin only, one name only
const calls = [], replies = [];
const exec = async (cmd, args, input = '') => { calls.push({ cmd, args, input }); return { code: 0, stdout: JSON.stringify(replies.shift() ?? { ok: true }), stderr: '' }; };
const k = createKeychain({ platform: 'darwin', hands: '/Applications/Ladoa.app/Contents/MacOS/ladoa-hands', exec });
assert.equal(k.kind, 'keychain');
await k.set('venice', `  ${KEY}\n`);
assert.deepEqual(calls.at(-1), { cmd: '/Applications/Ladoa.app/Contents/MacOS/ladoa-hands', args: ['secret-set', 'venice'], input: KEY }, 'on stdin, trimmed; never in the arguments');
replies.push({ ok: true, found: true, value: KEY });
assert.equal(await k.get('venice'), KEY);
assert.deepEqual(calls.at(-1).args, ['secret-get', 'venice']);
replies.push({ ok: true, found: false });
assert.equal(await k.get('venice'), null, 'none saved');
await k.delete('venice'); assert.deepEqual(calls.at(-1).args, ['secret-delete', 'venice']);
const n = calls.length;
for (const name of ['fish-audio', 'anthropic', '', '../venice', 'VENICE']) {
  await assert.rejects(k.get(name), /bad secret name/); await assert.rejects(k.set(name, KEY), /bad secret name/); await assert.rejects(k.delete(name), /bad secret name/);
}
for (const bad of ['', '   ', 'a\nb', 'x'.repeat(MAX_SECRET_BYTES + 1)]) await assert.rejects(k.set('venice', bad), /doesn't look like a key/);
assert.equal(calls.length, n, 'refused before the helper is run');
replies.push({ ok: false, error: 'keychain save failed (-25308)' });
await assert.rejects(k.set('venice', KEY), (e) => e.message === 'keychain save failed (-25308)' && !e.message.includes(KEY));
replies.push({ ok: false });
await assert.rejects(k.get('venice'), /keychain unavailable/);

// ---- runInput with a stand-in helper program: the key reaches it on stdin and never in its command line
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'keychain-')), store = path.join(dir, 'store.json'), argv = path.join(dir, 'argv.txt');
  const helper = path.join(dir, 'ladoa-hands');
  fs.writeFileSync(helper, `#!${process.execPath}
const fs = require('node:fs'); fs.appendFileSync(${JSON.stringify(argv)}, JSON.stringify(process.argv.slice(2)) + '\\n');
const [cmd, name] = process.argv.slice(2), all = fs.existsSync(${JSON.stringify(store)}) ? JSON.parse(fs.readFileSync(${JSON.stringify(store)}, 'utf8')) : {};
const out = (o) => { process.stdout.write(JSON.stringify(o) + '\\n'); process.exit(0); };
if (name !== 'venice') out({ ok: false, error: 'bad secret name' });
if (cmd === 'secret-get') out(all[name] ? { ok: true, found: true, value: all[name] } : { ok: true, found: false });
if (cmd === 'secret-delete') { delete all[name]; fs.writeFileSync(${JSON.stringify(store)}, JSON.stringify(all)); out({ ok: true }); }
if (cmd === 'secret-set') { all[name] = fs.readFileSync(0, 'utf8').trim(); fs.writeFileSync(${JSON.stringify(store)}, JSON.stringify(all)); out({ ok: true }); }
`, { mode: 0o755 });
  const real = createKeychain({ platform: 'darwin', hands: helper, exec: runInput });
  assert.equal(await real.get('venice'), null);
  await real.set('venice', KEY);
  assert.equal(await real.get('venice'), KEY);
  await real.delete('venice');
  assert.equal(await real.get('venice'), null);
  assert.ok(!fs.readFileSync(argv, 'utf8').includes(KEY), 'never in a command line');
  assert.equal((await runInput('/nowhere/ladoa-hands', ['secret-get', 'venice'])).code, -1, 'a missing helper: no exception');
  fs.rmSync(dir, { recursive: true, force: true });
}

// ---- the helper's own code (hands/main.swift): one name, the key on stdin, the login keychain's generic password
{
  const swift = fs.readFileSync(new URL('../../src-tauri/hands/main.swift', import.meta.url), 'utf8');
  assert.match(swift, /let secretService = "io\.github\.tamagnop\.ladoa"\nlet secretNames: Set<String> = \["venice"\]/);
  assert.match(swift, /guard args\.count > i, secretNames\.contains\(args\[i\]\) else \{ fail\("bad secret name"\) \}/);
  assert.match(swift, /case "secret-set":\n    let name = secretName\(1\)\n    let raw = FileHandle\.standardInput\.readDataToEndOfFile\(\)/, 'the key from stdin');
  assert.equal((swift.match(/SecItem(CopyMatching|Update|Add|Delete)\(/g) ?? []).length, 4, 'the four calls of the three commands, nothing else');
  assert.equal((swift.match(/secretQuery\(/g) ?? []).length, 5, 'every one on Ladoa\'s own service and the one name');
}
// ---- nothing reads it by itself: no file of the app's but keychain.mjs runs the secret commands
{
  const sidecar = new URL('..', import.meta.url).pathname;
  // round 5, T3: but move-to-ladoa.mjs, the script he runs himself to copy Venice's key to Ladoa's entry, which no
  // module of the sidecar loads (test/move-ladoa.test.mjs rehearses it with stand-in helpers)
  const mods = fs.readdirSync(sidecar).filter((x) => x.endsWith('.mjs'));
  // round 5, T4: and uninstall.mjs, his too, which only deletes Ladoa's entry through Ladoa's own helper
  for (const f of mods.filter((x) => !['keychain.mjs', 'move-to-ladoa.mjs', 'uninstall.mjs'].includes(x))) assert.doesNotMatch(fs.readFileSync(path.join(sidecar, f), 'utf8'), /secret-(get|set|delete)/, f);
  assert.doesNotMatch(fs.readFileSync(path.join(sidecar, 'uninstall.mjs'), 'utf8'), /secret-(get|set)/, 'the uninstall never reads or writes the key');
  for (const f of mods.filter((x) => x !== 'move-to-ladoa.mjs')) assert.doesNotMatch(fs.readFileSync(path.join(sidecar, f), 'utf8'), /from '\.\/move-to-ladoa\.mjs'|import\('\.\/move-to-ladoa/, `${f} doesn't load the move script`);
  assert.doesNotMatch(fs.readFileSync(path.join(sidecar, 'move-to-ladoa.mjs'), 'utf8'), /secret-delete/, 'the move script deletes no entry');
}
console.log('the keychain: passed');
