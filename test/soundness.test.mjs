// Soundness suite — required by §17.3 (C-020, strengthened in v1.4 by C-021 and C-022).
//
// Invariant 3: "The original input validates against the emitted JSON Schema."
//   Scope: JSON input, default requiredThreshold (1.0), no sampling. Within that scope it holds
//   strictly — for primitives too, since v1.4 emits every observed kind (C-021).
// Invariant 8 (C-022): every node's counts agree — see checkCounts below.
//
// The validator covers exactly the Draft 2020-12 keywords the §11.1 adapter emits:
// type (string or array), properties, required, items, oneOf. Unknown keywords are ignored,
// as Draft 2020-12 requires. It is dependency-free so the suite stays zero-network.
//
// Regression inputs:
//   NSC-BIBS-2026-12-02-jsonschema-drops-nullable-objects — nullable object / array fields (C-019)
//   nested Rule 3 — a mixed-kind property inside an array of objects collapsed to {type:"null"}
//   widened primitives — [{"a":1},{"a":"x"}] gave {"type":"string"}, rejecting 1 (C-021)
//   uneven null counting — object nodes excluded nulls from occurrences, arrays did not (C-022)
//   root arrays of non-objects — [1,2,3] was wrapped as {_value} records the schema then required (C-023)
import { assert, assertEqual } from './_assert.mjs';
import { BIBSS } from '../src/bibss.mjs';

// ── Minimal Draft 2020-12 validator for the adapter's keyword subset ─────────
function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  return typeof v; // 'string' | 'boolean' | 'object'
}
function typeMatches(v, t) {
  const actual = typeOf(v);
  return actual === t || (t === 'number' && actual === 'integer');
}
/** Returns a list of error strings; empty means valid. */
function validate(schema, v, path = '') {
  if (schema === true || schema === undefined) return [];
  if (schema === false) return [`${path}: false schema`];
  const errs = [];
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some(t => typeMatches(v, t))) {
      errs.push(`${path || '/'}: ${JSON.stringify(v)?.slice(0, 40)} is not of type ${JSON.stringify(schema.type)}`);
      return errs;
    }
  }
  if (typeOf(v) === 'object') {
    for (const k of schema.required ?? []) {
      if (!Object.prototype.hasOwnProperty.call(v, k)) errs.push(`${path}: missing required "${k}"`);
    }
    for (const [k, sub] of Object.entries(schema.properties ?? {})) {
      if (Object.prototype.hasOwnProperty.call(v, k)) errs.push(...validate(sub, v[k], `${path}/${k}`));
    }
  }
  if (Array.isArray(v) && schema.items !== undefined) {
    v.forEach((el, i) => errs.push(...validate(schema.items, el, `${path}/${i}`)));
  }
  if (schema.oneOf !== undefined) {
    const passing = schema.oneOf.filter(s => validate(s, v, path).length === 0).length;
    if (passing !== 1) errs.push(`${path || '/'}: matches ${passing} oneOf branches, want exactly 1`);
  }
  return errs;
}

// The validator itself must reject what it should; otherwise "valid" proves nothing.
{
  assert(validate({ type: 'object' }, null).length === 1, 'validator: null is not an object');
  assert(validate({ type: ['object', 'null'] }, null).length === 0, 'validator: nullable object admits null');
  assert(validate({ type: 'array', items: { type: 'integer' } }, [1, 'x']).length === 1, 'validator: items checked');
  assert(validate({ type: 'object', required: ['a'] }, {}).length === 1, 'validator: required checked');
  assert(validate({ type: 'number' }, 3).length === 0, 'validator: integer is a number');
  assert(validate({ type: 'integer' }, 3.5).length === 1, 'validator: 3.5 is not an integer');
  assert(validate({ type: 'integer' }, true).length === 1, 'validator: true is not an integer');
  assert(validate({ type: 'string' }, 1).length === 1, 'validator: 1 is not a string');
  assert(validate({ oneOf: [{ type: 'integer' }, { type: 'number' }] }, 2).length === 1,
    'validator: oneOf rejects two matching branches');
  assert(validate({ oneOf: [{ type: 'string' }, { type: 'null' }] }, 1).length === 1,
    'validator: oneOf rejects zero matching branches');
}

