import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';

let server: Server;
let api: string;
before(async () => {
  process.env.PORT = '0';
  server = await require('../server.js')({in_memory:true});
  if (!server.listening) await new Promise(resolve => server.once('listening', resolve));
  api = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/odata/v4/costing/';
});
after(() => {
  server?.close();
});
function run(material = 'STEEL', percent = 10, sellingPrice = 5000) {
  return fetch(api + 'simulate', {method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({material, percent, sellingPrice})});
}
test('OData metadata and sample rows come from the local CAP service', async () => {
  assert.match(await (await fetch(api + '$metadata')).text(), /Action Name="simulate"/);
  const parts = await (await fetch(api + 'Parts?$select=ID')).json();
  assert.equal(parts.value.length, 9);
  assert.equal((await (await fetch(api + 'Links')).json()).value.length, 9);
});
test('the actual motor demo matches the hand calculation', async () => {
  const res = await run();
  assert.equal(res.status, 200);
  const result = await res.json();
  assert.equal(+result.baseline.cost, 4000);
  assert.equal(+result.scenario.cost, 4100);
  assert.equal(+result.scenario.profit, 900);
  assert.equal(+result.scenario.margin, 18);
  assert.equal(result.rows.filter((r: {recalculated:boolean}) => r.recalculated).length, 4);
});
test('concurrent scenarios stay isolated and handle losses', async () => {
  const [a,b] = await Promise.all([run('BEARING',10,4000), run('COPPER',-10)]);
  assert.equal(+(await a.json()).scenario.margin,-1);
  assert.equal(+(await b.json()).scenario.cost,3920);
});
test('invalid prices, out-of-range changes and assembly edits give HTTP 400', async () => {
  assert.equal((await run('STEEL',10,0)).status,400);
  assert.equal((await run('STEEL',-110)).status,400);
  assert.equal((await run('ROTOR')).status,400);
});
test('the shared cost catalog cannot be overwritten', async () => {
  const res = await fetch(api + "Parts('STEEL')", {method:'PATCH',
    headers:{'Content-Type':'application/json'}, body:JSON.stringify({ownCost:0})});
  assert.ok([403,405].includes(res.status));
});
