// Ours (round 2, item 2; the catalogue plan's step 2, 2026-11-30, with the owner's answers of 2026-12-01): the tool
// catalogue. catalogue.json has a row per tool, on Claude's route or the local route, and per action answered by code
// that has no tool of its own. Worked out here, never kept in the file: which route has each tool, whether it ends a
// request with a line worded by code (onecall.mjs), its size as sent, and its uses (state.json → toolUse: per row, how
// often the model called it, how often code answered it with no model, and the last day; never an argument or a word).
// Nothing here changes what is sent to any model: the catalogue is shown under Mission Control's Systems → Tools only.
import { resolveToolSchema } from '@kenkaiiii/gg-ai';
import CATALOGUE from './catalogue.json' with { type: 'json' };
import { LITE_TOOLS } from './lite.mjs';
import { ACTIONS } from './meaning.mjs';
import { LINES } from './onecall.mjs';
import { sameTitle } from './donewords.mjs';

export const ROWS = Object.freeze(CATALOGUE.rows.map((r) => Object.freeze({ ...r, oneCall: Object.hasOwn(LINES, r.name) })));
const ROW = new Map(ROWS.map((r) => [r.name, r]));
/** A row's one line (what it does), or ''. */
export const doesOf = (name) => ROW.get(name)?.does ?? '';
/** The row of an action answered by code (its key in meanings.json) → the row's name. */
export const ROW_OF_MEANING = Object.freeze(Object.fromEntries(ROWS.filter((r) => r.meaning).map((r) => [r.meaning, r.name])));
export const LOCAL_NAMES = Object.freeze(LITE_TOOLS.map((t) => t.function.name));
/** The provider's own tools, run by Anthropic (gg-ai's webSearch). */
export const SERVER_NAMES = Object.freeze(['web_search']);
/** Round 2, item 3: the look-up's two tools (lookup.mjs), sent on Claude's route whenever a tool is outside the core set. */
export const LOOKUP = Object.freeze(['more_tools', 'use_tool']);

/** Round 2, item 3 (the owner, 2026-12-03, 2a and 2b): the arguments that take a to-do, per tool ("items[].todo": in each
 *  of items). Each tool's description says of each that it is the to-do's id (test/todoargs.test.mjs), and code takes a
 *  to-do's exact title there too (byTitle). */
export const TODO_ARGS = Object.freeze({ update_commitment: ['id'], write_note: ['task'], link_note: ['task'], notes_for: ['task'], schedule_block: ['todo'], move_block: ['todo'], unschedule_block: ['todo'], set_priority: ['todo'], change_task: ['todo'], plan_day: ['items[].todo'], sort_tasks: ['proposals[].todo'] }); // round 4, E6b: change_task takes a to-do's id too, and the title it is given is swapped for one (byTitle)
/** Problems with a description of a tool that takes a to-do: an argument it names without saying it is the to-do's id,
 *  or leaning on another tool's wording ("as in schedule_block"). → [problem] */
export function todoArgProblems(description, args = []) {
  const d = String(description ?? ''), out = [];
  for (const a of args) { const leaf = a.split('.').at(-1); if (!new RegExp(`\\b${leaf}: the to-do's id\\b`).test(d)) out.push(`${a}: not said to be the to-do's id`); }
  const lean = /\bas in [a-z]+_[a-z_]+\b/.exec(d);
  if (lean) out.push(`leans on another tool's wording ("${lean[0]}")`);
  return out;
}

/** Round 2, item 3 (the owner, 2026-12-03, 2b): a to-do's title given where its id is expected (paths: TODO_ARGS's) is
 *  taken as its id when exactly one of items (the open to-dos the call may see, { id, title }) has that title by the done
 *  words' exact-title rule; a value that is an id already (known), or that none or several have, stays as it was, so
 *  the tool gives its error as now. → { args, swapped: [path] } */
