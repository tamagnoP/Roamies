// The owner, 2026-12-27, safety check 7: "could not reach it" is never shown as "empty" (BROKEN M75). A folder, a note, a file,
// a record or the list that is there and can't be read is said to be so, wherever the app would otherwise say there is nothing.
// Made-up files, their permissions taken away. Super Productivity being closed: test/calendar.test.mjs. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { placesIn } from './settingsfiles.mjs';

if (process.getuid?.() === 0) { console.log('unread: skipped (root reads everything)'); process.exit(0); }
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ladoa-unread-')));
process.env.LADOA_ROOT = path.join(home, 'Ladoa');
const { createNotes } = await import('../notes.mjs'); const { createFiles } = await import('../files.mjs'); const { createLedger } = await import('../ledger.mjs');
const { createPi, loadSettings, readState, stateProblem, writeState } = await import('../pi.mjs'); const { tail } = await import('../diagnostics.mjs'); const { createLiteRunner } = await import('../lite.mjs');
const { morningText, eveningText } = await import('../briefing.mjs');
const shut = async (p, f) => { const was = fs.statSync(p).mode; fs.chmodSync(p, 0); try { return await f(); } finally { fs.chmodSync(p, was & 0o777); } };
const S = loadSettings(home), vault = S.vault;

// ---- the notes
{
  const n = createNotes({ home, userName: 'Office' }), t = (x) => n.tools.find((y) => y.name === x);
  await t('write_note').execute({ title: 'Seminar', content: 'The adapter is in the drawer.' });
  fs.mkdirSync(path.join(vault, 'Papers')); fs.writeFileSync(path.join(vault, 'Papers', 'Z.md'), 'The adapter, again.\n');
  const search = (query, ctx = { seePrivate: true }) => t('search_notes').execute({ query }, ctx);
  await shut(path.join(vault, 'Papers'), async () => {
    assert.equal(await search('again'), 'No note mentions "again".\n(1 folder in the vault couldn\'t be read, so it wasn\'t searched: Papers.)');
    assert.match(await search('adapter'), /^- Seminar[^]*couldn't be read, so it wasn't searched: Papers\.\)$/, 'also beside what was found');
    await assert.rejects(t('read_note').execute({ title: 'Z' }, { seePrivate: true }), /There's no note called "Z"[^]*1 folder in the vault couldn't be read/);
    assert.match(n.live(), /\(1 note\)[^]*1 folder in the vault couldn't be read/);
  });
  await shut(path.join(vault, 'Notes', 'Seminar.md'), async () => {
    assert.match(await search('drawer'), /^No note mentions "drawer"\.\n\(1 note couldn't be read, so it wasn't searched: Seminar\.\)$/);
    assert.doesNotMatch(await search('drawer', {}), /has no notes yet/, 'nor to Claude, whichever way it is counted'); assert.doesNotMatch(await search('drawer', {}), /Seminar/, 'Claude is never given its title: whether it is private isn\'t known');
  });
  await shut(vault, async () => {
    await assert.rejects(async () => search('adapter'), /The notes vault couldn't be read \(EACCES\)/); await assert.rejects(async () => t('read_note').execute({ title: 'Seminar' }), /The notes vault couldn't be read/);
    assert.match(n.live(), /couldn't be read \(EACCES\)/); assert.doesNotMatch(n.live(), /0 notes/);
  });
  assert.equal(await search('nothing like it'), 'No note mentions "nothing like it".', 'and with all of it read, as before');
}
// ---- today's daily note, on the local and Venice routes: not there, and there but shut
{
  const run = (readDaily) => createLiteRunner({ tool: () => null, todos: async () => [], readDaily })('read_daily', {});
  assert.deepEqual(await run(async () => ''), { ok: true, text: 'Today\'s daily note is empty.' });
  const { dailyText } = await import('../daily.mjs'); const f = path.join(vault, 'today.md');
  assert.equal(await dailyText(f, 100), '', 'not made yet'); fs.writeFileSync(f, 'x'.repeat(200)); assert.equal((await dailyText(f, 100)).length, 100);
  await shut(f, async () => { const r = await run(() => dailyText(f, 100)); assert.equal(r.ok, false); assert.match(r.text, /Today's daily note couldn't be read \(EACCES\)/); });
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8'); assert.equal((side.match(/readDaily: async \(\) => \{[^\n]*dailyText\(/g) ?? []).length, 2);
}
// ---- the project folders
{
  const w = path.join(home, 'Documents', 'cells'); fs.mkdirSync(path.join(w, 'raw'), { recursive: true }); fs.writeFileSync(path.join(w, 'a.txt'), 'nothing\n'); fs.writeFileSync(path.join(w, 'raw', 'plate.txt'), 'plate nine\n');
  const { writeSettings } = await import('./settingsfiles.mjs'); writeSettings(home, { project: '~/Documents/cells', projects: ['~/Documents/cells'], fileContents: 'free' });
  const f = createFiles({ home, userName: 'Office', ask: async () => 'yes', words: () => 'search my files for plate' }), t = (x) => f.tools.find((y) => y.name === x), ctx = { local: true, seePrivate: true, heard: 'search my files for plate', turn: 1 };
  await shut(path.join(w, 'raw'), async () => {
    assert.match(await t('search_files').execute({ text: 'plate' }, ctx), /^No file in ~\/Documents\/cells has "plate"\.[^]*1 folder couldn't be read, so it wasn't searched: ~\/Documents\/cells\/raw\./);
    assert.match(await t('find_files').execute({ name: 'plate' }, ctx), /^No file with "plate" in its name[^]*1 folder couldn't be read/);
  });
  await shut(path.join(w, 'raw', 'plate.txt'), async () => assert.match(await t('search_files').execute({ text: 'plate' }, ctx), /1 file couldn't be read, so it wasn't searched: ~\/Documents\/cells\/raw\/plate\.txt\./));
}
// ---- what left the Mac today
{
  const file = path.join(home, 'ledger.jsonl'), l = createLedger({ file, now: () => Date.now() });
  assert.match(l.left(), /^Nothing went to the provider today\./, 'no record yet: nothing went'); assert.equal(l.problem(), '');
  l.record({ kind: 'request', provider: 'anthropic', model: 'm', tokens: { new: 1, cacheRead: 0, cacheWrite: 0, out: 1 } });
  await shut(file, async () => { assert.equal(l.left(), 'I can\'t say what left the Mac today: the record of it couldn\'t be read (EACCES).'); assert.equal(l.problem(), 'EACCES'); assert.equal(l.prune(), 0); });
  const { buildPage } = await import('../mission.mjs'); assert.match(fs.readFileSync(new URL('../mission.mjs', import.meta.url), 'utf8'), /s\.ledgerProblem/); assert.ok(buildPage);
}
// ---- pi's records, in the briefings
{
  const pi = createPi({ home, userName: 'Office' }), records = placesIn(home).piRecords, today = new Date();
  assert.deepEqual([...pi.tasksOn(today)], []); assert.ok(!pi.tasksOn(today).unread);
  await shut(records, async () => { assert.equal(pi.tasksOn(today).unread, true); });
  const unread = Object.assign([], { unread: true });
  assert.match(eveningText({ pi: unread }, 0), /couldn't read what pi was asked/i); for (let i = 0; i < 6; i++) assert.doesNotMatch(eveningText({ pi: unread }, i), /nothing to do|wasn't asked|No work/);
  assert.match(morningText({ todos: { open: 1, today: 0, overdue: 0 }, plan: [], taken: 0, pi: unread }, 0), /couldn't read what pi was asked/i);
}
// ---- the plan: state.json there and not read. Nothing is lost by the next write either
{
  const dir = S.dir, file = placesIn(home).stateFile; fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.rmSync(file, { force: true }); assert.equal(stateProblem(dir), '', 'none yet');
  writeState(dir, { calendar: { started: true } }); assert.equal(stateProblem(dir), '');
  await shut(file, async () => assert.equal(stateProblem(dir), 'EACCES'));
  fs.writeFileSync(file, '{"calendar":{"started":true},"li'); assert.equal(stateProblem(dir), 'damaged'); assert.deepEqual(readState(dir), {});
  writeState(dir, { project: 'x' }); const kept = fs.readdirSync(path.dirname(file)).filter((n) => /^state\.json\.unread-/.test(n)); assert.equal(kept.length, 1, 'the one that couldn\'t be read is kept beside it');
  assert.equal(fs.readFileSync(path.join(path.dirname(file), kept[0]), 'utf8'), '{"calendar":{"started":true},"li'); assert.deepEqual(readState(dir), { project: 'x' });
  for (let i = 0; i < 8; i++) { const m = morningText({ todos: { open: 1, today: 0, overdue: 0 }, plan: [], planUnread: true, taken: 0, pi: [] }, i); assert.match(m, /couldn't read today's plan/i); assert.doesNotMatch(m, /Nothing is planned|calendar is clear|Nothing is on the calendar/); }
  const cal = fs.readFileSync(new URL('../calendar.mjs', import.meta.url), 'utf8'); assert.equal((cal.match(/stateProblem\(/g) ?? []).length, 3, 'the outline, the briefing and show_day');
}
// ---- the to-do list: a file that can't be read is not a damaged one: it stays where it is, and is never written over
{
  const { spawnSync } = await import('node:child_process'), file = placesIn(home).memoryFile; fs.mkdirSync(path.dirname(file), { recursive: true });
  const text = JSON.stringify({ version: 1, commitments: [{ id: 'c1', text: 'Order pipettes', status: 'open', createdAt: 1 }], facts: [] });
  const look = () => JSON.parse(spawnSync(process.execPath, ['--input-type=module', '-e', `const s = await import(${JSON.stringify(new URL('../store.mjs', import.meta.url).href)}); const open = s.openCommitments().map((c) => c.text); let added = ''; try { await s.addCommitment?.({ text: 'New one' }); } catch (e) { added = e.message; } await s.flushWrites(); console.log(JSON.stringify({ open, problem: s.listProblem(), notice: s.listNotice?.(), writable: s.memoryWritable() }));`], { env: { ...process.env, HOME: home }, encoding: 'utf8' }).stdout.trim().split('\n').at(-1));
  fs.writeFileSync(file, text); fs.rmSync(`${file}.bak`, { force: true });
  await shut(file, async () => assert.deepEqual(look(), { open: [], problem: 'EACCES', notice: 'Your to-do list is there, but it couldn\'t be read (EACCES). Until it can, I can\'t show it, and nothing is saved over it.', writable: false }));
  assert.equal(fs.readFileSync(file, 'utf8'), text, 'as it was'); assert.deepEqual(fs.readdirSync(path.dirname(file)).filter((n) => /corrupt/.test(n)), []);
  const ok = look(); assert.deepEqual([ok.open, ok.problem, ok.notice], [['Order pipettes'], '', '']);
  // with a backup: that is shown, he is told, and nothing is saved over the one that can't be read
  fs.writeFileSync(file, text.replace('Order pipettes', 'Order tips')); fs.writeFileSync(`${file}.bak`, text);
  await shut(file, async () => { const b = look(); assert.deepEqual([b.open, b.problem, b.writable], [['Order pipettes'], '', false]); assert.equal(b.notice, 'Your to-do list couldn\'t be read (EACCES), so I\'m showing its last backup. What you change now isn\'t kept until it can be read and I am started again.'); });
  assert.match(fs.readFileSync(file, 'utf8'), /Order tips/);
  // any other file of the app's that can't be read is kept beside the new one, never written over
  const { readJson, writeJson, flushWrites } = await import('../store.mjs'), own = path.join(home, 'app.json'); fs.writeFileSync(own, '{"a":1}');
  await shut(own, async () => assert.equal(readJson(own), null)); await writeJson(own, { b: 2 }); await flushWrites();
  assert.deepEqual(readJson(own), { b: 2 }); const aside = fs.readdirSync(home).filter((n) => /^app\.json\.unread-\d+$/.test(n)); assert.equal(aside.length, 1); assert.equal(fs.readFileSync(path.join(home, aside[0]), 'utf8'), '{"a":1}');
}
// ---- the smaller places: a folder whose files can be listed and not looked at, that day's note, a record of pi's in Mission Control
{
  const n = createNotes({ home, userName: 'Office' }), search = (query) => n.tools.find((y) => y.name === 'search_notes').execute({ query }, { seePrivate: true }), papers = path.join(vault, 'Papers');
  fs.chmodSync(papers, 0o444); try { assert.match(await search('again'), /1 folder in the vault couldn't be read, so it wasn't searched: Papers\./); } finally { fs.chmodSync(papers, 0o755); }
  const w = path.join(home, 'Documents', 'cells'), f = createFiles({ home, userName: 'Office' }), raw = path.join(w, 'raw');
  fs.chmodSync(raw, 0o444); try { assert.match(await f.tools.find((y) => y.name === 'find_files').execute({ name: 'plate' }, { local: true, seePrivate: true, turn: 2, heard: 'find plate in my files' }), /1 folder couldn't be read, so it wasn't searched: ~\/Documents\/cells\/raw\./); } finally { fs.chmodSync(raw, 0o755); }
  const { createDaily } = await import('../daily.mjs'), { carriedText } = await import('../briefing.mjs'), d = createDaily({ home, userName: 'Office', todos: () => [] }), day = path.join(vault, S.dailyFolder, '2026-12-26.md');
  assert.ok(!d.notesOn('2026-12-26').unread, 'no note that day'); fs.mkdirSync(path.dirname(day), { recursive: true }); fs.writeFileSync(day, '- 10:00 Note: [[Seminar]]\n'); assert.deepEqual([...d.notesOn('2026-12-26')], ['Seminar']);
  await shut(day, async () => { const notes = d.notesOn('2026-12-26'); assert.equal(notes.unread, true); for (let i = 0; i < 4; i++) assert.match(carriedText({ day: '2026-12-26', decided: [], remember: [], items: [], notes }, i), /I couldn't read that day's note\./); });
  const { handoffsIn } = await import('../pi.mjs'), rec = placesIn(home).piRecords, now = new Date(2026, 11, 27, 12).getTime(), one = path.join(rec, '2026-12-27_100000_001_read.jsonl');
  fs.writeFileSync(one, `${JSON.stringify({ type: 'ladoa_handoff', at: new Date(now).toISOString(), mode: 'read', prompt: 'x' })}\n`); assert.deepEqual([handoffsIn(rec, now).length, handoffsIn(rec, now).unread], [1, 0]);
  await shut(one, async () => assert.deepEqual([handoffsIn(rec, now).length, handoffsIn(rec, now).unread], [0, 1])); await shut(rec, async () => assert.equal(handoffsIn(rec, now).unread, 1)); assert.equal(handoffsIn(path.join(home, 'none'), now).unread, 0);
  assert.match(fs.readFileSync(new URL('../mission.mjs', import.meta.url), 'utf8'), /p\.unread/);
}
// ---- the diagnostics report
{
  const f = path.join(home, 'x.log'); assert.equal(await tail(f, 100), '', 'no log yet'); fs.writeFileSync(f, 'line\n');
  await shut(f, async () => assert.equal(await tail(f, 100), '(there, but it couldn\'t be read: EACCES)'));
}
fs.rmSync(home, { recursive: true, force: true });
console.log('"could not reach it" is never shown as "empty": passed');
