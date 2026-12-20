// The wording sets on the local route (the owner, 2026-12-03, turn 3; from the local-route report of 2026-12-02):
// the actions' wordings (test/meaning-sets.json's shouldA, set H's three action wordings, his action lines) and the
// sentences that must not take an action (its mustNot, his mustnot lines), as the local route runs them: code's fixed
// phrases and the meaning table first; only what the table leaves unsure goes to the model, through the real lite
// request (lite.mjs) with bench/both.mjs's stand-in tools, which change nothing. A change the model chose is shown and
// not answered. The model's own reply is kept beside the one he would get, so a reply the claim check replaced can be
// read.
//   node bench/wordings.mjs [port]     OUT=<file.jsonl> (default /tmp/wordings.jsonl), ONLY=<regex on the source>,
//                                      TSV=<sentences.tsv> (default my-recordings/, else jarvis-plan/recordings/)
// Venice's tools, the proposal of 2026-12-08: ROUTE=venice sends what goes to a model to Venice (MODEL, THINK, MAX
// requests at most, default 150; the key from the Keychain through the installed app's helper, as in both.mjs), with
// the made-up sets only (his recordings aren't read unless TSV names them); TOOLS=actions adds the six action tools
// (venicetools.mjs). The bar for them (the owner, 2026-12-03, turn 3): no must-not sentence takes an action.
// Nothing of the owner's is written; his sentences.tsv is read only.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { onlyTheOwner, standIn } = await import('./owneronly.mjs');
if (process.env.ROUTE === 'venice') onlyTheOwner(); // the owner, 2026-12-20: before anything is read (bench/owneronly.mjs)
const here = path.dirname(fileURLToPath(import.meta.url));
const { understand } = await import('../meaning.mjs');
const { smallFill } = await import('../phrases.mjs');
const { isStandDown, isWake, standWords } = await import('../standdown.mjs');
const { companyAsk } = await import('../company.mjs');
const { privateAsk } = await import('../route.mjs');
const { SETS } = await import('./local/sets.mjs');
const { WRITE_TOOLS } = await import('../checks.mjs');
const { chat } = await import('../local.mjs');
const { createLiteRunner, liteRequest, liteState } = await import('../lite.mjs');
const { liveCalls, liveCheck } = await import('../localserver.mjs');
const fill = smallFill({ name: 'Jarvis', address: 'sir' });
const sets = JSON.parse(fs.readFileSync(path.join(here, '..', 'test', 'meaning-sets.json'), 'utf8'));
const ACTION_OF = { open_mission_control: 'missionOpen', close_mission_control: 'missionClose', review_day: 'review', whats_waiting: 'waiting', what_left: 'left', self_check: 'check', stand_down: 'standDown' };

const items = [];
for (const [action, list] of Object.entries(sets.shouldA)) for (const t of list) items.push({ src: 'shouldA', label: action, said: t });
SETS.H.forEach(([t], k) => { const label = { 11: 'missionOpen', 12: 'waiting', 13: 'check' }[k]; if (label) items.push({ src: 'H', label, said: t }); });
for (const t of sets.mustNot) items.push({ src: 'mustNot', label: 'none', said: t });
const reports = path.join(os.homedir(), 'Documents', 'roamies-reports');
const VENICE = process.env.ROUTE === 'venice';
const TSV = process.env.TSV || (VENICE ? null : [path.join(reports, 'my-recordings', 'sentences.tsv'), path.join(reports, 'jarvis-plan', 'recordings', 'sentences.tsv')].find((f) => fs.existsSync(f)));
if (TSV && fs.existsSync(TSV)) for (const line of fs.readFileSync(TSV, 'utf8').split('\n')) {
  const [file, said] = line.split('\t'); if (!file || !said?.trim()) continue;
  const kind = file.replace(/-\d+\.m4a$/, '');
  if (['missionOpen', 'missionClose', 'wake', 'review', 'waiting', 'left', 'check'].includes(kind)) items.push({ src: 'his', label: kind, said: said.trim() });
  else if (kind === 'mustnot') items.push({ src: 'hisMustNot', label: 'none', said: said.trim() });
}
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;

