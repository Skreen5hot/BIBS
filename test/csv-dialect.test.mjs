// CSV dialect and serialized source — §6.1, §7.1, §9.1, §9.3, §12.1, §13
// C-027 (delimiter recorded, BIBSS-010, delimiter option), C-028 (inputSource and inputHash
// serialized), C-029 (header row read by BIBSS; renamed headers reported as BIBSS-006).
// Requested in NSC-BIBS-2026-12-02-csv-delimiter-and-serialized-source.
import { assert, assertEqual } from './_assert.mjs';
import { BIBSS } from '../src/bibss.mjs';

function run(text, config = {}) {
  const { cism, diagnostics } = BIBSS.infer(text, { format: 'csv', ...config });
  const raw = cism ? BIBSS.project(cism, 'cism') : null;
  return {
    cism, raw, diagnostics,
    codes: diagnostics.map(d => d.code),
    columns: raw ? raw.root.properties.map(e => e.name) : null,
  };
}

// ── C-027: the delimiter used is recorded (NSC's table) ──────────────────────
for (const [label, text, delim] of [
  ['comma', 'a,b\n1,2', ','],
  ['semicolon', 'a;b\n1;2', ';'],
  ['tab', 'a\tb\n1\t2', '\t'],
  ['pipe', 'a|b\n1|2', '|'],
]) {
  const r = run(text);
  assertEqual(r.raw?.csv, { delimiter: delim, delimiterSource: 'detected', quoteChar: '"', renamedHeaders: [] },
    `C-027 ${label}: csv block`);
  assertEqual(r.columns, ['a', 'b'], `C-027 ${label}: columns`);
  assertEqual(r.codes, [], `C-027 ${label}: no diagnostics`);
}

// ── C-027: a delimiter that was not detected is marked, and BIBSS-010 is reported ──
{
  const r = run('a^b\n1^2');
  assert(r.raw?.csv.delimiterSource === 'fallback' && r.raw?.csv.delimiter === ',', 'C-027 ^: fallback to comma is marked');
  assertEqual(r.codes, ['BIBSS-010'], 'C-027 ^: BIBSS-010 reported');
  assert(r.diagnostics[0]?.level === 'warning', 'C-027 BIBSS-010 is a warning');
}
{
  const r = run('a\n1\n2');
  assert(r.raw?.csv.delimiterSource === 'fallback', 'C-027 a one-column file also has no detected delimiter');
  assertEqual(r.columns, ['a'], 'C-027 one-column file still reads its column');
}

// ── C-027: the delimiter option skips detection ──────────────────────────────
{
  const euro = 'a;b\n1,5;2,5\n3,5;4,5';
  const guessed = run(euro);
  assert(guessed.raw?.csv.delimiter === ',' && guessed.raw?.csv.delimiterSource === 'detected',
    'C-027 semicolons with decimal commas: detection guesses comma');
  assertEqual(guessed.codes, ['BIBSS-003', 'BIBSS-003'], 'C-027 the wrong guess shows as BIBSS-003');
  const set = run(euro, { delimiter: ';' });
  assertEqual(set.raw?.csv, { delimiter: ';', delimiterSource: 'configured', quoteChar: '"', renamedHeaders: [] },
    'C-027 delimiter ";" is configured');
  assertEqual(set.columns, ['a', 'b'], 'C-027 delimiter ";" reads two columns');
  assertEqual(set.codes, [], 'C-027 delimiter ";": no diagnostics');
  assert(set.raw?.config.delimiter === ';', 'C-027 the option is kept in config');
}
{
  const r = run('a^b\n1^2', { delimiter: '^' });
  assertEqual(r.columns, ['a', 'b'], 'C-027 delimiter "^" reads two columns');
  assertEqual(r.codes, [], 'C-027 configured delimiter: no BIBSS-010');
}
for (const bad of ['', '"', '\n', 'a\r', 5]) {
  const r = run('a,b\n1,2', { delimiter: bad });
  assert(r.cism === null && r.codes.join() === 'BIBSS-005', `C-027 invalid delimiter ${JSON.stringify(bad)} → BIBSS-005, no CISM`);
}
{
  const r = BIBSS.infer('[{"a":1}]', { delimiter: ';' });
  assert(r.cism !== null && r.cism.csv === undefined, 'C-027 the delimiter option does not affect JSON input');
}

// ── C-029: renamed headers are reported ──────────────────────────────────────
for (const [label, text, columns, renamed] of [
  ['a,a,b', 'a,a,b\n1,2,3', ['a', 'a_1', 'b'], [{ column: 1, header: 'a', name: 'a_1' }]],
  ['equal after trimming', ' a,a ,b\n1,2,3', ['a', 'a_1', 'b'], [{ column: 1, header: 'a', name: 'a_1' }]],
  ['suffix already taken', 'a,a_1,a\n1,2,3', ['a', 'a_1', 'a_1_1'], [{ column: 2, header: 'a', name: 'a_1_1' }]],
  ['leading blank lines', '\n\na,a\n1,2', ['a', 'a_1'], [{ column: 1, header: 'a', name: 'a_1' }]],
  ['quoted duplicates with commas', '"x,y","x,y"\n1,2', ['x,y', 'x,y_1'], [{ column: 1, header: 'x,y', name: 'x,y_1' }]],
  ['quoted and bare', '"a",a\n1,2', ['a', 'a_1'], [{ column: 1, header: 'a', name: 'a_1' }]],
]) {
  const r = run(text);
  assertEqual(r.columns, columns, `C-029 ${label}: columns`);
  assertEqual(r.raw?.csv.renamedHeaders, renamed, `C-029 ${label}: renamedHeaders`);
  assertEqual(r.codes, renamed.map(() => 'BIBSS-006'), `C-029 ${label}: one BIBSS-006 per rename`);
  const values = r.raw ? r.raw.root.properties.map(e => e.target.occurrences) : [];
  assert(values.every(n => n === 1), `C-029 ${label}: every column keeps its value`);
}
{
  const r = run('a,b\n1,2');
  assertEqual(r.raw?.csv.renamedHeaders, [], 'C-029 no duplicates: renamedHeaders is empty');
}

// ── C-028: inputSource and inputHash travel with the serialized CISM ─────────
for (const [text, config, source] of [
  ['a,b\n1,2', {}, 'csv'],
  ['[{"a":1}]', {}, 'json-array'],
  ['{"a":1}', {}, 'json-object'],
  ['5', { format: 'json' }, 'json-value'],
]) {
  const { cism } = BIBSS.infer(text, config);
  const raw = BIBSS.project(cism, 'cism');
  const schema = BIBSS.project(cism, 'jsonschema');
  assert(raw.inputSource === source, `C-028 ${JSON.stringify(text)}: inputSource ${source}`);
  assert(/^[0-9a-f]{64}$/.test(raw.inputHash) && schema.$id === `urn:bibss:inferred:${raw.inputHash}`,
    `C-028 ${JSON.stringify(text)}: inputHash matches the JSON Schema $id`);
  assert((raw.csv !== undefined) === (source === 'csv'), `C-027 ${JSON.stringify(text)}: csv block only for CSV input`);
}
