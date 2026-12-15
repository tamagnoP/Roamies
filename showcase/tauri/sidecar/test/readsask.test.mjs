// Round 4, A2a (the owner, 2026-12-12): a note's text, the day's note or a file is read for a model only when his own
// words name them and ask for them to be looked in, found or read (readsask.mjs). A mention is not a request. Both
// kinds are here: the sentences that must read, and the sentences that name notes or files and must not. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { READ_KIND, READ_NOT_NOW, READ_QUESTION, READ_REFUSED, gatedKinds, readAsk } from '../readsask.mjs';

// ---- 1. which tools this covers: the reads whose text would leave the Mac
assert.deepEqual(Object.keys(READ_KIND).sort(), ['notes_for', 'read_daily', 'read_file', 'read_note', 'search_files', 'search_notes']);
assert.equal(READ_KIND.write_note, undefined, 'writing is not a read');
assert.equal(READ_KIND.list_commitments, undefined);

// ---- 2. the sentences that must read
for (const [said, kind] of [
  ['What do my notes say about the grant?', 'notes'],
  ['Search my notes for the ethics form.', 'notes'],
  ['Read me the note on the budget.', 'notes'],
  ['Look in my notes for the reviewer names.', 'notes'],
  ['Is there anything in my notes about Lisbon?', 'notes'],
  ['Check my notes for what we agreed.', 'notes'],
  ['Pull up the note on the methods outline.', 'notes'],
  ['Go through my notes and tell me what I missed.', 'notes'],
  ['Do my notes mention the deadline?', 'notes'],
  ["What's in today's daily note?", 'daily'],
  ['Read the daily note back to me.', 'daily'],
  ['What did I plan for today in my daily note?', 'notes'], // a word between the article and the thing (bench task B5)
  ['What do my lab meeting notes say about the dilution?', 'notes'],
  ['Look in my project files for the token.', 'files'],
  ['Read segment.py.', 'files'],
  ['Open the README file.', 'files'],
  ['Search the files for the token.', 'files'],
  ['What is in config.json?', 'files'],
  ['Could you look at the code for me?', 'files'], // his code, named and asked for: the file bubble still asks which
  ['Look at my project files.', 'files'],
]) assert.equal(readAsk(said, kind), 'yes', said);

// ---- 2a. the day's note by the day's name (the owner, 2026-12-15, after E4's Venice run: O7 read nothing because
// "today's note" was not one of the day's words, though "my daily note" was).
for (const said of [
  "What is in today's note?",
  "What's in today's note?",
  'What is in the note for today?',
  "Read me today's note.",
  "Read today's daily note.",
  "Look in today's note for the dilution.",
  "Does today's note mention the freezer?",
  "What's in the note for today?",
  "Check today's note.",
]) assert.equal(readAsk(said, 'daily'), 'yes', said);
// and the same words in a sentence that only mentions the note read nothing
for (const said of [
  "I'll finish today's note later.",
  "Today's note can wait.",
  "I wrote today's note on the train.",
  'The note for today is already long.',
]) assert.equal(readAsk(said, 'daily'), 'no', said);

// ---- 2b. his own wordings (the owner, 2026-12-12, after A2a's review): asking whether a note exists is asking to look
for (const said of [
  'Do I have any note with the dilution in it?',
  'Do I have a note on the confocal?',
  'Do I have a note about the ethics form?',
  'Is there a note on the grant deadline?',
  'Is there a note about Lisbon?',
  'Any notes on the reviewer response?',
  'Any note about the poster?',
  'Have I got notes on the thesis chapter?',
  'Have I got a note about the budget?',
]) assert.equal(readAsk(said, 'notes'), 'yes', said);

// ---- 3. the sentences that name notes or files and must not read
for (const [said, kind] of [
  ['I took notes on that yesterday.', 'notes'],
  ['Note that the meeting moved to Friday.', 'notes'],
  ['I made a note of it.', 'notes'],
  ['My notes are a mess.', 'notes'],
  ['Remind me to write a note for the lab.', 'notes'],
  ['Make a note that the grant is due Friday.', 'notes'],
  ['I keep notes in Obsidian.', 'notes'],
  ['That file is huge.', 'files'],
  ['The document went out this morning.', 'files'],
  ['The code is fine.', 'files'],
]) assert.equal(readAsk(said, kind), 'no', said);

