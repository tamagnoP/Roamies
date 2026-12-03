// Ours (round 2, item 2; the catalogue plan's step 2, 2026-11-30, with the owner's answers of 2026-12-01): the tool
// catalogue. catalogue.json has a row per tool, on Claude's route or the local route, and per action answered by code
// that has no tool of its own. Worked out here, never kept in the file: which route has each tool, whether it ends a
// request with a line worded by code (onecall.mjs), its size as sent, and its uses (state.json → toolUse: per row, how
// often the model called it, how often code answered it with no model, and the last day; never an argument or a word).
// Nothing here changes what is sent to any model: the catalogue is shown on Mission Control's Tools page only.
import { resolveToolSchema } from '@kenkaiiii/gg-ai';
import CATALOGUE from './catalogue.json' with { type: 'json' };
import { LITE_TOOLS } from './lite.mjs';
import { ACTIONS } from './meaning.mjs';
import { LINES } from './onecall.mjs';

export const ROWS = Object.freeze(CATALOGUE.rows.map((r) => Object.freeze({ ...r, oneCall: Object.hasOwn(LINES, r.name) })));
const ROW = new Map(ROWS.map((r) => [r.name, r]));
/** The row of an action answered by code (its key in meanings.json) → the row's name. */
export const ROW_OF_MEANING = Object.freeze(Object.fromEntries(ROWS.filter((r) => r.meaning).map((r) => [r.meaning, r.name])));
export const LOCAL_NAMES = Object.freeze(LITE_TOOLS.map((t) => t.function.name));
/** The provider's own tools, run by Anthropic (gg-ai's webSearch). */
export const SERVER_NAMES = Object.freeze(['web_search']);

/** Tokens, as the catalogue plan counted them: characters ÷ 4. */
export const tokensOf = (chars) => (chars == null ? null : Math.round(chars / 4));
/** A tool on Claude's route, as it is sent (its name, description and argument schema): its characters, or null. */
export function claudeChars(tool) {
  try { return JSON.stringify({ name: tool.name, description: tool.description ?? '', input_schema: tool.rawInputSchema ?? resolveToolSchema(tool) }).length; } catch { return null; }
}
/** A tool on the local route, as lite.mjs sends it: its characters. */
export const localChars = (def) => JSON.stringify(def).length;

/** The actions answered by code with no tool and no key in meanings.json: their phrases are matched by code alone
 *  (feature 40's find, feature 44's company, private mode). Counted as code uses of their rows (the owner, 2026-12-03). */
export const PHRASE_ACTIONS = Object.freeze(['find', 'company', 'private_mode']);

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

/** What Mission Control's Tools page shows. sizes: measureTools() of Claude's tools; toolUse: state.json's; wordings:
 *  the learned wordings [{ words, action }]. */
export function toolsSnapshot({ sizes = new Map(), toolUse = {}, wordings = [] }) {
  const local = new Map(LITE_TOOLS.map((d) => [d.function.name, localChars(d)]));
  const use = countUse(toolUse, [], 'model', null);
  const rows = ROWS.map((r) => ({
    name: r.name, does: r.does, kind: r.kind, needs: r.needs, byCode: r.byCode, group: r.group, meaning: r.meaning, oneCall: r.oneCall,
    claude: sizes.has(r.name), local: local.has(r.name),
    claudeTokens: tokensOf(sizes.get(r.name) ?? null), localTokens: tokensOf(local.get(r.name) ?? null),
    model: use[r.name]?.model ?? 0, code: use[r.name]?.code ?? 0, last: use[r.name]?.last ?? null,
    wordings: r.meaning ? wordings.filter((w) => w.action === r.meaning).map((w) => w.words) : [],
  }));
  const sum = (m) => tokensOf([...m.values()].reduce((a, c) => a + (c ?? 0), 0));
  return { rows, claude: { tools: sizes.size, tokens: sum(sizes) }, local: { tools: local.size, tokens: sum(local) }, check: check({ claude: [...sizes.keys()] }) };
}
