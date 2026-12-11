// Round 4, the owner's answers to A1 (2026-12-11), answer 2: "use Claude", "use Venice" and "use the local model" are
// fixed phrases, like stand down, company and private mode: matched exactly, never by meaning, never learned.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fixedPhrase } from '../fixed.mjs';
import { learnable, meaningOf } from '../meaning.mjs';
import { smallFill, phraseWords } from '../phrases.mjs';

const stand = phraseWords('stand down'), fill = smallFill({ name: 'Jarvis' });
const fixed = (t) => fixedPhrase(t, stand, fill);

for (const t of ['use Claude', 'Use Venice.', 'use the local model', 'Jarvis, use Claude', 'use the local model please'])
  assert.ok(fixed(t), `a fixed phrase: ${t}`);
for (const t of ['stand down', 'we have company', 'private mode', 'back to Claude'])
  assert.ok(fixed(t), `still a fixed phrase: ${t}`);
for (const t of ['use Claude to plan my day', 'use the local model for this note', 'switch to Claude', 'use claude code', 'what does Venice use'])
  assert.ok(!fixed(t), `not said alone, so not the phrase: ${t}`);

// Never by meaning: the meaning table takes none of them.
for (const t of ['use Claude', 'use Venice', 'use the local model']) assert.equal(meaningOf(t, { fill })?.action ?? null, null, `no meaning: ${t}`);

// Never learned: a wording that is one of them is refused, whatever action the model's tool did.
for (const t of ['use Claude', 'use Venice', 'use the local model'])
  for (const action of ['missionOpen', 'missionClose', 'review', 'waiting', 'left', 'check'])
    assert.equal(learnable(t, action, { fill, fixed }), null, `never learned: ${t} as ${action}`);

// sidekick.mjs uses this one list, with the stand-down phrase and the small words of the settings.
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
assert.match(side, /import \{ fixedPhrase as fixedOf \} from '\.\/fixed\.mjs';/);
assert.match(side, /const fixedPhrase = \(text\) => fixedOf\(text, \.\.\.standPhrase\(\)\);/);

console.log('fixed: ok');
