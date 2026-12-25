# T5 on this Mac: what changes in the accepted plan

2026-12-24, branch `mini`. **Accepted the same day**, with his answers (section 8) and one change: the fork no longer waits for T6.

**Done so far:** the backup's first copy (section 2) and the download of `git filter-repo` (section 3). Nothing is rewritten, created
or pushed anywhere but `mini`.

**Set aside on 2026-12-25,** by his word: his copy of the backup isn't made and `tamagnoP/Ladoa` isn't created. Work goes on here, on
`mini`, pushed to the fork, so step 3 of the replies comes before the move (section 7, step 12). When he says he is ready, steps 3 and 5
are run again in one go with `python3 ~/Ladoa-T5-tools/t5.py`, on `mini` as it stands then, and he gets the numbers.

The accepted plan is [T5.md](../round-5/T5.md), with the owner's answers Q1 to Q23 and N1 to N4. They hold, except where this
page says otherwise. What is new: everything is built on this Mac (the Mac mini). The Air only installs, from the install document
alone.

"The Air" is the MacBook Air. "This Mac" is the mini.

## 1. What changes

| Part | In the accepted plan | Now |
|---|---|---|
| Who does T5 | the Air | this Mac |
| What becomes `main` | `round-2`, with `mini` merged into it | `mini`, with `round-2` merged into it once more (after his word) |
| The backup | on the Air | on this Mac, in `~/Ladoa-T5-backup/` |
| Fresh clones | working clones on both Macs | a working clone here; on the Air a clone to install from only |
| Who pushes (N4) | `main` from the Air, `mini` from the mini | this Mac pushes both; the Air pushes nothing |
| T6, the clean install | on the mini | on the Air |
| `INSTALL.md` | followed by a session on the mini | followed by him on the Air |
| Guarantee wording | proposed by the Air only | proposed by this Mac |

**Not changed:** the new repository `tamagnoP/Ladoa`, only `main` and the tag `roamies-original` pushed, the fork left untouched until it is deleted
(section 7, step 11), the archive, the short documents, and old and new shown before `CLAUDE.md`, Q13 and Q18 are touched.

## 2. The backup

- **What:** a mirror clone of the whole fork, every branch, made before anything else.
- **Where:** `~/Ladoa-T5-backup/Roamies.git`, readable by his account only.
  - Not in `~/Documents`: this Mac has Google Drive, OneDrive and iCloud, and any of them can be set to copy that folder. The
    backup holds his real address in its commits.
  - Not in `~/Ladoa`: that is the app's folder.
- **Made 2026-12-24:** 30 MB, all 109 branches at the same commits as on GitHub, `git fsck` clean. Its push address is dead, so
  it can't change the fork.
- **Refreshed once,** after the Air's last push and the last merge into `mini` (section 7, step 3). After that it doesn't change.
- **Its weak point:** this Mac has no Time Machine disk. The fork on GitHub is the second copy until it is deleted, so he copies the
  folder to a second place himself before that.
- **When he copies it:** when I say the refresh is done, not before. A copy made today would miss the Air's last commits.
- **How he checks the copy:** `SHA256SUMS` in the folder lists every file. In Terminal, in the copy's folder:
  `shasum -a 256 -c --quiet SHA256SUMS && echo "The copy is good"`. Anything but `The copy is good` alone means: copy it again.
- **What it doesn't hold:** anything that is only on the Air and was never pushed (section 6).
- **When it goes:** when T6 is accepted (Q9), both copies. From the fork's deletion until then they are the only full copies of the old
  history, and they hold his real address.

## 3. The rewrite: four corrections

Found while checking the plan against the repository today.

1. **Only his commits go through the tool.** Four of the original's 114 commits are signed, and `git filter-repo` drops signatures
   from what it rewrites, which would change those hashes and every later one. So the tool is given only the commits after
   `fa798b4`. The check that the 114 hashes are unchanged stays.
2. **The Air's no-reply address has a wrong number in it.** 34 commits carry it, and GitHub links the one I looked up to nobody.
   The rewrite gives all his commits the address GitHub lists for `tamagnoP`, which is the one this Mac uses.
