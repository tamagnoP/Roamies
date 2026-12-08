// Venice's tools, a proposal (2026-12-09), for the bench only (both.mjs, TOOLS=actions): the local route's 14, and the
// six that code answers alone on Claude's route (the catalogue's byCode "alone", but show_matrix, which is never the
// model's, and open_mission_control, which open naming it already is). Each takes no arguments and ends the request:
// code does it, as when the meaning table catches the phrase, and nothing goes back to Venice. The app doesn't use
// them; they are built only with the owner's yes.
const act = (name, description) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties: {}, required: [] } } });
export const ACTION_TOOLS = [
  act('whats_waiting', 'What is waiting for him: what came in while he was away or busy, held back until he asks.'),
  act('self_check', 'Check that Roamies is working as it should: its settings, its helpers and its sign-in.'),
  act('review_day', 'The review of his day: what was done, what is still open.'),
  act('what_left', 'What left the Mac today: what was sent to which AI provider.'),
  act('stand_down', 'Stop everything at once and say nothing unasked, when he says stand down.'),
  act('close_mission_control', 'Close Mission Control.'),
];
