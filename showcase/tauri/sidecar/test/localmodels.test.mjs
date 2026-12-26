// Round 3, item 3, step 2 (feature 48, the third part): a local model written out in full (local.mjs fullModelWhy,
// localserver.mjs modelOf, weightsOf, filesProblem, startProblems, serverCommand; modelserver.mjs), and its rating
// (rating.mjs), with a fake model cache and a stand-in model server. No model, no download. Run: node test/localmodels.test.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fullModelWhy, isFullModel } from '../local.mjs';
import { MODELS, TESTED, filesProblem, modelLabel, modelOf, serverCommand, snapshotDir, startProblems, weightsOf } from '../localserver.mjs';
import { createModelServer } from '../modelserver.mjs';
import { GEMMA, RATE_SETS, RATE_TASKS, heldLine, rate, rateAsk, rateKey, ratedLine, ratingsFrom, withRating } from '../rating.mjs';
import { SETS } from '../bench/local/sets.mjs';
import { loadSettings } from '../pi.mjs';
import { startFakeLocal } from './fakelocal.mjs';
import { changeSettings, currentSettings, placesIn, readSettings, settingsFileOf, writeSettings, writeSettingsText } from './settingsfiles.mjs'; // round 3, item 4: the 8 settings files

const REV = 'a'.repeat(40), DREV = 'b'.repeat(40), H1 = '1'.repeat(64), H2 = '2'.repeat(64), H3 = '3'.repeat(64);
const full = { repo: 'mlx-community/Qwen3-4B-4bit', revision: REV, sha256: H1 };

// ---- the form: repo, revision, sha256 (left out until pinned), draft (null, or a pin with blockSize)
assert.equal(fullModelWhy(full), ''); assert.ok(isFullModel(full));
assert.equal(fullModelWhy({ repo: full.repo, revision: REV }), '', 'sha256 may be left out until he pins it');
assert.equal(fullModelWhy({ ...full, draft: null }), '');
assert.equal(fullModelWhy({ ...full, draft: { repo: 'mlx-community/Qwen3-draft', revision: DREV, sha256: H2, blockSize: 4 } }), '');
assert.match(fullModelWhy({ ...full, repo: 'qwen' }), /"repo" should be the model's repository/);
assert.match(fullModelWhy({ ...full, repo: '../x/y' }), /"repo"/);
assert.match(fullModelWhy({ ...full, revision: 'main' }), /"revision" should be the 40-character commit id/);
assert.match(fullModelWhy({ ...full, sha256: 'ABC' }), /"sha256" should be 64 characters/);
assert.match(fullModelWhy({ ...full, url: 'https://x' }), /has "url", which it doesn't take/);
assert.match(fullModelWhy({ ...full, draft: { repo: 'a/b', revision: DREV, blockSize: 9 } }), /local\.start\.model\.draft's "blockSize"/);
assert.match(fullModelWhy({ ...full, draft: { repo: 'a/b', revision: DREV, draft: null } }), /draft has "draft"/);
assert.ok(!isFullModel('e4b') && !isFullModel([full]) && !isFullModel(null));

// ---- settings/models.json takes it; a wrong one is said with why, and E4B is used, as for any wrong local.start part
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'localmodels-')));
loadSettings(dir);
const settingsFile = settingsFileOf(dir, 'models'), written = currentSettings(dir);
const settingsWith = (model) => { const d = JSON.parse(JSON.stringify(written)); d.local.start.model = model; writeSettings(dir, d); return loadSettings(dir); };
{
  assert.deepEqual(settingsWith(full).local.start.model, full);
  assert.throws(() => settingsWith({ ...full, revision: 'main' }), (e) => e.problem?.wrong?.[0]?.name === 'local.start.model' && /or a model written out in full: \{ "repo": "<owner>\/<name>", "revision": "<40-character commit>", "sha256": "<64 characters>" \}, with "draft" if it has a drafter/.test(e.message), 'a wrong one refuses requests until it is fixed (local.start protects)');
  settingsWith('e4b');
}

