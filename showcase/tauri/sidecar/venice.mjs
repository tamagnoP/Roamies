// Round 3, item 3, step 4 (feature 46; the owner's answers of 2026-12-06 and 2026-12-08): Venice.ai, by API key.
//
// What is fixed here, in code:
//   - One address, https://api.venice.ai, and two paths on it: the list of text models (GET /api/v1/models?type=text)
//     and chat completions (POST /api/v1/chat/completions). Every request goes through veniceFetch, which refuses any
//     other URL and any redirect. The network guard allows the host only while venice.use is true (providers.mjs).
//   - The key comes from the macOS Keychain (keychain.mjs), asked for only while venice.use is true, and goes only into
//     the Authorization header of those two requests. It is never logged, kept in a file or put anywhere else.
//   - A Venice model is used only when Venice's own list (model_spec) marks it private, it can call tools, it isn't
//     end-to-end encrypted (that step isn't built: E2EE needs the prompt encrypted on the Mac, so such a model is never
//     used as an ordinary private one), it isn't offline, and it is one of models.choices. Checked before every request
//     against a list read within the day; when that can't be checked, nothing is sent (refusedWhy, createVenice.check).
//     "Anonymized" models, which pass the prompt on to another company, are refused outright.
//   - Every request carries Venice's own switches, fixed here: Venice's system prompt, web search, scraping, citations
//     and X search off; thinking stripped from the reply (VENICE_PARAMETERS). A model id is matched in full (VENICE_ID
//     has no ":"), so Venice's model-name suffixes, which can switch those on, can't be written.
//   - Reasoning only on a model whose list entry says it reasons, at the chosen level when the model takes it; off
//     otherwise. What it thinks is never read, shown or said.
import { readStream } from './local.mjs';

export const VENICE_ORIGIN = 'https://api.venice.ai';
export const VENICE_PATHS = Object.freeze({ models: '/api/v1/models', chat: '/api/v1/chat/completions' });
export const LIST_QUERY = '?type=text';
export const LIST_MAX_AGE_MS = 24 * 3600_000;
export const MAX_LIST = 500;
export const VENICE_PREFIX = 'venice:';
export const VENICE_ID = /^[a-z0-9][a-z0-9._-]{0,79}$/;
export const VENICE_PARAMETERS = Object.freeze({ include_venice_system_prompt: false, enable_web_search: 'off', enable_web_scraping: false, enable_web_citations: false, enable_x_search: false, strip_thinking_response: true });
export const VENICE_TAG = 'Venice';

/** settings/models.json's "venice" (protecting): use (false: nothing can reach Venice), maxTokens (a reply's length). */
export const VENICE = {
  use: { default: false, ok: (v) => typeof v === 'boolean' },
  maxTokens: { default: 1024, ok: (v) => Number.isInteger(v) && v >= 64 && v <= 4096 },
};
export const VENICE_SHOULD = { venice: 'should be an object, in { }', 'venice.use': 'should be true or false', 'venice.maxTokens': 'should be a whole number from 64 to 4096' };

/** "venice:<id>", as models.choices holds it. */
export const isVeniceEntry = (e) => typeof e === 'string' && e.startsWith(VENICE_PREFIX) && VENICE_ID.test(e.slice(VENICE_PREFIX.length));
export const veniceIdOf = (e) => (isVeniceEntry(e) ? e.slice(VENICE_PREFIX.length) : null);

export const LINES = Object.freeze({
  off: 'Venice is off (venice.use in settings/models.json), so nothing was sent.',
  noKey: 'There\'s no Venice key in the Keychain, so nothing was sent. Add it from the menu: Add a Venice Key.',
  noKeychain: 'The Keychain couldn\'t be read, so nothing was sent to Venice.',
  noList: 'Venice\'s list of models couldn\'t be read, so I couldn\'t check that the model is private. Nothing was sent.',
  listKey: 'Venice refused the key, so its list of models couldn\'t be read. Nothing was sent.',
  key: 'Venice refused the key, so nothing was sent elsewhere.',
  credit: 'Venice says the account has no credit left, so nothing was sent elsewhere.',
  many: 'Venice says there have been too many requests; try again in a moment. Nothing was sent elsewhere.',
  silent: 'Venice didn\'t answer, so nothing was sent elsewhere.',
  stalled: 'Venice sent nothing for two minutes, so I stopped the request. Nothing was sent elsewhere.',
});
export const statusLine = (status) => (status === 401 || status === 403 ? LINES.key : status === 402 ? LINES.credit : status === 429 ? LINES.many : `Venice answered with an error (${Number(status) || 0}), so nothing was sent elsewhere.`);

/** Venice's list (GET /api/v1/models) as Roamies keeps it: its text models only, each with what the list says of it.
 *  → [{ id, name, privacy ('private' | 'anonymized' | 'unknown'), tools, reasoning, efforts (the reasoning_effort
 *  values it takes), context, e2ee, tee, offline }], or null when it isn't a list. */
