// Ours (round 2, item 3; the catalogue plan's step 4, with the owner's answers of 2026-12-01): Claude's core set and the
// look-up. The tools in tools.core are sent with every request on Claude's route; the others ("rare") are reached
// through two fixed tools, sent too: more_tools gives a rare tool's description and arguments as text, use_tool runs it.
// use_tool runs the same tool object a direct call would run (gateTools, the safety checks, the masking, the one-call
// ending all wrap it already) after the same argument check (its zod schema). The sidecar shows, logs and counts the
// call under the inner tool's name (innerCall), so the claims check, onecall.mjs and the catalogue's counts see
// show_matrix, never use_tool. The split is made once per conversation, so the tool list never changes during one.
// A rare tool called directly (the owner, 2026-12-04): run, as use_tool would, when its arguments pass its own check;
// otherwise answered with its description and arguments, as more_tools would. Either way one call is saved. Only the
// API route can do it (gg-agent's resolveTool): the claude program answers a call to a tool it wasn't given itself
// ("No such tool available") and never passes it on, to the tool bridge or to canUseTool.
import { ZodError, prettifyError, z } from 'zod';
import { fullOf } from './describe.mjs';
import { stripNulls } from './lean.mjs';

export const MORE = 'more_tools', USE = 'use_tool';

/** The tools sent and the rare ones, for a core list (names): sent keeps the tools' own order, then the look-up when
 *  any tool is rare. does(name): the catalogue's one line. → { sent, rare: Map(name → tool), webSearch } */
export function splitTools(tools, core, does = () => '') {
  const want = new Set(core);
  const sent = tools.filter((t) => want.has(t.name));
  const rare = new Map(tools.filter((t) => !want.has(t.name)).map((t) => [t.name, t]));
  if (rare.size) sent.push(moreTool(rare, does), useTool(rare));
  return { sent, rare, webSearch: want.has('web_search') };
}

const schemaOf = (t) => t.rawInputSchema ?? z.toJSONSchema(t.parameters, { io: 'input', unrepresentable: 'any' });

export function moreTool(rare, does) {
  const list = [...rare.keys()].map((n) => `${n} (${String(does(n) ?? '').replace(/\.$/, '').toLowerCase()})`).join('; ');
  return {
    name: MORE,
    description: fullOf(MORE, { list }), // the catalogue's words (describe.mjs)
    parameters: z.preprocess(stripNulls, z.object({ name: z.string() })),
    rawInputSchema: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
    execute: async ({ name }) => {
      const t = rare.get(name);
      if (!t) return `"${String(name).slice(0, 60)}" isn't one of them. ${rare.size ? `They are: ${[...rare.keys()].join(', ')}.` : ''} A tool in your own list is called directly.`;
      return aboutRare(t);
    },
  };
}

const aboutRare = (t) => `${t.name}: ${t.description ?? ''}\nArguments (JSON schema): ${JSON.stringify(schemaOf(t))}\nCall it with ${USE}: name "${t.name}", args as above.`;

/** A rare tool the model called by its own name, for gg-agent's resolveTool (never added to the tools sent, so the
 *  list stays the same): it runs the tool after its own check, or answers with what more_tools gives, as an error
 *  (nothing ran). mask: the masking of what goes back (feature 34). undefined for a name that isn't a rare tool. */
export function directTool(rare, name, mask = (x) => x) {
  const t = rare?.get(name);
  if (!t) return undefined;
  return {
    ...t,
    parameters: z.unknown(),
    rawInputSchema: undefined,
    execute: async (args, ctx, ...rest) => {
      let parsed;
      try { parsed = t.parameters.parse(args ?? {}); } catch (e) {
        if (e instanceof ZodError) throw new Error(mask(`Not run: ${name} isn't in your list, and its arguments didn't pass its check:\n${prettifyError(e)}\n${aboutRare(t)}`));
        throw e;
      }
      return t.execute(parsed, ctx, ...rest);
    },
  };
}

export function useTool(rare) {
  const timeouts = [...rare.values()].map((t) => t.timeoutMs).filter((n) => Number.isFinite(n));
  return {
    name: USE,
    description: fullOf(USE),
    parameters: z.preprocess(stripNulls, z.object({ name: z.string(), args: z.record(z.string(), z.unknown()).optional() })),
    rawInputSchema: { type: 'object', properties: { name: { type: 'string' }, args: { type: 'object' } }, required: ['name'] },
    executionMode: 'sequential',
    ...(timeouts.length ? { timeoutMs: Math.max(...timeouts) } : {}),
    execute: async ({ name, args }, ctx, ...rest) => {
      const t = rare.get(name);
      if (!t) throw new Error(`"${String(name).slice(0, 60)}" isn't a tool ${MORE} gives. ${rare.size ? `They are: ${[...rare.keys()].join(', ')}.` : ''}`);
      let parsed;
      try { parsed = t.parameters.parse(args ?? {}); } catch (e) {
        if (e instanceof ZodError) throw new Error(`Invalid arguments for tool \`${name}\`:\n${prettifyError(e)}\nCall ${USE} again with each field as its schema says (${MORE} gives it).`);
        throw e;
      }
      return t.execute(parsed, ctx, ...rest);
    },
  };
}

/** A call the model made, as the sidecar shows, logs and counts it: use_tool's inner tool, when it is one of the rare. */
export function innerCall(name, args, rare) {
  if (name !== USE || !rare?.has(args?.name)) return { name, args };
  const inner = args.args;
  return { name: args.name, args: inner && typeof inner === 'object' && !Array.isArray(inner) ? inner : {}, via: USE };
}
