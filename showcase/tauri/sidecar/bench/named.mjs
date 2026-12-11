// The owner, 2026-12-11: the bench names its model, and never falls back to a default without saying so in the
// report. Claude's route: MODEL, else the app's default (models.default's, models.mjs), said as such. Venice's: MODEL,
// else qwen-4-35b-a3b, said as such. The local route: the model the server lists, as before.
import { MODELS } from '../models.mjs';

export const VENICE_MODEL = 'qwen-4-35b-a3b';

/** → { model, from } for a route, from the environment (MODEL) and, on the local route, the server's model. */
export function namedModel(route, env = process.env, server = null) {
  const given = typeof env.MODEL === 'string' && env.MODEL.trim() ? env.MODEL.trim() : null;
  if (route === 'local') return { model: server, from: 'the server' };
  if (given) return { model: given, from: 'MODEL' };
  if (route === 'claude') return { model: MODELS.default.default, from: "the app's default (MODEL not set)" };
  if (route === 'venice') return { model: VENICE_MODEL, from: "the bench's default for Venice (MODEL not set)" };
  throw new Error(`no route ${route}`);
}

/** The line every run prints at its start and in its total. */
export const modelLine = ({ model, from }) => `model ${model ?? 'unknown'}, ${from === 'MODEL' ? 'named by MODEL' : from === 'the server' ? "the server's" : from}`;

/** Claude's route: the models its requests were answered by (the ledger's request lines), and whether any is not the
 *  model named. */
export function answeredBy(lines, model) {
  const seen = [...new Set(lines.filter((l) => l.kind === 'request' && l.where === 'provider' && typeof l.model === 'string' && l.model).map((l) => l.model))].sort();
  return { seen, other: seen.filter((m) => m !== model) };
}
