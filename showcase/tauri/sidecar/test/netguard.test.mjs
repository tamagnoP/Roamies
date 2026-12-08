// The network guard (netguard.mjs; the owner, 2026-11-28 17:53): every connection the sidecar opens is checked against
// a fixed list (Anthropic's API on 443, 127.0.0.1 on any port), whichever library opens it, before any name is looked
// up; the replacements are locked. A direct gg-ai call naming another provider is stopped by the guard, with the gate
// never involved. Run: npm test
import * as guard from '../netguard.mjs'; // first, as in sidekick.mjs
import assert from 'node:assert/strict';
import dgram from 'node:dgram';
import dns from 'node:dns';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { Worker } from 'node:worker_threads';
import { lookup as namedLookup } from 'node:dns';
import { ALLOWED, makeGate } from '../providers.mjs';

const events = [];
// gg-ai's clients may fire a request and not wait for it (a preconnect): its refusal arrives here, not to a caller
const stray = [];
const guarded = (e) => { for (let x = e, i = 0; x && i < 6; x = x.cause, i++) if (x.code === guard.CODE) return true; return false; };
process.on('unhandledRejection', (e) => { if (guarded(e)) stray.push(String(e?.stack ?? '').split('\n').find((l) => /gg-ai|undici|node_modules/.test(l)) ?? ''); else throw e; });
guard.configure({ events: (e) => events.push(e) });
await new Promise((r) => setTimeout(r, 10));
const refused = () => events.filter((e) => e.kind === 'refused');

// ---- 1. the list: exact matches; every near miss refused
assert.deepEqual(guard.LISTED.map((x) => ({ ...x })), [{ host: 'api.anthropic.com', port: 443, setting: null, provider: 'anthropic' }, { host: 'api.venice.ai', port: 443, setting: 'venice.use', provider: 'venice' }], 'from providers.mjs: Anthropic\'s API, on 443; Venice\'s, only while venice.use is true');
// Round 3, item 3, step 4: Venice's host only while venice.use is true (here, configure gave no setting: off), never a near miss
for (const [h, p] of [['api.venice.ai', 443], ['venice.ai', 443], ['api.venice.ai', 80], ['x.api.venice.ai', 443]]) assert.ok(!guard.allowed(h, p), `${h}:${p} refused while venice.use is off`);
{
  const on = (name) => name === 'venice.use';
  assert.ok(guard.allowsIn(guard.LISTED, 'api.venice.ai', 443, on), 'venice.use on: Venice\'s API on 443');
  for (const [h, p] of [['api.venice.ai', 8443], ['venice.ai', 443], ['api.venice.ai.evil.example', 443], ['docs.venice.ai', 443]]) assert.ok(!guard.allowsIn(guard.LISTED, h, p, on), `${h}:${p} refused even while venice.use is on`);
  assert.ok(!guard.allowsIn(guard.LISTED, 'api.venice.ai', 443, on, (id) => id === 'venice'), 'held: refused');
  assert.ok(guard.allowsIn(guard.LISTED, 'api.anthropic.com', 443, on, (id) => id === 'venice'), 'Venice held: Anthropic unchanged');
}
for (const [h, p] of [['api.anthropic.com', 443], ['API.Anthropic.com', 443], ['127.0.0.1', 1], ['127.0.0.1', 8099], ['127.0.0.1', '65535']]) assert.ok(guard.allowed(h, p), `${h}:${p}`);
for (const [h, p] of [['api.anthropic.com', 80], ['api.anthropic.com', 8443], ['x.api.anthropic.com', 443], ['anthropic.com', 443], ['api.anthropic.com.evil.example', 443], ['api.anthropic.co', 443],
  ['localhost', 8099], ['::1', 8099], ['[::1]', 8099], ['127.0.0.2', 8099], ['0.0.0.0', 8099], ['160.79.104.10', 443], ['api.openai.com', 443], ['registry.npmjs.org', 443], ['upload.wikimedia.org', 443],
  ['www.google.com', 443], ['127.0.0.1', 0], ['127.0.0.1', 70000], ['127.0.0.1', 'x'], ['', 443], [null, 443], [undefined, 443]]) assert.ok(!guard.allowed(h, p), `${h}:${p} refused`);
