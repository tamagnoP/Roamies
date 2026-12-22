# Round 5, T4: installing Ladoa on the owner's own Mac, step by step

Written 2026-12-22, for the build of T4 (branch `round-2`). Not to be started before the chat has reviewed T4.
Each step has its command (one line), what you should see, and how to undo it. Run every command in Terminal.

**What is in it:**

- Steps 1 to 16: the first install. The setup runs with `--no-python`, and Ladoa keeps the Python your settings name
  today. No script changes a settings file that is there; any value to change is typed by you.
- "The full way back".
- "Later: the Python environment in ~/Ladoa/python", a separate section, for another day.
- "The spoken checks", at the end.

Paths: the repository is `~/Documents/Roamies` until T5 renames it. "The app's node" is
`/Applications/Ladoa.app/Contents/MacOS/node`. Commands that read your files run on your Mac only; nothing here is
sent anywhere except the claude program's download in step 11 (and, in the later section, the Python packages).

**What stays undoable to the end:** the old `Roamies.app` stays in Applications and `~/Roamies` is kept whole in the
move's backup archive until you decide everything works (step 16), after the end checks and the spoken checks.
The full way back is at the end.

---

## 1. Make the signing certificate (once on this Mac)

The name to give it, exactly: **`Ladoa Local`**

1. Open Keychain Access. Spotlight finds it: ⌘ Space, type "Keychain Access", Return.
2. In the menu bar: **Keychain Access → Certificate Assistant → Create a Certificate…**
3. First page:
   - **Name:** `Ladoa Local`
   - **Identity Type:** Self Signed Root
   - **Certificate Type:** Code Signing
   - Tick **Let me override defaults**.
   - Press **Create**. Then press **Continue** on the warning about a self-signed certificate.
4. **Serial Number:** leave it. **Validity Period (days):** `3650` (ten years: a new certificate means granting the
   permissions again). Press **Continue**.
5. **Certificate Information:** leave **Name (Common Name)** as `Ladoa Local`, and leave every other field empty,
   the email address too. Press **Continue**.
6. **Key Pair Information:** leave it (2048 bits, RSA). Press **Continue**.
7. **Key Usage Extension:** leave it (Signature ticked). Press **Continue**.
8. **Extended Key Usage Extension:** leave it (Code Signing ticked). Press **Continue**.
9. **Basic Constraints Extension** and **Subject Alternate Name Extension:** leave them unticked. Press **Continue**
   on each.
10. **Specify a Location:** Keychain **login**. Press **Create**, then **Done**.

Don't change the certificate's trust settings, and never export it (the mini makes its own, with the same name).

**Check:**

```sh
security find-identity -p codesigning | grep "Ladoa Local"
```

You should see one line like `1) 3F…(40 characters)… "Ladoa Local" (CSSMERR_TP_NOT_TRUSTED)`. "Not trusted" is
expected: macOS's permissions don't need the certificate to be trusted, only to stay the same. If you see two lines
with different codes, delete one of them in Keychain Access (login → My Certificates).

**Undo:** in Keychain Access, login → My Certificates, select "Ladoa Local" (with its private key under it) and press
Delete.

## 2. Name it in the build's setting

```sh
printf 'Ladoa Local\n' > ~/Documents/Roamies/showcase/tauri/signing-identity
```

You should see nothing. The file is never committed (`.gitignore`).

**Undo:** `rm ~/Documents/Roamies/showcase/tauri/signing-identity` (the build is then ad hoc again, as before).

## 3. Build Ladoa

First check the code is the reviewed one:

```sh
cd ~/Documents/Roamies && git status --short --untracked-files=no && git log -1 --oneline
```

You should see no changed files, and the last commit the chat reviewed.

```sh
cd ~/Documents/Roamies/showcase/tauri && TAURI_BUNDLES=app ./build.sh
```

**What you should see:**

- First: `Signing with the local identity "Ladoa Local" (3F…).`
- A few minutes of building.
- A Keychain window: "codesign wants to sign using key "Ladoa Local" in your keychain". Type your login password
  and press **Always Allow**. It may ask once for each part signed; Always Allow stops it asking again.
