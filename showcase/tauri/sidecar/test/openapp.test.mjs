// Round 4, E3 (the owner's yes of 2026-12-13, guarantee 2): Roamies opens one app by itself — one named in
// settings/apps.json, only to read what is kept in it, in the background, never while stood down or in company,
// never on a timer, always said. Written before the code.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OPENED_LINE, OPEN_LIMIT_SECONDS, NO_ANSWER_LINE, createOpener } from '../openapp.mjs';

const made = () => {
  const runs = [];
  return { runs, run: async (cmd, args) => { runs.push([cmd, ...args]); return { err: false, stderr: '' }; } };
};
const opener = (o = {}) => {
  const m = made();
  return { m, open: createOpener({ apps: () => ['Super Productivity'], run: m.run, standDown: () => false, company: () => false, log: () => {}, platform: 'darwin', limitSeconds: 0.05, ...o }) }; // a short limit here: the real one is OPEN_LIMIT_SECONDS
};

// ---- an app on the list, with the app closed: opened in the background, and said
{
  const { m, open } = opener();
  let up = false;
  const r = await open('Super Productivity', { reach: async () => up, wait: async () => { up = true; }, why: 'read' });
  assert.equal(r.opened, true);
  assert.equal(r.line, OPENED_LINE('Super Productivity'));
  assert.match(r.line, /wasn't open/);
  assert.deepEqual(m.runs, [['open', '-g', '-a', 'Super Productivity']], 'macOS\' own opener, in the background, never a shell');
}

// ---- an app that is not on the list is never opened by itself
{
  const { m, open } = opener();
  const r = await open('Obsidian', { reach: async () => false, wait: async () => {}, why: 'read' });
  assert.equal(r.opened, false); assert.equal(r.line, ''); assert.deepEqual(m.runs, [], 'nothing was started');
}

// ---- stood down, or in company: nothing is opened
for (const [key, label] of [['standDown', 'stood down'], ['company', 'in company']]) {
  const { m, open } = opener({ [key]: () => true });
  const r = await open('Super Productivity', { reach: async () => false, wait: async () => {}, why: 'read' });
  assert.equal(r.opened, false, label); assert.deepEqual(m.runs, [], label);
}

// ---- the app is already running: it is not opened again, and nothing is said
{
  const { m, open } = opener();
  const r = await open('Super Productivity', { reach: async () => true, wait: async () => {}, why: 'read' });
  assert.equal(r.opened, false); assert.equal(r.line, ''); assert.deepEqual(m.runs, []);
}

// ---- it does not answer within the limit: one line, and it is not tried again in that request
{
  const { m, open } = opener();
  const r = await open('Super Productivity', { reach: async () => false, wait: async () => {}, why: 'read' });
  assert.equal(r.opened, true); assert.equal(r.answered, false);
  assert.equal(r.line, NO_ANSWER_LINE('Super Productivity'));
  const again = await open('Super Productivity', { reach: async () => false, wait: async () => {}, why: 'read' });
  assert.equal(again.opened, false, 'not a second time in the same request');
  assert.deepEqual(m.runs.length, 1);
}

// ---- a new request may try again
{
  const { m, open } = opener();
  await open('Super Productivity', { reach: async () => false, wait: async () => {}, why: 'read', request: 1 });
  await open('Super Productivity', { reach: async () => false, wait: async () => {}, why: 'read', request: 2 });
  assert.equal(m.runs.length, 2);
}

// ---- it is never opened to make a change, and no app is ever closed
{
  const { m, open } = opener();
  const r = await open('Super Productivity', { reach: async () => false, wait: async () => {}, why: 'change' });
  assert.equal(r.opened, false, 'only to read');
  assert.deepEqual(m.runs, []);
  const src = fs.readFileSync(new URL('../openapp.mjs', import.meta.url), 'utf8');
  assert.ok(!/\bkillall\b|\bquit\b|osascript/.test(src), 'nothing here closes an app or runs a script');
  assert.ok(!/setInterval|setTimeout\(\s*\(\)\s*=>\s*open/.test(src), 'never on a timer');
}

// ---- the limit is short, and the guarantee's words are in the file
{
  assert.ok(OPEN_LIMIT_SECONDS > 0 && OPEN_LIMIT_SECONDS <= 30, 'a short limit');
  const claude = fs.readFileSync(new URL('../../../../CLAUDE.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  assert.match(claude, /It opens an app without asking only when that app is named on the list in `settings\/apps\.json`/, 'guarantee 2 says it');
  assert.match(claude, /in the background and without bringing its window forward/);
}
console.log('opening an app by itself, to read what is kept in it: passed');