assert.equal(guard.state.observe, false); assert.equal(guard.state.bundled, false);

// ---- 2. locked: no library can put the original back
assert.notEqual(net.Socket.prototype.connect, guard.state.original);
assert.throws(() => { net.Socket.prototype.connect = guard.state.original; }, TypeError);
assert.throws(() => Object.defineProperty(net.Socket.prototype, 'connect', { value: guard.state.original }), TypeError);
assert.throws(() => { delete net.Socket.prototype.connect; }, TypeError);
for (const [o, k] of [[dns, 'lookup'], [dns, 'resolve4'], [dns.promises, 'lookup'], [dns.Resolver.prototype, 'resolve4'], [dgram, 'createSocket'], [process, 'binding']]) {
  const d = Object.getOwnPropertyDescriptor(o, k); assert.ok(d && !d.writable && !d.configurable, `${k} locked`);
}
assert.equal(namedLookup, dns.lookup, 'the named import is the guarded one too');

// ---- 3. each way of connecting, refused before any lookup: net, tls, http, fetch (undici), WebSocket
const failsWith = async (f) => { try { await f(); return 'connected'; } catch (e) { return e?.cause?.code ?? e?.code ?? e?.message; } };
const tries = {
  net: () => new Promise((res, rej) => net.connect(443, 'api.openai.com', res).on('error', rej)),
  tls: async () => { const tls = await import('node:tls'); return new Promise((res, rej) => tls.connect(443, 'api.openai.com', res).on('error', rej)); },
  https: async () => { const https = await import('node:https'); return new Promise((res, rej) => https.get('https://api.openai.com/v1/models', res).on('error', rej)); },
  http2: async () => { const h2 = await import('node:http2'); return new Promise((res, rej) => { const c = h2.connect('https://api.openai.com'); c.on('connect', res); c.on('error', rej); }); },
  fetch: () => fetch('https://api.openai.com/v1/models'),
  undici: async () => { const { fetch: f } = await import('undici'); return f('https://api.openai.com/v1/models'); },
  ws: () => new Promise((res, rej) => { const w = new WebSocket('wss://api.openai.com/'); w.onopen = res; w.onerror = () => rej(Object.assign(new Error('ws'), { code: refused().at(-1)?.host === 'api.openai.com' ? guard.CODE : 'other' })); }),
  localhost: () => new Promise((res, rej) => net.connect(8099, res).on('error', rej)),
  socket: () => new Promise((res, rej) => net.connect('/tmp/roamies-no-such.sock', res).on('error', rej)),
};
for (const [name, f] of Object.entries(tries)) { const n = refused().length; assert.equal(await failsWith(f), guard.CODE, name); assert.ok(refused().length > n, `${name}: logged`); }
assert.ok(!refused().some((e) => e.port == null && e.host === 'api.openai.com'), 'no name was looked up: refused at the connection');
assert.deepEqual(refused().find((e) => e.host === 'localhost'), { kind: 'refused', route: 'other', host: 'localhost', port: 8099 }, 'net.connect(port) means localhost: refused');
// a direct lookup is refused too, and a listed name isn't
assert.equal(await failsWith(() => dns.promises.lookup('api.openai.com')), guard.CODE);
assert.equal(await failsWith(() => new Promise((res, rej) => dns.lookup('evil.example', (e, a) => (e ? rej(e) : res(a))))), guard.CODE);
assert.equal(await failsWith(() => new dns.promises.Resolver().resolve4('evil.example')), guard.CODE);
assert.throws(() => dgram.createSocket('udp4'), { code: guard.CODE });
assert.throws(() => new Worker('process.exit(0)', { eval: true }), { code: guard.CODE });
assert.throws(() => process.binding('tcp_wrap'), { code: guard.CODE });
// the route, from where a call starts
await guard.withRoute('calendar', () => failsWith(() => fetch('https://example.org/')));
assert.deepEqual(refused().at(-1), { kind: 'refused', route: 'calendar', host: 'example.org', port: 443 });
// the path is never seen: only the host and port
assert.ok(!JSON.stringify(events).includes('/v1/models'));