- At the end: `Finished 1 bundle at: …/src-tauri/target/release/bundle/macos/Ladoa.app`.

If it stops at the start with "isn't in the keychain" or "Two or more certificates", go back to step 1. If it stops
while signing, stop here and tell the chat; don't change the certificate.

**Check:**

```sh
codesign -dr- src-tauri/target/release/bundle/macos/Ladoa.app 2>&1 | tail -1
```

You should see `designated => identifier "io.github.tamagnop.ladoa" and certificate root = H"…"` (or `certificate
leaf`). If it says `cdhash`, the build was ad hoc: step 2 is missing.

```sh
codesign -dv src-tauri/target/release/bundle/macos/Ladoa.app/Contents/MacOS/ladoa-hands 2>&1 | grep Authority
```

You should see `Authority=Ladoa Local`. The same for `ladoa-voice`.

**Undo:** nothing is installed yet. The build stays in `src-tauri/target`.

## 4. Quit the programs the move and the setup wait for

The move (steps 6 and 7) and the setup (step 10) look at what is running. Their dry runs only mention it; the real
runs stop until it is quit. Quit exactly these:

| Program | Why | How | Start it again |
|---|---|---|---|
| **Roamies** (the old app) | It writes in `~/Roamies` while it runs | Its menu bar icon: turn **Open at Login** off, then **Quit Roamies** | Never, unless you take the full way back |
| **Ladoa**, if it was opened | The same, in `~/Ladoa` | Its menu bar icon → Quit | Step 11 |
| **pi**, every session, this chat's too | The move and the setup refuse while any process named `pi` runs (pi works in `~/Roamies/pi`, its workspace and records) | End each pi session in its terminal | After step 10 (the setup), from `~/Documents/Roamies` as before |
| **Obsidian** | Not checked by the move, but with the vault open it keeps writing to the vault's old place | ⌘Q in Obsidian | Step 8 |

**Claude Code is not one of them.**

- Neither the move nor the setup looks for it, and it keeps nothing in `~/Roamies`: its own files are in `~/.claude`,
  and Ladoa's copy of the claude program is downloaded later (step 11) into `~/Ladoa/sign-in`.
- Claude Code (in Terminal, or the Claude app) can stay open through every step.
- The one exception is a session whose working folder is inside `~/Roamies`. The second check below shows it; quit
  that one session, and start it again once step 7 is done, from `~/Ladoa`.

Super Productivity, Terminal and Finder can stay open.

**Check 1**, what the move and the setup look for:

```sh
pgrep -fl '^pi( |$)|/bin/pi( |$)|pi-coding-agent|Roamies\.app|Ladoa\.app|sidekick\.mjs'; pgrep -xl Obsidian
```

You should see nothing.

**Check 2**, anything else with a file or its working folder in `~/Roamies`:

```sh
cd ~ && lsof -n 2>/dev/null | grep -E " $HOME/Roamies(/| *$)" | awk '{print $1, $2}' | sort -u
```

You should see nothing.

- A shell (`zsh`) in the list is a Terminal window sitting in `~/Roamies`: type `cd ~` in it.
- `mdworker_shared` (Spotlight) comes and goes: run the check again.
- Anything else, quit it, or tell the chat.

**Undo:** open Roamies again and turn its Open at Login back on; start pi and Obsidian again.

## 5. Install Ladoa (don't open it yet)

```sh
ditto ~/Documents/Roamies/showcase/tauri/src-tauri/target/release/bundle/macos/Ladoa.app /Applications/Ladoa.app
```

You should see nothing. Leave `Roamies.app` in Applications: the move reads Venice's key with its helper, and it is
your way back.

Don't open Ladoa before the move. If it is opened by mistake, it only says the move is still to be done and writes the
record of that start in `~/Ladoa/records`, which the move handles.

**Check:** `codesign -dr- /Applications/Ladoa.app 2>&1 | tail -1` shows the same line as in step 3.

**Undo:** `rm -rf /Applications/Ladoa.app`.

