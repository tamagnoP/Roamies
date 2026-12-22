# Round 5, T4: installing Ladoa on the owner's own Mac, step by step

Written 2026-12-22, for the build of T4 (branch `round-2`). Not to be started before the chat has reviewed T4.
Each step has its command (one line), what you should see, and how to undo it. Run every command in Terminal.

Paths: the repository is `~/Documents/Roamies` until T5 renames it. "The app's node" is
`/Applications/Ladoa.app/Contents/MacOS/node`. Commands that read your files run on your Mac only; nothing here is
sent anywhere except the three downloads named in steps 9 and 11.

**What stays undoable to the end:** the old `Roamies.app` stays in Applications and `~/Roamies` is kept whole in the
move's backup archive until you decide everything works (step 16). The full way back is at the end.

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

You should see no changed files, and the last commit of T4's report.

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

## 4. Quit the old app and pi

1. In the old Roamies menu (menu bar icon): turn **Open at Login** off, then **Quit Roamies**.
2. Quit every pi session, this chat's too. The move and the setup refuse to run while pi is running (their dry runs
   only mention it). Quit Obsidian too if the vault is open in it.

```sh
pgrep -fl '^pi( |$)|/bin/pi( |$)|pi-coding-agent|Roamies\.app|Ladoa\.app'
```

You should see nothing.

**Undo:** open Roamies again, and turn Open at Login back on.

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
- Either `No setting names ~/Roamies, …` or a list of settings with their new value. Note them for step 8.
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

**Undo** (before step 9): `mv ~/Ladoa ~/Roamies`. Ladoa's copy of the Venice key goes with
`/Applications/Ladoa.app/Contents/MacOS/ladoa-hands secret-delete venice`. The old app's entry was only read.

## 8. Settings that named ~/Roamies (only if step 7 listed some)

Put each new value in its place yourself, in a plain-text editor (not TextEdit: it can turn quotes into curly ones).
Ladoa refuses those settings until then.

**Undo:** put the old value back (step 7 printed both).

## 9. The setup's dry run, then the setup

