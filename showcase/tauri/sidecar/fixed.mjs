// The fixed phrases, in one list (round 4, the owner's answers to A1, 2026-12-11). Each is matched exactly by its own
// module, said alone with the small words every phrase answered by code shares, and none is ever taken by meaning,
// learned as a wording (meaning.mjs learnable) or read as "that one" (mentioned.mjs):
//   - stand down (standdown.mjs), we have company and alone again (company.mjs), private mode and back to Claude
//     (route.mjs);
//   - "use Claude", "use Venice", "use the local model" (models.mjs useAsk), added by the owner's answer 2.
import { companyAsk } from './company.mjs';
import { useAsk } from './models.mjs';
import { privateAsk } from './route.mjs';
import { isStandDown } from './standdown.mjs';

/** Whether text is one of the fixed phrases. phrase: the stand-down phrase's words; fill: the small words allowed. */
export const fixedPhrase = (text, phrase, fill) => isStandDown(text, phrase, fill) || !!companyAsk(text, fill) || !!privateAsk(text, fill) || !!useAsk(text, fill);
