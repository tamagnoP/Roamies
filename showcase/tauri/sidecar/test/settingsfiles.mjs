// Round 3, item 4: the shared settings helper for tests. The settings are 8 files in ~/Ladoa/settings (paths.mjs);
// a test writes one object of settings, as it wrote settings.json before, and this puts each setting in its own file.
// A name that isn't a setting goes in voice-and-persona.json (a test of what isn't read). Files with none of the
// object's settings are taken out, so what is written is exactly the object, as one settings.json was.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AuthStorage } from '@kenkaiiii/gg-core';
import { SETTINGS_FILES, fileKeyOf, placesOf } from '../paths.mjs';
import { settingsDefaults } from '../pi.mjs';

/** Every place in a throwaway home, its root at <home>/Ladoa whatever LADOA_ROOT this process has. */
export const placesIn = (home) => placesOf(home, path.join(home, 'Ladoa'));
export const settingsDirOf = (home) => placesIn(home).settings;
/** The file a setting (or a file's key: "models") is in. */
export const settingsFileOf = (home, nameOrKey) => path.join(settingsDirOf(home), `${SETTINGS_FILES[nameOrKey] ? nameOrKey : fileKeyOf(nameOrKey) ?? 'voice-and-persona'}.json`);

/** The object split by file: { key: { name: value } }. */
export function splitSettings(all) {
  const out = {};
  for (const [name, v] of Object.entries(all ?? {})) { const key = fileKeyOf(name) ?? 'voice-and-persona'; (out[key] ??= {})[name] = v; }
  return out;
}
/** Writes the settings as these 8 files (only those with something in them, or all 8 with every: an empty one is {});
 *  end: what follows each file's JSON. */
export function writeSettings(home, all, { end = '\n', space = 2, every = false } = {}) {
  const dir = settingsDirOf(home), parts = splitSettings(all);
  fs.mkdirSync(dir, { recursive: true });
  for (const key of Object.keys(SETTINGS_FILES)) {
    const f = path.join(dir, `${key}.json`);
    if (parts[key] || every) fs.writeFileSync(f, JSON.stringify(parts[key] ?? {}, null, space) + end); else fs.rmSync(f, { force: true });
  }
}
/** All the settings files, read and put together as one object ({} for none). */
export function readSettings(home) {
  const dir = settingsDirOf(home), out = {};
  for (const key of Object.keys(SETTINGS_FILES)) { try { Object.assign(out, JSON.parse(fs.readFileSync(path.join(dir, `${key}.json`), 'utf8'))); } catch { /* not there */ } }
  return out;
}
/** Changes some settings, keeping the rest as they are. */
export const changeSettings = (home, change) => writeSettings(home, { ...readSettings(home), ...change });
/** Writes text as is to the file a setting is in (for a test of a file that can't be used). */
export function writeSettingsText(home, nameOrKey, text) {
  fs.mkdirSync(settingsDirOf(home), { recursive: true });
  fs.writeFileSync(settingsFileOf(home, nameOrKey), text);
}
/** The settings as they stand: the files read together, or every default when none is there (a first start: before
 *  round 3, item 4, Ladoa made settings.json with every default; now no file is made, and the defaults apply). */
export function currentSettings(home) {
  const dir = settingsDirOf(home);
  const any = Object.keys(SETTINGS_FILES).some((k) => fs.existsSync(path.join(dir, `${k}.json`)));
  return any ? readSettings(home) : settingsDefaults(home);
}
/** Round 5, T4: the sign-in file the sidecar reads, ~/Ladoa/sign-in/auth.json (LADOA_ROOT moves it, as the sidecar's). */
export const testAuth = (home = os.homedir()) => new AuthStorage(placesOf(home).authFile);
/** A run test's throwaway home: the root's folders the test writes into before the sidecar starts (state, memory,
 *  conversations, records, pi's records, the sign-in). → its places. */
export function runPlaces(home) {
  const P = placesIn(home);
  for (const d of [P.state, P.memory, P.conversations, P.records, P.piRecords, P.signIn]) fs.mkdirSync(d, { recursive: true });
  return P;
}