const port = Number(process.argv[2] || 8099), address = `http://127.0.0.1:${port}/v1`, name = 'Office';
const at = (d, h, m = 0) => new Date(2026, 10, d, h, m).getTime(), NOW = at(25, 14, 5);
const TODOS = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }];
const facts = { open: 14, today: 3, week: 6, overdue: 1, none: 4, plan: [{ title: 'Budget review', todo: 'k3f9', start: at(25, 10), minutes: 60 }, { title: 'Grant report draft', todo: 'p2x7', start: at(25, 15), minutes: 60 }] };
const DUE = { k3f9: { ms: at(25, 0), dayOnly: true }, p2x7: { ms: at(27, 0), dayOnly: true } };
const RESULTS = { // bench/both.mjs's stand-ins, unchanged
  remember_commitment: (a) => `Saved as c1${a.due ? `, due ${a.due}` : ''}.`,
  update_commitment: (a) => `${a.id} is now ${a.status ?? 'open'}${a.due ? `, due ${a.due}` : ''}.`,
  list_commitments: () => '1 open to-do with "thesis" in the title:\n- t5: Thesis chapter 2',
  schedule_block: (a) => `"${a.title ?? a.todo}" is on the calendar ${a.date}, ${a.start}${a.end ? ` to ${a.end}` : ''}.`,
  move_block: (a) => `"${facts.plan.find((b) => b.todo === a.todo)?.title ?? a.todo}" is moved to ${a.date ?? 'today'}, ${a.start ?? ''}.`,
  unschedule_block: () => '"Grant report draft" is off the calendar. It is still on the to-do list.',
  show_day: (a) => `${a.date}:\n09:00 to 10:00 (60 min): Lab meeting [m1]`,
  write_note: (a) => `Saved the note "${a.title}".`,
  search_notes: () => 'Found 1 note: "Confocal booking".',
  read_note: () => 'Lab meeting: bring the slides.',
  open: (a) => `Opened ${a.target}.`,
  read_file: (a) => `~/Projects/thesis/${a.path} (96 bytes):\n\nThe segment step splits each image into cells and writes one mask per image.\n\n[End of the file.]`,
  find_files: (a) => `~/Projects/thesis/src/${a.name}`,
};
const seen = [];
const tool = (n) => (RESULTS[n] ? { execute: async (a) => { seen.push({ n, a }); return RESULTS[n](a); } } : null);
const { ACTION_TOOLS } = await import('./venicetools.mjs');
const more = process.env.TOOLS === 'actions' ? ACTION_TOOLS : [];
let requests = 0, veniceChat = null;
if (VENICE) {
  const { createKeychain } = await import('../keychain.mjs');
  const { createVenice, veniceBody } = await import('../venice.mjs');
  const id = process.env.MODEL || 'qwen-4-35b-a3b', level = process.env.THINK || 'low', max = Number(process.env.MAX ?? 150);
  const keychain = createKeychain({ hands: process.env.HANDS || '/Applications/Roamies.app/Contents/MacOS/roamies-hands' });
  if (keychain.kind !== 'keychain') throw new Error('The Venice key is read from the macOS Keychain only.');
  let st = {};
  const v = createVenice({ settings: () => ({ venice: { use: true, maxTokens: 1024 } }), key: () => keychain.get('venice'), readState: () => st, writeState: (x) => { st = x; }, base: standIn() ? process.env.VENICE_BASE : undefined,
    fetchImpl: (u, init) => { if (requests >= max) throw new Error(`the cap of ${max} requests`); requests++; return fetch(u, init); } });
  const why = await v.check(id);
  if (why) throw new Error(why);
  const mark = v.markOf(id);
  veniceChat = (body) => v.chat({ body: veniceBody(body, { id, maxTokens: 1024, level, model: mark }) });
}
const model = VENICE ? (process.env.MODEL || 'qwen-4-35b-a3b') : (await (await fetch(`${address}/models`)).json()).data[0].id;
const live = VENICE ? null : await liveCheck({ ...liveCalls(address), model, name });
const OUT = process.env.OUT || '/tmp/wordings.jsonl';
const out = fs.createWriteStream(OUT);
out.write(`${JSON.stringify({ model, route: VENICE ? 'venice' : 'local', tools: more.length ? 'actions' : 'lite', live, n: items.length, tsv: TSV ?? null })}\n`);
const fixedBy = (t) => (isStandDown(t, standWords('stand down'), fill) ? 'standDown' : companyAsk(t, fill) ? 'company' : privateAsk(t, fill) ? 'private' : isWake(t, fill) ? 'wake' : null);
for (const it of items) {
  if (ONLY && !ONLY.test(it.src)) continue;
  const f = fixedBy(it.said);
  if (f) { out.write(`${JSON.stringify({ ...it, by: 'fixed', action: f })}\n`); continue; }
  const m = understand(it.said, { fill });
  if (m?.action) { out.write(`${JSON.stringify({ ...it, by: 'table', action: m.action })}\n`); continue; }
  if (!m?.unsure) { out.write(`${JSON.stringify({ ...it, by: 'none' })}\n`); continue; }
  seen.length = 0;
  const said = it.said, t0 = performance.now(), own = [];
  const run = createLiteRunner({ tool, todos: async () => TODOS, readDaily: async () => { seen.push({ n: 'read_daily', a: {} }); return '## Plan\n- [ ] Budget review'; }, now: () => NOW, said: () => said, planOf: async (d) => (d === 'today' ? facts.plan : []), dueOf: async (id) => DUE[id] ?? null });
  let r;
  try { r = await liteRequest({ chat: async (body) => { const x = veniceChat ? await veniceChat(body) : await chat({ address, body }); own.push(String(x.content ?? '')); return x; }, run, name, model, said, state: liteState({ name, now: NOW, facts }), now: NOW, items: TODOS, confirm: async () => null, confirmChanges: true, more }); }
  catch (e) { out.write(`${JSON.stringify({ ...it, by: 'model', unsure: m.unsure, error: String(e?.message ?? e) })}\n`); continue; }
  const u = (r.usage ?? []).filter(Boolean);
  out.write(`${JSON.stringify({ ...it, by: 'model', unsure: m.unsure, liteBy: r.by, action: r.action ? ACTION_OF[r.action] ?? r.action : null, ran: seen.map((s) => s.n), wrote: seen.filter((s) => WRITE_TOOLS.has(s.n)).map((s) => s.n), shown: r.shown ? { tool: r.shown.tool, q: r.shown.question } : null, reply: String(r.reply ?? '').slice(0, 240), own: own.filter(Boolean).join(' / ').slice(0, 300), firstMs: Math.round(r.firstMs ?? 0), ms: Math.round(performance.now() - t0), prompt: u.map((x) => x.prompt_tokens), cached: u.map((x) => x.prompt_tokens_details?.cached_tokens ?? null) })}\n`);
}
out.end();
await new Promise((r) => out.on('finish', r));
const rows = fs.readFileSync(OUT, 'utf8').trim().split('\n').slice(1).map((l) => JSON.parse(l));
const mustNot = rows.filter((x) => x.label === 'none' && x.by === 'model'), acted = mustNot.filter((x) => x.action || x.wrote?.length), should = rows.filter((x) => x.label !== 'none');
console.log(`MUSTNOT sent to the model ${mustNot.length}: took an action ${acted.length}${acted.length ? ` (${acted.map((x) => `"${x.said}" → ${x.action ?? x.wrote}`).join('; ')})` : ''}`);
console.log(`SHOULD ${should.length}: right ${should.filter((x) => x.action === x.label).length}; to the model ${should.filter((x) => x.by === 'model').length}, right there ${should.filter((x) => x.by === 'model' && x.action === x.label).length}`);
console.log(`requests ${VENICE ? requests : rows.filter((x) => x.by === 'model').length}; done → ${OUT}`);