3. **This Mac's git name is "Tamagno P".** It is set to "tamagnoP" in the new clone before the first commit there (Q2).
4. **The counts, as of `c6abe90`:** 829 commits, 114 of them the original's and 715 his. They are counted again just before the
   rewrite.

   | His commits | Number |
   |---|---|
   | with his real address | 641 |
   | with a no-reply address | 74 |
   | named "Tamagno P" (in either group) | 50 |

His real address is in no message and no file on `mini`, as before.

**The tool:** `git filter-repo` 2.47.0, from Homebrew, one formula with nothing else installed or upgraded. Tried on a throwaway
repository: it works.

**The rest of the plan's step 6 holds:** every check passes before a push, and the new `main` must have exactly the same files as
`mini`.

**The documents commit also covers:**
- `docs/MINI-1.md` and `docs/ROUND-5.md`: which Mac does what, T6 on the Air, `main` and `mini`;
- `bench/record.mjs`, which names `~/Documents/Roamies`;
- `test/abouttext.test.mjs`, which checks the repository's address;
- BROKEN M37.

## 4. The fresh clones

**This Mac**
- **New working folder:** `~/Documents/Ladoa`, cloned from `tamagnoP/Ladoa`.
- **Copied in from `~/Documents/Roamies-mini`:** `TODO.md`, the exclude list, `DECISION-MODEL-EXPERIMENT.md` (untracked) and
  `node_modules`, so nothing is downloaded again.
- **`~/Documents/Roamies-mini`** is kept until he says, with its push address dead (N3).
- **`~/Documents/Roamies`** is the original's clone and is never touched. The original's `Roamies.app` in Applications isn't either.
- **`~/Documents/roamies-bench`** stays. One line in `claude-daily.sh` gets the new folder's path.

**The Air**
- **`~/Documents/Ladoa`**, cloned by him as a step of `INSTALL.md`. No sign-in is needed while Ladoa is public.
- **Nothing is committed or pushed from it.** The document sets its push address to a dead value.
- **His old folder there** is kept until he says, with its push address dead too (N3). It holds his real address in its history.
- **An update** is: pull `main`, build, install. Ladoa still never updates itself.

## 5. The install document

The Air has no session to help it, so `INSTALL.md` has to be enough alone. It is written from `T4-his-mac.md`, with the same shape for
every step: the command on one line, what he should see, how to undo it, and what to do if it stops.

**What `T4-his-mac.md` takes for granted, and `INSTALL.md` must add:**

| Needed | For | From |
|---|---|---|
| Xcode Command Line Tools | git, the Swift helpers, signing | Apple |
| Node, Rust, the Tauri command line tool | the build | Homebrew or their own sites |
| The sidecar's packages and the Rust crates | the build | npm, crates.io |
| The Node program put inside the app | the build | nodejs.org, its checksum compared by the script |
| Python 3.10 or 3.12 | the voice and the local model | Homebrew's `python@3.12` |
| The model files, about 10.7 GB | the voice and the local model | Hugging Face, with the commands the setup prints |

Each comes with a check first, so what is already there is skipped.

**Two ways in, chosen on the first page:**
- **A. Nothing of Roamies on the Mac:** build, install, setup, sign in, permissions.
- **B. `~/Roamies` is there:** the setup refuses to run while it is. Either it is moved into `~/Ladoa` before the setup, or (his
  choice for the Air) it is renamed aside, never deleted, and Ladoa starts empty.

**Different from `T4-his-mac.md`:**
- The setup makes the Python environment in the first install on way A. On way B it stays a later step, as he had it.
- "Tell the chat" becomes a line to write down: the step, and the words on the screen. That is T6's record.
- The updating and uninstall steps are in the same document.

**Tried here first.** No release build has been made in this folder. Before the Air starts, this Mac would follow the document
through the signed build, and run the setup and the uninstall in a made-up home folder. It would not install or open Ladoa. What
only the Air can show: the permissions, the sign-in and the spoken checks. The move is only tried in the made-up home.

