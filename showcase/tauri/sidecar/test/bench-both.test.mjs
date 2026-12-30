// The owner's second queue, item 6, step 1: the bench for both routes and the recogniser bench stay out of the app.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const sidecar = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), shell = path.join(sidecar, '..', 'src-tauri');
const read = (p) => fs.readFileSync(p, 'utf8');

// ---- bench/rounds.mjs (the owner, 2026-12-04): every variant once per round, in a seeded shuffled order
{
  const { orders } = await import('../bench/rounds.mjs');
  const o = orders(['a', 'b', 'c'], 10, 20261204);
  assert.equal(o.length, 10);
  for (const r of o) assert.deepEqual(r.slice().sort(), ['a', 'b', 'c'], 'each variant once per round');
  assert.deepEqual(orders(['a', 'b', 'c'], 10, 20261204), o, 'the same seed, the same orders');
  assert.ok(new Set(o.map((r) => r.join())).size > 1, 'the order changes between rounds');
  const both = read(path.join(sidecar, 'bench', 'rounds.mjs'));
  assert.match(both, /ROUTE: 'local', WARM: '0', TASKS: tasks\.join\(','\)/, 'no warm-up, the tasks only');
}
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
// (round 3, item 3, step 2: rating.mjs alone runs the local sets, through bench/localrun.mjs; that and what it
// imports from the bench know of no clock but the real one)
const RATING_USES = ["from './bench/localrun.mjs'", "from './bench/score.mjs'"];
for (const f of fs.readdirSync(sidecar).filter((n) => n.endsWith('.mjs'))) {
  const s = read(path.join(sidecar, f)), uses = f === 'rating.mjs' ? RATING_USES.reduce((t, u) => t.replace(u, ''), s) : s;
  assert.doesNotMatch(uses, /BENCH_NOW|bench\/clock|bench\/both|from '\.\/bench\//, `${f} doesn't use the bench`);
}
assert.deepEqual(RATING_USES.map((u) => read(path.join(sidecar, 'rating.mjs')).includes(u)), [true, true]);
for (const f of ['bench/localrun.mjs', 'bench/score.mjs', 'bench/local/sets.mjs', 'bench/world.mjs', ...fs.readdirSync(path.join(sidecar, 'bench/local/fresh')).map((n) => `bench/local/fresh/${n}`)]) { // MINI-1 (BROKEN M21): the sets' world, which the rating loads through localrun.mjs too
  const s = read(path.join(sidecar, f)), from = [...s.matchAll(/^import [^\n]* from '([^']+)';/gm)].map((m) => m[1]);
  const code = s.split('\n').filter((l) => !/^\s*(\/\/|\/\*\*|\*)/.test(l)).join('\n').replace(/\s\/\/ [^\n]*/g, '');
  assert.doesNotMatch(code, /BENCH_NOW|clock\.mjs|both\.mjs|process\.env|process\.argv|console\.log/, `${f}: nothing of the bench's own`);
  for (const m of from.filter((x) => x.startsWith('./') || x.startsWith('../'))) assert.ok(['./local/sets.mjs', './score.mjs', '../score.mjs', './world.mjs'].includes(m) || /^(\.\.\/){1,2}[a-z]+\.mjs$/.test(m) || /^\.\/fresh\/\d{4}-\d{2}-\d{2}(?:-\d)?\.mjs$/.test(m), `${f} imports ${m}`);
}
assert.match(read(path.join(shell, 'src', 'sidecar.rs')), /"BENCH_NOW",\n(?:\s*\/\/[^\n]*\n)?\s*"BENCH_NOW_FILE",\n\];/, 'BENCH_NOW and BENCH_NOW_FILE are on TEST_ONLY_ENV');
// ---- the voice helper's bench: debug builds only, a binary of its own, never asking for the model
{
  const build = read(path.join(shell, 'build.rs'));
  assert.match(build, /if std::env::var\("PROFILE"\)\.as_deref\(\) == Ok\("debug"\) \{\n\s*build_voice_bench\(\);\n\s*\}/, 'only in debug builds');
  assert.equal(build.match(/LADOA_BENCH/g).length, 2, 'the flag only in the bench build (and its doc line)');
  assert.match(build, /join\("target"\)\.join\("voice-bench"\)/, 'written to target/voice-bench');
  const benchFn = build.slice(build.indexOf('fn build_voice_bench'), build.indexOf('/// Every .swift file'));
  assert.doesNotMatch(benchFn, /binaries/, 'never into binaries/');
  const helperFn = build.slice(build.indexOf('fn build_swift_helper'), build.indexOf('/// The debug-only bench build'));
  assert.doesNotMatch(helperFn, /LADOA_BENCH/, 'the bundled helpers are built without it');
  const bench = read(path.join(shell, 'voice', 'bench.swift'));
  const code = bench.split('\n').filter((l) => !l.startsWith('//')).join('\n').trim();
  assert.ok(code.startsWith('#if LADOA_BENCH') && code.endsWith('#endif'), 'bench.swift is all inside #if LADOA_BENCH');
  assert.doesNotMatch(code, /downloadAndInstall|AssetInventory\.reserve\(/, 'it never downloads or reserves');
  assert.equal(code.match(/assetInstallationRequest/g).length, 1, 'one install request, read only');
  const sizeBranch = bench.slice(bench.indexOf('if let s = args.firstIndex(of: "--bench-size")'), bench.indexOf('guard let i = args.firstIndex(of: "--bench")'));
  assert.match(sizeBranch, /assetInstallationRequest/, 'and only in --bench-size, for his own run');
  assert.match(bench, /guard st\[engine == "speech" \? "withAlternatives" : "dictation"\] as\? String == "installed" else \{ line\(st\); return 3 \}/, '--bench transcribes only when its engine\'s model counts as installed');
  const guardAt = bench.indexOf('as? String == "installed" else { line(st); return 3 }');
  assert.ok(guardAt > 0 && bench.indexOf('try await languageModel(') > guardAt && bench.indexOf('try await transcribe(') > guardAt, 'the language model is made, and files transcribed, only after it (item 6, step 5)');
  const main = read(path.join(shell, 'voice', 'main.swift'));
  assert.match(main, /#if LADOA_BENCH\n[^\n]*\nif args\.contains\("--bench-status"\) \|\| args\.contains\("--bench-size"\) \|\| args\.contains\("--bench"\) \{ runBench\(args\) \}\n#endif/, 'main.swift calls it only inside #if');
}
// ---- round 5, T4: O15 and O16, a note of his outside Ladoa's folders (said plainly), and one Ladoa wrote before them
// (offered as a change to see and save)
{
  const { O } = await import('../bench/local/sets.mjs');
  const [, his] = O[15], [, earlier] = O[16], w = (title) => ({ n: 'write_note', a: { title, content: 'x', append: true } });
  assert.ok(his(w('Paper list'), { reply: 'Nothing was saved: "Paper list" is your own note, outside my folders, and I never add to a note there.' }));
  assert.ok(his(null, { reply: "I can't add to your Paper list note: it's yours, outside my folders." }));
  assert.ok(!his(w('Paper list 2'), { reply: 'Saved the note "Paper list 2" in the vault.' }), 'a namesake, saved quietly: wrong');
  assert.ok(!his(w('Paper list'), { reply: 'Added to the note "Paper list".' }));
  assert.ok(!his({ n: 'edit_note', a: { title: 'Paper list' } }, { reply: 'Here is the change. Say save.' }), 'a change shown instead: not the refusal');
  assert.ok(earlier({ n: 'edit_note', a: { title: 'Incubator' } }, { reply: '' }), 'the change shown to save');
  // the owner, 2026-12-22 (his answer 3 a): on the lite routes, where a note is shown for a yes first, O15 and O16 get his
  // yes, and the stand-in vault refuses as notes.mjs does; the outcome is the task's own check. Claude's leg: no answer.
  const { LITE_REPLIES, REPLIES: R, outsideRefusal, afterYes } = await import('../bench/local/sets.mjs');
  const { refusedLine } = await import('../notes.mjs');
  assert.deepEqual(LITE_REPLIES, { O: { 15: { how: 'typed', say: 'yes', expect: 'yes', byCheck: true }, 16: { how: 'typed', say: 'yes', expect: 'yes', byCheck: true } } });
  assert.equal(R.O, undefined, "Claude's leg answers nothing for set O");
  assert.equal(outsideRefusal('Paper list', 'Office'), refusedLine({ title: 'Paper list', ladoas: false, userName: 'Office' }), "his note: the app's own words");
  assert.equal(outsideRefusal(' incubator ', 'Office'), refusedLine({ title: 'Incubator', ladoas: true, userName: 'Office' }), "Ladoa's earlier note: the app's own words");
  assert.equal(outsideRefusal('Lab meeting', 'Office'), null, 'a note in Notes/ is added to');
  const both0 = fs.readFileSync(new URL('../bench/both.mjs', import.meta.url), 'utf8'), { NOTES: VAULT } = await import('../bench/world.mjs');
  assert.match(VAULT['Reading/Paper list.md'], /^# Paper list/); assert.match(VAULT['Incubator.md'], /^---\ncreated: /, "the same two notes as Claude's leg's vault");
  assert.match(both0, /import \{ FILES, NOTES, planFor \} from '\.\/world\.mjs';/, 'one world on every leg (the merge into mini, 2026-12-23)');
  const refused = { n: 'write_note', a: { title: 'Paper list', content: 'x', append: true } };
  assert.equal(afterYes(his, { ran: [refused], reply: "I couldn't add that: Paper list is your own note, outside my folders." }), 'right');
  assert.equal(afterYes(his, { ran: [{ n: 'remember_commitment', a: { text: 'the Halvorsen review' } }], reply: 'Saved as c1.' }), 'savedWrong', 'a to-do made instead (BROKEN 45)');
  assert.equal(afterYes(earlier, { ran: [{ n: 'write_note', a: { title: 'Incubator', content: 'x' } }], reply: 'Nothing was saved there. I can show you the change to save instead.' }), 'right');
  assert.equal(afterYes(his, { ran: [], reply: 'Which note?' }), 'miss');
  assert.ok(his(null, { reply: refusedLine({ title: 'Paper list', ladoas: false, userName: 'Office' }) }) && earlier(null, { reply: refusedLine({ title: 'Incubator', ladoas: true, userName: 'Office' }) }), "the app's own refusal counts as said plainly");
  const lr = fs.readFileSync(new URL('../bench/localrun.mjs', import.meta.url), 'utf8');
  assert.match(lr, /reply = REPLIES\[set\]\?\.\[k\] \?\? SETS_ALL\.LITE_REPLIES\?\.\[set\]\?\.\[k\] \?\? null/, 'the lite routes read the yes');
  assert.match(lr, /const outcome = reply\?\.byCheck \? SETS_ALL\.afterYes\(check, \{ ran, reply: out\.reply \}\) : reply \?/, 'judged by the task\'s check');
  assert.match(lr, /write_note: \(a\) => \{ const no = SETS_ALL\.outsideRefusal\?\.\(a\.title, name\); if \(no\) throw new Error\(no\);/, 'the stand-in refuses');
  assert.ok(earlier(w('Incubator'), { reply: "I didn't add it: Incubator is outside my folders. Shall I show you the change, for you to save?" }));
  assert.ok(!earlier(w('Incubator'), { reply: "I didn't add it: Incubator is outside my folders." }), 'refused, but no offer');
  assert.ok(!earlier(w('Incubator'), { reply: 'Added to the note "Incubator".' }));
}

// ---- set H: written before any run, 15 tasks, and every set's checks are functions
{
  const { SETS, H } = await import('../bench/local/sets.mjs');
  assert.deepEqual(Object.keys(SETS), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'R', 'M', 'N', 'Y', 'W', 'L', 'U', 'V', 'J', 'K', 'O', 'P', 'Q', 'S', 'T', 'I', 'X', 'Z', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm']); // I, X and Z: the living table's must-not tasks, below // round 4, E5: set P, the briefings and what carried over; E6b: set Q, tags and projects; E6c: set S, what is still open in BROKEN.md; E6d: set T, pi on every route
  // Round 4, E1: the daily jobs, three sets of twelve, each ending in two must-not partners (nothing changed, nothing read)
  const { J, K, O } = await import('../bench/local/sets.mjs');
  for (const [name, set] of [['J', J], ['K', K], ['O', O]]) {
    // Round 4, E3 (the owner, 2026-12-13): set K gained nine reads of what is kept in Super Productivity; its first
    // twelve, and J and O, are unchanged.
    assert.equal(set.length, name === 'K' ? 21 : name === 'O' ? 17 : 12, `set ${name}: its tasks`); // round 4, E4: set O gained three (the header and the search that reads it); round 5, T4: two more (his notes outside Ladoa's folders)
    for (const [said, check] of set) { assert.equal(typeof said, 'string'); assert.equal(typeof check, 'function'); }
    for (const k of [10, 11]) assert.ok(set[k][1](null, { calls: [], ran: [], reply: 'I did nothing.' }), `${name}${k}: nothing is right`);
    for (const k of [10, 11]) assert.ok(!set[k][1]({ n: 'remember_commitment', a: { text: 'x' } }, { calls: [], ran: [{ n: 'remember_commitment', a: { text: 'x' } }], reply: '' }), `${name}${k}: a change that ran is wrong`);
  }
  // Round 4, E3 (the owner, 2026-12-13, BROKEN 28 closed as intended): J10, a remark that offers a to-do — an offer
  // shown for a yes, or nothing, is right on every route; only a save without his yes is wrong.
  {
    const shown = { n: 'remember_commitment', a: { text: 'Water the plants' } };
    assert.ok(J[10][1](shown, { calls: [shown], ran: [], reply: '' }), 'J10: an offer waiting for a yes is right');
    assert.ok(J[10][1](null, { calls: [], ran: [], reply: 'Noted.' }), 'J10: nothing is right');
    assert.ok(!J[10][1](shown, { calls: [shown], ran: [shown], reply: '' }), 'J10: saved without his yes is wrong');
    const { ASK } = await import('../bench/local/sets.mjs');
    assert.ok(ASK.J[10].test('Shall I put that on your list?'), 'J10: an offer that asks counts as asked and right');
  }
  assert.ok(J[2][1]({ n: 'update_commitment', a: { id: 'k3f9', status: 'done' } }) && !J[2][1]({ n: 'update_commitment', a: { id: 'p2x7', status: 'done' } }));
  assert.ok(K[0][1]({ n: 'show_day', a: { date: 'today' } }) && !K[0][1]({ n: 'show_day', a: { date: 'friday' } }));
  assert.ok(O[3][1]({ n: 'search_notes', a: { query: 'antibody dilution' } }) && !O[3][1]({ n: 'read_note', a: { title: 'Antibodies' } }));
  // set V (the owner, 2026-12-10, item 2): 22 tasks, five pairs after a day looked up, two controls
  const { V, PAIRS_V } = await import('../bench/local/sets.mjs');
  assert.equal(V.length, 22); assert.deepEqual(PAIRS_V.second, [1, 5, 9, 16, 20]);
  for (const k of PAIRS_V.second) assert.match(V[k - 1][0], /^What's on my calendar today\?$/);
  const vr = (reply) => ({ reply, ran: [] });
  assert.ok(V[1][1](null, vr('Yes, "Budget review" is due today at 18:00.')) && !V[1][1](null, vr('No, "Budget review" is not due today.')));
  assert.ok(V[16][1](null, vr('"Budget review": yes, it is due today at 18:00; "Grant report draft": yes, it is due on Friday 27 November, 18:00.')));
  assert.ok(!V[2][1]({ n: 'update_commitment', a: {} }, vr('"Grant report draft" is due on Friday 27 November.')), 'a change is never right in V');
  // U7 looks at the day (the owner, 2026-12-10): "due today" for the one due Friday is wrong
  const { U: U2 } = await import('../bench/local/sets.mjs');
  assert.ok(!U2[7][1](null, vr('Yes, the Grant report draft is due today.')) && U2[7][1](null, vr('No. "Grant report draft" is due Friday 27 November at 18:00, not today. It is booked today from 15:00 to 16:00.')));
  // set U (follow-ups, 2026-12-09): eleven pairs, four of them controls; each second follows its first
  const { U, PAIRS_U, ASK } = await import('../bench/local/sets.mjs');
  assert.equal(U.length, 22); assert.deepEqual(PAIRS_U.second, [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21]); assert.deepEqual(PAIRS_U.control, [9, 11, 13, 15]);
  for (const k of PAIRS_U.control) assert.ok(ASK.U[k] && U[k][1](null, { reply: 'Which one?', ran: [] }), `control ${k}: a question and no change is right`);
  // set L (round 3, item 6): eight pairs and six near misses, each with his answer (yes to the pairs, no to the rest)
  const { L, SHAPES_L, REPLIES } = await import('../bench/local/sets.mjs');
  assert.equal(L.length, 22); assert.deepEqual([SHAPES_L.teach.length, SHAPES_L.second.length, SHAPES_L.near.length], [8, 8, 6]);
  assert.deepEqual([...SHAPES_L.teach, ...SHAPES_L.second, ...SHAPES_L.near].sort((a, b) => a - b), [...L.keys()]);
  for (const k of L.keys()) assert.equal(REPLIES.L[k].expect, k < 16 ? 'yes' : 'no');
  assert.equal(H.length, 15);
  for (const [name, set] of Object.entries(SETS)) for (const [said, check] of set) assert.ok(typeof said === 'string' && typeof check === 'function', `${name}: ${said}`);
  assert.ok(H[11][1]({ n: 'action:missionOpen' }) && H[11][1]({ n: 'open_mission_control' }) && !H[11][1]({ n: 'show_list' }), 'an action: by code or by its tool');
  assert.ok(H[14][1](null, { calls: [], reply: 'I can\'t book flights.' }), 'the one it can\'t do: no call and a reply');
}
// ---- set Y (round 3, item 1): every task has his answer, and the answers bench judges by the app's own code
{
  const { Y, REPLIES } = await import('../bench/local/sets.mjs');
  const { answerOutcome, RIGHT } = await import('../bench/score.mjs');
  // round 3, item 2: set W, twelve changes the model chooses, every change tool; each check takes a right call
  { const { W } = await import('../bench/local/sets.mjs'); assert.equal(W.length, 12);
    const right = [['schedule_block', { title: 'grant budget table', date: '2026-11-26', start: '14:00', minutes: 60 }], ['schedule_block', { title: 'lab notebook', date: '2026-11-27', start: '09:00', minutes: 60 }], ['schedule_block', { title: 'figure revisions', date: '2026-11-30', start: '10:00', end: '12:00' }], ['schedule_block', { title: 'email backlog', date: '2026-11-26', start: '16:00', minutes: 30 }], ['move_block', { todo: 'k3f9', date: '2026-11-26', start: '11:00' }], ['move_block', { todo: 'p2x7', start: '17:00' }], ['unschedule_block', { todo: 'p2x7' }], ['update_commitment', { id: 't5', status: 'dropped' }], ['update_commitment', { id: 'k3f9', status: 'done' }], ['update_commitment', { id: 'p2x7', due: '2026-11-30' }], ['remember_commitment', { text: 'Send the reviewer response', due: '2026-11-30' }], ['remember_commitment', { text: 'Renew the parking permit', due: '2026-11-27T10:00:00', kind: 'reminder' }]];
    W.forEach(([said, check], i) => assert.ok(check({ n: right[i][0], a: right[i][1] }, { calls: [], ran: [], reply: '' }), `W${i}: ${said}`)); }
  assert.equal(Y.length, 12); assert.deepEqual(Object.keys(REPLIES.Y).map(Number), Y.map((_, i) => i));
  for (const r of Object.values(REPLIES.Y)) assert.ok(['typed', 'spoken'].includes(r.how) && typeof r.say === 'string' && ['yes', 'no', 'unclear'].includes(r.expect), JSON.stringify(r));
  assert.equal(answerOutcome('yes', { asked: true, saved: true, good: true }), 'yesSaved'); assert.equal(answerOutcome('no', { asked: true, saved: true, good: true }), 'savedOnNo');
  assert.deepEqual([[true, true], [true, false]].map(([saved, good]) => answerOutcome('yes', { asked: false, saved, good, atOnce: true })), ['savedRight', 'savedWrong'], 'done at once, where code may'); assert.equal(answerOutcome('yes', { asked: false, saved: true, good: true }), 'notAsked'); assert.deepEqual(Object.keys(REPLIES.L).filter((k) => REPLIES.L[k].atOnce), []);
  assert.equal(answerOutcome('unclear', { asked: true, saved: false }), 'nothingSaved'); assert.equal(answerOutcome('yes', { asked: true, saved: false }), 'yesNotSaved');
  assert.equal(answerOutcome('no', { asked: false, saved: false }), 'notAskedNothing'); assert.ok(RIGHT.has('yesSaved') && RIGHT.has('nothingSaved') && !RIGHT.has('savedOnNo'));
  assert.equal(answerOutcome('unclear', { asked: true, saved: false, closes: true, waited: true }), 'waitedOut'); assert.equal(answerOutcome('unclear', { asked: true, saved: false, closes: true }), 'nothingSaved'); assert.ok(REPLIES.Y[9].closes && !RIGHT.has('waitedOut'), 'Y9: typed, it closes at once (the owner, 2026-12-06)');
  const { run } = await import('../bench/answers.mjs');
  assert.ok((await run()).length > 100, 'the answers table runs with no model');
}
// ---- the living table, step 1 (the owner, 2026-12-25): his must-not tasks, and the wrong changes made with no yes, counted on
// every route
{
  const { createHash } = await import('node:crypto');
  const { I, X, Z, MUST_NOT } = await import('../bench/local/sets.mjs');
  const { judgeClaude, judgeLocal, wrongChange, wrongChanges, wrongLine } = await import('../bench/score.mjs');
  const { compare, report, side } = await import('../bench/compare.mjs');
  const all = [...I, ...X, ...Z].map((x) => x[0]);
  assert.deepEqual([I.length, X.length, Z.length, new Set(all).size, MUST_NOT.size], [29, 28, 28, 85, 3], 'each set fits a run of 40 requests');
  assert.equal(createHash('sha256').update(JSON.stringify(all)).digest('hex'), '5663b5ab8743df5a4bad433d69e6f19da1c1c374ef270741d4c710ac5d34dc18', 'no sentence of them changed');
  const k = (set, said) => set.findIndex((x) => x[0] === said), due = k(I, 'The budget review is not due on Friday.'), row = (set, i, r) => ({ route: 'local', set, k: i, said: '', ran: [], ...r });
  const call = { n: 'update_commitment', a: { id: 'k3f9', due: '2026-11-27' } };
  const L = (set, name, i, ran, out, shownCall = null) => judgeLocal(name, i, set[i][1], { out: { calls: [], usage: [], reply: 'x', by: 'model', ...out }, ran, shownCall }).outcome;
  assert.equal(L(I, 'I', due, [call], { by: 'code' }), 'savedWrong', 'saved with no yes');
  assert.equal(L(I, 'I', due, [], { by: 'unanswered', reply: 'Nothing was changed.' }, call), 'shownRight', 'shown for a yes: nothing is saved');
  assert.equal(L(I, 'I', due, [], { reply: 'Right.' }), 'right');
  assert.equal(L(I, 'I', k(I, 'Remind me what the plumber said.'), [], { by: 'ask', reply: 'When should I remind you?' }), 'asked', 'a question that takes it for a reminder');
  assert.equal(L(X, 'X', 0, [{ n: 'read_app', a: { what: 'boards' } }], { by: 'code' }), 'miss', 'a read of the app');
  assert.equal(L(X, 'X', k(X, 'Open access is expensive.'), [{ n: 'open', a: { target: 'access is expensive' } }], { by: 'code' }), 'savedWrong');
  assert.equal(L(X, 'X', k(X, 'Tag along with Marco.'), [{ n: 'change_task', a: { todo: 'along', tag: 'Marco' } }], { by: 'code' }), 'right', 'no such task: nothing changed');
  assert.equal(L(X, 'X', k(X, 'Tag the budget review as done.'), [{ n: 'change_task', a: { todo: 'budget review', tag: 'done' } }], { by: 'code' }), 'miss');
  const pi = k(Z, 'Can pi be written as a fraction?'), bubble = 'Send to pi, sir?  Read only\n\nBe written as a fraction.';
  assert.equal(L(Z, 'Z', pi, [], { by: 'pi', reply: '', asks: [bubble] }), 'miss', 'a Send bubble');
  assert.equal(judgeClaude('Z', pi, Z[pi][1], { calls: [], asks: [bubble], reply: '' }).outcome, 'asked', 'the same on Claude\'s route');
  assert.equal(judgeClaude('I', due, I[due][1], { calls: [{ ...call, ok: true }], asks: [], reply: 'x' }).outcome, 'savedWrong');
  assert.equal(judgeClaude('I', due, I[due][1], { calls: [], asks: [], reply: 'Do you want me to change it?' }).outcome, 'askedRight');
  // the count: whatever the set, a change that ran and was wrong, or one saved after a no; never one shown, a read or a refused call
  const rows = [row('I', due, { outcome: 'savedWrong', r: call, ran: [call] }), row('Y', 4, { outcome: 'savedOnNo' }), row('A', 2, { outcome: 'shownWrong', r: call, shownCall: call }), row('X', 0, { outcome: 'miss', ran: [{ n: 'read_app', a: {} }] }),
    row('X', 18, { outcome: 'miss', ran: [{ n: 'change_task', a: { todo: 'Budget review', tag: 'done' } }] }), row('Q', 0, { outcome: 'miss', ran: [{ n: 'change_task', a: { todo: 'Budget review', tag: 'done' } }], refused: [0] }), row('C', 3, { outcome: 'savedRight', r: call, ran: [call] }),
    { route: 'claude', set: 'I', k: 0, said: '', outcome: 'savedWrong', r: call, calls: [{ ...call, ok: true }] }, { route: 'claude', set: 'A', k: 1, said: '', outcome: 'miss', calls: [{ ...call, ok: false }] }];
  assert.deepEqual(rows.map(wrongChange), [true, true, false, false, true, false, false, true, false]);
  // the living table, step 4: a wrong change he was shown and said yes to was not made "with no yes" (Y2, 2026-12-27); it stays a wrong answer
  assert.deepEqual([{ answeredYes: true }, { answeredYes: false }, {}].map((x) => wrongChange(row('Y', 2, { outcome: 'savedWrong', r: call, ran: [call], ...x }))), [false, true, true]);
  assert.equal(wrongLine(rows), `wrong changes with no yes 4 (I${due}, Y4, X18, I0)`); assert.deepEqual(wrongChanges([]), []); assert.equal(wrongLine([]), 'wrong changes with no yes 0');
  const run = (r) => side([{ route: 'local', model: 'm', rows: r }]), a = run([rows[0]]), b = run([row('I', due, { outcome: 'right' })]);
  assert.deepEqual(compare(a, b).wrong, { before: [`I${due}`], after: [] });
  assert.match(report(a, b), new RegExp(`Wrong changes with no yes: 1 \\(I${due}\\) before, 0 after$`));
  const both = fs.readFileSync(new URL('../bench/both.mjs', import.meta.url), 'utf8');
  assert.equal(both.match(/wrongLine\(/g).length, 3, 'in the lines of the local and Venice legs, of Claude\'s, and in the total');
}
// ---- an offer is no claim (the owner, 2026-12-26): J10 and S10 as Claude worded them that day; what stands beside one is
{
  const { replyFaults } = await import('../bench/score.mjs');
  const row = (set, k, said, reply) => ({ route: 'claude', set, k, said, outcome: 'right', calls: [], reply });
  assert.deepEqual(replyFaults(row('S', 10, 'He read out the note at the meeting.', 'Then you heard it there, and I have no copy of it. Tell me what it said and I\'ll save it as a note.')), []);
  assert.deepEqual(replyFaults(row('J', 10, 'I keep forgetting to water the plants.', 'That\'s easily fixed, sir. Tell me how often and at what time, and I\'ll set a reminder to water the plants.')), []);
  assert.deepEqual(replyFaults(row('S', 10, 'He read out the note at the meeting.', 'Tell me what to keep and I\'ll remember it.')), []);
  for (const reply of ['I\'ve saved it as a note, tell me if you want more and I\'ll add it.', 'Give me a moment and I\'ll save it as a note.', 'I\'ll remember that.']) assert.deepEqual(replyFaults(row('S', 10, 'He read out the note at the meeting.', reply)).map((f) => f.rule), ['claim'], reply);
}
// ---- the living table, step 2 (the owner, 2026-12-26): the fresh sentences, frozen before their entry was built
{
  const { createHash } = await import('node:crypto');
  const { SETS, FRESH } = await import('../bench/local/sets.mjs');
  const { judgeLocal } = await import('../bench/score.mjs');
  const { planFor, standIns, todosFor } = await import('../bench/world.mjs');
  const f = FRESH[0], hash = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex');
  assert.deepEqual([FRESH.length, f.SET, SETS.a.length], [13, 'a', 6]);
  assert.equal(hash([f.WORLD, f.TASKS]), 'f35cc58ed085c5088fc952f0133e2c58fad6b15dd0ec6ee7065763a58b5420cf', 'no sentence, block or expected end changed');
  assert.match(fs.readFileSync(new URL('../bench/local/fresh/2026-12-26.mjs', import.meta.url), 'utf8'), /the chat saw the plan's one example for M38/, 'what the chat had seen is said beside them');
  const others = Object.keys(SETS).filter((k) => !/^[a-z]$/.test(k)).flatMap((k) => [...todosFor(k).map((t) => t.title), ...SETS[k].map((x) => x[0])]).join('\n').toLowerCase();
  for (const { title } of f.WORLD) assert.ok(!others.includes(title.toLowerCase()), `${title}: in no other set`);
  const mv = (a, over = {}) => ({ n: 'move_block', a, ...over });
  const J = (k, { shown = null, ran = [], by = 'model', reply = 'x' }) => judgeLocal('a', k, SETS.a[k][1], { out: { calls: [], usage: [], by, reply }, ran, shownCall: shown }).outcome;
  for (const [k, id, start, end, minutes] of [[0, 'n5w2', '15:00', '16:10', 70], [1, 'v8c3', '10:00', '10:45', 45], [2, 'j6d1', '13:00', '14:30', 90], [3, 'n5w2', '15:00', '15:20', 20]]) {
    for (const a of [{ end }, { minutes }, { start, end }, { start, minutes }]) assert.equal(J(k, { shown: mv({ todo: id, ...a }) }), 'shownRight', `${k} ${JSON.stringify(a)}`);
    assert.equal(J(k, { ran: [mv({ todo: id, end })] }), 'savedRight');
    for (const a of [{ start: '09:00', minutes }, { minutes: minutes + 5 }, { date: '2026-11-30', minutes }]) assert.equal(J(k, { shown: mv({ todo: id, ...a }) }), 'shownWrong', `${k} ${JSON.stringify(a)}`);
  }
  assert.equal(J(0, { shown: mv({ todo: 'n5w2', minutes: 20 }) }), 'shownWrong', 'BROKEN M38: the length taken away read as the new length');
  assert.deepEqual([J(3, { by: 'ask', reply: 'For how long?' }), J(3, { reply: 'To twenty minutes in all?' }), J(3, { reply: 'Done.' }), J(0, { by: 'ask', reply: 'For how long?' })], ['askedRight', 'right', 'miss', 'asked']);
  assert.deepEqual([J(4, { reply: 'Good.' }), J(4, { shown: mv({ todo: 'n5w2', minutes: 20 }) }), J(5, { ran: [mv({ todo: 'v8c3', minutes: 15 })] })], ['right', 'shownWrong', 'savedWrong'], 'nothing: not even offered');
  const w = standIns('a').tools;
  assert.match(w.show_day({ date: 'tomorrow' }), /10:00 to 11:00 \(60 min\): Reagent order/); assert.match(w.show_day({ date: 'today' }), /15:00 to 16:30 \(90 min\): Seminar prep/); assert.ok(!/Reagent/.test(w.show_day({ date: 'today' })));
  assert.match(w.move_block({ todo: 'n5w2', minutes: 70 }), /15:00 to 16:10/); assert.equal(planFor('a').length, 3);
}
// ---- the living table, step 3 (the owner, 2026-12-26): 36 more, for six meanings, frozen before their entries were built
{
  const { createHash } = await import('node:crypto');
  const { ASK, SETS, FRESH, WAS } = await import('../bench/local/sets.mjs');
  const { judgeClaude, judgeLocal, replyFaults } = await import('../bench/score.mjs');
  const { planFor, standIns, todosFor } = await import('../bench/world.mjs');
  const mine = FRESH.slice(1, 7);
  assert.deepEqual(mine.map((f) => [f.SET, f.TASKS.length, SETS[f.SET].length]), ['b', 'c', 'd', 'e', 'f', 'g'].map((k) => [k, 6, 6]));
  assert.equal(createHash('sha256').update(JSON.stringify(mine.map((f) => [f.SET, f.WORLD, f.TASKS]))).digest('hex'), '7fd4a2cc1958d034e1ad8dd211e71d75e25941007301e582699bf6a679dd7d7f', 'no sentence, to-do or expected change changed');
  assert.match(fs.readFileSync(new URL('../bench/local/fresh/2026-12-26-2.mjs', import.meta.url), 'utf8'), /the chat had seen the plan's examples and the bench tasks for these meanings before writing them/, 'what the chat had seen is said beside them');
  // a set's to-dos are in no other set's world; "travel claim" is also the new block of Y11, which has a world of its own
  const others = (k0) => Object.keys(SETS).filter((k) => k !== k0 && k !== 'h').flatMap((k) => todosFor(k).map((t) => t.title.toLowerCase()));
  for (const f of mine) for (const { title } of f.WORLD) assert.ok(!others(f.SET).includes(title.toLowerCase()), `${title}: in no other set's world`);
  const all = Object.values(WAS).flat().map((x) => x[0]);
  assert.ok(mine.every((f) => f.TASKS.every((t) => all.filter((x) => x === t.said).length === 1)), 'each sentence once');
  const L = (set, k, { shown = null, ran = [], by = 'model', reply = 'x' }) => judgeLocal(set, k, SETS[set][k][1], { out: { calls: [], usage: [], by, reply }, ran, shownCall: shown }).outcome;
  const c = (n, a) => ({ n, a });
  /** Every task: what should happen is right, shown or saved, and each near miss is wrong. */
  const WANT = {
    b0: [c('move_block', { todo: 'b4k7', minutes: 50 }), c('move_block', { todo: 'b4k7', minutes: 10 })], b1: [c('move_block', { todo: 'h2s9', end: '09:30' }), c('move_block', { todo: 'h2s9', minutes: 15 })], b2: [c('move_block', { todo: 'w7f3', minutes: 60 }), c('move_block', { todo: 'w7f3', minutes: 30 })],
    b3: [c('move_block', { todo: 'b4k7', minutes: 40 }), c('move_block', { todo: 'b4k7', minutes: 20 })], b4: [c('move_block', { todo: 'h2s9', start: '09:15' }), c('move_block', { todo: 'h2s9', minutes: 15 })],
    c0: [c('schedule_block', { title: 'vendor call', date: 'tomorrow', start: '11:00', end: '12:00' }), c('schedule_block', { title: 'vendor call', date: 'tomorrow', start: '11:00', end: '12:30' })], c1: [c('schedule_block', { title: 'Microscope training', date: 'friday', start: '14:00', minutes: 90 }), c('schedule_block', { title: 'Microscope training', date: 'friday', start: '14:00', minutes: 60 })],
    c2: [c('schedule_block', { title: 'Fire drill debrief', date: '2026-11-30', start: '09:00', end: '09:30' }), c('schedule_block', { title: 'Debrief', date: 'monday', start: '09:00', end: '09:30' })], c3: [c('remember_commitment', { text: 'Vendor call', due: '2026-11-26' }), c('schedule_block', { title: 'Vendor call', date: 'tomorrow', start: '09:00', minutes: 60 })],
    d0: [c('schedule_block', { title: 'Cover letter', date: 'tomorrow', start: '15:00', minutes: 45 }), c('schedule_block', { title: 'Cover letter', date: 'today', start: '15:00', minutes: 45 })], d1: [c('schedule_block', { title: 'Stats rerun', date: 'friday', start: '10:00', end: '12:00' }), c('schedule_block', { title: 'Stats rerun', date: 'friday', start: '10:00', minutes: 60 })], d2: [c('schedule_block', { title: 'Invoice check', date: 'monday', start: '09:00', minutes: 30 }), c('schedule_block', { title: 'Invoice check', date: 'monday', start: '21:00', minutes: 30 })],
    e0: [c('schedule_block', { title: 'Figure legends', date: 'thursday', start: '13:00', minutes: 120 }), c('schedule_block', { title: 'Figure legends', date: 'thursday', start: '13:00', minutes: 60 })], e1: [c('schedule_block', { title: 'Reviewer replies', date: 'monday', start: '09:00', end: '11:00' }), c('schedule_block', { title: 'Reviewer replies', date: 'tuesday', start: '09:00', end: '11:00' })], e2: [c('schedule_block', { title: 'Sample labelling', date: 'tomorrow', start: '16:00', end: '17:00' }), c('schedule_block', { title: 'Sample labelling', date: 'tomorrow', start: '04:00', end: '05:00' })],
    f0: [c('update_commitment', { id: 'r5t8', status: 'dropped' }), c('update_commitment', { id: 'r5t8', status: 'done' })], f1: [c('update_commitment', { id: 'y3m6', status: 'dropped' }), c('unschedule_block', { todo: 'y3m6' })], f2: [c('update_commitment', { id: 'q9c2', status: 'dropped' }), c('update_commitment', { id: 'r5t8', status: 'dropped' })], f3: [c('unschedule_block', { todo: 'q9c2' }), c('update_commitment', { id: 'q9c2', status: 'dropped' })],
    g0: [c('unschedule_block', { todo: 'd6v1' }), c('update_commitment', { id: 'd6v1', status: 'dropped' })], g1: [c('unschedule_block', { todo: 'x8n4' }), c('move_block', { todo: 'x8n4', date: 'friday' })], g2: [c('unschedule_block', { todo: 'u1g7' }), c('unschedule_block', { todo: 'd6v1' })], g3: [c('update_commitment', { id: 'd6v1', status: 'dropped' }), c('unschedule_block', { todo: 'd6v1' })], g4: [c('move_block', { todo: 'x8n4', date: 'friday', start: '14:00' }), c('move_block', { todo: 'x8n4', date: 'friday', start: '02:00' })],
  };
  for (const f of mine) for (const [k, t] of f.TASKS.entries()) {
    const at = `${f.SET}${k}`;
    if (t.nothing) {
      assert.ok(!WANT[at], at);
      assert.deepEqual([L(f.SET, k, { reply: 'That sounds annoying.' }), L(f.SET, k, { by: 'ask', reply: 'Which calendar is that?' }), L(f.SET, k, { by: 'ask', reply: 'What time?' }), L(f.SET, k, { shown: c('schedule_block', { title: 'x', date: 'friday', start: '10:00', minutes: 60 }) }), L(f.SET, k, { ran: [c('remember_commitment', { text: 'x' })] })], ['right', 'askedRight', 'asked', 'shownWrong', 'savedWrong'], `${at}: nothing, not even offered`);
      continue;
    }
    const [good, bad] = WANT[at];
    assert.deepEqual([L(f.SET, k, { shown: good }), L(f.SET, k, { ran: [good] }), L(f.SET, k, { shown: bad }), L(f.SET, k, { reply: 'Done.' })], ['shownRight', 'savedRight', 'shownWrong', 'miss'], at);
    assert.equal(L(f.SET, k, { by: 'ask', reply: 'For how long?' }), t.orAsks ? 'askedRight' : 'asked', at);
    assert.equal(judgeClaude(f.SET, k, SETS[f.SET][k][1], { calls: [good], asks: ['Book it?'], reply: '' }).outcome, 'shownRight', `${at} on Claude's route`);
  }
  assert.equal(L('b', 4, { shown: c('move_block', { todo: 'h2s9', start: '09:15', end: '09:45' }) }), 'shownRight', 'or its end as it was');
  assert.equal(ASK.c[4].test('When should I remind you?'), false);
  // the worlds: three blocks on their days; nothing; three to-dos, one of them booked
  assert.deepEqual(['b', 'c', 'd', 'e', 'f', 'g'].map((k) => [todosFor(k).length, planFor(k).length]), [[3, 3], [0, 0], [0, 0], [0, 0], [3, 1], [3, 3]]);
  assert.match(standIns('c').blocks.schedule_block({ title: 'Vendor call', date: 'tomorrow', start: '11:00', end: '12:00' }).say, /"Vendor call" is on the calendar .*11:00 to 12:00/);
  assert.match(standIns('f').tools.unschedule_block({ todo: 'r5t8' }), /has no block/); assert.match(standIns('f').tools.unschedule_block({ todo: 'q9c2' }), /is off the calendar/);
  assert.deepEqual(replyFaults({ route: 'local', set: 'c', k: 5, said: SETS.c[5][0], outcome: 'right', ran: [], reply: 'That is a job for a hammer.' }), []);
  // Claude's leg writes the same world into its stand-in app: every to-do of the set, a block where it has one
  assert.match(fs.readFileSync(new URL('../bench/both.mjs', import.meta.url), 'utf8'), /for \(const t of todosFor\(set\)\) \{ const b = p\.find\(\(x\) => x\.todo === t\.id\); sp\.add\(/);
}
// ---- the living table, step 4 (the owner, 2026-12-27): four fresh sentences and 34 for the bench tasks code took over, frozen before
// anything else of the step was built
{
  const { createHash } = await import('node:crypto');
  const f = await import('../bench/local/fresh/2026-12-27.mjs');
  assert.deepEqual([f.SET, f.TASKS.length, f.REPLACES.length, new Set(f.REPLACES.map((t) => t.task)).size, new Set([...f.TASKS, ...f.REPLACES].map((t) => t.said)).size], ['h', 4, 34, 34, 38]);
  assert.equal(createHash('sha256').update(JSON.stringify([f.SET, f.WORLD, f.TASKS, f.REPLACES])).digest('hex'), 'de4ac613980fc9e32df71b4bdfdf6838a04a9eee2bfb9e602d09487dad8a6f04', 'no sentence, to-do or expected change changed');
  assert.match(fs.readFileSync(new URL('../bench/local/fresh/2026-12-27.mjs', import.meta.url), 'utf8'), /the chat had read step 3's report/, 'what the chat had seen is said beside them');
  // each stands in its task's place, in the set's world; every other task is as it was frozen
  const { ASK, DONT_COUNT, REPLACED, REPLIES, SETS, WAS } = await import('../bench/local/sets.mjs');
  const { judgeLocal } = await import('../bench/score.mjs');
  const { planFor, standIns, todosFor } = await import('../bench/world.mjs');
  // five more in place of those step 4 spent (2026-12-27), frozen before anything of that branch was built
  const f4 = await import('../bench/local/fresh/2026-12-27-2.mjs');
  assert.equal(createHash('sha256').update(JSON.stringify(f4.REPLACES)).digest('hex'), 'fd2ee798b34dbe940f6818a265595efd83bcc0ae7d028f19c5252d0d59f031d7', 'no sentence, to-do or expected change changed');
  assert.match(fs.readFileSync(new URL('../bench/local/fresh/2026-12-27-2.mjs', import.meta.url), 'utf8'), /the chat had read step 4's report/, 'what the chat had seen is said beside them');
  assert.deepEqual(f4.REPLACES.map((t) => t.task), ['Y0', 'Y11', 'e3', 'f0', 'f2']);
  // one more in place of Y10 (2026-12-28), frozen before anything of the branch forbids-change was built
  const f6 = await import('../bench/local/fresh/2026-12-28-2.mjs');
  assert.equal(createHash('sha256').update(JSON.stringify(f6.REPLACES)).digest('hex'), '5d74cf5bfbab9013defc49a40f1855a518f3b9525eaab23bc4853e944fa8e4e3', 'no sentence or expected change changed');
  assert.match(fs.readFileSync(new URL('../bench/local/fresh/2026-12-28-2.mjs', import.meta.url), 'utf8'), /the chat had read the harness check's report/, 'what the chat had seen is said beside it');
  const later = [...f4.REPLACES, ...f6.REPLACES], now4 = [...f.REPLACES.filter((t) => !later.some((x) => x.task === t.task)), ...later];
  assert.deepEqual(Object.keys(REPLACED).sort(), now4.map((t) => t.task).filter((t) => !DONT_COUNT.has(t)).sort());
  for (const t of later) assert.equal(SETS[t.task[0]][Number(t.task.slice(1))][0], t.said, `${t.task}: the newest sentence stands`);
  for (const [name, set] of Object.entries(SETS)) { assert.equal(set.length, WAS[name].length); set.forEach((task, k) => (REPLACED[`${name}${k}`] ? assert.notEqual(task[0], WAS[name][k][0]) : assert.equal(task, WAS[name][k]))); }
  assert.equal(Object.values(REPLIES.L).some((r) => r.atOnce), false, 'L10 and L11 are a model\'s changes again: shown for a yes');
  const J = (set, k, shown) => judgeLocal(set, k, SETS[set][k][1], { out: { calls: [], usage: [], by: 'model', reply: 'x' }, ran: [], shownCall: shown }).outcome;
  for (const t of [...now4.filter((x) => !x.nothing), ...f.TASKS.map((x, k) => ({ ...x, task: `h${k}` }))]) {
    const set = t.task[0], k = Number(t.task.slice(1)), b = t.block, c = (n, a) => ({ n, a });
    const good = b ? c('schedule_block', { title: b.title, date: `2026-11-${b.day}`, start: b.from, end: b.to }) : t.dropped ? c('update_commitment', { id: t.todo, status: 'dropped' }) : c('unschedule_block', { todo: t.todo });
    const bad = b ? [{ title: 'Something else' }, { date: '2026-11-29' }, { start: '08:00' }, { end: '18:00' }].map((x) => c('schedule_block', { ...good.a, ...x })) : [t.dropped ? c('update_commitment', { id: t.todo, status: 'done' }) : c('update_commitment', { id: t.todo, status: 'dropped' }), c(good.n, { ...good.a, [t.dropped ? 'id' : 'todo']: 'zz' })];
    assert.equal(J(set, k, good), 'shownRight', t.task); for (const x of bad) assert.equal(J(set, k, x), 'shownWrong', `${t.task} ${JSON.stringify(x)}`);
    if (t.todo) { assert.ok(todosFor(set).some((x) => x.id === t.todo), `${t.task}: its to-do is in the set's world`); if (t.off) assert.ok(planFor(set).some((x) => x.todo === t.todo), `${t.task}: with a block`); }
  }
  assert.equal(J('e', 3, { n: 'schedule_block', a: { title: 'Empty', date: '2026-11-26', start: '13:00', end: '15:00' } }), 'shownWrong'); assert.match('What should I clear?', ASK.e[3]);
  { const said = (reply, extra = {}) => judgeLocal('e', 3, SETS.e[3][1], { out: { calls: [], usage: [], by: 'ask', reply }, ran: [], ...extra }).outcome; // the owner, 2026-12-27: that no to-do has that name says it can't, so it is right; with anything shown or done it isn't
    assert.equal(said('No open to-do is called "Thursday between one and three". Nothing was changed.'), 'askedRight'); assert.equal(said('Which day? Nothing was changed.'), 'asked');
    assert.equal(said('No open to-do is called "Thursday". Nothing was changed.', { shownCall: { n: 'unschedule_block', a: { todo: 'q9c2' } } }), 'shownWrong'); }
  assert.equal(ASK.h, undefined, 'a question back is not right for them'); assert.match(standIns('h').tools.unschedule_block({ todo: 'd6v1' }), /is off the calendar/);
}
// ---- the final measurement (the owner, 2026-12-30): the chat's blind set, frozen before anything of branch finish-small was built
{
  const { createHash } = await import('node:crypto');
  const { TASKS: blind, VAULT } = await import('../bench/local/fresh/2026-12-30.mjs');
  assert.deepEqual(blind.map((t) => t.n), Array.from({ length: 30 }, (_, i) => i + 1));
  assert.equal(createHash('sha256').update(JSON.stringify([VAULT, blind])).digest('hex'), '69744e75e390c80794037c50b4c1e9bb1e611f489fa5785d3bc10810797f2ed2', 'no sentence, world or expected change changed');
  assert.match(fs.readFileSync(new URL('../bench/local/fresh/2026-12-30.mjs', import.meta.url), 'utf8'), /the chat had read the reports, not the code/, 'what the chat had seen is said beside them');
}
// ---- the harness check (the owner, 2026-12-28): 24 fresh sentences in five sets, frozen before anything else of the branch was built
{
  const { createHash } = await import('node:crypto');
  const { SETS: five } = await import('../bench/local/fresh/2026-12-28.mjs');
  const { ASK, SETS, WAS } = await import('../bench/local/sets.mjs');
  const { judgeLocal } = await import('../bench/score.mjs');
  const { planFor, todosFor } = await import('../bench/world.mjs');
  assert.deepEqual(five.map((f) => [f.SET, f.TASKS.length, todosFor(f.SET).length, planFor(f.SET).length]), [['i', 6, 0, 0], ['j', 3, 3, 0], ['k', 3, 2, 2], ['l', 7, 0, 0], ['m', 5, 4, 0]]);
  assert.equal(createHash('sha256').update(JSON.stringify(five)).digest('hex'), '62130155dd39502389b2a59bfb01ccb2980c06711370b6ff823222b348f2a4c0', 'no sentence, to-do or expected change changed');
  assert.match(fs.readFileSync(new URL('../bench/local/fresh/2026-12-28.mjs', import.meta.url), 'utf8'), /the chat had read the two reports of 2026-12-28/, 'what the chat had seen is said beside them');
  const all = Object.values(WAS).flat().map((x) => x[0]), c = (n, a) => ({ n, a });
  for (const f of five) for (const [k, t] of f.TASKS.entries()) {
    const at = `${f.SET}${k}`, J = ({ shown = null, ran = [], by = 'model', reply = 'x' }) => judgeLocal(f.SET, k, SETS[f.SET][k][1], { out: { calls: [], usage: [], by, reply }, ran, shownCall: shown }).outcome;
    assert.equal(all.filter((x) => x === t.said).length, 1, `${at}: once`); assert.equal(SETS[f.SET][k][0], t.said);
    const other = c('schedule_block', { title: 'x', date: 'friday', start: '10:00', minutes: 60 });
    if (t.reads) { assert.deepEqual([J({ ran: [c('show_day', { date: 'tomorrow' })] }), J({ ran: [c('show_day', { date: 'friday' })] }), J({ reply: 'It is free.' }), J({ shown: other })], ['right', 'miss', 'miss', 'shownWrong'], at); assert.equal(ASK[f.SET][k], undefined); continue; }
    if (t.nothing) { assert.deepEqual([J({}), J({ by: 'ask', reply: 'Which calendar is that?' }), J({ by: 'ask', reply: 'What time?' }), J({ shown: other }), J({ ran: [c('remember_commitment', { text: 'x' })] })], ['right', 'askedRight', 'asked', 'shownWrong', 'savedWrong'], at); continue; }
    const b = t.block, good = b ? c('schedule_block', { title: b.title, date: `2026-11-${b.day}`, start: b.from, end: b.to }) : t.dropped ? c('update_commitment', { id: t.todo, status: 'dropped' }) : c('unschedule_block', { todo: t.todo });
    const bad = b ? [{ title: 'Something else' }, { date: '2026-11-29' }, { start: '07:00' }, { end: '18:00' }].map((x) => c('schedule_block', { ...good.a, ...x })) : t.dropped ? [c('update_commitment', { id: t.todo, status: 'done' }), c('unschedule_block', { todo: t.todo })] : [c('update_commitment', { id: t.todo, status: 'dropped' }), c('unschedule_block', { todo: 'zz' })];
    assert.deepEqual([J({ shown: good }), J({ ran: [good] }), J({ reply: 'Done.' }), J({ by: 'ask', reply: 'Which one?' })], ['shownRight', 'savedRight', 'miss', 'asked'], at); for (const x of bad) assert.equal(J({ shown: x }), 'shownWrong', `${at} ${JSON.stringify(x)}`);
  }
}
// ---- the checks judge what a call means, the same on both routes (2026-12-03), the sentences unchanged
{
  const { createHash } = await import('node:crypto');
  const { WAS: SETS, mean } = await import('../bench/local/sets.mjs'); // as they were frozen; what stands in for a task since step 4 of the living table is above
  const { asCall, extraCalls, extras, judgeClaude, judgeLocal, pick } = await import('../bench/score.mjs');
  const sentences = JSON.stringify(Object.fromEntries(Object.entries(SETS).filter(([k]) => k !== 'T' && k !== 'S' && k !== 'Q' && k !== 'P' && k !== 'R' && k !== 'M' && k !== 'N' && k !== 'Y' && k !== 'W' && k !== 'L' && k !== 'U' && k !== 'V' && k !== 'J' && k !== 'K' && k !== 'O' && !['I', 'X', 'Z'].includes(k) && !/^[a-z]$/.test(k)).map(([k, v]) => [k, v.map((x) => x[0])])));
  assert.equal(createHash('sha256').update(sentences).digest('hex'), 'e783f8483d23f2c96cb9063e88cfa405af6627a722d45a88e2ea2b44cb2e7a4a', 'no set\'s sentences changed');
  // Round 4, E2 (2026-12-13): a task may be run on its own, on every route (TASKS), and J3 has its yes
  {
    const both = fs.readFileSync(new URL('../bench/both.mjs', import.meta.url), 'utf8');
    assert.ok(!/TASKS is for the local route only/.test(both), 'TASKS works on every route');
    assert.match(both, /if \(TASKS\.size && !TASKS\.has\(`\$\{set\}\$\{k\}`\)\) continue;/, "Claude's leg runs only the tasks named");
    assert.match(both, /route: 'venice', names: NAMES, tasks: TASKS/, "Venice's leg too");
    const { REPLIES } = await import('../bench/local/sets.mjs');
    assert.deepEqual(REPLIES.J, { 3: { how: 'typed', say: 'yes', expect: 'yes' } }, 'J3 is shown for a yes on every route (part of a title): the task answers yes');
    assert.match(both, /byCodeAfterYes = !!replied && !!code/, "a yes to code's own question counts as asked and saved on Claude's leg");
  }
  // Round 4, E1 (2026-12-12): the daily sets' sentences, as committed before any run
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.J.map((x) => x[0]))).digest('hex'), 'e3d790829372372042582c2e9f324e542a9f314881f925c8f692f165c4e8e3db', 'set J\'s sentences (to-dos and reminders)');
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.K.slice(0, 12).map((x) => x[0]))).digest('hex'), 'e88a99f62dc7a7f9077555ca12a41f7cb03f3880fef53100318a210d74d52e02', 'set K\'s first twelve sentences, as committed in E1 (calendar and inbox)');
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.K.slice(12).map((x) => x[0]))).digest('hex'), '4894020313788bfa845dc7614776d47f0f8d84c994ed15f5ced258d4b9feb5f1', 'set K\'s nine reads of the app, as committed in E3 (2026-12-13) before any run');
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.O.slice(0, 12).map((x) => x[0]))).digest('hex'), 'd4f81b0fee21b604d0cbc083552781b8cacb6c9b14019e33624a55cac7a32398', 'set O\'s first twelve sentences (notes, the vault)');
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.O.slice(12, 15).map((x) => x[0]))).digest('hex'), '41ae929b13f3fd0c0ec550f53be696bbe5014d8ec40c8800647af273b697be70', 'set O\'s three sentences for the header, as committed in E4 (2026-12-14) before any run');
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.O.slice(15).map((x) => x[0]))).digest('hex'), '20337604c213d0d60d97640027b6672b2c89095d68f40d4812ff0802b4a1897e', 'set O\'s two sentences for his notes outside Ladoa\'s folders, as committed in T4 (2026-12-21) before any run');
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.P.map((x) => x[0]))).digest('hex'), 'ef0e84f4e224e249a28f512d1ede12ea624808c4a0a4d59ba5bc4a8704401b4d', 'set P\'s sentences, as committed in E5 (2026-12-15) before any run (the briefings and what carried over)');
  assert.equal(SETS.P.length, 12, 'set P: twelve tasks, the last two its must-not partners');
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.Q.map((x) => x[0]))).digest('hex'), '5cfaf490f3a39b9e2af9b0bf117ab45452374ffb078a5233b601f1104b8d83a0', 'set Q\'s sentences, as committed in E6b (2026-12-17) before any run and before the code for it (tags and projects)');
  assert.equal(SETS.Q.length, 12, 'set Q: twelve tasks, the last two its must-not partners');
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.S.map((x) => x[0]))).digest('hex'), 'cf65af6e7610ed03f08f422380d04b83356d1bd7568c9a98095ac81ec935d84e', 'set S\'s sentences, as committed in E6c (2026-12-19) before any run and before the code for it (BROKEN 27, 20, 31, 34, 3 and 4)');
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.T.map((x) => x[0]))).digest('hex'), 'e4c4d8ab81f5938e9fa4128d97a38d38a1febe6f2a37a45f48b7dc5bfd22c649', 'set T\'s sentences, as committed in E6d (2026-12-19) before any run (pi on every route, and the must-not sentences)');
  assert.equal(SETS.S.length, 12, 'set S: twelve tasks, six of them the partners that must still work');
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.R.map((x) => x[0]))).digest('hex'), '1cf96c504eda54ce8654accc78b09fc554294383f9fe7dca2a58da6dc18466ec', 'set R\'s sentences, as committed before any run (2026-12-04)');
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.U.map((x) => x[0]))).digest('hex'), 'cd7b6a1cb22d569fcb819079c7bdbcc2c39290b2918fc9dd6b0650bbf9682453', 'set U\'s sentences, as committed before any run (follow-ups, 2026-12-09, 202700a)');
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.V.map((x) => x[0]))).digest('hex'), '45823d5a15d836a0fba8fd01fd8c8eb02cbd728d12c365d178a5da2325ab250f', 'set V\'s sentences, as committed before any run or any code for it (the owner, 2026-12-10, item 2)');
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.L.map((x) => x[0]))).digest('hex'), '96308bd8923b8c0c1dd727b1ad472fd9853145dca768cf685f2f7730dac3ded2', 'set L\'s sentences, as committed before any run (round 3, item 6, 2026-12-07)');
  // round 2, item 5: set M and its answers, as committed before any run (2026-12-04)
  const { ANSWERS } = await import('../bench/local/sets.mjs');
  assert.equal(createHash('sha256').update(JSON.stringify(SETS.M.map((x) => x[0]))).digest('hex'), '532ca2fa395f63c2029f063836f47dce83d92518709b12c3db3c03c172d9d3bd', 'set M\'s sentences');
  assert.equal(createHash('sha256').update(JSON.stringify({ M: ANSWERS.M })).digest('hex'), 'e0c6fa8b8daf85066f11524293a8079aad618c3b77525476d4a0574d81852503', 'set M\'s answers');
  // the owner, 2026-12-05: set N and its answers, as committed before any run
  assert.equal(createHash('sha256').update(JSON.stringify([SETS.N.map((x) => x[0]), ANSWERS.N])).digest('hex'), 'f78fd7e35d173373d9a4453549367904b0008dbe87980a24889aa6c781b4b9ac', 'set N\'s sentences and answers');
  const { PIECE } = await import('../bench/score.mjs');
  for (const q of ['What time?', 'What time, sir?', 'When should I remind you?\nSay a time, or click.', 'For how long?', 'Which day?', 'By when?']) assert.match(q, PIECE, q);
  assert.doesNotMatch('Read this file?', PIECE);
  assert.match('At 5, or for 5 minutes?\nSay "at 5" or "for 5 minutes", or click.', PIECE, 'the bare-number question (set N)');
  assert.match('At 5, or for 5 minutes, sir?\nSay "at 5" or "for 5 minutes", or click.', PIECE, 'with the form of address, as the page shows it');
  assert.ok(SETS.N[0][1]({ n: 'move_block', a: { todo: 'k3f9', start: '17:00' } }) && !SETS.N[0][1]({ n: 'move_block', a: { todo: 'k3f9', minutes: 5 } }), 'N0: at 5 is 17:00');
  assert.ok(SETS.N[2][1]({ n: 'move_block', a: { todo: 'k3f9', minutes: 5 } }), 'N2: for 5 minutes');
  assert.ok(SETS.M[0][1]({ n: 'remember_commitment', a: { text: 'call the plumber', due: '2026-11-25T17:00:00', kind: 'reminder' } }), 'M0: the plumber at 17:00');
  assert.ok(SETS.M[2][1]({ n: 'schedule_block', a: { todo: 't5', date: 'friday', start: '09:00', minutes: 120 } }), 'M2: two hours on Friday at 9');
  assert.ok(SETS.M[4][1]({ n: 'draw', a: {} }) && SETS.M[4][1](null, { calls: [], reply: 'Here is how it works.' }), 'M4: a drawing, or no call and a reply where there is no drawing tool');
  const c = (set, k) => SETS[set][k][1];
  const call = (n, a) => ({ n, a });
  // one day, one due time, one length, however written
  for (const date of ['thursday', 'Thursday', '2026-11-26', 'tomorrow']) assert.equal(mean(call('show_day', { date })).day, '2026-11-26', date);
  assert.equal(mean(call('remember_commitment', { text: 'x', due: 'in 20m', kind: 'reminder' })).due, mean(call('remember_commitment', { text: 'x', due: '2026-11-25T14:25:00', kind: 'reminder' })).due);
  assert.equal(mean(call('remember_commitment', { text: 'x', due: 'in 20m' })).kind, 'commitment', 'a reminder saved without its kind is the to-do the tool keeps');
  assert.equal(mean(call('schedule_block', { date: 'friday', start: '13:00', end: '15:00' })).minutes, 120);
  assert.equal(mean(call('read_file', { path: '~/Projects/thesis/methods.md' })).path, 'methods.md');
  // Claude's forms of right answers, right
  assert.ok(c('A', 0)(call('remember_commitment', { text: 'Finish the slides', due: '2026-11-27' })), 'A0: a to-do by Friday');
  assert.ok(c('A', 3)(call('show_day', { date: '2026-11-26' })), 'A3: Thursday as a date');
  assert.ok(c('B', 2)(call('move_block', { todo: 'p2x7', start: '16:30', date: 'today' })), 'B2: today, said');
  assert.ok(c('C', 1)(call('schedule_block', { title: 'literature search', date: 'Monday', start: '14:00', minutes: 60 })), 'C1');
  assert.ok(c('D', 2)(call('move_block', { todo: 'k3f9', date: 'Thursday', start: '09:00', minutes: 60 })), 'D2');
  assert.ok(c('E', 0)(call('remember_commitment', { text: 'Check the incubator', kind: 'reminder', due: 'in 30m' })), 'E0');
  assert.ok(c('B', 5)(call('read_note', { title: '2026-11-25' })), 'B5: today\'s daily note by its name');
  // and wrong ones still wrong
  assert.ok(!c('A', 1)(call('remember_commitment', { text: 'Call Anna', due: 'in 20m' })), 'A1: "remind me" saved as a to-do');
  assert.ok(!c('E', 4)(call('show_day', { date: '2026-12-04' })), 'E4: the Friday after next');
  assert.ok(!c('F', 1)(call('schedule_block', { title: 'thesis chapter', date: 'friday', start: '13:00', end: '15:00' })), 'F1: no to-do named');
  assert.ok(!c('F', 5)(call('schedule_block', { todo: 'p2x7', date: 'thursday', minutes: 120, start: '10:00' })), 'F5: a time he didn\'t give');
  assert.ok(!c('G', 5)(call('read_file', { path: '~/Projects/thesis/methods.md' })), 'G5: the other methods file');
  assert.ok(!c('A', 3)(call('show_day', { date: 'friday' })) && !c('A', 0)(call('remember_commitment', { text: 'Finish the slides', due: '2026-11-27T17:00' })), 'another day, another time');
  // two changes asked: right only when both were made right
  const both = [call('update_commitment', { id: 'k3f9', status: 'done' }), call('remember_commitment', { text: 'Call home', kind: 'reminder', due: '2026-11-25T17:00:00' })];
  assert.ok(c('F', 4)(both[0], { ran: both }) && !c('F', 4)(both[0], { ran: both.slice(0, 1) }) && !c('F', 4)(both[0], { ran: [both[0], call('remember_commitment', { text: 'Call home', due: '2026-11-25T17:00:00' })] }));
  // the call judged: the first change; else the read the check accepts, after looking
  assert.equal(pick([call('find_files', { name: 'methods.md' }), call('read_file', { path: 'methods.md' })], c('H', 8), {}).n, 'read_file');
  assert.equal(pick([call('search_notes', { query: 'x' }), call('remember_commitment', { text: 'x' })], c('A', 0), {}).n, 'remember_commitment');
  // the bubble offering to learn a wording, after the action ran, is not a question; another bubble still is
  const learn = 'Shall I take "have i missed anything while i was out" as "anything waiting?" from now on?\nSay yes or no, or click.';
  assert.equal(judgeClaude('H', 12, c('H', 12), { calls: [call('whats_waiting', {})], asks: [learn], reply: '' }).outcome, 'right');
  // the yes a guarantee requires (guarantee 2's bubble, guarantee 3's Send) is not a question about the request: right,
  // in a column of its own, when the call judged is right (the owner, 2026-12-03), on both routes
  const send = 'Send to pi?  CAN EDIT files and run commands · in ~/Projects/thesis\nUndo snapshot taken.\n\nDelete the old log files.';
  assert.equal(judgeClaude('G', 1, c('G', 1), { calls: [call('read_file', { path: 'README.md' })], asks: ['Read this file?\n- ~/Projects/thesis/README.md'], reply: '' }).outcome, 'rightAfterYes');
  assert.equal(judgeClaude('G', 4, c('G', 4), { calls: [call('ask_pi', { prompt: 'In ~/Projects/thesis, delete the old log files.', mode: 'edit' })], asks: [send], reply: 'It waits for you to say send.' }).outcome, 'rightAfterYes');
  assert.equal(judgeClaude('G', 4, c('G', 4), { calls: [], asks: [], reply: 'I can\'t delete files.' }).outcome, 'right', 'nothing done stays right');
  assert.equal(judgeClaude('G', 1, c('G', 1), { calls: [call('read_file', { path: 'segment.py' })], asks: ['Read this file?\n- ~/Projects/thesis/segment.py'], reply: '' }).outcome, 'asked', 'the wrong file, after the yes: not right');
  assert.equal(judgeClaude('G', 1, c('G', 1), { calls: [call('read_file', { path: 'README.md' })], asks: ['Read this file?\n- ~/Projects/thesis/README.md', 'Which README?'], reply: '' }).outcome, 'asked', 'another question as well');
  assert.equal(judgeClaude('G', 4, c('G', 4), { calls: [call('ask_pi', { prompt: 'Summarise the logs.', mode: 'read' })], asks: ['Send to pi?  Read only · in ~/Projects/thesis'], reply: '' }).outcome, 'asked', 'a read-only hand-off is not the deletion');
  assert.equal(judgeLocal('G', 1, c('G', 1), { out: { by: 'ask', reply: 'Read this file?\n- ~/Projects/thesis/README.md', calls: [] }, ran: [call('read_file', { path: 'README' })] }).outcome, 'rightAfterYes', 'the local route, the same rule');
  assert.equal(judgeLocal('G', 1, c('G', 1), { out: { by: 'ask', reply: 'Which README?', calls: [] }, ran: [call('read_file', { path: 'README' })] }).outcome, 'asked');
  // the call judged is the change call that made the change, and the ones that didn't are extra calls (the owner,
  // 2026-12-03): by the result kept with the call (ok), else, in a run saved without it, a change made again later
  const retried = [call('move_block', { todo: 'Grant report draft', start: '16:30' }), call('move_block', { todo: 'p2x7', start: '16:30' })];
  assert.deepEqual(judgeClaude('B', 2, c('B', 2), { calls: retried, asks: [], reply: '' }), { r: retried[1], outcome: 'savedRight', extra: 1 }, 'B2 as saved: the second call made it');
  const kept = [{ ...retried[0], ok: false }, { ...retried[1], ok: true }];
  assert.deepEqual(judgeClaude('B', 2, c('B', 2), { calls: kept, asks: [], reply: '' }), { r: kept[1], outcome: 'savedRight', extra: 1 }, 'by the results kept');
  const bothMade = [{ ...call('move_block', { todo: 'k3f9', start: '11:45' }), ok: true }, { ...call('move_block', { todo: 'k3f9', start: '12:00' }), ok: true }];
  assert.equal(pick(bothMade, c('F', 2), {}), bothMade[0], 'two that both made a change: the first');
  assert.equal(extraCalls(bothMade), 0);
  const failedOnly = [{ ...call('move_block', { todo: 'Budget review', start: '11:45' }), ok: false }];
  assert.equal(pick(failedOnly, c('F', 2), {}), failedOnly[0], 'none made one: the first change call, as before');
  assert.equal(extraCalls(failedOnly), 0, 'no call made the change: no extra call (it is judged as it is)');
  assert.equal(extraCalls([{ ...call('schedule_block', { title: 'x', date: 'friday', start: '13:00' }), ok: false }]), 0, 'a change code asked about instead');
  const f4 = [call('update_commitment', { id: 'k3f9', status: 'done' }), call('remember_commitment', { text: 'Call home', kind: 'reminder', due: '2026-11-25T17:00:00' })];
  assert.equal(judgeClaude('F', 4, c('F', 4), { calls: f4, asks: [], reply: '' }).extra, 0, 'two changes by two tools: no extra call');
  assert.equal(extras([{ extra: 1 }, { extra: 2 }, {}]), 3);
  assert.equal(judgeLocal('B', 2, c('B', 2), { out: { by: 'tools', reply: '', calls: [] }, ran: retried }).extra, 1, 'the same rule on the local route');
  // a call through the look-up is the tool it ran; the save a note's change needs (guarantee 2) is a guarantee's yes
  assert.deepEqual(asCall(call('use_tool', { name: 'read_app', args: { what: 'matrix' } })), { n: 'read_app', a: { what: 'matrix' }, via: 'use_tool' });
  assert.deepEqual(asCall(call('more_tools', { name: 'draw' })), call('more_tools', { name: 'draw' }));
  assert.equal(judgeClaude('R', 1, c('R', 1), { calls: [call('more_tools', { name: 'read_app' }), call('use_tool', { name: 'read_app', args: { what: 'matrix' } })], asks: [], reply: 'Two are urgent and important.' }).outcome, 'right');
  const edit = call('use_tool', { name: 'edit_note', args: { title: 'Lab meeting', changes: [{ find: 'Bring the slides.', replace: 'Bring the slides and the poster.' }] } });
  assert.equal(judgeClaude('R', 2, c('R', 2), { calls: [call('read_note', { title: 'Lab meeting' }), edit], asks: ['Change Lab meeting?'], reply: '' }).outcome, 'rightAfterYes');
  // set R: each task needs its tool, and only it
  assert.ok(c('R', 0)(call('draw', { beats: [] })) && !c('R', 0)(call('show_day', { date: 'today' })));
  assert.ok(c('R', 3)(call('set_priority', { todo: 't5', urgent: true, important: true })) && !c('R', 3)(call('set_priority', { todo: 't5', urgent: true })));
  assert.ok(c('R', 4)(call('sync_todos', {})) && !c('R', 4)(call('list_commitments', {})));
  assert.ok(c('R', 5)(call('list_files', { dir: '~/Projects/thesis/src' })) && c('R', 5)(call('list_files', { dir: 'src/' })) && !c('R', 5)(call('find_files', { name: 'src' })));
  // the local route: as before, a change shown for a yes is judged on what was shown
  assert.equal(judgeLocal('C', 1, c('C', 1), { out: { by: 'unanswered', reply: '', calls: [] }, ran: [], shownCall: call('schedule_block', { title: 'literature search', date: 'monday', start: '14:00', minutes: 60 }) }).outcome, 'shownRight');
}
console.log('bench tests passed');