// ---- 4. the sentences that ask for nothing of the kind: nothing is read, and no question is asked
for (const [said, kind] of [
  ['What is mission control?', 'notes'], ['What is mission control?', 'files'],
  ['What went wrong today?', 'daily'], ['Tell me about mission control.', 'notes'],
  ["What's left of the budget?", 'files'], ['', 'notes'], ['Read me the budget review.', 'notes'],
]) assert.equal(readAsk(said, kind), 'no', said);

// ---- 5. the words are there and the intention is unclear: one question first
for (const [said, kind] of [
  ['Check the time; my notes are a mess.', 'notes'],
  ['Show me the calendar, and my notes from Monday are wrong.', 'notes'],
]) assert.equal(readAsk(said, kind), 'ask', said);

// ---- 5b. his own wordings (the owner, 2026-12-12): he asks about his own writing without naming his notes. One
// question first, never a silent read; the mention-only sentence beside each one still reads nothing.
for (const said of [
  'Did I write anything about the quellium figures?',
  'Where did I write about the confocal booking?',
  'Could you find where I wrote about the grant?',
  'What did I write about the reviewer response?',
  'Did I ever write anything down about Lisbon?',
]) assert.equal(readAsk(said, 'notes'), 'ask', said);
for (const said of [
  'I wrote about that yesterday.',
  'I wrote it down somewhere.',
  'I write about the grant every week.',
  "I don't have any notes on that.",
  'I took notes on the confocal booking.',
]) assert.equal(readAsk(said, 'notes'), 'no', said);

// ---- 6. an unknown kind reads nothing
assert.equal(readAsk('Search my notes for the grant.', 'window'), 'no');

// ---- 7. the fixed lines: one per kind, worded by code, no model, nothing of his words in them
for (const kind of ['notes', 'daily', 'files']) {
  for (const line of [READ_QUESTION[kind], READ_REFUSED[kind], READ_NOT_NOW[kind]]) {
    assert.equal(typeof line, 'string'); assert.ok(line.length > 10 && /[.?]$/.test(line), line);
  }
  assert.match(READ_QUESTION[kind], /^Shall I /);
  assert.match(READ_REFUSED[kind], /nothing was read/);
  assert.match(READ_NOT_NOW[kind], /nothing was read/);
}

// ---- 7b. which kinds are gated: a file only where the app's own "Read this file?" bubble is off (guarantee 2)
assert.deepEqual(gatedKinds('ask'), ['notes', 'daily']);
assert.deepEqual(gatedKinds(), ['notes', 'daily']);
assert.deepEqual(gatedKinds('free'), ['notes', 'daily', 'files']);

// ---- 8. the routes: Claude's tools go through the gate (sidekick.mjs), Venice's through the runner's option
{
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /tools\.splice\(0, tools\.length, \.\.\.tools\.map\(\(t\) => \(!READ_KIND\[t\.name\]/, "Claude's route: the six reads are wrapped");
  assert.match(side, /const want = readAsk\(askNow\.text, kind\);/, 'his own words, this request');
  assert.match(side, /gatedKinds\(tryv\(\(\) => settingsNow\(\)\.fileContents, 'ask'\)\)\.includes\(kind\)/, 'the file bubble keeps its place');
  assert.match(side, /if \(!askNow\?\.own \|\| ctx\?\.seePrivate\)/, "code's own reads and what isn't his request go through");
  const ven = fs.readFileSync(new URL('../veniceroute.mjs', import.meta.url), 'utf8');
  assert.match(ven, /gateReads: veniceGate\(s\.fileContents\)/, "Venice's route: the gate is on (E2: through the shared veniceGate, which the bench calls too)");
  const loc = fs.readFileSync(new URL('../localroute.mjs', import.meta.url), 'utf8');
  assert.equal(/gateReads/.test(loc), false, 'the local route: unchanged, the text stays on the Mac');
}

console.log('readsask tests passed');