// ---- modelOf: the key a rating is kept under, the label shown and logged
assert.deepEqual(modelOf('e4b'), { key: 'e4b', label: 'Gemma 4 E4B', pin: MODELS.e4b, draft: modelOf('e4b').draft, full: false });
assert.equal(modelOf('e2b').draft, null);
assert.equal(modelOf('e2b').label, 'Gemma 4 E2B'); // the owner, 2026-12-09: "Gemma 4 E4B" and "Gemma 4 E2B"
const o = modelOf({ ...full, draft: { repo: 'mlx-community/Qwen3-draft', revision: DREV, sha256: H2 } });
assert.equal(o.key, `${full.repo}@${REV}#${H1}`); assert.equal(o.label, 'Qwen3-4B-4bit'); assert.ok(o.full);
assert.deepEqual([o.pin.repo, o.pin.revision, o.pin.weights, o.draft.blockSize], [full.repo, REV, H1, 4]);
assert.equal(modelOf({ repo: full.repo, revision: REV }).key, `${full.repo}@${REV}#`, 'not pinned: another key, never rated as the pinned one');
assert.equal(modelLabel('e4b'), 'e4b'); assert.equal(modelLabel(full), 'Qwen3-4B-4bit'); assert.equal(modelOf('x'), null); assert.equal(modelOf({ repo: 'x' }), null);

