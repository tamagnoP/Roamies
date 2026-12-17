# Guarantee 8: the old wording and the new one, for the owner's yes

Round 4, E6 changed the behaviour he asked for: an answer window whose time is up while he is still speaking waits
for the phrase to end instead of cutting him off. The sentence in `CLAUDE.md` was not changed with it, so it is no
longer exactly true: it still says the microphone opens "for `limits.answerWindowSeconds`".

**His yes, 2026-12-17**: the new wording is in `CLAUDE.md` word for word. One change to the setting and not to the
sentence, his too: `limits.answerFinishSeconds` is **1 to 30**, not 1 to 60.

## Side by side

| | |
|---|---|
| **Old (in `CLAUDE.md` now)** | 8. **The microphone opens by itself only in an answer window** (`flow.mjs`): after the overlay has reported that Roamies has finished speaking, for `limits.answerWindowSeconds`, closed by the voice helper's own stop, the sidecar's timer, and the discarding of late phrases. Nothing heard in a question's answer window reaches the model unless it is an answer; it is logged by shape only. (After the model's own question, what is said is the answer.) |
| **New (proposed)** | 8. **The microphone opens by itself only in an answer window** (`flow.mjs`): after the overlay has reported that Roamies has finished speaking, for `limits.answerWindowSeconds`, closed by the voice helper's own stop, the sidecar's timer, and the discarding of late phrases. When he is still speaking as that time runs out, the window stays open until his phrase ends, at most `limits.answerFinishSeconds` longer, and it closes at once on stand down. Nothing heard in a question's answer window reaches the model unless it is an answer; it is logged by shape only. (After the model's own question, what is said is the answer.) |

## What the new wording says more, and nothing else

1. **When he is still speaking as the window ends, it stays open until his phrase ends.**
2. **At most a set number of seconds longer**: `limits.answerFinishSeconds`, default 12, 1 to 30.
3. **It closes at once on stand down.**

Everything else is word for word the old sentence: where the microphone may open, what reports the end of speech,
the three closers, that nothing heard reaches the model unless it is an answer, and the note about the model's own
question.

## What is true of the code either way

- The waiting happens only while the voice helper says words are coming (a partial carrying the window's id).
  Nothing said at all closes the microphone on time, as before.
- The wait is counted from the window's end, so the longest the microphone can be open by itself is
  `answerWindowSeconds + answerFinishSeconds` (30 + 30 at the extremes of both settings; 10 + 12 by default).
- Both the voice helper and the sidecar keep their own copy of the wait and stop on their own.
- Stand down closes the window and the microphone with it, wherever the wait has got to.
