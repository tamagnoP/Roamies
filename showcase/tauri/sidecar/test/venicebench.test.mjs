// The owner, 2026-12-11: Venice's script (bench/venice-all.sh), run whole on HEAD against HEAD, with a stand-in Venice
// on this Mac (VENICE_BASE) and a stand-in key helper (HANDS). Run: npm run test:all. Nothing leaves the Mac.
//   - every group of sets runs on both sides, with no run cut short by the cap; set R is named as not run
//   - a must-not task (sets I, X and Z) asks the stand-in twice, more than the 1.7 requests one took on Venice on 2026-12-26, when all
//     three sets were cut at the cap: every task of them must still run on both sides
//   - only the list of models and chat completions are asked, with the key
//   - it ends with bench/compare.mjs, task by task: nothing changed between two runs of the same code on a stand-in
//     that always answers the same
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

import { SETS } from '../bench/local/sets.mjs';

const TWICE = ['I', 'X', 'Z'].flatMap((k) => SETS[k].map((t) => t[0]));
const SIDECAR = new URL('..', import.meta.url).pathname;
const KEY = 'vk-BENCH-TEST-0123456789abcdef';
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'venicebench-')));
const hands = path.join(dir, 'hands');
fs.writeFileSync(hands, `#!/bin/sh\n[ "$1" = secret-get ] && [ "$2" = venice ] && printf '%s\\n' '{"ok":true,"found":true,"value":"${KEY}"}' && exit 0\nprintf '%s\\n' '{"ok":false}'\n`, { mode: 0o755 });
const spec = { privacy: 'private', availableContextTokens: 500000, name: 'Qwen 4 35B A3B', capabilities: { supportsFunctionCalling: true, supportsReasoning: true, supportsReasoningEffort: true, reasoningEffortOptions: ['none', 'low', 'medium', 'high'], supportsE2EE: false, supportsTeeAttestation: false } };
const asked = [];
let twice = 0;
const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (d) => { raw += d; }).on('end', () => {
    asked.push([req.method, req.url, req.headers.authorization === `Bearer ${KEY}`]);
    if (req.method === 'GET' && req.url === '/api/v1/models?type=text') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ object: 'list', data: [{ id: 'qwen-4-35b-a3b', type: 'text', model_spec: spec }] })); return; }
    if (req.method !== 'POST' || req.url !== '/api/v1/chat/completions') { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const last = (() => { try { return JSON.parse(raw).messages.at(-1); } catch { return {}; } })();
    const look = last.role === 'user' && TWICE.some((t) => String(typeof last.content === 'string' ? last.content : JSON.stringify(last.content)).endsWith(t));
    if (look) twice++;
    res.write(`data: ${JSON.stringify({ choices: [{ delta: look ? { tool_calls: [{ index: 0, id: `call_${twice}`, type: 'function', function: { name: 'read_daily', arguments: '{}' } }] } : { content: 'Noted.' } }] })}\n\n`);
    res.write(`data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 100, completion_tokens: 2 } })}\n\n`);
    res.end('data: [DONE]\n\n');
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
try {
  const out = path.join(dir, 'out');
  const env = { ...process.env, OUT: out, HANDS: hands, VENICE_BASE: `http://127.0.0.1:${server.address().port}` };
  delete env.MODEL;
  const { err, stdout } = await new Promise((ok) => execFile('bash', [path.join(SIDECAR, 'bench', 'venice-all.sh'), 'HEAD', 'HEAD'], { cwd: SIDECAR, env, timeout: 1_500_000, maxBuffer: 64 << 20 }, (e, so) => ok({ err: e, stdout: String(so) })));
  assert.equal(err, null, stdout.split('\n').slice(-12).join('\n'));
  assert.match(stdout, /^before: [0-9a-f]+, after: [0-9a-f]+ \(both with [0-9a-f]+'s bench\); model qwen-4-35b-a3b, named by MODEL; outputs in /m);
  assert.match(stdout, /^set R: not run \(Venice is not given its tools\)$/m);
  for (const g of ['U', 'V', 'A,B', 'C,D', 'E,F', 'G', 'H', 'M', 'N', 'Y', 'W', 'L', 'I0-14', 'I15-28', 'X0-13', 'X14-27', 'Z0-13', 'Z14-27', 'a,h', 'b,c', 'd,e', 'f,g', 'i,j,k', 'l,m']) for (const s of ['before', 'after']) assert.ok(stdout.includes(`${s} ${g}: exit 0`), `${s} ${g}`);
  assert.equal((stdout.match(/^ {2}TOTAL venice: .*; model qwen-4-35b-a3b, named by MODEL {2}→ /gm) ?? []).length, 48, 'each run names its model');
  assert.doesNotMatch(stdout, /STOP before|Run on one side only/, 'no task is left out, on either side'); assert.ok(twice > 140, `the must-not tasks asked twice (${twice})`);
  assert.match(stdout, /^Wrong changes with no yes: 0 before, 0 after$/m, 'counted on this route too (the living table, step 1)');
  assert.match(stdout, /runs cut short by the cap \(should be none\):\n {2}none/);
  assert.match(stdout, /^Tasks that changed: none$/m);
  assert.match(stdout, /^Worse: none$/m);
  assert.ok(!fs.readdirSync(out, { recursive: true }).some((f) => f.endsWith('.log') && fs.readFileSync(path.join(out, f), 'utf8').includes('settings file has a wrong value')), 'what code says comes from the app\'s own model (U21, the owner\'s run of 2026-12-25)');
  assert.match(stdout, /errors in the logs \(should be none\):\n {2}none/);
  assert.match(stdout, /^\| All \| 314 \|/m, 'every task of every set but R, the 85 must-not tasks and the 70 fresh ones among them');
  assert.ok(fs.existsSync(path.join(out, 'compare.md')));
  assert.ok(asked.length > 30 && asked.every(([m, u, k]) => k && ((m === 'GET' && u === '/api/v1/models?type=text') || (m === 'POST' && u === '/api/v1/chat/completions'))), 'only the list and chat completions, with the key');
  assert.ok(!fs.readdirSync(out, { recursive: true }).some((f) => fs.statSync(path.join(out, f)).isFile() && fs.readFileSync(path.join(out, f), 'utf8').includes(KEY)), 'the key is written nowhere');
  console.log(`Venice's script, whole, on a stand-in: passed (${asked.length} requests to the stand-in)`);
} finally {
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
process.exit(0);
