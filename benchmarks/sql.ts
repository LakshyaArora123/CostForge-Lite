import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';

// Separate SQL experiment. The app itself does not need 50,000 price records.
export function indexDemo(median: (values: number[]) => number) {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE prices (part INTEGER, revision INTEGER, paise INTEGER)');
  const insert = db.prepare('INSERT INTO prices VALUES (?,?,?)');
  db.exec('BEGIN');
  for (let i = 0; i < 50000; i++) insert.run(i % 1000, i, 1000 + i % 8000);
  db.exec('COMMIT');
  const query = 'SELECT revision, paise FROM prices WHERE part=? ORDER BY revision DESC LIMIT 20';
  function measure() {
    const sql = db.prepare(query);
    for (let i = 0; i < 5; i++) sql.all(42);
    const times = [];
    for (let i = 0; i < 51; i++) {
      const t = performance.now();
      sql.all(42);
      times.push(performance.now() - t);
    }
    return { ms: median(times), times, plan: db.prepare('EXPLAIN QUERY PLAN ' + query).all(42) };
  }
  const expected = db.prepare(query).all(42);
  const before = measure();
  db.exec('CREATE INDEX by_part_revision ON prices(part, revision)');
  const after = measure();
  assert.deepEqual(db.prepare(query).all(42), expected);
  db.close();
  return { rows: 50000, query, before, after };
}