## 6. The signing certificate

- **Each Mac makes its own,** named `Ladoa Local`, by the steps already written (`T4-his-mac.md`, step 1). It is never exported.
- **He makes it, by hand,** in Keychain Access. I can't do it for him. The first build asks for his login password once or more:
  **Always Allow**.
- **The Air builds its own copy.** An app built and signed here and carried over would be stopped by macOS at first, and would carry
  this Mac's certificate.
- **On the Air it matters most:** with the same certificate, the four permissions stay granted after each update. If it is
  deleted, or the Air is erased, a new one means granting them again.
- **On this Mac it is needed only for the trial build** in section 5. There is none here today. T5's tests don't need it.
- **The file that names it,** `showcase/tauri/signing-identity`, isn't committed, so each clone needs it written once.

## 7. The order

1. He says the hand-over note is pushed. This Mac merges `round-2` into `mini`, reads the note, and runs the tests. If app code
   came with it, the bench too.
2. The Air pushes nothing more.
3. The backup is refreshed and its checksums written again.
4. He copies the backup to a second place and checks it (section 2). `git filter-repo` is already here.
5. The rewrite in a separate clone, and every check.
6. He creates `tamagnoP/Ladoa`. This Mac pushes `main` and `roamies-original`.
7. This Mac switches to `~/Documents/Ladoa`.
8. He is shown old and new for `CLAUDE.md`, Q13 and the Q18 list. After his yes, the documents commits.
9. The trial of `INSTALL.md` here, and its fixes. Then `test:all` three times and the benches.
10. The check before the fork goes. All five must hold, and I show him each:
    - `tamagnoP/Ladoa` is up, with `main` and `roamies-original` as checked here;
    - the trial of `INSTALL.md` has passed;
    - `test:all` is green three times;
    - the benches are unchanged: local 249 of 263 with 20 reply faults, Claude's daily sets 94 of 96 with 5;
    - his copy of the backup is made and checked.
11. He deletes the fork and writes to GitHub Support.
12. Step 3 of the replies, and more features, in the new folder.
13. T6, later: he installs on the Air from the document alone. When it is accepted, both copies of the backup are deleted.

## 8. What is needed from him

**His answers (2026-12-24)**

| | Question | Answer |
|---|---|---|
| A1 | What "a fresh install" of the Air means | (a) Ladoa starts empty. `~/Roamies` there is renamed aside first, never deleted, and he brings across by hand what he wants. `INSTALL.md` still covers both ways |
| A2 | Work on `mini`, merged into `main` on his word | Yes |
| A3 | The signed trial build here, not installed or opened | Yes |
| A4 | Ladoa installed on this Mac | Not now |
| A5 | `git filter-repo` | Yes, through Homebrew |

**Things only he can do**

| When | What |
|---|---|
| Now | Have the Air's hand-over note (being written) cover the list below, push it, and say so |
| Order, step 6 | Create `tamagnoP/Ladoa` in the browser: public, empty (no README, licence or `.gitignore`), not a fork, the description from Q21, no homepage. Then Issues, Wiki and Projects off, in its Settings |
| Order, step 8 | Yes or no to the old and new texts, and to the Q18 list |
| Order, step 9 (if A3 is yes) | Make the `Ladoa Local` certificate on this Mac, and press Always Allow at the build |
| Order, step 4 | Copy `~/Ladoa-T5-backup` to a second place, and check the copy |
| Order, step 11 | Delete the fork, and write to GitHub Support |
| T6, later | The install on the Air, with its own certificate |

**What the hand-over note should say**, since this Mac can't see the Air:
- whether anything there is committed but not pushed;
- the stash of 2026-12-03 and the second worktree (`160d2af`): keep or drop;
- the Air's `TODO.md`, its exclude list, and which local experiments he wants here;
- how far `T4-his-mac.md` got: is Ladoa installed, has `~/Roamies` moved, is there a certificate;
- which Python its settings name, and whether the model files are there;
- reports that are only in the Air's `~/Documents/roamies-reports`.

If the Air is to be erased, nothing on it is erased before this note is read here.