// ── Invariant 8 (C-022): counts agree on every node ──────────────────────────
/** Returns a list of error strings for one CISM node tree; empty means consistent. */
function checkCounts(node, errs = []) {
  if (node === null) return errs;
  const at = node.id;
  if (!Number.isInteger(node.occurrences) || !Number.isInteger(node.nullCount)) {
    errs.push(`${at}: occurrences/nullCount missing`);
    return errs;
  }
  if (node.nullCount < 0 || node.nullCount > node.occurrences) errs.push(`${at}: nullCount out of range`);
  if (node.nullable !== (node.nullCount > 0)) errs.push(`${at}: nullable ${node.nullable} but nullCount ${node.nullCount}`);
  if (node.kind === 'primitive') {
    const d = node.typeDistribution ?? {};
    if ((d.null ?? 0) !== node.nullCount) errs.push(`${at}: typeDistribution.null ≠ nullCount`);
    const sum = Object.values(d).reduce((a, b) => a + b, 0);
    if (sum !== node.occurrences) errs.push(`${at}: typeDistribution sums to ${sum}, occurrences ${node.occurrences}`);
    // §9.4 (C-025): multilineCount counts string values only.
    if (!Number.isInteger(node.multilineCount) || node.multilineCount < 0 || node.multilineCount > (d.string ?? 0)) {
      errs.push(`${at}: multilineCount ${node.multilineCount} outside 0..${d.string ?? 0}`);
    }
  }
  if (node.kind === 'object') {
    for (const e of node.properties) {
      if (e.totalPopulation !== node.occurrences - node.nullCount) errs.push(`${at}/${e.name}: totalPopulation ≠ non-null objects`);
      if (e.occurrences !== e.target.occurrences) errs.push(`${at}/${e.name}: edge and target occurrences differ`);
      checkCounts(e.target, errs);
    }
  }
  if (node.kind === 'array') checkCounts(node.itemType, errs);
  if (node.kind === 'union') {
    const sum = node.members.reduce((a, m) => a + m.occurrences, 0);
    if (sum + node.nullCount !== node.occurrences) errs.push(`${at}: members + nulls ≠ occurrences`);
    for (const m of node.members) {
      if (m.nullCount !== 0) errs.push(`${m.id}: union member holds nulls`);
      checkCounts(m, errs);
    }
  }
  return errs;
}

function checkSound(json, label) {
  const { cism, diagnostics } = BIBSS.infer(json);
  if (!cism) { assert(false, `soundness ${label}: infer returned no CISM (${diagnostics.map(d => d.code)})`); return null; }
  const schema = BIBSS.project(cism, 'jsonschema');
  const errs = validate(schema, JSON.parse(json));
  assert(errs.length === 0, `soundness ${label}: input fails its own schema — ${errs.slice(0, 3).join('; ')}`);
  const countErrs = checkCounts(cism.root);
  assert(countErrs.length === 0, `counts ${label}: ${countErrs.slice(0, 3).join('; ')}`);
  return { schema, cism };
}

// ── Regression: NSC-BIBS-2026-12-02-jsonschema-drops-nullable-objects (C-019) ─
{
  const r = checkSound('[{"a":{"b":1}},{"a":null}]', 'NSC nullable object');
  assertEqual(r?.schema.items.properties.a,
    { type: ['object', 'null'], properties: { b: { type: 'integer' } }, required: ['b'] },
    'C-019 nullable object maps to type [object, null]');
}
{
  const r = checkSound('[{"a":[1]},{"a":null}]', 'NSC nullable array');
  assertEqual(r?.schema.items.properties.a, { type: ['array', 'null'], items: { type: 'integer' } },
    'C-019 nullable array maps to type [array, null]');
}
{
  // Non-nullable objects and arrays keep the plain string form.
  const r = checkSound('[{"a":{"b":1},"c":[1]}]', 'non-nullable object/array');
  assert(r?.schema.items.properties.a.type === 'object', 'C-019 non-nullable object keeps type "object"');
  assert(r?.schema.items.properties.c.type === 'array', 'C-019 non-nullable array keeps type "array"');
}
checkSound('{"x":{"y":null},"z":[{"w":null},{"w":{"q":[null,[1]]}}]}', 'deep nullable mix');
checkSound('[{"a":[{"b":null}]},{"a":[{"b":{"c":1}}]},{"a":null}]', 'nullable object inside array items');