// ---- 4. a direct gg-ai call naming another provider, outside the sidecar (the gate is never asked): stopped here
const { stream } = await import('@kenkaiiii/gg-ai');
const msgs = [{ role: 'user', content: 'hello' }];
const drain = async (o) => { try { for await (const e of stream(o)) { if (e.type === 'error') throw e.error ?? new Error('error event'); } return 'answered'; } catch (e) { return JSON.stringify([e?.code, e?.cause?.code, e?.cause?.cause?.code, e?.message]); } };
for (const [provider, model, host] of [['openai', 'gpt-5.1', 'api.openai.com'], ['gemini', 'gemini-3-pro', 'generativelanguage.googleapis.com'], ['deepseek', 'deepseek-chat', 'api.deepseek.com']]) {
  const n = refused().length;
  const r = await drain({ provider, model, apiKey: 'sk-test-not-a-key', messages: msgs, maxTokens: 5, maxRetries: 0 });
  assert.notEqual(r, 'answered', provider);
  const mine = refused().slice(n);
  assert.ok(mine.some((e) => e.host === host && e.port === 443), `${provider}: the guard refused ${host} (${r.slice(0, 160)})`);
  assert.ok(!mine.some((e) => e.port == null), `${provider}: no name looked up`);
}
// ---- and gg-ai's Anthropic client to a stand-in on 127.0.0.1 still works
{
  const server = http.createServer((req, res) => {
    req.resume().on('end', () => {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev('message_start', { message: { id: 'm1', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 3, output_tokens: 1 } } });
      ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }); ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Hi.' } });
      ev('content_block_stop', { index: 0 }); ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 2 } }); ev('message_stop', {}); res.end();
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const r = await drain({ provider: 'anthropic', model: 'claude-haiku-5-5', apiKey: 'sk-ant-test', baseUrl: `http://127.0.0.1:${server.address().port}`, messages: msgs, maxTokens: 5, maxRetries: 0 });
  assert.equal(r, 'answered', 'Anthropic\'s client on 127.0.0.1 is let through');
  server.close();
}

// ---- 5. room for feature 46: an entry that names a setting adds exactly its one host, only while the setting is on
{
  const third = { id: 'third', label: 'Third', ways: ['key'], origins: ['https://api.third.example'], loopback: false, defaultModel: 'm', setting: 'third.use' };
  makeGate([...ALLOWED, third]);
  assert.throws(() => makeGate([...ALLOWED, { ...third, origins: ['https://a.third.example', 'https://b.third.example'] }]), /exactly one origin/);
  assert.throws(() => makeGate([...ALLOWED, { ...third, origins: [] }]), /exactly one origin/);
  for (const bad of ['', 'Third', 'third..use', 'a.b.c.d', 'third.use; rm', 42]) assert.throws(() => makeGate([...ALLOWED, { ...third, setting: bad }]), /one setting/, String(bad));
  const listed = guard.hostsOf([...ALLOWED, third]);
  let on = false;
  const ok = (h, p) => guard.allowsIn(listed, h, p, (name) => name === 'third.use' && on);
  assert.ok(!ok('api.third.example', 443), 'off: refused');
  on = true;
  assert.ok(ok('api.third.example', 443), 'on: allowed');
  for (const [h, p] of [['api.third.example', 80], ['x.api.third.example', 443], ['third.example', 443], ['api.openai.com', 443]]) assert.ok(!ok(h, p), `${h}:${p} still refused`);
  for (const [h, p, want] of [['api.anthropic.com', 443, true], ['127.0.0.1', 8099, true], ['localhost', 8099, false]]) assert.equal(ok(h, p), want, `${h}: unchanged`);
}
// ---- 5b. a provider held (round 3, item 3: Anthropic's hosts while the local model is chosen): refused, names too;
//      the local model's address is not affected, and the hold ends with the choice
{
  let held = false;
  const ok = (h, p) => guard.allowsIn(guard.LISTED, h, p, () => false, (id) => id === 'anthropic' && held);
  assert.ok(ok('api.anthropic.com', 443), 'not held: allowed');
  held = true;
  assert.ok(!ok('api.anthropic.com', 443), 'held: refused');
  assert.ok(ok('127.0.0.1', 8099), 'held: the local model still allowed');
  guard.configure({ held: (id) => id === 'anthropic' && held });
  assert.ok(!guard.allowed('api.anthropic.com', 443), 'held: allowed() refuses');
  const before = refused().length;
  await assert.rejects(dns.promises.lookup('api.anthropic.com'), (e) => e.code === guard.CODE, 'held: the name isn\'t looked up');
  assert.equal(refused().length, before + 1);
  held = false;
  assert.ok(guard.allowed('api.anthropic.com', 443), 'the hold ends');
  guard.configure({ held: () => false });
}

