// The owner, 2026-12-10 (item 3b): the meaning table widened from the tuning third of the decision-model experiment's
// new should sentences (its 84) and the two task wordings Venice's action tools would have caught (H12, H13): each is
// taken by code, before any route, on all three. Its must-not sentences of the same third, and the everyday ones below,
// take no action. "I don't need mission control anymore, close it." is left on purpose: "dont" stays a must-not word.
import assert from 'node:assert/strict';
import { understand } from '../meaning.mjs';
import { smallFill } from '../phrases.mjs';

const fill = smallFill({ name: 'Jarvis', address: 'sir' });
const act = (said) => understand(said, { fill })?.action ?? null;
const SHOULD = [
  ["missionOpen", "Could you show me mission control?"],
  ["waiting", "Have I missed anything while I was out?"],
  ["wake", "Jarvis, you with me?"],
  ["wake", "Okay Jarvis, back to work."],
  ["wake", "You awake over there?"],
  ["wake", "Jarvis? Hello? You there or what?"],
  ["missionOpen", "Can I get the mission control window up?"],
  ["missionOpen", "I want to look at mission control."],
  ["missionOpen", "Let's have a look at the mission control page."],
  ["missionOpen", "Mission control, let's see it."],
  ["missionClose", "Get mission control off my screen."],
  ["missionClose", "Close that window, the mission control one."],
  ["missionClose", "Exit mission control."],
  ["review", "Let's go over today."],
  ["review", "Let's look back at what I got done today."],
  ["review", "Give me the rundown of today."],
  ["review", "Do my evening wrap-up."],
  ["waiting", "Fill me in on what happened while I was out."],
  ["waiting", "Anything pending for me?"],
  ["waiting", "Got anything held back for me?"],
  ["waiting", "So, what have you been saving for me?"],
  ["left", "Which of my stuff went to the cloud today?"],
  ["left", "Did anything go to Anthropic today?"],
  ["left", "Show me what was uploaded today."],
  ["left", "Give me today's outgoing log."],
  ["check", "Run a diagnostic."],
  ["check", "Any problems with the setup?"],
  ["check", "Are all your parts working?"],
  ["check", "Do a quick health check."],
  ['check', 'Is everything working as it should?'],
];
const MUST_NOT = [
  "I closed all my tabs, finally.",
  "The control panel on the dishwasher is blinking.",
  "Can you go over the abstract with me before lunch?",
  "I'll review the figures once I've had a coffee.",
  "Sum up this paper for me.",
  "Did anything come in the post for me?",
  "Fill me in on what Anna said.",
  "Anything pending on the grant application?",
  "I missed the bus again this morning.",
  "Send Marco the figures when you get a chance.",
  "Which files did I upload to the drive today?",
  "Is the centrifuge working again?",
  "Run a diagnostic on the microscope software.",
  "Are we good to go for the field trip?",
  "Is everything working in my Python script now?",
  "Can you hold all my calls this afternoon?",
  "Put the slides on the big screen.",
  "Mark today as a holiday in the calendar.",
  "Check the oven in ten minutes.",
  "How was the conference in Milan?",
  // everyday sentences near the new words
  'I missed the call.', 'Keep them waiting.', 'Is anything pending on my desk?', 'Fill me in on the budget.', 'Run a diagnostic on the printer.',
  'Any problems with the centrifuge?', 'Do a health check on the server.', 'Let\'s go over the slides today.', 'Give me the rundown of the paper.',
  'What went out in the post today?', 'Did anything go to the printer today?', 'Show me what I uploaded today.', 'Are all your parts in the box?',
  'Back to work on the grant.', 'Are you with me on this one?', 'Look at mission control later.', 'Don\'t close mission control.', 'Mission control away from the window, not closed.',
  'Get the mission control slides off my screen.', 'Which files went to the cloud yesterday?', 'Have you been saving the file?', 'What have you saved for Anna?',
];
for (const [label, said] of SHOULD) assert.equal(act(said), label, said);
for (const said of MUST_NOT) assert.equal(act(said), null, `no action: ${said}`);
assert.equal(act('Have I missed anything while I was out?'), 'waiting', 'H12');
assert.equal(act("I don't need mission control anymore, close it."), null, 'a must-not word, left on purpose');
console.log(`the meaning table, widened (item 3b): passed (${SHOULD.length} taken, ${MUST_NOT.length} no action)`);
