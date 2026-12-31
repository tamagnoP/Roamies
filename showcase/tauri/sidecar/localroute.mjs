// Local-only build, feature 23 (stage 3): a request to the local model, made by the app. The lite request
// (lite.mjs) with the checks (checks.mjs), the real tools by their names, the yes/no bubble for a change the model
// chose, its own short history, and a ledger line per call (feature 32), "this Mac". When it is used is stage 4's.
//
// What is fixed here, in code:
//   - The address is local.address and nothing else (local.mjs); every call goes through the guarded fetch.
//   - Before the first request to a server, the warm-up doubles as the live check (localserver.mjs). A problem is a
//     notice, and the local model is not used until the server is started again.
//   - The model's own words never reach a tool unchecked: the runner turns a call into the real tools' arguments.
//   - Its history is its own last local exchanges (local.historyExchanges), never the provider's conversation; the
//     exchanges code answered before the route are in it too, as his words and code's line (remember).
import { chat as chatOnce, localAddress, probe } from './local.mjs';
import { stallWatch } from './agentstream.mjs';
import { LOCAL_STALL_LINE, LOCAL_STALL_MS } from './watchdog.mjs';
import { withoutThinking } from './think.mjs'; // MINI-1, M3
import { createLiteRunner, heardText, liteRequest, liteState } from './lite.mjs';
import { createListKeeper } from './kinds.mjs'; // round 4, B1
import { liveCalls, liveCheck, modelLabel } from './localserver.mjs';
import { dayFrom } from './calendar.mjs';

export const NOT_ANSWERING = 'The local model isn\'t answering; nothing was sent.';
const plain = (t) => String(t ?? '').replace(/\s*\[[A-Za-z0-9_-]{2,}\]/g, '').trim();
const dayStartMs = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** The counts and today's blocks for the state line. todos: [{ id, title, due }]; blocks: { id: { start, minutes } }. */
export function liteFacts(todos, blocks, now = Date.now()) {
  const t0 = dayStartMs(now), t1 = t0 + 864e5, week = t0 + 7 * 864e5;
  const dated = todos.filter((t) => typeof t.due === 'number');
  const plan = Object.entries(blocks ?? {}).filter(([, b]) => b && b.start >= t0 && b.start < t1).map(([id, b]) => ({ todo: id, title: todos.find((t) => t.id === id)?.title ?? '', start: b.start, minutes: b.minutes })).filter((b) => b.title).sort((a, b) => a.start - b.start);
  return { open: todos.length, today: dated.filter((t) => t.due >= t0 && t.due < t1).length, week: dated.filter((t) => t.due >= t0 && t.due < week).length, overdue: dated.filter((t) => t.due < now).length, none: todos.length - dated.length, plan };
}

/**
 * settings() → loadSettings's (local, calendar, persona); userName; tool(name) → the app's tool ({ execute }) by its
 * real name; todos() → the open to-dos [{ id, title, due (ms or null) }]; blocks() → { id: { start, minutes } };
 * server: the model server Ladoa starts itself (modelserver.mjs), or null; readDaily() → today's daily note as text; confirm({ question }) → true, false or null (the yes/no bubble);
 * record(line) → the ledger; log(kind, data); fetchImpl (tests).
 * stallMs: nothing from the model for this long ends the request with LOCAL_STALL_LINE, as Claude's route has (the
 *   owner, 2026-12-03); the server's start, a tool running and a question waiting for his answer don't count.
 * → { request(said, { signal, private, onEvent }) → { reply, by, calls, ... } or { problem } (a code-worded line; private: the
 *   ledger lines say so), ready() → '' or the
 *   problem, reset() (the server was started again: check it again), history() }
 */