// ---- the files: the weights' hash is their blob's name; several files: the hash of their lines; never downloaded
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'localmodels-home-')));
const repoDir = (pin) => path.join(home, '.cache', 'huggingface', 'hub', `models--${pin.repo.replace('/', '--')}`);
function put(pin, files, { config = true, copy = false } = {}) {
  fs.rmSync(repoDir(pin), { recursive: true, force: true });
  const snap = snapshotDir(home, pin); fs.mkdirSync(snap, { recursive: true }); fs.mkdirSync(path.join(repoDir(pin), 'blobs'), { recursive: true });
  if (config) fs.writeFileSync(path.join(snap, 'config.json'), '{}');
  for (const [f, blob] of Object.entries(files)) {
    if (f.endsWith('.json')) { fs.writeFileSync(path.join(snap, f), blob); continue; }
    fs.writeFileSync(path.join(repoDir(pin), 'blobs', blob), 'w');
    if (copy) fs.copyFileSync(path.join(repoDir(pin), 'blobs', blob), path.join(snap, f)); else fs.symlinkSync(`../../blobs/${blob}`, path.join(snap, f));
  }
}
const pin = modelOf(full).pin;
assert.match(filesProblem(home, pin), new RegExp(`^mlx-community/Qwen3-4B-4bit at revision aaaaaaa is not on this Mac \\(config\\.json is missing\\): it would be in ~/\\.cache/huggingface/hub/models--mlx-community--Qwen3-4B-4bit/snapshots/${REV}\\. Ladoa doesn't download models\\.$`));
put(pin, {});
assert.match(filesProblem(home, pin), /model\.safetensors is missing/);
put(pin, { 'model.safetensors': H1 });
assert.deepEqual(weightsOf(home, pin), { files: ['config.json', 'model.safetensors'], hash: H1 });
assert.equal(filesProblem(home, pin), '');
put(pin, { 'model.safetensors': H3 });
assert.match(filesProblem(home, pin), /^The weights of mlx-community\/Qwen3-4B-4bit on this Mac are not the pinned ones \(revision aaaaaaa\)\.$/, 'another file: not the pinned one, and no hash given');
const unpinned = modelOf({ repo: full.repo, revision: REV }).pin;
assert.equal(filesProblem(home, unpinned), `mlx-community/Qwen3-4B-4bit isn't pinned yet. Its weights on this Mac have the hash ${H3}: if this is the model you mean, add "sha256": "${H3}" to local.start.model in settings/models.json.`);
put(pin, { 'model.safetensors': H1 }, { copy: true });
assert.match(filesProblem(home, pin), /aren't in the model cache's form \(model\.safetensors isn't a link to its blob\)/);
put(pin, { 'model.safetensors.index.json': JSON.stringify({ weight_map: { a: 'model-00002-of-00002.safetensors', b: 'model-00001-of-00002.safetensors', c: 'model-00001-of-00002.safetensors' } }), 'model-00001-of-00002.safetensors': H1, 'model-00002-of-00002.safetensors': H2 });
const two = createHash('sha256').update(`model-00001-of-00002.safetensors ${H1}\nmodel-00002-of-00002.safetensors ${H2}\n`).digest('hex');
assert.deepEqual(weightsOf(home, pin), { files: ['config.json', 'model-00001-of-00002.safetensors', 'model-00002-of-00002.safetensors'], hash: two }, 'in several files: one hash, of their lines in name order');
assert.match(filesProblem(home, unpinned), new RegExp(two));
put(pin, { 'model.safetensors.index.json': JSON.stringify({ weight_map: { a: '../../x.safetensors' } }) });
assert.match(filesProblem(home, pin), /lists no weights Ladoa can check/);
put(pin, { 'model.safetensors': H1 });

// ---- before the start: the version, the files, a drafter he named (not pinned: it stops, as the model would)
const env = path.join(home, 'env'), python = path.join(env, 'bin', 'python');
fs.mkdirSync(path.dirname(python), { recursive: true }); fs.writeFileSync(python, '');
for (const [pkg, v] of Object.entries(TESTED)) { const d = path.join(env, 'lib', 'python3.10', 'site-packages', `${pkg}-${v}.dist-info`); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'METADATA'), `Name: ${pkg}\nVersion: ${v}\n`); }
assert.deepEqual(startProblems({ python, home, model: full }), { problems: [], notes: [], draft: false }, 'no drafter given: none, and nothing to say');
assert.deepEqual(startProblems({ python, home, model: { repo: full.repo, revision: REV } }).problems, [filesProblem(home, unpinned)], 'not pinned: not started');
const withDraft = { ...full, draft: { repo: 'mlx-community/Qwen3-draft', revision: DREV } };
assert.match(startProblems({ python, home, model: withDraft }).problems[0], /Qwen3-draft at revision bbbbbbb is not on this Mac/);
put(modelOf(withDraft).draft, { 'model.safetensors': H2 });
assert.match(startProblems({ python, home, model: withDraft }).problems[0], new RegExp(`Qwen3-draft isn't pinned yet\\. Its weights on this Mac have the hash ${H2}: if this is the model you mean, add "sha256": "${H2}" to local\\.start\\.model\\.draft`));
const drafted = { ...full, draft: { repo: 'mlx-community/Qwen3-draft', revision: DREV, sha256: H2, blockSize: 3 } };
assert.deepEqual(startProblems({ python, home, model: drafted }), { problems: [], notes: [], draft: true });
assert.deepEqual(startProblems({ python, home, model: drafted, draft: false }), { problems: [], notes: [], draft: false }, 'local.start.draft false: none');
assert.deepEqual(startProblems({ python, home, model: { repo: 'x' } }).problems, ['local.start.model can\'t be used.']);
{
  const c = serverCommand({ python, home, model: drafted, port: 8099 });
  assert.deepEqual(c.args.slice(0, 10), ['-m', 'mlx_vlm.server', '--host', '127.0.0.1', '--port', '8099', '--model', snapshotDir(home, pin), '--log-level', 'WARNING']);
  assert.deepEqual(c.args.slice(10), ['--draft-model', snapshotDir(home, modelOf(drafted).draft), '--draft-kind', 'mtp', '--draft-block-size', '3']);
  assert.equal(serverCommand({ python, home, model: full, draft: false, port: 8099 }).args.length, 10);
  assert.throws(() => serverCommand({ python, home, model: { repo: 'x' }, port: 8099 }), /No such model/);
}
// modelserver: the same checks and the same sandbox, with the full one's folders
{
  const spawned = [], logs = [];
  const local = { address: 'http://127.0.0.1:8080/v1', start: { python, model: full, port: 8080, draft: true, waitSeconds: 10, sleepAfterMinutes: 0 } };
  const server = createModelServer({ settings: () => ({ local }), home, sandboxExec: '/usr/bin/sandbox-exec', spawnImpl: (cmd, args) => { spawned.push(args); const c = new EventEmitter(); c.kill = () => {}; return c; }, log: (k, d) => logs.push([k, d]), probeImpl: async () => (spawned.length ? ['m'] : null), busyImpl: async () => false, startSeconds: 2 });
  assert.equal(await server.ensure(), '');
  assert.ok(spawned[0][1].includes(`(subpath "${snapshotDir(home, pin)}")`), 'the sandbox reads the full one\'s folder');
  assert.equal(spawned[0][2 + 8], snapshotDir(home, pin));
  assert.deepEqual(logs.find((l) => l[0] === 'model_server_start')[1], { model: 'Qwen3-4B-4bit', draft: false, port: 8080 });
  server.stop();
}

