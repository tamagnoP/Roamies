// Guarantee 2 (the owner's yes of 2026-12-10, the sentence of the follow-ups' review): the installed applications'
// names, for "Did you mean …?" only (installedapps.mjs and its one caller, the open tool's wrapper in sidekick.mjs).
// No real folder is read here: readdir is played by the test. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { APP_FOLDERS, installedAppNames, namedByHim, nearInstalled } from '../installedapps.mjs';
import { nearTitles } from '../hearing.mjs';

const dirent = (name, dir = true) => ({ name, isDirectory: () => dir, isSymbolicLink: () => false });
const FOLDERS = {
  '/Applications': [dirent('Notion.app'), dirent('Zotero.app'), dirent('Utilities', true), dirent('.hidden.app'), dirent('notes.txt', false), dirent('Fake.app', false)],
  '/Applications/Utilities': [dirent('Terminal.app'), dirent('Activity Monitor.app')],
  '/System/Applications': [dirent('Notes.app'), dirent('Zotero.app')],
  '/Users/x/Applications': [dirent('Obsidian.app')],
};
const read = [];
const readdir = async (d) => { read.push(d); if (!FOLDERS[d]) throw Object.assign(new Error('nope'), { code: 'ENOENT' }); return FOLDERS[d]; };

// ---- the four folders, their .app folders' names only, once each; nothing inside an app is read
assert.deepEqual(APP_FOLDERS('/Users/x'), ['/Applications', '/Applications/Utilities', '/System/Applications', '/Users/x/Applications']);
assert.deepEqual(await installedAppNames({ home: '/Users/x', platform: 'darwin', readdir }), ['Notion', 'Zotero', 'Terminal', 'Activity Monitor', 'Notes', 'Obsidian']);
assert.deepEqual(read, APP_FOLDERS('/Users/x'), 'only the four folders, no app opened up');
assert.deepEqual(await installedAppNames({ home: '/Users/x', platform: 'win32', readdir }), [], 'macOS only');
assert.deepEqual(await installedAppNames({ home: '/Users/none', platform: 'darwin', readdir: async () => { throw new Error('no'); } }), [], 'nothing readable: none');

// ---- only an app he named in his own words in this request
assert.ok(namedByHim('Notoin', 'open notoin please'));
assert.ok(namedByHim('Zotaro', 'Could you open Zotaro?'));
assert.ok(!namedByHim('Notoin', 'open my notes app'), 'the model\'s name, not his');
assert.ok(!namedByHim('', 'open'));
const near = (heard, names) => nearTitles(heard, names.map((n) => ({ id: n, title: n }))).map((x) => x.title);
let reads = 0;
const names = async () => { reads++; return ['Notion', 'Zotero', 'Obsidian', 'Notes']; };
assert.deepEqual(await nearInstalled('Notoin', 'open notoin', { names, near }), ['Notion']);
assert.deepEqual(await nearInstalled('Zotaro', 'open Zotaro', { names, near }), ['Zotero']);
assert.equal(reads, 2);
assert.deepEqual(await nearInstalled('Notoin', '', { names, near }), [], 'no words of his (a briefing, a check-in): nothing read');
assert.deepEqual(await nearInstalled('Notoin', 'open my notes thing', { names, near }), [], 'not in his words: nothing read');
assert.equal(reads, 2, 'the names are read only when his words name the app');
assert.deepEqual(await nearInstalled('Spotify', 'open Spotify', { names, near }), [], 'nothing near: nothing asked');
assert.deepEqual(await nearInstalled('Notoin', 'open notoin', { names: async () => { throw new Error('x'); }, near }), []);

// ---- the caller: the open tool's wrapper, after the apps he has opened; never written, logged, sent or listed
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
assert.match(side, /const near = known\.length \? known : await nearInstalled\(heard, appWords, \{ names: \(\) => installedAppNames\(\{ home: HOME \}\), near: nearOf \}\);/, 'only when none he has opened is near');
assert.match(side, /if \(installed\) return OPENED_PICK;[^\n]*\n    appOpened\(pick\);/, 'a pick from them: not in appsOpened (so not on the word list), its name in no result');
assert.match(side, /const OPENED_PICK = 'Opened it\.';/);
assert.match(side, /appWords = ownAsk && !briefing && kind === 'request' && !String\(text\)\.startsWith\('\('\) \? text : '';/, 'his own request only');
for (const m of side.matchAll(/logLine\('app_near', \{([^}]*)\}/g)) assert.doesNotMatch(m[1], /near\[|: pick\b|heard|names/, 'app_near logs counts only');
assert.match(side, /apps: appsOpened\(\),/, 'the hearing word list takes the apps he opened only');
assert.equal((side.match(/installedAppNames\(/g) ?? []).length, 1, 'read in one place');
const all = fs.readdirSync(new URL('..', import.meta.url)).filter((f) => f.endsWith('.mjs'));
for (const f of all) if (!['installedapps.mjs', 'sidekick.mjs'].includes(f)) assert.doesNotMatch(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), /installedapps\.mjs|readdir[^\n]*Applications/, `${f}: no other module reads the application folders`);
assert.match(fs.readFileSync(new URL('../../../../CLAUDE.md', import.meta.url), 'utf8'), /It reads the names of the\s+applications installed on this Mac/, 'guarantee 2 says it');

console.log('installed apps\' names for "Did you mean …?": passed');