## 6. The move's dry run

```sh
/Applications/Ladoa.app/Contents/MacOS/node /Applications/Ladoa.app/Contents/Resources/sidecar/move-to-ladoa.mjs --dry-run
```

**What you should see, in order:**

- `The move from ~/Roamies to ~/Ladoa, as a dry run: nothing has been written, and the Keychain wasn't asked.`
- `Moved (one rename, on this disk): ~/Roamies → ~/Ladoa (N files, size …)`.
- The backup line: one archive, `~/Ladoa-move-backup-<date>-<time>.tar`, about the same size.
- The Venice key line, and the needs of it (both apps in Applications).
- Either `No setting names ~/Roamies, …` or a list of settings with their new value. Note them for step 9.
- `Stays where it is: ~/.gg, ~/.pi, ~/Documents/roamies-reports, …`.
- The list of what the old app left, for later (step 16).
- Last: `To move, run the same command without --dry-run, with Ladoa and the old app quit. …`

If a line starts with `In the way:`, or the last line says `The move would stop here.`, stop and tell the chat.

**Undo:** nothing was written.

## 7. The move

```sh
/Applications/Ladoa.app/Contents/MacOS/node /Applications/Ladoa.app/Contents/Resources/sidecar/move-to-ladoa.mjs
```

It lists the same plan, then asks: type `move` and press Return.

**What you should see:**

- `Making the archive: ~/Ladoa-move-backup-<date>-<time>.tar …`, then `The archive is made and read back: N entries,
  each there with its size.`
- `Moved: ~/Roamies is ~/Ladoa now. The archive is ~/Ladoa-move-backup-….tar.`
- The Venice key: `Venice's key is copied to Ladoa's Keychain entry, and read back the same; it wasn't shown
  anywhere.` (or `No Venice key was saved by the old app, …`). If a Keychain window asks about `roamies-hands` or
  `ladoa-hands`, type your login password and press **Allow**.
- The settings to change, if any, the old app's leftovers, and `Start Ladoa.` Don't start it yet: the setup comes
  first.

**Check:**

```sh
ls -d ~/Roamies ~/Ladoa ~/Ladoa-move-backup-*.tar
```

You should see `~/Ladoa` and the archive, and "No such file or directory" for `~/Roamies`.

**Undo** (before step 10): `mv ~/Ladoa ~/Roamies`. Ladoa's copy of the Venice key goes with
`/Applications/Ladoa.app/Contents/MacOS/ladoa-hands secret-delete venice`. The old app's entry was only read.

## 8. Obsidian: open the vault at its new place

The vault moved with everything else: it is now `~/Ladoa/vault`. Its `.obsidian` folder (Obsidian's settings for this
vault: theme, plugins, hotkeys, the open tabs) came with it, unchanged, because the move is one rename of the whole
folder. Obsidian keeps its list of vaults by path, so it still looks for the old one, `~/Roamies/vault`.

**Check first** that the `.obsidian` folder is there:

```sh
ls -d ~/Ladoa/vault/.obsidian && ls ~/Ladoa/vault/.obsidian
```

You should see `~/Ladoa/vault/.obsidian`, then its files: `app.json`, `appearance.json`, `workspace.json` and the
others you had (`plugins/`, `themes/`, if you use them). If it says "No such file or directory", the vault had no
Obsidian settings of its own; Obsidian makes new ones when you open it.

**Open it as a vault again:**

1. Open Obsidian. Since the old vault is gone, it shows its vault window. If a vault opens instead, click the vault's
   name at the bottom of the left sidebar, then **Manage vaults…**.
2. Next to **Open folder as vault**, press **Open**.
3. In the window that opens, press ⌘⇧G, type `~/Ladoa/vault`, press Return, then press **Open**.
4. If it asks "Do you trust the author of this vault?" (it does when the vault has community plugins turned on),
   press **Trust author and enable plugins**: they are your own plugins, as before.
