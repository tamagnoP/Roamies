// Round 4, E4 (the owner, 2026-12-14): the header every note Ladoa writes starts with, so that a search can tell
// from the header alone whether a note is the one wanted, instead of reading the whole note.
//
// Ten fields, in a fixed order. Three are a model's — kind, about, tags — written on the route that took the note,
// in the same request, with no second call; every one of them is checked here before it is written, and a field that
// doesn't hold is dropped, never the note. The other seven are code's: created, task, project, day, links, private,
// source. A note code took by itself gets its about from its first line (firstLine), and no kind or tags.
//
// An append refreshes links only (withLinks); every other field stays as it was written.
// A note without a header (his own, or one written before this) is never changed: it is searched by title and text.
export const KINDS = Object.freeze(['note', 'meeting', 'idea', 'reading', 'log', 'decision', 'experiment']);
export const FIELDS = Object.freeze(['kind', 'created', 'about', 'tags', 'task', 'project', 'day', 'links', 'private', 'source']);
export const ABOUT_CHARS = 120; // about: one line, this many characters at most
export const TAGS_MOST = 5; // tags: this many at most, one or two plain words each
export const TAG_WORDS = 2;
export const LINKS_MOST = 20;
export const HEADER_BYTES = 4000; // of a note's file, the most read to find its header

const oneLine = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();

/** One of the seven kinds, or null (a model's word that isn't one of them is dropped). */
export const cleanKind = (v) => { const k = typeof v === 'string' ? v.trim().toLowerCase() : ''; return KINDS.includes(k) ? k : null; };

/** about: one line of his own meaning, ABOUT_CHARS at most, or null. */
export const cleanAbout = (v) => { const a = oneLine(v).slice(0, ABOUT_CHARS).trim(); return a || null; };

/** The first line of a note's text, as its about when no model wrote one. */
export const firstLine = (body) => cleanAbout(String(body ?? '').split('\n').find((l) => l.trim()) ?? '');

/** tags: TAGS_MOST at most, each one or two plain words, lower case, no repeats; or null. */
export function cleanTags(v) {
  const list = Array.isArray(v) ? v : String(v ?? '').split(/[,;]/);
  const out = [];
  for (const t of list) {
    const w = String(t ?? '').toLowerCase().replace(/[^a-z0-9 -]+/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
    if (!w || w.split(' ').length > TAG_WORDS || out.includes(w)) continue;
    out.push(w);
    if (out.length === TAGS_MOST) break;
  }
  return out.length ? out : null;
}

/** The [[links]] in a note's text, as written, in order, without repeats (a |title or #heading dropped). */
export function linksIn(text) {
  const out = [];
  for (const m of String(text ?? '').matchAll(/\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]/g)) {
    const link = `[[${m[1].trim()}]]`;
    if (m[1].trim() && !out.includes(link)) out.push(link);
    if (out.length === LINKS_MOST) break;
  }
  return out;
}

// Quoted when it would not read back as itself: a colon with a space after it, a # or a quote, or an opening
// character YAML gives a meaning to.
const quoted = (s) => (/^[\w][^#"']*$/.test(s) && !/:\s/.test(s) ? s : `"${s.replace(/"/g, "'")}"`);
const value = (key, v) => {
  if (key === 'tags') return `[${v.join(', ')}]`;
  if (key === 'links') return `[${v.map((l) => `"${l}"`).join(', ')}]`;
  if (key === 'private') return 'true';
  if (key === 'task' || key === 'project' || key === 'day') return `"${String(v).replace(/"/g, "'")}"`;
  return quoted(oneLine(v));
};

/** The block, with the fields that have something, in FIELDS' order. Nothing empty is ever written. */
export function headerText(fields = {}) {
  const lines = [];
  for (const key of FIELDS) {
    const v = fields[key];
    if (v == null || v === '' || v === false || (Array.isArray(v) && !v.length)) continue;
    lines.push(`${key}: ${value(key, v)}`);
  }
  return lines.length ? `---\n${lines.join('\n')}\n---\n` : '';
}

const unquote = (s) => { const t = s.trim(); return /^"[\s\S]*"$|^'[\s\S]*'$/.test(t) ? t.slice(1, -1) : t; };
const listOf = (s) => s.trim().slice(1, -1).split(',').map((x) => unquote(x)).filter(Boolean);

/** A note's first block, read: { block, fields, body }. A note without one: { block: null, fields: {}, body: text }. */
export function splitHeader(text) {
  const s = String(text ?? '');
  if (!s.startsWith('---\n')) return { block: null, fields: {}, body: s };
  const end = s.indexOf('\n---\n', 3);
  if (end < 0) return { block: null, fields: {}, body: s };
  const block = s.slice(0, end + 5), fields = {};
  for (const line of s.slice(4, end + 1).split('\n')) {
    const m = /^([a-z][a-z_]*):\s*(.*)$/.exec(line.trim());
    if (!m) continue;
    const [, key, raw] = m;
    if (key === 'tags' || key === 'links') { const l = /^\[.*\]$/.test(raw.trim()) ? listOf(raw) : cleanTags(raw) ?? []; if (l.length) fields[key] = l; continue; }
    if (key === 'private') { if (raw.trim() === 'true') fields.private = true; continue; }
    const v = unquote(raw);
    if (v) fields[key] = v;
  }
  return { block, fields, body: s.slice(end + 5) };
}

/** Round 5, T4: a note whose header Ladoa wrote: every field one of the ten, with created and about (about is always
 *  written, from the first line when no model gave one). A note of his, or one Ladoa wrote before the header, is not. */
export function byLadoa(text) {
  const { block, fields } = splitHeader(text);
  if (!block) return false;
  const keys = [...block.slice(4, -5).split('\n')].map((l) => /^([a-z][a-z_]*):/.exec(l.trim())?.[1]).filter(Boolean);
  return !!fields.created && !!fields.about && keys.length > 0 && keys.every((k) => FIELDS.includes(k));
}

/** An append's one change: links, taken from the note's text as it is now. Everything else stays as written. */
export function withLinks(text) {
  const { block, fields, body } = splitHeader(text);
  if (!block) return text;
  const had = Array.isArray(fields.links) ? fields.links : [];
  const links = [...had, ...linksIn(body).filter((l) => !had.includes(l))].slice(0, LINKS_MOST); // nothing already recorded is lost
  const next = { ...fields };
  if (links.length) next.links = links; else delete next.links;
  const made = headerText(next);
  return made === block ? text : `${made}${body}`;
}

/** Which of the words a note's header and title answer (lower case terms). */
export function headerMatch(fields = {}, title = '', terms = []) {
  const hay = [String(title ?? ''), fields.about ?? '', fields.kind ?? '', fields.project ?? '', fields.task ?? '', ...(fields.tags ?? [])].join(' ').toLowerCase();
  return terms.filter((t) => hay.includes(t));
}
