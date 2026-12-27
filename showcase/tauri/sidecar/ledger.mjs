// Local-only build, feature 32: the ledger. One line per request to any model, in ledger.jsonl beside usage.jsonl:
// when, what kind (a request, a briefing, pi's summary, a fold, the memory update, the handover's part two, a
// warm-up, a hand-off to pi, the requests the claude program reports it made by itself, a request that failed at
// sign-in), where it went (the provider and which one, or this Mac), the model, its tokens (new,
// read from the cache, written to the cache, answered), how many screen captures it carried (a marked area,
// take_screenshot, see_photo) and how many window texts (read_window), the file texts and note texts it carried with
// their characters (feature 14: read_file and search_files; read_note and search_notes), how many words were swapped
// for stand-ins and back (feature 34: swaps, swapsBack; counts only), and whether it was private.
// One line that is not a model request: the claude program's one-time download (kind download, the owner, 2026-11-28
// 19:24), with where it came from; it is named apart in the answer. Never any of its content. "What left the Mac today?" is answered from it by code (leftLine) and never sent to a model.
import fs from 'node:fs';
import { SMALL_WORDS, saidAlone } from './phrases.mjs';
import { appendLine, rowsOf } from './lines.mjs'; // BROKEN M74

export const KINDS = ['request', 'briefing', 'piSummary', 'piUpdate', 'fold', 'memory', 'handover', 'warmup', 'pi', 'own', 'signInFailed', 'download', 'models']; // models: Venice's list of models read with the key (round 3, item 3, step 4)
/** Whether a request's error is a failed sign-in (the provider or the claude program refused the login). Such a
 *  request is kept as its own kind and named apart in the answer (the owner, 2026-11-26). The claude program's words for
 *  a login that ran out ("Failed to authenticate: this login reached its time limit …") too, and nothing else that only
 *  shares a word with them (the owner, 2026-12-11). */
export const signInFailed = (err) => /not logged in|NotLoggedIn|\b401\b|unauthori|invalid api key|please run \/login|authentication[_ ]?(?:error|failed)|\bfailed to authenticate\b|\blogin (?:has )?(?:expired|reached its time limit)|\boauth token (?:has )?expired/i.test(String(err?.message ?? err ?? ''));
// What Ladoa can't see, said with every answer (LOCAL-ONLY.md says the same).
export const UNSEEN = 'Not counted, because Ladoa can\'t see them: what the claude program sends to Anthropic by itself without reporting it (it connects when it starts, and makes small checks such as counting tokens), and pi\'s own requests.';
export const WINDOW_TOOLS = new Set(['read_window']);
export const LEFT_PHRASES = ['what left the mac today', 'what has left the mac today', 'what left this mac today', 'what has left this mac today', 'what left the mac', 'what has left the mac', 'what left my mac today', 'what did you send today', 'what was sent today', 'what went out today', 'what went to the provider today', 'what left today'];

/** "What left the Mac today?", said alone (the small words every phrase answered by code shares: phrases.mjs): the
 *  app's to answer, from the ledger. */
export const isLeftAsk = (text, fill = SMALL_WORDS) => saidAlone(text, LEFT_PHRASES, fill, { repeat: true });

/** A model's name as the ledger keeps it: a file path (a server started with a folder) or a model cache path
 *  becomes the model's own name, so no folder of the owner's is written (the owner, 2026-11-26). */
