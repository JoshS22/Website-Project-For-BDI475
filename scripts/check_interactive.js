// Drives the Q7-Q10 sections in headless Chromium and compares them with pandas results.
// Usage: node scripts/check_interactive.js <expected.json made by check_interactive.py>
// It serves the repository folder itself for the length of the run, so nothing else needs to be started.
const { chromium } = require('playwright');
const fs = require('fs');
const http = require('http');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const expected = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
let failed = 0, passed = 0;
function check(name, ok, detail) {
  (ok ? passed++ : failed++);
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : ''));
}
const sameObj = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const TYPES = { '.html': 'text/html', '.json': 'application/json', '.csv': 'text/csv' };
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const URL = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(URL);
  await page.waitForSelector('html[data-interactive-ready="true"]');

  const bars = async (q) => page.$$eval(`#${q}-bars .bar-row`, rows => rows.map(r => ({
    label: r.dataset.label, sales: +r.dataset.sales, value: r.dataset.value === '' ? null : +r.dataset.value,
    top: r.dataset.top === 'true', tip: r.dataset.tip, text: r.querySelector('.bar-value').textContent,
    labelText: r.querySelector('.bar-label').textContent })));
  const answer = (q) => page.$eval(`#${q}-answer`, e => e.textContent);
  const vis = (id) => page.$eval(id, e => !e.hidden);

  // ---- Q7: every bedroom setting, against pandas
  const opts = await page.$$eval('#q7-beds option', o => o.map(x => x.value));
  check('Q7 bedroom selector lists the bed counts that have in-scope sales', JSON.stringify(opts) === JSON.stringify(Object.keys(expected.q7).sort((a, b) => a - b)), opts.join(','));
  for (const beds of opts) {
    await page.selectOption('#q7-beds', beds);
    const e = expected.q7[beds], rows = await bars('q7');
    const got = rows.filter(r => r.value !== null);
    const medOk = sameObj(Object.fromEntries(got.map(r => [r.label, r.value])), e.median);
    const salesOk = sameObj(Object.fromEntries(got.map(r => [r.label, r.sales])), e.sales);
    const min = Math.min(...Object.values(e.median));
    const wantTop = Object.keys(e.median).filter(k => e.median[k] === min).sort();
    const gotTop = got.filter(r => r.top).map(r => r.label).sort();
    const ans = await answer('q7');
    const named = wantTop.every(c => ans.includes(c)) && got.filter(r => !r.top).every(r => !ans.includes(r.label));
    const labelsOk = rows.length === 18 && rows.every(r => r.labelText.includes(r.sales === 1 ? '1 sale' : r.sales.toLocaleString('en-US') + ' sales') && r.tip.length > 0);
    check(`Q7 beds=${beds}: medians, sales, lowest (ties), text`, medOk && salesOk && JSON.stringify(gotTop) === JSON.stringify(wantTop) && named && labelsOk,
      medOk && salesOk ? `lowest: ${wantTop.join(' + ')} $${min}` : 'medians/sales differ');
  }
  for (const beds of ['3', '5']) {
    await page.selectOption('#q7-beds', beds);
    console.log(`  Q7 beds=${beds}: ${await answer('q7')}`);
    const r = (await bars('q7')).filter(x => x.value !== null).slice(0, 3);
    console.log('    lowest three bars: ' + r.map(x => `${x.label} ${x.text} (${x.sales} sales)`).join('; '));
    console.log('    tooltip example: ' + r[0].tip);
  }

  // ---- Q8
  async function setQ8(min, max) { await page.fill('#q8-min', String(min)); await page.fill('#q8-max', String(max)); }
  const q8total = async () => (await bars('q8')).reduce((s, r) => s + r.sales, 0);
  async function q8Matches(name, min, max, key) {
    await setQ8(min, max);
    const e = expected.q8[key], rows = await bars('q8'), got = rows.filter(r => r.value !== null);
    const medOk = sameObj(Object.fromEntries(got.map(r => [r.label, r.value])), e.median);
    const salesOk = sameObj(Object.fromEntries(got.map(r => [r.label, r.sales])), e.sales);
    const best = Math.min(...Object.values(e.median));
    const wantTop = Object.keys(e.median).filter(k => e.median[k] === best).sort();
    const gotTop = got.filter(r => r.top).map(r => r.label).sort();
    const ans = await answer('q8');
    check(`${name}: medians, sales used, shortest (ties), text`, medOk && salesOk && JSON.stringify(gotTop) === JSON.stringify(wantTop) && wantTop.every(c => ans.includes(c)),
      `shortest: ${wantTop.join(' + ')} ${best} days; total sales used ${await q8total()}`);
    console.log('    ' + ans);
  }
  await q8Matches('Q8 $10,000-$400,000', 10000, 400000, '400000');
  const f = expected.q8_facts;
  check('Q8 max $400,000 includes the $400,000 sales', (await q8total()) === f.n_le_400000_with_dom && f.n_le_400000_with_dom - f.n_le_399999_with_dom === f.n_exactly_400000_with_dom,
    `page counts ${await q8total()} sales; with max $399,999 pandas counts ${f.n_le_399999_with_dom}; the difference, ${f.n_exactly_400000_with_dom}, is the sales at exactly $400,000`);
  await setQ8(10000, 399999);
  check('Q8 max $399,999 leaves those $400,000 sales out', (await q8total()) === f.n_le_399999_with_dom, `page counts ${await q8total()}`);
  await q8Matches('Q8 $10,000-$99,000,000', 10000, 99000000, '99000000');
  check('Q8 max $99,000,000 still excludes sales over $5,000,000', (await q8total()) === f.n_no_cap_with_dom - f.n_over_5m_with_dom && f.n_over_5m_with_dom > 0,
    `page counts ${await q8total()}; the data has ${f.n_over_5m_with_dom} sales over $5,000,000 with both dates, and they are not counted`);
  check('Q8 explains the range was cut back', await vis('#q8-clamp'), await page.$eval('#q8-clamp', e => e.textContent));
  await q8Matches('Q8 $0-$99,000,000 (wider than the scope on both ends)', 0, 99000000, 'wide');
  check('Q8 min $0 still excludes sales under $10,000', (await q8total()) === f.n_all_with_dom - f.n_over_5m_with_dom - f.n_under_10k_with_dom && f.n_under_10k_with_dom > 0, `${f.n_under_10k_with_dom} sales under $10,000 have both dates and are not counted`);
  await q8Matches('Q8 $200,000-$300,000', 200000, 300000, 'mid');
  await setQ8(500000, 100000);
  check('Q8 minimum above maximum shows the friendly message', await vis('#q8-empty') && !(await vis('#q8-chart')) && (await answer('q8')) === 'No sales match these settings');

  // ---- Q9
  const cityVals = await page.$$eval('#q9-city option', o => o.map(x => x.textContent));
  check('Q9 city selector lists all 18 cities', JSON.stringify(cityVals) === JSON.stringify(expected.q9.all_labels));
  const q9Counts = () => page.$$eval('#q9-plot .col-col', c => c.map(x => +x.dataset.count));
  async function q9Run(city, year) {
    await page.selectOption('#q9-city', { label: city }); await page.selectOption('#q9-year', String(year));
    const e = expected.q9[`${city}|${year}`], got = await q9Counts(), ans = await answer('q9');
    const top = Math.max(...e), wantTop = e.map((n, i) => n === top ? i : -1).filter(i => i >= 0);
    const gotTop = await page.$$eval('#q9-plot .col-col', c => c.map((x, i) => x.dataset.top === 'true' ? i : -1).filter(i => i >= 0));
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const named = wantTop.every(i => ans.includes(MONTHS[i])) && ans.includes(`${top} sale`);
    check(`Q9 ${city} ${year}: 12 months match pandas, busiest named`, got.length === 12 && JSON.stringify(got) === JSON.stringify(e) && JSON.stringify(gotTop) === JSON.stringify(wantTop) && named, `[${got.join(', ')}]`);
    console.log('    ' + ans);
  }
  await q9Run('Champaign, IL', 2025);
  await q9Run('Gainesville, FL', 2024);
  await page.selectOption('#q9-city', { label: 'Pittsboro, NC' }); await page.selectOption('#q9-year', '2026');
  {
    const e = expected.q9['Pittsboro, NC|2026'], got = await q9Counts();
    const none = e.every(n => n === 0);
    check('Q9 Pittsboro 2026: matches pandas', none ? (await vis('#q9-empty')) : JSON.stringify(got) === JSON.stringify(e), `[${e.join(', ')}]`);
  }
  let tieFound = null;
  const years = await page.$$eval('#q9-year option', o => o.map(x => x.value));
  outer: for (const c of cityVals) for (const y of years) {
    await page.selectOption('#q9-city', { label: c }); await page.selectOption('#q9-year', y);
    const counts = await q9Counts(); if (!counts.length) continue;
    const top = Math.max(...counts);
    if (counts.filter(n => n === top).length > 1) { tieFound = [c, y, await answer('q9')]; break outer; }
  }
  check('Q9 a tie names every tied month', tieFound !== null && /tied/.test(tieFound[2]), tieFound ? tieFound.join(' | ') : 'no tie in the data');

  // ---- Q10
  async function q10Run(campus, budget, beds, key) {
    await page.selectOption('#q10-campus', { label: campus }); await page.fill('#q10-budget', String(budget)); await page.fill('#q10-beds', String(beds));
    const e = expected.q10[key], ans = await answer('q10');
    if (e.n === 0) {
      check(`Q10 ${key}: no match shows the friendly message`, (await vis('#q10-empty')) && !(await vis('#q10-chart')) && ans === 'No sales match these settings');
      return;
    }
    const total = await page.$$eval('#q10-plot .col-col', c => c.reduce((s, x) => s + +x.dataset.count, 0));
    const med = await page.$eval('#q10-plot .median-line', l => +l.dataset.median);
    const lineLeft = await page.$eval('#q10-plot .median-line', l => l.style.left);
    check(`Q10 ${key}: count, median, histogram total match pandas`, ans.startsWith(`${e.n.toLocaleString('en-US')} sale`) && Math.abs(med - e.median) < 1e-9 && total === e.n && ans.includes(`${+e.median.toFixed(2)} miles`),
      `${e.n} sales, median ${e.median} miles, line at ${lineLeft}`);
    console.log('    ' + ans);
  }
  await q10Run('University of Illinois Urbana-Champaign', 500000, 3, 'Illinois|500000|3');
  await q10Run('University of California, Davis', 1200000, 4, 'Davis|1200000|4');
  await q10Run('University of Wisconsin-Madison', 99000000, 0, 'Madison|99000000|0');
  check('Q10 budget $99,000,000 explains it was cut back', await vis('#q10-clamp'));
  await q10Run('University of Michigan', 50000, 6, 'none|50000|6');

  // ---- Page health
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(400);   // let the charts finish resizing
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  check('No horizontal scroll at phone width (360px)', !overflow);
  check('No console errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  server.close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
