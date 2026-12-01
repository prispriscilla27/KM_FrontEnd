/* "Send to Claude to publish": Admin saves the files to publish into the page's database (no download); only inside the claude.ai viewer. */
const { BASE, ok, sleep, newContext, adminLogin, run } = require('./helpers');
const MOCK = `window.__DB={};window.claude={use:async n=>n==='db'?{doc:p=>({get:async()=>({exists:p in __DB,data:()=>JSON.parse(JSON.stringify(__DB[p]))}),set:async d=>{__DB[p]=JSON.parse(JSON.stringify(d))},delete:async()=>{delete __DB[p]}})}:null}`;
run(async browser => {
  const errors = [];
  console.log('1. Inside the viewer (database available)');
  let ctx = await newContext(browser, { errors }); await ctx.addInitScript(MOCK); let p = await ctx.newPage(); await adminLogin(p);
  await p.evaluate(() => { const it = DR.items.find(i => i.id === 'sap-pi'); it.link = 'https://example.loop.microsoft.com/page/abc?x=1&y=é'; DR.items.push({ ...JSON.parse(JSON.stringify(it)), id: 'doc-extraction', title: 'Document Extraction', link: 'https://example.loop.microsoft.com/page/doc' }); commit('edited', 'Knowledge items', 'sap-pi', 'Added a link'); });
  await p.evaluate(() => publishDlg()); await sleep(500);
  ok(await p.locator('#pubClaude').isVisible() && /Send to Claude/.test(await p.locator('#pubClaude').innerText()), 'the publish dialog offers “Send to Claude to publish (no download)”');
  ok(!/primary/.test(await p.locator('[data-x=zip]').getAttribute('class')), 'it is the main button; the download options step back');
  await p.click('#pubClaude'); await sleep(900);
  ok(/Sent to Claude/.test(await p.locator('.modal').innerText()) && /Publish my admin changes/.test(await p.locator('.modal').innerText()), 'it says what to do next: tell Claude to publish');
  const r = await p.evaluate(async () => {
    const m = __DB['sync/data-meta']; let text = ''; for (let i = 0; i < m.chunks; i++) text += __DB['sync/data-' + i].text;
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); const sha = [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
    let parsed = null; try { const w = {}; new Function('window', text)(w); parsed = w.KM_DATA } catch (e) { }
    return { chunks: m.chunks, chars: m.chars === text.length, shaOk: sha === m.sha256, version: m.version, pubV: PUB.settings.version, parsed: !!parsed, link: parsed && parsed.items.find(i => i.id === 'sap-pi').link, extra: parsed && parsed.items.some(i => i.title === 'Document Extraction' && /doc$/.test(i.link)), ver: parsed && parsed.settings.version, maxDoc: Math.max(...Object.entries(__DB).map(([k, v]) => JSON.stringify(v).length)), keys: Object.keys(__DB).sort().join() };
  });
  ok(r.parsed && r.chars && r.shaOk, 'the saved text is complete (length and checksum match) and is valid km-data.js');
  ok(r.link === 'https://example.loop.microsoft.com/page/abc?x=1&y=é' && r.extra, 'the new link and the new item “Document Extraction” are in it');
  ok(r.chunks >= 3 && r.maxDoc < 200000, 'it is stored in several small pieces (' + r.chunks + '), each far below the size limit (' + r.maxDoc + ' chars)');
  ok(r.version === r.pubV + 1 && r.ver === r.version, 'it carries the next version number (' + r.version + ')');
  ok(r.keys.includes('sync/data-meta') && !r.keys.includes('sync/acc-meta'), 'only changed files are sent (accounts were not changed, so none are saved)');
  ok(await p.evaluate(() => META.n === 0), 'Admin treats it as published (no unpublished changes counted)');
  /* a second send replaces the first and removes pieces that are no longer needed */
  await p.evaluate(() => { DR.items = DR.items.filter(i => i.id !== 'doc-extraction'); for (let i = 0; i < 3; i++) DR.items.forEach(it => { it.versions = (it.versions || []).slice(0, 1) }); commit('deleted', 'Knowledge items', 'doc-extraction', 'Removed'); });
  await p.evaluate(() => publishDlg()); await sleep(400); await p.click('#pubClaude'); await sleep(900);
  const r2 = await p.evaluate(() => { const m = __DB['sync/data-meta']; const ks = Object.keys(__DB).filter(k => /^sync\/data-\d+$/.test(k)); return { n: m.chunks, stored: ks.length } });
  ok(r2.n === r2.stored, 'a second send replaces the first (no leftover pieces: ' + r2.stored + ' stored for ' + r2.n + ')');
  await ctx.close();
  console.log('2. Outside the viewer (no database)');
  ctx = await newContext(browser, { errors }); p = await ctx.newPage(); await adminLogin(p);
  await p.evaluate(() => { DR.items[0].link = 'https://example.com/x'; commit('edited', 'Knowledge items', DR.items[0].id, 'Added a link') });
  await p.evaluate(() => publishDlg()); await sleep(500);
  ok(await p.locator('#pubClaude').isHidden() && await p.locator('[data-x=zip]').isVisible(), 'without the viewer the button stays hidden and the usual download options remain');
  await ctx.close();
  console.log('3. A person who may not write (database refuses)');
  ctx = await newContext(browser, { errors }); await ctx.addInitScript(`window.claude={use:async n=>n==='db'?{doc:()=>({get:async()=>({exists:false}),set:async()=>{throw {code:'invalid_argument',message:'no'}},delete:async()=>{}})}:null}`); p = await ctx.newPage(); await adminLogin(p);
  await p.evaluate(() => { DR.items[0].link = 'https://example.com/y'; commit('edited', 'Knowledge items', DR.items[0].id, 'Added a link') });
  await p.evaluate(() => publishDlg()); await sleep(500); await p.click('#pubClaude'); await sleep(700);
  const mt = await p.locator('.modal').last().innerText(); ok(/Could not send/.test(mt) && /owner of the shared link/.test(mt), 'a refused write explains who can send, and nothing is marked as published');
  ok(await p.evaluate(() => META.n > 0), 'the changes stay unpublished after a refused send');
  await ctx.close();
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
});