export function shortModel(m) {
  const s = String(m ?? '').trim();
  const hub = /models--[^/\\]+--([^/\\]+)/.exec(s);
  if (hub) return hub[1];
  if (/^(?:[/~]|[a-z]:[\\/])/i.test(s)) return s.split(/[/\\]+/).filter(Boolean).at(-1) ?? '';
  return s;
}
const n = (x) => (Number.isFinite(+x) && +x > 0 ? Math.round(+x) : 0);
/** One ledger line from what a caller knows: only numbers, names and the kind; anything else is dropped. */
export function ledgerLine({ t = Date.now(), kind, where = 'provider', provider = '', model = '', tokens = {}, estimate = null, marked = 0, screenshots = 0, photos = 0, windowTexts = 0, fileTexts = 0, fileChars = 0, noteTexts = 0, noteChars = 0, swaps = 0, swapsBack = 0, private: priv = false, thinking = null }) {
  if (!KINDS.includes(kind)) throw new Error(`no ledger kind ${kind}`);
  const tok = { new: n(tokens.new), cacheRead: n(tokens.cacheRead), cacheWrite: n(tokens.cacheWrite), out: n(tokens.out) };
  // Round 2 (the owner, 2026-12-03): the part of tokens that is an estimate, for a model call stopped before the provider
  // reported its count (estimateCall); only on a line that has one.
  const est = estimate && (n(estimate.new) || n(estimate.out)) ? { estimate: { calls: Math.max(1, n(estimate.calls)), new: Math.min(n(estimate.new), tok.new), out: Math.min(n(estimate.out), tok.out) } } : {};
  return { t, kind, where: where === 'mac' ? 'mac' : 'provider', provider: String(provider).slice(0, 40), model: shortModel(model).slice(0, 80), tokens: tok, captures: { marked: n(marked), screenshots: n(screenshots), photos: n(photos) }, windowTexts: n(windowTexts), fileTexts: n(fileTexts), fileChars: n(fileChars), noteTexts: n(noteTexts), noteChars: n(noteChars), swaps: n(swaps), swapsBack: n(swapsBack), private: !!priv, ...est, ...(['low', 'medium', 'high'].includes(thinking) ? { thinking } : {}) }; // thinking: round 3, item 3, step 1, the level a request on Claude's route thought at (none: off)
}
/** Round 2 (the owner, 2026-12-03, answer 3 (c)): a model call on the API route stopped before the provider reported its
 *  tokens (Stop, stand down, a new request, the two-minute limit), estimated as gg-agent estimates its own retries:
 *  characters ÷ 4. What was sent: the instructions, the tools as sent and the messages; what came back: the characters
 *  streamed before the stop. → { calls: 1, new, out } */
export function estimateCall({ system = '', tools = [], messages = [], outChars = 0 } = {}) {
  let chars = String(system ?? '').length;
  try { chars += JSON.stringify(tools ?? []).length + JSON.stringify(messages ?? []).length; } catch { /* counted as far as it went */ }
  return { calls: 1, new: Math.round(chars / 4), out: Math.round(Math.max(0, +outChars || 0) / 4) };
}
/** The captures and window texts in a request's tool calls (names only), less the calls that ended in an error
 *  (failed: their names, once per failed call), which carried nothing (the owner, 2026-11-29).
 *  → { screenshots, photos, windowTexts } */
export function countTools(all = [], failed = []) {
  const names = [...all];
  for (const f of failed) { const i = names.indexOf(f); if (i >= 0) names.splice(i, 1); }
  return { screenshots: names.filter((x) => x === 'take_screenshot').length, photos: names.filter((x) => x === 'see_photo').length, windowTexts: names.filter((x) => WINDOW_TOOLS.has(x)).length };
}

