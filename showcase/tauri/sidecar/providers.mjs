// The owner, 2026-11-28 15:33: Roamies talks to Anthropic and to the local model only, and the sidecar enforces it.
// Everything that names a provider, a model or a credential's address goes through here.

export const PROVIDER = 'anthropic';
export const LABEL = 'Anthropic';
/** The model Roamies uses until another of Anthropic's is picked. */
export const DEFAULT_MODEL = 'claude-haiku-5-5';
/** Where an Anthropic API key is made (checked by hand). */
export const KEY_LINK = 'https://platform.claude.com/settings/keys';
export const REFUSED = 'Roamies works with Anthropic only, so I didn\'t do that.';

/** Whether `id` names Anthropic (a provider id, or the storage key of its API key). */
export const isProvider = (id) => id === PROVIDER;

/** Whether `id` is one of Anthropic's models; `models`: gg-core's list for Anthropic. */
export const isModel = (id, models) => typeof id === 'string' && models.some((m) => m.id === id && m.provider === PROVIDER);

/** The model to use: the saved one when it is Anthropic's and can run, else the default, else the first that can. */
export function pickModel(saved, models, canRun) {
  if (isModel(saved, models) && canRun(saved)) return saved;
  if (isModel(DEFAULT_MODEL, models) && canRun(DEFAULT_MODEL)) return DEFAULT_MODEL;
  return models.find((m) => m.provider === PROVIDER && canRun(m.id))?.id ?? null;
}

/** Whether a stored credential's own address may be used: none, Anthropic's API, or the loopback address of a server on
 *  this Mac (http://127.0.0.1:<port>). Anything else would send the conversation somewhere other than Anthropic. */
export function addressAllowed(baseUrl) {
  if (baseUrl == null || baseUrl === '') return true;
  let u;
  try { u = new URL(String(baseUrl)); } catch { return false; }
  if (u.username || u.password) return false;
  if (u.protocol === 'https:' && u.hostname === 'api.anthropic.com' && !u.port) return true;
  return u.protocol === 'http:' && u.hostname === '127.0.0.1' && /^\d{1,5}$/.test(u.port);
}

/** The setup guide's cards: Claude's sign-in, and the Anthropic API key. */
export const signInCards = (on) => [{ id: PROVIDER, name: 'Claude', company: LABEL, connected: !!on }];
export const keyCards = (on) => [{ id: PROVIDER, name: LABEL, billing: 'Pay-per-token from an Anthropic Console key.', connected: !!on, link: KEY_LINK }];
