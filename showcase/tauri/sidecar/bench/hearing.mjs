// The owner's second queue, item 6, steps 1 and 5: the recogniser bench, through the debug bench build of the voice
// helper (src-tauri/voice/bench.swift, built by a debug `cargo build` into
// src-tauri/target/voice-bench/roamies-voice-bench). Audio: item 5's meaning sets and the 2026-11-28 sentences in the
// Mac's `say` voices, and his recordings from ~/Documents/roamies-reports/my-recordings when they are there (the words
// he said in its sentences.tsv: a file name, a tab, the words). Four ways, each over all the files:
//   speech + ctx         SpeechTranscriber with the three words the helper had before the word list (the "before")
//   speech + list        SpeechTranscriber with the word list (hearing.mjs)
//   dictation + list     DictationTranscriber, progressive short dictation, with the word list
//   dictation-lm + list  the same with a language model made on the Mac from the word list
// Per way: words wrong (against what was said), what code (meaning.mjs, the top text and the alternatives) made of each
// against what it makes of the words said, the time from the end of the audio to the final text, the helper's peak
// memory (/usr/bin/time -l).
//   node bench/hearing.mjs [status]   the models' status for the bench helper only
//   node bench/hearing.mjs            the bench; a way whose model doesn't count as installed for the helper is skipped,
//                                     transcribing nothing (it never asks for a model: no download)
// VOICES=Daniel,Samantha (default Daniel, Samantha, Karen, Moira; VOICES= for none); WAYS=speech:ctx,… (default all
// four); WORDS=<a JSON list> (default: wordList with the persona "Jarvis" and the fixed words); OUT (default /tmp/hearing).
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
const { understand } = await import('../meaning.mjs');
const { smallFill, phraseWords } = await import('../phrases.mjs');
const { wordList } = await import('../hearing.mjs');
const sets = JSON.parse(fs.readFileSync(path.join(SIDECAR, 'test', 'meaning-sets.json'), 'utf8'));
const fill = smallFill({ name: 'Jarvis', address: 'sir' });
const OUT = process.env.OUT || '/tmp/hearing', audio = path.join(OUT, 'audio');
fs.mkdirSync(audio, { recursive: true });
const list = process.env.WORDS ? JSON.parse(fs.readFileSync(process.env.WORDS, 'utf8')) : wordList({ persona: 'Jarvis' });
const listFile = path.join(OUT, 'words.json');
fs.writeFileSync(listFile, JSON.stringify(list));

const texts = [...sets.mustNot, ...Object.values(sets.shouldA).flat(), 'no', 'bring up Mission Control'];
const files = [];
const voices = (process.env.VOICES ?? 'Daniel,Samantha,Karen,Moira').split(',').filter(Boolean);
for (const voice of voices) texts.forEach((t, i) => { const f = path.join(audio, `${voice}-${i}.wav`); if (!fs.existsSync(f)) execFileSync('/usr/bin/say', ['-v', voice, '-o', f, '--file-format=WAVE', '--data-format=LEI16@16000', t]); files.push({ f, said: t, voice }); });
const mine = path.join(os.homedir(), 'Documents', 'roamies-reports', 'my-recordings'), tsv = path.join(mine, 'sentences.tsv');
if (fs.existsSync(tsv)) for (const row of fs.readFileSync(tsv, 'utf8').split('\n')) { const [name, said = ''] = row.split('\t'); const f = path.join(mine, String(name).trim()); if (name?.trim() && fs.existsSync(f)) files.push({ f, said: said.trim(), voice: 'his' }); }

/** Words wrong: word-level edit distance over the words said (lower case, no punctuation). */
function wordsWrong(heard, said) {
  const a = phraseWords(heard), b = phraseWords(said);
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return { wrong: d[a.length][b.length], of: b.length };
}
const meant = (t, alts = []) => understand(t, { fill, alts })?.action ?? null;

const WAYS = (process.env.WAYS ?? 'speech:ctx,speech:list,dictation:list,dictation-lm:list').split(',').map((w) => { const [engine, words] = w.split(':'); return { engine, words }; });
const report = { status, words: list.length, ways: [] };
for (const { engine, words } of WAYS) {
  if (status[engine === 'speech' ? 'withAlternatives' : 'dictation'] !== 'installed') { console.log(`${engine} + ${words}: skipped: its model counts as "${status[engine === 'speech' ? 'withAlternatives' : 'dictation']}" for the bench helper, not "installed"`); report.ways.push({ engine, words, skipped: true }); continue; }
  const r = spawnSync('/usr/bin/time', ['-l', HELPER, '--bench', words === 'list' ? listFile : words, engine, ...files.map((x) => x.f)], { maxBuffer: 1 << 26 });
  const peak = Number(/(\d+)\s+maximum resident set size/.exec(String(r.stderr))?.[1] ?? 0);
  const out = String(r.stdout).trim().split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l));
  const by = new Map(out.filter((o) => o.file).map((o) => [o.file, o]));
  const tally = {}, times = [];
  for (const x of files) {
    const o = by.get(x.f), k = x.voice;
    tally[k] ??= { files: 0, words: 0, wrong: 0, codeRight: 0, codeWrong: 0, codeMissed: 0, errors: 0 };
    const t = tally[k];
    t.files++;
    if (!o || o.error) { t.errors++; continue; }
    if (o.endToFinalMs != null) times.push(o.endToFinalMs);
    const w = wordsWrong(o.top, x.said); t.words += w.of; t.wrong += w.wrong;
    const want = meant(x.said), got = meant(o.top, o.alts);
    if (got === want) t.codeRight++; else if (got) t.codeWrong++; else t.codeMissed++;
  }
  for (const t of Object.values(tally)) t.wordsWrongPct = t.words ? Math.round((1000 * t.wrong) / t.words) / 10 : null;
  times.sort((a, b) => a - b);
  const way = { engine, words, exit: r.status, peakMB: Math.round(peak / 1048576), endToFinalMs: { median: times[times.length >> 1] ?? null, p90: times[Math.floor(times.length * 0.9)] ?? null }, tally, heard: out };
  report.ways.push(way);
  console.log(`${engine} + ${words}: exit ${r.status}; peak ${way.peakMB} MB; end of audio to final text: median ${way.endToFinalMs.median} ms, p90 ${way.endToFinalMs.p90} ms`);
  console.table(tally);
}
const file = path.join(OUT, `hearing-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(file, JSON.stringify(report, null, 2));
console.log(`→ ${file}`);
