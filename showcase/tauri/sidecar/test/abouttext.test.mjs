// BROKEN 41 (round 5, the owner, 2026-12-20): what the model is told about the app describes only what the app has.
// No updater (T2, group 1 removed it), and the diagnostics file's place is the one diagnostics.mjs writes to.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { diagnosticsAbout, reportDir } from '../diagnostics.mjs';
import { placesOf } from '../paths.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const sidecar = path.join(here, '..');
const side = fs.readFileSync(path.join(sidecar, 'sidekick.mjs'), 'utf8');
const between = (from, to) => {
  const a = side.indexOf(from), b = side.indexOf(to, a);
  assert.ok(a > 0 && b > a, `found: ${from}`);
  return side.slice(a, b);
};
const stable = between('const stablePrompt = () =>', 'const system = () => stablePrompt();');
const live = between('const livePrompt = (context', 'const system = () => stablePrompt();');
const catalogue = JSON.stringify(JSON.parse(fs.readFileSync(path.join(sidecar, 'catalogue.json'), 'utf8')));
const tilde = (p, home) => `~${p.slice(home.length)}`;

const UPDATER = [/update item/i, /\bupdates? (?:are|is|install|itself|themselves)\b/i, /signature-checked/i, /\bAppImage\b/, /download page/i, /new version/i, /check(?:s|ing)? for updates/i, /install(?:s|ed)? by (?:it|them)selves/i, /releases page/i];
for (const [name, text] of [['the instructions', stable], ['the live block', live], ['the tool descriptions', catalogue]])
  for (const re of UPDATER) assert.ok(!re.test(text), `${name} describe no updater: ${re}`);

// Round 5, T4 (Q9, Q10): the sign-in is Ladoa's own, in its folder, no longer GG Coder's
assert.ok(!/GG Coder/.test(stable), 'the instructions don\'t say the sign-in is shared with GG Coder');
assert.ok(stable.includes("The sign-in is Ladoa's own, kept in its folder (sign-in)."), 'they say where it is');

// The diagnostics sentence is built in one place, from the same place reportDir makes.
assert.ok(stable.includes('${diagnosticsAbout(HOME)}'), 'the instructions take the diagnostics sentence from diagnostics.mjs');
assert.equal(stable.split('Save Diagnostics… in').length, 1, 'and say nothing else about where the file goes');
assert.ok(!/\b(?:in|to|into) (?:your |the )?(?:Downloads|Desktop|Documents)\b/.test(stable), 'no other folder given as where a file goes');

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'abouttext-'));
try {
  const dir = await reportDir(home), said = diagnosticsAbout(home);
  assert.equal(dir, placesOf(home).reports);
  assert.ok(said.includes(`Save Diagnostics… in the icon's menu: it saves one .log file in ${tilde(dir, home)} `), said);
  for (const wrong of ['Downloads', 'Desktop', 'Documents', home]) assert.ok(!said.includes(wrong), `not ${wrong}`);
  assert.ok(!UPDATER.some((re) => re.test(said)));
  assert.ok(said.endsWith('for them to send to whoever is helping them.'), 'round 5, T3, Q3 (c): no address, no "send to Ken"');
} finally {
  fs.rmSync(home, { recursive: true, force: true });
}

// Round 5, T3: the app's name in what the model is told (Q2), and only his repository named (Q3 (c))
assert.ok(stable.includes('You live in Ladoa, a desktop app based on Roamies by Ken Kai, on this Mac, that puts little companions on your screen; this is Ladoa ${VERSION}.'), 'Q2');
assert.ok(stable.includes('Downloads and source: github.com/tamagnoP/Roamies.'), 'Q3: his repository');
assert.ok(!/KenKaiii|send to Ken|\/issues/.test(stable), 'Q3: no address of the original, no "send to Ken"');
assert.ok(!/(?<!tamagnoP\/)Roamies(?! by Ken Kai)/.test(stable), 'the old name only in the credit and his repository\'s address');

console.log('abouttext: ok');