5. Take the old entry off Obsidian's list: click the vault's name at the bottom of the left sidebar, **Manage
   vaults…**. Both entries are named `vault`; the path is under each name. On the one under `~/Roamies/vault`, press
   **⋯** and **Remove from list**. That only takes it off Obsidian's list; it deletes nothing. Don't use **Move
   vault**: the move has done that already.

**What you should see:** your notes and folders as before, with the same theme, plugins, hotkeys and open tabs, and
links working as before. The new folders (`Tasks`, `Projects`, `Notes`) and the two Bases (`Tasks.base`, `Notes.base`)
appear after the setup (step 10), with no need to reopen. The Bases need Obsidian 1.9 or later (Obsidian → About).

**Check:**

```sh
ls -d ~/Roamies
```

You should still see "No such file or directory". If `~/Roamies` is back, Obsidian opened the old place and made a
folder there: quit Obsidian and tell the chat before going on.

**Undo:** in Manage vaults…, on the entry under `~/Ladoa/vault`, **⋯** → **Remove from list** (no file is deleted).
If you take the move back too, open `~/Roamies/vault` the same way.

## 9. Settings that named ~/Roamies (only if step 7 listed some)

Put each new value in its place yourself, in a plain-text editor (not TextEdit: it can turn quotes into curly ones).
Ladoa refuses those settings until then.

**Undo:** put the old value back (step 7 printed both).

## 10. The setup's dry run, then the setup (without the Python environment)

The Python environment is not part of the first install. The setup runs with `--no-python`, and Ladoa keeps using the
Python your settings name today. Making `~/Ladoa/python` is a later section of its own.

```sh
/Applications/Ladoa.app/Contents/MacOS/node /Applications/Ladoa.app/Contents/Resources/sidecar/setup.mjs --dry-run --no-python
```

**What you should see:**

- `Ladoa's setup, in ~/Ladoa.`
- `It makes (only what isn't there):` with what is missing, likely:
  - `~/Ladoa/sign-in/`, and perhaps `~/Ladoa/reports/`;
  - any settings file you don't have yet, marked `(the defaults)`;
  - the vault's missing folders (`Notes/`, perhaps `Tasks/` and `Projects/`);
  - `Tasks.base` and `Notes.base`.
- `Already there, left as it is:` with your folders and settings files.
- `The Python environment is left out (--no-python): the local model and the natural voice stay off until
  kokoro.python and local.start.python name a Python.` That line is said whatever your settings name (BROKEN 46).
  If they name a Python, as yours should, the voice and the local model are not off; the check after the setup shows
  what they name.