export function createLocalRoute({ settings, userName = 'the user', server = null, tool, todos = () => [], blocks = () => ({}), fields = () => null, apps = () => [], readDaily = async () => '', listProblem = () => '', keepAfterMs = 3000, confirm = async () => null, choose = null, lengthOf = () => null, noteThere = null, record = () => {}, log = () => {}, now = () => Date.now(), fetchImpl, stallMs = LOCAL_STALL_MS, held = () => '' } = {}) {
  // The ledger's name for the model: the one local.start names (e4b, e2b) when Ladoa started the server.
  const label = (model) => { try { const st = settings().local.start; return st?.python ? modelLabel(st.model) : model; } catch { return model; } };
  let checked = null; // { address, problem, model }: the live check of the server at that address
  const history = [];
  // Round 4, B1: the list the model picks a kind of request from is asked now and then, and the server forgets its opening after a
  // few other requests (1.1 s to read again, 0.4 s when it is there). So it is sent again once he has his answer and has started to
  // hear it, and never when he speaks again first.
  let keeping = null;
  const letGo = () => { if (keeping) { clearTimeout(keeping.timer); keeping.stop.abort(); keeping = null; } };
  const list = createListKeeper(async (body) => {
    const res = await chatOnce({ address: keeping.address, signal: keeping.stop.signal, fetchImpl, body });
    record({ kind: 'warmup', where: 'mac', provider: 'local', model: label(body.model) });
    return res;
  });
  const keepList = (address, model) => {
    letGo();
    const mine = keeping = { address, stop: new AbortController(), timer: null };
    mine.timer = setTimeout(() => { list.keep(model).catch(() => { /* he spoke, or the server is gone: after the next request */ }).finally(() => { if (keeping === mine) keeping = null; }); }, keepAfterMs);
    mine.timer.unref?.();
  };
  let turns = 0; // feature 14: each request is its own "this request" for the file tools
  async function ready() {
    const s = settings().local, address = localAddress(s.address);
    if (!address) return { problem: 'The local model is off: local.address is empty.' };
    const h = held(); // round 3, item 3, step 2: a model written out in full, not rated yet: nothing is sent to it
    if (h) return { problem: h };
    // Stage 6: the server Ladoa starts itself, started now if it isn't running; a new start is checked again.
    const started = server ? await server.ensure() : '';
    if (started) return { problem: started, retry: true };
    if (checked?.address === address && checked.starts === (server?.starts ?? 0)) return checked;
    const models = await probe(address, { fetchImpl });
    if (!models?.length) return { problem: NOT_ANSWERING, retry: true };
    const model = s.model && models.includes(s.model) ? s.model : s.model ? null : models[0];
    if (!model) return { problem: `The local model server doesn't have the model "${s.model}" (local.model).` };
    const t0 = now();
    let r;
    try { r = await liveCheck({ ...liveCalls(address, fetchImpl), model, name: userName }); } catch (e) { return { problem: NOT_ANSWERING, retry: true, why: String(e?.message ?? e).slice(0, 120) }; }
    record({ kind: 'warmup', where: 'mac', provider: 'local', model: label(model) });
    log('local_checked', { ms: now() - t0, problem: !!r.problem, cached: r.cached ?? null });
    checked = { address, model, problem: r.problem, starts: server?.starts ?? 0 }; list.reset();
    return checked;
  }
  async function request(said, { signal: outer, private: priv = false, only = null, onEvent = () => {}, shapes = null, note = null, named = null } = {}) { // named: the one to-do code resolved (lite.mjs withName; the owner, 2026-12-10, answer b) // note: code's line naming the to-do it resolved (mentioned.mjs nameNote) // shapes: round 3, item 6 (lite.mjs) // only: the to-do he picked by code (round 2, item 6): others with its title are left out
    const r = await ready();
    if (r.problem) { if (r.retry) checked = null; return { problem: r.problem }; }
    letGo();
    // The two-minute limit (the owner, 2026-12-03): armed once the server is ready; paused while a tool runs.
    const stop = new AbortController(), signal = outer ? AbortSignal.any([outer, stop.signal]) : stop.signal;
    let stalled = false, held = 0;
    const watch = stallWatch(stallMs, () => { stalled = true; stop.abort(); });
    const seen = () => { onEvent(); watch.event({}); };
    const paused = async (fn) => { const k = `t${++held}`; watch.event({ type: 'tool_call_start', toolCallId: k }); try { return await fn(); } finally { watch.event({ type: 'tool_call_end', toolCallId: k }); } };
    const s = settings(), local = s.local, address = localAddress(local.address);
    const open = (() => { try { return todos(); } catch { return []; } })(), b = (() => { try { return blocks(); } catch { return {}; } })();
    const picked = only && open.find((t) => t.id === only), same = (t) => String(t.title).toLowerCase().trim() === String(picked.title).toLowerCase().trim();
    const items = open.filter((t) => !picked || t.id === only || !same(t)).map((t) => ({ id: t.id, title: t.title, ...(t.kind ? { kind: t.kind } : {}), ...(t.private ? { private: true } : {}) }));
    const planOf = async (day) => { const d = dayFrom(day, now()); if (!d) return []; const t0 = d.getTime(); return Object.entries(b).filter(([, x]) => x.start >= t0 && x.start < t0 + 864e5).map(([id, x]) => ({ todo: id, title: open.find((t) => t.id === id)?.title ?? '', start: x.start, minutes: x.minutes })); };
    const dueOf = async (id) => { const t = open.find((x) => x.id === id); return typeof t?.due === 'number' ? { ms: t.due, dayOnly: false } : null; };
    // seePrivate: the local route sees private items (privacy.mjs); Claude's calls never carry it. Feature 14: the
    // file tools read his words in this request (heard), give the smaller part (local), and count the file and note
    // texts the next model call carries (count), for its ledger line.
    const texts = { fileTexts: 0, fileChars: 0, noteTexts: 0, noteChars: 0 }, turn = `local-${++turns}`;
    const count = (kind, chars) => { if (kind === 'file' || kind === 'note') { texts[`${kind}Texts`]++; texts[`${kind}Chars`] += Math.max(0, Math.round(chars) || 0); } };
    const taken = () => { const t = { ...texts }; for (const k of Object.keys(texts)) texts[k] = 0; return t; };
    const call = (name) => { const t = tool(name); return t ? { execute: (a, ctx) => paused(() => t.execute(a, { ...ctx, signal, seePrivate: true, local: true, heard: said, turn, count })) } : null; };
    // BROKEN M22: the calendar's line for him (onSay), never its text for the model ("…, and on the to-do list as c12").
    const blockLine = (name) => async (a) => { let said = ''; const text = String(await paused(() => tool(name).execute(a, { signal, seePrivate: true, onSay: (l) => { said = String(l ?? ''); } })) ?? ''); return { text, say: said || heardText(text) || plain(text) }; };
    const run = createLiteRunner({ tool: call, blocks: { schedule_block: blockLine('schedule_block'), move_block: blockLine('move_block') }, todos: async () => items, readDaily, now, said: () => said, before: () => history, planOf, dueOf, blockOf: async (id) => b?.[id] ?? null, lengthOf: async (id) => lengthOf(id), owner: [s.persona?.name ?? '', userName], choose: choose ? (q) => paused(() => choose(q)) : null, noteThere: noteThere ? (t, o) => noteThere(t, { ...o, seePrivate: true }) : null }); // the owner, 2026-12-05: a bare number
    const hours = { dayStart: s.calendar.dayStart, dayEnd: s.calendar.dayEnd };
    const t0 = now();
    let out;
    try {
      out = await liteRequest({
        chat: async (body) => { const res = await chatOnce({ address, body, signal, fetchImpl, onChunk: seen }); record({ kind: 'request', where: 'mac', provider: 'local', model: label(r.model), private: priv, ...taken(), tokens: { new: (res.usage?.prompt_tokens ?? 0) - (res.usage?.prompt_tokens_details?.cached_tokens ?? 0), cacheRead: res.usage?.prompt_tokens_details?.cached_tokens ?? 0, out: res.usage?.completion_tokens ?? 0 } }); return res; },
        run, name: userName, model: r.model, said, note, named, kinds: list.ready(), state: liteState({ name: userName, now: now(), facts: listProblem() ? { unread: listProblem() } : liteFacts(open, b, now()) }),
        history: history.slice(-local.historyExchanges), maxSteps: local.maxSteps, now: now(), hours, items,
        confirm: async (p) => paused(() => confirm(p)), confirmChanges: local.confirmChanges, persona: s.persona?.name ?? '', blocked: (id) => !!b?.[id], hasDue: (id) => open.some((t) => t.id === id && t.due != null), shapes, apps: apps(), fields: (() => { try { return fields(items); } catch { return null; } })(), // the owner, 2026-12-10, item 2
      });
    } catch (e) {
      watch.stop();
      if (stalled && !outer?.aborted) { log('stalled', { route: 'local', ms: now() - t0 }); return { problem: LOCAL_STALL_LINE }; }
      if (outer?.aborted) throw e;
      checked = null;
      log('local_failed', { why: String(e?.message ?? e).slice(0, 160) });
      return { problem: NOT_ANSWERING };
    }
    watch.stop();
    log('local_request', { ms: now() - t0, by: out.by, ...(out.shape ? { shape: true } : {}), ...(out.named ? { named: true } : {}), ...(out.by === 'replaced' ? { changeClaimed: !!out.changeClaimed } : {}), calls: out.calls.map((c) => c.name), steps: out.usage.length, firstMs: out.firstMs, retries: out.noStreamRetries, ...(out.kind ? { kind: out.kind.key, kindMs: out.kind.ms, kindUsed: out.kind.used } : {}) });
    if (out.reply) history.push({ said, reply: out.reply, at: now(), private: !!priv });
    list.used(out.usage.length - (out.kind ? 1 : 0)); if (out.kind) list.asked();
    if (out.usage.length) keepList(address, r.model);
    while (history.length > 20) history.shift();
    return out;
  }
  /** One tool-less request (the handover's part two, a briefing, a summary of private exchanges): the fixed opening
   *  is not used. kind: the ledger's. → the reply's text, or throws. */
  async function oneShot({ kind, system, text, maxTokens = 400, private: priv = false, signal } = {}) {
    const r = await ready();
    if (r.problem) { if (r.retry) checked = null; throw new Error(r.problem); }
    const address = localAddress(settings().local.address);
    const res = await chatOnce({ address, signal, fetchImpl, stream: false, body: { model: r.model, temperature: 0, max_tokens: maxTokens, enable_thinking: false, messages: [{ role: 'system', content: system }, { role: 'user', content: text }] } });
    record({ kind, where: 'mac', provider: 'local', model: label(r.model), private: priv, tokens: { new: (res.usage?.prompt_tokens ?? 0) - (res.usage?.prompt_tokens_details?.cached_tokens ?? 0), cacheRead: res.usage?.prompt_tokens_details?.cached_tokens ?? 0, out: res.usage?.completion_tokens ?? 0 } });
    const out = withoutThinking(res.content).trim(); // MINI-1, M3: never its thinking
    if (!out) throw new Error('the local model gave no answer');
    return out;
  }
  /** The private exchanges not yet summarised, and the mark that they are. */
  const privateSince = (t) => history.filter((h) => h.private && h.at > t);
  /** Follow-ups (the owner, 2026-12-09, item 2): an exchange code answered before the route, in the history the next
   *  request sees: his words and code's own line. */
  const remember = ({ said, reply, private: priv = false } = {}) => { if (!String(said ?? '').trim() || !String(reply ?? '').trim()) return; history.push({ said: String(said).trim(), reply: String(reply).trim(), at: now(), private: !!priv }); while (history.length > 20) history.shift(); };
  return { request, oneShot, privateSince, remember, ready: async () => (await ready()).problem ?? '', reset: () => { checked = null; }, history: () => [...history], served: () => checked?.model ?? null }; // served: round 3, item 3, step 2
}