export function byTitle(args, paths = [], { items = [], known = () => false } = {}) {
  const swapped = [];
  const one = (v, p) => {
    if (typeof v !== 'string' || !v.trim() || known(v)) return v;
    const hits = items.filter((i) => sameTitle(v, i.title));
    if (hits.length !== 1) return v;
    swapped.push(p);
    return hits[0].id;
  };
  if (!args || typeof args !== 'object' || Array.isArray(args)) return { args, swapped };
  const out = { ...args };
  for (const p of paths) {
    const m = /^(\w+)\[\]\.(\w+)$/.exec(p);
    if (m) { if (Array.isArray(out[m[1]])) out[m[1]] = out[m[1]].map((x) => (x && typeof x === 'object' && m[2] in x ? { ...x, [m[2]]: one(x[m[2]], p) } : x)); }
    else if (p in out) out[p] = one(out[p], p);
  }
  return { args: swapped.length ? out : args, swapped };
}

/** Tokens, as the catalogue plan counted them: characters ÷ 4. */
export const tokensOf = (chars) => (chars == null ? null : Math.round(chars / 4));
/** A tool on Claude's route, as it is sent (its name, description and argument schema): its characters, or null. */
export function claudeChars(tool) {
  try { return JSON.stringify({ name: tool.name, description: tool.description ?? '', input_schema: tool.rawInputSchema ?? resolveToolSchema(tool) }).length; } catch { return null; }
}
/** A tool on the local route, as lite.mjs sends it: its characters. */
export const localChars = (def) => JSON.stringify(def).length;

/** The actions answered by code with no tool and no key in meanings.json: their phrases are matched by code alone
 *  (feature 40's find, feature 44's company, private mode, the model's "use …"). Counted as code uses of their rows (the owner, 2026-12-03). */
export const PHRASE_ACTIONS = Object.freeze(['find', 'company', 'private_mode', 'use_model', 'rate_local']); // use_model: round 3, item 3, step 1; rate_local: step 2

/** The tools that exist against the rows. → { missing: tools with no row, extra: rows with no tool } */
export function check({ claude = [], local = LOCAL_NAMES, server = SERVER_NAMES } = {}) {
  const have = new Set([...claude, ...local, ...server]);
  const missing = [...have].filter((n) => !ROW.has(n)).sort();
  const extra = ROWS.filter((r) => (r.kind === 'action' ? !(r.meaning ? ACTIONS[r.meaning] : PHRASE_ACTIONS.includes(r.name)) : !have.has(r.name))).map((r) => r.name).sort();
  return { missing, extra };
}

/** toolUse (state.json) after one use of each name: how is 'model' (a model called the tool) or 'code' (code answered
 *  it with no model); day: YYYY-MM-DD. Only the catalogue's rows are kept; anything else is dropped. */
export function countUse(toolUse, names, how, day) {
  const out = {};
  for (const [n, v] of Object.entries(toolUse && typeof toolUse === 'object' && !Array.isArray(toolUse) ? toolUse : {})) {
    if (ROW.has(n) && v && typeof v === 'object') out[n] = { model: Math.max(0, Math.round(+v.model) || 0), code: Math.max(0, Math.round(+v.code) || 0), last: /^\d{4}-\d{2}-\d{2}$/.test(v.last) ? v.last : null };
  }
  for (const n of names) {
    if (!ROW.has(n)) continue;
    const was = out[n] ?? { model: 0, code: 0, last: null };
    out[n] = { model: was.model + (how === 'model' ? 1 : 0), code: was.code + (how === 'code' ? 1 : 0), last: day };
  }
  return out;
}

/** The tools sent on Claude's route ({ name, description, parameters }) → Map(name → characters as sent). */
export const measureTools = (tools) => new Map(tools.map((t) => [t.name, claudeChars(t)]));

/** Round 2, item 3: the days of Claude's route, for the core set's review (state.json → toolDays): per day, the model
 *  calls made and each row's calls; names, numbers and dates only, the last REVIEW_DAYS days kept. since: the first day
 *  counted (state.json → toolSince). */