// ── Regression: nested Rule 3 (mixed composite kinds below an array of objects) ──
{
  const r = checkSound('{"items":[{"v":1},{"v":{"k":1}}]}', 'nested union in array of objects');
  const v = r?.schema.properties.items.items.properties.v;
  assert(Array.isArray(v?.oneOf) && v.oneOf.length === 2, 'nested Rule 3: property v is a 2-member union');
}
checkSound('[{"x":[[1],[{"a":1}]]}]', 'nested union in array of arrays');
checkSound('[{"l":[[1],["x",{"a":[]}]]}]', 'nested union in array of arrays in object');
checkSound('[{"v":[1,{"a":2},null,[true]]},{"v":null}]', 'nullable array of three-kind union');

// ── C-021: a primitive admits every observed kind; the CISM keeps the lattice type ──
{
  const r = checkSound('[{"a":1},{"a":"x"}]', 'integer + string');
  assertEqual(r?.schema.items.properties.a, { type: ['integer', 'string'] }, 'C-021 integer+string → [integer, string]');
  assert(r?.cism.root.properties[0].target.primitiveType === 'string', 'C-021 CISM primitiveType is still the lattice type');
}
{
  const r = checkSound('[{"a":true},{"a":2},{"a":null}]', 'boolean + integer + null');
  assertEqual(r?.schema.items.properties.a, { type: ['boolean', 'integer', 'null'] }, 'C-021 boolean+integer+null');
}
{
  const r = checkSound('[{"a":1},{"a":2.5}]', 'integer + number');
  assertEqual(r?.schema.items.properties.a, { type: 'number' }, 'C-021 integer+number → number (number admits integers)');
}
{
  const r = checkSound('[{"a":[1,"x",true]}]', 'mixed primitive array');
  assertEqual(r?.schema.items.properties.a.items, { type: ['boolean', 'integer', 'string'] }, 'C-021 array items list observed kinds');
}
{
  const r = checkSound('[{"a":[1,{"b":2}]},{"a":["x"]}]', 'mixed primitives inside a union member');
  const member = r?.schema.items.properties.a.items.oneOf[0];
  assertEqual(member, { type: ['integer', 'string'] }, 'C-021 union primitive member lists observed kinds');
}

// ── C-022: occurrences counts nulls for every kind; nullCount says how many ──
{
  const r = checkSound('[{"o":{"k":1},"a":[1]},{"o":null,"a":null},{"o":null,"a":[2]}]', 'null counts');
  const [o, a] = r?.cism.root.properties.map(e => e.target) ?? [];
  assert(o?.occurrences === 3 && o?.nullCount === 2, 'C-022 object: occurrences 3, nullCount 2');
  assert(o?.properties[0].totalPopulation === 1, 'C-022 object: child population is the 1 non-null object');
  assert(a?.occurrences === 3 && a?.nullCount === 1, 'C-022 array: occurrences 3, nullCount 1');
}

// ── C-023: a root array of non-objects is inferred directly, never wrapped ───
// Regression: BIBS-NSC-2026-12-02-root-array-of-values / NSC-BIBS-2026-12-02-root-array-answer
{
  const r = checkSound('[1,2,3]', 'root array of integers');
  assertEqual(r?.schema.items, { type: 'integer' }, 'C-023 [1,2,3] → items integer');
  assert(r?.cism.root.kind === 'primitive' && r?.cism.root.id === '#', 'C-023 root is a primitive node at #');
}
{
  const r = checkSound('[{"a":1},5]', 'root array of object and integer');
  assert(r?.cism.root.kind === 'union' && r?.schema.items.oneOf?.length === 2, 'C-023 mixed root → union');
}
{
  const r = checkSound('[{"_value":"x"},5]', 'real _value key beside a primitive');
  const obj = r?.schema.items.oneOf?.[1];
  assertEqual(obj?.properties?._value, { type: 'string' }, 'C-023 a real _value key is not merged with wrapped values');
}
{
  const r = checkSound('[null,{"a":1}]', 'root array of null and object');
  assert(r?.cism.root.kind === 'object' && r?.cism.root.nullCount === 1, 'C-023 null + object root → nullable object');
}
checkSound('[[1],[2,"x"]]', 'root array of arrays');
checkSound('[null,null]', 'root array of nulls');
checkSound('[true,1,2.5,"s",null,[{}],{"k":[]}]', 'root array of every kind');
{
  const r = BIBSS.infer('5', { format: 'json' });
  const s = r.cism && BIBSS.project(r.cism, 'jsonschema');
  assert(r.cism?.inputSource === 'json-value', 'C-023 scalar root (format json) → inputSource json-value');
  assert(s?.type === 'integer' && validate(s, 5).length === 0, 'C-023 scalar root schema accepts the scalar');
}

