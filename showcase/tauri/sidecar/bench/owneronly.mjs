// The owner, 2026-12-20: Venice runs are his, and his key is used only when he starts a run. An entry point that can
// reach Venice with the real key starts only when its standard input and output are both a terminal; otherwise it
// says OWNERS_LINE and exits 2 before the key is read. A stand-in address (VENICE_BASE, http://127.0.0.1:<port>) is
// the only way around it, for tests. The shell scripts check the same in bash (venice-daily.sh, venice-all.sh).
// Tested in test/owneronly.test.mjs.
import tty from 'node:tty';

export const OWNERS_LINE = "Venice runs are the owner's: only he starts them, from his own Terminal. Nothing was read from the Keychain or sent.";
export const STAND_IN = /^http:\/\/127\.0\.0\.1:\d{2,5}$/;

export const standIn = (env = process.env) => STAND_IN.test(env.VENICE_BASE ?? '');

export function ownersTerminal({ env = process.env, isatty = tty.isatty } = {}) {
  return standIn(env) || (isatty(0) && isatty(1));
}

export function onlyTheOwner(opts) {
  if (ownersTerminal(opts)) return;
  process.stderr.write(`${OWNERS_LINE}\n`);
  process.exit(2);
}
