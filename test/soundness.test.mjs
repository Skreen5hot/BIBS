// Soundness suite — §17.3 invariant 3, required since v1.3.2 (C-019):
// "The original input validates against the emitted JSON Schema."
//
// Scope of the invariant: JSON input, default requiredThreshold (1.0), and no sampling.
// (With a threshold below 1.0, or with sampling, a sound over-approximation is not promised.)
//
// Known gap (§22.6): the §8.3 lattice widens mixed primitives (boolean+integer → integer,
// number+string → string), and JSON Schema's "integer"/"string" then reject the narrower values.
// So invariant 3 holds STRUCTURALLY (objects, arrays, unions, nullability, required), checked
// strictly below, and holds for primitives only up to widening — the corpus runs the validator in
// "lattice" mode, where a primitive value also matches any wider primitive type, and separately
// counts the strict failures so the gap stays visible.
//
// The validator below covers exactly the Draft 2020-12 keywords the §11.1 adapter emits:
// type (string or array), properties, required, items, oneOf. Unknown keywords are ignored,
// as Draft 2020-12 requires. It is dependency-free so the suite stays zero-network.
//
// Regression inputs:
//   NSC-BIBS-2026-12-02-jsonschema-drops-nullable-objects — nullable object / array fields
//   nested Rule 3 — a mixed-kind property inside an array of objects collapsed to {type:"null"}
import { assert, assertEqual } from './_assert.mjs';
import { BIBSS } from '../src/bibss.mjs';

// ── Minimal Draft 2020-12 validator for the adapter's keyword subset ─────────
function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  return typeof v; // 'string' | 'boolean' | 'object'
}
const RANK = { boolean: 1, integer: 2, number: 3, string: 4 };
function typeMatches(v, t, lattice) {
  const actual = typeOf(v);
  if (actual === t || (t === 'number' && actual === 'integer')) return true;
  // lattice mode: a primitive value matches any primitive type the §8.3 lattice widens it to
  return Boolean(lattice && RANK[actual] && RANK[t] && RANK[actual] < RANK[t]);
}
/** Returns a list of error strings; empty means valid. */
function validate(schema, v, path = '', lattice = false) {
  if (schema === true || schema === undefined) return [];
  if (schema === false) return [`${path}: false schema`];
  const errs = [];
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some(t => typeMatches(v, t, lattice))) {
      errs.push(`${path || '/'}: ${JSON.stringify(v)?.slice(0, 40)} is not of type ${JSON.stringify(schema.type)}`);
      return errs;
    }
  }
  if (typeOf(v) === 'object') {
    for (const k of schema.required ?? []) {
      if (!Object.prototype.hasOwnProperty.call(v, k)) errs.push(`${path}: missing required "${k}"`);
    }
    for (const [k, sub] of Object.entries(schema.properties ?? {})) {
      if (Object.prototype.hasOwnProperty.call(v, k)) errs.push(...validate(sub, v[k], `${path}/${k}`, lattice));
    }
  }
  if (Array.isArray(v) && schema.items !== undefined) {
    v.forEach((el, i) => errs.push(...validate(schema.items, el, `${path}/${i}`, lattice)));
  }
  if (schema.oneOf !== undefined) {
    const passing = schema.oneOf.filter(s => validate(s, v, path, lattice).length === 0).length;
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
  assert(validate({ oneOf: [{ type: 'integer' }, { type: 'number' }] }, 2).length === 1,
    'validator: oneOf rejects two matching branches');
  assert(validate({ oneOf: [{ type: 'string' }, { type: 'null' }] }, 1).length === 1,
    'validator: oneOf rejects zero matching branches');
  assert(validate({ type: 'integer' }, true, '', true).length === 0, 'validator lattice: boolean widens to integer');
  assert(validate({ type: 'boolean' }, 1, '', true).length === 1, 'validator lattice: integer does not narrow to boolean');
  assert(validate({ type: 'string' }, null, '', true).length === 1, 'validator lattice: null is never widened');
  assert(validate({ type: 'string' }, {}, '', true).length === 1, 'validator lattice: objects are never widened');
}