// ---- the rating: the phrase, the key, held until rated, kept in state.json
assert.ok(rateAsk('rate the local model') && rateAsk('Rate the local model, please.') && !rateAsk('rate the local model and the other one'));
assert.deepEqual(RATE_SETS, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'N', 'Y', 'W']);
assert.equal(RATE_SETS.reduce((a, s) => a + SETS[s].length, 0), 87);
assert.deepEqual([RATE_TASKS, GEMMA.right, GEMMA.of], [27, 26, 27], 'the tasks a model is asked in: when code takes one over, the rating is measured again');
const own = { address: 'http://127.0.0.1:8080/v1', start: { python, port: 8080, model: full } };
assert.equal(rateKey(own, true), modelOf(full).key); assert.equal(rateKey({ ...own, start: { ...own.start, model: 'e4b' } }, true), 'e4b');
assert.equal(rateKey(own, false, 'qwen'), 'served:qwen'); assert.equal(rateKey(own, false, ''), null);
assert.equal(heldLine(own, true, {}), 'The local model (Qwen3-4B-4bit) isn\'t rated yet, so nothing was sent to it. Say "rate the local model" first.');
assert.equal(heldLine(own, true, { [modelOf(full).key]: { right: 70, of: 87 } }), '', 'rated: used');
assert.equal(heldLine({ ...own, start: { ...own.start, model: 'e4b' } }, true, {}), '', 'Gemma: as before');
assert.equal(heldLine(own, false, {}), '', 'a server Ladoa doesn\'t start: as before');
assert.equal(heldLine({ ...own, start: { ...own.start, model: { ...full, sha256: H3 } } }, true, { [modelOf(full).key]: { right: 70, of: 87 } }), 'The local model (Qwen3-4B-4bit) isn\'t rated yet, so nothing was sent to it. Say "rate the local model" first.', 'another hash: another model, not rated');
assert.deepEqual(ratingsFrom({ models: { ratings: { a: { right: 3, of: 87 }, b: { right: 90, of: 87 }, c: 'x' } } }), { a: { right: 3, of: 87 } });
assert.deepEqual(ratingsFrom({}), {});
let many = {}; for (let i = 0; i < 25; i++) many = withRating(many, `k${i}`, { right: 1, of: 87, at: `2026-12-${String(i + 1).padStart(2, '0')}` });
assert.equal(Object.keys(many).length, 20); assert.ok(many.k24 && !many.k0, 'the newest twenty');
assert.equal(ratedLine('Qwen3-4B-4bit', { right: 71, of: 87 }), 'Rated: Qwen3-4B-4bit got 71 of 87 of the made-up tasks right. Gemma 4 E4B, which Ladoa ships with, got 26 of 27.');
{
  const fake = await startFakeLocal({ model: 'qwen-standin' }), seen = [];
  try {
    const r = await rate({ address: fake.address, fetchImpl: (u, i) => { seen.push(String(u)); return fetch(u, i); } });
    assert.equal(r.model, 'qwen-standin'); assert.equal(r.of, RATE_TASKS); assert.ok(r.right >= 0 && r.right < r.of);
    assert.deepEqual([Object.values(r.bySet).reduce((n, [, of]) => n + of, 0), Object.keys(r.bySet).every((s) => RATE_SETS.includes(s))], [RATE_TASKS, true]);
    assert.ok(fake.requests.length >= RATE_TASKS, 'the model was asked');
    assert.ok(seen.every((u) => u.startsWith(fake.address)), 'every request through the fetch given, to the address');
    const stop = new AbortController(); stop.abort();
    await assert.rejects(rate({ address: fake.address, fetchImpl: fetch, signal: stop.signal }), (e) => e.name === 'AbortError');
  } finally { await fake.close(); }
}
fs.rmSync(home, { recursive: true, force: true }); fs.rmSync(dir, { recursive: true, force: true });
console.log('local models in full, and the rating: passed');
