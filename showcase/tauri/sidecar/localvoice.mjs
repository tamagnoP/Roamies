// Local-only build: spoken replies with the Mac's own voice (/usr/bin/say), so the text of a reply never leaves the
// computer. The shape speaker.mjs drives (kokorovoice.mjs has the same):
// say() as many times as needed, then end(); abort() stops at once, silently. onAudio(Uint8Array) gets 16-bit mono
// PCM at 44.1 kHz; onEnd() once after the last audio; onError(err) instead when it fails (err.heard = whether any
// audio had been made).
// Each sentence is made by one `say` run, in order: the text goes in on stdin (never on the command line), the
// audio comes back as a WAV file in a private temp folder that's read and deleted straight away.
// The voice is the one named in ~/Roamies/settings/voice-and-persona.json ("voice"), else the one
// in ROAMIES_SAY_VOICE, else the system voice (System Settings > Accessibility > Spoken Content > System voice).
// Names are those `say -v '?'` lists. A voice that isn't installed is skipped: the system voice speaks instead.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const SAY = '/usr/bin/say';
export const RATE = 44100;
const CHUNK = 44100; // bytes handed over at a time: half a second of 16-bit mono

let dir = null, seq = 0;
const missing = new Set(); // voices `say` didn't have: not tried again until the app restarts
// A name for `say -v`.
const named = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
function tmpDir() {
  if (!dir) {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roamies-voice-')); // mkdtemp: owner-only (0700)
    process.once('exit', () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ } });
  }
  return dir;
}

/** What's said: voice cues ("[warm]", "[chuckling]") and stray brackets aren't read out, so they go; clock times are
 *  said as words (timeWords). Both voices (this one and kokorovoice.mjs) take every sentence through here. */
export const spoken = (text) => timeWords(String(text ?? '').replace(/\[[^\]\n]{0,60}\]/g, ' ')).replace(/\s+/g, ' ').trim();

