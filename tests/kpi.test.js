/* KPI & Dashboard page (kpi.html): the tab and heading, Browse (dashboards and KPI reports), the PDF, Excel and Power BI viewers, restricted files, and search.
   All the files are samples with made-up numbers (kpiFiles in km-data.js, CASS-KM/kpi/*.pdf, CASS-KM/dash/workbooks.js). */
const { BASE, ok, sleep, newContext, adminLogin, run } = require('./helpers');
run(async browser => {
  const errors = []; const ctx = await newContext(browser, { errors }); const p = await ctx.newPage();
  const go = async url => { await p.goto('about:blank'); await p.goto(BASE + url); await p.waitForSelector('#browse .dr-row, #browse .rs, #browse .empty'); await sleep(150) };
  const rows = () => p.locator('#browse .dr-row').evaluateAll(a => a.map(x => x.innerText.replace(/\s*\n\s*/g, ' | ')));
  const hits = () => p.locator('#browse .rs .rn').allInnerTexts();
  const search = async q => { await p.fill('#kq', q); await sleep(150); return hits() };
  const pdfReady = () => p.waitForSelector('.pdfpg canvas[width]:not([width="0"])', { timeout: 15000 });
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const NOV = { CO: '11. [CO] Monthly Performance Review - Nov 2026', CP: '11. [C&P] Monthly Performance Review - Nov 2026', FA: '11. [F&A] Monthly Performance Review - Nov 2026', HR: '11. [HR] Monthly Performance Review - Nov 2026' };

  console.log('1. Tab, heading, Browse and the empty viewer');
  await go('kpi.html');
  const top = await p.evaluate(() => ({ title: document.title, tabs: [...document.querySelectorAll('.tabbar .nav a')].map(a => a.textContent), on: [...document.querySelectorAll('.tabbar .nav a.on')].map(a => a.textContent + '>' + a.getAttribute('href')), h1: document.querySelector('.hero h1').textContent, eyebrow: document.querySelector('.hero .eyebrow').textContent, ph: document.querySelector('#kq').placeholder }));
  ok(top.tabs[4] === 'KPI & Dashboard' && top.on.join() === 'KPI & Dashboard>kpi.html', 'the last tab is “KPI & Dashboard”, underlined on this page');
  ok(top.h1 === 'KPI & Dashboard' && top.eyebrow === 'Performance' && top.title === 'CASS KPI & Dashboard', 'the heading and the page title say “KPI & Dashboard”');
  ok(top.ph === 'e.g. billing creation accuracy november 2026 CO', 'the search box has the example placeholder');
  const sel = await p.evaluate(() => ({ m: [...document.querySelectorAll('#kmonth option')].map(o => o.textContent), y: [...document.querySelectorAll('#kyear option')].map(o => o.textContent) }));
  ok(sel.m.length === 13 && sel.m[0] === 'All months' && sel.m[1] === 'January' && sel.m[12] === 'December' && sel.y.join() === 'All years,2026', 'Month (All months, January to December) and Year (All years, 2026) drop-downs');
  let r = await rows();
  ok(r.length === 2 && /^1 \| Dashboards \| 4 dashboards · Excel and Power BI/.test(r[0]) && /^2 \| KPI reports \| Monthly Performance Review · 24 files/.test(r[1]), 'Browse starts with Dashboards (4) and KPI reports (24 files)');
  ok(/Pick what you want to see/.test(await p.locator('#viewer').innerText()) && await p.locator('#viewer .btn').allInnerTexts().then(a => a.join() === 'Browse dashboards,Browse KPI reports'), 'the viewer says “Pick what you want to see” with the two Browse buttons');
  ok(/Mockup: sample files with made-up numbers\. In CASS Connect each file is shown straight from SharePoint or Power BI/.test(await p.locator('.left > .note').innerText()), 'the mockup note sits under the Browse panel');
  await p.click('[data-act="browse-dash"]'); await sleep(100);
  ok((await rows()).length === 4 && /^CO \|/.test((await rows())[0]), 'the “Browse dashboards” button opens the dashboards list of towers');

  console.log('2. Dashboards');
  await go('kpi.html'); await p.click('[data-nav="kind:dash"]');
  r = await rows();
  ok(r.length === 4 && /^CO \| Customer Operations \| 2 dashboards/.test(r[0]) && /^C&P \| Contract & Procurement \| 2 dashboards/.test(r[1]) && /^F&A \| Finance & Accounting \| No dashboards yet/.test(r[2]) && /^HR \| Human Resources \| No dashboards yet/.test(r[3]), 'CO and C&P have 2 dashboards each, F&A and HR none');
  await p.click('[data-nav="tower:3"]'); ok(/No dashboards for Finance & Accounting yet\./.test(await p.locator('#browse').innerText()), 'F&A: “No dashboards for Finance & Accounting yet.”');
  await p.click('[data-nav="back"]'); await p.click('[data-nav="tower:1"]');
  r = await rows();
  ok(r.length === 2 && /Uploaded 11 Dec 2026/.test(r.join()) && /Last refreshed 18 Dec 2026/.test(r.join()), 'CO lists its Excel tracker (Uploaded …) and its Power BI dashboard (Last refreshed …)');
  await p.click('[data-open="dash-co-invoice-submission-dashboard"]'); await p.waitForSelector('.pbcard');
  ok(await p.locator('.vtitle').innerText() === '[CO] Invoice Submission Dashboard' && /Power BI/.test(await p.locator('.vmeta').innerText()) && /Last refreshed 18 Dec 2026/.test(await p.locator('.vmeta').innerText()), 'Power BI: name as the title, tower and format badges, last-refreshed date');
  ok(await p.locator('.pbcard').count() === 4 && await p.locator('.pbcanvas .vis svg').count() === 2, 'Power BI Overview shows 4 cards and 2 charts');
  const cards = () => p.locator('.pbcard').evaluateAll(a => a.map(x => x.innerText.replace(/\n+/g, ': ')));
  ok(same(await cards(), ['Invoices submitted: 1,284', 'Submitted on time: 94.6%', 'Rejected by portal: 23', 'Avg days to submit: 1.8 days']), 'the four cards: 1,284 · 94.6% · 23 · 1.8 days');
  ok(same(await p.locator('.pbslc button').allInnerTexts(), ['All', 'APS', 'ACE', 'AMS']) && await p.locator('.pbtab').allInnerTexts().then(a => a.join() === 'Overview,By customer'), 'the Company slicer (All, APS, ACE, AMS) and the report-page tabs (Overview, By customer)');
  await p.click('[data-co="APS"]'); await sleep(100);
  ok((await cards())[0] === 'Invoices submitted: 616', 'the Company slicer changes “1,284” to “616” for APS');
  await p.click('[data-co="All"]'); await p.click('[data-pg="1"]'); await sleep(100);
  ok(await p.locator('.pbt tbody tr').count() === 5 && await p.locator('.vis h4').allInnerTexts().then(a => a.join() === 'Invoice submission by customer,Rejections by reason'), 'the “By customer” page has the table (5 customers) and “Rejections by reason”');
  await p.click('[data-p="open"]'); ok(/Mockup/.test(await p.locator('#toast').innerText()), '“Open in Power BI” shows the mockup message');
  await p.click('[data-nav="back"]').catch(() => {});
  await go('kpi.html?report=dash-co-order-to-invoice-tracker'); await p.waitForSelector('.xl');
  ok(await p.locator('.vtitle').innerText() === '[CO] Order to Invoice Tracker' && /Excel/.test(await p.locator('.vmeta').innerText()) && /Uploaded 11 Dec 2026/.test(await p.locator('.vmeta').innerText()), 'Excel: name as the title, tower and format badges, uploaded date');
  ok(same(await p.locator('.xltab').allInnerTexts(), ['Summary', 'Orders']), 'the Excel tracker has the sheet tabs Summary and Orders');
  const xl = await p.evaluate(() => ({ cols: [...document.querySelectorAll('.xl thead th')].slice(1, 7).map(x => x.textContent).join(''), head: [...document.querySelectorAll('.xl td.hd')].map(x => x.textContent), headBg: getComputedStyle(document.querySelector('.xl td.hd')).backgroundColor, num: getComputedStyle(document.querySelector('.xl td.num')).textAlign, stamp: document.querySelector('.xl td.stamp').textContent }));
  ok(xl.cols === 'ABCDEF' && xl.head[0] === 'Month' && xl.head.length === 6 && xl.headBg === 'rgb(15, 35, 66)' && xl.num === 'right' && /^SAMPLE – DUMMY DATA/.test(xl.stamp), 'the grid has column letters, a dark-navy header row, right-aligned numbers and the sample stamp');
  await p.click('[data-s="1"]'); await sleep(100);
  ok(await p.locator('.xl tbody tr').count() >= 41 && await p.locator('.xltab[aria-selected="true"]').innerText() === 'Orders', 'the Orders sheet opens (40 orders)');
  const dl = p.waitForEvent('download'); await p.click('[data-x="dl"]');
  ok((await dl).suggestedFilename() === '[CO] Order to Invoice Tracker.xlsx', 'Download saves “[CO] Order to Invoice Tracker.xlsx”');
  await p.click('[data-x="open"]'); ok(/Mockup/.test(await p.locator('#toast').innerText()), '“Open in Excel” shows the mockup message');

  console.log('3. KPI reports');
  const label = { 1: 'CO', 2: 'C&P', 3: 'F&A', 4: 'HR' }, months = ['Nov', 'Oct', 'Sep', 'Aug', 'Jul', 'Jun'];
  for (const t of [1, 2, 3, 4]) {
    await go('kpi.html'); await p.click('[data-nav="kind:mpr"]'); await p.click(`[data-nav="tower:${t}"]`);
    const names = await p.locator('#browse .dr-row .nm').evaluateAll(a => a.map(x => x.childNodes[0].textContent));
    const want = months.map((m, i) => `${String(11 - i).padStart(2, '0')}. [${label[t]}] Monthly Performance Review - ${m} 2026`);
    ok(same(names, want), label[t] + ': 6 months, newest first, named like “' + want[0] + '”');
  }
  await go('kpi.html'); await p.click('[data-nav="kind:mpr"]');
  r = await rows(); ok(r.length === 4 && r.every(x => /6 months · Jun–Nov 2026/.test(x)), 'each tower shows “6 months · Jun–Nov 2026”');
  await p.click('[data-nav="tower:1"]'); await p.click('[data-open="kpi-co-2026-11"]'); await pdfReady();
  ok(await p.locator('.vtitle').innerText() === NOV.CO && /Customer Operations/.test(await p.locator('.vmeta').innerText()) && /Uploaded \d+ Dec 2026/.test(await p.locator('.vmeta').innerText()), 'the report opens: name as the title, tower and format badges, uploaded date');
  ok(/Page 1 of 2/.test(await p.locator('#pgn').innerText()) && await p.locator('.pdfpg').count() === 2, 'the PDF is drawn in the page (Page 1 of 2)');
  ok(await p.locator('#browse .dr-row.on').count() === 1 && /^11\. \[CO\]/.test(await p.locator('#browse .dr-row.on').innerText()), 'the open report is marked in the Browse list');
  const opts = await p.locator('#vper option').allInnerTexts();
  ok(opts[0] === 'Nov 2026 (latest)' && opts.filter(x => /latest/.test(x)).length === 1 && opts.length === 6, 'the Period drop-down lists 6 months, newest first, with “(latest)” on Nov 2026');
  ok(await p.locator('.bar-note').count() === 0, 'the latest month shows no “earlier month” note');
  const w0 = await p.locator('.pdfpg').first().evaluate(e => e.offsetWidth); await p.click('[data-z="in"]'); const w1 = await p.locator('.pdfpg').first().evaluate(e => e.offsetWidth); await p.click('[data-z="fit"]');
  ok(w1 > w0 && await p.locator('.pdfpg').first().evaluate(e => e.offsetWidth) === w0, 'zoom in makes the pages larger and Fit width brings them back');
  ok(await p.locator('a[download]').getAttribute('download') === NOV.CO + '.pdf' && await p.locator('a[target="_blank"]').getAttribute('href') === 'kpi/co-2026-11.pdf', 'Download is named “<name>.pdf” and “Open in new tab” points at the PDF');
  await p.selectOption('#vper', 'kpi-co-2026-08'); await sleep(250);
  ok(await p.locator('.vtitle').innerText() === '08. [CO] Monthly Performance Review - Aug 2026' && /You're viewing an earlier month\. Go to the latest: Nov 2026/.test(await p.locator('.bar-note').innerText()), 'an older month shows the yellow “You’re viewing an earlier month” note');
  ok(await p.locator('.bar-note').evaluate(e => getComputedStyle(e).backgroundColor) !== 'rgba(0, 0, 0, 0)', 'the note is a coloured bar');
  await p.click('.bar-note [data-latest]'); await sleep(250);
  ok(await p.locator('.vtitle').innerText() === NOV.CO && await p.locator('.bar-note').count() === 0, '“Go to the latest” returns to Nov 2026');
  await go('kpi.html?report=kpi-fa-2026-11'); await pdfReady();
  ok(/Page 1 of 3/.test(await p.locator('#pgn').innerText()) && /PowerPoint/.test(await p.locator('.vmeta').innerText()), 'the F&A review is a 3-slide deck (format PowerPoint)');
  await go('kpi.html'); await p.click('[data-nav="kind:mpr"]'); await p.click('[data-nav="tower:4"]');
  ok(/06\. \[HR\] Monthly Performance Review - Jun 2026[\s\S]*Requires access/.test(await p.locator('#browse').innerText()), 'HR Jun 2026 is listed with “Requires access”');
  await p.click('[data-open="kpi-hr-2026-06"]'); await sleep(250);
  ok(await p.locator('.vtitle').innerText() === '06. [HR] Monthly Performance Review - Jun 2026' && /You don't have access to this file/.test(await p.locator('#vbody').innerText()) && /Only people who have been given access can open it\./.test(await p.locator('#vbody').innerText()), 'HR Jun 2026 shows “You don’t have access to this file”');
  ok(await p.locator('#vbody .pdfpg').count() === 0 && await p.locator('#vbody [data-act="request"]').innerText() === 'Request access', 'there is a “Request access” button and no PDF is loaded');
  await p.click('[data-act="request"]'); ok(/Mockup/.test(await p.locator('#toast').innerText()), '“Request access” shows the mockup message');
  await go('kpi.html?report=nope'); ok(/We could not find that file/.test(await p.locator('#viewer').innerText()), 'an unknown ?report= id gives a friendly message');

  console.log('4. Search');
  await go('kpi.html');
  let h = await search('billing creation accuracy november 2026 CO');
  ok(same(h, [NOV.CO]), '“billing creation accuracy november 2026 CO” finds only ' + NOV.CO);
  const chips = await p.locator('.understood .ch').allInnerTexts();
  ok(chips.join('|').replace(/\n/g, ' ') === 'Tower: CO|Month: Nov|Year: 2026|Inside the file: billing creation accuracy', 'chips show what was understood: Tower, Month, Year, Inside the file');
  ok(/Page 1/.test(await p.locator('.rs .loc').innerText()) && await p.locator('.rs .sn mark').count() >= 3, 'the result shows a snippet with the match highlighted and “Page 1”');
  h = await search('96.1');
  /* the sample C&P supplier scorecard also has a score of 96.1 (Supplier 08), so the Excel tracker is found too; among the KPI reports only the CO review has it */
  ok(same(h.filter(x => /Monthly Performance Review/.test(x)), [NOV.CO]) && same(h.filter(x => !/Monthly Performance Review/.test(x)), ['[C&P] Supplier Performance Tracker']), '“96.1” finds ' + NOV.CO + ' (the only KPI report with it) and the C&P tracker, whose Supplier 08 scored 96.1');
  h = await search('12480'); ok(same(h, [NOV.FA]), '“12480” finds only ' + NOV.FA);
  h = await search('12,480'); ok(same(h, [NOV.FA]), '“12,480” finds it too');
  h = await search('41'); ok(h.length > 0, '“41” finds files containing the number 41');
  h = await search('1241'); ok(h.length === 0, '“1241” finds nothing: “41” is not matched inside “1241”');
  h = await search('contract and procurement october'); ok(same(h, ['10. [C&P] Monthly Performance Review - Oct 2026']), '“contract and procurement october” finds only 10. [C&P] … Oct 2026');
  h = await search('rejected by portal'); ok(same(h, ['[CO] Invoice Submission Dashboard']), '“rejected by portal” finds the CO Invoice Submission Dashboard');
  ok(/Report page “Overview”/.test(await p.locator('.rs .loc').innerText()), 'it says where: Report page “Overview”');
  h = await search('excel'); ok(same([...h].sort(), ['[C&P] Supplier Performance Tracker', '[CO] Order to Invoice Tracker']), '“excel” finds the 2 Excel dashboards');
  h = await search('power bi'); ok(h.length === 2 && h.every(x => /Invoice Submission Dashboard|PO Process Monitoring/.test(x)), '“power bi” finds the 2 Power BI dashboards');
  h = await search('mpr hr sept'); ok(same(h, ['09. [HR] Monthly Performance Review - Sep 2026']), '“mpr hr sept” finds HR Sep 2026 (“sept” is understood as September)');
  h = await search('finance'); ok(h.length === 6 && h.every(x => /\[F&A\]/.test(x)), '“finance” is understood as the F&A tower');
  h = await search('hr restricted'); ok(h.length === 0 && /No file matches/.test(await p.locator('#browse').innerText()), 'a word that is in no file: “No file matches”');
  h = await search('target nonexistentword'); ok(h.length > 0 && /No file contains all of the words/.test(await p.locator('.partial').innerText()), 'if no file has every word, files with some of the words are shown, with a note');
  h = await search('billing zzzz'); ok(h.length > 0 && /some of them/.test(await p.locator('.partial').innerText()), 'a mix of a found word and an unknown word also falls back to some of the words');
  h = await search('HR');
  ok(h.length === 6 && !h.some(x => /Dashboard|Tracker/.test(x)), '“HR” lists the 6 HR reports (restricted ones are found by name)');
  ok(await p.locator('.rs .pill.lk').count() === 2, 'the 2 restricted HR reports show “Requires access”');
  await p.fill('#kq', ''); await sleep(100);

  h = await search('supplier 07');
  ok(h.includes('[C&P] Supplier Performance Tracker'), '“supplier 07” finds the C&P Supplier Performance Tracker');
  await p.locator('#browse .rs', { hasText: '[C&P] Supplier Performance Tracker' }).first().click(); await p.waitForSelector('.xl');
  ok(await p.locator('.vtitle').innerText() === '[C&P] Supplier Performance Tracker' && /found on sheet “Scorecard”/.test(await p.locator('.bar-note').innerText()), 'opening it jumps to the Scorecard sheet and shows “🔎 … found on sheet”');
  ok(await p.locator('.xl td.hit').count() === 1 && await p.locator('.xl td.hit').innerText() === 'Supplier 07' && await p.locator('.xltab[aria-selected="true"]').innerText() === 'Scorecard', 'exactly one cell is highlighted: “Supplier 07”');
  h = await search('rejections wrong po number');
  await p.locator('#browse .rs').first().click(); await p.waitForSelector('.pbcanvas .vis');
  ok(await p.locator('.pbtab[aria-selected="true"]').innerText() === 'By customer' && await p.locator('.vis.hit').count() === 1 && await p.locator('.vis.hit h4').innerText() === 'Rejections by reason', 'a Power BI result opens the right report page and highlights the matching visual');
  h = await search('bar chart lead time CO oct'); await p.locator('#browse .rs').first().click(); await pdfReady(); await sleep(500);
  ok(/found on page 2/.test(await p.locator('.bar-note').last().innerText()) && /Page 2 of 2/.test(await p.locator('#pgn').innerText()), 'a PDF result jumps to the right page and says “found on page 2”');

  await p.click('[data-act="clear"]'); await sleep(150);
  await p.selectOption('#kmonth', '10'); await sleep(150);
  h = await hits(); ok(h.length === 4 && h.every(x => /^10\. \[/.test(x) && /Oct 2026$/.test(x)), 'Month = October lists 4 files (one report per tower)');
  await p.selectOption('#kyear', '2026'); await sleep(100); ok((await hits()).length === 4, 'Month = October and Year = 2026 still list 4 files');
  await p.fill('#kq', 'excel'); await sleep(150); ok((await hits()).length === 2, 'asking for “excel” brings the dashboards back, whatever the month');
  await p.click('[data-act="clear"]'); await sleep(200);
  const reset = await p.evaluate(() => ({ q: document.querySelector('#kq').value, m: document.querySelector('#kmonth').value, y: document.querySelector('#kyear').value, rs: document.querySelectorAll('#browse .rs').length, rows: [...document.querySelectorAll('#browse .dr-row')].map(x => x.innerText.replace(/\s*\n\s*/g, ' | ')), focus: document.activeElement.id }));
  ok(reset.q === '' && reset.m === '' && reset.y === '' && reset.rs === 0 && reset.rows.length === 2 && /^1 \| Dashboards/.test(reset.rows[0]) && reset.focus === 'kq', '“Clear search” empties the box, Month and Year and returns Browse to Dashboards / KPI reports');

  console.log('5. Light and dark mode, phone');
  for (const scheme of ['light', 'dark']) {
    const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: scheme }); const q = await c2.newPage();
    q.on('pageerror', e => errors.push('pageerror ' + e.message)); q.on('console', m => { if (m.type() === 'error') errors.push('console ' + m.text()) });
    await q.goto(BASE + 'kpi.html?report=dash-co-invoice-submission-dashboard'); await q.waitForSelector('.pbcard');
    const c = await q.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, card: getComputedStyle(document.querySelector('.pbcard')).backgroundColor, ink: getComputedStyle(document.querySelector('.pbcard .cv')).color, inp: getComputedStyle(document.querySelector('#kq')).color }));
    ok(c.bg === (scheme === 'dark' ? 'rgb(9, 23, 43)' : 'rgb(238, 243, 250)') && c.card === (scheme === 'dark' ? 'rgb(15, 36, 64)' : 'rgb(255, 255, 255)') && c.card !== c.ink, scheme + ' mode: the page and the Power BI cards use the site’s ' + scheme + ' colours');
    ok(c.inp === 'rgb(15, 35, 66)' || c.inp === 'rgb(228, 237, 250)', scheme + ' mode: text typed in the search box is readable (not white on white)');
    await c2.close();
  }
  const ph = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const m = await ph.newPage();
  m.on('pageerror', e => errors.push('pageerror ' + e.message)); m.on('console', x => { if (x.type() === 'error') errors.push('console ' + x.text()) });
  for (const u of ['kpi.html', 'kpi.html?report=dash-co-order-to-invoice-tracker', 'kpi.html?report=dash-cp-po-process-monitoring', 'kpi.html?report=kpi-co-2026-11']) {
    await m.goto(BASE + u); await m.waitForSelector('#vbody *, .vempty'); await sleep(700);
    const g = await m.evaluate(() => ({ w: document.documentElement.scrollWidth, browse: document.querySelector('.side').getBoundingClientRect().top, view: document.querySelector('#viewer').getBoundingClientRect().top }));
    ok(g.w <= 390 && g.browse < g.view, 'phone: ' + u + ' does not scroll sideways and Browse sits above the viewer');
  }
  await ph.close();

  console.log('6. Admin Publish keeps the KPI & Dashboard data');
  {
    const ac = await newContext(browser, { errors }); const ap = await ac.newPage();
    ap.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('admin console ' + m.text()) });
    await adminLogin(ap);
    const r = await ap.evaluate(() => {
      const pub = PUB.kpiFiles.length, dr = (DR.kpiFiles || []).length;
      const P = preparePublish(), pubd = (P.data.kpiFiles || []).length;
      const file = buildFile(P.data), body = JSON.parse(file.slice(file.indexOf('window.KM_DATA =') + 16, file.lastIndexOf('}') + 1));
      /* an older draft saved before kpiFiles existed */
      delete DR.kpiFiles; const old = JSON.parse(JSON.stringify(DR));
      const out = buildFile(old), body2 = JSON.parse(out.slice(out.indexOf('window.KM_DATA =') + 16, out.lastIndexOf('}') + 1));
      return { pub, dr, pubd, inFile: (body.kpiFiles || []).length, same: JSON.stringify(body.kpiFiles) === JSON.stringify(PUB.kpiFiles), keys: Object.keys(body).length, listed: KEYS.includes('kpiFiles') && OPTIONAL_KEYS.includes('kpiFiles'), oldHas: 'kpiFiles' in body2 };
    });
    ok(r.pub === 28 && r.dr === 28, 'the admin draft starts with all 28 KPI & Dashboard entries from the published file');
    ok(r.pubd === 28 && r.inFile === 28 && r.same, 'Publish writes all 28 entries into the new km-data.js, unchanged');
    ok(r.listed, 'kpiFiles is a known key, and optional so that older files and drafts still load');
    /* a draft saved before the KPI page existed picks the entries up from the published file when the admin loads */
    await ap.evaluate(() => { const d = JSON.parse(localStorage.getItem('cassKM.draft')); delete d.kpiFiles; localStorage.setItem('cassKM.draft', JSON.stringify(d)); localStorage.setItem('cassKM.draftMeta', JSON.stringify({ n: 1 })) });
    await ap.reload(); await sleep(600);
    if (await ap.locator('#lu').count()) await adminLogin(ap);
    ok(await ap.evaluate(() => (DR.kpiFiles || []).length) === 28, 'an older draft without kpiFiles picks them up from the published file');
    await ac.close();
  }

  console.log('7. Errors');
  await ctx.close();
  ok(errors.length === 0, 'no browser errors on any of these pages' + (errors.length ? ' — ' + errors.slice(0, 3).join(' | ') : ''));
});
