// Records are lines (BROKEN M74, the owner, 2026-12-27): one JSON object, ended by "\n". Only that ends one. Node's readline also
// ends a line at U+2028 and U+2029, which JSON leaves as they are, so a sentence with one in it was cut in two and lost.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { StringDecoder } from 'node:string_decoder';

/** Lines out of pieces of bytes, a letter cut between two pieces kept whole. push(piece); end(): the last line, if it had no
 *  end. Empty lines are left out. */
export function createLines(onLine) {
  const dec = new StringDecoder('utf8');
  let buf = '';
  const give = (l) => { const line = l.replace(/\r$/, ''); if (line.trim()) onLine(line); };
  const take = () => { for (let at; (at = buf.indexOf('\n')) >= 0;) { const l = buf.slice(0, at); buf = buf.slice(at + 1); give(l); } };
  return {
    push(piece) { buf += dec.write(piece); take(); },
    end() { buf += dec.end(); take(); const l = buf; buf = ''; give(l); },
  };
}
/** A stream's lines, each given to onLine; onEnd once, when it is over. */
export function linesFrom(stream, onLine, onEnd = () => {}) {
  const l = createLines(onLine);
  let over = false;
  const end = () => { if (over) return; over = true; l.end(); onEnd(); };
  stream.on('data', (d) => l.push(d)); stream.on('end', end); stream.on('close', end); stream.on('error', end);
}
/** The objects in a file of records, oldest first. A line that isn't one (cut off, or never a record) is left out. */
export const rowsOf = (text) => String(text ?? '').split('\n').flatMap((l) => { try { const v = JSON.parse(l); return v && typeof v === 'object' && !Array.isArray(v) ? [v] : []; } catch { return []; } });

/** Ends a file's last line if it has no end: the power went while it was written. Nothing is taken out. */
export function mendEnd(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r+');
    const { size } = fs.fstatSync(fd), b = Buffer.alloc(1);
    if (size && fs.readSync(fd, b, 0, 1, size - 1) === 1 && b[0] !== 10) fs.writeSync(fd, '\n', size);
  } catch { /* not there, or not to be written: the append says so */ } finally { if (fd !== undefined) fs.closeSync(fd); }
}
/** Adds one record, on a line of its own whatever the file ends with. */
export function appendLine(file, line) { mendEnd(file); fs.appendFileSync(file, `${line}\n`, { mode: 0o600 }); }
const mended = new Set();
/** The same without waiting, for the logs: text is whole lines. The end is looked at once for each file: only what an earlier
 *  run left can be cut. */
export async function appendRow(file, text) {
  if (!mended.has(file)) { mended.add(file); mendEnd(file); }
  await fsp.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  await fsp.appendFile(file, text, { mode: 0o600 });
}
