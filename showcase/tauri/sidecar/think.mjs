// MINI-1, M3: thinking is never read aloud or shown in the bubble. A model can write its thinking into its reply in
// four forms: Gemma 4's channel (<|channel>thought … <channel|>, from its chat template), <think>, <thinking> and
// <thought>. This one filter takes them out, also when a tag comes split across chunks, where a model's text enters
// the app: Claude's route (agentstream.mjs), the local and Venice routes (lite.mjs) and the local side calls
// (localroute.mjs). What is inside a block is dropped, blocks inside it too; a block left open at the end is thinking
// too; a closing tag with no opening one is taken out on its own (what came before it has already gone out).
// A Gemma channel carries its name on its first line. The pinned snapshot's chat template names one, `thought`, and
// only that one is thinking; an answer in any other channel is kept, without the tags and the name line.
const OPEN = ['<|channel>', '<think>', '<thinking>', '<thought>'];
const CLOSE = ['<channel|>', '</think>', '</thinking>', '</thought>'];
const CHANNEL = '<|channel>';
const THINKING_CHANNELS = ['thought'];
const NAME_MAX = 24;
const esc = (s) => s.replace(/[|\\/<>]/g, (c) => `\\${c}`);
const ANY = new RegExp([...OPEN, ...CLOSE].map(esc).join('|'), 'i');
const NAME = new RegExp(`^([a-z_]{1,${NAME_MAX}})(\\n|(?=${CLOSE.map(esc).join('|')}))`, 'i');
const LONGEST = Math.max(...[...OPEN, ...CLOSE].map((t) => t.length));

export class ThinkFilter {
  constructor() { this.buf = ''; this.blocks = []; }
  /** More of the reply. → what can be shown and said now. */
  push(text) {
    this.buf += String(text ?? '');
    let out = '';
    for (;;) {
      if (this.#naming() && !this.#name(false)) return out;
      const m = ANY.exec(this.buf);
      if (!m) break;
      if (this.#shown()) out += this.buf.slice(0, m.index);
      this.buf = this.buf.slice(m.index + m[0].length);
      const tag = m[0].toLowerCase();
      if (tag === CHANNEL) this.blocks.push('naming');
      else if (OPEN.includes(tag)) this.blocks.push('thinking');
      else this.blocks.pop();
    }
    const keep = this.#held();
    if (this.#shown()) out += this.buf.slice(0, this.buf.length - keep);
    this.buf = this.buf.slice(this.buf.length - keep);
    return out;
  }
  /** At the end of a turn: what was held goes out, unless it is thinking. The next turn starts outside a block. */
  flush() {
    if (this.#naming()) this.#name(true);
    let out = this.push('');
    if (this.#shown()) out += this.buf;
    this.buf = ''; this.blocks = [];
    return out;
  }
  #shown() { return this.blocks.every((b) => b === 'answer'); }
  #naming() { return this.blocks.at(-1) === 'naming'; }
  /** Reads a channel's name line. → false while the name could still be coming. */
  #name(end) {
    const m = NAME.exec(this.buf);
    let name = m?.[1];
    if (m) this.buf = this.buf.slice(m[1].length + (m[2] === '\n' ? 1 : 0));
    else {
      const word = /^[a-z_]*/i.exec(this.buf)[0], rest = this.buf.slice(word.length).toLowerCase();
      const more = rest === '' || CLOSE.some((t) => t.length > rest.length && t.startsWith(rest));
      if (!end && more && word.length <= NAME_MAX) return false;
      if (end && more && word) { name = word; this.buf = this.buf.slice(word.length); }
    }
    this.blocks[this.blocks.length - 1] = THINKING_CHANNELS.includes(name?.toLowerCase()) ? 'thinking' : 'answer';
    return true;
  }
  /** How much of the end could still become a tag. */
  #held() {
    const at = this.buf.lastIndexOf('<');
    if (at < 0 || this.buf.length - at >= LONGEST) return 0;
    const tail = this.buf.slice(at).toLowerCase();
    return [...OPEN, ...CLOSE].some((t) => t.startsWith(tail)) ? this.buf.length - at : 0;
  }
}

/** A whole reply without its thinking. */
export function withoutThinking(text) { const f = new ThinkFilter(); return f.push(text) + f.flush(); }
