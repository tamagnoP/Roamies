// The owner, 2026-12-27, safety check 3: a local request never goes through a proxy, whatever the environment says
// (BROKEN M71). The app's shell clears the proxy variables; here the sidecar's own requests are made with all of them set,
// and with the switch that makes Node's fetch use them. A stand-in model and a stand-in proxy. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { spawn } from 'node:child_process';

const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));
let proxied = 0; const asked = [];
const proxy = http.createServer((q, r) => { proxied++; r.writeHead(502); r.end(); }); proxy.on('connect', (q, s) => { proxied++; s.end('HTTP/1.1 502 no\r\n\r\n'); });
const model = http.createServer((q, r) => {
  let b = ''; q.on('data', (d) => { b += d; }); q.on('end', () => {
    asked.push([q.method, q.url, b.length]);
    if (q.url === '/v1/models') { r.writeHead(200, { 'content-type': 'application/json' }); r.end('{"data":[{"id":"m"}]}'); return; }
    if (q.url.startsWith('/v1/moved')) { r.writeHead(302, { location: 'http://127.0.0.1:1/x' }); r.end(); return; }
    r.writeHead(200, { 'content-type': 'text/event-stream' });
    r.write('data: {"choices":[{"delta":{"content":"caf'); // a letter cut between two pieces
    const e = Buffer.from('é"}}]}\n\n'); r.write(e.subarray(0, 1)); setTimeout(() => { r.write(e.subarray(1)); if (!/slow/.test(b)) r.end('data: [DONE]\n\n'); }, 30);
  });
});
const P = `http://127.0.0.1:${await listen(proxy)}`, A = `http://127.0.0.1:${await listen(model)}/v1`;
const at = (f) => JSON.stringify(new URL(`../${f}`, import.meta.url).href);
const code = `const { chat, directFetch, guardedFetch, probe } = await import(${at('local.mjs')}); const out = {};
out.models = await probe(${JSON.stringify(A)});
out.said = (await chat({ address: ${JSON.stringify(A)}, body: { model: 'm', messages: [] } })).content;
out.moved = await guardedFetch(${JSON.stringify(A)})(${JSON.stringify(`${A}/moved`)}).then((r) => r.status, () => 'refused');
const c = new AbortController(); setTimeout(() => c.abort(), 200); const t = Date.now();
out.stopped = await chat({ address: ${JSON.stringify(A)}, signal: c.signal, body: { model: 'slow', messages: [] } }).then(() => 'answered', (e) => e.name); out.soon = Date.now() - t < 2000;
out.gone = await directFetch('http://127.0.0.1:1/v1/models').then(() => 'answered', () => 'error');
console.log(JSON.stringify(out)); process.exit(0);`;
for (const [what, env] of [['no proxy', {}], ['the variables', { HTTP_PROXY: P, http_proxy: P, HTTPS_PROXY: P, https_proxy: P, ALL_PROXY: P, all_proxy: P }], ['and Node told to use them', { HTTP_PROXY: P, http_proxy: P, HTTPS_PROXY: P, ALL_PROXY: P, NODE_USE_ENV_PROXY: '1', NO_PROXY: 'example.invalid' }]]) {
  proxied = 0; asked.length = 0;
  const out = await new Promise((done) => { const c = spawn(process.execPath, ['--input-type=module', '-e', code], { env: { PATH: process.env.PATH, HOME: process.env.HOME, ...env } }); let s = '', e = ''; c.stdout.on('data', (d) => { s += d; }); c.stderr.on('data', (d) => { e += d; }); c.on('close', () => { try { done(JSON.parse(s)); } catch { done({ s, e }); } }); });
  assert.deepEqual(out, { models: ['m'], said: 'café', moved: 'refused', stopped: 'AbortError', soon: true, gone: 'error' }, what);
  assert.equal(proxied, 0, `${what}: nothing through the proxy`);
  assert.ok(asked.length >= 4, `${what}: all of it went straight to the model`);
}
proxy.close(); model.closeAllConnections(); model.close();
// every local request of the app goes that way, and the shell clears the variables for all it starts
const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const side = read('../sidekick.mjs');
assert.equal((side.match(/withRoute\('local', \(\) => directFetch\(/g) ?? []).length, 2); assert.doesNotMatch(side, /withRoute\('local', \(\) => fetch\(/);
assert.match(read('../../src-tauri/src/sidecar.rs'), /"NODE_USE_ENV_PROXY"/);
console.log('a local request never goes through a proxy: passed');