const fmt = (x) => x.toLocaleString('en-GB');
const plural = (k, one, many = `${one}s`) => `${fmt(k)} ${k === 1 ? one : many}`;
const KIND_WORDS = { request: ['request', 'requests'], briefing: ['briefing', 'briefings'], piSummary: ['summary of pi\'s reply', 'summaries of pi\'s replies'], piUpdate: ['update on pi\'s work', 'updates on pi\'s work'], fold: ['fold of the conversation', 'folds of the conversation'], memory: ['memory update', 'memory updates'], handover: ['handover part two', 'handover parts two'], warmup: ['warm-up', 'warm-ups'] };
const sumOf = (lines, f) => lines.reduce((a, l) => a + (Number(l[f]) || 0), 0);
/** Feature 14: "File texts: 2 (1,234 characters)." from the lines' counts, or the line for none. */
const texts = (lines, k, words, none) => { const c = sumOf(lines, `${k}Texts`); return c ? `${words}: ${fmt(c)} (${plural(sumOf(lines, `${k}Chars`), 'character')}).` : none; };
const dayOf = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
/** The answer to "What left the Mac today?", worded by code from today's lines. */
export function leftLine(lines, now = Date.now()) {
  const today = lines.filter((l) => dayOf(l.t) === dayOf(now));
  const failed = today.filter((l) => l.kind === 'signInFailed');
  const downloads = today.filter((l) => l.kind === 'download');
  const sentOut = today.filter((l) => l.where === 'provider' && l.kind !== 'pi' && l.kind !== 'signInFailed' && l.kind !== 'download'), mac = today.filter((l) => l.where === 'mac' && l.kind !== 'pi'), pi = today.filter((l) => l.kind === 'pi');
  // Round 3, item 3, step 4: Venice is named apart ("To Venice: …"), its list of models read with the key too.
  const out = sentOut.filter((l) => l.provider !== 'venice'), ven = sentOut.filter((l) => l.provider === 'venice');
  const parts = [];
  if (out.length) {
    const kinds = KINDS.filter((k) => k !== 'own' && out.some((l) => l.kind === k)).map((k) => { const c = out.filter((l) => l.kind === k).length; return `${fmt(c)} ${KIND_WORDS[k][c === 1 ? 0 : 1]}`; });
    const sum = (f) => out.reduce((a, l) => a + f(l), 0);
    const sent = sum((l) => l.tokens.new + l.tokens.cacheRead + l.tokens.cacheWrite), cached = sum((l) => l.tokens.cacheRead), answered = sum((l) => l.tokens.out);
    const where = [...new Set(out.map((l) => l.provider || 'the provider'))].join(' and ');
    const caps = [['marked', 'marked area'], ['screenshots', 'screenshot'], ['photos', 'photo']].map(([k, w]) => [sum((l) => l.captures[k]), w]).filter(([c]) => c).map(([c, w]) => plural(c, w));
    const wins = sum((l) => l.windowTexts), priv = out.filter((l) => l.private).length;
    const ownSent = out.filter((l) => l.kind === 'own').reduce((a, l) => a + l.tokens.new + l.tokens.cacheRead + l.tokens.cacheWrite, 0);
    parts.push(`Sent to ${where} today: ${kinds.length ? `${kinds.join(', ')}; ` : ''}${fmt(sent)} tokens sent (${fmt(cached)} of them read from its cache) and ${fmt(answered)} answered.`);
    if (ownSent) parts.push(`Of these, ${fmt(ownSent)} tokens were requests the claude program reported making by itself.`);
    const est = out.filter((l) => l.estimate), estTokens = est.reduce((a, l) => a + l.estimate.new + l.estimate.out, 0), estCalls = est.reduce((a, l) => a + l.estimate.calls, 0);
    if (estTokens) parts.push(`Of the tokens sent and answered, ${fmt(estTokens)} are an estimate (characters ÷ 4), for ${plural(estCalls, 'model call')} stopped before the provider reported ${estCalls === 1 ? 'its count' : 'their counts'}.`);
    parts.push(caps.length ? `Screen captures: ${caps.join(', ')}.` : 'No screen captures.');
    parts.push(wins ? `Window texts: ${fmt(wins)}.` : 'No window texts.');
    parts.push(texts(out, 'file', 'File texts', 'No file texts.'), texts(out, 'note', 'Note texts', 'No note texts.'));
    // Feature 34: the masking list's swaps, counted, never the words; nothing said when none were made.
    const swaps = sumOf(out, 'swaps'), back = sumOf(out, 'swapsBack'), masked = out.filter((l) => l.swaps > 0).length;
    if (swaps || back) parts.push(`Private words swapped for stand-ins: ${plural(swaps, 'time')} in ${plural(masked, 'request')} (${fmt(back)} swapped back).`);
    if (priv) parts.push(`${plural(priv, 'private request')} went to the provider.`);
  } else if (!ven.length) parts.push(failed.length ? 'No request to the provider was answered today.' : 'Nothing went to the provider today.');
  if (ven.length) {
    const req = ven.filter((l) => l.kind !== 'models'), lists = ven.length - req.length, sum = (f) => req.reduce((a, l) => a + f(l), 0);
    const listWords = lists ? `its list of models, read ${lists === 1 ? 'once' : `${fmt(lists)} times`}` : '';
    parts.push(req.length ? `To Venice: ${plural(req.length, 'request')}, ${fmt(sum((l) => l.tokens.new + l.tokens.cacheRead + l.tokens.cacheWrite))} tokens sent and ${fmt(sum((l) => l.tokens.out))} answered${lists ? `; ${listWords}` : ''}.` : `To Venice: ${listWords}; no request.`);
    for (const [k, w] of [['file', 'File texts sent to Venice'], ['note', 'Note texts sent to Venice']]) { const c = sumOf(req, `${k}Texts`); if (c) parts.push(`${w}: ${fmt(c)} (${plural(sumOf(req, `${k}Chars`), 'character')}).`); }
    const swaps = sumOf(req, 'swaps'), back = sumOf(req, 'swapsBack'), masked = req.filter((l) => l.swaps > 0).length;
    if (swaps || back) parts.push(`Private words swapped for stand-ins on the way to Venice: ${plural(swaps, 'time')} in ${plural(masked, 'request')} (${fmt(back)} swapped back).`);
  }
  if (failed.length) parts.push(`${plural(failed.length, 'request')} to ${[...new Set(failed.map((l) => l.provider || 'the provider'))].join(' and ')} failed at sign-in and got no answer; what ${failed.length === 1 ? 'it' : 'they'} sent before failing, if anything, isn't known.`);
  const warm = mac.filter((l) => l.kind === 'warmup').length, asked = mac.length - warm;
  if (mac.length) parts.push(`${asked ? `${plural(asked, 'request')} stayed on this Mac, with the local model` : 'Nothing was asked of the local model on this Mac'}${warm ? `${asked ? ', besides' : ', apart from'} ${plural(warm, 'warm-up')} checking it` : ''}.`);
  for (const [k, w] of [['file', 'File texts'], ['note', 'Note texts']]) { const c = sumOf(mac, `${k}Texts`); if (c) parts.push(`${w} read by the local model: ${fmt(c)} (${plural(sumOf(mac, `${k}Chars`), 'character')}).`); }
  if (pi.length) parts.push(`${plural(pi.length, 'hand-off')} to pi.`);
  if (downloads.length) parts.push(`The claude program was downloaded from ${[...new Set(downloads.map((l) => l.provider || 'the npm registry'))].join(' and ')}${downloads.length > 1 ? ` (${plural(downloads.length, 'time')})` : ''}, after your yes; it carried nothing of yours, only the request for the file.`);
  parts.push(UNSEEN);
  return parts.join(' ');
}

