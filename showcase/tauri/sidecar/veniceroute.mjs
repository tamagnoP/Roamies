// Round 3, item 3, step 4 (feature 46): a request to a Venice model, made by the app. The local route's code layer
// (lite.mjs: the lite request, its checks and the 14 lite tools; code places the times and does the obvious actions, a
// change the model chose is shown for a yes), with what Claude's route keeps from the provider:
//   - Masking at the door (guarantee 9): every word on the masking list is swapped for its stand-in in what is sent,
//     and swapped back in what comes back, before anything is shown, said or passed to a tool (mask.mjs).
//   - Private items are never sent: the to-dos and blocks given to the request leave them out, the tools run without
//     seePrivate (as Claude's do), and every tool result and the daily note have their titles replaced (privacy.mjs).
//     A private request never comes here (route.mjs sends it to the local model alone).
//   - Its own history, never the local route's (which holds private exchanges) and never Claude's conversation; the
//     exchanges code answered before the route are in it too, private titles replaced (remember).
//   - The model is checked before every request (venice.mjs: private, tools, not end-to-end encrypted, within the day).
//   - A ledger line per model call, provider "venice", with its tokens, its swaps and the level it thought at.
import { stallWatch } from './agentstream.mjs';
import { dayFrom } from './calendar.mjs';
import { matchTitle } from './checks.mjs';
import { createLiteRunner, heardText, liteRequest, liteState } from './lite.mjs';
import { liteFacts } from './localroute.mjs';
import { gatedKinds } from './readsask.mjs'; // round 4, A2a: the reads his words must ask for
import { LINES, thoughtAt, veniceBody } from './venice.mjs';
import { LOCAL_STALL_MS } from './watchdog.mjs';

const plain = (t) => String(t ?? '').replace(/\s*\[[A-Za-z0-9_-]{2,}\]/g, '').trim();

/** A Venice body with every word on the masking list swapped for its stand-in (mk: mask.mjs's masker; use counts the
 *  swaps), and the note on stand-ins added to the opening. */
export function maskBody(body, mk, use) {
  if (!mk?.active) return body;
  const messages = body.messages.map((m, i) => ({
    ...m,
    ...(typeof m.content === 'string' ? { content: mk.out(m.content, use) + (i === 0 && m.role === 'system' && mk.note ? `\n\n${mk.note}` : '') } : {}),
    ...(Array.isArray(m.tool_calls) ? { tool_calls: m.tool_calls.map((c) => ({ ...c, function: { ...c.function, arguments: mk.out(String(c.function?.arguments ?? ''), use) } })) } : {}),
  }));
  return { ...body, messages };
}

/**
 * venice: createVenice's; settings() → loadSettings's; userName; tool(name) → the app's tool by its real name;
 * todos() → the open to-dos [{ id, title, due, private }]; blocks() → { id: { start, minutes } }; readDaily(); confirm;
 * choose; record(line) → the ledger; log; masker() → mask.mjs's masker for this request; hide(text) → the text with
 * every private title replaced; stallMs: nothing from Venice for this long ends the request.
 * → { request(said, { id, level, signal, onEvent, only, shapes }) → the lite request's result, or { problem,
 *   network? } (a code-worded line; network: nothing answered, as offline), history() }
 */
/** Round 4, E2 (the owner, 2026-12-13): the reads Venice's route gates, in one place, so the app and the bench
 *  (bench/localrun.mjs) can never send a different request. test/venicegate.test.mjs fails if they do. */
export const veniceGate = (fileContents = 'ask') => gatedKinds(fileContents);

