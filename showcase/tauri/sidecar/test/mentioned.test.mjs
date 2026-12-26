// Follow-ups (the owner, 2026-12-09 15:41): what was just mentioned (mentioned.mjs, item 3), the exchanges code answers
// in the local and Venice histories (item 2), and the apps he opened in the hearing word list (item 5). Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { WHICH_ONE, createMentions, nameNote, namedIn, pointsAtNothing, referTo, thirdLevel, withName } from '../mentioned.mjs';
import { liteMessage, liteRequest, liteState } from '../lite.mjs';
import { CLAIM_QUESTION } from '../checks.mjs';
import { createLocalRoute } from '../localroute.mjs';
import { createVeniceRoute } from '../veniceroute.mjs';
import { wordList } from '../hearing.mjs';
import { LIMITS } from '../pi.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime();
const items = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }, { id: 'pv', title: 'Secret plan', private: true }, { id: 'r1', title: 'Report' }];
const ctx = (list) => ({ list, items: items.filter((i) => i.id !== 'r1'), now: NOW, blocked: () => true, hasDue: () => true }); // "Report" is for namedIn's overlap only

// ---- 1. what a line names: whole titles, in order, the longer where two overlap
assert.deepEqual(namedIn('Wednesday 25 November: 10:00 to 11:00, Budget review; 15:00 to 16:00, Grant report draft, sir.', items).map((i) => i.id), ['k3f9', 'p2x7']);
assert.deepEqual(namedIn('"Grant report draft" is done.', items).map((i) => i.id), ['p2x7'], 'not "Report" inside it');
assert.deepEqual(namedIn('The report is late; the Report too.', items).map((i) => i.id), ['r1']);
assert.deepEqual(namedIn('Your budget is fine.', items), [], 'part of a title is not a title');
assert.deepEqual(namedIn('', items), []);
assert.deepEqual(thirdLevel(['a'], ['b']), ['a']); assert.deepEqual(thirdLevel([], ['b']), ['b'], 'the done words\' third level: what was touched, else what was mentioned');

// ---- 2. the words: one candidate taken, several asked, plural, the controls
const two = ctx(['k3f9', 'p2x7']), one = ctx(['p2x7']);
assert.deepEqual(referTo('Is the second one urgent?', two), { text: 'Is Grant report draft urgent?', ids: ['p2x7'] });
assert.deepEqual(referTo('Move the first one to Friday at 9.', two), { text: 'Move Budget review to Friday at 9.', ids: ['k3f9'] });
assert.deepEqual(referTo('Is the last one due today?', two), { text: 'Is Grant report draft due today?', ids: ['p2x7'] });
assert.deepEqual(referTo('Is the second urgent?', two), { text: 'Is Grant report draft urgent?', ids: ['p2x7'] });
assert.deepEqual(referTo('Take that task off the calendar.', one), { text: 'Take Grant report draft off the calendar.', ids: ['p2x7'] });
assert.equal(referTo('Is the third one urgent?', two), null, 'no third: as before');
{ const w = referTo('What about that one?', two); assert.equal(w.question, WHICH_ONE); assert.deepEqual(w.which.map((i) => i.id), ['k3f9', 'p2x7']); assert.equal(w.fill(items[1]), 'What about Grant report draft?'); }
assert.deepEqual(referTo('Are both due this week?', two), { text: 'Are Budget review and Grant report draft due this week?', ids: ['k3f9', 'p2x7'] }, 'plural, no change: one sentence');
assert.deepEqual(referTo('Mark them done.', two), { texts: ['Mark Budget review done.', 'Mark Grant report draft done.'], ids: ['k3f9', 'p2x7'] }, 'plural, a change: one each');
assert.equal(referTo('Are both due this week?', one), null, '"both" with one kept');
assert.deepEqual(referTo('Move it to Friday at 10.', one), { text: 'Move Grant report draft to Friday at 10.', ids: ['p2x7'] });
assert.deepEqual(referTo('Is it urgent?', one), { text: 'Is Grant report draft urgent?', ids: ['p2x7'] });
assert.ok(referTo('Move it to Friday at 10.', two).which, 'it, with two kept: which one');
assert.equal(referTo('Is the first one urgent?', ctx([])), null, 'none kept: as before');
// Round 4, A2a: his sentence asks for a to-do to go on the list, so "it" is never the one just mentioned (L14, L15 and
// W10 on Claude's route moved "Methods outline"'s deadline instead of adding what he asked for).
for (const s of ['I need to renew the library card by Monday, put it on my list.', 'I need to order new pipettes by Friday, put it on my list.', 'I need to send the reviewer response by Monday, put it on my list.', 'Put it on my list.'])
  assert.equal(referTo(s, one), null, s);
