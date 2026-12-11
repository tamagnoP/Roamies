// The owner, 2026-11-28 15:33 and 16:15: Roamies talks to the providers on ALLOWED and to the local model, and to no
// other. The sidecar enforces it. Everything that names a provider, a model or a credential's address goes through here.
//
// ALLOWED is a fixed list, frozen at load. Each entry allows only what it names: its own ways in (a browser sign-in, an
// API key), its own models (gg-core's list for its id) and its own addresses. A new entry adds exactly that and loosens
// nothing for the others; makeGate refuses an entry that names anything wider (test/anthropic-only.test.mjs).
// The local model is not on the list: it is reached only at `local.address` on 127.0.0.1 (local.mjs).

const WAYS = ['sign-in', 'key'];

function deepFreeze(v) {
  if (v && typeof v === 'object') { for (const x of Object.values(v)) deepFreeze(x); Object.freeze(v); }
  return v;
}

export const ALLOWED = deepFreeze([
  {
    id: 'anthropic',
    label: 'Anthropic',
    ways: ['sign-in', 'key'],
    origins: ['https://api.anthropic.com'],
    loopback: true,
    defaultModel: 'claude-opus-5-5', // the owner, 2026-12-11: Opus 5.5, his default (was Haiku 5.5)
    keyLink: 'https://platform.claude.com/settings/keys',
    signInName: 'Claude',
    billing: 'Pay-per-token from an Anthropic Console key.',
  },
  // Round 3, item 3, step 4 (feature 46; the owner's yes of 2026-12-06 to guarantees 1 and 12): Venice.ai, by an API key
  // only, off unless venice.use is true (the network guard allows its address only then). Its key is kept in the macOS
  // Keychain (keychain.mjs), never through gg-core's auth.json; its models are Venice's own list's, checked in venice.mjs.
  {
    id: 'venice',
    label: 'Venice',
    ways: ['key'],
    origins: ['https://api.venice.ai'],
    loopback: false,
    defaultModel: '', // none: the model is one of models.choices ("venice:<id>"), checked against Venice's own list
    keyLink: 'https://venice.ai/settings/api',
    billing: 'Pay-per-token from a Venice API key.',
    setting: 'venice.use',
  },
]);

/** Checks a list and returns its gate. Throws on an entry that would allow more than it names. */
export function makeGate(list) {
  if (!Array.isArray(list) || list.length === 0) throw new Error('providers: the list is empty');
  const seen = new Set();
  for (const e of list) {
    if (typeof e?.id !== 'string' || !/^[a-z][a-z0-9-]{1,30}$/.test(e.id) || seen.has(e.id)) throw new Error(`providers: bad id ${e?.id}`);
    seen.add(e.id);
    if (typeof e.label !== 'string' || !e.label) throw new Error(`providers: ${e.id} has no label`);
    if (!Array.isArray(e.ways) || e.ways.length === 0 || !e.ways.every((w) => WAYS.includes(w))) throw new Error(`providers: ${e.id} has bad ways`);
    if (!Array.isArray(e.origins) || !e.origins.every((o) => {
      let u; try { u = new URL(o); } catch { return false; }
      return u.protocol === 'https:' && !u.port && !u.username && !u.password && u.origin === o && !u.hostname.includes('*');
    })) throw new Error(`providers: ${e.id} has a bad origin`);
    if (typeof e.loopback !== 'boolean') throw new Error(`providers: ${e.id} must say whether loopback is allowed`);
    if (typeof e.defaultModel !== 'string') throw new Error(`providers: ${e.id} has no default model`);
    // Room for feature 46 (the owner, 2026-11-28 17:53): an entry may be off unless a setting is on (the network guard
    // allows its address only then). Such an entry names one setting and exactly one origin.
    if (e.setting !== undefined && (typeof e.setting !== 'string' || !/^[a-z][A-Za-z0-9]{1,30}(\.[a-z][A-Za-z0-9]{1,30}){0,2}$/.test(e.setting) || e.origins.length !== 1)) throw new Error(`providers: ${e.id} must name one setting and exactly one origin`);
  }
  const byId = new Map(list.map((e) => [e.id, e]));
  const entry = (id) => (typeof id === 'string' ? byId.get(id) ?? null : null);
  const labels = list.map((e) => e.label);
  return {
    entry,
    /** Whether `id` names an entry, exactly. */
    isProvider: (id) => entry(id) !== null,
    /** Whether entry `id` allows `way` ('sign-in' or 'key'). */
    allows: (id, way) => !!entry(id)?.ways.includes(way),
    /** Whether `model` is one of entry `id`'s models; `modelsOf(id)`: gg-core's list, asked only for an entry. */
    allowsModel: (id, model, modelsOf) => {
      const e = entry(id);
      return !!e && typeof model === 'string' && modelsOf(e.id).some((m) => m.id === model && m.provider === e.id);
    },
    /** Whether entry `id`'s stored credential may be used with its own address `baseUrl`: none, one of the entry's
     *  origins, or (when the entry says so) a server on this Mac's loopback address, http://127.0.0.1:<port>. */
    addressAllowed: (id, baseUrl) => {
      const e = entry(id);
      if (!e) return false;
      if (baseUrl == null || baseUrl === '') return true;
      let u;
      try { u = new URL(String(baseUrl)); } catch { return false; }
      if (u.username || u.password) return false;
      if (u.protocol === 'https:' && e.origins.includes(u.origin)) return true;
      return e.loopback && u.protocol === 'http:' && u.hostname === '127.0.0.1' && /^\d{1,5}$/.test(u.port);
    },
    refused: `Roamies works with ${labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}` : labels[0]} only, so I didn't do that.`,
  };
}

export const gate = makeGate(ALLOWED);

/** The provider every request goes to. */
const anthropic = gate.entry('anthropic');
export const PROVIDER = anthropic.id;
export const LABEL = anthropic.label;
export const DEFAULT_MODEL = anthropic.defaultModel;
export const KEY_LINK = anthropic.keyLink;
export const REFUSED = gate.refused;

/** Whether `id` is one of the provider's models; `models`: gg-core's list for it. */
export const isModel = (id, models) => typeof id === 'string' && models.some((m) => m.id === id && m.provider === PROVIDER);

/** The model to use: the saved one when it is the provider's and can run, else the default, else the first that can. */
export function pickModel(saved, models, canRun) {
  if (isModel(saved, models) && canRun(saved)) return saved;
  if (isModel(DEFAULT_MODEL, models) && canRun(DEFAULT_MODEL)) return DEFAULT_MODEL;
  return models.find((m) => m.provider === PROVIDER && canRun(m.id))?.id ?? null;
}

/** Whether the provider's stored credential may be used with its own address. */
export const addressAllowed = (baseUrl) => gate.addressAllowed(PROVIDER, baseUrl);

/** The setup guide's cards: the entries' browser sign-ins and API keys. An entry that is off unless a setting is on
 *  (Venice) has no card: its key is added from the menu, into the Keychain. */
export const signInCards = (on) => ALLOWED.filter((e) => e.ways.includes('sign-in') && !e.setting).map((e) => ({ id: e.id, name: e.signInName, company: e.label, connected: !!on }));
export const keyCards = (on) => ALLOWED.filter((e) => e.ways.includes('key') && !e.setting).map((e) => ({ id: e.id, name: e.label, billing: e.billing, connected: !!on, link: e.keyLink }));
