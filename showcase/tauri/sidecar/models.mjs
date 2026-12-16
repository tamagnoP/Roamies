// Local-only build, round 3, item 3, step 1 (feature 48, the owner's answers of 2026-12-06): which model answers, and
// how much it thinks.
//
//   - settings/models.json says what may be chosen ("models"): choices (Anthropic's model ids, and "local" for the local
//     model as "local" sets it), default (one of them), thinking (the everyday level: "off", "low", "medium" or
//     "high"; "low" as before), thinkingCeiling (no level above it is used) and thinkingEffort (the level a thinking
//     phrase asks for, one request at a time). Protecting: a wrong value refuses requests.
//   - state.json says what is chosen now: models.chosen and models.thinking, written by the chooser (Mission Control's
//     Systems → Models and the menu's Model list) and by the phrases. Nothing else writes them.
//   - A choice the settings files no longer list falls back to its default, said once; a level above the ceiling is used
//     at the ceiling.
//   - Venice (round 3, item 3, step 4): "venice:<id>" among the choices, only while venice.use is true (crossCheck);
//     the model itself is checked against Venice's own list before it is chosen and before every request (venice.mjs).
//   - The phrases are fixed and matched exactly, with the small words every phrase answered by code shares; never by
//     meaning and never learned: "use Claude", "use Venice", "use the local model" (said alone), and "think it
//     through", "take your time on this one", "think hard about this" at the start or the end of a request.
import { getModelsForProvider } from '@kenkaiiii/gg-core';
import { SMALL_WORDS, afterSmall, phraseWords, saidAlone } from './phrases.mjs';
import { isVeniceEntry, veniceIdOf } from './venice.mjs';

export const THINKING_LEVELS = Object.freeze(['off', 'low', 'medium', 'high']);
export const EFFORT_LEVELS = Object.freeze(['low', 'medium', 'high']);
export const LOCAL_CHOICE = 'local';
export const MAX_CHOICES = 20;
export const anthropicIds = () => getModelsForProvider('anthropic').filter((m) => m.provider === 'anthropic').map((m) => m.id);
/** Round 4, E6 (BROKEN 18): a change of the model answering is shown always and said aloud once — in a spoken
 *  exchange whatever the settings, and outside one while "speakNotices" is on (what the app did on his behalf is
 *  said as well as shown). The same line twice in a row is said once. → { say, line } (line: trimmed). */
export function changeAloud(line, { exchange = false, speakNotices = true, last = '' } = {}) {
  const t = String(line ?? '').trim();
  if (!t || t === String(last ?? '').trim()) return { say: false, line: t };
  return { say: exchange === true || speakNotices === true, line: t };
}

export const isClaude = (entry) => typeof entry === 'string' && anthropicIds().includes(entry);

const CHOICES_WHY = (v) => {
  if (!Array.isArray(v) || !v.length || !v.every((x) => typeof x === 'string')) return 'should be a list of model ids, each in quotes, at least one';
  if (v.length > MAX_CHOICES) return `should hold at most ${MAX_CHOICES} models`;
  if (new Set(v).size !== v.length) return 'a model is there twice';
  const bad = v.filter((x) => x !== LOCAL_CHOICE && !isClaude(x) && !isVeniceEntry(x));
  if (bad.length) return `${bad.slice(0, 3).map((x) => JSON.stringify(x.slice(0, 40))).join(', ')} ${bad.length === 1 ? 'is not' : 'are not'} one of Anthropic's models (${anthropicIds().join(', ')}), "local" or "venice:<a model's id>"`;
  return null;
};
export const MODELS = {
  choices: { get default() { return anthropicIds(); }, ok: (v) => !CHOICES_WHY(v), why: CHOICES_WHY },
  default: { default: 'claude-opus-5-5', ok: (v) => typeof v === 'string' && (v === LOCAL_CHOICE || isClaude(v) || isVeniceEntry(v)) },
  thinking: { default: 'low', ok: (v) => THINKING_LEVELS.includes(v) },
  thinkingCeiling: { default: 'high', ok: (v) => THINKING_LEVELS.includes(v) },
  thinkingEffort: { default: 'medium', ok: (v) => EFFORT_LEVELS.includes(v) },
};
export const MODELS_SHOULD = {
  'models.choices': `should be a list of Anthropic's model ids, each in quotes (${anthropicIds().map((x) => `"${x}"`).join(', ')}), "local" while local.address is set, or "venice:<a model's id>" while venice.use is true; at most ${MAX_CHOICES}, none twice`,
  'models.default': 'should be one of models.choices',
  'models.thinking': `should be ${THINKING_LEVELS.map((x) => `"${x}"`).join(', ').replace(/, ([^,]*)$/, ' or $1')}`,
  'models.thinkingCeiling': `should be ${THINKING_LEVELS.map((x) => `"${x}"`).join(', ').replace(/, ([^,]*)$/, ' or $1')}`,
  'models.thinkingEffort': `should be ${EFFORT_LEVELS.map((x) => `"${x}"`).join(', ').replace(/, ([^,]*)$/, ' or $1')}`,
};

/** The checks across parts, once each part is usable: "local" needs local.address; a Venice model needs venice.use; the
 *  default must be listed (one not written is the first listed). → [the models part as used, the problems ({ name,
 *  using, why })] */
