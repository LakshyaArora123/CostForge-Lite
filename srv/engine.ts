import Decimal from 'decimal.js';

export type Part = { ID: string; ownCost: number | string };
export type Link = { parent: string; child: string; qty: number | string };

export function prepare(parts: Part[], links: Link[], root: string) {
  const prices = new Map<string, Decimal>();
  const children = new Map<string, Link[]>();
  const parents = new Map<string, string[]>();

  for (const part of parts) {
    const price = new Decimal(part.ownCost);
    if (!price.isFinite() || price.lt(0)) throw Error('Invalid cost for ' + part.ID);
    if (prices.has(part.ID)) throw Error('Duplicate part ' + part.ID);
    prices.set(part.ID, price);
    children.set(part.ID, []);
    parents.set(part.ID, []);
  }
  if (!prices.has(root)) throw Error('Missing root');
  for (const link of links) {
    if (!prices.has(link.parent) || !prices.has(link.child)) throw Error('Unknown part in link');
    if (!Number.isFinite(+link.qty) || +link.qty <= 0) throw Error('Invalid quantity');
    children.get(link.parent)!.push(link);
    parents.get(link.child)!.push(link.parent); // Reverse index, e.g. steel → stator and rotor.
  }

  // DFS goes down to the leaves and computes costs on the way back up.
  // With no affected set, it calculates the whole graph.
  function rollup(changed?: string, newPrice?: Decimal, affected?: Set<string>) {
    const totals = new Map<string, Decimal>();
    const visiting = new Set<string>();
    function cost(id: string): Decimal {
      if (affected && !affected.has(id)) return baseline.get(id)!;
      if (totals.has(id)) return totals.get(id)!; // Shared part already evaluated.
      if (visiting.has(id)) throw Error('Cycle through ' + id);
      visiting.add(id);
      let total = id === changed ? newPrice! : prices.get(id)!;
      for (const line of children.get(id)!) {
        total = total.plus(cost(line.child).times(line.qty));
      }
      visiting.delete(id);
      total = total.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      totals.set(id, total);
      return total;
    }
    cost(root);
    return totals;
  }

  const baseline = rollup();
  if (baseline.size !== parts.length) throw Error('Unreachable part in BOM');

  function simulate(id: string, percent: number, full = false) {
    if (!prices.has(id) || children.get(id)!.length) throw Error('Select a material');
    if (!Number.isFinite(percent) || percent < -100 || percent > 500) {
      throw Error('Price change must be between -100% and +500%');
    }
    const price = prices.get(id)!;
    const replacement = price.times(new Decimal(percent).plus(100)).div(100).toDecimalPlaces(2);
    if (full) return rollup(id, replacement); // Reference for tests and benchmarks.
    if (price.eq(replacement)) return new Map<string, Decimal>();

    // Follow reverse edges upwards. A Set visits each affected part exactly once.
    const affected = new Set([id]);
    for (const part of affected) {
      for (const parent of parents.get(part)!) affected.add(parent);
    }
    return rollup(id, replacement, affected); // Only new values. Baseline stays intact.
  }

  return { baseline, simulate, isMaterial: (id: string) => children.get(id)?.length === 0 };
}
