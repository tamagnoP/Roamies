// Ours (round 2, item 3; the catalogue plan's step 4, with the owner's answers of 2026-12-01): Claude's core set and the
// look-up. The tools in tools.core are sent with every request on Claude's route; the others ("rare") are reached
// through two fixed tools, sent too: more_tools gives a rare tool's description and arguments as text, use_tool runs it.
// use_tool runs the same tool object a direct call would run (gateTools, the safety checks, the masking, the one-call
// ending all wrap it already) after the same argument check (its zod schema). The sidecar shows, logs and counts the
// call under the inner tool's name (innerCall), so the claims check, onecall.mjs and the catalogue's counts see
// show_matrix, never use_tool. The split is made once per conversation, so the tool list never changes during one.
import { ZodError, prettifyError, z } from 'zod';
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
    description: `The tools not in your list, reached only through this one: ${list}. When a request needs one of them, or these instructions name one you don't have, call ${MORE} with its name: you get its description and arguments. Then call ${USE} with that name and the arguments. Once you have looked one up, call ${USE} for it directly for the rest of the conversation.`,
    parameters: z.preprocess(stripNulls, z.object({ name: z.string() })),
    rawInputSchema: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
    execute: async ({ name }) => {
      const t = rare.get(name);
      if (!t) return `"${String(name).slice(0, 60)}" isn't one of them. ${rare.size ? `They are: ${[...rare.keys()].join(', ')}.` : ''} A tool in your own list is called directly.`;
      return `${t.name}: ${t.description ?? ''}\nArguments (JSON schema): ${JSON.stringify(schemaOf(t))}\nCall it with ${USE}: name "${t.name}", args as above.`;
    },
  };
}

export function useTool(rare) {
  const timeouts = [...rare.values()].map((t) => t.timeoutMs).filter((n) => Number.isFinite(n));
  return {
    name: USE,
    description: `Runs a tool that ${MORE} gave you, with its arguments: name, and args as its schema says.`,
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
