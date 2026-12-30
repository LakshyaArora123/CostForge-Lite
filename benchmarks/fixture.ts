import type { Part, Link } from '../srv/engine';

// Same seed, edge order, shared parts and prices as the original CostForge fixture.
// The two processing charges per assembly have been combined into ₹35.
export function fixture(size: number) {
  let state = 1729;
  function random() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  }
  const parts: Part[] = [], links: Link[] = [];
  for (let i = 0; i < size; i++) {
    const ID = 'n' + i;
    const first = 4 * i + 1;
    if (first >= size) {
      parts.push({ ID, ownCost: (1 + Math.floor(random() * 9900) / 100).toFixed(2) });
      continue;
    }
    parts.push({ ID, ownCost: 35 });
    const used = new Set<number>();
    for (let j = first; j < Math.min(first + 4, size); j++) {
      used.add(j);
      links.push({ parent: ID, child: 'n' + j, qty: 1 });
    }
    for (let k = 0; k < 2; k++) {
      const j = first + Math.floor(random() * (size - first));
      if (!used.has(j)) links.push({ parent: ID, child: 'n' + j, qty: 0.25 });
      used.add(j);
    }
  }
  return { parts, links };
}
