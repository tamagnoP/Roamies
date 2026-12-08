// The bench's clock (bench/both.mjs, Claude's route): loaded with `node --import` into the sidecar the bench starts,
// so the sets' day (Wednesday 25 November 2026, 14:05) is "now" there too. Only the bench and the run tests
// (through test/runclock.mjs) start the sidecar this way; the app never does, and nothing in the sidecar reads
// BENCH_NOW. Time runs on from there at its normal pace.
// A run test can move it on (2026-12-07, run tests made independent of the hour and of a busy Mac): with
// BENCH_NOW_FILE set, SIGUSR2 reads the time in that file ("now" from then on, going on at its normal pace) and
// deletes the file, which tells the test the jump is made. Without BENCH_NOW, BENCH_NOW_FILE does nothing.
import fs from 'node:fs';

const RealDate = Date;
const at = /^\d{10,}$/.test(process.env.BENCH_NOW ?? '') ? Number(process.env.BENCH_NOW) : null;
let shift = at === null ? null : at - RealDate.now();
if (shift !== null) {
  class BenchDate extends RealDate {
    constructor(...a) { if (a.length === 0) super(RealDate.now() + shift); else super(...a); }
    static now() { return RealDate.now() + shift; }
  }
  globalThis.Date = BenchDate;
  const file = process.env.BENCH_NOW_FILE;
  if (file) {
    process.on('SIGUSR2', () => {
      try {
        const to = fs.readFileSync(file, 'utf8').trim();
        if (/^\d{10,}$/.test(to)) shift = Number(to) - RealDate.now();
        fs.rmSync(file, { force: true });
      } catch { /* no jump asked for */ }
    });
  }
}
