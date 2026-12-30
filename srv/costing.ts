import cds from '@sap/cds';
import Decimal from 'decimal.js';
import { prepare, type Part, type Link } from './engine';

export default class CostingService extends cds.ApplicationService {
  async init() {
    // The two CSV tables are loaded into SQLite by CAP on startup.
    const parts: (Part & { name: string; unit: string })[] = await cds.db.read('lite.Parts');
    const links: Link[] = await cds.db.read('lite.Links');
    const engine = prepare(parts, links, 'MOTOR');

    this.on('simulate', req => {
      const { material, percent, sellingPrice } = req.data;
      if (!engine.isMaterial(material)) return req.reject(400, 'Select a material');
      if (percent == null || !Number.isFinite(+percent) || percent < -100 || percent > 500) {
        return req.reject(400, 'Price change must be between -100% and +500%');
      }
      if (!(sellingPrice > 0)) return req.reject(400, 'Selling price must be positive');
      const changes = engine.simulate(material, Number(percent));
      const sale = new Decimal(sellingPrice);
      function summary(cost: Decimal) {
        const profit = sale.minus(cost);
        const margin = profit.times(100).div(sale);
        return { cost: cost.toFixed(2), profit: profit.toFixed(2), margin: margin.toFixed(2) };
      }

      const base = engine.baseline.get('MOTOR')!;
      return {
        baseline: summary(base),
        scenario: summary(changes.get('MOTOR') ?? base),
        rows: parts.map(({ ID, name, unit }) => {
          const before = engine.baseline.get(ID)!;
          return { ID, name, unit, material: engine.isMaterial(ID),
            before: before.toFixed(2), after: (changes.get(ID) ?? before).toFixed(2),
            recalculated: changes.has(ID) };
        })
      };
    });
    return super.init();
  }
}
