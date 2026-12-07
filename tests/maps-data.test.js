/* Process maps, step 1 (data only): the 7 CO playbook maps in km-data.js, the km-maps.js helpers, validate() warnings, and admin keeping the new data. */
const fs = require('fs'), path = require('path');
const { BASE, ok, sleep, newContext, overrideData, adminLogin, run } = require('./helpers');
const SEED = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'CASS-KM', 'reference', 'co-playbook-process-maps.json'), 'utf8'));
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const O2D = ['co-o2d-packed-cip-cif-cfr', 'co-o2d-packed-fca-fob', 'co-o2d-local-cpt', 'co-o2d-bulk-vessel', 'co-o2d-pipeline'];

run(async browser => {
  const errors = [], warns = [];
  let ctx = await newContext(browser, { errors }); let p = await ctx.newPage();
  p.on('console', m => { if (m.type() === 'warning') warns.push(m.text()) });
  await p.goto(BASE + 'index.html'); await sleep(700);
  const D = await p.evaluate(() => JSON.parse(JSON.stringify(window.KM)));

  console.log('1. The data');
  const PM = D.processMaps;
  ok(Array.isArray(PM) && PM.length === 7 && eq(PM.map(m => m.id), SEED.maps.map(m => m.id)), 'km-data.js holds 7 process maps, in the order of the playbook seed');
  ok(PM.reduce((n, m) => n + m.steps.length, 0) === 92 && PM.every((m, i) => m.steps.length === SEED.maps[i].steps.length), 'and 92 steps in total');
  let same = true, checked = 0;
  PM.forEach((m, i) => { const sm = SEED.maps[i]; m.steps.forEach((s, j) => { const t = sm.steps[j]; ['text', 'sub'].forEach(f => { checked++; if (s[f] !== t[f]) same = false }); ['notes', 'meta', 'branches'].forEach(f => { checked++; if (JSON.stringify(s[f]) !== JSON.stringify(t[f])) same = false }) }) });
  ok(same && checked > 400, 'every step text, sub, note, meta and branch equals the playbook seed character for character (' + checked + ' values compared)');
  ok(PM.every((m, i) => eq(m.steps, SEED.maps[i].steps) && eq(m.edges, SEED.maps[i].edges) && eq(m.laneOrder, SEED.maps[i].laneOrder)), 'steps, edges and lanes are the seed as it is (nothing corrected or reordered)');
  ok(PM.every((m, i) => ['mapNote', 'sequenceNote', 'displayTitleNote', 'homeL2Note', 'endLabel', 'noStartEnd', 'sourceSections', 'phases', 'title'].every(k => eq(m[k], SEED.maps[i][k]))), 'map titles, notes, phases and source sections are the seed as they are');
  const raw = fs.readFileSync(path.resolve(__dirname, '..', 'CASS-KM', 'km-data.js'), 'utf8');
  ok(!/�/.test(raw) && SEED.maps.every(m => m.steps.every(s => raw.includes(JSON.stringify(s.text)))), 'the km-data.js file text itself contains every step text unchanged (no mangled characters)');
  ok(PM.every(m => !('linkedL2' in m)), 'linkedL2 is not stored on any map');
  ok(PM.every(m => m.status === 'Draft' && m.raciStatus === 'Draft' && m.detailLevel === 3 && m.tower === '1'), 'every CO map is Draft, RACI Draft, detail level 3, tower 1');
  const pg = D.l2Pages['1.1.4']; ok(pg.owner && pg.approver && PM.every(m => m.owner === pg.owner && m.approver === pg.approver), 'owner and approver are those of the 1.1.4 service page (' + pg.owner + ', ' + pg.approver + ')');
  const log = D.changeLog.filter(e => e.section === 'Process maps');
  ok(log.length === 7 && log.every(e => e.tower === '1' && e.action === 'added') && PM.every(m => log.some(e => e.target === m.id && e.summary === 'Added process map ' + m.title + ' from the CO playbook (pilot)')), 'one change-log entry per map: “Added process map <title> from the CO playbook (pilot)”, tower 1, section Process maps');
  const S = D.processMapSettings, lanes = [...new Set(PM.flatMap(m => m.laneOrder))].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
  ok(eq(S.laneAbbreviations, SEED.laneAbbreviations) && Object.keys(S.laneAbbreviations).length === 17, 'processMapSettings.laneAbbreviations is the seed list');
  ok(eq(S.towerRoles, { '1': lanes }) && lanes.length === 17 && lanes.every(l => S.laneAbbreviations[l]), 'towerRoles[1] lists the ' + lanes.length + ' lanes used, sorted, and every one has a short label');
  ok(eq(S.newRoles, []) && S.raciRule === SEED.rules.raci && /Draft/.test(S.raciRule), 'newRoles is empty and raciRule is the seed text');
  ok(PM.every(m => m.steps.every(s => ['step', 'decision'].includes(s.type)) && m.steps.every((s, i) => /^step-\d+$/.test(s.id))), 'step ids are step-N and types are step or decision');

  console.log('2. validate() in index.html');
  const mine = warns.filter(w => /\[km-data\]/.test(w));
  ok(mine.length === 0, 'the 7 seed maps and the whole data give no [km-data] warnings in the console' + (mine.length ? ': ' + mine.slice(0, 3).join(' | ') : ''));
  await ctx.close();
  ctx = await newContext(browser, { errors, data: d => {
    const bad = JSON.parse(JSON.stringify(d.processMaps[6])); bad.id = 'co-bad'; bad.homeL2 = '9.9.9'; bad.status = 'Final';
    bad.steps[1].id = 'step-1'; bad.steps[2].id = 'stepX'; bad.steps[3].lane = 'Nobody'; bad.steps[3].l3 = '1.1.9.99'; bad.steps[4].alsoL3 = '8.8.8.8';
    bad.steps[5].raci = { R: ['CSS'], A: ['CSS', 'Customer'], C: [], I: [] };
    bad.edges = [{ from: 'step-1', to: 'step-77' }, { from: 'step-5', to: 'step-1', route: 'sideways' }];
    bad.steps.push({ id: 'step-40', type: 'decision', lane: 'CSS', text: 'Dead end?' });
    d.processMaps.push(bad); d.processMaps.push(JSON.parse(JSON.stringify(d.processMaps[0])));
  } }); p = await ctx.newPage(); const w2 = []; p.on('console', m => { if (m.type() === 'warning') w2.push(m.text()) });
  await p.goto(BASE + 'index.html'); await sleep(700);
  const has = re => w2.some(w => re.test(w));
  ok(has(/duplicate map id.*co-o2d-packed-cip-cif-cfr/), 'warns about a duplicate map id');
  ok(has(/co-bad: home L2 9\.9\.9/), 'warns about an unknown home L2');
  ok(has(/co-bad: duplicate step id step-1/) && has(/co-bad: step has a bad id "stepX"/), 'warns about duplicate and badly formed step ids');
  ok(has(/co-bad: .*lane "Nobody" is not in laneOrder/), 'warns when a step lane is not in laneOrder');
  ok(has(/co-bad: .* l3 1\.1\.9\.99 is not in the taxonomy/) && has(/co-bad: .* alsoL3 8\.8\.8\.8 is not in the taxonomy/), 'warns about unknown l3 and alsoL3 codes');
  ok(has(/co-bad: .*goes to "step-77"/) && has(/unknown route "sideways"/), 'warns about edges that point nowhere and unknown routes');
  ok(has(/co-bad: decision step-40 has no outgoing edge/), 'warns about a decision with no outgoing edge');
  ok(has(/co-bad: step-6 should have exactly one A/), 'warns when a step has more than one A');
  ok(has(/co-bad: has an unknown status "Final"/), 'warns about an unknown status');
  ok(!w2.some(w => /co-manage-pricing|co-insurance-claim/.test(w) && /process map/.test(w)), 'and the good maps still give no warnings');
  await ctx.close();

  console.log('3. KMMaps helpers');
  ctx = await newContext(browser, { errors }); p = await ctx.newPage();
  for (const u of ['index.html', 'glossary.html', 'people.html', 'new-joiner-academy.html', 'academy-week.html?week=1&tower=human-resources', 'academy-test.html?test=cp1&tower=human-resources', 'document.html?item=lc-flow', 'admin.html']) { await p.goto('about:blank'); await p.goto(BASE + u); await sleep(350); ok(await p.evaluate(() => typeof window.KMMaps === 'object' && ['getMap', 'mapsForL2', 'l2Of', 'linkedL2', 'edgesOf', 'stepById', 'runsByL2', 'validateMap'].every(f => typeof KMMaps[f] === 'function')), 'KMMaps is loaded on ' + u.split('?')[0]) }
  await p.goto(BASE + 'index.html'); await sleep(500);
  const K = await p.evaluate(() => {
    const ids = a => a.map(m => m.id), PM = KM.processMaps;
    const synth = { homeL2: '1.1.4', steps: [{ id: 'step-1', text: 'a', lane: 'A' }, { id: 'step-2', text: 'b', lane: 'A' }, { id: 'step-3', text: 'c', lane: 'A' }] };
    const mixed = { homeL2: '1.1.4', steps: [{ id: 'step-1', col: 0, l3: '1.1.3.1' }, { id: 'step-2', col: 0, l3: '' }, { id: 'step-3', col: 1, l3: '' }, { id: 'step-4', col: 1, l3: '' }, { id: 'step-5', col: 2, l3: '1.1.4.1' }, { id: 'step-6', col: 2, l3: '1.1.3.2' }] };
    return {
      o2d: ids(KMMaps.mapsForL2('1.1.4')), pricing: ids(KMMaps.mapsForL2('1.1.2')), c117: ids(KMMaps.mapsForL2('1.1.7')), c119: ids(KMMaps.mapsForL2('1.1.9')), c113: ids(KMMaps.mapsForL2('1.1.3')), none: ids(KMMaps.mapsForL2('3.1.1')),
      l2of: [KMMaps.l2Of('1.1.4.2'), KMMaps.l2Of('1.1.4'), KMMaps.l2Of(''), KMMaps.l2Of(null), KMMaps.l2Of('1.1'), KMMaps.l2Of('x.y.z')],
      linked: PM.map(m => KMMaps.linkedL2(m)),
      get: [KMMaps.getMap('co-manage-pricing').title, KMMaps.getMap('nope')], stepOf: [KMMaps.stepById(PM[0], 'step-7').lane, KMMaps.stepById(PM[0], 'step-99')],
      defEdges: KMMaps.edgesOf(synth), bare: KMMaps.edgesOf({ noStartEnd: true, steps: synth.steps }), given: KMMaps.edgesOf(PM[6]).length,
      runs: KMMaps.runsByL2(PM[0]).map(r => [r.label, r.fromCol, r.toCol, r.outside]),
      runsInsurance: KMMaps.runsByL2(PM[6]).map(r => [r.label, r.fromCol, r.toCol]), runsMixed: KMMaps.runsByL2(mixed).map(r => [r.label, r.fromCol, r.toCol]), runsNoCol: KMMaps.runsByL2(synth).length,
      valid: PM.map(m => KMMaps.validateMap(m)), validEmpty: KMMaps.validateMap({}), validNull: KMMaps.validateMap(null)
    };
  });
  ok(eq(K.o2d, O2D), 'mapsForL2("1.1.4") returns the 5 Order-to-Delivery maps');
  ok(K.pricing[0] === 'co-manage-pricing' && K.pricing.length === 4 && K.pricing.includes('co-o2d-local-cpt'), 'mapsForL2("1.1.2") includes Manage Pricing first (its home), then the maps linked through their steps');
  ok(eq(K.c117, ['co-insurance-claim', 'co-manage-pricing']) && eq(K.c119, ['co-o2d-bulk-vessel', 'co-o2d-pipeline']) && K.c113.length === 6 && K.none.length === 0, 'home maps come first, linked maps follow, and a service with no maps gets none');
  ok(eq(K.l2of, ['1.1.4', '1.1.4', '', '', '', '']), 'l2Of takes the first three parts of an L3 code');
  ok(K.linked.every((l, i) => eq([...l].sort(), [...SEED.maps[i].linkedL2].sort())), 'linkedL2 worked out from the steps matches the linked services in the playbook seed for all 7 maps');
  ok(K.get[0] === 'Manage Pricing - Critical' && K.get[1] === null && K.stepOf[0] === 'Elite' && K.stepOf[1] === null, 'getMap and stepById find things, and return null when there is none');
  ok(eq(K.defEdges, [{ from: 'start', to: 'step-1' }, { from: 'step-1', to: 'step-2' }, { from: 'step-2', to: 'step-3' }, { from: 'step-3', to: 'end' }]), 'edgesOf with no edges list: start -> step-1 -> … -> last -> end');
  ok(eq(K.bare, [{ from: 'step-1', to: 'step-2' }, { from: 'step-2', to: 'step-3' }]) && K.given === 12, 'maps with noStartEnd get the chain between steps only, and a map with edges keeps its own');
  ok(eq(K.runs, [['Outside CO', 0, 0, true], ['1.1.3', 1, 4, false], ['1.1.4', 5, 20, false], ['1.1.5', 21, 23, false]]), 'runsByL2 for the packed export CIP/CIF/CFR map: Outside CO -> 1.1.3 -> 1.1.4 -> 1.1.5');
  ok(eq(K.runsInsurance, [['1.1.7', 0, 1], ['Outside CO', 2, 4]]), 'runsByL2 on the insurance claim map: 1.1.7, then Outside CO');
  ok(eq(K.runsMixed, [['1.1.3', 0, 0], ['Outside CO', 1, 1], ['1.1.4', 2, 2]]) && K.runsNoCol === 1, 'a column with a tagged and an untagged step counts as the tagged one (first tagged step wins); a missing col is the step position');
  ok(K.valid.every(v => v.length === 0), 'validateMap gives no problems for the 7 seed maps');
  ok(K.validEmpty.length >= 5 && K.validNull.length === 1, 'validateMap lists what is missing from an empty map');
  await ctx.close();

  console.log('4. Admin keeps the new data');
  ctx = await newContext(browser, { errors }); p = await ctx.newPage(); await adminLogin(p);
  const A = await p.evaluate(() => { const t = buildFile(DR), w = {}; new Function('window', t)(w); return { keys: KEYS.includes('processMaps') && KEYS.includes('processMapSettings'), maps: w.KM_DATA.processMaps.length, steps: w.KM_DATA.processMaps.reduce((n, m) => n + m.steps.length, 0), settings: !!w.KM_DATA.processMapSettings.towerRoles, same: JSON.stringify(w.KM_DATA.processMaps) === JSON.stringify(PUB.processMaps) } });
  ok(A.keys && A.maps === 7 && A.steps === 92 && A.settings && A.same, 'the file Admin publishes still contains all 7 maps and the map settings, unchanged');
  await ctx.close();
  ctx = await newContext(browser, { errors }); p = await ctx.newPage();
  await p.goto(BASE + 'index.html'); await sleep(300);
  await p.evaluate(() => { const d = JSON.parse(JSON.stringify(window.KM_PUBLISHED)); delete d.processMaps; delete d.processMapSettings; localStorage.setItem('cassKM.draft', JSON.stringify(d)); localStorage.setItem('cassKM.draftMeta', '{"n":3}') });
  await adminLogin(p);
  ok(await p.evaluate(() => DR.processMaps.length === 7 && !!DR.processMapSettings.towerRoles && META.n === 3), 'an older draft saved before process maps existed gets the maps from the published file (its own changes are kept)');
  ok(await p.evaluate(() => { const t = buildFile(DR), w = {}; new Function('window', t)(w); return w.KM_DATA.processMaps.length === 7 }), 'and publishing that draft keeps them');
  await ctx.close();
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
});