// ── Line breaks in string values (C-025, NSC-BIBS-2026-12-02-multivalued-string-cells) ──
{
  const csv = 'Team ID,Team Name,App Codes,Maintainer\n'
    + '1001,Platform Team,"APP1 - Customer Portal\nAPP2 - Billing System\nAPP3 - Reporting Platform",Jane Smith\n'
    + '1002,Operations Team,"APP4 - Inventory System\nAPP5 - Scheduling System",John Doe\n'
    + '1003,Support Team,,Alex Taylor\n';
  const counts = text => {
    const { cism } = BIBSS.infer(text, { format: 'csv' });
    return Object.fromEntries((cism?.root.properties ?? []).map(e => [e.name, e.target.multilineCount]));
  };
  const want = { 'Team ID': 0, 'Team Name': 0, 'App Codes': 2, 'Maintainer': 0 };
  assertEqual(counts(csv), want, 'C-025 NSC multi-line CSV cells: App Codes counts 2 values with a line break');
  assertEqual(counts(csv.replace(/\n/g, '\r\n')), want, 'C-025 the same with CRLF line endings');
  const { cism } = BIBSS.infer(csv, { format: 'csv' });
  const raw = BIBSS.project(cism, 'cism');
  const appCodes = raw.root.properties.find(e => e.name === 'App Codes').target;
  assertEqual(Object.keys(appCodes).slice(-2), ['typeDistribution', 'multilineCount'], 'C-025 multilineCount follows typeDistribution in the raw CISM');
}
{
  const r = checkSound(JSON.stringify([{ s: 'a\nb' }, { s: 'a\r\nb' }, { s: 'a\rb' }, { s: 'ab' }, { s: 5 }, { s: null }]), 'strings with line breaks');
  const s = r?.cism.root.properties[0].target;
  assert(s?.multilineCount === 3, `C-025 LF, CRLF and CR each count once (got ${s?.multilineCount})`);
}
{
  const r = checkSound(JSON.stringify([{ a: ['x\ny', 'z', 1] }, { a: [{ b: 'p\nq' }] }]), 'line breaks in array items');
  const items = r?.cism.root.properties[0].target.itemType;
  assert(items?.kind === 'union', 'C-025 array items form a union');
  assert(items?.members[0].multilineCount === 1, 'C-025 union primitive member counts its own string values');
  const b = items?.members[1].properties[0].target;
  assert(b?.multilineCount === 1, 'C-025 a string inside a union object member is counted');
}
{
  const r = checkSound('[{"n":1},{"n":2.5},{"n":true}]', 'no strings');
  assert(r?.cism.root.properties[0].target.multilineCount === 0, 'C-025 a node without strings reports 0');
}

// ── Sampling travels with the serialized CISM (C-024) ────────────────────────
{
  const csv = 'id,name\n' + Array.from({ length: 3840 }, (_, i) => `${i},n${i}`).join('\n') + '\n';
  const { cism, diagnostics } = BIBSS.infer(csv, { format: 'csv' });
  assert(cism?.root.occurrences === 2000, `C-024 3840 records, sampleSize 2000 → 2000 inferred from (got ${cism?.root.occurrences})`);
  assertEqual(cism?.sampling, { applied: true, inputSize: 3840, sampleSize: 2000, strategy: 'strided' }, 'C-024 sampling reports both counts');
  const raw = BIBSS.project(cism, 'cism');
  assertEqual(raw.sampling, cism.sampling, 'C-024 the cism adapter emits sampling');
  assertEqual(Object.keys(raw), ['version', 'generatedAt', 'config', 'sampling', 'inputSource', 'inputHash', 'csv', 'root'], 'C-024, C-027, C-028 raw CISM key order');
  const d = diagnostics.find(x => x.code === 'BIBSS-002');
  assert(d?.message === 'Sampling applied: 3840 records reduced to 2000', `C-024 diagnostic names the count kept (got ${d?.message})`);
  const small = BIBSS.project(BIBSS.infer('[{"a":1},{"a":2}]').cism, 'cism');
  assertEqual(small.sampling, { applied: false, inputSize: 2, sampleSize: 2 }, 'C-024 unsampled input still carries its count');
}

