// The owner, 2026-11-28 21:26: Kokoro's silence at the ends of each piece is cut, and only silence: the sound is kept
// byte for byte, and only samples quieter than the threshold go. A piece that ends a sentence keeps more after it than
// one cut inside a sentence (splitLong). Neither the voice nor the speed is touched.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TRIM, endsSentence, trimSilence } from '../kokorovoice.mjs';

const RATE = 24000, limit = 32768 * 10 ** (TRIM.thresholdDb / 20);
/** A piece as Kokoro makes it: silence (with a little noise under the threshold), sound, silence. */
function piece({ before = 0.25, sound = 1.2, after = 0.55, rate = RATE, noise = 40 } = {}) {
  const n = Math.round((before + sound + after) * rate), b = Buffer.alloc(n * 2);
  const s0 = Math.round(before * rate), s1 = s0 + Math.round(sound * rate);
  for (let i = 0; i < n; i++) {
    const v = i >= s0 && i < s1 ? Math.round(9000 * Math.sin(i / 7) * (0.3 + 0.7 * Math.abs(Math.sin(i / 900)))) || 300 : Math.round(noise * Math.sin(i * 1.3));
    b.writeInt16LE(v, i * 2);
  }
  return { b, s0, s1, n };
}
const secs = (buf) => buf.length / 2 / RATE;
const below = (buf) => { for (let i = 0; i < buf.length; i += 2) if (Math.abs(buf.readInt16LE(i)) > limit) return false; return true; };

// ---- 1. only silence is cut; what is kept is the same bytes
for (const [tail, name] of [[TRIM.sentenceTailSeconds, 'a sentence\'s end'], [TRIM.cutTailSeconds, 'a piece cut inside a sentence']]) {
  const { b, s0, s1 } = piece();
  const t = trimSilence(b, RATE, { tail });
  const from = s0 - Math.round(TRIM.leadSeconds * RATE);
  assert.ok(t.equals(b.subarray(from * 2, (s1 + Math.round(tail * RATE)) * 2)), `${name}: the kept part is the piece's own bytes, unchanged`);
  assert.ok(below(b.subarray(0, from * 2)), `${name}: everything cut before is under ${TRIM.thresholdDb} dBFS`);
  assert.ok(below(b.subarray((s1 + Math.round(tail * RATE)) * 2)), `${name}: everything cut after is under the threshold`);
  assert.ok(Math.abs(secs(t) - (1.2 + TRIM.leadSeconds + tail)) < 0.001, `${name}: the sound, ${TRIM.leadSeconds} s before it and ${tail} s after`);
}
// the sound itself, with a quiet stretch inside it, is never cut
{
  const { b, s0, s1 } = piece();
  const mid = Math.round((s0 + s1) / 2);
  for (let i = mid; i < mid + RATE * 0.4; i++) b.writeInt16LE(0, i * 2); // 0.4 s of silence between two words
  const t = trimSilence(b, RATE);
  assert.ok(secs(t) > 1.2, 'silence inside the sound stays');
  assert.ok(t.equals(b.subarray((s0 - Math.round(TRIM.leadSeconds * RATE)) * 2, (s1 + Math.round(TRIM.sentenceTailSeconds * RATE)) * 2)));
}

// ---- 2. never more than was there; never anything added
{
  const { b } = piece({ before: 0.02, after: 0.1 });
  const t = trimSilence(b, RATE);
  assert.ok(t.equals(b), 'less silence than would be kept: the piece is whole');
}
for (const b of [Buffer.alloc(0), Buffer.alloc(RATE * 2), piece({ sound: 0 }).b]) assert.equal(trimSilence(b, RATE), b, 'nothing above the threshold: returned whole');
{ const { b } = piece({ rate: 22050 }); const t = trimSilence(b, 22050); assert.ok(Math.abs(t.length / 2 / 22050 - (1.2 + TRIM.leadSeconds + TRIM.sentenceTailSeconds)) < 0.001, 'at another rate, the same seconds'); }

// ---- 3. the gap between two sentences, as voice-out.js plays them one after the other: from about 0.8 s to 0.3 s
{
  const before = (buf) => { let i = 0; while (i < buf.length / 2 && Math.abs(buf.readInt16LE(i * 2)) <= limit) i++; return i / RATE; };
  const after = (buf) => { let i = buf.length / 2 - 1; while (i >= 0 && Math.abs(buf.readInt16LE(i * 2)) <= limit) i--; return (buf.length / 2 - 1 - i) / RATE; };
  const a = piece().b, b = piece().b;
  const was = after(a) + before(b), now = after(trimSilence(a, RATE)) + before(trimSilence(b, RATE));
  assert.ok(was > 0.79 && was < 0.81, `as measured: ${was.toFixed(2)} s`);
  assert.ok(Math.abs(now - (TRIM.sentenceTailSeconds + TRIM.leadSeconds)) < 0.002, `now: ${now.toFixed(2)} s`);
}

// ---- 4. which tail: a sentence's end or a cut inside one
for (const t of ['Done.', 'Is it booked?', 'Right away!', 'He said "yes."', 'Wait…', '(see the list.)']) assert.ok(endsSentence(t), t);
for (const t of ['The first part of a long sentence,', 'one; two', 'and then', '', 'nine pm to ten pm']) assert.ok(!endsSentence(t), t);

// ---- 5. where it is used: on every piece the helper makes, with the tail for that piece; the speed and voice as set
const src = fs.readFileSync(new URL('../kokorovoice.mjs', import.meta.url), 'utf8');
assert.match(src, /const \{ pcm, rate \} = await this\.engine\.make\(text, \{ voice: k\.voice, speed: k\.speed \}\);\n\s*this\.rate = rate;\n\s*return trimSilence\(pcm, rate, \{ tail: endsSentence\(text\) \? TRIM\.sentenceTailSeconds : TRIM\.cutTailSeconds \}\);/);
assert.deepEqual({ ...TRIM }, { thresholdDb: -45, leadSeconds: 0.05, sentenceTailSeconds: 0.25, cutTailSeconds: 0.12 }, 'as proposed (2026-11-28 20:39) and accepted (21:26)');

console.log('Kokoro\'s silence trimmed, only silence: passed');