// the everyday sentences that must not pass (LESSONS: a rule that lets something through)
for (const s of ['What time is it?', 'Is it raining?', 'It is fine.', 'Forget it.', 'Forget about that one.', 'Hand it off to pi.', 'Ask pi to fix it.', 'Wait a second.', 'The first thing to do is coffee.', 'The last time we met was Monday.', 'Tell them I am late.', 'Book a table for both of us.', 'How is it going?', 'Open it.', 'Open the first one.', 'Open that one.', 'Read it to me.', 'What is it?', 'Never mind it.'])
  assert.equal(referTo(s, two), null, s);

// BROKEN M16 (replies step 3): "the first one" or "that one" of a to-do, with nothing listed before it: "Which one?" on the
// local and Venice routes, never the model's guess. Asked only when referTo above found nothing (the title is not in).
for (const s of ['Is the first one urgent?', 'Is the last one still due today?', 'When is the second one due?', 'Move the first one to Monday at 9.', 'Mark the third one as done.', 'Take that one off the calendar.', 'Tick off the first one.', 'Mark that one as urgent.', 'Is that task done?', 'Drop the last one.', 'Jarvis, move the first one to Monday at 9.', 'Shorten the first one to 30 minutes.'])
  assert.equal(pointsAtNothing(s, { now: NOW, name: 'Jarvis' }), true, s);
for (const s of ['What about the first one?', 'Read me the first one.', 'Open the first one.', 'The first one was better.', 'Is the first train late?', 'Is it urgent?', 'Move it to Friday at 10.', 'What\'s the first thing on my list?', 'Is the first one a good film?', 'Is Budget review urgent?', 'Forget the first one.', 'I moved the first one yesterday.', 'Book a room for the first one.', 'Add a to-do: finish the first one.', 'Remind me at 5 to ring that one.', ''])
  assert.equal(pointsAtNothing(s, { now: NOW, name: 'Jarvis' }), false, s);
// BROKEN M44 (the living table, step 1): "is it done", "is that one due" and the like, with nothing after them but a day or a
// small word: "Is that one done cooking?" is about dinner
for (const s of ['Is that one done cooking?', 'Is the first one done by hand?', 'Is that one finished with varnish?', 'Is the last one due to the rain?', 'Was that one booked under my name?']) assert.equal(pointsAtNothing(s, { now: NOW, name: 'Jarvis' }), false, s);
for (const s of ['Is that one done yet?', 'Is the first one due on Friday?', 'Is that one booked for tomorrow?', 'Is the last one urgent and important?', 'Is that one done, please?', 'Is the first one on my calendar this week?', 'When is that one due?']) assert.equal(pointsAtNothing(s, { now: NOW, name: 'Jarvis' }), true, s);
assert.equal(referTo('Is it done cooking?', one), null, 'nor is the to-do just mentioned meant');
{
  let asked = 0;
  const go = async (said) => liteRequest({ chat: async () => { asked++; return { content: 'There are three to-dos due today.', toolCalls: [], usage: null, firstMs: 1 }; }, run: async () => { throw new Error('nothing runs'); }, name: 'Office', model: 'm', said, state: liteState({ name: 'Office', now: NOW }), now: NOW, items: items.slice(0, 3), blocked: () => true, hasDue: () => true });
  for (const s of ['Is the first one urgent?', 'Move the first one to Monday at 9.']) { const out = await go(s); assert.deepEqual([out.by, out.reply, out.calls.length, asked], ['ask', WHICH_ONE, 0, 0], s); }
  assert.equal((await go('What about the first one?')).reply, 'There are three to-dos due today.', 'may be about anything said before: the model\'s, with the conversation');
}

// ---- 3. the memory: his next request only, within the minutes, with private mode as it was
{
  let t = NOW, m = 5;
  const k = createMentions({ minutes: () => m, now: () => t });
  k.turn(); k.saw('Today: Budget review; Grant report draft.', items, false);
  assert.deepEqual(k.list(false), [], 'not in the same exchange');
  k.turn(); assert.deepEqual(k.list(false), ['k3f9', 'p2x7'], 'his next request');
  assert.deepEqual(k.list(true), [], 'never across private mode');
  k.saw('Opened Zotero.', items, false); k.turn(); assert.deepEqual(k.list(false), [], 'a reply that named none: nothing kept');
  k.saw('Thesis chapter 2 is open.', items, false); k.saw('And Budget review.', items, false); k.turn(); assert.deepEqual(k.list(false), ['t5', 'k3f9'], 'the lines of one exchange add up');
  k.resolved(['k3f9'], false); k.turn(); assert.deepEqual(k.list(false), ['k3f9'], 'a request resolved: those stay');
  k.resolved(['k3f9'], false); k.saw('Grant report draft is due Friday.', items, false); k.turn(); assert.deepEqual(k.list(false), ['p2x7'], 'unless its reply named others');
  k.saw('Budget review.', items, false); t += 5 * 60_000 + 1; k.turn(); assert.deepEqual(k.list(false), [], 'past limits.mentionedMinutes');
  t = NOW; k.saw('Budget review.', items, false); m = 0; k.turn(); assert.deepEqual(k.list(false), [], '0 is off');
}
assert.deepEqual([LIMITS.mentionedMinutes.default, LIMITS.mentionedMinutes.min, LIMITS.mentionedMinutes.max], [5, 0, 60]);

