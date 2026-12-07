// The network guard (the owner, 2026-11-28 17:53; plan: 2026-11-28_1643_network-guard-plan-and-two-answers.md).
// The first module sidekick.mjs loads, so it is in place before gg-core, gg-ai, gg-agent and the SDKs load. Every
// TCP or TLS connection the sidecar opens goes through net.Socket.prototype.connect, whichever library opens it
// (fetch, undici, http, https, http2, tls, net, WebSocket); it is checked here against a fixed list before any name
// is looked up. The DNS calls are checked the same way, so a refused name never reaches a DNS server. UDP, worker
// threads (which would load net without the guard) and the raw socket handles are refused. Each replacement is
// locked (non-writable, non-configurable), so no library can put the original back.
//
// The list: each ALLOWED entry's origins in providers.mjs, on port 443 (today api.anthropic.com), an entry that names
// a setting only while that setting is on (room for feature 46: such an entry has exactly one origin); and 127.0.0.1
// on any port (the local model, Super Productivity, the voice helper, the test stand-ins). Nothing else: not
// localhost, ::1, a subdomain, or Anthropic by IP address.
//
// One exception (the owner, 2026-11-28 19:24): the claude program's one-time download at a Claude sign-in, from
// DOWNLOAD_HOST on 443, allowed only while that download runs (allowDownload), after his yes to a bubble naming the
// host (sidekick.mjs). Only connections made from inside the download's own call are let through; one made anywhere
// else at the same moment is still refused. When the download ends, the window closes and every socket it opened is
// destroyed, so a kept-alive connection can't be used afterwards.
//
// What it can't catch: other programs (the claude program, pi, the Kokoro helper, the local model's server, the
// browser for links, the helpers), the app's shell and its pages. What goes to an allowed address is guarantee 1's.
//
// Test-only switches (TEST_ONLY_ENV in sidecar.rs; compiled out of the bundle by bundle.sh's --define):
//   ROAMIES_NET_OBSERVE=1  every connection and lookup is logged (net_seen), and everything off 127.0.0.1 is refused,
//                          Anthropic included, so a run with the real routes sends nothing anywhere.
import { AsyncLocalStorage } from 'node:async_hooks';
import dgram from 'node:dgram';
import dns from 'node:dns';
import { syncBuiltinESMExports } from 'node:module';
import net from 'node:net';
import workers from 'node:worker_threads';
import { ALLOWED } from './providers.mjs';

/* global ROAMIES_BUNDLED */
const BUNDLED = typeof ROAMIES_BUNDLED !== 'undefined' && ROAMIES_BUNDLED === true;
const OBSERVE = !BUNDLED && process.env.ROAMIES_NET_OBSERVE === '1';
export const CODE = 'EROAMIESGUARD';
const LOOPBACK = '127.0.0.1';

/** The hosts a list allows: [{ host, port, setting, provider }], frozen. */
export const hostsOf = (list) => Object.freeze(list.flatMap((e) => e.origins.map((o) => Object.freeze({ host: new URL(o).hostname, port: 443, setting: e.setting ?? null, provider: e.id }))));
/** The hosts on the list, from providers.mjs. */
export const LISTED = hostsOf(ALLOWED);
/** Whether listed (hostsOf) lets a connection go to host:port; on(setting): whether a setting is on; held(provider):
 *  whether a provider's hosts are held now (round 3, item 3: Anthropic's while the local model is chosen). 127.0.0.1 on
 *  any port. */
export function allowsIn(listed, host, port, on = () => false, held = () => false) {
  const h = typeof host === 'string' ? host.toLowerCase() : '';
  const p = Number(port);
  if (!Number.isInteger(p) || p < 1 || p > 65535) return false;
  if (h === LOOPBACK) return true;
  return listed.some((x) => x.host === h && x.port === p && (x.setting == null || on(x.setting) === true) && held(x.provider) !== true);
}

let settingOn = () => false, heldNow = () => false;
const routes = new AsyncLocalStorage();
/** The one host a download may be allowed to, while it runs (allowDownload). */
export const DOWNLOAD_HOST = 'registry.npmjs.org';
const grants = new AsyncLocalStorage();
let grantOpen = null; // { sockets }: the download running now
const granted = (h, p) => !OBSERVE && grantOpen !== null && grants.getStore() === grantOpen && h === DOWNLOAD_HOST && (p == null || p === 443);
const early = [];
let onEvent = null;

/** Where a connection may go: 127.0.0.1 on any port; a listed host on its port (one naming a setting only while it is on). */
export function allowed(host, port) {
  if (OBSERVE) return allowsIn([], host, port);
  return allowsIn(LISTED, host, port, settingOn, heldNow) || granted(typeof host === 'string' ? host.toLowerCase() : '', Number(port));
}
/** Runs fn (the download) with DOWNLOAD_HOST on 443 allowed for the connections fn itself makes, until fn ends; then
 *  closes the window and destroys the sockets it opened. One at a time; any other host is refused here. */
export async function allowDownload(host, fn) {
  if (host !== DOWNLOAD_HOST) throw refusal(String(host));
  if (grantOpen) throw new Error('Another download is already running.');
  const grant = { sockets: new Set() };
  grantOpen = grant;
  try { return await grants.run(grant, fn); } finally {
    grantOpen = null;
    for (const sk of grant.sockets) { try { sk.destroy(); } catch { /* gone */ } }
    grant.sockets.clear();
  }
}
/** A name that may be looked up: a listed host (a setting's only while it is on). */
function nameAllowed(name) {
  const h = typeof name === 'string' ? name.toLowerCase().replace(/\.$/, '') : '';
  if (h === LOOPBACK) return true;
  if (OBSERVE) return false;
  if (granted(h, null)) return true;
  return LISTED.some((x) => x.host === h && (x.setting == null || settingOn(x.setting) === true) && heldNow(x.provider) !== true);
}

