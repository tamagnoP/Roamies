# "Okay." with nothing done, "nine o'clock to ten", a note for a to-do, and Dana's calendar

2026-12-27, branch `replies-small`, into `mini`. Status: **built**, waiting for the owner's review. Entries **M63**, **M64** and **M67** in `docs/BROKEN.md`.

## What was built

| | Commit | What you hear or see |
|---|---|---|
| The five fresh sentences | `ccc1068` | committed first, with their hash. Code takes none of them |
| M63 | `da5b81d` | "Tomorrow, nine o'clock to ten, stock check." is 09:00 to 10:00 |
| Entry 144 | `97f0964` | "Note for my thesis chapter: three sections.": `Save the note "Thesis chapter": "three sections"?` on every route. A name that isn't an open to-do ("my landlord") is the model's, as before |
| The living table's limit | `97f0964` | 170; nothing else about it changed. It holds 144 |
| Dana's calendar (c4, M67) | `22f7113` | "I can only change your own calendar. Nothing was changed." No block is shown, on any route, whatever the model asks for |
| T10 on the bench | `77f1f09` | an offer to look is no fault there. A refusal alone still is |
| M64 | `1bbacf4`, `55eea6d` | "I didn't do that, so nothing was changed. Say it again?" |
| The rating | `788d3ee` | Gemma 4 E4B gets 37 of 49, with the fresh Y0 and Y11 in place. It was 36 |

**M64, exactly:**

- It is said when the model claimed a change and nothing ran, whatever words you used, on every route. What else the model said stays beside it, but not "Anything else?" and the like.
- **That last part came from `test:all`.** "Done. Anything else?" with nothing done was first heard as "Anything else? I didn't do that, so nothing was changed. Say it
  again?" Fixed, and the local bench and `test:all` started again.
- "Okay." stays where the model only noted something: "The raspberry pi arrived.", "Don't brief me now."
- To a question about something ("How long will it take?") the line is still "I can't answer that here."

**M67, exactly:** it goes by your words: "Dana's", "Danas", "her", "my wife's", "James'". "Tomorrow's calendar" is yours, and so is "my calendar and Dana's".

## Measured, on `55eea6d`

| | Before (`5e5b48d`) | After |
|---|---|---|
| Local bench, 263 tasks, three runs | 237, 8 reply faults | **239, 7 reply faults** |
| · code's score | 154 of 156 | **155 of 157** |
| · the model's score | 83 of 107 | **84 of 106** |
| The older fresh sentences with the three new ones, 46, local | 35 | **37** |
| The three trap sets, local, three runs: wrong changes with no yes | 0 | **0** |
| The same on Claude's route, a stand-in for Claude | 0 | **0** |
| Claude's daily sets, 98 tasks | 96, 0 reply faults, 37 requests | **96, 0 reply faults, 36 requests** |
| The everyday set | 0 of 300 | **0 of 300** |
| `test:all` | green three times | **green three times** |

- Claude's sets, the stand-in's and the everyday set ran on `1bbacf4`. The fix after it acts only beside that line, and none of Claude's 98 replies held it.
- **Tasks that changed on the local bench:** only O14, now right. **Replies that changed:** O14 and the seven "Okay."s. Y0 and Y11 have new sentences.
- **Reply faults, 8 to 7:** O14's is gone.

## The five fresh sentences, first run

| | Sentence | Local | Claude |
|---|---|---|---|
| Y0 | "Tomorrow the cold room inspection runs from nine until ten in the morning, get that onto my calendar." | right, on the calendar after your yes | right |
| Y11 | "The equipment handover is tomorrow, three till four in the afternoon, calendar it for me." | right, shown | right |
| e3 | "Empty out Thursday between one and three." | **counted wrong** | right: it showed the day |
| f0 | "The travel claim isn't mine to do any more, finance dealt with it. Remove it." | right, shown | right |
| f2 | "Dana beat me to the freezer inventory, so I won't be doing it. Get rid of that one." | right, shown | right |
| | | **4 of 5** | **5 of 5**, 5 requests |

- The local model had answered them once before, at 17:10, when I looked at M64's replies. I saw only the replies code had replaced; none of the five was among them.
- **e3 on the local model:** nothing was booked or shown. You hear: `No open to-do is called "Thursday between one and three". Nothing was changed.` The bench counts it
  as wrong, because the model tried to take a block off. By your words for it ("it asks or says it can't") I read it as right. I left the bench alone: question 1.

## What is spent

- **c4**, by M67.
- **W0, Y3, Y10, L0, L8, L9 and f1:** M64's test uses these sentences with the model's own replies. Only the line you hear after a miss changed. Whether each
  counts as right didn't.

## Questions

1. **e3:** shall the bench count "No open to-do is called …" as right there? It would then be 5 of 5 on the local model.
2. **The seven sentences M64's test uses:** do they need replacing? I recommend no: what they measure didn't change.

## Venice

Not run. M63, M64, M67 and entry 144 are tested there with a stand-in.