export function crossCheck(models, { written = {}, localAddress = '', veniceUse = false } = {}) {
  const out = { ...models, choices: [...models.choices] }, problems = [];
  if (out.choices.includes(LOCAL_CHOICE) && !localAddress) problems.push({ name: 'models.choices', using: MODELS.choices.default, why: 'it lists "local", but local.address is ""' });
  if (out.choices.some(isVeniceEntry) && veniceUse !== true) problems.push({ name: 'models.choices', using: MODELS.choices.default, why: 'it lists a Venice model, but venice.use is false' });
  if (!out.choices.includes(out.default)) {
    if (Object.hasOwn(written, 'default')) problems.push({ name: 'models.default', using: out.choices[0], why: 'it isn\'t one of models.choices' });
    out.default = out.choices[0];
  }
  return [out, problems];
}

const rank = (level) => THINKING_LEVELS.indexOf(level);
/** A level, never above the ceiling. */
export const underCeiling = (level, ceiling) => (rank(level) > rank(ceiling) ? ceiling : level);

/** What is chosen now. models: the "models" part as loadSettings gives it; state: state.json.
 *  → { entry, local, thinking (the everyday level, under the ceiling), fell (the entry state.json held that the settings files
 *  no longer lists, or null) } */
export function chosen(models, state = {}) {
  const s = state?.models && typeof state.models === 'object' ? state.models : {};
  const listed = typeof s.chosen === 'string' && models.choices.includes(s.chosen);
  const entry = listed ? s.chosen : models.default;
  const level = THINKING_LEVELS.includes(s.thinking) ? s.thinking : models.thinking;
  return { entry, local: entry === LOCAL_CHOICE, venice: veniceIdOf(entry), thinking: underCeiling(level, models.thinkingCeiling), fell: typeof s.chosen === 'string' && !listed ? s.chosen : null };
}
/** The level a thinking phrase gives one request: models.thinkingEffort, never above the ceiling, never below the
 *  everyday level. */
export const phraseLevel = (models, everyday) => { const l = underCeiling(models.thinkingEffort, models.thinkingCeiling); return rank(l) < rank(everyday) ? everyday : l; };
/** A level as the agents take it: null for off. */
export const effortOf = (level) => (THINKING_LEVELS.includes(level) && level !== 'off' ? level : null);

/** An entry's name, as the chooser shows it. */
export function nameOf(entry, getModel = () => null) {
  if (entry === LOCAL_CHOICE) return 'The local model';
  if (isVeniceEntry(entry)) return `${veniceIdOf(entry)} (Venice)`;
  return getModel(entry)?.name ?? entry;
}
/** Where a request goes with this entry. */
export const whereOf = (entry) => (entry === LOCAL_CHOICE ? 'this Mac' : isVeniceEntry(entry) ? 'Venice' : 'Anthropic');
export const LEVEL_WORDS = Object.freeze({ off: 'Off', low: 'Low', medium: 'Medium', high: 'High' });

// ---- the phrases
export const USE_PHRASES = Object.freeze({ claude: ['use claude'], venice: ['use venice'], local: ['use the local model'] });
export const THINK_PHRASES = Object.freeze(['think it through', 'take your time on this one', 'think hard about this']);
export const SPOKEN_USE = Object.freeze(['use Claude', 'use Venice', 'use the local model']);

/** "use Claude", "use Venice" or "use the local model", said alone. → 'claude' | 'venice' | 'local' | null */
export function useAsk(text, fill = SMALL_WORDS) {
  for (const [k, list] of Object.entries(USE_PHRASES)) if (saidAlone(text, list, fill)) return k;
  return null;
}
/** A thinking phrase at the start or the end of a request, with more said. → { text: the request without it } | null */
export function thinkAsk(text, fill = SMALL_WORDS) {
  const raw = afterSmall(text, fill);
  for (const p of [...THINK_PHRASES].sort((a, b) => b.length - a.length)) {
    const w = phraseWords(p).join('[\\s,]+');
    const start = new RegExp(`^${w}\\b[\\s,.:;!—–-]*`, 'i').exec(raw);
    if (start && raw.slice(start[0].length).trim()) return { text: raw.slice(start[0].length).trim() };
    const end = new RegExp(`[,.:;!?—–-]\\s*${w}[\\s.!]*$`, 'i').exec(raw); // after a comma or a sentence's end: "I need to think it through" is no phrase
    if (end && raw.slice(0, end.index).trim()) { const kept = raw.slice(0, end.index + 1).trim().replace(/[,;:—–-]+$/, '').trim(); return { text: /[.?!]$/.test(kept) ? kept : `${kept}.` }; }
  }
  return null;
}

/** The entry "use Claude", "use Venice" or "use the local model" picks. want: 'claude' | 'venice' | 'local'. → the entry,
 *  or null when the settings files list none. "use Claude" ("use Venice"): the current one when it is Claude's (Venice's),
 *  else the default when it is, else the first listed. */
export function pickFor(want, models, current) {
  if (want === 'local') return models.choices.includes(LOCAL_CHOICE) ? LOCAL_CHOICE : null;
  if (want === 'venice') return isVeniceEntry(current) ? current : isVeniceEntry(models.default) ? models.default : models.choices.find(isVeniceEntry) ?? null;
  if (want !== 'claude') return null;
  if (isClaude(current)) return current;
  if (isClaude(models.default)) return models.default;
  return models.choices.find(isClaude) ?? null;
}