/** Runs fn with its connections logged under route (chat, side, local, calendar, sign-in; else "other"). */
export const withRoute = (route, fn) => routes.run(route, fn);
const routeNow = () => routes.getStore() ?? 'other';

function tell(ev) {
  if (onEvent) { try { onEvent(ev); } catch { /* the guard still refused */ } } else if (early.length < 50) early.push(ev);
}
/** sidekick.mjs: where refusals go (logged, said once), whether a setting is on, and whether a provider is held. Events from before are given
 *  after a microtask, not while the caller is still loading (LESSONS.md). */
export function configure({ events, setting, held } = {}) {
  if (typeof setting === 'function') settingOn = setting;
  if (typeof held === 'function') heldNow = held;
  if (typeof events === 'function') {
    onEvent = events;
    queueMicrotask(() => { for (const ev of early.splice(0)) tell(ev); });
  }
}
const refusal = (what) => Object.assign(new Error(`Roamies doesn't connect to ${what}.`), { code: CODE });

// ---- connections
const original = net.Socket.prototype.connect;
/** What net.Socket#connect was asked: { host, port } or { path }. */
function target(args) {
  let o = args[0];
  if (Array.isArray(o)) o = o[0];
  if (o !== null && typeof o === 'object') return o.path != null ? { path: String(o.path) } : { host: o.host ?? 'localhost', port: o.port };
  if (typeof o === 'string' && !/^\d+$/.test(o)) return { path: o };
  return { host: typeof args[1] === 'string' ? args[1] : 'localhost', port: o };
}
function guardedConnect(...args) {
  const t = target(args), route = routeNow();
  if (t.path != null) {
    if (OBSERVE) tell({ kind: 'seen', via: 'connect', route, path: true });
    tell({ kind: 'refused', route, host: '(a local socket)', port: null });
    const e = refusal('a local socket'); process.nextTick(() => this.destroy(e)); return this;
  }
  const host = String(t.host), port = Number(t.port);
  if (OBSERVE) tell({ kind: 'seen', via: 'connect', route, host, port: Number.isFinite(port) ? port : null });
  if (!allowed(host, port)) {
    tell({ kind: 'refused', route, host, port: Number.isFinite(port) ? port : null });
    const e = refusal(host); process.nextTick(() => this.destroy(e)); return this;
  }
  const g = grants.getStore();
  if (g && g === grantOpen) g.sockets.add(this);
  return original.apply(this, args);
}

// ---- names
const lookups = {};
function guardName(name, fn, via) {
  return function (hostname, ...rest) {
    const route = routeNow();
    if (OBSERVE) tell({ kind: 'seen', via, route, host: String(hostname) });
    if (nameAllowed(hostname)) return fn.call(this, hostname, ...rest);
    tell({ kind: 'refused', route, host: String(hostname), port: null });
    const cb = rest.findLast((x) => typeof x === 'function'), e = Object.assign(refusal(String(hostname)), { hostname });
    if (cb) { process.nextTick(() => cb(e)); return undefined; }
    return Promise.reject(e);
  };
}
const RESOLVERS = ['lookup', 'lookupService', 'resolve', 'resolve4', 'resolve6', 'resolveAny', 'resolveCaa', 'resolveCname', 'resolveMx', 'resolveNaptr', 'resolveNs', 'resolvePtr', 'resolveSoa', 'resolveSrv', 'resolveTxt', 'reverse'];

function lock(obj, key, value) {
  Object.defineProperty(obj, key, { value, writable: false, configurable: false, enumerable: true });
}
function install() {
  lock(net.Socket.prototype, 'connect', guardedConnect);
  for (const k of RESOLVERS) {
    if (typeof dns[k] === 'function') { lookups[k] = dns[k]; lock(dns, k, guardName(k, dns[k], 'dns')); }
    if (typeof dns.promises?.[k] === 'function') lock(dns.promises, k, guardName(k, dns.promises[k], 'dns'));
    if (typeof dns.Resolver?.prototype?.[k] === 'function') lock(dns.Resolver.prototype, k, guardName(k, dns.Resolver.prototype[k], 'dns'));
    if (typeof dns.promises?.Resolver?.prototype?.[k] === 'function') lock(dns.promises.Resolver.prototype, k, guardName(k, dns.promises.Resolver.prototype[k], 'dns'));
  }
  const noUdp = function () { tell({ kind: 'refused', route: routeNow(), host: '(udp)', port: null }); throw refusal('anything over UDP'); };
  lock(dgram, 'createSocket', noUdp);
  const NoWorker = function Worker() { tell({ kind: 'refused', route: routeNow(), host: '(a worker thread)', port: null }); throw refusal('anything from a worker thread'); };
  lock(workers, 'Worker', NoWorker);
  const binding = process.binding;
  const RAW = new Set(['tcp_wrap', 'udp_wrap', 'pipe_wrap', 'cares_wrap', 'stream_wrap', 'tls_wrap']);
  lock(process, 'binding', function (name) {
    if (RAW.has(String(name))) { tell({ kind: 'refused', route: routeNow(), host: `(${String(name)})`, port: null }); throw refusal('anything through a raw handle'); }
    return binding.call(process, name);
  });
  syncBuiltinESMExports();
}
install();

/** For the tests: what is in place. */
export const state = Object.freeze({ observe: OBSERVE, bundled: BUNDLED, original });