// ---- 4. item 2: the exchanges code answered, in the local and Venice histories
{
  const local = createLocalRoute({ settings: () => ({ local: { address: '' } }), now: () => NOW });
  local.remember({ said: 'Budget review is done.', reply: '"Budget review" is done.' });
  local.remember({ said: 'private mode', reply: 'Private mode is on.', private: true });
  local.remember({ said: '', reply: 'x' }); local.remember({ said: 'x', reply: ' ' });
  assert.deepEqual(local.history().map(({ said, reply, private: p }) => [said, reply, p]), [['Budget review is done.', '"Budget review" is done.', false], ['private mode', 'Private mode is on.', true]]);
  for (let i = 0; i < 30; i++) local.remember({ said: `s${i}`, reply: `r${i}` });
  assert.equal(local.history().length, 20, 'twenty kept, as its own exchanges');
  const venice = createVeniceRoute({ venice: {}, settings: () => ({}), hide: (t) => t.replace(/Secret plan/g, 'a private to-do'), now: () => NOW });
  venice.remember({ said: 'Secret plan is done.', reply: '"Secret plan" is done.' });
  assert.deepEqual(venice.history().map(({ said, reply }) => [said, reply]), [['a private to-do is done.', '"a private to-do" is done.']], 'a private title never in Venice\'s history');
}
{ // the wiring: before the route, in the history of the route answering now; Claude keeps its note
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /if \(priv \|\| localChosen\(\)\) localRoute\.remember\(\{ said, reply: line, private: priv \}\);\n\s*else if \(veniceChosen\(\)\) veniceRoute\.remember\(\{ said, reply: line \}\);/);
  for (const s of ['waitingAsked', 'reviewAsked', 'leftAsked', 'checkAsked', 'findAsked']) {
    const at = side.indexOf(`function ${s}(`), body = at < 0 ? '' : side.slice(at, side.indexOf('\n}\n', at));
    assert.ok(at >= 0 && !/codeExchange\(/.test(body), `${s}: never in a history (the guarantees)`);
  }
  assert.match(side, /if \(msg\.kind === 'say'\) noteMentioned\(msg\.text\);/, 'every line shown is read for titles');
  assert.match(side, /if \(!stalled && !cut\) noteMentioned\(lastReply\);/, 'and Claude\'s reply');
  assert.match(side, /logLine\('mentioned', \{ how: r\.which \? 'asked' : r\.texts \? 'each' : 'one', n: \(r\.which \?\? r\.ids\)\.length \}\);/, 'logged by shape, never a title or an id');
  assert.match(side, /function mentionTaken\(text, byVoice\) \{\n\s*let r = null, priv = false;\n\s*try \{\n\s*if \(fixedPhrase\(text\)\) return false;/, 'never for the fixed phrases');
}

// ---- 5. item 5: the apps he opened, in the word list after the fixed words
{
  const w = wordList({ persona: 'Jarvis', apps: ['Zotero', 'Inkscape', 'zotero'], todos: [{ text: 'Budget review', due: null }] });
  assert.deepEqual(w.slice(0, 2), ['Jarvis', 'Mission Control']);
  assert.ok(w.indexOf('Zotero') > w.indexOf('alone again') && w.indexOf('Zotero') < w.indexOf('Budget review'));
  assert.equal(w.filter((x) => x.toLowerCase() === 'zotero').length, 1);
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /if \(!\/\^There's no app called \/\.test\(String\(e\?\.message \?\? ''\)\)\) throw e;/, 'only after open found no app of that name');
  assert.match(side, /const APPS_KEPT = 30, KNOWN_APPS = \['Super Productivity'\];/);
  assert.match(side, /if \(!pick\) return `"\$\{heard\}" isn't an app here, so nothing was opened\.`;/, 'a no opens nothing');
}
// The follow-ups' review (the owner, 2026-12-09, item 1): code's line asking the reply to name what it resolved
{
  assert.equal(nameNote(['Grant report draft']), '(From the app: "Grant report draft" is the to-do he means; name it in your answer.)');
  assert.equal(nameNote(['Budget review', 'Grant report draft']), '(From the app: "Budget review" and "Grant report draft" are the to-dos he means; name them in your answer.)');
  assert.equal(nameNote(['A b', 'C d', 'E f']), '(From the app: "A b", "C d" and "E f" are the to-dos he means; name them in your answer.)');
  assert.equal(nameNote([]), null); assert.equal(nameNote([undefined, '']), null);
  assert.equal(nameNote(['Same', 'Same']), '(From the app: "Same" is the to-do he means; name it in your answer.)', 'once each');
  // in the lite request: after the app's state line, before his words; the cached opening unchanged
  const state = '(From the app, not said by Office. Now: x.)';
  assert.equal(liteMessage({ name: 'Office', said: 'Is Grant report draft urgent?', state, note: nameNote(['Grant report draft']) }), `${state}\n(From the app: "Grant report draft" is the to-do he means; name it in your answer.)\n\nOffice: Is Grant report draft urgent?`);
  assert.equal(liteMessage({ name: 'Office', said: 'Hi.', state }), `${state}\n\nOffice: Hi.`, 'no note: as before');
  assert.equal(liteMessage({ name: 'Office', said: 'Hi.', state, history: [{ said: 'a', reply: 'b?' }], note: '(n)' }), `Earlier in this conversation:\nOffice: a\nYou: b?\n\n${state}\n(n)\n\nOffice: Hi.`);
  // the sidecar: kept for the sentence it completed, taken once by the request that sends it, on all three routes
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /if \(r\.texts\) r\.texts\.forEach\(\(t, k\) => keepNameNote\(t, \[titleOf\(r\.ids\[k\]\)\]\)\);\n  else keepNameNote\(r\.text, r\.ids\.map\(titleOf\)\);/);
  assert.match(side, /const named1 = ownAsk \? takeNameNote\(text\) : null/);
  assert.match(side, /localRoute\.request\(text, \{[^}]*note, named: namedOne \}\)/); assert.match(side, /veniceRoute\.request\(text, \{[^}]*note \}\)/);
  assert.match(side, /\$\{namedLine \? `\\n\$\{namedLine\}` : ''\}`;/, 'Claude: after his message, masked with it');
  assert.match(fs.readFileSync(new URL('../veniceroute.mjs', import.meta.url), 'utf8'), /note: note \? hide\(note\) : null/, 'Venice: private titles hidden');
}
// The follow-ups' review (item 2): the local and Venice replies that end in a question open the answer window, by the same rules
{
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /function replyListen\(asks, reply, played, route\) \{\n  if \(!asks \|\| !autoListenOn\(\)\) return;\n  if \(courtesyQuestion\(reply, personaWords\(\)\)\)/);
  assert.equal((side.match(/asks = byVoice && answered && mood !== 'concerned' && endsWithQuestion\(reply\);/g) ?? []).length, 2, 'local and Venice: spoken, answered, not a problem line');
  assert.equal((side.match(/replyListen\(asks && !ctl\.signal\.aborted && !brokeDuring, reply, played, '(?:local|venice)'\);\n    flow\.settle\(played\);/g) ?? []).length, 2, 'through flow.replyWindow, before the exchange settles');
}
// The follow-ups' second review (the owner, 2026-12-10, answer b): on the local route, a reply that leaves out the one
// to-do code resolved gets its name in front; only then, and only for one to-do
{
  assert.equal(withName('It is scheduled for 15:00 to 16:00 today.', 'Grant report draft'), 'Grant report draft: it is scheduled for 15:00 to 16:00 today.');
  assert.equal(withName('"Grant report draft" is not urgent.', 'Grant report draft'), '"Grant report draft" is not urgent.', 'named: as it is');
  assert.equal(withName('The grant report draft isn\'t urgent.', 'Grant report draft'), 'The grant report draft isn\'t urgent.', 'named, in other capitals');
  assert.equal(withName("I can't tell from the list.", 'Budget review'), "Budget review: I can't tell from the list.", '"I" keeps its capital');
  assert.equal(withName('PDF export is due today.', 'Budget review'), 'Budget review: PDF export is due today.', 'a word in capitals keeps them');
  assert.equal(withName('', 'Budget review'), ''); assert.equal(withName('Yes.', ''), 'Yes.');
  // in the lite request: after the checks, on the model's own reply only
  const TD = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }];
  const fake = (answers) => ({ chat: async () => { const x = answers.shift() ?? { content: '' }; return { content: x.content ?? '', toolCalls: [], usage: { prompt_tokens: 10 }, firstMs: 5, noStreamRetries: 0 }; } });
  const okRun = async () => ({ ok: true, text: 'ran' });
  const ask = async (content, named, said = 'Is Grant report draft urgent?') => liteRequest({ chat: fake([{ content }]).chat, run: okRun, name: 'Office', model: 'm', said, state: liteState({ name: 'Office', now: NOW }), now: NOW, items: TD, ...(named ? { named } : {}) });
  let out = await ask('It is scheduled for 15:00 to 16:00 today.', 'Grant report draft');
  assert.deepEqual([out.by, out.reply, out.named], ['model', 'Grant report draft: it is scheduled for 15:00 to 16:00 today.', true], 'the state sentence kept (answer a), the name put in front');
  out = await ask('It is scheduled for 15:00 to 16:00 today.', null);
  assert.deepEqual([out.reply, out.named], ['It is scheduled for 15:00 to 16:00 today.', undefined], 'several to-dos, or none resolved: as the reply is');
  out = await ask('Grant report draft is not urgent.', 'Grant report draft');
  assert.deepEqual([out.reply, out.named], ['Grant report draft is not urgent.', undefined], 'named by the model: as it is');
  out = await ask("I've moved it to Friday.", 'Grant report draft');
  assert.deepEqual([out.by, out.reply], ['replaced', CLAIM_QUESTION], 'a replaced reply: no name put in front (BROKEN M13: a question asked, the owner\'s line)');
  const lite = fs.readFileSync(new URL('../lite.mjs', import.meta.url), 'utf8');
  assert.match(lite, /if \(named && f\.by === 'model' && !empty\) \{ final = withName\(f\.reply, named\);/);
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /return \{ line: nameNote\(n\.titles\), one: n\.titles\.length === 1 \? n\.titles\[0\] : null \};/, 'only for one to-do');
  assert.match(side, /namedLine = named1 && !briefing && kind === 'request' \? named1\.line : null, namedOne = namedLine \? named1\.one : null;/);
  assert.match(side, /'offline', priv, namedLine, namedOne\); \}/, 'the local route chosen'); assert.match(side, /localPrompt\(text, byVoice, 'offline', false, namedLine, namedOne\)/, 'Claude offline');
  assert.match(side, /venicePrompt\(text, byVoice, ven, kind, namedLine, namedOne\)/);
  assert.match(side, /localPrompt\(text, byVoice, 'venice-offline', false, note, namedOne\)/);
  assert.match(fs.readFileSync(new URL('../localroute.mjs', import.meta.url), 'utf8'), /\.\.\.\(out\.named \? \{ named: true \} : \{\}\)/, 'logged as named: true, never the title');
}
// ---- BROKEN M51 (the living table, step 2, found by its traps): words that only sound like a to-do just named are left alone; with
// a title put in their place the model got a sentence he never said ("Drop Budget review at the front desk.")
{
  const TWO = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }], at = { items: TWO, now: new Date(2026, 10, 25, 14, 5).getTime(), dayStart: 540, dayEnd: 1080, name: 'Jarvis' };
  const R = (s, n = 1) => referTo(s, { ...at, list: ['k3f9', 'p2x7'].slice(0, n) });
  for (const s of ['Drop it at the front desk.', 'Drop it in the box.', 'Drop them on the table.', 'Make it important looking.', 'Make it urgent sounding.', 'When is it on the news?', 'When is it due to end?', 'Is that one of yours?', 'Is that one of the old ones?', 'The first one of these is mine.']) for (const n of [1, 2]) assert.equal(R(s, n), null, `${s} ${n}`);
  for (const [s, want] of [['Drop it.', 'Drop Budget review.'], ['Drop it, I won\'t do it.', 'Drop Budget review, I won\'t do it.'], ['Rename it to budget check.', 'Rename Budget review to budget check.'], ['Make it urgent.', 'Make Budget review urgent.'], ['Make it urgent and important, please.', 'Make Budget review urgent and important, please.'], ['Make it not important now.', 'Make Budget review not important now.'],
    ['When is it due?', 'When is Budget review due?'], ['When is it on the calendar?', 'When is Budget review on the calendar?'], ['Is that one urgent?', 'Is Budget review urgent?']]) assert.equal(R(s)?.text, want, s);
  assert.ok(R('What about them?', 2)?.text); assert.equal(R('Mark the first one as done.', 2)?.ids[0], 'k3f9');
}

console.log('follow-ups: what was just mentioned, the history, the apps opened: passed');
