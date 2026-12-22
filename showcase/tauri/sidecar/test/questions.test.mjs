// BROKEN M11: every tool the app has gets a question worded for him when it is shown for a yes: never "Run <tool>?",
// never a tool's name, never a to-do's id, never a full stop inside the quotation marks.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { changeQuestion } from '../checks.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime();
const dir = new URL('..', import.meta.url);
const names = new Set();
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.mjs'))) {
  const s = fs.readFileSync(new URL(f, dir), 'utf8');
  for (const m of s.matchAll(/name: '([a-z][a-z_]*)',?\s*(?:\n\s*)?(?:label: [^\n]*\n\s*)?description:/g)) names.add(m[1]);
  for (const m of s.matchAll(/fn\('([a-z_]+)'/g)) names.add(m[1]);
}
assert.ok(names.size >= 50, `the app's tools, read from the source (${names.size})`);
for (const n of ['link_note', 'edit_note', 'change_task', 'add_to_project', 'set_priority', 'open', 'write_note']) assert.ok(names.has(n), n);

const ARGS = { title: 'Lab meeting', task: 'k3f9', todo: 'k3f9', id: 'k3f9', text: 'Book the confocal.', project: 'Thesis', tag: 'Urgent', content: 'Bring the slides.', target: 'Zotero', query: 'confocal', name: 'data loader', path: '~/Projects/thesis/notes.md', dir: '~/Projects', date: 'friday', command: 'ls', prompt: 'Tidy the README.', mode: 'read', changes: [{ find: 'slides', replace: 'poster' }], urgent: true, important: false, items: [{ todo: 'k3f9' }], proposals: [{ todo: 'k3f9', urgent: true, important: true }], steps: [{ do: 'click_text', text: 'OK' }] };
const fallback = changeQuestion({ tool: 'no_such_tool', args: {}, now: NOW });
assert.doesNotMatch(fallback, /^Run |no_such_tool/, 'a tool with no question of its own: still no tool\'s name');
for (const tool of names) {
  for (const args of [ARGS, {}]) {
    const q = changeQuestion({ tool, args, title: args === ARGS ? 'Budget review' : '', now: NOW });
    assert.notEqual(q, fallback, `${tool}: a question of its own`);
    assert.doesNotMatch(q, /^Run /, `${tool}: ${q}`);
    assert.ok(!q.includes(tool) && !/\b[a-z]+_[a-z_]+\b/.test(q), `${tool}: no tool's name (${q})`);
    assert.doesNotMatch(q, /\bk3f9\b/, `${tool}: no to-do's id (${q})`);
    assert.doesNotMatch(q, /[.!]"/, `${tool}: no full stop inside the quotation marks (${q})`);
    assert.match(q, /^\p{Lu}[^\n]*\?$/u, `${tool}: one question (${q})`);
  }
}

const Q = (tool, args, title = '') => changeQuestion({ tool, args, title, now: NOW });
assert.equal(Q('link_note', { title: 'Lab meeting', task: 't5' }, 'Thesis chapter 2'), 'Link the note "Lab meeting" to "Thesis chapter 2"?');
assert.equal(Q('link_note', { title: 'Lab meeting', task: 't5' }), 'Link the note "Lab meeting" to the to-do?');
assert.equal(Q('write_note', { title: 'Centrifuge booking', content: 'the centrifuge is booked for Thursday.' }), 'Save the note "Centrifuge booking": "the centrifuge is booked for Thursday"?');
assert.equal(Q('edit_note', { title: 'Lab meeting', changes: [{ find: 'slides', replace: 'poster' }] }), 'Change "slides" to "poster" in the note "Lab meeting"?');
assert.equal(Q('change_task', { todo: 'k3f9', tag: 'Urgent' }, 'Budget review'), 'Tag "Budget review" Urgent?');
assert.equal(Q('change_task', { todo: 'k3f9', tag: 'Urgent', off: true }, 'Budget review'), 'Take the tag Urgent off "Budget review"?');
assert.equal(Q('change_task', { todo: 'k3f9', project: 'Thesis' }, 'Budget review'), 'Put "Budget review" in the project Thesis?');
assert.equal(Q('add_to_project', { project: 'Thesis', text: 'Book the confocal.' }), 'Add the to-do "Book the confocal" to the project Thesis?');
assert.equal(Q('set_priority', { todo: 'k3f9', urgent: true, important: false }, 'Budget review'), 'Mark "Budget review" as urgent and not important?');
assert.equal(Q('unschedule_block', { todo: 'k3f9' }), 'Take the block for the to-do off the calendar?', 'no title known: never the id');
console.log('questions ok');
