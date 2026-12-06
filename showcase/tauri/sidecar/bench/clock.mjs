// The bench's clock (bench/both.mjs, Claude's route): loaded with `node --import` into the sidecar the bench starts,
// so the sets' day (Wednesday 25 November 2026, 14:05) is "now" there too. Only the bench and
// test/selfcheck-run.test.mjs (its fixed day, 2026-12-05) and test/nomodel-run.test.mjs (the sets' day) start the sidecar this way; the app never does, and nothing in
// the sidecar reads BENCH_NOW. Time runs on from there at its normal pace.
const RealDate = Date;
const at = /^\d{10,}$/.test(process.env.BENCH_NOW ?? '') ? Number(process.env.BENCH_NOW) : null;
const shift = at === null ? null : at - RealDate.now();
if (shift !== null) {
  class BenchDate extends RealDate {
    constructor(...a) { if (a.length === 0) super(RealDate.now() + shift); else super(...a); }
    static now() { return RealDate.now() + shift; }
  }
  globalThis.Date = BenchDate;
}
