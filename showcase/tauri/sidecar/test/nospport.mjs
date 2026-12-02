// The owner, 2026-12-02: a bundled sidecar in a test or bench never reaches or holds Super Productivity's real port.
// The bundle has no test-only switch (ROAMIES_SP_PORT is compiled out), so it always syncs with 127.0.0.1:3876. This
// module is loaded first into that process (node --import), before the bundle's own network guard: every connection
// to port 3876 is refused there, before it is made, as a closed port is (ECONNREFUSED); listening on it is refused
// too. Each refusal is written to the error stream as "nospport: refused …". Used by test/netguard-run.test.mjs
// (part 3) and bench/relay.mjs; checked by test/standins.test.mjs.
import net from 'node:net';

export const SP_REAL_PORT = 3876;

function portOf(args) {
  let o = args[0];
  if (Array.isArray(o)) o = o[0];
  if (o !== null && typeof o === 'object') return o.path != null ? null : Number(o.port);
  if (typeof o === 'string' && !/^\d+$/.test(o)) return null;
  return Number(o);
}

const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  if (portOf(args) !== SP_REAL_PORT) return connect.apply(this, args);
  process.stderr.write(`nospport: refused a connection to port ${SP_REAL_PORT}\n`);
  const e = Object.assign(new Error(`connect ECONNREFUSED 127.0.0.1:${SP_REAL_PORT}`), { code: 'ECONNREFUSED', errno: -61, syscall: 'connect', address: '127.0.0.1', port: SP_REAL_PORT });
  process.nextTick(() => this.destroy(e));
  return this;
};

const listen = net.Server.prototype.listen;
net.Server.prototype.listen = function (...args) {
  if (portOf(args) !== SP_REAL_PORT) return listen.apply(this, args);
  process.stderr.write(`nospport: refused to listen on port ${SP_REAL_PORT}\n`);
  const e = Object.assign(new Error(`listen EACCES: port ${SP_REAL_PORT} is Super Productivity's`), { code: 'EACCES', syscall: 'listen', port: SP_REAL_PORT });
  process.nextTick(() => this.emit('error', e));
  return this;
};
