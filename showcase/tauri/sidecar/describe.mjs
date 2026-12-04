// Ours (round 2, item 3; the owner, 2026-12-03, 2c): every tool's description comes from one place, the catalogue
// (catalogue.json), so a tool is never described one way to one model and another way to the next. Each tool's row has
// its full form (full: Claude's route, and any route that sends the tools' whole schemas) and, for a tool on the local
// route, its short form (short: lite.mjs, whose tools have no time, day or length fields). A full form may hold
// {{name}} for a value given when the tools are made: u (the owner's name), titlesShown (SP.titlesShown), draw's limits
// (columns, rows, nodes, questions, cardsShown) and pointer (draw's line for a desktop where clicks can't be seen).
import CATALOGUE from './catalogue.json' with { type: 'json' };

const ROW = new Map(CATALOGUE.rows.map((r) => [r.name, r]));
const fill = (text, values) => text.replace(/\{\{(\w+)\}\}/g, (m, k) => (Object.hasOwn(values, k) ? String(values[k]) : m));

/** A tool's full description with its values filled in, or null when the catalogue has none. */
export const fullOf = (name, values = {}) => { const t = ROW.get(name)?.full; return typeof t === 'string' ? fill(t, values) : null; };
/** A local tool's short description, or null. */
export const shortOf = (name) => { const t = ROW.get(name)?.short; return typeof t === 'string' ? t : null; };
/** The {{names}} a full form holds. */
/** Round 2, item 8: the local tool groups from the catalogue: a tool's group (or null) and each group's words. */
export const groupOf = (name) => ROW.get(name)?.group ?? null;
export const GROUP_WORDS = Object.freeze(Object.fromEntries(Object.entries(CATALOGUE.groups ?? {}).filter(([k]) => k !== 'about').map(([k, v]) => [k, Object.freeze([...v])])));
export const placesOf = (name) => [...String(ROW.get(name)?.full ?? '').matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
