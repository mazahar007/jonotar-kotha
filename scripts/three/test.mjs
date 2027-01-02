// node --experimental-strip-types scripts/three/test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, n) => n(/^\.\//.test(s) && !/\.\w+$/.test(s) ? `${s}.ts` : s, c) });
const { cleanGroup, donorsFor } = await import('../../lib/blood.ts');

// লোহিত রক্তকণিকার প্রচলিত ABO/Rh ছক, পুরোটা
const table = {
  'O−': ['O−'], 'O+': ['O−', 'O+'], 'A−': ['A−', 'O−'], 'A+': ['A−', 'A+', 'O−', 'O+'], 'B−': ['B−', 'O−'], 'B+': ['B−', 'B+', 'O−', 'O+'],
  'AB−': ['A−', 'B−', 'O−', 'AB−'], 'AB+': ['A+', 'A−', 'B+', 'B−', 'O+', 'O−', 'AB+', 'AB−'],
};
for (const [need, ok] of Object.entries(table)) {
  assert.deepEqual([...donorsFor(need)].sort(), [...ok].sort(), need);
  assert.equal(donorsFor(need)[0], need);
}
for (const [raw, g] of [['B+', 'B+'], ['b +ve', 'B+'], ['O-', 'O−'], ['O−', 'O−'], ['ab-ve', 'AB−'], ['A পজিটিভ', 'A+'], ['A negative', 'A−'], ['', null], ['জানি না', null]]) assert.equal(cleanGroup(raw), g, raw);

const read = (f) => JSON.parse(readFileSync(new URL(`../../lib/three/${f}`, import.meta.url)));
const ds = read('districts.json');
const m = read('health-map.json');
assert.equal(ds.length, 64);
assert.ok(ds.every((d) => m[d.sid]?.length === 5 && m[d.sid][1] <= m[d.sid][0] && m[d.sid][2] <= m[d.sid][1]));
console.log('ok');