export function createVeniceRoute({ venice, settings, userName = 'the user', tool, todos = () => [], blocks = () => ({}), fields = () => null, apps = () => [], readDaily = async () => '', listProblem = () => '', confirm = async () => null, choose = null, lengthOf = () => null, noteThere = null, record = () => {}, log = () => {}, now = () => Date.now(), masker = () => null, hide = (t) => t, stallMs = LOCAL_STALL_MS } = {}) {
  const history = [];
  let turns = 0;
  const hideResult = (r) => (typeof r === 'string' ? hide(r) : r && typeof r === 'object' && Array.isArray(r.content) ? { ...r, content: r.content.map((p) => (p?.type === 'text' ? { ...p, text: hide(p.text) } : p)) } : r);
  async function request(said, { id, level = 'off', signal: outer, onEvent = () => {}, only = null, shapes = null, note = null } = {}) { // note: code's line naming the to-do it resolved (mentioned.mjs nameNote), private titles hidden
    const problem = await venice.check(id);
    if (problem) return { problem };
    const stop = new AbortController(), signal = outer ? AbortSignal.any([outer, stop.signal]) : stop.signal;
    let stalled = false, held = 0;
    const watch = stallWatch(stallMs, () => { stalled = true; stop.abort(); });
    const seen = () => { onEvent(); watch.event({}); };
    const paused = async (fn) => { const k = `t${++held}`; watch.event({ type: 'tool_call_start', toolCallId: k }); try { return await fn(); } finally { watch.event({ type: 'tool_call_end', toolCallId: k }); } };
    const s = settings(), model = venice.markOf(id), mk = masker();
    const all = (() => { try { return todos(); } catch { return []; } })(), hidden = new Set(all.filter((t) => t.private).map((t) => t.id));
    const open = all.filter((t) => !t.private), b = Object.fromEntries(Object.entries((() => { try { return blocks(); } catch { return {}; } })() ?? {}).filter(([k]) => !hidden.has(k)));
    const picked = only && open.find((t) => t.id === only), same = (t) => String(t.title).toLowerCase().trim() === String(picked.title).toLowerCase().trim();
    const items = open.filter((t) => !picked || t.id === only || !same(t)).map((t) => ({ id: t.id, title: t.title, ...(t.kind ? { kind: t.kind } : {}) }));
    const planOf = async (day) => { const d = dayFrom(day, now()); if (!d) return []; const t0 = d.getTime(); return Object.entries(b).filter(([, x]) => x.start >= t0 && x.start < t0 + 864e5).map(([k, x]) => ({ todo: k, title: open.find((t) => t.id === k)?.title ?? '', start: x.start, minutes: x.minutes })); };
    const dueOf = async (k) => { const t = open.find((x) => x.id === k); return typeof t?.due === 'number' ? { ms: t.due, dayOnly: false } : null; };
    const texts = { fileTexts: 0, fileChars: 0, noteTexts: 0, noteChars: 0 }, turn = `venice-${++turns}`;
    const count = (kind, chars) => { if (kind === 'file' || kind === 'note') { texts[`${kind}Texts`]++; texts[`${kind}Chars`] += Math.max(0, Math.round(chars) || 0); } };
    const taken = () => { const t = { ...texts }; for (const k of Object.keys(texts)) texts[k] = 0; return t; };
    // No seePrivate: the tools leave private items out, as they do for Claude; what they give back is hidden again. A
    // file's text: the local route's smaller part (local: limits.localFileChars), the less sent the better.
    const call = (name) => { const t = tool(name); return t ? { execute: async (a, ctx) => hideResult(await paused(() => t.execute(a, { ...ctx, signal, local: true, heard: said, turn, count }))) } : null; };
    // BROKEN M22: the calendar's line for him (onSay), never its text for the model ("…, and on the to-do list as c12").
    const blockLine = (name) => async (a) => { let said = ''; const text = hide(String(await paused(() => tool(name).execute(a, { signal, onSay: (l) => { said = String(l ?? ''); } })) ?? '')); return { text, say: said ? hide(said) : heardText(text) || plain(text) }; };
    const run = createLiteRunner({ tool: call, blocks: { schedule_block: blockLine('schedule_block'), move_block: blockLine('move_block') }, todos: async () => items, readDaily: async () => hide(await readDaily()), now, said: () => said, before: () => history, planOf, dueOf, blockOf: async (id) => b?.[id] ?? null, lengthOf: async (id) => lengthOf(id), owner: [s.persona?.name ?? '', userName], choose: choose ? (q) => paused(() => choose(q)) : null, noteThere, hidden: (t) => !matchTitle(t, all.filter((x) => x.private)).none });
    const hours = { dayStart: s.calendar.dayStart, dayEnd: s.calendar.dayEnd };
    const t0 = now();
    let out;
    try {
      out = await liteRequest({
        chat: async (body) => {
          const use = { swaps: 0, swapsBack: 0 };
          const sent = maskBody(veniceBody(body, { id, maxTokens: s.venice.maxTokens, level, model }), mk, use);
          const res = await venice.chat({ body: sent, signal, onChunk: seen });
          const u = res.usage ?? {}, cached = u.prompt_tokens_details?.cached_tokens ?? 0;
          const back = mk?.active ? { ...res, content: mk.back(String(res.content ?? ''), use), toolCalls: res.toolCalls.map((c) => ({ ...c, args: mk.back(String(c.args ?? ''), use) })) } : res;
          record({ kind: 'request', where: 'provider', provider: 'venice', model: id, ...taken(), swaps: use.swaps, swapsBack: use.swapsBack, thinking: thoughtAt(model, level), tokens: { new: Math.max(0, (u.prompt_tokens ?? 0) - cached), cacheRead: cached, out: u.completion_tokens ?? 0 } });
          return back;
        },
        run, name: userName, model: id, said, note: note ? hide(note) : null, state: liteState({ name: userName, now: now(), facts: listProblem() ? { unread: listProblem() } : liteFacts(open, b, now()) }),
        history: history.slice(-s.local.historyExchanges), maxSteps: s.local.maxSteps, now: now(), hours, items,
        confirm: async (p) => paused(() => confirm(p)), confirmChanges: s.local.confirmChanges, persona: s.persona?.name ?? '', blocked: (k) => !!b?.[k], hasDue: (k) => open.some((t) => t.id === k && t.due != null), shapes, apps: apps(), fields: (() => { try { return fields(items); } catch { return null; } })(), gateReads: veniceGate(s.fileContents), // the owner, 2026-12-10, item 2; gateReads: round 4, A2a (a note or the day's note is read only when his words ask for it; a file too where the app's own bubble is off)
      });
    } catch (e) {
      watch.stop();
      if (stalled && !outer?.aborted) { log('stalled', { route: 'venice', ms: now() - t0 }); return { problem: LINES.stalled }; }
      if (outer?.aborted) throw e;
      log('venice_failed', { status: e?.status ?? null, network: !!e?.network, code: e?.code ?? null });
      return e?.venice ? { problem: e.message, network: !!e.network } : { problem: LINES.silent };
    }
    watch.stop();
    log('venice_request', { ms: now() - t0, by: out.by, ...(out.shape ? { shape: true } : {}), calls: out.calls.map((c) => c.name), steps: out.usage.length, firstMs: out.firstMs });
    if (out.reply) history.push({ said, reply: out.reply, at: now() });
    while (history.length > 20) history.shift();
    return out;
  }
  /** Follow-ups (the owner, 2026-12-09, item 2): an exchange code answered before the route, with every private title
   *  replaced, as in its tool results. */
  const remember = ({ said, reply } = {}) => { if (!String(said ?? '').trim() || !String(reply ?? '').trim()) return; history.push({ said: hide(String(said).trim()), reply: hide(String(reply).trim()), at: now() }); while (history.length > 20) history.shift(); };
  return { request, remember, history: () => [...history] };
}