function checkSound(json, label) {
  const { cism, diagnostics } = BIBSS.infer(json);
  if (!cism) { assert(false, `soundness ${label}: infer returned no CISM (${diagnostics.map(d => d.code)})`); return null; }
  const schema = BIBSS.project(cism, 'jsonschema');
  const errs = validate(schema, JSON.parse(json));
  assert(errs.length === 0, `soundness ${label}: input fails its own schema — ${errs.slice(0, 3).join('; ')}`);
  return schema;
}

// ── Regression: NSC-BIBS-2026-12-02-jsonschema-drops-nullable-objects ────────
{
  const s = checkSound('[{"a":{"b":1}},{"a":null}]', 'NSC nullable object');
  assertEqual(s?.items.properties.a,
    { type: ['object', 'null'], properties: { b: { type: 'integer' } }, required: ['b'] },
    'C-019 nullable object maps to type [object, null]');
}
{
  const s = checkSound('[{"a":[1]},{"a":null}]', 'NSC nullable array');
  assertEqual(s?.items.properties.a, { type: ['array', 'null'], items: { type: 'integer' } },
    'C-019 nullable array maps to type [array, null]');
}
{
  // Non-nullable objects and arrays keep the plain string form (byte-identical to v1.3.1).
  const s = checkSound('[{"a":{"b":1},"c":[1]}]', 'non-nullable object/array');
  assert(s?.items.properties.a.type === 'object', 'C-019 non-nullable object keeps type "object"');
  assert(s?.items.properties.c.type === 'array', 'C-019 non-nullable array keeps type "array"');
}
checkSound('{"x":{"y":null},"z":[{"w":null},{"w":{"q":[null,[1]]}}]}', 'deep nullable mix');
checkSound('[{"a":[{"b":null}]},{"a":[{"b":{"c":1}}]},{"a":null}]', 'nullable object inside array items');

// ── Regression: nested Rule 3 (mixed composite kinds below an array of objects) ──
{
  const s = checkSound('{"items":[{"v":1},{"v":{"k":1}}]}', 'nested union in array of objects');
  const v = s?.properties.items.items.properties.v;
  assert(Array.isArray(v?.oneOf) && v.oneOf.length === 2, 'nested Rule 3: property v is a 2-member union');
}
checkSound('[{"x":[[1],[{"a":1}]]}]', 'nested union in array of arrays');
checkSound('[{"l":[["w"],["x",{"a":[]}]]}]', 'nested union in array of arrays in object');
checkSound('[{"v":[1,{"a":2},null,[true]]},{"v":null}]', 'nullable array of three-kind union');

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
    return ['', 'a', 'b c', '0', 'true'][Math.floor(rnd() * 5)];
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
  let failures = 0, strictFailures = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const rnd = mulberry32(seed);
    const records = Array.from({ length: 1 + Math.floor(rnd() * 8) }, () => {
      const o = {};
      for (const k of ['p', 'q', 'r']) if (rnd() < 0.8) o[k] = randomValue(rnd, 4);
      return o;
    });
    const json = JSON.stringify(records);
    const { cism } = BIBSS.infer(json);
    const schema = cism ? BIBSS.project(cism, 'jsonschema') : null;
    const errs = schema ? validate(schema, records, '', true) : ['no CISM'];
    if (schema && validate(schema, records).length) strictFailures++;
    if (errs.length) {
      failures++;
      if (failures <= 3) assert(false, `soundness seed ${seed}: ${errs.slice(0, 2).join('; ')} — input ${json.slice(0, 120)}`);
    }
  }
  assert(failures === 0, `soundness corpus: ${failures} of 300 seeded inputs fail their own schema (beyond widening)`);
  // The §22.6 gap, pinned so a change to it is noticed: every strict failure is a widening one,
  // and the generator mixes primitives often enough that most inputs hit it.
  assert(strictFailures > 0, 'soundness corpus: the corpus exercises primitive widening');
}
