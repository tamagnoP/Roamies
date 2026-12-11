// Round 4, the owner's answers to A1 (2026-12-11), answer 3: a drawn button that would open a link is refused, as the
// drawing's own open mark is. gateTools refuses the drawing (test/pi.test.mjs); a click on such a button, should one
// reach the screen, opens nothing.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
const body = /\nfunction onInkButton\(part\) \{\n([\s\S]*?)\n\}\n/.exec(side)?.[1];
assert.ok(body, 'onInkButton is in sidekick.mjs');
assert.doesNotMatch(body, /openUrl/, 'a button never opens a link');
assert.match(body, /a\.do === 'open'\) \{ logLine\('ink_open_refused', \{\}\); return; \}/, 'an open button is refused, and logged');
assert.match(body, /a\.do === 'ask'\) enqueue/, 'ask stays');
assert.match(body, /a\.do === 'copy'\) ink\.copy/, 'copy stays');

console.log('inkbutton: ok');