// ---- 6. the test-only switch is compiled out of the bundle, and the shell takes it out of the sidecar's environment
{
  const src = fs.readFileSync(new URL('../netguard.mjs', import.meta.url), 'utf8');
  assert.match(src, /const OBSERVE = !BUNDLED && process\.env\.ROAMIES_NET_OBSERVE === '1';/);
  assert.equal((src.match(/process\.env\./g) ?? []).length, 1, 'one switch, read once');
  assert.match(fs.readFileSync(new URL('../bundle.sh', import.meta.url), 'utf8'), /^\s*--define:ROAMIES_BUNDLED=true \\$/m);
  const rs = fs.readFileSync(new URL('../../src-tauri/src/sidecar.rs', import.meta.url), 'utf8');
  const list = rs.slice(rs.indexOf('pub(crate) const TEST_ONLY_ENV'), rs.indexOf('];', rs.indexOf('pub(crate) const TEST_ONLY_ENV')));
  for (const k of ['ROAMIES_NET_OBSERVE', 'ROAMIES_NET_TRY']) assert.ok(list.includes(`"${k}"`), `${k} is on TEST_ONLY_ENV`);
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /^\/\/[^\n]*\n(?:\/\/[^\n]*\n)*import \* as netguard from '\.\/netguard\.mjs';/, 'the first import in sidekick.mjs');
}
// ---- 7. the claude program's download (the owner, 2026-11-28 19:24): the npm registry allowed only inside the
// download's own call, only while it runs, only on 443; then its sockets are destroyed
{
  const H = guard.DOWNLOAD_HOST;
  assert.equal(H, 'registry.npmjs.org');
  assert.ok(!guard.allowed(H, 443), 'not on the list');
  let release, inside = null, during = null, later = null, other = null, sock = null;
  const server = http.createServer((q, r) => r.end('ok'));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const gate = new Promise((r) => { release = r; });
  const run = guard.allowDownload(H, async () => {
    inside = [guard.allowed(H, 443), guard.allowed('REGISTRY.NPMJS.ORG', 443), guard.allowed(H, 80), guard.allowed('registry.npmjs.org.evil.example', 443), guard.allowed('api.openai.com', 443), guard.allowed('www.npmjs.com', 443)];
    setTimeout(() => { later = guard.allowed(H, 443); }, 60); // scheduled inside, runs after the download ended
    sock = net.connect(server.address().port, '127.0.0.1');
    await new Promise((r) => sock.on('connect', r));
    await gate;
    return 'done';
  });
  await new Promise((r) => setTimeout(r, 20));
  during = guard.allowed(H, 443); // somewhere else, at the same moment
  other = await failsWith(() => fetch(`https://${H}/`));
  await assert.rejects(guard.allowDownload(H, async () => 'second'), /already running/, 'one at a time');
  await assert.rejects(guard.allowDownload('evil.example', async () => 'x'), { code: guard.CODE }, 'only that host');
  await assert.rejects(guard.allowDownload('api.openai.com', async () => 'x'), { code: guard.CODE });
  release();
  assert.equal(await run, 'done');
  assert.deepEqual(inside, [true, true, false, false, false, false], 'inside: that host on 443, nothing else');
  assert.equal(during, false, 'elsewhere at the same moment: refused');
  assert.equal(other, guard.CODE, 'a connection from elsewhere during the download: refused');
  assert.equal(guard.allowed(H, 443), false, 'after: refused again');
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(later, false, 'a timer started inside, after the end: refused');
  assert.ok(sock.destroyed, 'the sockets it opened are destroyed when it ends');
  await assert.rejects(guard.allowDownload(H, async () => { throw new Error('broke'); }), /broke/);
  assert.equal(guard.allowed(H, 443), false, 'closed after a failure too');
  server.close();
}
console.log('network guard tests: passed');
