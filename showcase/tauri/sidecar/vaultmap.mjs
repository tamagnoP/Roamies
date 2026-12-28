// The map of the vault (docs/reports/mini/memory-plan.md, part 1; steps 1.2 to 1.4): each folder, whose it is, how many notes, their kinds
// and the newest day. In memory only, made at his first request about his notes after a start and again at a later one when a file was
// added, changed or removed; only those files have their header read again. No title of a note and no line of its text is in it.
// Code and Mission Control see all of it, and the local model one line of it, after a search that found nothing. Claude and Venice see
// nothing of it. Pure but for what it is given: list() the notes, ours(rel) whether Ladoa writes there, kindOf(note), isPrivate(note).
import { saidAlone } from './phrases.mjs';
import { dayWords } from './when.mjs';

export const MAP_LINES = 40, LINE_FOLDERS = 12, LINE_CHARS = 600;
const count = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
const plural = (n) => `${count(n)} note${n === 1 ? '' : 's'}`;

export function createVaultMap({ list, ours = () => false, kindOf = () => null, isPrivate = () => false, now = Date.now }) {
  const known = new Map(); // a file → { stamp, private, kind }: read once, until it changes
  let notes = null, at = null, sign = '';
  const facts = (n) => {
    const stamp = `${n.mtime}/${n.size}`, k = known.get(n.rel);
    if (k?.stamp === stamp) return k;
    const f = { stamp, private: !!isPrivate(n), kind: kindOf(n) ?? null };
    known.set(n.rel, f);
    return f;
  };
  /** How many notes Claude is told of: without the private ones. Kept file by file, whether or not the map was made. */
  const ordinary = (all) => all.filter((n) => !facts(n).private).length;
  /** Made, or made again when something in the vault changed. */
  function make(all = list()) {
    const s = all.map((n) => `${n.rel}|${n.mtime}|${n.size}`).join('\n');
    if (notes && s === sign) return false;
    const there = new Set(all.map((n) => n.rel));
    for (const k of known.keys()) if (!there.has(k)) known.delete(k);
    notes = all.map((n) => ({ parts: n.rel.split(/[\\/]/).slice(0, -1), rel: n.rel, mtime: n.mtime, ...facts(n) }));
    sign = s; at = now();
    return true;
  }
  /** Its lines, two levels deep: [{ name, sub, mine, n, kinds: [[kind, n]], newest }], his private notes left out unless seePrivate: then a
   *  folder that holds only those has no line. most: how many lines at most. */
  function folders({ seePrivate = false, most = MAP_LINES } = {}) {
    const by = new Map();
    const into = (name, sub, mine, n) => {
      const f = by.get(name) ?? { name, sub, mine, n: 0, kinds: new Map(), newest: 0 };
      f.n++; f.newest = Math.max(f.newest, n.mtime); if (n.kind) f.kinds.set(n.kind, (f.kinds.get(n.kind) ?? 0) + 1);
      by.set(name, f);
    };
    const tops = new Map(), whose = (n) => { const t = n.parts[0] ?? ''; if (!tops.has(t)) tops.set(t, !!ours(n.rel)); return tops.get(t); }; // asked once a folder: it reads the settings
    for (const n of notes ?? []) {
      if (n.private && !seePrivate) continue;
      const mine = whose(n);
      if (n.parts.length) into(n.parts[0], false, mine, n); else into('', false, false, n);
      if (n.parts.length > 1) into(n.parts.slice(0, 2).join('/'), true, mine, n);
    }
    const all = [...by.values()].map((f) => ({ ...f, kinds: f.mine ? [...f.kinds].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) : [] }));
    const top = all.filter((f) => !f.sub).sort((a, b) => b.mine - a.mine || (a.name === '') - (b.name === '') || a.name.localeCompare(b.name));
    return top.flatMap((f) => [f, ...all.filter((x) => x.sub && x.name.startsWith(`${f.name}/`)).sort((a, b) => a.name.localeCompare(b.name))]).slice(0, most);
  }
  const hidden = () => (notes ?? []).filter((n) => n.private).length;
  return {
    make, folders, ordinary, hidden, made: () => at,
    /** The one line for the local model, after an empty search: names and counts. */
    line() {
      const top = folders({ seePrivate: true, most: Infinity }).filter((f) => !f.sub && f.name), said = [];
      for (const f of top.slice(0, LINE_FOLDERS)) { const x = `${f.name} ${count(f.n)}`; if ([...said, x].join(', ').length > LINE_CHARS - 60) break; said.push(x); }
      return said.length ? `Folders in the vault, with their notes: ${said.join(', ')}${top.length > said.length ? ` and ${top.length - said.length} more` : ''}.` : '';
    },
    /** What code answers to "What is in my vault?". */
    answer({ seePrivate = false } = {}) {
      const f = folders({ seePrivate, most: Infinity }).filter((x) => !x.sub), n = f.reduce((a, x) => a + x.n, 0), left = seePrivate ? 0 : hidden();
      const named = (xs) => { const s = xs.slice(0, 8).map((x) => `${x.name} (${count(x.n)})`), more = xs.length - s.length; if (more) s.push(`${more} more`); return s.length > 1 ? `${s.slice(0, -1).join(', ')} and ${s.at(-1)}` : s[0]; };
      const mine = f.filter((x) => x.mine), his = f.filter((x) => !x.mine && x.name), loose = f.find((x) => !x.name)?.n ?? 0;
      const out = [n ? `Your vault has ${plural(n)}.` : left ? '' : 'Your vault has no notes yet.'];
      if (mine.length) out.push(`Ladoa writes in ${named(mine)}.`);
      if (his.length) out.push(`Yours: ${named(his)}.`);
      if (loose) out.push(`${plural(loose)} ${loose === 1 ? 'is' : 'are'} in no folder.`);
      if (left) out.push(`${left} private ${left === 1 ? 'note isn\'t' : 'notes aren\'t'} counted.`);
      return out.filter(Boolean).join(' ');
    },
    /** For Mission Control: rows as [folder, count, detail], in two groups; a folder with only private notes only when shown. */
    rows({ seePrivate = false } = {}) {
      const one = (f) => ({ name: f.sub ? `  ${f.name.split('/')[1]}` : f.name || 'In no folder', n: f.n, kinds: f.kinds.map(([k, c]) => `${k} ${c}`).join(', '), newest: f.newest ? dayWords(f.newest) : '' });
      const all = folders({ seePrivate }); return { at, mine: all.filter((f) => f.mine).map(one), his: all.filter((f) => !f.mine).map(one) };
    },
    /** Where his words send a search: a folder or a kind he names ("my Teaching notes", "my meeting notes about …"). said: his sentence.
     *  → { folder, words } (its notes are those whose rel starts with it), { kind, words }, or null: the search is as always. */
    narrow(said, { seePrivate = false, kinds = [] } = {}) {
      const s = ` ${plainWords(said)} `;
      if (!/ (?:notes?|folder) /.test(s)) return null;
      const names = folders({ seePrivate, most: Infinity }).filter((f) => f.name).map((f) => ({ path: f.name, w: plainWords(f.name.split('/').at(-1)) })).filter((f) => f.w).sort((a, b) => b.w.length - a.w.length || a.path.length - b.path.length);
      for (const f of names) {
        const inFolder = [`${f.w} folder`, `folder ${f.w}`, `folder called ${f.w}`].some((x) => s.includes(` ${x} `));
        const beside = f.w !== 'notes' && [`${f.w} notes`, `notes in ${f.w}`, `notes in my ${f.w}`, `notes in the ${f.w}`, `notes from ${f.w}`].some((x) => s.includes(` ${x} `));
        if (inFolder || beside) return { folder: f.path, words: f.w.split(' ') };
      }
      const k = kinds.find((x) => s.includes(` my ${x} notes `) || s.includes(` the ${x} notes `) || s.includes(` search ${x} notes `));
      return k ? { kind: k, words: [k] } : null;
    },
  };
}
const plainWords = (x) => String(x ?? '').toLowerCase().replace(/['’]s\b/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** "What is in my vault?", said alone: answered by code on every route (step 1.3). */
export const VAULT_PHRASES = Object.freeze(['what is in my vault', 'whats in my vault', 'what is in the vault', 'whats in the vault', 'what do i have in my vault', 'what have i got in my vault', 'what folders are in my vault', 'which folders are in my vault', 'what folders do i have in my vault'].map((p) => Object.freeze(p.split(' '))));
export const isVaultAsk = (text, fill) => saidAlone(text, VAULT_PHRASES, fill);
