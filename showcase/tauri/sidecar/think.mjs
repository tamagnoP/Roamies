// MINI-1, M3: thinking is never read aloud or shown in the bubble. A model can write its thinking into its reply in
// four forms: Gemma 4's channel (<|channel>thought … <channel|>, from its chat template), <think>, <thinking> and
// <thought>. This one filter takes them out, also when a tag comes split across chunks, where a model's text enters
// the app: Claude's route (agentstream.mjs), the local and Venice routes (lite.mjs) and the local side calls
// (localroute.mjs). What is inside a block is dropped; a block left open at the end is thinking too; a closing tag
// with no opening one is taken out on its own (what came before it has already gone out).
const OPEN = ['<|channel>', '<think>', '<thinking>', '<thought>'];
const CLOSE = ['<channel|>', '</think>', '</thinking>', '</thought>'];
const esc = (s) => s.replace(/[|\\/<>]/g, (c) => `\\${c}`);
const ANY = new RegExp([...OPEN, ...CLOSE].map(esc).join('|'), 'i');
const CLOSING = new RegExp(CLOSE.map(esc).join('|'), 'i');
const LONGEST = Math.max(...[...OPEN, ...CLOSE].map((t) => t.length));

export class ThinkFilter {
  constructor() { this.buf = ''; this.inside = false; }
  /** More of the reply. → what can be shown and said now. */
  push(text) {
    this.buf += String(text ?? '');
    let out = '';
    for (;;) {
      const m = (this.inside ? CLOSING : ANY).exec(this.buf);
      if (!m) break;
      if (!this.inside) out += this.buf.slice(0, m.index);
      this.buf = this.buf.slice(m.index + m[0].length);
      this.inside = OPEN.includes(m[0].toLowerCase());
    }
    const keep = this.#held();
    if (!this.inside) out += this.buf.slice(0, this.buf.length - keep);
    this.buf = this.buf.slice(this.buf.length - keep);
    return out;
  }
  /** At the end of a turn: what was held goes out, unless it is thinking. The next turn starts outside a block. */
  flush() {
    const out = this.inside ? '' : this.buf;
    this.buf = ''; this.inside = false;
    return out;
  }
  /** How much of the end could still become a tag. */
  #held() {
    const at = this.buf.lastIndexOf('<');
    if (at < 0 || this.buf.length - at >= LONGEST) return 0;
    const tail = this.buf.slice(at).toLowerCase();
    return (this.inside ? CLOSE : [...OPEN, ...CLOSE]).some((t) => t.startsWith(tail)) ? this.buf.length - at : 0;
  }
}

/** A whole reply without its thinking. */
export function withoutThinking(text) { const f = new ThinkFilter(); return f.push(text) + f.flush(); }
