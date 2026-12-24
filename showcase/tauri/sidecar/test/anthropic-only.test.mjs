// The owner, 2026-11-28 15:33: Ladoa talks to Anthropic and to the local model only, enforced in the sidecar, and the
// other providers' code is deleted. Run: npm test.
//   1. No other provider's name in anything the app is built from (the files no-cloud-voice reads): every provider
//      gg-core knows but Anthropic, by id, by the words of its label and by its models' names, and a fixed list of
//      other AI makers. Each exception is listed below with why it stays, and the test fails if one is no longer there,
//      so the list can't quietly grow or go stale.
//      "Google" alone isn't looked for: in this app it names a browser (Google Chrome), a website the model may open
//      and a search verb, not the provider; its AI service is looked for by name (Gemini, googleapis, AI Studio).
//      Gemma, the local model, is Google's, and allowed.
//   2. providers.mjs: one provider, its models only, the default, the credential's address, the guide's two cards; the
//      refusal is a fixed list (ALLOWED, the owner 16:15), and a third entry adds only what it names (makeGate).
//   3. The sidecar's gate, by its source: every way in to a sign-in, a key or a model goes through it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTH_PROVIDERS, getModelsForProvider } from '@kenkaiiii/gg-core';
import { ALLOWED, DEFAULT_MODEL, KEY_LINK, LABEL, PROVIDER, REFUSED, addressAllowed, gate, isModel, keyCards, makeGate, pickModel, signInCards } from '../providers.mjs';
import { SAFE, checkLink } from '../safety.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const sidecar = path.join(here, '..'), showcase = path.join(sidecar, '..', '..'), shell = path.join(sidecar, '..', 'src-tauri');
const walk = (dir, keep) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walk(p, keep) : keep(p) ? [p] : [];
});
const TEXT = /\.(m?js|html|css|json|py|sh|rs|swift|plist|entitlements|toml)$/;
const shipped = [
  path.join(showcase, 'desktop.html'),
  ...['ladoa', 'onboarding', 'mission'].flatMap((d) => walk(path.join(showcase, d), (p) => TEXT.test(p))),
  ...fs.readdirSync(sidecar).filter((f) => /\.mjs$|^kokoro_server\.py$|^bundle\.sh$|^package\.json$/.test(f)).map((f) => path.join(sidecar, f)),
  ...['src', 'hands', 'voice', 'shared'].flatMap((d) => walk(path.join(shell, d), (p) => TEXT.test(p))),
  ...['tauri.conf.json', 'tauri.macos.conf.json', 'Info.plist', 'Ladoa.entitlements', 'Cargo.toml', 'build.rs'].map((f) => path.join(shell, f)),
];
assert.ok(shipped.length > 80, `the files the app is made from (${shipped.length})`);
for (const f of ['sidekick.mjs', 'providers.mjs', 'pi.mjs', 'safety.mjs']) assert.ok(shipped.includes(path.join(sidecar, f)), f);
assert.ok(shipped.includes(path.join(showcase, 'mission', 'mission.js')) && shipped.includes(path.join(showcase, 'onboarding', 'onboarding.js')));
assert.ok(!fs.existsSync(path.join(showcase, 'panel')), 'the old panel is deleted (feature 21, part b)');

// ---- 1. the names
const others = AUTH_PROVIDERS.filter((p) => p.value !== PROVIDER);
assert.ok(others.length >= 11, 'gg-core still knows the other providers (so this test still has their names)');
const words = new Set(['openai', 'chatgpt', 'gpt', 'codex', 'gemini', 'googleapis', 'ai studio', 'aistudio', 'grok', 'kimi', 'moonshot',
  'zhipu', 'z.ai', 'glm', 'minimax', 'mimo', 'xiaomi', 'deepseek', 'sakana', 'fugu', 'openrouter', 'hugging face', 'huggingface',
  'mistral', 'groq', 'ollama', 'llama', 'qwen', 'cohere', 'perplexity', 'xai', 'x.ai']);
