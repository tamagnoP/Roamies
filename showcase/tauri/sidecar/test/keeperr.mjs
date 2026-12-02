// The sidecar's error stream in a run test (the owner, 2026-12-02): kept in memory (its last 64 KB), shown as it comes
// with SHOW_ERR=1, and printed when the test process ends with a failure, so a sidecar that stopped or threw says why.
const kept = [];
let hooked = false;
/** child: a process started with its error stream piped. → the same child. */
export function keepErr(child, label = 'sidecar') {
  const mine = { label, text: '' };
  kept.push(mine);
  child.stderr?.on('data', (d) => {
    const t = String(d);
    mine.text = (mine.text + t).slice(-65_536);
    if (process.env.SHOW_ERR) process.stderr.write(t);
  });
  if (!hooked) {
    hooked = true;
    process.on('exit', (code) => {
      if (!code && !process.exitCode) return;
      for (const k of kept) if (k.text.trim()) process.stderr.write(`\n--- the ${k.label}'s error stream (its last ${Math.min(k.text.length, 6000)} characters) ---\n${k.text.slice(-6000)}\n`);
    });
  }
  return child;
}
/** What the error streams kept so far hold (for a test that prints it itself). */
export const errText = () => kept.map((k) => k.text).join('\n');
