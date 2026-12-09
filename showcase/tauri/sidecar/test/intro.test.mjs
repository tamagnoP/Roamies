// What is left of the setup guide's chat (feature 21 took the chat, the tour and the showcase out): the memory pass
// reads a saved conversation's words without the app's notes, and replies are made plain.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { plain, stripNote } from '../intro.mjs';

const NOTE = '[Getting to know you: a note from the app, not typed by the user]';
assert.equal(stripNote(`${NOTE} That was answer 2 of 4.\n\nKen said: I make videos\n\nand courses`), 'I make videos\n\nand courses');
assert.equal(stripNote(`${NOTE} Say EXACTLY this`), '', 'the opener note has no words of theirs');
assert.equal(stripNote('[Mon] what time is it'), '[Mon] what time is it', 'ordinary messages untouched');
assert.equal(plain('[hype] [chuckling] Nice one! [break] Go.'), 'Nice one! Go.');

// Nothing of the chat, the tour or the showcase is left in the app.
const src = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const side = src('sidekick.mjs');
for (const gone of ['startIntro', 'introAnswer', 'playTour', 'playShowcase', "'chat_start'", "'ob_showcase'", 'tourBeats', 'showcaseBeats']) assert.ok(!side.includes(gone), gone);
const guide = fs.readFileSync(new URL('../../../onboarding/onboarding.js', import.meta.url), 'utf8');
for (const gone of ["'chat_start'", "'ob_showcase'", 'step-chat', 'step-demo', "'ob_look'", "'ob_size'"]) assert.ok(!guide.includes(gone), `the guide: ${gone}`);
// His finding 2 (2026-12-09): the guide's last step (find) says which model answers now, by its name, and how to change
// it, in the sidecar's words (guideAnswering), never worded by the page
{
  const find = guide.slice(guide.indexOf('const find = {'), guide.indexOf('// ---------------------------------------------------------------- flow'));
  assert.match(find, /const ans = state\?\.answering;\n\s+if \(ans\?\.line\) recap\.append\(el\('dt', \{ className: 'recap-word', textContent: 'Answering now' \}\), el\('dd', \{ className: 'recap-answer' \}, el\('span', \{ textContent: ans\.line \}\), ' ', el\('span', \{ textContent: ans\.change \?\? '' \}\)\)\);/);
  assert.match(side, /answering: tryv\(\(\) => guideAnswering\(\), null\), \/\/ his finding 2/);
  assert.match(side, /line: `\$\{choiceName\(c\.entry\)\} answers now\.`, change: `To change it: Model in my menu, Systems → Models in Mission Control\$\{or \? `, or say \$\{or\}` : ''\}\.`/);
}
// His finding 1: before the move, the guide never opens (move-run checks it with the real sidecar)
assert.match(side, /if \(!config\.onboarded && !UNMOVED\) send\(\{ type: 'onboarding' \}\);/);
console.log('intro tests: passed');
