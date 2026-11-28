// Built into the bundle in place of the openai library (bundle.sh, --alias; the owner, 2026-11-28 17:53): Roamies
// talks only to Anthropic and the local model (guarantee 12), and nothing here uses OpenAI's client.
export default class OpenAI {
  constructor() { throw new Error("OpenAI's library isn't in this build: Roamies talks only to Anthropic and the local model."); }
}