// The owner, 2026-11-28 20:17: a time was read digit by digit ("9:00 pm" as "nine zero zero pm"). In what is said
// (never on screen) a clock time becomes words: "9:00 pm" "nine pm", "9:30 pm" "nine thirty pm", "9:05 am" "nine oh
// five am"; a 24-hour time the same way ("21:00" "nine pm", "20:30" "eight thirty pm", "09:15" "nine fifteen am",
// "12:00" "noon", "00:00" "midnight"). "9pm" and "9 p.m." become "nine pm". A dash between two times is "to", and in
// "8:30 to 9:00 PM" the first time shares the second's pm.
// Not touched: anything with seconds ("10:30:15"), a minute part that isn't two digits ("3:2"), an hour past 23.
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty'];
const count = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`);
const minutes = (m) => (m === 0 ? '' : m < 10 ? ` oh ${ONES[m]}` : ` ${count(m)}`);
/** h (0–23 when half is null, else 1–12), m (0–59), half: 'am', 'pm' or null (a 24-hour time). */
function clockWords(h, m, half) {
  if (half) return `${count(h)}${minutes(m)} ${half}`;
  if (m === 0 && (h === 0 || h === 12)) return h === 0 ? 'midnight' : 'noon';
  return `${count(h % 12 || 12)}${minutes(m)} ${h < 12 ? 'am' : 'pm'}`;
}
const HALF = String.raw`(?:\s?([ap])\.?\s?m\b(\.?))`;
const CLOCK = new RegExp(String.raw`(?<![\d:.])([01]?\d|2[0-3]):([0-5]\d)(?![\d:])${HALF}?`, 'gi');
const HOUR_HALF = new RegExp(String.raw`(?<![\d:.])(1[0-2]|0?[1-9])${HALF}`, 'gi');
// "8:30 to 9:00 PM": the first time shares the second's am or pm (across noon or midnight, "11:30 to 12:15 pm", not).
const SHARED = /(?<![\d:.])((?:1[0-2]|0?[1-9]):[0-5]\d)(?![\d:])(\s*(?:to|until|till|–|—|-)\s*)(?=(1[0-2]|0?[1-9]):[0-5]\d\s?([ap])\.?\s?m\b)/gi;
const RANGE = /(?<![\d:.])(\d{1,2}:\d{2}(?:\s?[ap]\.?\s?m\b\.?)?)\s*[–—-]\s*(?=\d{1,2}:\d{2}(?![\d:]))/gi;
/** A sentence's end kept: "p.m." that closed it leaves its full stop (before a capital, or at the end). */
const stop = (dot, rest) => (dot && (!rest.trim() || /^\s+\p{Lu}/u.test(rest)) ? '.' : '');
export function timeWords(text) {
  return String(text ?? '')
    .replace(SHARED, (all, first, between, h2, ap) => { const across = +h2 === 12 && +first.split(':')[0] < 12; const half = ap.toLowerCase() === 'p' ? (across ? 'am' : 'pm') : (across ? 'pm' : 'am'); return `${first} ${half}${between}`; })
    .replace(RANGE, '$1 to ')
    .replace(CLOCK, (all, h, m, ap, dot, at, whole) => {
      const hh = +h, half = ap ? `${ap.toLowerCase()}m` : null;
      if (half && (hh < 1 || hh > 12)) return all;
      return clockWords(hh, +m, half) + stop(dot, whole.slice(at + all.length));
    })
    .replace(HOUR_HALF, (all, h, ap, dot, at, whole) => `${count(+h)} ${ap.toLowerCase()}m${stop(dot, whole.slice(at + all.length))}`);
}

/** The samples in a WAV file from `say`: 16-bit PCM, mono (the first channel of anything wider). */
export function wavPcm(buf) {
  if (buf.length < 12 || buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WAVE') throw new Error('The voice made no audio.');
  let channels = 1, bits = 16, data = null;
  for (let at = 12; at + 8 <= buf.length;) {
    const id = buf.toString('latin1', at, at + 4), size = buf.readUInt32LE(at + 4), from = at + 8;
    if (id === 'fmt ' && from + 16 <= buf.length) { channels = buf.readUInt16LE(from + 2) || 1; bits = buf.readUInt16LE(from + 14); }
    // A size of 0 (or past the end) is a header that was never filled in: the samples are the rest of the file.
    else if (id === 'data') { data = buf.subarray(from, size && from + size <= buf.length ? from + size : buf.length); break; }
    at = from + size + (size % 2);
  }
  if (!data || bits !== 16) throw new Error('The voice made audio in a form I can\'t play.');
  if (channels > 1) {
    const frames = Math.floor(data.length / (2 * channels)), mono = Buffer.alloc(frames * 2);
    for (let i = 0; i < frames; i++) mono.writeInt16LE(data.readInt16LE(i * 2 * channels), i * 2);
    data = mono;
  }
  return data.subarray(0, data.length - (data.length % 2));
}

export class LocalVoice {
  constructor({ onAudio, onEnd, onError, voice, sayBin = SAY, spawnImpl = spawn, voiceName = named(voice) ?? named(process.env.ROAMIES_SAY_VOICE), platform = process.platform, timeout = 30_000 } = {}) {
    Object.assign(this, { onAudio, onEnd, onError, sayBin, spawnImpl, voiceName, platform, timeout });
    this.queue = []; // sentences waiting their turn (and marks: functions called when everything before them has been handed over)
    this.gen = 0; // goes up when what was waiting is cut: audio still being made for it is dropped
    this.state = 'open'; // open → ending → done
    this.heard = false;
    this.busy = false;
    this.child = null;
  }

  open() { return this; }

  say(text) {
    if (this.state !== 'open') return;
    const s = spoken(text);
    if (!s) return;
    this.queue.push(s);
    this.pump();
  }

  /** Feature 22: calls fn once every sentence said before this has been handed over as audio (at once if it's over). */
  mark(fn) {
    if (this.state === 'done') return fn();
    this.queue.push(fn);
    this.pump();
  }

  /** Feature 22: what hasn't been handed over yet isn't said (marks among it are called now). The voice stays usable. */
  cut() {
    if (this.state === 'done') return;
    this.gen++;
    const marks = this.queue.filter((x) => typeof x === 'function');
    this.queue.length = 0;
    for (const fn of marks) fn();
  }

  end() {
    if (this.state !== 'open') return;
    this.state = 'ending';
    this.pump();
  }

  abort() { this.close(); }

  close() {
    if (this.state === 'done') return;
    this.state = 'done';
    const marks = this.queue.filter((x) => typeof x === 'function');
    this.queue.length = 0;
    for (const fn of marks) fn(); // nothing more will be handed over
    try { this.child?.kill(); } catch { /* already gone */ }
    this.child = null;
  }

  fail(err) {
    if (this.state === 'done') return;
    this.close();
    err.heard = this.heard;
    this.onError?.(err);
  }

  async pump() {
    if (this.busy || this.state === 'done') return;
    this.busy = true;
    try {
      while (this.queue.length && this.state !== 'done') {
        const next = this.queue.shift();
        if (typeof next === 'function') { next(); continue; }
        const gen = this.gen;
        const pcm = await this.make(next);
        if (this.state === 'done') return;
        if (gen !== this.gen) continue; // cut while it was being made
        for (let at = 0; at < pcm.length; at += CHUNK) {
          this.heard = true;
          this.onAudio?.(pcm.subarray(at, Math.min(pcm.length, at + CHUNK)));
        }
      }
    } catch (e) {
      return this.fail(e instanceof Error ? e : new Error(String(e)));
    } finally {
      this.busy = false;
    }
    if (this.state === 'ending' && !this.queue.length) { this.close(); this.onEnd?.(); }
  }

  /** One sentence as PCM, in the look's voice, or in the system voice if that one isn't installed. */
  async make(text) {
    this.rate = RATE; // what speaker.mjs sends with the audio (kokorovoice.mjs makes audio at another rate)
    const name = this.voiceName && !missing.has(this.voiceName) ? this.voiceName : null;
    try { return await this.synth(text, name); } catch (e) {
      if (!name || this.state === 'done' || this.platform !== 'darwin') throw e;
      missing.add(name);
      console.error(`[voice] "${name}" didn't work (${e.message}); using the system voice. Check the name with: say -v '?'`);
      return this.synth(text, null);
    }
  }

  synth(text, name) {
    return new Promise((resolve, reject) => {
      if (this.platform !== 'darwin') return reject(new Error('The built-in voice needs macOS.'));
      const file = path.join(tmpDir(), `${process.pid}-${++seq}.wav`);
      const gone = () => { try { fs.rmSync(file, { force: true }); } catch { /* best effort */ } };
      let child, settled = false;
      const done = (err, pcm) => { if (settled) return; settled = true; clearTimeout(timer); if (this.child === child) this.child = null; gone(); err ? reject(err) : resolve(pcm); };
      const timer = setTimeout(() => { try { child?.kill(); } catch { /* already gone */ } done(new Error('The built-in voice took too long.')); }, this.timeout);
      try {
        // No message and no -f: `say` reads what to speak from stdin.
        child = this.spawnImpl(this.sayBin, [...(name ? ['-v', name] : []), '-o', file, '--file-format=WAVE', `--data-format=LEI16@${RATE}`], { stdio: ['pipe', 'ignore', 'ignore'] });
      } catch (e) { return done(e); }
      this.child = child;
      child.on('error', (e) => done(new Error(`Couldn't start the built-in voice: ${e.message}`)));
      child.on('close', (code) => {
        if (code !== 0) return done(new Error(`The built-in voice stopped (${code ?? 'killed'}).`));
        try { done(null, wavPcm(fs.readFileSync(file))); } catch (e) { done(e); }
      });
      child.stdin.on('error', () => { /* it quit before reading: the close handler reports it */ });
      child.stdin.end(`${text}\n`);
    });
  }
}
