import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { cpus, platform, arch } from 'node:os';
import { prepare } from '../srv/engine';
import { fixture } from './fixture';
import { indexDemo } from './sql';

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function measure(size: number) {
  const { parts, links } = fixture(size);
  const leaf = 'n' + (size - 1);
  const start = performance.now();
  const { baseline, simulate } = prepare(parts, links, 'n0');
  const setupMs = performance.now() - start;
  simulate(leaf, 10, true);
  simulate(leaf, 10);

  const samples = [];
  for (let pct = 1; pct <= 7; pct++) {
    function run(full: boolean) {
      const t = performance.now();
      const costs = simulate(leaf, pct, full);
      return { costs, ms: performance.now() - t };
    }
    // Alternate order and compare exactly the same input on both paths.
    const first = run(pct % 2 === 1), second = run(pct % 2 === 0);
    const [full, sparse] = pct % 2 ? [first, second] : [second, first];
    assert.equal(full.costs.size, size);
    for (const [id, price] of full.costs) {
      const expected = sparse.costs.get(id) ?? baseline.get(id)!;
      assert.ok(price.eq(expected), 'Mismatch at ' + id);
    }
    samples.push({ pct, fullMs: full.ms, sparseMs: sparse.ms,
      evaluated: sparse.costs.size, total: full.costs.get('n0')!.toFixed(2) });
  }
  const fullMs = median(samples.map(s => s.fullMs));
  const sparseMs = median(samples.map(s => s.sparseMs));
  return { size, edges: links.length, leaf, setupMs, fullMs, sparseMs,
    evaluated: samples[0].evaluated, samples };
}

const graphs = [100, 1000, 10000, 50000, 100000].map(measure);
console.table(graphs.map(({ samples, ...row }) => row));
const sql = indexDemo(median);
console.log('SQLite median ms, before / after index:', sql.before.ms, sql.after.ms);
const result = {
  timestamp: new Date().toISOString(), node: process.version, platform: platform(), arch: arch(),
  cpu: cpus()[0]?.model, seed: 1729, repetitions: 7,
  method: 'Prepared BOM, last leaf +1 to +7%, independent scenarios. One warmup each. All node costs verified per pair. Median milliseconds. Setup, HTTP, rendering and verification excluded.',
  graphs, sql
};
writeFileSync('benchmarks/latest.json', JSON.stringify(result, null, 2) + '\n');
