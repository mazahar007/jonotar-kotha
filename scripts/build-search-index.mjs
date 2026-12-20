// Pre-computes the "sound skeleton" (lib/search-match.ts → skeleton()) of every row of the two big data files,
// so the server does not have to compute 26,000 + 3,900 skeletons when a fresh instance starts.
//   node scripts/build-search-index.mjs          → rewrites data/*-index.json
//   node scripts/build-search-index.mjs --check  → exits 1 when an index is out of date (run it in CI / before deploy)
import fs from 'node:fs';
import { skeleton } from '../lib/search-match.ts';

const check = process.argv.includes('--check');
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const write = (f, v) => fs.writeFileSync(new URL(`../data/${f}`, import.meta.url), JSON.stringify(v));

// the exact text the search looks at — keep in step with rows() in lib/test-prices.ts and lib/pharmacy-list.ts
const T = read('test-prices.json');
const testHay = T.rows.map(([f, name, , , , , common]) => `${name} • ${common} • ${T.facilities[f].name}`.toLowerCase());
const P = read('pharmacies.json');
const pharmHay = P.rows.map(([name, alt, , chain, , upazila, union, address]) => `${name} • ${alt} • ${chain} • ${upazila} • ${union} • ${address}`.toLowerCase());

const key = (r) => (r[6] || r[1]).toLowerCase();
const order = T.rows.map((_, i) => i).sort((a, b) => (key(T.rows[a]) < key(T.rows[b]) ? -1 : key(T.rows[a]) > key(T.rows[b]) ? 1 : T.rows[a][3] - T.rows[b][3] || a - b));

const out = {
  // small, read on every cold start: the list order (so no sort is ever needed)
  'test-prices-order.json': { n: T.rows.length, collected: T.collected, order },
  // big, read only when someone first SEARCHES (dynamic import)
  'test-prices-index.json': { n: T.rows.length, collected: T.collected, sk: testHay.map((h) => skeleton(h)) },
  'pharmacies-index.json': { n: P.rows.length, collected: P.collected, sk: pharmHay.map((h) => skeleton(h)) },
};
let stale = false;
for (const [f, v] of Object.entries(out)) {
  if (check) {
    let cur = null;
    try {
      cur = JSON.stringify(read(f));
    } catch {
      /* missing */
    }
    if (cur !== JSON.stringify(v)) {
      console.error(`✗ data/${f} is out of date — run: node scripts/build-search-index.mjs`);
      stale = true;
    } else console.log(`✓ data/${f}`);
  } else {
    write(f, v);
    console.log(`wrote data/${f} (${v.n} rows)`);
  }
}
process.exit(stale ? 1 : 0);
