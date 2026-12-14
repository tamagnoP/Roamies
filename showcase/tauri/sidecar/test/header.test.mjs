// Round 4, E4 (the owner, 2026-12-14): the header on every note Roamies writes (header.mjs).
import assert from 'node:assert/strict';
import { ABOUT_CHARS, FIELDS, KINDS, cleanAbout, cleanKind, cleanTags, firstLine, headerMatch, headerText, linksIn, splitHeader, withLinks } from '../header.mjs';

// The seven kinds he named, and nothing else; the field order is fixed.
assert.deepEqual([...KINDS], ['note', 'meeting', 'idea', 'reading', 'log', 'decision', 'experiment']);
assert.deepEqual([...FIELDS], ['kind', 'created', 'about', 'tags', 'task', 'project', 'day', 'links', 'private', 'source']);
assert.equal(cleanKind('Meeting'), 'meeting'); assert.equal(cleanKind(' EXPERIMENT '), 'experiment');
for (const bad of ['minutes', '', null, 'note and more', 42]) assert.equal(cleanKind(bad), null, String(bad));

// about: one line, 120 characters at most, nothing invented by code.
assert.equal(cleanAbout('  the freezer alarm\n going off  '), 'the freezer alarm going off');
assert.equal(cleanAbout('x'.repeat(200)).length, ABOUT_CHARS);
assert.equal(cleanAbout('   '), null); assert.equal(cleanAbout(null), null);
assert.equal(firstLine('# Freezer\n\nThe alarm went off at six.'), '# Freezer');
assert.equal(firstLine('\n\n   \nThe alarm went off at six.\nMore.'), 'The alarm went off at six.');
assert.equal(firstLine('y'.repeat(300)).length, ABOUT_CHARS);
assert.equal(firstLine('  '), null);

// tags: five at most, one or two plain words each, lower case, no repeats; anything else is dropped, not the note.
assert.deepEqual(cleanTags(['Freezer', 'lab Bench', 'freezer']), ['freezer', 'lab bench']);
assert.deepEqual(cleanTags('freezer, lab; -4C'), ['freezer', 'lab', '4c']);
assert.deepEqual(cleanTags(['a', 'b', 'c', 'd', 'e', 'f']), ['a', 'b', 'c', 'd', 'e']);
assert.equal(cleanTags(['three plain words']), null); assert.equal(cleanTags([]), null); assert.equal(cleanTags('***'), null);

// The block: the fields that have something, in order; nothing empty is ever written.
assert.equal(headerText({ kind: 'meeting', created: '2026-11-25 14:05', about: 'the lab meeting', tags: ['lab'], task: '[[Tasks/Thesis chapter 2]]', project: '[[Projects/Thesis]]', day: '[[Daily/2026-11-25]]', links: ['[[Confocal booking]]'], private: true, source: 'voice' }),
  '---\nkind: meeting\ncreated: 2026-11-25 14:05\nabout: the lab meeting\ntags: [lab]\ntask: "[[Tasks/Thesis chapter 2]]"\nproject: "[[Projects/Thesis]]"\nday: "[[Daily/2026-11-25]]"\nlinks: ["[[Confocal booking]]"]\nprivate: true\nsource: voice\n---\n');
assert.equal(headerText({ created: '2026-11-25 14:05', about: 'x', tags: [], links: [], kind: null, private: false }), '---\ncreated: 2026-11-25 14:05\nabout: x\n---\n');
assert.equal(headerText({ created: '2026-11-25 14:05', about: 'a: b #c' }), '---\ncreated: 2026-11-25 14:05\nabout: "a: b #c"\n---\n');

// Reading one back: the first block only, and the body apart from it.
const note = '---\nkind: idea\ncreated: 2026-11-25 14:05\nabout: the freezer alarm\ntags: [freezer, lab]\nlinks: ["[[Confocal booking]]"]\nprivate: true\n---\n\nThe alarm went off at six.\n---\nnot a header\n';
const s = splitHeader(note);
assert.deepEqual(s.fields, { kind: 'idea', created: '2026-11-25 14:05', about: 'the freezer alarm', tags: ['freezer', 'lab'], links: ['[[Confocal booking]]'], private: true });
assert.equal(s.body, '\nThe alarm went off at six.\n---\nnot a header\n');
assert.equal(s.block, '---\nkind: idea\ncreated: 2026-11-25 14:05\nabout: the freezer alarm\ntags: [freezer, lab]\nlinks: ["[[Confocal booking]]"]\nprivate: true\n---\n');
for (const plain of ['No header here.\n', '', '--\nkind: note\n--\n', '---\nkind: note\n']) {
  const r = splitHeader(plain);
  assert.equal(r.block, null); assert.deepEqual(r.fields, {}); assert.equal(r.body, plain);
}

// The links in a note's text, as written, in order, without repeats; the header's own are not counted twice.
assert.deepEqual(linksIn('See [[Random forest features]] and [[Papers/Stringer 2021|Stringer]].\nAgain [[Random forest features]].'), ['[[Random forest features]]', '[[Papers/Stringer 2021]]']);
assert.deepEqual(linksIn('nothing here'), []);

// An append refreshes links and nothing else (the owner, 2026-12-14).
const after = withLinks(`${note}\n## later\n\nSee [[Random forest features]].\n`);
assert.ok(after.startsWith('---\nkind: idea\ncreated: 2026-11-25 14:05\nabout: the freezer alarm\ntags: [freezer, lab]\n'), 'the other fields stay as written');
assert.ok(after.includes('links: ["[[Confocal booking]]", "[[Random forest features]]"]\nprivate: true\n'), after.split('\n---\n')[0]);
assert.equal(withLinks('No header here.\n'), 'No header here.\n', 'a note without a header is left alone');
assert.equal(withLinks(headerText({ created: 'x' })), headerText({ created: 'x' }), 'no links: no field');

// What a search asks of a header: which of the words it answers (title counts too).
assert.deepEqual(headerMatch({ about: 'the freezer alarm', tags: ['lab'], kind: 'idea' }, 'Freezer check', ['freezer', 'lab']), ['freezer', 'lab']);
assert.deepEqual(headerMatch({ about: 'the freezer alarm' }, 'Freezer check', ['antibody']), []);
assert.deepEqual(headerMatch({ project: '[[Projects/Thesis]]' }, 'Chapter', ['thesis']), ['thesis']);
assert.deepEqual(headerMatch({}, 'Stringer 2021', ['stringer']), ['stringer']);

console.log('the note header tests: passed');
