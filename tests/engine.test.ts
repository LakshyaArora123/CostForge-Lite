import test from 'node:test';
import assert from 'node:assert/strict';
import { prepare } from '../srv/engine';
import { fixture } from '../benchmarks/fixture';

// Steel is used twice on the left and three times on the right.
const parts = [
  { ID: 'motor', ownCost: 100 }, { ID: 'left', ownCost: 30 },
  { ID: 'right', ownCost: 40 }, { ID: 'steel', ownCost: 20 }, { ID: 'frame', ownCost: 80 }
];
const links = [
  { parent: 'motor', child: 'left', qty: 1 }, { parent: 'motor', child: 'right', qty: 1 },
  { parent: 'motor', child: 'frame', qty: 1 },
  { parent: 'left', child: 'steel', qty: 2 }, { parent: 'right', child: 'steel', qty: 3 }
];
const engine = prepare(parts, links, 'motor');
test('each occurrence contributes its quantity, even for a shared material', () => {
  assert.equal(engine.baseline.get('motor')!.toNumber(), 350);
});
test('both paths change, the unrelated frame is reused and root is calculated once', () => {
  const update = engine.simulate('steel', 10);
  assert.deepEqual([...update.keys()], ['steel', 'left', 'right', 'motor']);
  assert.equal(update.get('motor')!.toNumber(), 360);
});
test('two simulations always start from the same original price', () => {
  engine.simulate('steel', 25);
  assert.equal(engine.simulate('steel', -100).get('motor')!.toNumber(), 250);
  assert.equal(engine.baseline.get('motor')!.toNumber(), 350);
});
test('a zero change requires no calculation', () => {
  assert.equal(engine.simulate('frame', 0).size, 0);
});
test('half a paise rounds up before the parent uses the new price', () => {
  const e = prepare([{ ID: 'x', ownCost: 1 }], [], 'x');
  assert.equal(e.simulate('x', 0.5).get('x')!.toFixed(2), '1.01');
});
test('a cycle is rejected instead of recursing forever', () => {
  assert.throws(() => prepare(parts, [...links, {parent:'steel',child:'motor',qty:1}], 'motor'), /Cycle/);
});
test('missing parts and non-positive quantities are rejected', () => {
  assert.throws(() => prepare(parts.slice(0,4), links, 'motor'), /Unknown/);
  assert.throws(() => prepare(parts, [{...links[0], qty:0}], 'motor'), /quantity/);
});
test('invalid amounts and attempts to reprice assemblies are rejected', () => {
  assert.throws(() => engine.simulate('steel', -101));
  assert.throws(() => engine.simulate('left', 10));
  assert.throws(() => engine.simulate('unknown', 10));
});
test('sparse and full calculations agree for every leaf on a 100-node graph', () => {
  const data = fixture(100);
  const e = prepare(data.parts, data.links, 'n0');
  for (const { ID } of data.parts.filter(p => e.isMaterial(p.ID))) {
    const sparse = e.simulate(ID, -15);
    const full = e.simulate(ID, -15, true);
    for (const [key, val] of full) assert.ok((sparse.get(key) ?? e.baseline.get(key)!).eq(val));
  }
});