export function modelsFrom(json) {
  if (!Array.isArray(json?.data)) return null;
  const out = [];
  for (const m of json.data) {
    if (m?.type !== 'text' || typeof m.id !== 'string' || !VENICE_ID.test(m.id) || out.some((x) => x.id === m.id)) continue;
    const s = m.model_spec && typeof m.model_spec === 'object' ? m.model_spec : {}, c = s.capabilities && typeof s.capabilities === 'object' ? s.capabilities : {};
    out.push({
      id: m.id,
      name: typeof s.name === 'string' ? s.name.replace(/[^\p{L}\p{N} ._()+-]/gu, '').slice(0, 60) : '',
      privacy: s.privacy === 'private' ? 'private' : s.privacy === 'anonymized' ? 'anonymized' : 'unknown',
      tools: c.supportsFunctionCalling === true,
      reasoning: c.supportsReasoning === true,
      efforts: c.supportsReasoningEffort === true && Array.isArray(c.reasoningEffortOptions) ? c.reasoningEffortOptions.filter((x) => typeof x === 'string' && /^[a-z]{1,12}$/.test(x)).slice(0, 8) : [],
      context: Number.isInteger(s.availableContextTokens) && s.availableContextTokens > 0 ? s.availableContextTokens : null,
      e2ee: c.supportsE2EE === true || /^e2ee-/.test(m.id),
      tee: c.supportsTeeAttestation === true,
      offline: s.offline === true,
    });
    if (out.length >= MAX_LIST) break;
  }
  return out;
}

/** Why a Venice model can't be used, from the list ('' when it can). tail: how the line ends. */
export function refusedWhy(id, models, tail = 'so nothing was sent') {
  const m = Array.isArray(models) ? models.find((x) => x.id === id) : null;
  if (!m) return `Venice's list doesn't have ${id}, ${tail}.`;
  if (m.e2ee) return `${id} is end-to-end encrypted, and Roamies can't use those models yet (that step isn't built), ${tail}.`;
  if (m.privacy === 'anonymized') return `Venice marks ${id} anonymized: it passes your words on to another company, ${tail}.`;
  if (m.privacy !== 'private') return `Venice doesn't mark ${id} private, ${tail}.`;
  if (!m.tools) return `${id} can't use tools on Venice, ${tail}.`;
  if (m.offline) return `Venice says ${id} is offline, ${tail}.`;
  return '';
}
/** What Venice's list says of a model, as the chooser shows it: "private · tools · reasoning". */
export const marksOf = (m) => (m ? [m.privacy, m.tools ? 'tools' : 'no tools', m.reasoning ? 'reasoning' : 'no reasoning', ...(m.e2ee ? ['end-to-end encrypted'] : []), ...(m.offline ? ['offline'] : [])].join(' · ') : 'not in Venice\'s list');

/** A fetch that reaches only Venice's two addresses: any other URL is refused before a connection is made, and a
 *  redirect is an error. base: VENICE_ORIGIN (a stand-in on 127.0.0.1 only in the tests). */
export function veniceFetch({ base = VENICE_ORIGIN, fetchImpl = globalThis.fetch } = {}) {
  const allowed = new Set([`${base}${VENICE_PATHS.models}${LIST_QUERY}`, `${base}${VENICE_PATHS.chat}`]);
  return async (url, init = {}) => {
    const u = String(url);
    if (!allowed.has(u)) throw new Error('venice: refused, not one of Venice\'s two addresses');
    return fetchImpl(u, { ...init, redirect: 'error' });
  };
}

/** A lite request's body (lite.mjs) as Venice takes it: the model, the messages (the newest one, which the local server
 *  takes as its transient context, as the last message), the tools, the reply's length, Venice's fixed switches and
 *  the reasoning. Nothing the local server alone understands is sent (enable_thinking, transient_context, logit_bias).
 *  model: the list's entry; level: 'off' | 'low' | 'medium' | 'high'. */
export function veniceBody(b, { id, maxTokens = VENICE.maxTokens.default, level = 'off', model = null } = {}) {
  const messages = [...(b?.messages ?? [])];
  if (typeof b?.transient_context === 'string' && b.transient_context) messages.push({ role: 'user', content: b.transient_context });
  const out = { model: id, messages, temperature: 0, max_tokens: maxTokens, ...(Array.isArray(b?.tools) && b.tools.length ? { tools: b.tools } : {}), venice_parameters: { ...VENICE_PARAMETERS } };
  if (!model?.reasoning || level === 'off') {
    out.venice_parameters.disable_thinking = true;
    if (model?.efforts?.includes('none')) out.reasoning_effort = 'none';
  } else if (model.efforts?.includes(level)) out.reasoning_effort = level;
  return out;
}
/** The level a request on Venice thinks at, as the ledger keeps it: none when the model doesn't reason. */
export const thoughtAt = (model, level) => (model?.reasoning && ['low', 'medium', 'high'].includes(level) ? level : null);

const netCode = (e) => { for (let x = e, k = 0; x && k < 5; x = x.cause, k++) if (typeof x.code === 'string') return x.code.slice(0, 40); return e?.name === 'TimeoutError' ? 'timeout' : 'error'; };

