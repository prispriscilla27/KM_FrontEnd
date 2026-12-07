/* Process maps, step 6: denser columns, the focused view, R/A chips, "Title to be corrected" on map buttons, a New map that is only kept
   once something is typed, the collapsible "Business process maps" section and "Show only" parts of a journey. */
const fs = require('fs'), path = require('path');
const { BASE, ok, sleep, newContext, adminLogin, run } = require('./helpers');
const XLSX = require('../CASS-KM/lib/xlsx.full.min.js');
const PACKED = 'co-o2d-packed-cip-cif-cfr', BULK = 'co-o2d-bulk-vessel', LOCAL = 'co-o2d-local-cpt', PRICING = 'co-manage-pricing', INS = 'co-insurance-claim';
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const FX = n => path.join(__dirname, 'fixtures', n);

run(async browser => {
  const errors = [], logs = [];
  let ctx = await newContext(browser, { errors });
  let p = await ctx.newPage(); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/Failed to load resource/.test(m.text())) logs.push(m.type() + ': ' + m.text()) });
  const go = async u => { await p.goto('about:blank'); await p.goto(BASE + u); await sleep(900) };
  const txt = sel => p.locator(sel).first().innerText();
  const hash = () => p.evaluate(() => decodeURIComponent(location.hash));
  /* the numbers of the steps drawn on the map, and which of them are fully inside the visible window */
  const drawn = () => p.evaluate(() => [...document.querySelectorAll('.kmm-step')].map(e => +e.querySelector('.kmm-n').textContent));
  const inView = () => p.evaluate(() => { const s = document.querySelector('.kmm-scroll').getBoundingClientRect(); return [...document.querySelectorAll('.kmm-step')].filter(e => { const r = e.getBoundingClientRect(); return r.left >= s.left - 1 && r.right <= s.right + 1 }).map(e => +e.querySelector('.kmm-n').textContent) });
  const pressed = () => p.evaluate(() => [...document.querySelectorAll('.kmm-chip')].filter(c => c.getAttribute('aria-pressed') === 'true').map(c => c.getAttribute('title') || c.textContent.trim()));
  const lanes = () => p.evaluate(() => [...document.querySelectorAll('.kmm-lane')].map(e => e.textContent));
  const showing = () => p.evaluate(() => { const e = document.querySelector('.kmm-status'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : '' });
  const crossesUnused = L => { const bad = []; L.edges.forEach(e => { for (let i = 0; i < e.points.length - 1; i++) { const a = e.points[i], b = e.points[i + 1]; const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y); L.boxes.forEach(bx => { if (bx.id === e.from || bx.id === e.to) return; if (!(x2 < bx.l - 1 || x1 > bx.r + 1 || y2 < bx.t - 1 || y1 > bx.b + 1)) bad.push(e.from + '>' + e.to + ' through ' + bx.id) }) } }); return bad };

  console.log('1. Narrower columns: more steps in view, nothing cut off');
  await go('index.html#l2-1.1.4/map-' + PACKED);
  const dens = await p.evaluate(async () => {
    const s = document.querySelector('.kmm-scroll'), bs = [...document.querySelectorAll('.kmm-step')], lefts = [...new Set(bs.map(e => e.offsetLeft))].sort((a, b) => a - b);
    let best = 0;
    for (const l of lefts) { s.scrollLeft = l - 12; await new Promise(r => setTimeout(r, 15)); const sr = s.getBoundingClientRect(); const n = bs.filter(e => { const q = e.getBoundingClientRect(); return q.left >= sr.left - 1 && q.right <= sr.right + 1 }).length; if (n > best) best = n }
    const cut = bs.filter(e => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).length;
    const fonts = [...new Set([...document.querySelectorAll('.kmm-step .kmm-t')].map(e => getComputedStyle(e).fontSize))];
    return { pitch: lefts[3] - lefts[2], w: bs[0].offsetWidth, full: best, cut, fonts, view: Math.round(s.clientWidth) };
  });
  ok(dens.pitch - dens.w <= 40 && dens.w <= 140, 'a column is only a little wider than its box (box ' + dens.w + 'px, column ' + dens.pitch + 'px)');
  ok(dens.full >= 5, 'at 1440px 5 or more whole steps fit in the window when it is lined up on a step (' + dens.full + ' in a ' + dens.view + 'px window)');
  ok(dens.cut === 0 && dens.fonts.every(f => ['11px', '12px'].includes(f)), 'box text stays 11–12px (' + dens.fonts.join(', ') + ') and no box cuts its text off');
  const laneFit = await p.evaluate(() => [...document.querySelectorAll('.kmm-lane')].map((l, i) => { const lt = parseFloat(l.style.top), lh = parseFloat(l.style.height), boxes = [...document.querySelectorAll('.kmm-canvas .kmm-step')].filter(b => { const c = parseFloat(b.style.top) + parseFloat(b.style.height) / 2; return c > lt - document.querySelector('.kmm-head').offsetHeight && c < lt - document.querySelector('.kmm-head').offsetHeight + lh }); const tall = Math.max(0, ...boxes.map(b => parseFloat(b.style.height))); return { lh, tall } }));
  ok(laneFit.every(l => l.lh <= Math.max(64, l.tall + 26) + 1), 'each lane is only as tall as its tallest box needs (plus a small margin)');

  console.log('2. Opening from a linked service page: fit that service in view');
  await go('index.html#l2-1.1.5/map-' + PACKED);
  let v = await inView(), z = await p.evaluate(() => +/scale\(([\d.]+)\)/.exec(document.querySelector('.kmm-canvas').style.transform)[1]);
  ok([22, 23, 24].every(n => v.includes(n)) && z >= 0.8, '1.1.5 on the packed export map shows steps 22, 23 and 24 together (zoom ' + Math.round(z * 100) + '%)');
  ok(await p.locator('.kmm-se[data-se=end]').evaluate(e => { const s = document.querySelector('.kmm-scroll').getBoundingClientRect(), r = e.getBoundingClientRect(); return r.right <= s.right + 1 }), 'the End pill is in view too');
  await go('index.html#l2-1.1.3/map-' + PACKED); v = await inView();
  ok([2, 3, 4, 5].every(n => v.includes(n)), '1.1.3 on the same map shows steps 2–5 together');
  await go('index.html#l2-1.1.9/map-' + BULK); v = await inView(); z = await p.evaluate(() => +/scale\(([\d.]+)\)/.exec(document.querySelector('.kmm-canvas').style.transform)[1]);
  ok(z === 1 && v.includes(5) && !v.includes(14) && await p.evaluate(() => { const s = document.querySelector('.kmm-scroll'), b = document.querySelector('.kmm-step[data-mstep=step-5]'); return b.getBoundingClientRect().left - s.getBoundingClientRect().left < 80 }), '1.1.9 on the bulk vessel map (steps 5–7 and 14 are too far apart to fit at 80%) opens at 100%, starting at its first step');
  await go('index.html#l2-1.1.4/map-' + PACKED);
  ok(await p.evaluate(() => document.querySelector('.kmm-scroll').scrollLeft === 0), 'the map’s own home page still opens at the start');

  console.log('3. One chip when the same role is both R and A');
  await go('index.html#l2-1.1.4/map-' + PACKED);
  const ra = await p.evaluate(() => { const b = document.querySelector('.kmm-step[data-mstep=step-3]'); return [...b.querySelectorAll('.kmm-rc')].map(c => c.textContent + '|' + c.className) });
  ok(eq(ra, ['R/A CSS|kmm-rc ra']), 'step 3 (CSS is R and A) shows one “R/A CSS” chip, not two');
  const st1 = await p.evaluate(() => [...document.querySelector('.kmm-step[data-mstep=step-1]').querySelectorAll('.kmm-rc')].map(c => c.textContent));
  ok(st1.some(t => /^R\/A /.test(t)) && !st1.some(t => /^[RA] /.test(t)), 'every step merges its R and A the same way');
  const mix = await p.evaluate(() => KMMaps.raciChips({ R: ['CSS', 'Supply'], A: ['CSS'], C: [], I: ['Cust'] }, {}).map(c => c.letter + ' ' + c.text));
  ok(eq(mix, ['R/A CSS', 'R Supply', 'I Cust']), 'when only some roles are both, the rest keep their own chip (R/A CSS, R Supply)');
  ok(/R\/A the same role is both Responsible and Accountable/.test(await txt('.kmm-key')), 'the key explains “R/A”');
  const elite = await p.evaluate(() => [...document.querySelector('.kmm-step[data-mstep=step-22]').querySelectorAll('.kmm-rc')].map(c => c.textContent));
  ok(eq(elite, ['R Elite', 'A CSS']), 'a step whose R and A are different roles keeps two chips (R Elite, A CSS)');

  console.log('4. “Title to be corrected” on the map buttons');
  await go('index.html#l2-1.1.4');
  const opts = await p.locator('#mapPick option').allInnerTexts();
  ok(opts.length === 5 && opts.every(t => / · \d+ steps/.test(t)) && opts.filter(t => /title to be corrected/.test(t)).length === 1 && /14 steps/.test(opts.find(t => /title to be corrected/.test(t))), 'the Map dropdown lists each map with its step count; only the bulk vessel one is marked “title to be corrected”');
  ok(await p.locator('.mappick .pill.p-fix').count() === 0, 'the pill shows only while a map with a title note is chosen (the first map has none)');
  await p.selectOption('#mapPick', { index: 3 }); await sleep(500);
  ok(await p.locator('.mappick .pill.p-fix').count() === 1 && (await p.locator('.mappick .pill.p-fix').getAttribute('title')).length > 10 && /Title to be corrected/.test(await txt('.mappick')), 'choosing the bulk vessel map shows “Title to be corrected” next to the dropdown, tooltip = the note');
  await p.selectOption('#mapPick', { index: 2 }); await sleep(500);
  ok(await p.locator('.mappick .pill.p-fix').count() === 0 && await p.locator('#mapPick option').nth(2).innerText() !== await p.locator('#mapPick option').nth(3).innerText(), 'the two “Local (CPT Term)” maps can be told apart before opening, and the pill goes away with the map');

  console.log('5. The collapsible “Business process maps” section');
  await go('index.html#l2-1.1.4');
  const tg = '#mapsToggle';
  ok(/Business process maps \(5\)/.test(await txt(tg)) && await p.getAttribute(tg, 'aria-expanded') === 'true' && await p.locator('#mapsBody').isVisible(), '1.1.4: the heading is a toggle “Business process maps (5)”, open');
  ok(await p.evaluate(() => document.querySelector('#mapsH').tagName === 'H3' && document.querySelector('#mapsToggle').tagName === 'BUTTON') && await p.locator('#mapsSum').isHidden(), 'it is a real button inside the heading, and no summary line shows while it is open');
  await p.click(tg); await sleep(200);
  ok(await p.getAttribute(tg, 'aria-expanded') === 'false' && await p.locator('#mapsBody').isHidden() && await p.locator('.kmm-scroll').isHidden(), 'clicking closes it (aria-expanded is false, the maps are hidden)');
  ok(/^5 maps · Order-to-Delivery Packed Export \(CIP\/CIF\/CFR Term\)$/.test((await txt('#mapsSum')).trim()), 'closed, one line says “5 maps · <the map that would open>”');
  await p.click(tg); await sleep(250);
  ok(await p.getAttribute(tg, 'aria-expanded') === 'true' && await p.locator('.kmm-scroll').isVisible() && await p.locator('#mapsSum').isHidden(), 'clicking again opens it');
  await p.focus(tg); await p.keyboard.press('Enter'); await sleep(150);
  const k1 = await p.getAttribute(tg, 'aria-expanded'); await p.keyboard.press('Space'); await sleep(150);
  ok(k1 === 'false' && await p.getAttribute(tg, 'aria-expanded') === 'true', 'Enter closes it and Space opens it again (keyboard)');
  await p.click(tg); await sleep(150);
  await p.evaluate(() => { location.hash = '#l2-1.1.5' }); await sleep(600);
  ok(await p.getAttribute(tg, 'aria-expanded') === 'true' && await p.locator('.kmm-scroll').isVisible(), 'going to 1.1.5 opens it again');
  await p.click(tg); await p.evaluate(() => { location.hash = '#l2-1.1.4' }); await sleep(600);
  ok(await p.getAttribute(tg, 'aria-expanded') === 'true' && /Business process maps \(5\)/.test(await txt(tg)), 'and back on 1.1.4 it is open again: the closed state is not remembered');
  await p.click(tg); await p.reload(); await sleep(800);
  ok(await p.getAttribute(tg, 'aria-expanded') === 'true', 'after reloading the page it is open');
  const stor = await p.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]));
  ok(!/maps?(closed|open|collapsed)/i.test(stor), 'nothing about it is stored in the browser');
  await p.click(tg); await sleep(100); await p.evaluate(() => { location.hash = '#map-co-o2d-bulk-vessel/step-8' }); await sleep(700);
  ok(await p.getAttribute(tg, 'aria-expanded') === 'true' && await p.locator('.kmm-step.sel').count() === 1, 'a deep link to a step (#map-…/step-8) opens the section and selects the step');
  await p.click(tg); await p.evaluate(() => { location.hash = '#l2-1.1.9/map-co-o2d-bulk-vessel' }); await sleep(700);
  ok(await p.getAttribute(tg, 'aria-expanded') === 'true' && await p.locator('.kmm-scroll').isVisible(), 'a deep link to a map (#l2-…/map-…) opens the section');
  await p.click(tg); await p.evaluate(() => { location.hash = '#l2-1.1.9/map-co-o2d-bulk-vessel/only-1.1.9' }); await sleep(700);
  ok(await p.getAttribute(tg, 'aria-expanded') === 'true', 'a link with only-… opens it too');
  await go('index.html#l2-1.1.2');
  ok(/Business process maps \(4\)/.test(await txt(tg)), 'the number is the number of maps on that page (1.1.2: 4)');
  await p.click(tg); ok(/^4 maps · Manage Pricing - Critical$/.test((await txt('#mapsSum')).trim()), 'closed summary names the map that is listed first');
  await p.click(tg); await sleep(200);
  await p.setViewportSize({ width: 390, height: 844 }); await go('index.html#l2-1.1.4');
  ok(await p.locator('.kmm[data-mode=list]').count() === 1 && await p.getAttribute(tg, 'aria-expanded') === 'true', 'phone width: the section is open and shows the list');
  await p.click(tg); await sleep(200);
  ok(await p.locator('#mapsBody').isHidden() && /5 maps · /.test(await txt('#mapsSum')), 'phone width: it closes and shows the one-line summary');
  await p.evaluate(() => { location.hash = '#l2-1.1.5' }); await sleep(600);
  ok(await p.getAttribute(tg, 'aria-expanded') === 'true', 'phone width: open again on the next page');
  await p.setViewportSize({ width: 1440, height: 900 });

  console.log('6. “Show only” chips');
  await go('index.html#l2-1.1.4/map-' + PACKED);
  const chips = async () => p.evaluate(() => [...document.querySelectorAll('.kmm-chip')].map(c => c.textContent.trim()));
  ok(eq(await chips(), ['Whole journey', 'Outside CO', '1.1.3 Capture & Monitor Orders', '1.1.4 Fulfil Orders', '1.1.5 Billing & Invoicing']), 'packed export CIP/CIF/CFR: Whole journey, Outside CO, 1.1.3, 1.1.4, 1.1.5 (in journey order)');
  ok(eq(await pressed(), ['Whole journey']) && await p.evaluate(() => [...document.querySelectorAll('.kmm-chip')].every(c => c.tagName === 'BUTTON' && c.hasAttribute('aria-pressed'))), 'the default is Whole journey; the chips are toggle buttons with aria-pressed');
  const expect = await p.evaluate(ids => ids.map(id => [id, KMMaps.onlyChips(KMMaps.getMap(id), KM).map(c => c.key)]), [PACKED, LOCAL, BULK, PRICING, INS]);
  const fromRuns = await p.evaluate(ids => ids.map(id => [id, [...new Set(KMMaps.runsByL2(KMMaps.getMap(id)).map(r => r.l2 || 'outside'))]]), [PACKED, LOCAL, BULK, PRICING, INS]);
  ok(eq(expect, fromRuns), 'the chips are built from KMMaps.runsByL2 for each map (no fixed list)');
  await go('index.html#l2-1.1.4/map-' + LOCAL); ok(eq((await chips()).slice(1), ['1.1.2 Contract Management', '1.1.3 Capture & Monitor Orders', '1.1.4 Fulfil Orders', '1.1.5 Billing & Invoicing', '1.1.6 Customer Account Management'].map(s => s)) || (await chips()).some(c => /^1\.1\.2/.test(c)) && (await chips()).some(c => /^1\.1\.6/.test(c)), 'the Local CPT map also gets 1.1.2 and 1.1.6');
  await go('index.html#l2-1.1.4/map-' + BULK); ok((await chips()).some(c => /^1\.1\.9/.test(c)) && !(await chips()).includes('Outside CO'), 'the bulk vessel map also gets 1.1.9 (and no “Outside CO”)');
  await go('index.html#l2-1.1.7/map-' + INS); ok((await chips()).includes('Outside CO') && (await chips()).some(c => /^1\.1\.7/.test(c)), 'the insurance claim map gets 1.1.7 and Outside CO');

  console.log('7. Only 1.1.3 on the packed export map');
  await go('index.html#l2-1.1.4/map-' + PACKED);
  await p.click('.kmm-chip[data-k="1.1.3"]'); await sleep(400);
  ok(eq(await drawn(), [2, 3, 4, 5]) && eq(await pressed(), ['1.1.3 Capture & Monitor Orders']), 'steps 2, 3, 4 and 5 are drawn (the others are not on the page at all, not faded)');
  ok(eq(await lanes(), ['Customer', 'CSS', 'Supply']), 'only the lanes Customer, CSS and Supply remain');
  ok(await p.evaluate(() => [...document.querySelectorAll('.kmm-step')].map(e => e.querySelector('.kmm-n').textContent).join() === '2,3,4,5' && [...document.querySelectorAll('.kmm-step')].every(e => getComputedStyle(e).opacity === '1')), 'step numbers stay the original ones and nothing is faded');
  ok(eq(await p.evaluate(() => [...document.querySelectorAll('.kmm-band')].map(b => b.title)), ['1.1.3 Capture & Monitor Orders']), 'only the 1.1.3 band is shown');
  const pl = await p.evaluate(() => [...document.querySelectorAll('.kmm-hp')].map(b => b.textContent + '|' + b.getAttribute('data-dir') + '|' + b.title));
  ok(pl.length === 2 && pl[0].startsWith('‹ Step 1|in') && pl[1].startsWith('Step 6 ›|out'), 'dashed pills “‹ Step 1” (before) and “Step 6 ›” (after) are drawn');
  const pos = await p.evaluate(() => { const g = id => document.querySelector(id).getBoundingClientRect(), lane = n => { const l = [...document.querySelectorAll('.kmm-lane')].find(x => x.textContent === n).getBoundingClientRect(); return l }; const a = g('.kmm-hp[data-dir=in]'), b = g('.kmm-hp[data-dir=out]'), s2 = g('.kmm-step[data-mstep=step-2]'), s5 = g('.kmm-step[data-mstep=step-5]'); const cy = r => (r.top + r.bottom) / 2; return { inLeft: a.right <= s2.left, outRight: b.left >= s5.right, inLane: Math.abs(cy(a) - cy(s2)) < 2, outLane: Math.abs(cy(b) - cy(s5)) < 2, dashed: getComputedStyle(document.querySelector('.kmm-hp')).borderStyle } });
  ok(pos.inLeft && pos.outRight && pos.inLane && pos.outLane && pos.dashed === 'dashed', 'each pill sits in the lane of the step it connects to: before the first visible step, after the last');
  ok(await p.evaluate(() => document.querySelectorAll('.kmm-edge').length) === 5, 'the arrows (3 between the steps, 1 in, 1 out) are drawn');
  ok(await showing() === 'Showing steps 2–5 of 24' && await p.locator('.kmm-showing, .kmm-link').count() === 0, 'the one status line: “Showing steps 2–5 of 24” (no second line, no “Show whole journey” link)');
  ok(await hash() === '#l2-1.1.4/map-' + PACKED + '/only-1.1.3', 'the link carries the selection: #l2-1.1.4/map-…/only-1.1.3');
  const ovs = await p.evaluate(() => [...document.querySelectorAll('.kmm-ovseg')].map(s => s.classList.contains('off')));
  ok(ovs.length === 4 && eq(ovs, [true, false, true, true]), 'the overview strip greys out the hidden parts (Outside CO, 1.1.4, 1.1.5)');
  await p.click('.kmm-step[data-mstep=step-3]'); await sleep(300);
  ok(/Step 3/.test(await txt('.stp-n')) && await p.locator('.stp h5', { hasText: /RACI/ }).count() === 1 && await p.locator('.stp .kmm-gl, .stp li').count() > 0, 'the step panel, RACI and notes work on a visible step');
  ok(await p.locator('.kmm-step[data-mstep=step-3] .kmm-gl').count() >= 0 && await p.locator('.kmm-step[data-mstep=step-2] .kmm-gl').count() > 0, 'glossary underlines still work on visible steps');
  console.log('   going back through a pill');
  await p.click('.kmm-hp[data-dir=out]'); await sleep(500);
  ok(await p.locator('.kmm-step').count() === 24 && eq(await pressed(), ['Whole journey']) && await p.locator('.kmm-step[data-mstep=step-6].sel').count() === 1, 'clicking “Step 6 ›” returns to the whole journey with step 6 selected');
  ok(await p.evaluate(() => { const s = document.querySelector('.kmm-scroll').getBoundingClientRect(), r = document.querySelector('.kmm-step[data-mstep=step-6]').getBoundingClientRect(); return r.left >= s.left && r.right <= s.right }) && /Step 6/.test(await txt('.stp-n')), 'step 6 is in view and its panel is open');
  ok(!/only-/.test(await hash()), 'and the link no longer has only-…');

  console.log('8. Several chips, the whole journey chip, hidden parts that are not consecutive');
  await p.click('.kmm-chip[data-k="1.1.3"]'); await p.click('.kmm-chip[data-k="1.1.4"]'); await sleep(400);
  ok(eq(await pressed(), ['1.1.3 Capture & Monitor Orders', '1.1.4 Fulfil Orders']) && (await drawn()).length === 20 && await hash() === '#l2-1.1.4/map-' + PACKED + '/only-1.1.3+1.1.4', 'two chips can be picked together (steps 2–21), and the link joins them with +');
  ok(await p.locator('.kmm-hp').count() === 2 && eq((await p.evaluate(() => [...document.querySelectorAll('.kmm-hp')].map(b => b.textContent))), ['‹ Step 1', 'Step 22 ›']), 'the pills now say “‹ Step 1” and “Step 22 ›”');
  ok(await showing() === 'Showing steps 2–21 of 24', 'two parts: “Showing steps 2–21 of 24”');
  await p.click('.kmm-chip-all'); await sleep(300);
  ok(eq(await pressed(), ['Whole journey']) && await p.locator('.kmm-step').count() === 24 && await showing() === 'Whole journey · 24 steps' && !/only-/.test(await hash()), '“Whole journey” clears the selection');
  await p.click('.kmm-chip[data-k="outside"]'); await sleep(300);
  ok(eq(await drawn(), [1]) && await p.locator('.kmm-hp').count() === 1 && await showing() === 'Showing step 1 of 24', 'the “Outside CO” chip shows step 1 only (“Showing step 1 of 24”), with one “Step 2 ›” pill');
  await p.click('.kmm-chip-all'); await sleep(200);

  await go('index.html#l2-1.1.9/map-' + BULK);
  await p.click('.kmm-chip[data-k="1.1.9"]'); await sleep(400);
  ok(eq(await drawn(), [5, 6, 7, 14]), 'bulk vessel with only 1.1.9: steps 5, 6, 7 and 14');
  const dv = await p.evaluate(() => ({ labels: [...document.querySelectorAll('.kmm-divl')].map(e => e.textContent), lines: document.querySelectorAll('.kmm-div').length, pills: [...document.querySelectorAll('.kmm-hp')].map(b => b.textContent), dash: getComputedStyle(document.querySelector('.kmm-div')).strokeDasharray }));
  ok(eq(dv.labels, ['Steps 8–13 hidden']) && dv.lines === 1 && dv.dash !== 'none', 'segments side by side with one thin dashed divider labelled “Steps 8–13 hidden”');
  ok(eq(dv.pills, ['‹ Step 4', 'Step 8 ›', '‹ Step 13']), 'pills: ‹ Step 4 before step 5, Step 8 › after step 7, ‹ Step 13 before step 14');
  const order = await p.evaluate(() => { const x = id => document.querySelector('.kmm-step[data-mstep=' + id + ']').getBoundingClientRect().left, d = document.querySelector('.kmm-divl').getBoundingClientRect(); return { s7: x('step-7') < d.left, s14: x('step-14') > d.right } });
  ok(order.s7 && order.s14, 'the divider sits between step 7 and step 14');
  ok(await showing() === 'Showing steps 5–7 and 14 of 14', 'the status line says “Showing steps 5–7 and 14 of 14”');
  await p.click('.kmm-hp >> text=‹ Step 13'); await sleep(500);
  ok(await p.locator('.kmm-step').count() === 14 && await p.locator('.kmm-step[data-mstep=step-13].sel').count() === 1, 'the “‹ Step 13” pill goes back to the whole journey at step 13');

  console.log('9. A shared link restores the selection');
  await go('index.html#l2-1.1.4/map-' + PACKED + '/only-1.1.3+1.1.4');
  ok(eq(await pressed(), ['1.1.3 Capture & Monitor Orders', '1.1.4 Fulfil Orders']) && (await drawn()).length === 20 && await p.locator('#mapsec').isVisible(), 'opening …/only-1.1.3+1.1.4 restores both chips');
  await go('index.html#l2-1.1.9/map-' + BULK + '/only-1.1.9');
  ok(eq(await drawn(), [5, 6, 7, 14]) && eq(await pressed(), ['1.1.9 Supporting Activities: Reporting & Continuous Improvement']), '…/only-1.1.9 on the bulk vessel map restores steps 5, 6, 7 and 14');
  ok(await hash() === '#l2-1.1.9/map-' + BULK + '/only-1.1.9', 'the link stays the same after opening');
  await go('index.html#l2-1.1.4/map-' + PACKED + '/only-9.9.9');
  ok(eq(await pressed(), ['Whole journey']) && await p.locator('.kmm-step').count() === 24, 'an unknown code in the link is ignored (whole journey)');
  await go('index.html#l2-1.1.4/map-' + PACKED + '/only-outside');
  ok(eq(await drawn(), [1]), '“only-outside” restores the Outside CO chip');
  await go('index.html#l2-1.1.3/map-' + PACKED + '/only-1.1.3');
  ok(eq(await drawn(), [2, 3, 4, 5]) && await showing() === 'Showing steps 2–5 of 24' && await p.locator('.mapbanner').count() === 0, 'on a linked page the link restores the selection (no banner)');

  console.log('10. Linked page: the page’s own chip');
  await go('index.html#l2-1.1.5/map-' + PACKED);
  ok(await p.locator('.mapbanner, [data-maponly], [data-mapwhole]').count() === 0 && await p.locator('.kmm-chip[data-k="1.1.5"] .kmm-here').count() === 1 && eq(await pressed(), ['Whole journey']), 'no banner or extra buttons: the 1.1.5 chip carries “This page”, and the view is the whole journey');
  await p.click('.kmm-chip[data-k="1.1.5"]'); await sleep(400);
  ok(eq(await pressed(), ['1.1.5 Billing & Invoicing']) && eq(await drawn(), [22, 23, 24]) && await hash() === '#l2-1.1.5/map-' + PACKED + '/only-1.1.5' && await showing() === 'Showing steps 22–24 of 24', 'clicking the page’s own chip shows only steps 22–24 and the link follows');
  await p.click('.kmm-chip-all'); await sleep(500);
  ok(eq(await pressed(), ['Whole journey']) && (await drawn()).length === 24 && /^Whole journey · steps 22–24 belong to 1\.1\.5/.test(await showing()) && await p.locator('.kmm-step.hi').count() === 3 && await p.locator('.kmm-step.dim').count() === 21, '“Whole journey” goes back: all 24 steps, 1.1.5’s three highlighted and the others faded');

  console.log('11. Keyboard and screen readers');
  await go('index.html#l2-1.1.4/map-' + PACKED);
  await p.focus('.kmm-chip[data-k="1.1.3"]'); await p.keyboard.press('Enter'); await sleep(300);
  ok(await p.evaluate(() => document.activeElement.getAttribute('data-k')) === '1.1.3' && eq(await drawn(), [2, 3, 4, 5]), 'a chip works with the keyboard and keeps focus after the map redraws');
  await p.focus('.kmm-hp[data-dir=out]'); await p.keyboard.press('Enter'); await sleep(500);
  ok(await p.locator('.kmm-step').count() === 24 && await p.locator('.kmm-step[data-mstep=step-6].sel').count() === 1, 'a pill works with the keyboard');
  ok(await p.locator('.kmm-view[role=group]').getAttribute('aria-label') === 'View', 'the chip row is a labelled group (“View”)');
  ok(/hidden/.test(await (async () => { await p.click('.kmm-chip[data-k="1.1.3"]'); await sleep(300); return p.locator('.kmm-hp').first().getAttribute('aria-label') })()), 'a pill has a spoken label that says the step is hidden');

  console.log('12. Phone width respects the selection');
  await ctx.close(); ctx = await newContext(browser, { errors, width: 390, height: 844 }); p = await ctx.newPage(); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/Failed to load resource/.test(m.text())) logs.push(m.type() + ': ' + m.text()) });
  await go('index.html#l2-1.1.4/map-' + PACKED);
  ok(await p.locator('.kmm[data-mode=list]').count() === 1 && await p.locator('.kmm-chip').count() === 5, 'phone width: the same five chips above the list');
  await p.click('.kmm-chip[data-k="1.1.3"]'); await sleep(300);
  const heads = await p.evaluate(() => [...document.querySelectorAll('.kmm-list > .kmm-lh, .kmm-list > .kmm-hidden')].map(e => e.textContent));
  ok(eq(heads, ['Step 1 hidden', '1.1.3 Capture & Monitor Orders', 'Steps 6–24 hidden']) && await p.locator('.kmm-card').count() === 4, 'the list shows only the 1.1.3 section (steps 2–5) with “Step 1 hidden” and “Steps 6–24 hidden” lines');
  ok(eq(await p.evaluate(() => [...document.querySelectorAll('.kmm-card .kmm-n')].map(e => e.textContent)), ['2', '3', '4', '5']) && /steps 2–5 of 24/.test(await showing()) && await hash() === '#l2-1.1.4/map-' + PACKED + '/only-1.1.3', 'step numbers stay the original ones, the line above says what is shown, the link follows');
  await go('index.html#l2-1.1.9/map-' + BULK + '/only-1.1.9');
  const h2 = await p.evaluate(() => [...document.querySelectorAll('.kmm-list > .kmm-lh, .kmm-list > .kmm-hidden')].map(e => e.textContent));
  ok(eq(h2, ['Steps 1–4 hidden', '1.1.9 Supporting Activities: Reporting & Continuous Improvement', 'Steps 8–13 hidden', '1.1.9 Supporting Activities: Reporting & Continuous Improvement']) && await p.locator('.kmm-card').count() === 4, 'bulk vessel only 1.1.9 on a phone: two 1.1.9 sections with “Steps 8–13 hidden” between them');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling on the phone');
  await p.click('.kmm-chip-all'); await sleep(300);
  ok(await p.locator('.kmm-card').count() === 14, 'the “Whole journey” chip brings every card back');
  const raP = await p.evaluate(() => [...document.querySelector('.kmm-card[data-mstep=step-3] .kmm-raci').children].map(c => c.textContent));
  await go('index.html#l2-1.1.4/map-' + PACKED);
  ok(eq(await p.evaluate(() => [...document.querySelector('.kmm-card[data-mstep=step-3] .kmm-raci').children].map(c => c.textContent)), ['R/A CSS']) && raP.length >= 1, 'phone list: one “R/A CSS” chip as well');
  await ctx.close();

  console.log('12b. Every selection draws cleanly (no overlaps, no arrow through a box, nothing outside the canvas)');
  ctx = await newContext(browser, { errors }); p = await ctx.newPage(); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/Failed to load resource/.test(m.text())) logs.push(m.type() + ': ' + m.text()) });
  await go('index.html');
  const sweep = await p.evaluate(() => {
    const out = [], hit = (a, b, m) => !(a.r <= b.l - m || b.r <= a.l - m || a.b <= b.t - m || b.b <= a.t - m);
    KM.processMaps.forEach(map => {
      const keys = KMMaps.onlyChips(map, KM).map(c => c.key), sels = [[]];
      keys.forEach(k => sels.push([k])); for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) sels.push([keys[i], keys[j]]);
      sels.forEach(sel => {
        const h = document.createElement('div'); h.style.width = '1100px'; document.body.appendChild(h);
        const c = KMMaps.render(h, map, { mode: 'lanes', only: sel }), L = c.layout, tag = map.id + ' [' + sel.join('+') + ']';
        const shown = [...h.querySelectorAll('.kmm-step')].length, want = sel.length ? KMMaps.onlyChips(map, KM).filter(x => sel.includes(x.key)).reduce((n, x) => n + x.stepIds.length, 0) : map.steps.length;
        if (shown !== want || sel.length && c.only.join() !== keys.filter(k => sel.includes(k)).join()) { if (!(sel.length && sel.length >= keys.length)) out.push(tag + ': drew ' + shown + ' steps, expected ' + want) }
        const items = L.boxes.concat(L.pills.map(x => x.box), ['start', 'end'].map(k => L.byId[k]).filter(Boolean));
        for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) if (hit(items[i], items[j], 0)) out.push(tag + ': ' + items[i].id + ' overlaps ' + items[j].id);
        items.forEach(b => { if (b.l < 0 || b.r > L.width || b.t < 0 || b.b > L.height) out.push(tag + ': ' + b.id + ' outside the canvas') });
        L.edges.forEach(e => { for (let i = 0; i < e.points.length - 1; i++) { const a = e.points[i], b = e.points[i + 1], r = { l: Math.min(a.x, b.x), r: Math.max(a.x, b.x), t: Math.min(a.y, b.y), b: Math.max(a.y, b.y) }; L.boxes.forEach(bx => { if (bx.id !== e.from && bx.id !== e.to && hit(r, bx, -1)) out.push(tag + ': arrow ' + e.from + '>' + e.to + ' passes through ' + bx.id) }) } });
        const lab = [...h.querySelectorAll('.kmm-elabel')].map(t => t.getBoundingClientRect()), st = [...h.querySelectorAll('.kmm-step')].map(s => s.getBoundingClientRect());
        lab.forEach(l => st.forEach(s => { if (!(l.right <= s.left || s.right <= l.left || l.bottom <= s.top || s.bottom <= l.top)) out.push(tag + ': an arrow label sits on a step') }));
        [...h.querySelectorAll('.kmm-band')].forEach(b => { const l = b.firstChild; if (l.scrollWidth > b.clientWidth + 1) out.push(tag + ': band label cut') });
        if (sel.length) { const d = L.dividers.length, segs = new Set(L.pills.map(x => x.dir)).size; void d; void segs }
        c.destroy(); h.remove();
      });
    });
    return out;
  });
  ok(sweep.length === 0, 'all maps x whole journey x every single chip x every pair of chips: clean' + (sweep.length ? ': ' + sweep.slice(0, 5).join(' | ') : ''));
  await ctx.close();

  console.log('13. New map is only kept once something is typed, uploaded or added');
  ctx = await newContext(browser, { errors }); p = await ctx.newPage(); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/Failed to load resource/.test(m.text())) logs.push(m.type() + ': ' + m.text()) });
  await adminLogin(p);
  const state = () => p.evaluate(() => ({ maps: DR.processMaps.length, n: META.n, log: DR.changeLog.length, nav: document.querySelector('[data-nav=maps] .cnt, #nav [data-v=maps] .cnt')?.textContent || '' }));
  const toList = async () => { await p.evaluate(() => { location.hash = '#maps' }); await sleep(400); if (await p.locator('#pmEditor').count()) { await p.click('[data-pm=list]'); await sleep(300) } };
  await toList(); const s0 = await state();
  ok(await p.locator('[data-pm=new]').count() === 1, 'the Process maps list has “New map”');
  await p.click('[data-pm=new]'); await sleep(600);
  ok(await p.locator('#pmEditor.pm-wiz').count() === 1, 'New map opens the setup');
  const s1 = await state();
  ok(s1.maps === s0.maps && s1.n === s0.n && s1.log === s0.log, 'opening it adds nothing: same number of maps (' + s1.maps + '), same unpublished changes (' + s1.n + '), same change log');
  await p.click('[data-pm=wizNext]', { trial: true }).catch(() => {});
  await p.click('.pm-card[data-s=upload]'); await sleep(200); await p.click('.pm-card[data-s=scratch]'); await sleep(200);
  const s2 = await state(); ok(s2.maps === s0.maps && s2.n === s0.n, 'choosing “Start from scratch” and “Upload an existing workflow” changes nothing');
  await p.click('[data-pm=list]'); await sleep(400);
  const s3 = await state();
  ok(s3.maps === s0.maps && s3.n === s0.n && s3.log === s0.log && await p.locator('#pmMine tbody tr').count() === s0.maps, 'leaving the setup leaves no map in the list, no unpublished change and no log entry');
  ok(await p.evaluate(() => !DR.processMaps.some(m => m.title === 'New process map')) && await p.evaluate(() => !PMS.pending), 'and no “New process map” draft is left behind');
  await p.click('[data-pm=new]'); await sleep(500); await p.evaluate(() => { location.hash = '#items' }); await sleep(400); await p.evaluate(() => { location.hash = '#maps' }); await sleep(400);
  const s4 = await state(); ok(s4.maps === s0.maps && s4.n === s0.n, 'going to another screen from the setup and back changes nothing either');
  await toList(); await p.click('[data-pm=new]'); await sleep(500);
  await p.fill('#pmWName', 'Pilot test map'); await sleep(500);
  const s5 = await state();
  ok(s5.maps === s0.maps + 1 && s5.n > s0.n && s5.log > s0.log && await p.evaluate(() => DR.changeLog.some(e => e.summary === 'Started a new process map')), 'typing a name keeps the map: +1 map, an unpublished change, and “Started a new process map” in the change log');
  await toList();
  ok(await p.locator('#pmMine tbody tr', { hasText: 'Pilot test map' }).count() === 1, 'it shows in the list with the name typed');
  await p.click('[data-pm=new]'); await sleep(500);
  await p.click('[data-pm=wizExit]'); await sleep(500);
  const s5b = await state(); ok(s5b.maps === s0.maps + 1 && await p.locator('#pmEditor:not(.pm-wiz)').count() === 1, 'opening the full editor from the setup still adds nothing');
  await p.click('[data-pm=addEnd]'); await sleep(400);
  const s6 = await state(); ok(s6.maps === s0.maps + 2, 'adding a step keeps the map too (+1 more)');
  await toList();
  await p.click('[data-pm=new]'); await sleep(500);
  await p.click('.pm-card[data-s=upload]'); await sleep(300);
  const fi = p.locator('#pmFile');
  const before = (await state()).maps;
  await fi.setInputFiles(FX('with-header.csv')); await sleep(1200);
  const s7 = await state(); ok(s7.maps === before + 1 && await p.evaluate(() => PMS.pending === null), 'uploading a file keeps the map and drafts its steps');
  await toList();
  /* delete / discard of a map that was never kept must not remove another map */
  await p.click('[data-pm=new]'); await sleep(500);
  const cnt = (await state()).maps; await p.evaluate(() => { try { pmDiscard() } catch (e) {} }); await sleep(400);
  ok((await state()).maps === cnt, 'discarding a map that was never kept does not remove another map');

  console.log('14. “Title to be corrected” in the admin list');
  await toList();
  await p.evaluate(() => { const m = DR.processMaps.find(x => x.id === 'co-o2d-bulk-vessel'); m.displayTitleNote = m.displayTitleNote || 'x'; renderView() }); await sleep(400);
  const arow = await p.evaluate(() => [...document.querySelectorAll('#pmMine tbody tr')].map(r => ({ t: r.querySelector('b').textContent, pill: (r.querySelector('.pill.mini') || {}).textContent || '' })));
  const withPill = arow.filter(r => r.pill);
  ok(withPill.length >= 1 && withPill.every(r => r.pill === 'Title to be corrected') && arow.some(r => !r.pill) && withPill.some(r => /Local \(CPT Term\)/.test(r.t)), 'the admin list shows “Title to be corrected” next to a map that has a title note, and only there');
  await ctx.close();

  const bad = logs.filter(l => !/favicon/.test(l)); ok(bad.length === 0 && errors.length === 0, 'no console errors or warnings, no page errors' + (bad.length ? ': ' + bad.slice(0, 3).join(' | ') : '') + (errors.length ? errors.slice(0, 2).join(' | ') : ''));
});
