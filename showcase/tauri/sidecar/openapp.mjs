// Round 4, E3 (the owner's yes of 2026-12-13): guarantee 2's one exception — Roamies opens an app by itself when the
// app is named on the list in settings/apps.json (Super Productivity alone until he adds to it), when a request he
// typed or spoke asks about what is kept in that app and cannot be answered without it, and the app is not already
// running. It is opened by its name through macOS' own opener, never through a shell, in the background and without
// bringing its window forward, never on a timer, never while stood down or in company, and it is said in the reply
// before the answer. If it does not answer within OPEN_LIMIT_SECONDS it is said in one line and not tried again in
// that request. No app is ever closed, and none is ever opened to make a change: only to read.
export const OPEN_LIMIT_SECONDS = 12;
export const OPENED_LINE = (app) => `${app} wasn't open — I've opened it.`;
export const NO_ANSWER_LINE = (app) => `${app} wasn't open. I've opened it, but it hasn't answered yet, so I can't read it this time.`;

/** apps(): the names from settings/apps.json. run(cmd, args): the opener. standDown()/company(): whether now is a
 *  moment nothing may be opened. → open(app, { reach, wait, why, request }) → { opened, answered, line }. */
export function createOpener({ apps, run, standDown = () => false, company = () => false, log = () => {}, platform = process.platform, limitSeconds = OPEN_LIMIT_SECONDS }) {
  let triedIn = null; // the request this app was already opened for: one try per request
  return async function open(app, { reach, wait, why = 'read', request = 0 } = {}) {
    const nothing = { opened: false, answered: false, line: '' };
    const name = String(app ?? '').trim();
    if (!name || why !== 'read') return nothing; // never to make a change
    if (!(apps() ?? []).some((a) => String(a).trim().toLowerCase() === name.toLowerCase())) return nothing;
    if (standDown() || company()) return nothing;
    if (await reach()) return nothing; // already running
    if (triedIn === request) return nothing; // one try per request
    triedIn = request;
    const r = platform === 'darwin' ? await run('open', ['-g', '-a', name]) : await run('xdg-open', [name]);
    if (r?.err) { log('app_open_failed', { app: name }); return { opened: false, answered: false, line: NO_ANSWER_LINE(name) }; }
    log('app_opened', { app: name, why });
    const until = Date.now() + limitSeconds * 1000;
    let answered = false;
    while (Date.now() < until) {
      if (await reach()) { answered = true; break; }
      await wait(500);
    }
    return { opened: true, answered, line: answered ? OPENED_LINE(name) : NO_ANSWER_LINE(name) };
  };
}