/** One chat request to Venice, streamed. → { content, toolCalls, usage, firstMs, ms, noStreamRetries: 0 }; throws an
 *  error with a code-worded line (venice: true; network: true when nothing answered). */
export async function veniceChat({ fetch: f, base = VENICE_ORIGIN, key, body, signal, onChunk, onText }) {
  const t0 = performance.now();
  let res;
  try {
    res = await f(`${base}${VENICE_PATHS.chat}`, { method: 'POST', signal, headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify({ ...body, stream: true, stream_options: { include_usage: true } }) });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw Object.assign(new Error(LINES.silent), { venice: true, network: true, code: netCode(e) });
  }
  onChunk?.();
  if (!res.ok) { await res.text().catch(() => ''); throw Object.assign(new Error(statusLine(res.status)), { venice: true, status: res.status }); }
  const r = await readStream(res, t0, onText, onChunk);
  if (r.error) throw Object.assign(new Error(statusLine(0)), { venice: true });
  return { ...r, ms: performance.now() - t0, noStreamRetries: 0 };
}

/**
 * Venice for the sidecar. settings() → loadSettings's; key() → the key from the Keychain, or null (asked only while
 * venice.use is true); readState() / writeState(st): state.json, where the list is kept (venice: { at, models });
 * record(line): the ledger; log(kind, data); base and fetchImpl: the tests'.
 * → { on(), readList(why), check(id) → '' or the line, stored(), markOf(id), usable(id) (by the stored list, asking
 *   nothing), chat({ body, signal, onChunk }) }
 */
export function createVenice({ settings, key, readState, writeState, record = () => {}, log = () => {}, now = () => Date.now(), base = VENICE_ORIGIN, fetchImpl = globalThis.fetch } = {}) {
  const f = veniceFetch({ base, fetchImpl });
  const on = () => { try { return settings().venice?.use === true; } catch { return false; } };
  const stored = () => { try { const v = readState()?.venice; return v && Array.isArray(v.models) && Number.isFinite(v.at) ? v : null; } catch { return null; } };
  let reading = null;
  async function getKey() {
    if (!on()) return { problem: LINES.off };
    try { const k = await key(); return k ? { key: k } : { problem: LINES.noKey }; } catch { return { problem: LINES.noKeychain }; }
  }
  /** Venice's list, read with the key: when venice.use turns on, when the key is saved, and before a request when the
   *  list kept is a day old. One read at a time. → { models } or { problem } */
  function readList(why) {
    if (reading) return reading;
    reading = (async () => {
      const k = await getKey();
      if (k.problem) { if (on()) log('venice_list_failed', { why, key: k.problem === LINES.noKey ? 'none' : 'unreadable' }); return k; }
      let res;
      try { res = await f(`${base}${VENICE_PATHS.models}${LIST_QUERY}`, { headers: { authorization: `Bearer ${k.key}` }, signal: AbortSignal.timeout(20_000) }); } catch (e) { log('venice_list_failed', { why, code: netCode(e) }); return { problem: LINES.noList }; }
      if (!res.ok) { await res.text().catch(() => ''); log('venice_list_failed', { why, status: res.status }); return { problem: res.status === 401 || res.status === 403 ? LINES.listKey : LINES.noList }; }
      let models = null;
      try { models = modelsFrom(await res.json()); } catch { models = null; }
      if (!models) { log('venice_list_failed', { why, shape: true }); return { problem: LINES.noList }; }
      record({ kind: 'models', where: 'provider', provider: 'venice' });
      try { const st = readState() ?? {}; writeState({ ...st, venice: { at: now(), models } }); } catch (e) { log('venice_list_failed', { why, kept: String(e?.code ?? 'error').slice(0, 40) }); return { problem: LINES.noList }; }
      const n = (p) => models.filter(p).length;
      log('venice_list', { why, models: models.length, private: n((m) => m.privacy === 'private'), anonymized: n((m) => m.privacy === 'anonymized'), tools: n((m) => m.tools), e2ee: n((m) => m.e2ee), usable: n((m) => !refusedWhy(m.id, models)) });
      return { models };
    })().finally(() => { reading = null; });
    return reading;
  }
  /** Before every request: the list within the day (read again when it is older, or from a later clock), then the
   *  model's checks. → '' or the line; nothing is sent when it isn't ''. */
  async function check(id) {
    if (!on()) return LINES.off;
    let v = stored();
    if (!v || now() - v.at >= LIST_MAX_AGE_MS || v.at > now() + 60_000) {
      const r = await readList('day');
      if (r.problem) return r.problem;
      v = stored();
    }
    return refusedWhy(id, v?.models);
  }
  async function chat({ body, signal, onChunk }) {
    const k = await getKey();
    if (k.problem) throw Object.assign(new Error(k.problem), { venice: true });
    return veniceChat({ fetch: f, base, key: k.key, body, signal, onChunk });
  }
  const markOf = (id) => stored()?.models.find((m) => m.id === id) ?? null;
  return { on, readList, check, stored, markOf, usable: (id) => { const v = stored(); return on() && !!v && !refusedWhy(id, v.models); }, chat };
}
