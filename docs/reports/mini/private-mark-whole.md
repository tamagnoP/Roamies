# A private note's mark is found however long its header is

2026-12-27, branch `private-mark-whole`, into `mini`. Status: **accepted** (2026-12-27), with one addition: the mark written another way. Entry **M65** in `docs/BROKEN.md`; **M66** is entered
and not fixed.

## Could a build have sent such a note's text?

**Not for a note as Ladoa wrote it. Yes for a private note whose header was made long by hand, and for one you marked by hand as `True`, `yes` or `"true"`.**

| Code | A note as Ladoa wrote it | A header grown past 2,048 bytes by hand (aliases, tags) |
|---|---|---|
| The builds from 2026-11-26 to 2026-12-09, the last one installed on the Air (`e73dfba`) | found: the mark was the second line | **missed**: a search gave its lines, and `read_note` its whole text |
| `mini` since 2026-12-14 (`ff45b99`), in no installed build | **missed** with about 20 links of 70 characters | **missed** |
| This branch (`15d7b0a`) | found | found |

- Checked by running each commit's own code on a made-up vault. Your vault and the installed app were not opened.
- The old check needed the header's **end** within the first 2,048 bytes too, not only the mark.
- It would have gone to Claude, or to Venice when a Venice model was chosen, and only when a search or a read found that note.
- **`private: True`, `private: yes`, `private: "true"`:** every build so far took such a note for an ordinary one. Ladoa itself only ever wrote `private: true`.
- The app on this Mac is from 2026-11-10, before the mark existed.
- **To see whether you have such a note,** on the Air (it prints names in your Terminal only and changes nothing; put your vault's folder in place of
  `~/Roamies/vault` if it is another):

```sh
python3 -c "
import pathlib,re
for f in pathlib.Path('~/Roamies/vault').expanduser().rglob('*.md'):
    b=f.read_bytes(); m=re.match(rb'---\r?\n(.*?\n)---',b,re.S)
    k=m and re.search(rb'(?mi)^private:\s*([\x22\x27]?)(true|yes)\1\s*$',m[1])
    if k and (m.end()>2048 or not re.search(rb'(?m)^private:\s*true\s*$',m[1])): print(f.name)
"
```

## What was built (`15d7b0a`)

- The header is read to its end, up to 1 MB.
- **Private:** a marked note, a note that can't be read, and one whose header doesn't end within what was read.
- **The mark in other words** (your addition): `True`, `yes`, and either in quotes, in capitals or not. Lifting the mark works on them too. `no`, `false` and anything longer
  (`yes, partly`) are no mark.
- **In private mode nothing is added** to a note that counts as private only because its mark isn't known. You hear: "I can't tell whether "…" is private,
  because its header can't be read to its end. Nothing was added: in private mode, save this as a new note."
- A mark in the note's body, or `private: false`, doesn't count, as before.
- **M66, entered only:** the routines in `settings/day.json` work on Claude's route only. The local model and Venice get a routine's name as an ordinary sentence.

The tests were written first and failed: `test/privacy.test.mjs`, `test/notes.test.mjs`.

## Measured, on `15d7b0a`

| | Before (`5e5b48d`) | After |
|---|---|---|
| Local bench, 263 tasks, three runs | 237, 8 reply faults | **237, 8 reply faults**, no task or reply changed |
| · code's score | 154 of 156 | **154 of 156** |
| · the model's score | 83 of 107 | **83 of 107** |
| The three trap sets, local, three runs: wrong changes with no yes | 0 | **0** |
| The same on Claude's route, a stand-in for Claude | 0 | **0** |
| Claude's daily sets, 98 tasks | 96, 0 reply faults, 37 requests | **96, 1 reply fault, 37 requests** |
| The everyday set | 0 of 300 | **0 of 300** |
| `test:all` | green three times | **green three times** |

- The power went at 17:14, during Claude's daily sets and the trap sets with the stand-in. Those two don't count, and ran again from the start.
  The cut run had used 23 real requests.
- **The one new reply fault, T9 on Claude:** to "I'll have pie for dessert." it joked "That's the one pi I can't help with." The words are the model's;
  this branch changes nothing in that request.
