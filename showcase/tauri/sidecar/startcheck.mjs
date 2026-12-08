// The sidecar's start, decided before anything else of it loads (startgate.mjs; the owner, 2026-12-09). sidekick.mjs
// imports this second, after the network guard: an import of sidekick.mjs fails here, and a run by hand in the real
// home exits here, before any other module is loaded.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mayStart } from './startgate.mjs';

const no = mayStart({ entry: path.join(path.dirname(fileURLToPath(import.meta.url)), 'sidekick.mjs'), argv1: process.argv[1] });
if (no?.imported) throw new Error(no.why);
if (no) { process.stderr.write(`${no.why}\n`); process.exit(1); }
delete process.env.ROAMIES_SHELL; // the shell's mark isn't passed on to what the sidecar starts
