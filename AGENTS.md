# AGENTS.md

Roamies: a Tauri 2 desktop app (Rust shell in `showcase/tauri/src-tauri`), a Node sidecar that runs the
agent (`showcase/tauri/sidecar`), shared browser JS in `showcase/roamies`, macOS Swift helpers built by
`src-tauri/build.rs`. macOS is the platform built and tested. Windows is no longer built (round 5, T2); the voice
helper's crate keeps its Windows code, whole, because Linux builds the same crate.

Linux (beta, not supported yet) has a voice helper built by `build.sh` (`src-tauri/voice-win`, Rust + Parakeet: ALSA
mic, talk keys over X11, and a `toggle` command for `roamies --talk` on Wayland; `--transcribe <wav>` and
`--test-audio <wav>` test speech, see the top of its `main.rs`) and no hands helper. Its shell code is `src-tauri/src/linux.rs`:
every window is an X11 window (`GDK_BACKEND=x11` on Wayland, through XWayland), the overlay lets clicks through by
region (the page reports its click areas, `host.js` → `set_hit_rects`) instead of following the cursor, and
screenshots, copying, Open at Login and AppImage-only updates live there. Debug aids: `ROAMIES_TRACE=1` prints the
overlay's click areas, and in debug builds `ROAMIES_TEST_AUDIO=<wav>` stands in for the microphone.
Switches that exist only for tests never reach the installed app: the shell clears them for the sidecar and the
helpers (`TEST_ONLY_ENV` in `src-tauri/src/sidecar.rs`) or reads them in debug builds only; see `CLAUDE.md`. It also
clears `NODE_OPTIONS`, the proxy and certificate variables, every `ANTHROPIC_*` and `OPENAI_*` variable, and `ROAMIES_BG`
(`CLEARED_ENV`), so a proxy set in your shell doesn't reach the app's requests.

## Commands

```sh
cd showcase/tauri/sidecar && npm ci     # install sidecar deps
npm test                                # sidecar tests (reply stream, storage, pointing, safety, voice model download)
npm run build                           # bundle the sidecar into dist/
cd .. && ./build.sh dev                 # web files + sidecar + debug `cargo build`
./build.sh                              # release bundle for this OS (on macOS signed with the local identity named in
                                        # signing-identity, else a Developer ID in the keychain, else ad hoc)
```

There is no linter configured yet.

Releases: push a `v*` tag (or run `.github/workflows/release.yml` by hand). It builds a signed, notarized
macOS DMG (Apple silicon and Intel) and the Linux beta (AppImage, .deb, .rpm, built on
Ubuntu 24.04 because ONNX Runtime needs glibc 2.38) into a draft GitHub release. The Linux leg may fail without
stopping the release.

## Rules

- Every tool that touches files, commands, URLs or other apps goes through `showcase/tauri/sidecar/safety.mjs`
  (tested in `test/safety.test.mjs`); the hands helper also refuses to type or click in the apps in `HANDS_OFF`
  (by bundle id in `hands/main.swift`).
  Add a test case with every rule change.
- The app has no updater: it never checks for, fetches or installs a new version of itself; the owner installs each
  build himself (round 5, T2; `test/no-updater.test.mjs`). Releases make no update bundle and no `latest.json`.

- CI lives in `.github/workflows/ci.yml` and must stay green.
- Never commit with `--no-verify`.
- Never commit experiments (prototypes, test pages, design tools). They stay local and are listed in `.git/info/exclude`; check `git status` before every commit.
- Never commit secrets (Apple ID passwords, certificates, `~/.gg/auth.json`); signing credentials go in GitHub Actions secrets.
