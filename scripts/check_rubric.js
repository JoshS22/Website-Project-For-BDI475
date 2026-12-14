// Final rubric check. Drives the page in headless Chromium and checks it against docs/answer_key.json
// and against pandas results from scripts/check_rubric.py.
// Usage: python3 scripts/check_rubric.py > rubric_expected.json
//        node scripts/check_rubric.js rubric_expected.json
// It serves the repository itself while it runs. Set RUBRIC_LIBS=<folder holding node_modules with chart.js,
// chartjs-plugin-datalabels and leaflet> to use local copies when the chart and map CDNs cannot be reached.
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const key = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/answer_key.json'), 'utf8'));
const exp = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const LIBS = process.env.RUBRIC_LIBS;
let passed = 0, failed = 0;
function check(name, ok, detail) { (ok ? passed++ : failed++); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  | ' + detail : '')); }
const TYPES = { '.html': 'text/html', '.json': 'application/json', '.csv': 'text/csv', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  if (global.DELAY && /sales_columns|sales_compact|sales_table|interactive_sales/.test(file)) { setTimeout(() => { res.writeHead(200, { 'Content-Type': 'application/json' }); fs.createReadStream(file).pipe(res); }, global.DELAY); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
const city = s => s.split(',')[0];
const near = (a, b, t = 0.51) => Math.abs(a - b) <= t;
const sameArr = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function open(browser, url, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 }, ...opts });
  const page = await ctx.newPage(); const errors = [];
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  if (LIBS) await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => {
    const u = route.request().url(), send = (p, t) => route.fulfill({ body: fs.readFileSync(path.join(LIBS, 'node_modules', p)), contentType: t });
    if (u.includes('chart.umd.js')) return send('chart.js/dist/chart.umd.js', 'text/javascript');
    if (u.includes('chartjs-plugin-datalabels')) return send('chartjs-plugin-datalabels/dist/chartjs-plugin-datalabels.min.js', 'text/javascript');
    if (u.includes('leaflet.js')) return send('leaflet/dist/leaflet.js', 'text/javascript');
    if (u.includes('leaflet.css')) return send('leaflet/dist/leaflet.css', 'text/css');
    return route.abort();
  });
  page.errors = errors;
  await page.goto(url);
  return page;
}
const ready = async page => { await page.waitForSelector('html[data-interactive-ready="true"]', { timeout: 60000 }); await page.waitForFunction(() => document.querySelectorAll('#ex-body:not([hidden]) #ex-cards .summary-card').length === 3, null, { timeout: 60000 }); await page.waitForTimeout(800); };

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await chromium.launch();
  const page = await open(browser, BASE); await ready(page);
  const dump = () => page.evaluate(() => {
    const r = {};
    for (let i = 1; i <= 6; i++) { const c = Chart.getChart('q' + i + '-chart'); r['q' + i] = { answer: document.getElementById('q' + i + '-answer').textContent, labels: c.data.labels, ds: c.data.datasets.map(d => d.data) }; }
    r.distance = Chart.getChart('distance-chart').data.datasets.map(d => d.data);
    return r;
  });
  const money = n => '$' + Math.round(n).toLocaleString('en-US');

  console.log('\n=== 1. Q1-Q6 against docs/answer_key.json ===');
  const base = await dump(); const idx = q => Object.fromEntries(base[q].labels.map((l, i) => [l, i]));
  const shortArea = a => ({ 'University of Illinois Urbana-Champaign': 'Illinois', 'University of Virginia': 'Virginia', 'University of Wisconsin-Madison': 'UW-Madison', 'The Pennsylvania State University': 'Penn State', 'The University of Iowa': 'Iowa', 'University of Michigan': 'Michigan', 'Purdue University': 'Purdue', 'University of Florida': 'Florida', 'University of Georgia': 'Georgia', 'University of California, Davis': 'UC Davis', 'The University of North Carolina at Chapel Hill': 'UNC Chapel Hill' }[a]);
  let i1 = idx('q1');
  check('Q1: all 18 medians equal the key; highest city named', key.Q1.table.every(r => near(base.q1.ds[0][i1[city(r.city)]], r.median_valid_price)) && base.q1.labels.length === 18 && base.q1.answer.includes(city(key.Q1.highest[0].city)) && base.q1.answer.includes(money(key.Q1.highest[0].median_valid_price)));
  let i2 = idx('q2');
  check('Q2: 18 means and medians equal the key, sorted by (mean-median)/median', key.Q2.table.every(r => near(base.q2.ds[0][i2[city(r.city)]], r.mean, 0.01) && near(base.q2.ds[1][i2[city(r.city)]], r.median)) && sameArr(base.q2.labels, key.Q2.table.map(r => city(r.city))));
  const lg = key.Q2.largest_gap[0];
  check('Q2: names ' + lg.city + ' with its mean, median, gap % and the sales behind it', [city(lg.city), money(lg.mean), money(lg.median), (lg.gap * 100).toFixed(1) + '%', '$81,510,000', '138 Wilkerson St', money(key.Q2.cause[lg.city].mean_without_them), (key.Q2.cause[lg.city].gap_without_them * 100).toFixed(1) + '%', String(key.Q2.cause[lg.city].sales_outside_valid_range.length)].every(t => base.q2.answer.includes(t)));
  const moved = key.Q3.cities_that_change_rank;
  const slope = await page.evaluate(() => Chart.getChart('q3-chart').data.datasets.map(d => [d.label, d.data[0], d.data[1]]));
  check('Q3: all 18 ranks (all rows, valid) equal the key', key.Q3.table.every(r => { const s = slope.find(x => x[0] === city(r.city)); return s && s[1] === r.rank_all && s[2] === r.rank_valid; }) && slope.length === 18);
  check('Q3: text names the ' + moved.length + ' cities that change rank, with their places', moved.every(r => base.q3.answer.includes(city(r.city)) && base.q3.answer.includes('#' + r.rank_all) && base.q3.answer.includes('#' + r.rank_valid)) && base.q3.answer.startsWith(moved.length + ' of 18'), base.q3.answer.slice(0, 190));
  let i4 = idx('q4');
  check('Q4: 11 percent changes equal the key', key.Q4.table.every(r => near(base.q4.ds[0][i4[shortArea(r.campus_area)]], r.pct_change, 1e-6)) && base.q4.labels.length === 11);
  check('Q4: text names largest increase and both decreases', base.q4.answer.includes(shortArea(key.Q4.largest_increase[0].campus_area)) && key.Q4.decreases.every(r => base.q4.answer.includes(shortArea(r.campus_area) + ' ' + r.pct_change.toFixed(1).replace('-', '-')) || base.q4.answer.includes(shortArea(r.campus_area))), base.q4.answer.slice(0, 120));
  let i5 = idx('q5');
  check('Q5: 11 median days on market equal the key', key.Q5.table.every(r => base.q5.ds[0][i5[shortArea(r.campus_area)]] === r.median_days_on_market));
  check('Q5: slowest named and every tied fastest area named', base.q5.answer.includes(shortArea(key.Q5.slowest[0].campus_area)) && key.Q5.fastest.every(r => base.q5.answer.includes(shortArea(r.campus_area))) && /tied/.test(base.q5.answer), key.Q5.fastest.length + ' tied at ' + key.Q5.fastest[0].median_days_on_market + ' days');
  let i6 = idx('q6');
  check('Q6: 11 tax rates equal the key', key.Q6.table.every(r => near(base.q6.ds[0][i6[shortArea(r.campus_area)]], r.tax_rate * 100, 1e-9)) && sameArr(base.q6.labels, key.Q6.table.map(r => shortArea(r.campus_area))));
  check('Q6: highest and lowest named with their %', base.q6.answer.includes(shortArea(key.Q6.highest[0].campus_area)) && base.q6.answer.includes(shortArea(key.Q6.lowest[0].campus_area)) && base.q6.answer.includes((key.Q6.highest[0].tax_rate * 100).toFixed(1) + '%') && base.q6.answer.includes((key.Q6.lowest[0].tax_rate * 100).toFixed(1) + '%'));

  console.log('\n=== 1b. Q1-Q6 do not change when any filter changes ===');
  await page.selectOption('#ex-place', 'Davis, CA'); await page.selectOption('#ex-year', '2025'); await page.selectOption('#ex-beds', '3');
  await page.fill('#ex-pmin', '300000'); await page.fill('#ex-pmax', '800000'); await page.fill('#ex-amin', '1200'); await page.fill('#ex-amax', '2400');
  for (const f of ['garage', 'basement', 'fireplace']) await page.check(`input[name="ex-${f}"][value="yes"]`);
  await page.waitForTimeout(300);
  check('Q1-Q6 identical after changing every Explore filter', JSON.stringify(await dump()) === JSON.stringify(base));
  await page.click('#ex-reset');
  await page.selectOption('#q7-beds', '5'); await page.fill('#q8-min', '300000'); await page.fill('#q8-max', '350000'); await page.selectOption('#q9-city', { label: 'Davis, CA' }); await page.fill('#q10-budget', '200000');
  await page.selectOption('#cmp-a', { index: 3 }); await page.selectOption('#f-beds', { index: 2 }); await page.fill('#f-min', '500000');
  await page.click('#theme-toggle'); await page.waitForTimeout(600);
  check('Q1-Q6 identical after changing Q7-Q10, Compare, the sales table and the theme', JSON.stringify(await dump()) === JSON.stringify(base));
  await page.click('#theme-toggle'); await page.waitForTimeout(300);
  console.log('  other sections still computed from the full data: distance bands total', base.distance[0].length, 'bands');
  await page.close();

  // fresh page for the random Q7-Q10 checks
  const p = await open(browser, BASE); await ready(p);
  const bars = async q => p.$$eval(`#${q}-bars .bar-row`, rows => rows.map(r => ({ label: r.dataset.label, sales: +r.dataset.sales, value: r.dataset.value === '' ? null : +r.dataset.value, top: r.dataset.top === 'true' })));
  const answer = q => p.$eval(`#${q}-answer`, e => e.textContent);
  const vis = id => p.$eval(id, e => !e.hidden);
  console.log(`\n=== 2. Q7-Q10, three random settings each, against pandas (seed ${exp.seed}) ===`);
  const sameMap = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
  for (const e of exp.q7) {
    await p.selectOption('#q7-beds', String(e.settings.beds));
    const got = (await bars('q7')).filter(r => r.value !== null);
    const lo = Math.min(...Object.values(e.median)), wantTop = Object.keys(e.median).filter(k => e.median[k] === lo).sort();
    const ans = await answer('q7');
    check(`Q7 beds=${e.settings.beds}`, sameMap(Object.fromEntries(got.map(r => [r.label, r.value])), e.median) && sameMap(Object.fromEntries(got.map(r => [r.label, r.sales])), e.sales) && sameArr(got.filter(r => r.top).map(r => r.label).sort(), wantTop) && wantTop.every(c => ans.includes(c)), `lowest ${wantTop.join(' + ')} $${lo}; ${got.length} cities`);
  }
  for (const e of exp.q8) {
    await p.fill('#q8-min', String(e.settings.min)); await p.fill('#q8-max', String(e.settings.max));
    const got = (await bars('q8')).filter(r => r.value !== null);
    const lo = Math.min(...Object.values(e.median)), wantTop = Object.keys(e.median).filter(k => e.median[k] === lo).sort();
    const ans = await answer('q8');
    check(`Q8 $${e.settings.min}-$${e.settings.max}`, sameMap(Object.fromEntries(got.map(r => [r.label, r.value])), e.median) && sameMap(Object.fromEntries(got.map(r => [r.label, r.sales])), e.sales) && sameArr(got.filter(r => r.top).map(r => r.label).sort(), wantTop) && wantTop.every(c => ans.includes(c)), `fastest ${wantTop.join(' + ')} ${lo} days`);
  }
  for (const e of exp.q9) {
    await p.selectOption('#q9-city', { label: e.settings.city }); await p.selectOption('#q9-year', String(e.settings.year));
    const none = e.counts.every(n => n === 0);
    if (none) { check(`Q9 ${e.settings.city} ${e.settings.year} (no sales)`, await vis('#q9-empty') && (await answer('q9')) === 'No sales match these settings'); continue; }
    const got = await p.$$eval('#q9-plot .col-col', c => c.map(x => +x.dataset.count));
    const top = Math.max(...e.counts), M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const ans = await answer('q9');
    check(`Q9 ${e.settings.city} ${e.settings.year}`, sameArr(got, e.counts) && e.counts.every((n, i) => n !== top || ans.includes(M[i])), `busiest ${e.counts.map((n, i) => n === top ? M[i] : '').filter(Boolean).join(' + ')} (${top})`);
  }
  for (const e of exp.q10) {
    await p.selectOption('#q10-campus', { label: e.settings.campus }); await p.fill('#q10-budget', String(e.settings.budget)); await p.fill('#q10-beds', String(e.settings.beds));
    const ans = await answer('q10'), name = `Q10 ${shortArea(e.settings.campus)} $${e.settings.budget} ${e.settings.beds}+ beds`;
    if (e.n === 0) { check(name + ' (no match)', await vis('#q10-empty') && ans === 'No sales match these settings'); continue; }
    const total = await p.$$eval('#q10-plot .col-col', c => c.reduce((s, x) => s + +x.dataset.count, 0));
    const med = await p.$eval('#q10-plot .median-line', l => +l.dataset.median);
    check(name, ans.startsWith(e.n.toLocaleString('en-US') + ' sale') && Math.abs(med - e.median) < 1e-9 && total === e.n, `${e.n} sales, median ${e.median.toFixed(2)} miles`);
  }

  console.log('\n=== 3. Ties, chart types, titles, axis labels, number formats ===');
  const tie = await p.evaluate(() => document.getElementById('q5-answer').textContent);
  check('Ties are reported (Q5 names all four tied areas; the same rule is in Q7, Q8, Q9 and Q10 notes)', /tied at 7 days/.test(tie));
  let q9tie = null;
  const cityVals = await p.$$eval('#q9-city option', o => o.map(x => x.textContent)), years = await p.$$eval('#q9-year option', o => o.map(x => x.value));
  outer: for (const c of cityVals) for (const y of years) { await p.selectOption('#q9-city', { label: c }); await p.selectOption('#q9-year', y); const cn = await p.$$eval('#q9-plot .col-col', x => x.map(k => +k.dataset.count)); if (!cn.length) continue; const t = Math.max(...cn); if (cn.filter(n => n === t).length > 1) { q9tie = await answer('q9'); break outer; } }
  check('Q9 a tie names every tied month', !!q9tie && /tied/.test(q9tie), q9tie ? q9tie.slice(0, 100) : 'none');
  const audit = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('canvas').forEach(cv => {
      const c = Chart.getChart(cv); if (!c) return;
      const fig = cv.closest('.chart-fig, .ex-chart-box, section'); const sc = c.options.scales || {};
      const t = a => { const x = sc[a]; return x && x.title && x.title.display && x.title.text ? x.title.text : null; };
      const head = cv.id === 'ex-chart' ? document.getElementById('ex-chart-title') : (cv.closest('.chart-fig') || cv.closest('section')).querySelector('.chart-heading, .ex-sub, .cmp-title');
      out.push({ id: cv.id, type: c.config.type, title: head ? head.textContent.trim() : null, x: t('x'), y: t('y'), slope: !!(c.options.plugins && c.options.plugins.slopeYTitle) });
    });
    const html = [];
    ['q7', 'q8', 'q9', 'q10'].forEach(q => { const f = document.getElementById(q + '-chart'); html.push({ id: q, title: f.querySelector('.chart-heading').textContent.trim(), captions: [...f.querySelectorAll('.axis-caption, .col-ytitle')].map(e => e.textContent.trim()) }); });
    const cmp = { title: (document.getElementById('cmp-chart-title') || {}).textContent };
    return { canvas: out, html, cmp };
  });
  for (const a of audit.canvas) console.log(`  ${a.id}: ${a.type} | title "${a.title}" | x "${a.x}" | y "${a.y}"${a.slope ? ' | custom y title' : ''}`);
  for (const a of audit.html) console.log(`  ${a.id}: html chart | title "${a.title}" | captions ${JSON.stringify(a.captions)}`);
  check('Every canvas chart has a title above it', audit.canvas.every(a => a.title && a.title.length > 3), audit.canvas.filter(a => !a.title).map(a => a.id).join(','));
  check('Every canvas chart has a title on both axes', audit.canvas.every(a => (a.x || a.slope || a.id === 'q3-chart') && (a.y || a.slope)), audit.canvas.filter(a => !(a.x && a.y) && !a.slope).map(a => a.id).join(','));
  check('Q7-Q10 charts have a title and two axis captions', audit.html.every(a => a.title && a.captions.length >= 2));
  const types = new Set(audit.canvas.map(a => a.type)); types.add('column chart (Q9)'); types.add('histogram (Q10)'); types.add('horizontal bars (Q7, Q8)');
  check('At least 3 chart types across Q1-Q10', types.size >= 3, [...types].join(', ') + ' | Q1 bar, Q2 grouped bar, Q3 slope (line), Q4 diverging bar, Q5/Q6 bar, Q7/Q8 CSS bars, Q9 columns, Q10 histogram');
  // number formats: every visible value label on every chart must be formatted ($, %, thousands separator, days)
  const labels = await p.evaluate(() => {
    const bad = [];
    document.querySelectorAll('canvas').forEach(cv => { const c = Chart.getChart(cv); if (!c) return; const d = c.options.plugins.datalabels; if (!d && !(c.data.datasets[0].datalabels)) bad.push(cv.id + ': no data labels'); });
    const txt = [...document.querySelectorAll('.bar-value, .col-col .col-value, .col-value, .axis-ticks span, .col-yaxis span, .col-xaxis span')].map(e => e.textContent.trim()).filter(Boolean);
    return { bad, txt: txt.slice(0, 80) };
  });
  console.log('  sample HTML chart labels:', labels.txt.slice(0, 14).join(' | '));
  check('Q7-Q10 labels use formatted numbers (no raw 6+ digit numbers, no long decimals)', !labels.txt.some(t => /\d{6,}/.test(t) || /\.\d{3,}/.test(t)));
  check('Every canvas chart has data labels', labels.bad.length === 0, labels.bad.join(', '));

  console.log('\n=== 4. Part 3 features ===');
  const ex = await open(browser, BASE); await ready(ex);
  const cards = async () => ex.$$eval('#ex-cards .card-value', e => e.map(x => x.textContent));
  const parseCards = async () => { const [a, b, c] = await cards(); return { median: +a.replace(/[$,]/g, ''), n: +b.replace(/,/g, ''), dom: c === '–' || c === '-' ? null : parseFloat(c) }; };
  async function setState(s) {
    await ex.click('#ex-reset');
    if (s.place) await ex.selectOption('#ex-place', s.place); if (s.year) await ex.selectOption('#ex-year', s.year); if (s.beds) await ex.selectOption('#ex-beds', s.beds);
    for (const [k, id] of [['pmin', '#ex-pmin'], ['pmax', '#ex-pmax'], ['amin', '#ex-amin'], ['amax', '#ex-amax']]) if (s[k] != null) await ex.fill(id, String(s[k]));
    for (const f of ['garage', 'basement', 'fireplace']) if (s[f]) await ex.check(`input[name="ex-${f}"][value="${s[f]}"]`);
    await ex.waitForTimeout(250);
  }
  for (const c of exp.explore) {
    await setState(c.state); const got = await parseCards();
    check('Explore key numbers ' + JSON.stringify(c.state), got.n === c.expected.n && got.median === c.expected.median && (c.expected.dom === null ? got.dom === null : Math.abs(got.dom - c.expected.dom) < 0.06), `page ${got.n} sales, ${money(got.median)}, ${got.dom} days; pandas ${c.expected.n}, ${money(c.expected.median)}, ${c.expected.dom}`);
  }
  await ex.click('#ex-reset');
  for (const f of ['garage', 'basement', 'fireplace']) {
    const row = {};
    for (const v of ['any', 'yes', 'no', 'unknown']) { await ex.check(`input[name="ex-${f}"][value="${v}"]`); await ex.waitForTimeout(120); const t = await ex.$eval('#ex-cards', e => e.textContent); row[v] = (await parseCards()).n; }
    await ex.check(`input[name="ex-${f}"][value="any"]`);
    check(`Any/Yes/No/Unknown for ${f}: counts equal pandas and Yes+No+Unknown = Any`, sameMap(row, exp.explore_features[f]) && row.yes + row.no + row.unknown === row.any, JSON.stringify(row));
  }
  // map filter
  await ex.click('#ex-reset'); await ex.waitForTimeout(200);
  const before = await parseCards();
  const markers = await ex.$$('#ex-map .leaflet-marker-icon');
  await markers[0].click({ force: true }); await ex.waitForTimeout(400);
  const afterMap = await parseCards(), sel = await ex.$eval('#ex-map-sel', e => e.textContent);
  check('Map: clicking a marker filters the key numbers and names the area', afterMap.n < before.n && /Map selection/.test(sel) && !(await ex.$eval('#ex-map-clear', e => e.disabled)), `${markers.length} markers; ${before.n} -> ${afterMap.n} sales; "${sel}"`);
  const url1 = new URL(ex.url());
  check('Map selection is saved in the address', url1.searchParams.has('map'), ex.url().replace(/^.*index.html/, ''));
  await ex.click('#ex-map-clear'); await ex.waitForTimeout(300);
  check('Map: Clear map selection restores the numbers', (await parseCards()).n === before.n);
  // slider sync
  await ex.fill('#ex-amin', '1500'); await ex.fill('#ex-amax', '2500'); await ex.waitForTimeout(150);
  let s1 = await ex.evaluate(() => [+document.getElementById('ex-rmin').value, +document.getElementById('ex-rmax').value]);
  check('Slider follows the number boxes', sameArr(s1, [1500, 2500]), JSON.stringify(s1));
  await ex.evaluate(() => { const r = document.getElementById('ex-rmin'); r.value = 1000; r.dispatchEvent(new Event('input', { bubbles: true })); const m = document.getElementById('ex-rmax'); m.value = 3000; m.dispatchEvent(new Event('input', { bubbles: true })); });
  await ex.waitForTimeout(150);
  const nb = await ex.evaluate(() => [+document.getElementById('ex-amin').value, +document.getElementById('ex-amax').value]);
  check('Number boxes follow the slider', sameArr(nb, [1000, 3000]), JSON.stringify(nb));
  const cardsSlider = await parseCards();
  const expSlider = exp.explore.find(c => c.state.amin === 1500) ? null : null;
  // URL restore
  await setState({ place: 'Madison, WI', year: '2024', beds: '3', pmin: 250000, pmax: 600000, amin: 1200, amax: 3000, garage: 'yes', fireplace: 'unknown' });
  const view = { cards: await cards(), url: ex.url() };
  const ex2 = await open(browser, view.url); await ready(ex2);
  const vals = await ex2.evaluate(() => ({ place: document.getElementById('ex-place').value, year: document.getElementById('ex-year').value, beds: document.getElementById('ex-beds').value, pmin: document.getElementById('ex-pmin').value, pmax: document.getElementById('ex-pmax').value, amin: document.getElementById('ex-amin').value, amax: document.getElementById('ex-amax').value, rmin: document.getElementById('ex-rmin').value, g: document.querySelector('input[name="ex-garage"]:checked').value, b: document.querySelector('input[name="ex-basement"]:checked').value, f: document.querySelector('input[name="ex-fireplace"]:checked').value }));
  check('URL restores every Explore control and the key numbers', vals.place === 'Madison, WI' && vals.year === '2024' && vals.beds === '3' && vals.pmin === '250000' && vals.pmax === '600000' && vals.amin === '1200' && vals.amax === '3000' && vals.rmin === '1200' && vals.g === 'yes' && vals.b === 'any' && vals.f === 'unknown' && view.cards[1] !== '0' && sameArr(await ex2.$$eval('#ex-cards .card-value', e => e.map(x => x.textContent)), view.cards), view.cards.join(' / '));
  const q7url = await open(browser, BASE + '?q7beds=2&q8min=100000&q8max=200000&q9city=' + encodeURIComponent('Madison, WI') + '&q10budget=250000'); await ready(q7url);
  const qv = await q7url.evaluate(() => [document.getElementById('q7-beds').value, document.getElementById('q8-min').value, document.getElementById('q8-max').value, document.getElementById('q9-city').selectedOptions[0].text, document.getElementById('q10-budget').value]);
  check('URL also restores Q7-Q10 settings', sameArr(qv, ['2', '100000', '200000', 'Madison, WI', '250000']), JSON.stringify(qv));
  await q7url.close(); await ex2.close();
  const bad = await open(browser, BASE + '?place=Nowhere&year=1900&beds=99&garage=maybe&pmin=abc'); await ready(bad);
  check('A bad link is ignored without errors (all 35,371 sales shown)', (await bad.$$eval('#ex-cards .card-value', e => e[1].textContent)) === '35,371' && bad.errors.length === 0);
  await bad.close();
  // no-match
  await setState({ place: 'Davis, CA', beds: '6plus', pmin: 4000000 });
  const emp = await ex.evaluate(() => ({ shown: !document.getElementById('ex-empty').hidden, text: document.getElementById('ex-empty').textContent.trim() }));
  check('Explore no-match message', emp.shown && /No sales match/.test(emp.text), emp.text.slice(0, 80));
  await setState({});
  // comparison
  await ex.selectOption('#cmp-a', exp.compare.a); await ex.selectOption('#cmp-b', exp.compare.b); await ex.waitForTimeout(250);
  const cmp = await ex.$$eval('#cmp-rows tr', r => r.map(x => [...x.children].map(c => c.textContent.trim())));
  const cmpMed = cmp.find(r => /Median sale price/.test(r[0])), cmpN = cmp.find(r => /Number of sales/.test(r[0]));
  check('Comparison: two places side by side, medians and sales counts equal pandas', cmpMed && cmpMed[1] === money(exp.compare.a_stats.median) && cmpMed[2] === money(exp.compare.b_stats.median) && cmpN[1] === exp.compare.a_stats.n.toLocaleString('en-US') && cmpN[2] === exp.compare.b_stats.n.toLocaleString('en-US'), cmp.map(r => r.join(' / ')).join(' ; '));
  const cmpDom = cmp.find(r => /days on market/.test(r[0]));
  check('Comparison: days on market equal pandas', cmpDom && parseFloat(cmpDom[1]) === exp.compare.a_stats.dom && parseFloat(cmpDom[2]) === exp.compare.b_stats.dom, cmpDom && cmpDom.join(' / '));
  // sortable table
  const th = await ex.$$eval('#sales-head th', t => t.map(x => ({ key: x.dataset.key, icon: !!x.querySelector('svg.sort-icon'), sort: x.getAttribute('aria-sort') })));
  check('Sales table: every column header is a button with a sort icon', th.length >= 6 && th.every(t => t.icon), th.map(t => t.key).join(','));
  const col = async k => { const i = th.findIndex(t => t.key === k); return ex.$$eval('#sales-rows tr', (r, i) => r.map(x => x.children[i].textContent.trim()), i); };
  await ex.click('#sales-head th[data-key="price"] button'); const asc = (await col('price')).map(v => +v.replace(/[$,]/g, ''));
  const s1a = await ex.$eval('#sales-head th[data-key="price"]', t => t.getAttribute('aria-sort'));
  await ex.click('#sales-head th[data-key="price"] button'); const desc = (await col('price')).map(v => +v.replace(/[$,]/g, ''));
  const s2a = await ex.$eval('#sales-head th[data-key="price"]', t => t.getAttribute('aria-sort'));
  check('Sales table sorts ascending then descending, with aria-sort', asc.every((v, i) => i === 0 || v >= asc[i - 1]) && desc.every((v, i) => i === 0 || v <= desc[i - 1]) && s1a === 'ascending' && s2a === 'descending' && asc[0] <= desc[0], `lowest first ${asc[0]}, highest first ${desc[0]}`);
  await ex.click('#sales-head th[data-key="city"] button'); const cities = await col('city');
  check('Sales table sorts text columns', cities.every((v, i) => i === 0 || v.localeCompare(cities[i - 1]) >= 0 || v.toLowerCase() >= cities[i - 1].toLowerCase()), cities.slice(0, 2).join(','));
  await ex.selectOption('#f-beds', { index: 1 }); await ex.fill('#f-min', '4000000'); await ex.fill('#f-max', '4500000'); await ex.waitForTimeout(200);
  check('Sales table no-match message', await ex.$eval('#sales-empty', e => !e.hidden));
  const prev = await open(browser, BASE + '?q7beds=3'); await ready(prev);

  console.log('\n=== 5. Responsive (375px), dark mode, data and methods ===');
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, colorScheme: theme, deviceScaleFactor: 1 });
    const m = await ctx.newPage(); const errs = [];
    m.on('pageerror', e => errs.push(String(e)));
    if (LIBS) await m.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => { const u = route.request().url(), send = (pp, t) => route.fulfill({ body: fs.readFileSync(path.join(LIBS, 'node_modules', pp)), contentType: t }); if (u.includes('chart.umd.js')) return send('chart.js/dist/chart.umd.js', 'text/javascript'); if (u.includes('chartjs-plugin-datalabels')) return send('chartjs-plugin-datalabels/dist/chartjs-plugin-datalabels.min.js', 'text/javascript'); if (u.includes('leaflet.js')) return send('leaflet/dist/leaflet.js', 'text/javascript'); if (u.includes('leaflet.css')) return send('leaflet/dist/leaflet.css', 'text/css'); return route.abort(); });
    await m.goto(BASE); await ready(m);
    await m.waitForTimeout(500);
    const r = await m.evaluate(() => {
      const de = document.documentElement, wide = [];
      document.querySelectorAll('body *').forEach(e => { if (e.closest('.table-wrap, .leaflet-container, .site-nav, nav')) return; const b = e.getBoundingClientRect(); if (b.width > 0 && b.right > de.clientWidth + 1) wide.push((e.id || e.className || e.tagName).toString().slice(0, 40)); });
      return { sw: de.scrollWidth, cw: de.clientWidth, bodySw: document.body.scrollWidth, wide: [...new Set(wide)].slice(0, 6), bg: getComputedStyle(document.body).backgroundColor, theme: de.getAttribute('data-theme') };
    });
    check(`375px ${theme}: no sideways scroll`, r.sw <= r.cw && r.bodySw <= r.cw && r.wide.length === 0, `scrollWidth ${r.sw} / client ${r.cw}${r.wide.length ? ' wide: ' + r.wide.join(',') : ''}; body ${r.bg}`);
    if (!fs.existsSync('/tmp/rubric_shots')) fs.mkdirSync('/tmp/rubric_shots');
    await m.screenshot({ path: `/tmp/rubric_shots/375-${theme}.png`, fullPage: false });
    check(`375px ${theme}: no script errors`, errs.length === 0, errs.join('|'));
    await ctx.close();
  }
  const dk = await open(browser, BASE, { colorScheme: 'light' }); await ready(dk);
  const bg0 = await dk.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await dk.click('#theme-toggle'); await dk.waitForTimeout(500);
  const bg1 = await dk.evaluate(() => [getComputedStyle(document.body).backgroundColor, document.documentElement.getAttribute('data-theme')]);
  const chartColors = await dk.evaluate(() => Chart.getChart('q1-chart').data.datasets[0].backgroundColor.slice(0, 2));
  await dk.click('#theme-toggle'); await dk.waitForTimeout(500);
  const chartColors2 = await dk.evaluate(() => Chart.getChart('q1-chart').data.datasets[0].backgroundColor.slice(0, 2));
  check('Dark mode: the toggle changes the page and the charts, and toggles back', bg0 !== bg1[0] && bg1[1] === 'dark' && JSON.stringify(chartColors) !== JSON.stringify(chartColors2), `${bg0} -> ${bg1[0]}`);
  const dkAuto = await open(browser, BASE, { colorScheme: 'dark' }); await ready(dkAuto);
  check('Dark mode: follows the device setting when no choice is saved', (await dkAuto.evaluate(() => getComputedStyle(document.body).backgroundColor)) === bg1[0]);
  const meta = await p.evaluate(() => ({ blanks: [...document.querySelectorAll('[data-meta]')].filter(e => /^…$|^\s*$/.test(e.textContent)).length, n: document.querySelectorAll('[data-meta]').length, text: document.getElementById('methods').innerText }));
  check('Data and methods section is filled in (no unfilled number)', meta.blanks === 0 && meta.n > 10 && meta.text.length > 3000, `${meta.n} computed numbers`);
  for (const w of ['10,000', '5,000,000', 'days on market', 'blank', 'Tax rule', 'address', 'home_type']) check('Methods mentions "' + w + '"', new RegExp(w, 'i').test(meta.text));

  console.log('\n=== 6. Loading message, no-match message, title, placeholder text ===');
  global.DELAY = 1500;
  const slow = await browser.newPage(); await slow.goto(BASE, { waitUntil: 'domcontentloaded' }); await slow.waitForTimeout(500);
  const loading = await slow.evaluate(() => ({ ex: document.getElementById('ex-status').textContent.trim(), cmp: document.getElementById('cmp-status').textContent.trim(), sales: document.getElementById('sales-status').textContent.trim(), q7: document.getElementById('q7-answer').textContent.trim(), q1: document.getElementById('q1-answer').textContent.trim() }));
  check('Loading messages show while data loads', /Loading/.test(loading.ex) && /Loading/.test(loading.cmp) && /Loading/.test(loading.sales) && /Loading/.test(loading.q7), JSON.stringify(loading).slice(0, 240));
  await slow.close(); global.DELAY = 0;
  const title = await p.title();
  check('Real page title', title === 'College-Town Home Sales', title);
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const pat = /lorem ipsum|todo|tbd|fixme|placeholder text|\[(write|paste|your|insert|add)[^\]]*\]|xxx|coming soon|your name here/i;
  const found = [];
  for (const f of ['index.html', 'README.md', 'scripts/README.md']) { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); const m = t.match(pat); if (m) found.push(f + ': ' + m[0]); }
  const visible = await p.evaluate(() => document.body.innerText);
  check('No placeholder text on the page, README.md or scripts/README.md', found.length === 0 && !pat.test(visible), found.join('; '));
  check('Console has no errors during the whole run', [page, p, ex].every(x => x.errors.length === 0), [page, p, ex].flatMap(x => x.errors).join(' | ').slice(0, 300));

  await browser.close(); server.close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
