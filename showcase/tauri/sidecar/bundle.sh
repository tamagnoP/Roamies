#!/bin/bash
# Bundles the sidekick brain into dist/ so the app ships one JS file instead of node_modules.
# Optional voice deps stay external (never loaded); zstd-wasm loads its .wasm from disk, so it's copied.
# The openai library is replaced by a stub that throws (stubs/openai.mjs): Anthropic and the local model only.
# LADOA_BUNDLED: the network guard's test-only switches are compiled out of what is shipped (netguard.mjs).
set -euo pipefail
cd "$(dirname "$0")"
# esbuild: $ESBUILD, then PATH, then the one `npm ci` installs here (a devDependency).
ES="${ESBUILD:-}"
if [ -z "$ES" ]; then
  ES="$(command -v esbuild || true)"
  [ -n "$ES" ] || { [ -x node_modules/.bin/esbuild ] && ES=node_modules/.bin/esbuild; } || true
fi
[ -x "$ES" ] || { echo "esbuild not found; set ESBUILD=/path/to/esbuild" >&2; exit 1; }
# OUT: where it goes (dist; test/netguard-run.test.mjs builds into a folder of its own).
OUT="${OUT:-dist}"
rm -rf "$OUT" && mkdir -p "$OUT/node_modules/@bokuweb"
"$ES" sidekick.mjs --bundle --platform=node --format=esm --target=node22 --outfile="$OUT/sidekick.mjs" \
  --external:@huggingface/transformers --external:ogg-opus-decoder --external:@bokuweb/zstd-wasm \
  --alias:openai=./stubs/openai.mjs \
  --define:LADOA_BUNDLED=true \
  --banner:js="import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" \
  --log-level=warning
# Round 3, item 4: the move to one root, a script the owner runs himself with the app's node (move-to-root.mjs).
"$ES" move-to-root.mjs --bundle --platform=node --format=esm --target=node22 --outfile="$OUT/move-to-root.mjs" --log-level=warning
# Round 5, T3: the move from ~/Roamies to ~/Ladoa, the same way (move-to-ladoa.mjs).
"$ES" move-to-ladoa.mjs --bundle --platform=node --format=esm --target=node22 --outfile="$OUT/move-to-ladoa.mjs" --log-level=warning
# Round 5, T4: the setup and the uninstall, scripts the owner runs himself with the app's node, and the setup's list of
# Python packages (python-lock.json, read beside it).
for s in setup uninstall; do
  "$ES" "$s.mjs" --bundle --platform=node --format=esm --target=node22 --outfile="$OUT/$s.mjs" \
    --external:@huggingface/transformers --external:ogg-opus-decoder --external:@bokuweb/zstd-wasm --alias:openai=./stubs/openai.mjs \
    --define:LADOA_BUNDLED=true --banner:js="import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" --log-level=warning
done
cp python-lock.json "$OUT/"
cp -R node_modules/@bokuweb/zstd-wasm "$OUT/node_modules/@bokuweb/"
# Local-only build (feature 16): the natural voice's helper script, run with the Python named in settings/voice-and-persona.json (kokoro.python).
cp kokoro_server.py "$OUT/"
# Feature 21, part b: Mission Control's "Open LOCAL-ONLY.md".
cp ../../../LOCAL-ONLY.md "$OUT/"
echo '{"type":"module"}' > "$OUT/package.json"