/** The ledger file. file: its path; keepDays(): how many days of lines are kept (limits.ledgerDays). */
export function createLedger({ file, keepDays = () => 90, now = () => Date.now(), log = () => {} }) {
  let checked = 0;
  return {
    record(o) {
      let line;
      try { line = ledgerLine({ t: now(), ...o }); } catch (e) { log('ledger_failed', { why: String(e.message).slice(0, 120) }); return null; }
      try { appendLine(file, JSON.stringify(line)); } catch (e) { log('ledger_failed', { why: String(e.code ?? e.message).slice(0, 120) }); }
      if (now() - checked > 6 * 3600_000) { checked = now(); this.prune(); }
      return line;
    },
    lines() {
      try { return rowsOf(fs.readFileSync(file, 'utf8')); } catch { return []; }
    },
    /** Why the file can't be read, or '' (BROKEN M75): one that isn't there holds nothing yet. */
    problem() { try { fs.closeSync(fs.openSync(file, 'r')); return ''; } catch (e) { return e.code === 'ENOENT' ? '' : String(e.code ?? e.message); } },
    left() { const why = this.problem(); return why ? `I can't say what left the Mac today: the record of it couldn't be read (${why}).` : leftLine(this.lines(), now()); },
    /** Lines older than keepDays go, rewritten atomically. */
    prune() {
      try {
        const cutoff = now() - keepDays() * 864e5, all = this.lines(), keep = all.filter((l) => l.t >= cutoff);
        if (keep.length === all.length) return 0;
        const tmp = `${file}.${process.pid}.tmp`;
        fs.writeFileSync(tmp, keep.map((l) => `${JSON.stringify(l)}\n`).join(''), { mode: 0o600 });
        fs.renameSync(tmp, file);
        return all.length - keep.length;
      } catch { return 0; }
    },
  };
}