for (const p of others) {
  words.add(p.value.toLowerCase());
  for (const w of p.label.toLowerCase().split(/[()\s]+/).filter((x) => x.length > 2)) words.add(w);
  for (const m of getModelsForProvider(p.value)) words.add(m.id.toLowerCase().split(/[-/.]/)[0]);
}
for (const w of ['claude', 'anthropic', 'gemma', 'google', 'face', 'hugging']) words.delete(w); // Anthropic's, the local model's; Google: see above; the two halves of "hugging face" are looked for together
const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NAME = new RegExp(`(?<![a-z0-9])(?:${[...words].sort((a, b) => b.length - a.length).map(esc).join('|')})(?![a-z])`, 'i');
for (const w of ['openai', 'gpt', 'gemini', 'grok', 'kimi', 'glm', 'deepseek', 'qwen', 'huggingface', 'hugging face']) assert.ok(NAME.test(w), `${w} is looked for`);
for (const w of ['Claude', 'Anthropic', 'Gemma 4', 'Google Chrome', 'gptx', 'glimmer', 'kimono']) assert.ok(!NAME.test(w), `${w} is not`);

// The exceptions: where a name stays because it protects something or names something that isn't a provider.
const EXCEPT = {
  // A blocked command: macOS's gpt edits disk partitions.
  'tauri/sidecar/safety.mjs': [/gpt: 'edits disk partitions'/g],
  // pi's watch: commands that reach the network or publish (a model download, an upload, a model pulled or pushed).
  'tauri/sidecar/piwatch.mjs': [/'hf, huggingface-cli: download, upload, login', 'ollama pull, push'/g, /'hf, huggingface-cli upload'/g, /\['hf', 'huggingface-cli'\]/g, /prog === 'ollama'/g],
  // pi's sandbox: the model cache it may use, and the access tokens in it that pi may never read.
  // Round 4, E6d: pi's own word for a compatible endpoint, in the model list Ladoa writes for a private run. It
  // names no provider Ladoa talks to: the run reaches one loopback address and nothing else (the sandbox).
  'tauri/sidecar/pi.mjs': [/api: 'openai-completions'/g, /'~\/\.cache\/huggingface', /g, /\['literal', `\$\{h\}\/\.cache\/huggingface\/token`\], \['subpath', `\$\{h\}\/\.cache\/huggingface\/stored_tokens`\]/g],
  // The local model's files and the natural voice's model, read from the model cache on this Mac (never downloaded).
  'tauri/sidecar/localserver.mjs': [/path\.join\(home, '\.cache', 'huggingface', 'hub', /g],
  'tauri/sidecar/kokorovoice.mjs': [/path\.join\(home, '\.cache', 'huggingface', 'hub'\)/g],
  // Round 5, T4: the model cache named as a place (the list of places, the setup that checks it and downloads nothing,
  // the uninstall that never touches it). No provider: the files are read on this Mac.
  'tauri/sidecar/paths.mjs': [/\{ place: '~\/\.cache\/huggingface\/hub'/g, /match: \['~\/\.cache\/huggingface'\]/g],
  'tauri/sidecar/setup.mjs': [/The model files, in ~\/\.cache\/huggingface\/hub \(the setup downloads none\)/g],
  'tauri/sidecar/uninstall.mjs': [/'~\/\.cache\/huggingface\/hub \(the models; shared with your other tools\)'/g],
  // Windows and Linux only (never on macOS): the speech-recognition model, pinned by commit and checked by SHA-256.
  'tauri/sidecar/voicemodel.mjs': [/huggingface\.co\/istupakov\/parakeet-tdt-0\.6b-v3-onnx/g],
  // A package gg-core depends on: pinned, kept out of the bundle and never loaded.
  'tauri/sidecar/package.json': [/"@huggingface\/transformers": "4\.3\.2"/g],
  // The bundle: the openai library swapped for a stub that throws (the owner, 2026-11-28 17:53).
  'tauri/sidecar/bundle.sh': [/--external:@huggingface\/transformers/g, /# The openai library is replaced by a stub that throws \(stubs\/openai\.mjs\)/g, /--alias:openai=\.\/stubs\/openai\.mjs/g],
  // The shell clears these variables before starting the sidecar (and its Rust test checks it): the OpenAI library is
  // still inside gg-ai (in the bundle), and they could steer it. Clearing them protects.
  'tauri/src-tauri/src/sidecar.rs': [/Anthropic and OpenAI libraries read\./g, /u\.starts_with\("OPENAI_"\)/g, /"OPENAI_(?:BASE_URL|API_KEY|LOG|ORG_ID)"/g, /"OPENAI_"/g],
};
const found = [];
for (const f of shipped) {
  const rel = path.relative(showcase, f);
  let text = fs.readFileSync(f, 'utf8');
  for (const re of EXCEPT[rel] ?? []) {
    const before = text;
    text = text.replace(re, '');
    assert.notEqual(text, before, `${rel}: the exception ${re} is no longer there; take it off the list`);
  }
  text.split('\n').forEach((line, i) => { if (NAME.test(line)) found.push(`${rel}:${i + 1}: ${line.trim().slice(0, 140)}`); });
}
for (const rel of Object.keys(EXCEPT)) assert.ok(shipped.includes(path.join(showcase, rel)), `${rel} is one of the files read`);
assert.deepEqual(found, [], 'no other provider\'s name in anything the app is built from');

// ---- 2. providers.mjs
assert.equal(PROVIDER, 'anthropic'); assert.equal(LABEL, 'Anthropic');
assert.ok(gate.isProvider('anthropic'));
for (const p of [...others.map((x) => x.value), 'Anthropic', 'anthropic ', '', null, undefined, 'claude-code', 'local']) assert.ok(!gate.isProvider(p), `${p} is not the provider`);
const models = getModelsForProvider(PROVIDER);
assert.ok(isModel(DEFAULT_MODEL, models), 'the default is one of Anthropic\'s models');
for (const p of others) for (const m of getModelsForProvider(p.value)) assert.ok(!isModel(m.id, models), `${m.id} (${p.value}) is refused`);
assert.ok(!isModel('claude-made-up', models) && !isModel(null, models));
const all = (id) => true, none = () => false;
assert.equal(pickModel('claude-opus-5-5', models, all), 'claude-opus-5-5', 'a saved Anthropic model is kept');
assert.equal(pickModel(getModelsForProvider(others[0].value)[0].id, models, all), DEFAULT_MODEL, 'another provider\'s becomes the default');
assert.equal(pickModel(null, models, all), DEFAULT_MODEL);
assert.equal(pickModel('claude-opus-5-5', models, none), null, 'not signed in: none');
assert.equal(pickModel(null, models, (id) => id === 'claude-sonnet-5-5'), 'claude-sonnet-5-5', 'the first that can run when the default can\'t');
for (const ok of [undefined, null, '', 'https://api.anthropic.com', 'https://api.anthropic.com/', 'https://api.anthropic.com/v1', 'http://127.0.0.1:8080', 'http://127.0.0.1:54321/']) assert.ok(addressAllowed(ok), `${ok} may be used`);
for (const bad of ['https://api.openai.com/v1', 'https://openrouter.ai/api/v1', 'http://api.anthropic.com', 'https://api.anthropic.com.evil.example', 'https://api.anthropic.com:8443',
  'https://user:pw@api.anthropic.com', 'http://localhost:8080', 'http://127.0.0.1', 'http://127.0.0.2:8080', 'https://127.0.0.1:8080', 'http://[::1]:8080', 'http://0.0.0.0:80', 'file:///etc/passwd', 'not a url', 42]) {
  assert.ok(!addressAllowed(bad), `${bad} is refused`);
}
assert.deepEqual(signInCards(true), [{ id: 'anthropic', name: 'Claude', company: 'Anthropic', connected: true }]);
const keys = keyCards(false);
assert.equal(keys.length, 1); assert.equal(keys[0].id, 'anthropic'); assert.equal(keys[0].link, KEY_LINK);
assert.equal(checkLink(KEY_LINK).level, SAFE, 'the key link passes open_link');
assert.match(REFUSED, /Anthropic and Venice only/);
const prov = fs.readFileSync(path.join(sidecar, 'providers.mjs'), 'utf8');
assert.deepEqual(prov.match(/https:\/\/[^'\s]+/g), ['https://api.anthropic.com', 'https://platform.claude.com/settings/keys', 'https://api.venice.ai', 'https://venice.ai/settings/api'], 'four web addresses: Anthropic\'s API and its key page, Venice\'s (round 3, item 3, step 4)');

// ---- 2b. the fixed list (the owner, 2026-11-28 16:15)
assert.deepEqual(ALLOWED.map((e) => e.id), ['anthropic', 'venice'], 'two entries: Anthropic, and Venice (round 3, item 3, step 4; the owner\'s yes to guarantee 12, 2026-12-06)');
// Venice: a key only, its one address, no loopback, off unless venice.use is true (the network guard), no card in the guide
const ven = ALLOWED[1];
assert.deepEqual({ ways: ven.ways, origins: ven.origins, loopback: ven.loopback, setting: ven.setting }, { ways: ['key'], origins: ['https://api.venice.ai'], loopback: false, setting: 'venice.use' });
assert.ok(gate.allows('venice', 'key') && !gate.allows('venice', 'sign-in'), 'Venice: a key, no sign-in');
assert.deepEqual(['https://api.venice.ai', 'https://api.venice.ai/api/v1', 'http://127.0.0.1:8080', 'https://api.anthropic.com', 'https://api.venice.ai:8443', 'http://api.venice.ai'].filter((a) => gate.addressAllowed('venice', a)), ['https://api.venice.ai', 'https://api.venice.ai/api/v1'], 'Venice: its own address only, no loopback');
assert.ok(!gate.addressAllowed('anthropic', 'https://api.venice.ai'), 'Venice\'s address isn\'t Anthropic\'s');
assert.ok(!gate.allowsModel('venice', 'claude-opus-5-5', getModelsForProvider) && !gate.allowsModel('anthropic', 'venice:x', getModelsForProvider), 'neither takes the other\'s models');
const frozen = (v) => !v || typeof v !== 'object' || (Object.isFrozen(v) && Object.values(v).every(frozen));
assert.ok(frozen(ALLOWED), 'the list and every entry are frozen');
assert.throws(() => ALLOWED.push({ id: 'x' })); assert.throws(() => { ALLOWED[0].origins.push('https://example.com'); });
assert.equal(ALLOWED.length, 2); assert.deepEqual(ALLOWED[0].origins, ['https://api.anthropic.com']);
const WAYS_ = ['sign-in', 'key', 'any', '', null];
const PROBES = [...others.map((x) => x.value), 'anthropic', 'Anthropic', 'anthropic ', '', null, undefined, 42, 'claude-code', 'local', 'third', '__proto__', 'constructor', 'toString'];
for (const id of PROBES) for (const w of WAYS_) assert.equal(gate.allows(id, w), id === 'anthropic' && (w === 'sign-in' || w === 'key'), `allows(${id}, ${w})`);
const ggModels = (id) => getModelsForProvider(id);
assert.ok(gate.allowsModel('anthropic', 'claude-opus-5-5', ggModels));
for (const id of PROBES) for (const p of others) for (const m of getModelsForProvider(p.value)) assert.ok(!gate.allowsModel(id, m.id, ggModels), `${m.id} refused under ${id}`);
for (const id of PROBES.filter((x) => x !== 'anthropic')) assert.ok(!gate.allowsModel(id, 'claude-opus-5-5', ggModels), `a Claude model refused under ${id}`);
for (const id of PROBES.filter((x) => x !== 'anthropic')) assert.ok(!gate.addressAllowed(id, undefined), `no credential for ${id}`);
// makeGate refuses an entry that names anything wider than itself.
const good = { id: 'third', label: 'Third', ways: ['key'], origins: ['https://api.third.example'], loopback: false, defaultModel: 'third-model' };
for (const [what, bad] of [['an empty list', []], ['a repeated id', [ALLOWED[0], { ...ALLOWED[0] }]], ['a capital in the id', [{ ...good, id: 'Third' }]],
  ['another way in', [{ ...good, ways: ['key', 'any'] }]], ['no way in', [{ ...good, ways: [] }]], ['a plain-http origin', [{ ...good, origins: ['http://api.third.example'] }]],
  ['an origin with a path', [{ ...good, origins: ['https://api.third.example/v1'] }]], ['an origin with a port', [{ ...good, origins: ['https://api.third.example:8443'] }]],
  ['a wildcard origin', [{ ...good, origins: ['https://*.third.example'] }]], ['an origin with a login', [{ ...good, origins: ['https://u:p@api.third.example'] }]],
  ['no word on loopback', [{ ...good, loopback: undefined }]], ['no label', [{ ...good, label: '' }]], ['not a list', good]]) {
  assert.throws(() => makeGate(bad), /providers:/, `makeGate refuses ${what}`);
}
// A third entry adds exactly what it names: every answer about anything else is unchanged.
const g3 = makeGate([...ALLOWED, good]);
const models3 = (id) => (id === 'third' ? [{ id: 'third-model', provider: 'third' }] : getModelsForProvider(id));
const ADDRS = [undefined, '', 'https://api.anthropic.com', 'https://api.anthropic.com/v1', 'http://127.0.0.1:8080', 'https://api.third.example', 'https://api.third.example/v1',
  'http://api.third.example', 'https://api.third.example:8443', 'https://api.openai.com/v1', 'http://localhost:8080', 'not a url'];
const MODELS = ['claude-opus-5-5', 'claude-haiku-5-5', 'third-model', 'claude-made-up', ...others.flatMap((p) => getModelsForProvider(p.value).slice(0, 2).map((m) => m.id))];
for (const id of PROBES.filter((x) => x !== 'third')) {
  for (const w of WAYS_) assert.equal(g3.allows(id, w), gate.allows(id, w), `allows(${id}, ${w}) unchanged`);
  for (const m of MODELS) assert.equal(g3.allowsModel(id, m, models3), gate.allowsModel(id, m, ggModels), `allowsModel(${id}, ${m}) unchanged`);
  for (const a of ADDRS) assert.equal(g3.addressAllowed(id, a), gate.addressAllowed(id, a), `addressAllowed(${id}, ${a}) unchanged`);
}
assert.ok(!g3.addressAllowed('anthropic', 'https://api.third.example'), 'the third\'s address isn\'t Anthropic\'s');
assert.ok(g3.allows('third', 'key') && !g3.allows('third', 'sign-in'), 'the third: a key, no sign-in');
assert.deepEqual(MODELS.filter((m) => g3.allowsModel('third', m, models3)), ['third-model'], 'the third: its own model only');
assert.deepEqual(ADDRS.filter((a) => g3.addressAllowed('third', a)), [undefined, '', 'https://api.third.example', 'https://api.third.example/v1'], 'the third: its own address only, no loopback');
assert.equal(g3.refused, 'Ladoa works with Anthropic, Venice and Third only, so I didn\'t do that.');
assert.equal(REFUSED, 'Ladoa works with Anthropic and Venice only, so I didn\'t do that.');

// ---- 3. the gate, by its source
const side = fs.readFileSync(path.join(sidecar, 'sidekick.mjs'), 'utf8');
assert.doesNotMatch(side, /loginChatGPT|OPENAI_CHATGPT_KEY|MENU_PROVIDERS|GUIDE_PROVIDERS|PROVIDER_LABELS|AUTH_PROVIDERS|WEB_SEARCH|\bFAST\b|dualAuthProvider|storageKeyProvider|getDefaultModel|keyKinds|accountId|config\.provider/,
  'the other providers\' code is gone: the ChatGPT sign-in, the lists, the fast models, the key kinds, the plan\'s account id, the saved provider');
assert.match(side, /function oauthLogin\(provider, via, id = [^\n]*\{ return netguard\.withRoute\('sign-in', \(\) => oauthLoginRun\(provider, via, id\)\); \}\nasync function oauthLoginRun\(provider, via, id\) \{\n  if \(!gate\.allows\(provider, 'sign-in'\)\) return refuseOther\(via, 'sign-in', id\);\n  if \(holdClaude\('sign-in'\)\) \{[^\n]*\n  cancelLogin\(\);/, 'a sign-in is refused before anything else; then held while the local model is chosen');
assert.match(side, /function apiKeyLogin\(id, given, via\) \{ return netguard\.withRoute\('sign-in', \(\) => apiKeyLoginRun\(id, given, via\)\); \}\nasync function apiKeyLoginRun\(id, given, via\) \{\n  if \(!gate\.allows\(id, 'key'\)\) return refuseOther\(via, 'key', id\);\n  if \(gate\.entry\(id\)\.setting\) return veniceKeyBox\(given, via\);[^\n]*\n  const key = /, 'a key is refused before it is asked for or stored; Venice\'s goes to the Keychain, never to auth.json');
assert.match(side, /await auth\.setCredentials\(gate\.entry\(id\)\.id, \{ accessToken: key\.trim\(\), refreshToken: '', expiresAt: [^,]+ \}\);/, 'a key is stored under the list\'s entry, with no address of its own');
assert.equal((side.match(/auth\.setCredentials\(/g) ?? []).length, 1, 'nothing else stores a credential');
assert.match(side, /if \(!gate\.allowsModel\(p, model, getModelsForProvider\)\) return refuseOther\('menu', 'model'\);\n    const line = chooseModel\(model, 'menu'\);/, 'a model is refused unless it is one of a listed provider\'s own');
// round 3, item 3, step 1: every choice (the menu, Mission Control, the phrases) goes through chooseModel, which checks the gate too
assert.match(side, /if \(isClaude\(entry\) && !gate\.allowsModel\(PROVIDER, entry, getModelsForProvider\)\) \{ refuseOther\(/);
assert.match(side, /else if \(id\.startsWith\('login:'\)\) oauthLogin\(id\.slice\(6\), 'menu'\);\n  else if \(id\.startsWith\('key:'\)\) apiKeyLogin\(id\.slice\(4\), undefined, 'menu'\);/);
assert.match(side, /m\.type === 'ob_login'\) oauthLogin\(String\(m\.provider \?\? ''\), 'guide', /);
assert.match(side, /m\.type === 'ob_apikey'\) apiKeyLogin\(String\(m\.provider \?\? ''\), String\(m\.key \?\? ''\), 'guide'\)/);
assert.doesNotMatch(side, /panel_key|panel_open|panelState|panelNote/, 'the panel and its key form are gone: a key is added in the setup guide (feature 21, part b)');
assert.match(side, /if \(!addressAllowed\(c\?\.baseUrl\)\) \{/, 'a credential with another address is refused');
assert.equal((side.match(/auth\.resolveCredentials\(/g) ?? []).length, 1, 'credentials are read in credsFor only');
assert.match(side, /try \{ base = \(await credsFor\(\)\)\.baseUrl; \} catch \(e\) \{ if \(e\.notAnthropic\) \{ agent = null; return e\.message; \} \}/, 'checked before every request on the API route, and said instead of sent');
assert.match(side, /provider: PROVIDER,\n    \/\/ One hour on Anthropic/, 'the chat\'s provider is the constant');
assert.match(side, /\.filter\(\(x\) => x\.provider === PROVIDER\)\) if \(await auth\.takeLegacySignIn\(PROVIDER\)/, 'only Anthropic\'s retired sign-in is removed from auth.json');
assert.match(side, /if \(config\.model != null && !isModel\(config\.model, anthropicModels\(\)\)\) \{ config\.model = null; leftProvider = true; \}/, 'a saved model of another provider\'s is not kept');
assert.doesNotMatch(side, /isProvider\(/, 'every check goes through the list\'s gate');
assert.match(side, /logLine\('provider_refused', \{ via, what \}\);/, 'the log names the route and what was asked, never the name given');

// The openai library is replaced in the bundle by a stub that throws (the owner, 2026-11-28 17:53); gg-ai's and
// gg-core's own files are left as they are.
{
  const root = sidecar;
  const bundle = fs.readFileSync(path.join(root, 'bundle.sh'), 'utf8');
  assert.match(bundle, /^\s*--alias:openai=\.\/stubs\/openai\.mjs \\$/m, 'bundle.sh swaps the openai library for the stub');
  assert.doesNotMatch(bundle, /--alias:@kenkaiiii|patch|sed -i/, 'and patches nothing of gg-ai or gg-core');
  const { default: Stub } = await import('../stubs/openai.mjs');
  assert.throws(() => new Stub({ apiKey: 'sk-test' }), /isn't in this build/);
  const ggai = fs.readFileSync(path.join(root, 'node_modules', '@kenkaiiii', 'gg-ai', 'dist', 'index.js'), 'utf8');
  assert.deepEqual(ggai.match(/^import [^\n]* from "openai(\/[^"]*)?";$/gm), ['import OpenAI from "openai";'], 'gg-ai takes only the default export, which the stub gives');
  const ours = fs.readdirSync(root).filter((f) => f.endsWith('.mjs')).filter((f) => /from ['"]openai|import\(['"]openai/.test(fs.readFileSync(path.join(root, f), 'utf8')));
  assert.deepEqual(ours, [], 'nothing of ours uses it');
}
// Round 5, T4 (Q9, Q10): the sign-in is Ladoa's own, in ~/Ladoa/sign-in, so the setup guide no longer says GG Coder's
// sign-in counts
for (const f of [path.join(showcase, 'onboarding', 'index.html'), path.join(showcase, 'onboarding', 'onboarding.js')]) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /GG Coder|already in\b/, f);
console.log('Anthropic only tests: passed');
