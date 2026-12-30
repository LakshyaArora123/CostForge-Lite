const get = id => document.getElementById(id);
const api = '/odata/v4/costing/';
const money = n => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + money(Math.abs(n));
let links;

// All financial results come from the CAP action. The page only formats differences.
async function calculate() {
  const form = get('inputs');
  const input = { material: get('material').value, percent: get('percent').valueAsNumber,
    sellingPrice: get('sellingPrice').valueAsNumber };
  get('status').textContent = 'Calculating…';
  const controls = [...form.elements];
  controls.forEach(el => el.disabled = true);
  try {
    if (!links) links = (await (await fetch(api + 'Links')).json()).value;
    const res = await fetch(api + 'simulate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input)
    });
    const data = await res.json();
    if (!res.ok) throw Error(data.error.message);
    render(data, input.material);
    get('status').textContent = '';
    get('results').hidden = false;
  } catch (e) {
    get('results').hidden = true;
    get('status').textContent = 'Could not calculate. ' + e.message;
  } finally {
    controls.forEach(el => el.disabled = false);
  }
}

// textContent keeps all data returned from the service as plain text.
function add(parent, tag, text, style = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = style;
  parent.append(el);
  return el;
}
function render({ baseline, scenario, rows }, selected) {
  const options = rows.filter(r => r.material).map(r => new Option(r.name, r.ID, r.ID === 'STEEL', r.ID === selected));
  get('material').replaceChildren(...options);
  get('metrics').replaceChildren();
  for (const [key, title] of [['cost','Unit cost'], ['profit','Gross profit'], ['margin','Gross margin']]) {
    const item = add(get('metrics'), 'div', '');
    const format = n => key === 'margin' ? Number(n) + '%' : money(n);
    add(item, 'span', title);
    add(item, 'b', format(scenario[key]));
    add(item, 'small', 'Baseline  ' + format(baseline[key]));
  }
  get('rows').replaceChildren();
  for (const r of rows) {
    const row = add(get('rows'), 'tr', '', r.recalculated ? 'changed' : '');
    add(row, 'td', r.name + (r.unit === 'unit' ? '' : ' / ' + r.unit));
    add(row, 'td', money(r.before));
    add(row, 'td', money(r.after));
    add(row, 'td', r.recalculated ? signed(r.after - r.before) : '—');
  }
  const part = id => rows.find(r => r.ID === id);
  const updates = rows.filter(r => r.recalculated).length;
  get('count').textContent = updates + ' of ' + rows.length + ' recalculated · ' + (rows.length - updates) + ' reused';
  const path = get('path');
  path.replaceChildren();
  if (!updates) add(path, 'p', 'The unit price is unchanged. All costs come from the baseline.');
  // The sample motor has at most one assembly layer between a material and the root.
  if (updates) {
    const parents = links.filter(l => l.child === selected && l.parent !== 'MOTOR').map(l => l.parent);
    const levels = [[selected], parents, ['MOTOR']].filter(level => level.length);
    for (const ids of levels) {
      const level = add(path, 'div', '', 'level');
      for (const id of ids) {
        const r = part(id);
        const box = add(level, 'div', '');
        add(box, 'span', r.name);
        add(box, 'b', signed(r.after - r.before) + (r.material ? ' / ' + r.unit : ''));
      }
    }
  }
  get('quantities').replaceChildren();
  for (const group of rows.filter(r => !r.material)) {
    add(get('quantities'), 'b', group.name);
    for (const line of links.filter(l => l.parent === group.ID)) {
      const child = part(line.child);
      add(get('quantities'), 'div', child.name + ' · ' + Number(line.qty) + ' ' + child.unit + (child.unit === 'unit' && +line.qty > 1 ? 's' : ''));
    }
  }
}
get('inputs').onsubmit = e => { e.preventDefault(); calculate(); };
get('inputs').onreset = () => setTimeout(calculate, 0);
get('inputs').oninput = () => { get('status').textContent = 'Press Calculate to update the comparison.'; };
calculate();
