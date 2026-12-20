import { ThinkFilter } from './think.mjs';

// gg-agent also rejects a stream's result promise when a request fails. Nothing awaits it while we iterate,
// so Node treats it as unhandled and exits. The error still reaches the caller through the events.
// MINI-1, M3: thinking written into the reply text never reaches the voice or the bubble (think.mjs); what a turn
// held back goes out before its end.
export function agentEvents(stream) {
  const events = stream[Symbol.asyncIterator](); // claim the events first so then() doesn't drain them
  stream.then(undefined, () => {});
  return withoutThinkingEvents(events);
}

async function* withoutThinkingEvents(events) {
  const think = new ThinkFilter();
  for await (const e of { [Symbol.asyncIterator]: () => events }) {
    if (e?.type === 'text_delta') { const text = think.push(e.text); if (text) yield { ...e, text }; continue; }
    if (e?.type === 'turn_end') { const text = think.flush(); if (text) yield { type: 'text_delta', text }; }
    yield e;
  }
  const text = think.flush();
  if (text) yield { type: 'text_delta', text };
}

/** Calls onStall once nothing has arrived for `ms`. A tool running (it may be waiting on the user) pauses it. */
export function stallWatch(ms, onStall) {
  const tools = new Set();
  let timer = null, done = false;
  const arm = () => {
    clearTimeout(timer); timer = null;
    if (!done && !tools.size) timer = setTimeout(() => { done = true; onStall(); }, ms);
  };
  arm();
  return {
    event(e) {
      if (e?.type === 'tool_call_start') tools.add(e.toolCallId);
      else if (e?.type === 'tool_call_end') tools.delete(e.toolCallId);
      arm();
    },
    stop() { done = true; clearTimeout(timer); },
  };
}