// ── Seeded random corpus (deterministic: mulberry32) ─────────────────────────
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randomValue(rnd, depth) {
  const r = rnd();
  if (depth <= 0 || r < 0.45) {
    const p = rnd();
    if (p < 0.2) return null;
    if (p < 0.35) return rnd() < 0.5;
    if (p < 0.55) return Math.floor(rnd() * 100) - 50;
    if (p < 0.7) return Math.round(rnd() * 1000) / 10;
    return ['', 'a', 'b c', '0', 'true', 'x' + String.fromCharCode(10) + 'y'][Math.floor(rnd() * 6)];
  }
  if (r < 0.75) {
    const o = {};
    const n = Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) o[['a', 'b', 'c', 'd/e', 'f~g'][Math.floor(rnd() * 5)]] = randomValue(rnd, depth - 1);
    return o;
  }
  const n = Math.floor(rnd() * 4);
  return Array.from({ length: n }, () => randomValue(rnd, depth - 1));
}
{
  let unsound = 0, miscounted = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const rnd = mulberry32(seed);
    const records = Array.from({ length: 1 + Math.floor(rnd() * 8) }, () => {
      const o = {};
      for (const k of ['p', 'q', 'r']) if (rnd() < 0.8) o[k] = randomValue(rnd, 4);
      return o;
    });
    const json = JSON.stringify(records);
    const { cism } = BIBSS.infer(json);
    const errs = cism ? validate(BIBSS.project(cism, 'jsonschema'), records) : ['no CISM'];
    const countErrs = cism ? checkCounts(cism.root) : [];
    if (errs.length && ++unsound <= 3) {
      assert(false, `soundness seed ${seed}: ${errs.slice(0, 2).join('; ')} — input ${json.slice(0, 120)}`);
    }
    if (countErrs.length && ++miscounted <= 3) {
      assert(false, `counts seed ${seed}: ${countErrs.slice(0, 2).join('; ')} — input ${json.slice(0, 120)}`);
    }
  }
  assert(unsound === 0, `soundness corpus: ${unsound} of 300 seeded inputs fail their own schema`);
  assert(miscounted === 0, `counts corpus: ${miscounted} of 300 seeded inputs have inconsistent counts`);
}
// Root arrays of any values (C-023): seeds 301–450 put random values, not records, at the root.
{
  let unsound = 0, miscounted = 0, nonRecordRoots = 0;
  for (let seed = 301; seed <= 450; seed++) {
    const rnd = mulberry32(seed);
    const values = Array.from({ length: 1 + Math.floor(rnd() * 8) }, () => randomValue(rnd, 3));
    if (!values.every(v => v !== null && typeof v === 'object' && !Array.isArray(v))) nonRecordRoots++;
    const json = JSON.stringify(values);
    const { cism } = BIBSS.infer(json);
    const errs = cism ? validate(BIBSS.project(cism, 'jsonschema'), values) : ['no CISM'];
    const countErrs = cism ? checkCounts(cism.root) : [];
    if (errs.length && ++unsound <= 3) assert(false, `root soundness seed ${seed}: ${errs.slice(0, 2).join('; ')} — input ${json.slice(0, 120)}`);
    if (countErrs.length && ++miscounted <= 3) assert(false, `root counts seed ${seed}: ${countErrs.slice(0, 2).join('; ')} — input ${json.slice(0, 120)}`);
  }
  assert(unsound === 0, `root-values corpus: ${unsound} of 150 seeded inputs fail their own schema`);
  assert(miscounted === 0, `root-values corpus: ${miscounted} of 150 seeded inputs have inconsistent counts`);
  assert(nonRecordRoots >= 100, `root-values corpus: only ${nonRecordRoots} of 150 roots hold non-objects`);
}
