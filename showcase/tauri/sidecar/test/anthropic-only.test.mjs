// The owner, 2026-11-28 15:33: Roamies talks to Anthropic and to the local model only, enforced in the sidecar, and the
// other providers' code is deleted. Run: npm test.
//   1. No other provider's name in anything the app is built from (the files no-cloud-voice reads): every provider
//      gg-core knows but Anthropic, by id, by the words of its label and by its models' names, and a fixed list of
//      other AI makers. Each exception is listed below with why it stays, and the test fails if one is no longer there,
//      so the list can't quietly grow or go stale.
//      "Google" alone isn't looked for: in this app it names a browser (Google Chrome), a website the model may open
//      and a search verb, not the provider; its AI service is looked for by name (Gemini, googleapis, AI Studio).
//      Gemma, the local model, is Google's, and allowed.
//   2. providers.mjs: one provider, its models only, the default, the credential's address, the guide's two cards.
//   3. The sidecar's gate, by its source: every way in to a sign-in, a key or a model goes through it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTH_PROVIDERS, getModelsForProvider } from '@kenkaiiii/gg-core';
import { DEFAULT_MODEL, KEY_LINK, LABEL, PROVIDER, REFUSED, addressAllowed, isModel, isProvider, keyCards, pickModel, signInCards } from '../providers.mjs';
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
  ...['roamies', 'onboarding', 'panel'].flatMap((d) => walk(path.join(showcase, d), (p) => TEXT.test(p))),
  ...fs.readdirSync(sidecar).filter((f) => /\.mjs$|^kokoro_server\.py$|^bundle\.sh$|^package\.json$/.test(f)).map((f) => path.join(sidecar, f)),
  ...['src', 'hands', 'voice', 'shared'].flatMap((d) => walk(path.join(shell, d), (p) => TEXT.test(p))),
  ...['tauri.conf.json', 'tauri.macos.conf.json', 'Info.plist', 'Roamies.entitlements', 'Cargo.toml', 'build.rs'].map((f) => path.join(shell, f)),
];
assert.ok(shipped.length > 80, `the files the app is made from (${shipped.length})`);
for (const f of ['sidekick.mjs', 'providers.mjs', 'pi.mjs', 'safety.mjs']) assert.ok(shipped.includes(path.join(sidecar, f)), f);
assert.ok(shipped.includes(path.join(showcase, 'panel', 'panel.js')) && shipped.includes(path.join(showcase, 'onboarding', 'onboarding.js')));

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
  'tauri/sidecar/pi.mjs': [/'~\/\.cache\/huggingface', /g, /\['literal', `\$\{h\}\/\.cache\/huggingface\/token`\], \['subpath', `\$\{h\}\/\.cache\/huggingface\/stored_tokens`\]/g],
  // The local model's files and the natural voice's model, read from the model cache on this Mac (never downloaded).
  'tauri/sidecar/localserver.mjs': [/path\.join\(home, '\.cache', 'huggingface', 'hub', /g],
  'tauri/sidecar/kokorovoice.mjs': [/path\.join\(home, '\.cache', 'huggingface', 'hub'\)/g],
  // Windows and Linux only (never on macOS): the speech-recognition model, pinned by commit and checked by SHA-256.
  'tauri/sidecar/voicemodel.mjs': [/huggingface\.co\/istupakov\/parakeet-tdt-0\.6b-v3-onnx/g],
  // A package gg-core depends on: pinned, kept out of the bundle and never loaded.
  'tauri/sidecar/package.json': [/"@huggingface\/transformers": "4\.3\.2"/g],
  'tauri/sidecar/bundle.sh': [/--external:@huggingface\/transformers/g],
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
assert.ok(isProvider('anthropic'));
for (const p of [...others.map((x) => x.value), 'Anthropic', 'anthropic ', '', null, undefined, 'claude-code', 'local']) assert.ok(!isProvider(p), `${p} is not the provider`);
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
assert.match(REFUSED, /Anthropic only/);
const prov = fs.readFileSync(path.join(sidecar, 'providers.mjs'), 'utf8');
assert.equal((prov.match(/https:\/\//g) ?? []).length, 1, 'one web address: the key page');
assert.deepEqual(prov.match(/'[a-z0-9.-]+\.(?:com|ai|io|co|org|net)'/g), ["'api.anthropic.com'"], 'one host name: Anthropic\'s API');

// ---- 3. the gate, by its source
const side = fs.readFileSync(path.join(sidecar, 'sidekick.mjs'), 'utf8');
assert.doesNotMatch(side, /loginChatGPT|OPENAI_CHATGPT_KEY|MENU_PROVIDERS|GUIDE_PROVIDERS|PROVIDER_LABELS|AUTH_PROVIDERS|WEB_SEARCH|\bFAST\b|dualAuthProvider|storageKeyProvider|getDefaultModel|keyKinds|accountId|config\.provider/,
  'the other providers\' code is gone: the ChatGPT sign-in, the lists, the fast models, the key kinds, the plan\'s account id, the saved provider');
assert.match(side, /async function oauthLogin\(provider, via, id = [^\n]*\n  if \(!isProvider\(provider\)\) return refuseOther\(via, 'sign-in', id\);\n  cancelLogin\(\);/, 'a sign-in is refused before anything else');
assert.match(side, /async function apiKeyLogin\(id, given, via\) \{\n  if \(!isProvider\(id\)\) return refuseOther\(via, 'key', id\);\n  const key = /, 'a key is refused before it is asked for or stored');
assert.match(side, /await auth\.setCredentials\(PROVIDER, \{ accessToken: key\.trim\(\), refreshToken: '', expiresAt: [^,]+ \}\);/, 'a key is stored for Anthropic only, with no address of its own');
assert.equal((side.match(/auth\.setCredentials\(/g) ?? []).length, 1, 'nothing else stores a credential');
assert.match(side, /if \(!isProvider\(p\) \|\| !isModel\(model, anthropicModels\(\)\)\) return refuseOther\('menu', 'model'\);\n    config\.model = model;/, 'a model is refused unless it is Anthropic\'s');
assert.match(side, /else if \(id\.startsWith\('login:'\)\) oauthLogin\(id\.slice\(6\), 'menu'\);\n  else if \(id\.startsWith\('key:'\)\) apiKeyLogin\(id\.slice\(4\), undefined, 'menu'\);/);
assert.match(side, /m\.type === 'ob_login'\) oauthLogin\(String\(m\.provider \?\? ''\), 'guide', /);
assert.match(side, /m\.type === 'ob_apikey'\) apiKeyLogin\(String\(m\.provider \?\? ''\), String\(m\.key \?\? ''\), 'guide'\)/);
assert.match(side, /m\.type === 'panel_key' && typeof m\.key === 'string'\) \{\n    if \(!isProvider\(m\.provider\) \|\| \(m\.kind != null && !isProvider\(m\.kind\)\)\) return refuseOther\('panel', 'key'\);/);
assert.match(side, /if \(!addressAllowed\(c\?\.baseUrl\)\) \{/, 'a credential with another address is refused');
assert.equal((side.match(/auth\.resolveCredentials\(/g) ?? []).length, 1, 'credentials are read in credsFor only');
assert.match(side, /try \{ base = \(await credsFor\(\)\)\.baseUrl; \} catch \(e\) \{ if \(e\.notAnthropic\) \{ agent = null; return e\.message; \} \}/, 'checked before every request on the API route, and said instead of sent');
assert.match(side, /provider: PROVIDER,\n    \/\/ One hour on Anthropic/, 'the chat\'s provider is the constant');
assert.match(side, /\.filter\(\(x\) => isProvider\(x\.provider\)\)\) if \(await auth\.takeLegacySignIn\(PROVIDER\)/, 'only Anthropic\'s retired sign-in is removed from auth.json');
assert.match(side, /if \(config\.model != null && !isModel\(config\.model, anthropicModels\(\)\)\) \{ config\.model = null; leftProvider = true; \}/, 'a saved model of another provider\'s is not kept');
assert.match(side, /logLine\('provider_refused', \{ via, what \}\);/, 'the log names the route and what was asked, never the name given');

const panel = fs.readFileSync(path.join(showcase, 'panel', 'panel.js'), 'utf8');
assert.doesNotMatch(panel, /state\.providers|kinds/, 'the panel has one account, not a list');
console.log('Anthropic only tests: passed');