No Python in the places the setup looks first (Homebrew's) is one the list covers, so name Anaconda's Python 3.12,
which the list was installed and tested with:

```sh
/Applications/Ladoa.app/Contents/MacOS/node /Applications/Ladoa.app/Contents/Resources/sidecar/setup.mjs --dry-run --python /opt/homebrew/anaconda3/bin/python3.12
```

**What you should see:**

- `Ladoa's setup, in ~/Ladoa.`
- `It makes (only what isn't there):` with what is missing. Likely `~/Ladoa/sign-in/`, perhaps `~/Ladoa/reports/`,
  any settings file you don't have yet `(the defaults)`, the vault's missing folders (`Notes/`, perhaps `Projects/`),
  and `Tasks.base` and `Notes.base`.
- `~/Ladoa/python/: a Python environment made with /opt/homebrew/anaconda3/bin/python3.12 (Python 3.12.7), after a
  second yes.` and `It downloads 110 packages, 303 MB, from files.pythonhosted.org, github.com (…)`.
- `Already there, left as it is:` with your folders and settings files.
- `Once the environment is made: To use ~/Ladoa/python, put "/Users/…/Ladoa/python/bin/python" (the full path) in
  kokoro.python … and local.start.python …`. Your settings name the Python you use today; the setup never changes
  them (step 10).
- The model files: each `there`.
- `Notes Ladoa wrote before its folders, at the vault's top level (N): …`. Keep this list for step 14.
- The steps by hand, and `A dry run: nothing was made.`

If it says `It stops here, and nothing was made:`, stop and tell the chat.

Then the setup itself:

```sh
/Applications/Ladoa.app/Contents/MacOS/node /Applications/Ladoa.app/Contents/Resources/sidecar/setup.mjs --python /opt/homebrew/anaconda3/bin/python3.12
```

- `Type yes to make what is listed:` type `yes`.
- `Download 110 packages (303 MB) from files.pythonhosted.org, github.com (…) into ~/Ladoa/python? Type yes:` type
  `yes`. Typing anything else leaves the environment out, and you keep the Python you use today.
- After a few minutes: `The Python environment is in ~/Ladoa/python.`, then `Made: …`, the line about the two
  settings, and `Now, by hand:`.

**Undo:** the setup made only what its `Made:` line names, and changed nothing that was there. Each can be removed:
`rm -rf ~/Ladoa/python` for the environment; the other folders it made are empty; a settings file it made can be
deleted, and `Tasks.base` and `Notes.base` too.

## 10. Point the two settings at the new Python (only if you made it)

First see what they name now:

```sh
grep -n '"python"' ~/Ladoa/settings/voice-and-persona.json ~/Ladoa/settings/models.json
```

Then copy both files aside and change the two values:

```sh
mkdir -p ~/Ladoa-settings-before-python && cp -p ~/Ladoa/settings/voice-and-persona.json ~/Ladoa/settings/models.json ~/Ladoa-settings-before-python/ && /Applications/Ladoa.app/Contents/MacOS/node -e 'const fs=require("fs"),d=process.env.HOME+"/Ladoa/settings/",py=process.env.HOME+"/Ladoa/python/bin/python";for(const[f,k]of[["voice-and-persona.json",["kokoro"]],["models.json",["local","start"]]]){const s=JSON.parse(fs.readFileSync(d+f,"utf8"));let o=s;for(const x of k)o=o[x]??={};console.log(f,"was",JSON.stringify(o.python),"now",JSON.stringify(py));o.python=py;fs.writeFileSync(d+f,JSON.stringify(s,null,2)+"\n")}'
```

You should see two lines, `voice-and-persona.json was "…" now "/Users/…/Ladoa/python/bin/python"` and the same for
`models.json`.

**Undo:** `cp -p ~/Ladoa-settings-before-python/*.json ~/Ladoa/settings/`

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

The setup's dry run in step 9 listed, by title, the notes Ladoa wrote before its folders. They count as yours now:
Ladoa no longer adds to them (it offers to show the change for you to save instead). To give them back to Ladoa, move
each into `Notes/`.

Best in Obsidian: drag each note into the `Notes` folder; Obsidian updates every link to it. Or in Terminal, one per
note:

```sh
mv ~/Ladoa/vault/"Title of the note.md" ~/Ladoa/vault/Notes/
```

**Check:** run the setup's dry run from step 9 again. The line `Notes Ladoa wrote before its folders` is gone, or
lists only the notes you chose to leave.

**Undo:** move the note back, the same way.

## 15. What to check at the end

- [ ] `ls -d ~/Roamies` says "No such file or directory", and `~/Ladoa` holds your folders.
- [ ] **Claude:** a question typed and one spoken are answered.
- [ ] **The natural voice** speaks the replies. If Ladoa says "My natural voice isn't working (…)", the words in
      brackets say why (for example a wrong version in the environment); tell the chat.
- [ ] **The local model:** choose it in the menu and ask something.
- [ ] **A note:** "Take a note: install check." is saved in `~/Ladoa/vault/Notes/` (`ls ~/Ladoa/vault/Notes`). Delete
      it afterwards if you like.
- [ ] **Super Productivity:** "What's on my calendar today?" is answered from the app.
- [ ] **Venice** (if you use it): choose a Venice model and ask something.
- [ ] **Mission Control → Privacy → Places** lists the places in `~/Ladoa` and outside it.
- [ ] **Open at Login:** menu → Open at Login, if you want it.
- [ ] `codesign -dr- /Applications/Ladoa.app 2>&1 | tail -1` shows the `certificate` line, not `cdhash`.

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

   Then the same without `--dry-run`, and type `remove`. It removes `~/Ladoa/python`, `~/Ladoa/sign-in`, Ladoa's
   conversations and records, its copy of the Venice key and its permissions. It keeps your settings, the vault and
   the memory.
3. Set what is left aside: `mv ~/Ladoa ~/Ladoa-tried` (notes you wrote in Ladoa meanwhile are in its `vault`).
4. Bring `~/Roamies` back exactly as it was before the move: `cd ~ && tar -xpf ~/Ladoa-move-backup-<date>-<time>.tar`
5. Drag `/Applications/Ladoa.app` to the Trash, open Roamies, and turn its Open at Login back on.
6. Optional: the certificate (step 1's undo) and the setting (step 2's undo).