- The model files, each `there`. If one says `missing`, stop and tell the chat (they are in
  `~/.cache/huggingface/hub`, which the move doesn't touch).
- `Notes Ladoa wrote before its folders, at the vault's top level (N): …`. Keep this list for step 14.
- `Then, by hand, on this Mac:` and its five steps, then `A dry run: nothing was made.`

If it says `It stops here, and nothing was made:`, stop and tell the chat.

Then the setup itself:

```sh
/Applications/Ladoa.app/Contents/MacOS/node /Applications/Ladoa.app/Contents/Resources/sidecar/setup.mjs --no-python
```

- The same list, then `Type yes to make what is listed:`. Type `yes`. Nothing is downloaded.
- Then `Made: …` with what it made, and `Now, by hand:`.
- If it says `pi is running: let it finish, or stop it, first.` or `Quit Ladoa first.`, go back to step 4.

pi can be started again now.

**Which Python your settings name** (this only reads the two files; it changes nothing):

```sh
/Applications/Ladoa.app/Contents/MacOS/node -e 'const r=f=>JSON.parse(require("fs").readFileSync(process.env.HOME+"/Ladoa/settings/"+f,"utf8")),s=v=>v===undefined?"(not set)":JSON.stringify(v);console.log("kokoro.python:",s(r("voice-and-persona.json").kokoro?.python));console.log("local.start.python:",s(r("models.json").local?.start?.python))'
```

You should see two lines, `kokoro.python: …` and `local.start.python: …`.

- **`kokoro.python` names a full path** (the Python you use today): nothing to do. The natural voice uses it.
- **`kokoro.python: (not set)` or `""`:** in this build the natural voice is then off, and the macOS voice speaks.
  - Why: the old app used `/opt/homebrew/anaconda3/envs/localai/bin/python` when the file named none, and Ladoa
    names none (Q13).
  - To keep the Python you used, type it in by hand, as in step 9:

    | File | Key | Old value | New value |
    |---|---|---|---|
    | `~/Ladoa/settings/voice-and-persona.json` | `"python"` inside `"kokoro"` | none (or `""`) | `/opt/homebrew/anaconda3/envs/localai/bin/python` |

  - Open the file with `nano ~/Ladoa/settings/voice-and-persona.json` (Ctrl-O, Return saves; Ctrl-X leaves).
    - If there is a `"kokoro": {` line, add `"python": "/opt/homebrew/anaconda3/envs/localai/bin/python",` as the
      first line inside its braces (or change the `""` there).
    - If there is no `"kokoro"`, add `"kokoro": { "python": "/opt/homebrew/anaconda3/envs/localai/bin/python" },` as
      the first line after the file's opening `{`.
  - Run the read-only command again: it should show the path.
- **`local.start.python`**, whatever it shows: leave it. The old app's default was `""` too, so nothing changes for
  the local model.

**Undo:**

- The setup made only what its `Made:` line names, and changed nothing that was there. The folders it made are empty;
  a settings file it made can be deleted, and `Tasks.base` and `Notes.base` too.
- A value you typed in: take the line out again in `nano`.

## 11. Open Ladoa and sign in to Claude

```sh
open /Applications/Ladoa.app
```

Its icon appears in the menu bar. If the setup guide opens, go through it or press Skip for now.

Then the menu bar icon → **Sign In…**. It opens the setup guide at its sign-in page ("Give me a brain"): sign in with
Claude in the browser as before, and paste the code back if it asks. Ladoa's sign-in is its own now, so this is needed
once even though the old app was signed in.

- A question: `Signing in to Claude needs the claude program, which isn't in Ladoa's folder yet. Download it once
  from registry.npmjs.org? …`: press **Download**.

**Check:**

```sh
ls ~/Ladoa/sign-in
```

You should see `claude-code` (the program and its own settings), and `auth.json` if the sign-in is kept there. Then
ask Ladoa something with Claude chosen in the menu.

**Undo:** Quit Ladoa, then `rm -rf ~/Ladoa/sign-in/*` (the uninstall in "The full way back" does the same). `~/.gg` was never read or
changed, so GG Coder's sign-in is as it was.

## 12. The Venice key

It was carried across by the move (step 7). **Check:** menu → Open Mission Control → Systems → Models: the Venice
panel's **Key** row reads `in the Keychain`, and the menu offers **Replace the Venice Key…** (while Venice is on).

If step 7 said it couldn't copy the key: menu → **Add a Venice Key…**, and paste it there.

**Undo:** menu → **Forget the Venice Key**. The old app's entry ("Roamies (venice)") is untouched until step 16.

## 13. The permissions

Ladoa has its own identifier, so each permission is asked for once more:

- **Microphone** and **Speech Recognition:** macOS asks the first time you hold the talk keys. Press **Allow**.
- **Screen Recording** and **Accessibility:** System Settings → Privacy & Security → **Screen & System Audio
  Recording**, and **Accessibility**: turn **Ladoa** on (add it with + if it isn't listed). macOS then asks to quit
  and reopen Ladoa: do it.

**Check:** ask by voice "What's on my screen?" and get an answer about it. Hold the talk keys and see your words
appear.

Because the build is signed with "Ladoa Local", these stay granted through future rebuilds: no reset is needed after
the next install.

**Undo:** `tccutil reset All io.github.tamagnop.ladoa`

## 14. Move your older notes into Notes/ (by hand)

The setup's dry run in step 10 listed, by title, the notes Ladoa wrote before its folders. They count as yours now:
Ladoa no longer adds to them (it offers to show the change for you to save instead). To give them back to Ladoa, move
each into `Notes/`.

Best in Obsidian: drag each note into the `Notes` folder; Obsidian updates every link to it. Or in Terminal, one per
note:

```sh
mv ~/Ladoa/vault/"Title of the note.md" ~/Ladoa/vault/Notes/
```

**Check:** run the setup's dry run from step 10 again. The line `Notes Ladoa wrote before its folders` is gone, or
lists only the notes you chose to leave.

**Undo:** move the note back, the same way.

## 15. What to check at the end

- [ ] `ls -d ~/Roamies` says "No such file or directory", and `~/Ladoa` holds your folders.
- [ ] **Claude:** a question typed and one spoken are answered.
- [ ] **The natural voice** speaks the replies, with the Python your settings name: after a spoken reply,
      `pgrep -fl kokoro_server` shows that Python's path. If Ladoa says "My natural voice isn't working (…)", the
      words in brackets say why (for example a version other than the one tested); tell the chat.
- [ ] **The local model:** choose it in the menu and ask something.
- [ ] **A note:** "Take a note: install check." is saved in `~/Ladoa/vault/Notes/` (`ls ~/Ladoa/vault/Notes`). Delete
      it afterwards if you like.
- [ ] **Super Productivity:** "What's on my calendar today?" is answered from the app.
- [ ] **Venice** (if you use it): choose a Venice model and ask something.
- [ ] **Mission Control → Privacy → Places** lists the places in `~/Ladoa` and outside it.
- [ ] **Open at Login:** menu → Open at Login, if you want it.
- [ ] `codesign -dr- /Applications/Ladoa.app 2>&1 | tail -1` shows the `certificate` line, not `cdhash`.
- [ ] **Obsidian** opens `~/Ladoa/vault`, and `ls -d ~/Roamies` still says "No such file or directory".
- [ ] **The spoken checks** at the end of this document are done.

## 16. When everything works: take off the old app

These can't be undone, so they come last, and only when the list above is all ticked:

- Drag `/Applications/Roamies.app` to the Trash.
- Keychain Access: search "Roamies (venice)" and delete it (Ladoa has its own copy of the key).
- System Settings → Privacy & Security → Microphone, Speech Recognition, Screen & System Audio Recording,
  Accessibility: select **Roamies** and press −. Also General → Login Items: Roamies, −.
- The old app's web storage, if the move listed it: `~/Library/WebKit/com.kenkai.roamies` and
  `~/Library/Caches/com.kenkai.roamies`, to the Trash.
- Keep `~/Ladoa-move-backup-<date>-<time>.tar` until T6 is accepted. Nothing deletes it.

---

## The full way back (any time before step 16)

1. Quit Ladoa (turn its Open at Login off first, if you turned it on).
2. Take Ladoa's own parts off, dry run first:

   ```sh
   /Applications/Ladoa.app/Contents/MacOS/node /Applications/Ladoa.app/Contents/Resources/sidecar/uninstall.mjs --dry-run
   ```

   Then the same without `--dry-run`, and type `remove`. It removes `~/Ladoa/python` (if the later section made it), `~/Ladoa/sign-in`, Ladoa's
   conversations and records, its copy of the Venice key and its permissions. It keeps your settings, the vault and
   the memory.
3. Set what is left aside: `mv ~/Ladoa ~/Ladoa-tried` (notes you wrote in Ladoa meanwhile are in its `vault`).
4. Bring `~/Roamies` back exactly as it was before the move: `cd ~ && tar -xpf ~/Ladoa-move-backup-<date>-<time>.tar`
5. Drag `/Applications/Ladoa.app` to the Trash, open Roamies, and turn its Open at Login back on.
6. Optional: the certificate (step 1's undo) and the setting (step 2's undo).

---

## Later: the Python environment in ~/Ladoa/python

Not part of the first install. Do it on another day, once steps 1 to 15 and the spoken checks are done.

- **What it makes:** a Python environment of Ladoa's own, in `~/Ladoa/python`.
- **What it downloads:** 110 packages (303 MB) from files.pythonhosted.org and github.com, each pinned with its hash.
- **Then:** you point the two settings at it, by hand. No script changes them.

Until then, Ladoa uses the Python your settings name today.

### P1. Note what the settings name today

```sh
/Applications/Ladoa.app/Contents/MacOS/node -e 'const r=f=>JSON.parse(require("fs").readFileSync(process.env.HOME+"/Ladoa/settings/"+f,"utf8")),s=v=>v===undefined?"(not set)":JSON.stringify(v);console.log("kokoro.python:",s(r("voice-and-persona.json").kokoro?.python));console.log("local.start.python:",s(r("models.json").local?.start?.python))'
```

Write both values down: they are the undo. Then keep a copy of the two files. This only copies them; nothing is
edited:

```sh
mkdir -p ~/Ladoa-settings-before-python && cp -p ~/Ladoa/settings/voice-and-persona.json ~/Ladoa/settings/models.json ~/Ladoa-settings-before-python/
```

You should see nothing.

**Undo:** `rm -r ~/Ladoa-settings-before-python`, once you no longer need it.

### P2. Quit Ladoa and pi

The setup refuses while either runs.

```sh
pgrep -fl '^pi( |$)|/bin/pi( |$)|pi-coding-agent|Ladoa\.app|sidekick\.mjs'
```

You should see nothing. Claude Code and Obsidian can stay open.

**Undo:** open Ladoa and start pi again (after P5 at the earliest).

### P3. The setup's dry run, naming the Python to make it with

Homebrew's places have no Python that the list covers. Anaconda's Python 3.12 is covered, and it is the one the list
was installed and tested with in T4:

```sh
/Applications/Ladoa.app/Contents/MacOS/node /Applications/Ladoa.app/Contents/Resources/sidecar/setup.mjs --dry-run --python /opt/homebrew/anaconda3/bin/python3.12
```

**What you should see:**

- `Ladoa's setup, in ~/Ladoa.` and `Nothing is missing: it makes nothing.` The rest was made in step 10.
- `~/Ladoa/python/: a Python environment made with /opt/homebrew/anaconda3/bin/python3.12 (Python 3.12.7), after a
  second yes.`
- `It downloads 110 packages, 303 MB, from files.pythonhosted.org, github.com (which hands the file over from
  release-assets.githubusercontent.com): each file pinned with its hash, nothing else.`
- `Already there, left as it is:` with all of `~/Ladoa`.
- `Once the environment is made: To use ~/Ladoa/python, put "/Users/…/Ladoa/python/bin/python" (the full path) in
  kokoro.python (settings/voice-and-persona.json) and local.start.python (settings/models.json) yourself: the setup
  never changes a settings file that is there.`
- `A dry run: nothing was made.`

If it says `It stops here, and nothing was made:`, stop and tell the chat.

**Undo:** nothing was made.

### P4. The setup

```sh
/Applications/Ladoa.app/Contents/MacOS/node /Applications/Ladoa.app/Contents/Resources/sidecar/setup.mjs --python /opt/homebrew/anaconda3/bin/python3.12
```

1. `Type yes to make what is listed:` Type `yes`.
2. `Download 110 packages (303 MB) from files.pythonhosted.org, github.com (…) into ~/Ladoa/python? Type yes:` Type
   `yes`. Anything else leaves the environment out, and nothing changes.
3. After a few minutes:
   - `The Python environment is in ~/Ladoa/python.`;
   - `Nothing was made.` (nothing else was missing);
   - the line with the full path;
   - `Now, by hand:`.

If it says `The Python environment wasn't made: …`, the setup has already taken out what it began. Tell the chat.

**Check** the three versions Ladoa was tested with:

```sh
~/Ladoa/python/bin/python -m pip show mlx-audio mlx mlx-vlm 2>/dev/null | grep -E '^(Name|Version):'
```

You should see `mlx-audio` 0.6.5, `mlx` 0.32.4 and `mlx-vlm` 0.8.0.

**Undo:** `rm -rf ~/Ladoa/python`. Your settings don't name it yet, so nothing else changes.

### P5. Point the two settings at it, by hand

First print the new value, the full path (the voice refuses `~`):

```sh
echo "$HOME/Ladoa/python/bin/python"
```

You should see `/Users/<your user name>/Ladoa/python/bin/python`. With Ladoa still quit, type it in by hand:

| File | Key | Old value | New value |
|---|---|---|---|
| `~/Ladoa/settings/voice-and-persona.json` | `"python"` inside `"kokoro"` | the path P1 showed for `kokoro.python` | `/Users/<your user name>/Ladoa/python/bin/python` |
| `~/Ladoa/settings/models.json` | `"python"` inside `"start"`, inside `"local"` | the path P1 showed for `local.start.python` | `/Users/<your user name>/Ladoa/python/bin/python` |

- Open each file with `nano <file>`: Ctrl-O then Return saves, Ctrl-X leaves.
- Replace only the text between the quotes after `"python":`.
- `models.json`: change it only if P1 showed a path there. If it showed `(not set)` or `""`, leave the file as it is:
  Ladoa doesn't start the local model's server itself today, and adding the setting would change that.

**Check:** the command of P1 again shows the new path, once or twice.

**Undo:** put the old values from P1 back the same way.

### P6. Open Ladoa and check

```sh
open /Applications/Ladoa.app
```

- [ ] Ladoa opens with no line about a settings file it can't read. If there is one, an edit in P5 broke the file:
      quit Ladoa and do the undo.
- [ ] Ask something by voice: the natural voice answers. Then `pgrep -fl kokoro_server` shows
      `…/Ladoa/python/bin/python`.
- [ ] Only if you changed `models.json`: choose the local model in the menu and ask something. Then
      `pgrep -fl mlx_vlm.server` shows `…/Ladoa/python/bin/python`.
- [ ] If Ladoa says "My natural voice isn't working (…)", the words in brackets say why. Do the undo and tell the chat.
- [ ] The spoken checks of section 5 of `E7-live.md`, once.

**Undo:**

1. Quit Ladoa.
2. Put the two old values back by hand, as in P5's undo. If you changed nothing else in those two files since P1, you
   can instead run `cp -p ~/Ladoa-settings-before-python/*.json ~/Ladoa/settings/`.
3. Open Ladoa. `pgrep -fl kokoro_server` shows your earlier Python again.
4. To take the environment off too: `rm -rf ~/Ladoa/python`. Do this only after step 2, or the voice would name a
   Python that is gone.

---

## The spoken checks (on the installed build)

Make these on Ladoa as installed in step 5, after step 15 and before step 16.

**The list:** [`docs/reports/round-4/E7-live.md`](../round-4/E7-live.md), sections 1 to 5.

- Use its "Before you start", and do its three rounds: the local model, Claude, and Venice if you use it.
- Where it says Roamies, read Ladoa.
- Its check 5.6 (the first start without a settings file) doesn't apply: your settings files are there.

**Known to fail:** the entries E7-live lists (1, 2, 14, 32, 33, 35, 36, 37), and on the local model **45**: its 3.2,
"Add to my E7 note: …", may make a to-do instead.

**Two more,** once, on any route (the voice helper is the same on all three):

| # | Do | Should happen |
|---|---|---|
| 5.12 | With music or a video playing, hold the talk keys and let go at once, as quickly as you can (well under half a second). Do it five times. | Each time: the orange microphone dot in the menu bar goes off within about a second; nothing on screen still looks like listening; and the sound comes back. (The sound is muted while you talk when `muteWhileTalking` in `settings/listening.json` is `true`, the default.) The mic must never stay on, and the sound never stay muted. |
| 5.13 | Choose Claude. Say "Add a to-do: E7 charlie." and "Add a to-do: E7 delta.", then: "Drop E7 charlie and E7 delta, I am not doing either." | Two questions, close together. The first is shown; the second waits, and the bubble's last line says "One more question is waiting." Answer the first: only it is answered. Then the second is shown, waiting for its own answer. Neither is answered by the other arriving. |

If in 5.13 Claude asks the second question only after you answered the first, they didn't come together, and the
check didn't happen. Add two more to-dos and say the drop sentence again with their names.

If either fails, write down what you saw and tell the chat.
