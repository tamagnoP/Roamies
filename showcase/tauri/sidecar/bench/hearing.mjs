// The owner's second queue, item 6, step 1: the recogniser bench, through the debug bench build of the voice helper
// (src-tauri/voice/bench.swift, built by a debug `cargo build` into src-tauri/target/voice-bench/roamies-voice-bench).
// Makes audio of item 5's meaning sets with the Mac's `say` voices, takes his recordings from
// ~/Documents/roamies-reports/my-recordings when they are there, transcribes each with and without the context words,
// and scores what meaning.mjs makes of the top text and the alternatives. Also: the time from the end of the audio to
// the final text, and the helper's peak memory (/usr/bin/time -l).
//   node bench/hearing.mjs [status]       the speech model's status for the bench helper only
//   node bench/hearing.mjs                the bench; it stops, transcribing nothing, while the model doesn't count as
//                                         installed for the helper (it never asks for it: no download)
// VOICES=Daniel,Samantha (default Daniel, Samantha, Karen, Moira); OUT=<folder> (default /tmp/hearing).
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), SIDECAR = path.join(here, '..');
const HELPER = path.join(SIDECAR, '..', 'src-tauri', 'target', 'voice-bench', 'roamies-voice-bench');
if (!fs.existsSync(HELPER)) { console.log(`No bench helper at ${HELPER}: run a debug \`cargo build\` in src-tauri first.`); process.exit(2); }
const status = JSON.parse(execFileSync(HELPER, ['--bench-status']).toString().trim());
console.log(JSON.stringify(status));
if (process.argv[2] === 'status') process.exit(0);
if (status.withAlternatives !== 'installed') {
  console.log(`The speech model counts as "${status.withAlternatives}" for the bench helper, not "installed": nothing transcribed.`);
  console.log(`To see what macOS would download for it, and how large, without downloading: ${HELPER} --bench-size`);
  process.exit(3);
}
const { understand } = await import('../meaning.mjs');
const { smallFill } = await import('../phrases.mjs');
const sets = JSON.parse(fs.readFileSync(path.join(SIDECAR, 'test', 'meaning-sets.json'), 'utf8'));
const fill = smallFill({ name: 'Jarvis', address: 'sir' });
const OUT = process.env.OUT || '/tmp/hearing', audio = path.join(OUT, 'audio');
fs.mkdirSync(audio, { recursive: true });
const items = [...sets.mustNot.map((t) => ({ t, want: null })), ...Object.entries(sets.shouldA).flatMap(([a, l]) => l.map((t) => ({ t, want: a })))];
const files = [];
for (const voice of (process.env.VOICES || 'Daniel,Samantha,Karen,Moira').split(',')) items.forEach((it, i) => { const f = path.join(audio, `${voice}-${i}.wav`); if (!fs.existsSync(f)) execFileSync('/usr/bin/say', ['-v', voice, '-o', f, '--file-format=WAVE', '--data-format=LEI16@16000', it.t]); files.push({ f, ...it, voice }); });
const mine = path.join(os.homedir(), 'Documents', 'roamies-reports', 'my-recordings');
if (fs.existsSync(mine)) for (const n of fs.readdirSync(mine)) { const m = /^(wake|missionOpen|missionClose|review|waiting|left|check|mustnot)-\d+\.(?:m4a|wav|aiff?)$/.exec(n); if (m) files.push({ f: path.join(mine, n), t: '(his recording)', want: m[1] === 'mustnot' ? null : m[1], voice: 'his' }); }
const report = { status, runs: [] };
for (const ctx of ['none', 'ctx']) {
  const r = spawnSync('/usr/bin/time', ['-l', HELPER, '--bench', ctx, ...files.map((x) => x.f)], { maxBuffer: 1 << 26 });
  const peak = Number(/(\d+)\s+maximum resident set size/.exec(String(r.stderr))?.[1] ?? 0);
  const out = String(r.stdout).trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const by = new Map(out.map((o) => [o.file, o]));
  const tally = {}, times = [];
  for (const x of files) {
    const o = by.get(x.f), u = o?.top ? understand(o.top, { fill, alts: o.alts }) : null, got = u?.action ?? null;
    if (o?.endToFinalMs != null) times.push(o.endToFinalMs);
    const k = `${x.want ? 'should' : 'must-not'} ${x.voice}`;
    tally[k] ??= { n: 0, exact: 0, near: 0, alternative: 0, unsure: 0, wrong: 0 };
    tally[k].n++;
    if (x.want ? got === x.want : got === null) { if (x.want) tally[k][u.by === 'learned' ? 'exact' : u.by]++; } else if (!got) tally[k].unsure++; else tally[k].wrong++;
  }
  times.sort((a, b) => a - b);
  const run = { ctx, files: files.length, peakMB: Math.round(peak / 1048576), endToFinalMs: { median: times[times.length >> 1] ?? null, p90: times[Math.floor(times.length * 0.9)] ?? null }, tally, heard: out };
  report.runs.push(run);
  console.log(`context words: ${ctx}; peak ${run.peakMB} MB; end of audio to final text: median ${run.endToFinalMs.median} ms, p90 ${run.endToFinalMs.p90} ms`);
  console.table(tally);
}
const file = path.join(OUT, `hearing-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(file, JSON.stringify(report, null, 2));
console.log(`→ ${file}`);
