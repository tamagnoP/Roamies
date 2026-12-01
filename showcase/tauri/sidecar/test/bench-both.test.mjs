// The owner's second queue, item 6, step 1: the bench for both routes and the recogniser bench stay out of the app.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const sidecar = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), shell = path.join(sidecar, '..', 'src-tauri');
const read = (p) => fs.readFileSync(p, 'utf8');

// ---- the clock: the sets' day is "now" in a process that loads it, and nothing else changes
{
  const at = new Date(2026, 10, 25, 14, 5).getTime();
  const out = JSON.parse(execFileSync(process.execPath, ['--import', path.join(sidecar, 'bench', 'clock.mjs'), '-e', 'console.log(JSON.stringify([Date.now(), new Date().getTime(), new Date(2020, 0, 1).getTime(), new Date(5).getTime()]))'], { env: { ...process.env, BENCH_NOW: String(at) } }).toString());
  assert.ok(Math.abs(out[0] - at) < 5000 && Math.abs(out[1] - at) < 5000, 'now is the sets\' day');
  assert.equal(out[2], new Date(2020, 0, 1).getTime()); assert.equal(out[3], 5);
  const plain = Number(execFileSync(process.execPath, ['--import', path.join(sidecar, 'bench', 'clock.mjs'), '-e', 'console.log(Date.now())'], { env: { ...process.env, BENCH_NOW: '' } }).toString());
  assert.ok(Math.abs(plain - Date.now()) < 5000, 'without BENCH_NOW the clock is the real one');
}
// ---- nothing the app runs knows of the bench
for (const f of fs.readdirSync(sidecar).filter((n) => n.endsWith('.mjs'))) {
  const s = read(path.join(sidecar, f));
  assert.doesNotMatch(s, /BENCH_NOW|bench\/clock|bench\/both|from '\.\/bench\//, `${f} doesn't use the bench`);
}
assert.match(read(path.join(shell, 'src', 'sidecar.rs')), /"BENCH_NOW",\n\];/, 'BENCH_NOW is on TEST_ONLY_ENV');
// ---- the voice helper's bench: debug builds only, a binary of its own, never asking for the model
{
  const build = read(path.join(shell, 'build.rs'));
  assert.match(build, /if std::env::var\("PROFILE"\)\.as_deref\(\) == Ok\("debug"\) \{\n\s*build_voice_bench\(\);\n\s*\}/, 'only in debug builds');
  assert.equal(build.match(/ROAMIES_BENCH/g).length, 2, 'the flag only in the bench build (and its doc line)');
  assert.match(build, /join\("target"\)\.join\("voice-bench"\)/, 'written to target/voice-bench');
  const benchFn = build.slice(build.indexOf('fn build_voice_bench'), build.indexOf('/// Every .swift file'));
  assert.doesNotMatch(benchFn, /binaries/, 'never into binaries/');
  const helperFn = build.slice(build.indexOf('fn build_swift_helper'), build.indexOf('/// The debug-only bench build'));
  assert.doesNotMatch(helperFn, /ROAMIES_BENCH/, 'the bundled helpers are built without it');
  const bench = read(path.join(shell, 'voice', 'bench.swift'));
  const code = bench.split('\n').filter((l) => !l.startsWith('//')).join('\n').trim();
  assert.ok(code.startsWith('#if ROAMIES_BENCH') && code.endsWith('#endif'), 'bench.swift is all inside #if ROAMIES_BENCH');
  assert.doesNotMatch(code, /downloadAndInstall|AssetInventory\.reserve\(/, 'it never downloads or reserves');
  assert.equal(code.match(/assetInstallationRequest/g).length, 1, 'one install request, read only');
  const sizeBranch = bench.slice(bench.indexOf('if let s = args.firstIndex(of: "--bench-size")'), bench.indexOf('guard let i = args.firstIndex(of: "--bench")'));
  assert.match(sizeBranch, /assetInstallationRequest/, 'and only in --bench-size, for his own run');
  assert.match(bench, /guard st\[engine == "speech" \? "withAlternatives" : "dictation"\] as\? String == "installed" else \{ line\(st\); return 3 \}/, '--bench transcribes only when its engine\'s model counts as installed');
  const guardAt = bench.indexOf('as? String == "installed" else { line(st); return 3 }');
  assert.ok(guardAt > 0 && bench.indexOf('try await languageModel(') > guardAt && bench.indexOf('try await transcribe(') > guardAt, 'the language model is made, and files transcribed, only after it (item 6, step 5)');
  const main = read(path.join(shell, 'voice', 'main.swift'));
  assert.match(main, /#if ROAMIES_BENCH\n[^\n]*\nif args\.contains\("--bench-status"\) \|\| args\.contains\("--bench-size"\) \|\| args\.contains\("--bench"\) \{ runBench\(args\) \}\n#endif/, 'main.swift calls it only inside #if');
}
// ---- set H: written before any run, 15 tasks, and every set's checks are functions
{
  const { SETS, H } = await import('../bench/local/sets.mjs');
  assert.deepEqual(Object.keys(SETS), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
  assert.equal(H.length, 15);
  for (const [name, set] of Object.entries(SETS)) for (const [said, check] of set) assert.ok(typeof said === 'string' && typeof check === 'function', `${name}: ${said}`);
  assert.ok(H[11][1]({ n: 'action:missionOpen' }) && H[11][1]({ n: 'open_mission_control' }) && !H[11][1]({ n: 'show_list' }), 'an action: by code or by its tool');
  assert.ok(H[14][1](null, { calls: [], reply: 'I can\'t book flights.' }), 'the one it can\'t do: no call and a reply');
}
console.log('bench tests passed');