export const REVIEW_DAYS = 30;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const dayNum = (d) => Math.round(Date.parse(`${d}T12:00:00Z`) / 86_400_000);
export function countDays(toolDays, names, calls, day) {
  const out = {};
  for (const [d, v] of Object.entries(toolDays && typeof toolDays === 'object' && !Array.isArray(toolDays) ? toolDays : {})) {
    if (!DAY.test(d) || !v || typeof v !== 'object' || dayNum(day) - dayNum(d) >= REVIEW_DAYS) continue;
    const tools = {};
    for (const [n, k] of Object.entries(v.tools ?? {})) if (ROW.has(n) && Number.isFinite(+k) && +k > 0) tools[n] = Math.round(+k);
    out[d] = { calls: Math.max(0, Math.round(+v.calls) || 0), tools };
  }
  const now = out[day] ?? { calls: 0, tools: {} };
  now.calls += Math.max(0, Math.round(+calls) || 0);
  for (const n of names) if (ROW.has(n)) now.tools[n] = (now.tools[n] ?? 0) + 1;
  out[day] = now;
  return out;
}

/** The core set's review (the catalogue plan, 1a): once REVIEW_DAYS of Claude's route are counted, a rare tool used in
 *  more than 1 model call in 20 is suggested for the core, and a core tool the model didn't call in that time out of it.
 *  Roamies only proposes; tools.core is his to change (the owner, 2026-12-01). → { ready, into: [{ name, uses }],
 *  out: [name], core: the list with both applied } */
export function reviewCore({ toolDays = {}, since = null, core = [], claude = [], today }) {
  const days = Object.values(toolDays ?? {});
  const ready = !!since && DAY.test(since) && dayNum(today) - dayNum(since) >= REVIEW_DAYS;
  if (!ready) return { ready, into: [], out: [], core: [...core] };
  const calls = days.reduce((a, d) => a + (d.calls ?? 0), 0), uses = (n) => days.reduce((a, d) => a + (d.tools?.[n] ?? 0), 0);
  const into = claude.filter((n) => !core.includes(n) && uses(n) > 0 && uses(n) * 20 > calls).map((n) => ({ name: n, uses: uses(n) }));
  const out = core.filter((n) => claude.includes(n) && uses(n) === 0);
  return { ready, into, out, core: [...core.filter((n) => !out.includes(n)), ...into.map((x) => x.name)] };
}

/** What Mission Control's Systems → Tools shows. sizes: measureTools() of all of Claude's tools; sent: measureTools() of what
 *  the conversation sends (the core set and the look-up); core: its core list; toolUse, toolDays, toolSince: state.json's;
 *  wordings: the learned wordings [{ words, action }]; today: YYYY-MM-DD. */
export function toolsSnapshot({ sizes = new Map(), sent = sizes, core = null, toolUse = {}, toolDays = {}, toolSince = null, wordings = [], today = null }) {
  const local = new Map(LITE_TOOLS.map((d) => [d.function.name, localChars(d)]));
  const use = countUse(toolUse, [], 'model', null);
  const all = new Map([...sizes, ...sent]);
  const rows = ROWS.map((r) => ({
    name: r.name, does: r.does, kind: r.kind, needs: r.needs, byCode: r.byCode, group: r.group, meaning: r.meaning, oneCall: r.oneCall,
    claude: all.has(r.name), local: local.has(r.name), core: sent.has(r.name) || (r.kind === 'server' && !!core?.includes(r.name)),
    claudeTokens: tokensOf(all.get(r.name) ?? null), localTokens: tokensOf(local.get(r.name) ?? null),
    model: use[r.name]?.model ?? 0, code: use[r.name]?.code ?? 0, last: use[r.name]?.last ?? null,
    wordings: r.meaning ? wordings.filter((w) => w.action === r.meaning).map((w) => w.words) : [],
  }));
  const sum = (m) => tokensOf([...m.values()].reduce((a, c) => a + (c ?? 0), 0));
  const rare = new Map([...sizes].filter(([n]) => !sent.has(n)));
  const names = [...sizes.keys()];
  return {
    rows, claude: { tools: sent.size, tokens: sum(sent) }, rare: { tools: rare.size, tokens: sum(rare) }, local: { tools: local.size, tokens: sum(local) },
    check: check({ claude: [...new Set([...names, ...LOOKUP])] }),
    core: core ? [...core] : null,
    review: core && today ? reviewCore({ toolDays, since: toolSince, core, claude: [...names, 'web_search'], today }) : null,
  };
}
