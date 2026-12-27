// The owner, 2026-12-27, safety check 5: tokens are scrubbed whatever their form (BROKEN M73): from the diagnostics report, from
// what Super Productivity answers, and from what pi says went wrong (which Claude is told). All made up. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { redact, withoutTokens } from '../diagnostics.mjs';

const T = 'Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4z', HEX = '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';
const gone = {
  'Anthropic': `sk-ant-api03-${T}`, 'OpenAI': `sk-proj-${T}`, 'GitHub, fine-grained': `github_pat_11ABCDEFG0${T}_${T}`, 'GitHub, classic': `ghp_${T}`, 'GitLab': `glpat-${T.slice(0, 20)}`, 'Slack': `xoxb-123456789012-${T.slice(0, 24)}`,
  'AWS id': 'AKIAIOSFODNN7EXAMPLE', 'AWS secret': 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', 'Hugging Face': `hf_${T}`, 'npm': `npm_${T}ab12`, 'Stripe': `sk_live_${T}`, 'Telegram': `123456789:AA${T}x`, 'Venice': `VENICE_INFERENCE_KEY_${T}`,
  'Super Productivity, 32 letters and digits': T, 'hex, 64': HEX, 'hex, 40': HEX.slice(0, 40), 'hex, 24': HEX.slice(0, 24), 'HEX': HEX.toUpperCase().slice(0, 32), 'a UUID': '3f2b8c1e-9d4a-4f6b-8e2c-1a2b3c4d5e6f', 'digits alone': '84920174650192837465019283',
  'base64': 'q83vEjRWeJCrze8SNFZ4kKvN7xI0VniQq83vEjRWeJA=', 'base64 with slashes': 'q83vEjRWeJCrze8S/NFZ4kKvN7xI0+VniQq83vEjR/WeJAq83vEjRWeJCr==', 'url-safe': `Ab3dEf6hIj9k-Lm2nOp5q_Rs8tUv1wXy4z`, 'in groups': 'Ab3d-Ef6h-Ij9k-Lm2n-Op5q-Rs8t',
  'a JWT': 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NSJ9.SflKxwRJSMeKKF2QT4fwpMeJ', 'a JWT cut short': 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NSJ9',
  'Bearer': `Authorization: Bearer ${T}`, 'Bearer, short': 'authorization: bearer abc123de', 'no scheme': 'Authorization: Ab3dEf6h', 'Token scheme': 'Authorization: Token Ab3dEf6h', 'x-api-key': 'x-api-key: Ab3dEf6hIj9k', 'a header in a list': `["x-api-key","Ab3dEf6hIj9k"]`,
  'a variable': 'VENICE_API_KEY=Ab3dEf6hIj9kLm', 'exported, quoted': `export HF_TOKEN='Ab3dEf6hIj9k'`, 'JSON': '{"token":"Ab3dEf6h"}', 'JSON in JSON': '{"m":"{\\"token\\":\\"Ab3dEf6hIj9k\\"}"}', 'JSON in JSON in JSON': '{\\\\\\"api_key\\\\\\":\\\\\\"Ab3dEf6hIj9k\\\\\\"}', 'single quotes': `{'api_key': 'Ab3dEf6hIj9k'}`, 'YAML': 'client_secret: Ab3dEf6hIj9k',
  'a command\'s option': 'curl --token Ab3dEf6hIj9k', 'with an equals sign': '--api-key=Ab3dEf6hIj9k', 'in words': 'the token is Ab3dEf6hIj9k.', 'a password': 'password: hunter2pass', 'a password in an address': 'https://bob:hunter2pass@example.org/x', 'in a query': 'https://x.io/a?b=1&access_token=Ab3dEf6h#c', 'a cookie': 'Cookie: session=Ab3dEf6hIj9kLm2n; theme=Ab3dEf6h', 'Set-Cookie': 'set-cookie: sid=Ab3dEf6hIj9k; Path=/',
  'a private key': `-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEA\nAb3dEf6hIj9k\n-----END OPENSSH PRIVATE KEY-----`, 'a private key cut short': '-----BEGIN PRIVATE KEY-----\\nAb3dEf6hIj9k\\nq83vEjRW',
};
const CORE = /Ab3dEf6h|Ab3d-Ef6h|9f86d081|9F86D081|3f2b8c1e|84920174|q83vEjRW|wJalrXUt|K7MDENG|IOSFODNN7|hunter2|SflKxwRJ|eyJzdWIi|abc123de|11ABCDEFG0|b3BlbnNz|AQ83/;
for (const [what, text] of Object.entries(gone)) for (const [name, f] of [['redact', (t) => redact(t, { home: '/Users/x', user: 'x' })], ['withoutTokens', withoutTokens]])
  for (const around of [(t) => t, (t) => `before ${t} after`, (t) => `"${t}"`]) { const o = f(around(text)); assert.ok(!CORE.test(o), `${name}, ${what}: ${o}`); }

// what a report is for stays: times, names, versions, counts, paths, models, ids of a few letters
for (const text of [
  '2026-12-27T17:00:03.391Z request_done {"turn":12,"ms":2310,"calls":1,"tools":["show_day"],"in":10039,"cacheRead":0,"out":25,"stalled":false}', 'tokens: 12345', '"tokens":{"new":100,"cacheRead":0}', 'tokens sent 5,000', 'max_tokens: 4096', 'key: up', '"keys":{"talk":["control","option"]}', 'keyboard: German',
  'mlx-community/gemma-4-e4b-it-4bit', 'claude-opus-5-6-20261201', 'local-ABCDEFGHRMNYWLUVJKOPQST-2026-12-27T17-00-03-391Z.json', '~/Documents/Projects2024/DataSets/CellImages/Batch12/Segmentation', '~/Library/Application Support/superProductivity/2026-12-27_1655', 'com.apple.controlcenter.mac-12345', 'c_gr k3f9 toolu_12_0', 'AssertionError [ERR_ASSERTION]: a change ran', 'the password is wrong', 'token refused (401)', 'no session', 'session: none', 'secret: yes', 'auth failed', 'authorization: missing', 'ERR_MODULE_NOT_FOUND', 'answer_window_seconds_limit_reached_twice', 'kCGWindowListOptionOnScreenOnly', 'https://docs.example.org/guide/getting-started-with-the-application?page=2',
]) assert.equal(withoutTokens(text), text, text);

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
assert.match(read('calendar.mjs'), /const scrub = \(t\) => withoutTokens\(/); assert.match(read('pi.mjs'), /problem: status === 'error' \? withoutTokens\(j\.problem\) : ''/);
console.log('tokens are scrubbed whatever their form: passed');
