/* Process map helpers, shared by the reader pages and admin.html (loaded after km-data.js).
   Pure functions only: nothing here draws anything. They read the maps from window.KM (the data km-boot.js hands to the page),
   or from window.KM_DATA, or from a data object you pass as the last argument (admin.html passes its working draft).
   Fields are documented in README.md (“Process maps”). */
(function () {
  'use strict';
  var STATUSES = ['Draft', 'In review', 'Approved'], RACI_STATUSES = ['Draft', 'Confirmed'], TYPES = ['step', 'decision'], ROUTES = ['down-then-across'];
  var OUTSIDE = 'Outside CO';

  function data(d) { return d || window.KM || window.KM_DATA || {}; }
  function mapsOf(d) { var a = data(d).processMaps; return Array.isArray(a) ? a : []; }
  function isStr(v) { return typeof v === 'string' && v.length > 0; }
  function cmpCode(a, b) { return String(a).localeCompare(String(b), 'en', { numeric: true }); }

  /* getMap(id): the map with that id, or null */
  function getMap(id, d) {
    var a = mapsOf(d);
    for (var i = 0; i < a.length; i++) if (a[i] && a[i].id === id) return a[i];
    return null;
  }

  /* l2Of("1.1.4.2") -> "1.1.4": the first three parts of an L3 code. "" when the code is empty or not an L3 code. */
  function l2Of(l3) {
    var m = /^(\d+)\.(\d+)\.(\d+)(?:\.\d+)*$/.exec(String(l3 == null ? '' : l3).trim());
    return m ? m[1] + '.' + m[2] + '.' + m[3] : '';
  }

  /* linkedL2(map): the L2 services the steps are tagged with (from each step's l3), without the home L2, in code order.
     It is never stored: tagging L3 on steps is the only thing an admin does. alsoL3 is a note and does not link a service. */
  function linkedL2(map) {
    var seen = {}, out = [];
    ((map && map.steps) || []).forEach(function (s) {
      var c = l2Of(s && s.l3);
      if (c && c !== map.homeL2 && !seen[c]) { seen[c] = 1; out.push(c); }
    });
    return out.sort(cmpCode);
  }

  /* mapsForL2(code): the maps that belong to a service page: those whose home is that L2 first, then those linked through
     their steps. Each group keeps the order of the data. */
  function mapsForL2(code, d) {
    var all = mapsOf(d), home = [], linked = [];
    all.forEach(function (m) {
      if (!m) return;
      if (m.homeL2 === code) home.push(m);
      else if (linkedL2(m).indexOf(code) !== -1) linked.push(m);
    });
    return home.concat(linked);
  }

  function stepById(map, id) {
    var s = (map && map.steps) || [];
    for (var i = 0; i < s.length; i++) if (s[i] && s[i].id === id) return s[i];
    return null;
  }

  function colOf(step, index) { return typeof step.col === 'number' && isFinite(step.col) ? step.col : index; }
  function rowOf(step) { return typeof step.row === 'number' && isFinite(step.row) ? step.row : 0; }

  /* edgesOf(map): the map's edges. When the map has no edges list, the steps connect in order:
     start -> step-1 -> ... -> last -> end (maps with noStartEnd get the chain between the steps only). */
  function edgesOf(map) {
    if (map && Array.isArray(map.edges)) return map.edges.slice();
    var ids = ((map && map.steps) || []).map(function (s) { return s.id; }), out = [], i;
    if (!ids.length) return out;
    var bare = !!(map && map.noStartEnd);
    if (!bare) out.push({ from: 'start', to: ids[0] });
    for (i = 0; i < ids.length - 1; i++) out.push({ from: ids[i], to: ids[i + 1] });
    if (!bare) out.push({ from: ids[ids.length - 1], to: 'end' });
    return out;
  }

  /* runsByL2(map): consecutive columns that belong to the same L2, for the colour bands.
     A column takes the L2 of its first step that carries an L3 tag, so a column with a tagged and an untagged step counts as the
     tagged one. A column with no tagged step is "Outside CO". Returns [{l2, outside, label, fromCol, toCol, cols, stepIds}]. */
  function runsByL2(map) {
    var cols = {}, order = [];
    ((map && map.steps) || []).forEach(function (s, i) {
      var c = colOf(s, i);
      if (!cols[c]) { cols[c] = []; order.push(c); }
      cols[c].push(s);
    });
    order.sort(function (a, b) { return a - b; });
    var runs = [];
    order.forEach(function (c) {
      var tagged = cols[c].filter(function (s) { return l2Of(s.l3); });
      var l2 = tagged.length ? l2Of(tagged[0].l3) : '';
      var last = runs[runs.length - 1];
      if (last && last.l2 === (l2 || null)) {
        last.toCol = c; last.cols.push(c);
        cols[c].forEach(function (s) { last.stepIds.push(s.id); });
      } else {
        runs.push({ l2: l2 || null, outside: !l2, label: l2 || OUTSIDE, fromCol: c, toCol: c, cols: [c], stepIds: cols[c].map(function (s) { return s.id; }) });
      }
    });
    return runs;
  }

  function l3Codes(d) {
    var set = {}, l3 = data(d).l3;
    if (l3 && typeof l3 === 'object') Object.keys(l3).forEach(function (k) { (l3[k] || []).forEach(function (f) { if (f && f.code) set[f.code] = 1; }); });
    return set;
  }
  function l2Codes(d) {
    var set = {};
    (data(d).taxonomy || []).forEach(function (a) { (a.l1 || []).forEach(function (b) { (b.l2 || []).forEach(function (x) { set[x.code] = 1; }); }); });
    return set;
  }

  /* validateMap(map, data): a list of problems as plain sentences (empty list = fine). Checks one map; map ids must also be
     unique across maps, which the caller checks (see validate() in index.html). */
  function validateMap(map, d) {
    var out = [];
    if (!map || typeof map !== 'object' || Array.isArray(map)) return ['process map is not an object'];
    var lab = 'process map ' + (isStr(map.id) ? map.id : '(no id)');
    var P = function (msg) { out.push(lab + ': ' + msg); };
    var dd = data(d), haveTax = Array.isArray(dd.taxonomy) && dd.taxonomy.length, haveL3 = dd.l3 && typeof dd.l3 === 'object';
    var L2 = haveTax ? l2Codes(dd) : null, L3 = haveL3 ? l3Codes(dd) : null;
    if (!isStr(map.id)) P('has no id');
    if (!isStr(map.title)) P('has no title');
    if (!isStr(map.tower)) P('has no tower');
    if (!isStr(map.homeL2)) P('has no home L2');
    else if (L2 && !L2[map.homeL2]) P('home L2 ' + map.homeL2 + ' is not in the taxonomy');
    if (!Array.isArray(map.laneOrder) || !map.laneOrder.length) P('has no lanes (laneOrder)');
    if (map.status !== undefined && STATUSES.indexOf(map.status) === -1) P('has an unknown status ' + JSON.stringify(map.status));
    if (map.raciStatus !== undefined && RACI_STATUSES.indexOf(map.raciStatus) === -1) P('has an unknown raciStatus ' + JSON.stringify(map.raciStatus));
    if (map.detailLevel !== undefined && !(typeof map.detailLevel === 'number' && map.detailLevel % 1 === 0 && map.detailLevel >= 0 && map.detailLevel <= 4)) P('detailLevel must be a whole number from 0 to 4');
    var steps = map.steps;
    if (!Array.isArray(steps) || !steps.length) { P('has no steps'); return out; }
    var ids = {}, lanes = Array.isArray(map.laneOrder) ? map.laneOrder : [];
    steps.forEach(function (s) {
      if (!s || typeof s !== 'object') { P('has a step that is not an object'); return; }
      var sid = s.id;
      if (!/^step-\d+$/.test(sid || '')) P('step has a bad id ' + JSON.stringify(sid));
      if (ids[sid]) P('duplicate step id ' + sid);
      ids[sid] = 1;
      if (!isStr(s.text)) P(sid + ' has no text');
      if (!isStr(s.lane)) P(sid + ' has no lane');
      else if (lanes.indexOf(s.lane) === -1) P(sid + ' lane ' + JSON.stringify(s.lane) + ' is not in laneOrder');
      if (s.type !== undefined && TYPES.indexOf(s.type) === -1) P(sid + ' has an unknown type ' + JSON.stringify(s.type));
      if (s.notes !== undefined && !Array.isArray(s.notes)) P(sid + ' notes must be a list');
      if (s.items !== undefined && !Array.isArray(s.items)) P(sid + ' items must be a list');
      else if (s.items && Array.isArray(dd.items)) s.items.forEach(function (iid) { if (!dd.items.some(function (x) { return x.id === iid; })) P(sid + ' links to unknown knowledge item ' + JSON.stringify(iid)); });
      ['l3', 'alsoL3'].forEach(function (f) { if (s[f] && L3 && !L3[s[f]]) P(sid + ' ' + f + ' ' + s[f] + ' is not in the taxonomy L3 list'); });
      if (s.raci !== undefined) {
        if (!s.raci || typeof s.raci !== 'object') P(sid + ' raci must be an object');
        else if ((s.type || 'step') === 'step' && !(Array.isArray(s.raci.A) && s.raci.A.length === 1)) P(sid + ' should have exactly one A in its RACI (found ' + (Array.isArray(s.raci.A) ? s.raci.A.length : 0) + ')');
      }
    });
    var edges = edgesOf(map), out1 = {};
    if (map.edges !== undefined && !Array.isArray(map.edges)) P('edges must be a list');
    edges.forEach(function (e, i) {
      if (!e || typeof e !== 'object') { P('edge ' + (i + 1) + ' is not an object'); return; }
      var okFrom = e.from === 'start' || (e.from !== 'end' && ids[e.from]), okTo = e.to === 'end' || (e.to !== 'start' && ids[e.to]);
      if (!okFrom) P('edge ' + (i + 1) + ' starts at ' + JSON.stringify(e.from) + ', which is not a step or start');
      if (!okTo) P('edge ' + (i + 1) + ' goes to ' + JSON.stringify(e.to) + ', which is not a step or end');
      if (e.label !== undefined && typeof e.label !== 'string') P('edge ' + (i + 1) + ' label must be text');
      if (e.route !== undefined && ROUTES.indexOf(e.route) === -1) P('edge ' + (i + 1) + ' has an unknown route ' + JSON.stringify(e.route));
      if (okFrom) out1[e.from] = 1;
    });
    steps.forEach(function (s) { if (s && s.type === 'decision' && !out1[s.id]) P('decision ' + s.id + ' has no outgoing edge'); });
    return out;
  }


  /* ======================= names, steps, glossary ======================= */
  function l2Name(code, d) {
    var tax = data(d).taxonomy || [], n = '';
    tax.forEach(function (a) { (a.l1 || []).forEach(function (b) { (b.l2 || []).forEach(function (x) { if (x.code === code) n = x.name; }); }); });
    return n;
  }
  function l3Name(code, d) {
    var l3 = data(d).l3 || {}, l2 = l2Of(code), list = l3[l2] || [];
    for (var i = 0; i < list.length; i++) if (list[i].code === code) return list[i].name;
    return '';
  }
  function stepNo(s, i) { return s && s.n != null ? s.n : i + 1; }
  /* stepNumbers(map, l2): the display numbers of the steps tagged with that L2, in order */
  function stepNumbers(map, l2) {
    var out = [];
    ((map && map.steps) || []).forEach(function (s, i) { if (l2Of(s.l3) === l2) out.push(stepNo(s, i)); });
    return out;
  }
  /* formatSteps([22,23,24]) -> "steps 22-24"; [5,6,7,14] -> "steps 5, 6, 7, 14" (exact numbers when they are not one run); [3] -> "step 3" */
  function formatSteps(nums) {
    var a = nums.slice().sort(function (x, y) { return x - y; });
    if (!a.length) return '';
    if (a.length === 1) return 'step ' + a[0];
    var run = true; for (var i = 1; i < a.length; i++) if (a[i] !== a[i - 1] + 1) run = false;
    return run ? 'steps ' + a[0] + '-' + a[a.length - 1] : 'steps ' + a.join(', ');
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* glossary: a term counts when it appears as a whole word. "GST / VAT" is two terms. All-capitals terms match only in capitals (so "so" is not SO);
     terms with lower-case letters (CoA) match in any case (COA). The words themselves are never changed, only wrapped. */
  function termMatcher(terms) {
    var list = [], byKey = {};
    (terms || []).forEach(function (g) {
      if (!g || !g.term || !g.meaning) return;
      String(g.term).split(/\s+\/\s+/).forEach(function (t) {
        t = t.trim(); if (!t) return;
        var ci = /[a-z]/.test(t), key = ci ? t.toLowerCase() : t;
        if (!byKey[key]) { byKey[key] = { term: t, meaning: g.meaning, ci: ci }; list.push(byKey[key]); }
      });
    });
    function rx(arr, flags) { return arr.length ? new RegExp('(?<![A-Za-z0-9])(' + arr.sort(function (a, b) { return b.term.length - a.term.length; }).map(function (x) { return x.term.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }).join('|') + ')(?![A-Za-z0-9])', flags) : null; }
    var cs = rx(list.filter(function (x) { return !x.ci; }), 'g'), ci = rx(list.filter(function (x) { return x.ci; }), 'gi');
    return { byKey: byKey, cs: cs, ci: ci };
  }
  /* plain text for a box: escaped, with a soft break allowed after a slash (price/monthly/Quarterly) so long words wrap at the slash instead of mid-word. The words are not changed. */
  function escSoft(s) { return esc(s).replace(/\//g, '/<wbr>'); }
  function glossify(text, matcher) {
    text = String(text == null ? '' : text);
    if (!matcher || (!matcher.cs && !matcher.ci)) return escSoft(text);
    var hits = [];
    [matcher.cs, matcher.ci].forEach(function (re) {
      if (!re) return; re.lastIndex = 0; var m;
      while ((m = re.exec(text))) { if (!m[0]) { re.lastIndex++; continue; } hits.push({ at: m.index, end: m.index + m[0].length, w: m[0] }); }
    });
    hits.sort(function (a, b) { return a.at - b.at; });
    var out = '', last = 0;
    hits.forEach(function (h) {
      if (h.at < last) return;
      var e = matcher.byKey[h.w] || matcher.byKey[h.w.toLowerCase()]; if (!e) return;
      out += escSoft(text.slice(last, h.at)) + '<span class="kmm-gl" data-term="' + esc(e.term) + '" data-meaning="' + esc(e.meaning) + '" title="' + esc(e.term + ': ' + e.meaning) + '">' + esc(h.w) + '</span>';
      last = h.end;
    });
    return out + escSoft(text.slice(last));
  }
  /* glossaryIn(texts, matcher): the distinct glossary terms that occur in the given texts, [{term, meaning}] */
  function glossaryIn(texts, matcher) {
    var seen = {}, out = [];
    (matcher && (matcher.cs || matcher.ci) ? texts : []).forEach(function (t) {
      [matcher.cs, matcher.ci].forEach(function (re) {
        if (!re) return; re.lastIndex = 0; var m;
        while ((m = re.exec(String(t || '')))) { if (!m[0]) { re.lastIndex++; continue; } var e = matcher.byKey[m[0]] || matcher.byKey[m[0].toLowerCase()]; if (e && !seen[e.term]) { seen[e.term] = 1; out.push({ term: e.term, meaning: e.meaning }); } }
      });
    });
    return out;
  }

  /* RACI chips: one per letter that has people ("R CSS", "I Cust, Elite +2"). Names use the short labels from processMapSettings.
     When the same role is both Responsible and Accountable on a step, the two chips become one: "R/A CSS". A role that is only R
     (or only A) keeps its own chip. */
  var RACI_WORD = { R: 'Responsible', A: 'Accountable', C: 'Consulted', I: 'Informed' };
  function raciChips(raci, abbr, limit) {
    var out = [];
    if (!raci || typeof raci !== 'object') return out;
    var lab = function (p) { return (abbr && abbr[p]) || p; };
    var sets = {};
    ['R', 'A', 'C', 'I'].forEach(function (k) { sets[k] = Array.isArray(raci[k]) ? raci[k].filter(Boolean) : []; });
    var aLabels = sets.A.map(lab);
    var both = sets.R.filter(function (p) { return aLabels.indexOf(lab(p)) !== -1; });
    var bothL = both.map(lab);
    var groups = [];
    if (both.length) groups.push({ letter: 'R/A', word: 'Responsible and Accountable', people: both.concat(sets.A.filter(function (p) { return bothL.indexOf(lab(p)) !== -1 && both.indexOf(p) === -1; })) });
    var restR = sets.R.filter(function (p) { return both.indexOf(p) === -1; }), restA = sets.A.filter(function (p) { return bothL.indexOf(lab(p)) === -1; });
    if (restR.length) groups.push({ letter: 'R', word: RACI_WORD.R, people: restR });
    if (restA.length) groups.push({ letter: 'A', word: RACI_WORD.A, people: restA });
    if (sets.C.length) groups.push({ letter: 'C', word: RACI_WORD.C, people: sets.C });
    if (sets.I.length) groups.push({ letter: 'I', word: RACI_WORD.I, people: sets.I });
    groups.forEach(function (g) {
      var labels = [], seen = {};
      g.people.forEach(function (p) { var l = lab(p); if (!seen[l]) { seen[l] = 1; labels.push(l); } });
      var shown = [], len = 0;
      for (var i = 0; i < labels.length; i++) { var add = labels[i].length + (shown.length ? 2 : 0); if (shown.length && len + add > (limit || 16)) break; shown.push(labels[i]); len += add; }
      var more = labels.length - shown.length;
      out.push({ letter: g.letter, word: g.word, text: shown.join(', ') + (more > 0 ? ' +' + more : ''), full: g.people });
    });
    return out;
  }

  /* ======================= colours ======================= */
  var PALETTE = [['#1a5dc8', '#5ba4f5'], ['#6d28d9', '#b69cff'], ['#15803d', '#4ade80'], ['#c2410c', '#fb9a5c'], ['#be123c', '#fb7185'], ['#0369a1', '#38bdf8'],
    ['#92400e', '#e0a35e'], ['#4338ca', '#a5b4fc'], ['#0f766e', '#2dd4bf'], ['#a21caf', '#e879f9'], ['#4d7c0f', '#a3e635'], ['#9f1239', '#fda4af']];
  var FIXED = { '1.1.2': 1, '1.1.3': 0, '1.1.4': 2, '1.1.5': 3, '1.1.6': 4, '1.1.7': 5, '1.1.9': 6 };
  /* every L2 keeps the same colour everywhere; "Outside CO" (no L2) is grey */
  var curColors = null;
  var COLOR_NAMES = ['Blue', 'Violet', 'Green', 'Orange', 'Rose', 'Sky blue', 'Brown', 'Indigo', 'Teal', 'Magenta', 'Lime', 'Crimson'];
  function colorIndex(code, d) {
    if (!code) return -1;
    var ov = (d && d.processMapSettings && d.processMapSettings.l2Colors) || curColors;
    if (ov && typeof ov[code] === 'number' && PALETTE[ov[code]]) return ov[code];
    if (FIXED.hasOwnProperty(code)) return FIXED[code];
    var h = 0; for (var i = 0; i < code.length; i++) h = (h * 31 + code.charCodeAt(i)) >>> 0;
    return 7 + (h % (PALETTE.length - 7));
  }
  var cc = function (code) { var i = colorIndex(code); return i < 0 ? 'kmm-cx' : 'kmm-c' + i; };

  var CSS = null;
  function buildCss() {
    var light = '', dark = '';
    PALETTE.forEach(function (p, i) { light += '.kmm-c' + i + '{--kc:' + p[0] + ';--kt:#fff}'; dark += '.kmm-c' + i + '{--kc:' + p[1] + ';--kt:#09172b}'; });
    light += '.kmm-cx{--kc:#64748b;--kt:#fff}'; dark += '.kmm-cx{--kc:#94a3b8;--kt:#09172b}';
    var dk = '@media (prefers-color-scheme:dark){' + dark.replace(/\.kmm-c/g, ':root:not([data-theme="light"]) .kmm-c') + '}' + dark.replace(/\.kmm-c/g, ':root[data-theme="dark"] .kmm-c');
    return light + dk + [
      '.kmm{position:relative;min-width:0;color:var(--ink,#0f2342);font-size:12px;line-height:1.35}',
      '.kmm *{box-sizing:border-box}',
      '.kmm-bar{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between;margin:0 0 6px}',
      '.kmm-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 0 auto;flex:none}',
      '.kmm-expand{display:inline-flex;align-items:center;gap:6px}.kmm-expand svg{flex:none}',
      '.kmm-fill{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}.kmm-fill .kmm-status{flex:none;margin:6px 0}',
      '.kmm-fill .kmm-body{flex:1 1 auto;min-height:0;grid-template-rows:minmax(0,1fr)}.kmm-fill .kmm-scroll{overflow-y:auto}',
      '.kmm-fill .kmm-head{position:sticky;top:0;z-index:4;background:var(--surface,#fff)}.kmm-fill .kmm-lanes{overflow:hidden}.kmm-lanein{position:absolute;left:0;right:0;top:0}.kmm-fill .kmm-lanehd{z-index:5;background:var(--surface-2,#e8f0fb)}',
      '.kmm-fill .kmm-ov{flex:none}.kmm-fill .kmm-key{flex:none;font-size:11px;margin-top:6px;max-height:64px;overflow:auto}.kmm-fill .kmm-list{flex:1 1 auto;min-height:0;overflow-y:auto;align-content:start;grid-auto-rows:max-content}',
      '.kmm-btn{border:1px solid var(--line,#d9e3f1);background:var(--surface,#fff);color:var(--ink,#0f2342);border-radius:9px;padding:6px 12px;font:600 12.5px/1.2 inherit;cursor:pointer}',
      '.kmm-btn:hover{border-color:var(--brand,#1a5dc8);color:var(--brand,#1a5dc8)}.kmm-btn[aria-pressed="true"]{background:var(--brand,#1a5dc8);border-color:var(--brand,#1a5dc8);color:var(--on-brand,#fff)}',
      '.kmm-sw{display:inline-flex;gap:6px;align-items:center;font-weight:600;font-size:12.5px;cursor:pointer}',
      '.kmm-body{display:grid;grid-template-columns:118px minmax(0,1fr);border:1px solid var(--line,#d9e3f1);border-radius:12px;overflow:hidden;background:var(--surface,#fff)}',
      '.kmm-lanes{position:relative;border-right:1px solid var(--line,#d9e3f1);background:var(--surface-2,#e8f0fb)}',
      '.kmm-lane{position:absolute;left:0;right:0;display:flex;align-items:center;padding:0 8px;font-weight:700;color:var(--ink,#0f2342);overflow:hidden;border-top:1px solid var(--line,#d9e3f1);overflow-wrap:anywhere}',
      '.kmm-lanehd{position:absolute;left:0;right:0;top:0;display:flex;align-items:flex-end;padding:0 8px 4px;color:var(--muted,#55657f);font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;font-weight:700}',
      '.kmm-scroll{overflow-x:auto;overflow-y:hidden;position:relative;outline-offset:-2px;cursor:grab;-webkit-overflow-scrolling:touch}.kmm-scroll.drag{cursor:grabbing;user-select:none}',
      '.kmm-inner{position:relative}',
      '.kmm-head{position:relative}',
      '.kmm-band{position:absolute;top:0;height:28px;background:var(--kc);color:var(--kt);font-weight:700;font-size:11.5px;white-space:nowrap;overflow:clip;border-right:2px solid var(--surface,#fff)}',
      '.kmm-bl{position:sticky;left:0;display:inline-block;padding:0 10px;line-height:28px;max-width:100%}',
      '.kmm-band.focus{outline:3px solid var(--kc);outline-offset:-3px;box-shadow:inset 0 0 0 3px var(--surface,#fff)}',
      '.kmm-phase{position:absolute;height:20px;background:var(--surface-2,#e8f0fb);color:var(--muted,#55657f);font-weight:700;font-size:10.5px;letter-spacing:.05em;text-transform:uppercase;border-right:2px solid var(--surface,#fff);white-space:nowrap;overflow:clip}.kmm-phase .kmm-bl{line-height:20px}',
      '.kmm-zoom{position:relative;overflow:hidden}',
      '.kmm-canvas{position:absolute;left:0;top:0;transform-origin:0 0}',
      '.kmm-svg{position:absolute;left:0;top:0;pointer-events:none;overflow:visible}',
      '.kmm-shade{fill:var(--kc);fill-opacity:.09}.kmm-outline{fill:none;stroke:var(--kc);stroke-width:2.5;stroke-dasharray:7 5}',
      '.kmm-laneline{stroke:var(--line,#d9e3f1);stroke-width:1}.kmm-lanealt{fill:var(--surface-2,#e8f0fb);fill-opacity:.35}',
      '.kmm-edge{fill:none;stroke:var(--muted,#55657f);stroke-width:1.6}.kmm-edge.dim{opacity:.5}',
      '.kmm-arrow{fill:var(--muted,#55657f)}',
      '.kmm-elabel{font:700 10.5px inherit;fill:var(--ink,#0f2342);paint-order:stroke;stroke:var(--surface,#fff);stroke-width:4px;stroke-linejoin:round}',
      '.kmm-se{position:absolute;display:flex;align-items:center;justify-content:center;height:26px;min-width:54px;padding:0 12px;border-radius:999px;background:var(--hdr1,#0b1f3a);color:var(--hdr-ink,#fff);font-weight:700;font-size:11.5px}',
      '.kmm-step{position:absolute;display:block;text-align:left;padding:7px 9px 8px;background:var(--surface,#fff);color:var(--ink,#0f2342);border:1.5px solid var(--line,#d9e3f1);border-radius:10px;font:inherit;font-size:12px;line-height:1.35;cursor:pointer;box-shadow:0 1px 3px rgba(11,31,58,.08)}',
      '.kmm-step:hover{border-color:var(--brand,#1a5dc8)}.kmm-step.cond{border-style:dashed;border-color:var(--muted,#55657f)}',
      '.kmm-step.sel{border-color:var(--brand,#1a5dc8);box-shadow:0 0 0 3px var(--brand-soft,#e3edfb),0 3px 10px rgba(11,31,58,.18);z-index:3}',
      '.kmm-step.hi{border-color:var(--kc);border-width:2px}.kmm-step.dim{opacity:.55}.kmm-step.dim:hover,.kmm-step.dim.sel,.kmm-step.dim:focus-visible{opacity:1}',
      '.kmm-step:focus-visible,.kmm-card button:focus-visible{outline:3px solid var(--brand,#1a5dc8);outline-offset:2px}',
      '.kmm-hd{display:flex;align-items:center;gap:6px;margin-bottom:4px}',
      '.kmm-n{color:var(--muted,#55657f);font-weight:700;font-size:11px;min-width:14px}',
      '.kmm-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--partial,#efcf6a);flex:none}',
      '.kmm-pill{margin-left:auto;background:var(--kc);color:var(--kt);border-radius:999px;padding:1px 8px;font-weight:700;font-size:10.5px;white-space:nowrap}',
      '.kmm-t{display:block;overflow-wrap:anywhere}.kmm-t.b{font-weight:700}.kmm-sub{display:block;margin-top:3px;color:var(--muted,#55657f);overflow-wrap:anywhere}',
      '.kmm-raci{display:flex;flex-wrap:wrap;gap:3px;margin-top:6px}',
      '.kmm-rc{display:inline-flex;align-items:center;gap:3px;border-radius:999px;padding:1px 7px 1px 2px;font-size:10px;font-weight:600;white-space:nowrap;background:var(--rc-bg);color:var(--rc-ink)}',
      '.kmm-rc b{display:inline-grid;place-items:center;width:14px;height:14px;border-radius:50%;background:var(--rc-ink);color:var(--rc-bg);font-size:9px}',
      '.kmm-rc.ra b{width:auto;padding:0 5px;border-radius:999px}.kmm-rc{max-width:100%}',
      '.kmm-rc.ra{--rc-bg:#dfe4fb;--rc-ink:#2f3fa8}',
      '.kmm-rc.r{--rc-bg:#dbe8fb;--rc-ink:#154fb0}.kmm-rc.a{--rc-bg:#ece4fb;--rc-ink:#5b21b6}.kmm-rc.c{--rc-bg:#fbefd2;--rc-ink:#8a5a06}.kmm-rc.i{--rc-bg:#e6eaf0;--rc-ink:#475569}',
      '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .kmm-rc.ra{--rc-bg:#1f2a55;--rc-ink:#a9b8ff}:root:not([data-theme="light"]) .kmm-rc.r{--rc-bg:#163153;--rc-ink:#8fc0ff}:root:not([data-theme="light"]) .kmm-rc.a{--rc-bg:#2c2147;--rc-ink:#c9b2ff}:root:not([data-theme="light"]) .kmm-rc.c{--rc-bg:#3a3218;--rc-ink:#efd78c}:root:not([data-theme="light"]) .kmm-rc.i{--rc-bg:#1e3142;--rc-ink:#b6c4d3}}',
      ':root[data-theme="dark"] .kmm-rc.ra{--rc-bg:#1f2a55;--rc-ink:#a9b8ff}:root[data-theme="dark"] .kmm-rc.r{--rc-bg:#163153;--rc-ink:#8fc0ff}:root[data-theme="dark"] .kmm-rc.a{--rc-bg:#2c2147;--rc-ink:#c9b2ff}:root[data-theme="dark"] .kmm-rc.c{--rc-bg:#3a3218;--rc-ink:#efd78c}:root[data-theme="dark"] .kmm-rc.i{--rc-bg:#1e3142;--rc-ink:#b6c4d3}',
      '.kmm-noraci .kmm-raci{display:none}',
      '.kmm-dec{padding:0;display:flex;align-items:center;justify-content:center;background:transparent;border:0;box-shadow:none}',
      '.kmm-dec .kmm-dia{position:absolute;inset:0;width:100%;height:100%}.kmm-dia polygon{fill:var(--surface,#fff);stroke:var(--line,#d9e3f1);stroke-width:1.5}',
      '.kmm-dec:hover .kmm-dia polygon{stroke:var(--brand,#1a5dc8)}.kmm-dec.sel .kmm-dia polygon{stroke:var(--brand,#1a5dc8);stroke-width:2.5}.kmm-dec.cond .kmm-dia polygon{stroke-dasharray:5 3}',
      '.kmm-dec .kmm-n{position:absolute;left:6px;top:4px}.kmm-dec .kmm-pill{position:absolute;right:6px;top:4px}.kmm-dec .kmm-dot{position:absolute;left:26px;top:9px}',
      '.kmm-dtext{position:relative;width:56%;text-align:center;font-weight:700;overflow-wrap:anywhere}',
      '.kmm-step.flash,.kmm-card.flash{animation:kmmFlash 1.8s ease 1}@keyframes kmmFlash{0%,60%{box-shadow:0 0 0 6px var(--brand-soft,#e3edfb),0 0 0 9px var(--brand,#1a5dc8)}100%{box-shadow:0 1px 3px rgba(11,31,58,.08)}}',
      '.kmm-gl{border-bottom:1.5px dotted var(--brand,#1a5dc8);cursor:help}',
      '.kmm-ov{position:relative;height:22px;margin-top:8px;border-radius:6px;overflow:hidden;background:var(--surface-2,#e8f0fb);cursor:pointer}',
      '.kmm-ovseg{position:absolute;top:0;bottom:0;background:var(--kc);opacity:.85;border-right:2px solid var(--surface,#fff)}',
      '.kmm-ovframe{position:absolute;top:0;bottom:0;border:2px solid var(--ink,#0f2342);background:rgba(255,255,255,.28);border-radius:4px;pointer-events:none}',
      '.kmm-view{display:flex;flex-wrap:wrap;gap:6px;align-items:center;flex:1 1 auto;min-width:0}.kmm-viewlbl{color:var(--muted,#55657f);font-weight:700;font-size:11px;letter-spacing:.06em;text-transform:uppercase;margin-right:2px}',
      '.kmm-chip{display:inline-flex;align-items:center;gap:6px;border:1.5px solid var(--line,#d9e3f1);background:var(--surface,#fff);color:var(--ink,#0f2342);border-radius:999px;padding:5px 12px;font:600 12.5px/1.2 inherit;cursor:pointer;text-align:left}',
      '.kmm-chip i{width:10px;height:10px;border-radius:50%;background:var(--kc,var(--brand,#1a5dc8));flex:none}.kmm-chip-all i{display:none}',
      '.kmm-chip:hover{border-color:var(--kc,var(--brand,#1a5dc8))}.kmm-chip[aria-pressed="true"]{background:var(--kc,var(--brand,#1a5dc8));border-color:var(--kc,var(--brand,#1a5dc8));color:var(--kt,var(--on-brand,#fff))}.kmm-chip[aria-pressed="true"] i{background:var(--kt,#fff)}',
      '.kmm-here{font-style:normal;font-size:10.5px;font-weight:700;border:1px solid currentColor;border-radius:999px;padding:0 6px;margin-left:2px;white-space:nowrap;vertical-align:1px}',
      '@media (max-width:699px){.kmm-cn{display:none}.kmm-chip{padding:5px 10px}}',
      '.kmm-chip:focus-visible,.kmm-hp:focus-visible{outline:3px solid var(--brand,#1a5dc8);outline-offset:2px}',
      '.kmm-status{margin:0 0 10px;font-size:13px;color:var(--ink,#0f2342);min-height:1.4em}',
      '.kmm-hp{position:absolute;display:flex;align-items:center;justify-content:center;height:26px;padding:0 12px;border-radius:999px;border:1.5px dashed var(--muted,#55657f);background:var(--surface,#fff);color:var(--ink,#0f2342);font:700 11.5px inherit;white-space:nowrap;cursor:pointer}.kmm-hp:hover{border-color:var(--brand,#1a5dc8);color:var(--brand,#1a5dc8)}',
      '.kmm-div{stroke:var(--muted,#55657f);stroke-width:1.5;stroke-dasharray:5 5}',
      '.kmm-divl{position:absolute;top:0;height:28px;line-height:28px;text-align:center;font-size:10.5px;font-weight:700;color:var(--muted,#55657f);white-space:nowrap;overflow:hidden}',
      '.kmm-hidden{margin:0;padding:4px 10px;border:1.5px dashed var(--muted,#55657f);border-radius:8px;color:var(--muted,#55657f);font-weight:700;font-size:12px;text-align:center}',
      '.kmm-ovseg.off{filter:grayscale(1);opacity:.28}',
      '.kmm-key{margin-top:8px;color:var(--muted,#55657f);font-size:11.5px}.kmm-key b{color:var(--ink,#0f2342)}',
      '.kmm-tip{position:absolute;z-index:20;max-width:260px;background:var(--hdr1,#0b1f3a);color:var(--hdr-ink,#fff);border-radius:9px;padding:7px 10px;font-size:12px;box-shadow:0 8px 22px rgba(5,20,35,.35)}',
      '.kmm-list{display:grid;gap:8px}',
      '.kmm-lh{margin:10px 0 0;padding:6px 10px;border-radius:8px;background:var(--kc);color:var(--kt);font-size:13px}',
      '.kmm-card{background:var(--surface,#fff);border:1.5px solid var(--line,#d9e3f1);border-radius:12px;padding:0;overflow:hidden}.kmm-card.sel{border-color:var(--brand,#1a5dc8);box-shadow:0 0 0 3px var(--brand-soft,#e3edfb)}.kmm-card.cond{border-style:dashed}',
      '.kmm-card .kmm-main{display:block;width:100%;text-align:left;background:none;border:0;padding:10px 12px;font:inherit;font-size:13px;color:inherit;cursor:pointer}',
      '.kmm-card .kmm-meta{display:flex;gap:8px;align-items:center;margin-bottom:5px;color:var(--muted,#55657f);font-weight:700}',
      '.kmm-card .kmm-nb{display:block;width:100%;text-align:left;background:var(--surface-2,#e8f0fb);border:0;border-top:1px solid var(--line,#d9e3f1);padding:6px 12px;font:600 12px inherit;color:var(--brand,#1a5dc8);cursor:pointer}',
      '.kmm-card ul{margin:0;padding:8px 12px 8px 28px;font-size:12.5px;border-top:1px solid var(--line,#d9e3f1)}',
      '@media (prefers-reduced-motion:reduce){.kmm *{transition:none!important;scroll-behavior:auto!important}}'
    ].join('\n');
  }
  function ensureStyles() {
    if (document.getElementById('kmm-style')) return;
    var st = document.createElement('style'); st.id = 'kmm-style'; st.textContent = CSS || (CSS = buildCss()); document.head.appendChild(st);
  }

  /* ======================= geometry ======================= */
  var W = 136, GAP = 22, GAP0 = 22, LANE_PAD = 12, ROW_GAP = 10, HEAD_BAND = 28, HEAD_PHASE = 20, DIVW = 120, MIN_LANE = 64, FOCUS_MIN_ZOOM = 0.8, FIT_READ_ZOOM = 11 / 12;

  function pt(x, y) { return { x: x, y: y }; }
  function box(x, y, w, h) { return { x: x, y: y, w: w, h: h, l: x, r: x + w, t: y, b: y + h, cx: x + w / 2, cy: y + h / 2 }; }
  function segHitsBox(a, b, bx, m) {
    var x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
    return !(x2 < bx.l - m || x1 > bx.r + m || y2 < bx.t - m || y1 > bx.b + m);
  }
  function pathHits(points, boxes, skip) {
    var n = 0;
    for (var i = 0; i < points.length - 1; i++) {
      for (var k = 0; k < boxes.length; k++) { if (skip.indexOf(boxes[k].id) !== -1) continue; if (segHitsBox(points[i], points[i + 1], boxes[k], 2)) n++; }
    }
    return n;
  }
  /* routes: same row = straight; same column = vertical; otherwise horizontal then vertical; route "down-then-across" = vertical then horizontal.
     If a line would pass through another box, the other shapes are tried before settling for the first. */
  function candidates(A, B, tag) {
    var out = [], sameY = Math.abs(A.cy - B.cy) < 1.5, sameX = Math.abs(A.cx - B.cx) < 1.5, fwd = B.cx > A.cx, down = B.cy > A.cy;
    if (sameY) { out.push(fwd ? [pt(A.r, A.cy), pt(B.l, B.cy)] : [pt(A.l, A.cy), pt(B.r, B.cy)]); }
    else if (sameX) { out.push(down ? [pt(A.cx, A.b), pt(B.cx, B.t)] : [pt(A.cx, A.t), pt(B.cx, B.b)]); }
    else {
      var hv = [fwd ? pt(A.r, A.cy) : pt(A.l, A.cy), pt(B.cx, A.cy), down ? pt(B.cx, B.t) : pt(B.cx, B.b)];
      var vh = [down ? pt(A.cx, A.b) : pt(A.cx, A.t), pt(A.cx, B.cy), fwd ? pt(B.l, B.cy) : pt(B.r, B.cy)];
      out = tag === 'down-then-across' ? [vh, hv] : [hv, vh];
      var gx = fwd ? B.l - GAP / 2 : B.r + GAP / 2;
      out.push([fwd ? pt(A.r, A.cy) : pt(A.l, A.cy), pt(gx, A.cy), pt(gx, B.cy), fwd ? pt(B.l, B.cy) : pt(B.r, B.cy)]);
      var gy = down ? A.b + ROW_GAP / 2 : A.t - ROW_GAP / 2, gx2 = fwd ? A.r + GAP / 2 : A.l - GAP / 2;
      out.push([fwd ? pt(A.r, A.cy) : pt(A.l, A.cy), pt(gx2, A.cy), pt(gx2, gy), pt(gx, gy), pt(gx, B.cy), fwd ? pt(B.l, B.cy) : pt(B.r, B.cy)]);
    }
    return out;
  }
  function routeEdge(A, B, tag, boxes) {
    var cs = candidates(A, B, tag), best = null, bestN = 1e9;
    for (var i = 0; i < cs.length; i++) { var n = pathHits(cs[i], boxes, [A.id, B.id]); if (n < bestN) { best = cs[i]; bestN = n; } if (n === 0) break; }
    return { points: best, hits: bestN };
  }
  function roundedPath(p, r) {
    var d = 'M' + p[0].x + ' ' + p[0].y;
    for (var i = 1; i < p.length - 1; i++) {
      var a = p[i - 1], b = p[i], c = p[i + 1], l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y), rr = Math.min(r, l1 / 2, l2 / 2);
      var p1 = pt(b.x - (b.x - a.x) / l1 * rr, b.y - (b.y - a.y) / l1 * rr), p2 = pt(b.x + (c.x - b.x) / l2 * rr, b.y + (c.y - b.y) / l2 * rr);
      d += ' L' + p1.x + ' ' + p1.y + ' Q' + b.x + ' ' + b.y + ' ' + p2.x + ' ' + p2.y;
    }
    var z = p[p.length - 1]; return d + ' L' + z.x + ' ' + z.y;
  }

  var uid = 0;
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function svgEl(tag, attrs) { var e = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); return e; }

  /* ======================= show only part of a map ======================= */
  var ONLY_ALL = 'outside';   /* the key of the "Outside CO" chip in a selection (links write it as only-outside) */
  function runKey(r) { return r.l2 || ONLY_ALL; }
  function numSort(a, b) { return a - b; }
  /* onlyChips(map): the "show only" choices of a map, built from its own bands (runsByL2): one per L2 and one "Outside CO" when
     the map has steps with no service, in journey order (first appearance). [{key, l2, label, stepIds}] */
  function onlyChips(map, d) {
    var out = [], at = {};
    runsByL2(map).forEach(function (r) {
      var k = runKey(r);
      if (at[k] == null) { at[k] = out.length; out.push({ key: k, l2: r.l2, label: r.l2 ? r.l2 + ' ' + l2Name(r.l2, d) : OUTSIDE, stepIds: [] }); }
      r.stepIds.forEach(function (id) { out[at[k]].stepIds.push(id); });
    });
    return out;
  }
  /* cleanOnly(map, list): a selection made of keys the map really has, in journey order. Picking every choice is the same as picking none. */
  function cleanOnly(map, list, d) {
    var chips = onlyChips(map, d), want = {};
    (Array.isArray(list) ? list : []).forEach(function (k) { want[String(k).toLowerCase() === ONLY_ALL ? ONLY_ALL : String(k)] = 1; });
    var out = chips.filter(function (c) { return want[c.key]; }).map(function (c) { return c.key; });
    return out.length >= chips.length ? [] : out;
  }
  /* rangeText([2,3,4,5,14]) -> "2–5, 14" (en dash) */
  function rangeText(nums) {
    var a = nums.slice().sort(numSort), out = [], i = 0;
    while (i < a.length) { var j = i; while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++; out.push(j > i ? a[i] + '–' + a[j] : String(a[i])); i = j + 1; }
    return out.join(', ');
  }
  function stepsWord(nums) { return (nums.length === 1 ? 'Step ' : 'Steps ') + rangeText(nums); }

  /* ======================= render ======================= */
  /* KMMaps.render(container, map, options) draws one map and returns a controller.
     options: data (default window.KM), focusL2 (outline this service and fade the rest), selected (step id), raci (default true),
     only (the L2 codes to show; "outside" is Outside CO; empty = whole journey), onOnly(list), chips (false hides the View row and the status line), focusL2 (the service page the map was opened from: its chip is tagged "This page"),
     onExpand(ctl, button) (shows the Expand button), fill (the map fills its container, for the expanded view; scrolls inside), barHost (an element the View chips and tools are drawn into instead of above the map),
     mode ("auto" | "lanes" | "list"; auto = list under 700px), onSelect(stepId, step), onRaci(bool), terms (glossary terms), abbreviations. */
  function render(container, map, options) {
    var o = options || {}, dd = data(o.data), ctl = { map: map }, listeners = [], buildListeners = [];
    ensureStyles();
    curColors = (dd.processMapSettings && dd.processMapSettings.l2Colors) || null;
    var abbr = o.abbreviations || (dd.processMapSettings && dd.processMapSettings.laneAbbreviations) || {};
    var matcher = termMatcher(o.terms || dd.glossary);
    var steps = (map && map.steps) || [], raciOn = o.raci !== false, selected = o.selected || null, zoom = 1, mode = null, curMode = null;
    var idxOf = {}; steps.forEach(function (s, i) { idxOf[s.id] = i; });
    var allRuns = runsByL2(map), chipList = onlyChips(map, dd), only = cleanOnly(map, o.only, dd), runOf = {};
    allRuns.forEach(function (r) { r.stepIds.forEach(function (id) { runOf[id] = runKey(r); }); });
    function isVisible(s) { return !only.length || only.indexOf(runOf[s.id]) !== -1; }
    function stepOf(id) { var i = idxOf[id]; return i == null ? null : steps[i]; }
    function numOf(id) { var i = idxOf[id]; return stepNo(steps[i], i); }
    function on(target, ev, fn, opt) { target.addEventListener(ev, fn, opt); listeners.push([target, ev, fn, opt]); }
    function onB(target, ev, fn, opt) { target.addEventListener(ev, fn, opt); buildListeners.push([target, ev, fn, opt]); }
    function offB() { buildListeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); }); buildListeners = []; }
    function modeNow() { return o.mode === 'lanes' || o.mode === 'list' ? o.mode : (window.matchMedia && window.matchMedia('(max-width:699px)').matches ? 'list' : 'lanes'); }
    var tip = null;
    function hideTip() { if (tip) { tip.remove(); tip = null; } }
    function showTip(span, root) {
      hideTip(); tip = el('div', 'kmm-tip'); tip.setAttribute('role', 'status');
      tip.innerHTML = '<b>' + esc(span.getAttribute('data-term')) + '</b>: ' + esc(span.getAttribute('data-meaning'));
      root.appendChild(tip);
      var r = span.getBoundingClientRect(), rr = root.getBoundingClientRect();
      tip.style.left = Math.max(4, Math.min(r.left - rr.left, rr.width - 270)) + 'px'; tip.style.top = (r.bottom - rr.top + 6) + 'px';
    }
    function chipsHtml(s) {
      var ch = raciChips(s.raci, abbr);
      return ch.length ? '<span class="kmm-raci">' + ch.map(function (c) { return '<span class="kmm-rc ' + c.letter.toLowerCase().replace('/', '') + '" title="' + esc(c.word + ': ' + c.full.join(', ')) + '"><b>' + c.letter + '</b> ' + esc(c.text) + '</span>'; }).join('') + '</span>' : '';
    }
    function pillHtml(s) { return '<span class="kmm-pill ' + cc(l2Of(s.l3)) + '" style="background:var(--kc);color:var(--kt)">' + (s.l3 ? esc(s.l3) : esc(OUTSIDE)) + '</span>'; }
    function label(s, i) { return 'Step ' + stepNo(s, i) + (s.type === 'decision' ? ' (decision)' : '') + ', ' + s.lane + ': ' + s.text; }

    /* the one view control: "View" chips (Whole journey, then one per service in this map) and the one line that says what is shown */
    function viewRow() {
      var row = el('div', 'kmm-view'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'View');
      var h = '<span class="kmm-viewlbl">View</span><button type="button" class="kmm-chip kmm-chip-all" data-a="onlyall" aria-pressed="' + (only.length ? 'false' : 'true') + '">Whole journey</button>';
      chipList.forEach(function (c) {
        var here = !!o.focusL2 && c.l2 === o.focusL2, nm = c.l2 ? l2Name(c.l2, dd) : '';
        h += '<button type="button" class="kmm-chip ' + cc(c.l2) + '" data-a="only" data-k="' + esc(c.key) + '" aria-pressed="' + (only.indexOf(c.key) !== -1 ? 'true' : 'false') + '" title="' + esc(c.label) + '" aria-label="' + esc(c.label + (here ? ' (this page)' : '')) + '"><i aria-hidden="true"></i><span class="kmm-ct">' +
          (c.l2 ? '<span class="kmm-cc">' + esc(c.l2) + '</span><span class="kmm-cn"> ' + esc(nm) + '</span>' : '<span class="kmm-cc">' + esc(OUTSIDE) + '</span>') + (here ? ' <em class="kmm-here">This page</em>' : '') + '</span></button>';
      });
      row.innerHTML = h; return row;
    }
    /* statusText(): "steps 5–7 and 14" (en dash; "and" before the last piece) */
    function listText(nums) { var t = rangeText(nums).split(', '); return (nums.length === 1 ? 'step ' : 'steps ') + (t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t[t.length - 1] : t[0]); }
    function statusText() {
      if (only.length) { var nums = steps.filter(isVisible).map(function (s) { return numOf(s.id); }); return 'Showing ' + listText(nums) + ' of ' + steps.length; }
      var mine = o.focusL2 ? chipList.filter(function (c) { return c.l2 === o.focusL2; })[0] : null;
      if (mine) return 'Whole journey · ' + listText(mine.stepIds.map(numOf)) + (mine.stepIds.length === 1 ? ' belongs to ' : ' belong to ') + mine.label + ' (this page) and ' + (mine.stepIds.length === 1 ? 'is' : 'are') + ' highlighted';
      return 'Whole journey · ' + steps.length + (steps.length === 1 ? ' step' : ' steps');
    }

    var EXPAND_BTN = '<button type="button" class="kmm-btn kmm-expand" data-a="expand" aria-label="Expand the process map to full window"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M9.5 2H14v4.5M6.5 14H2V9.5M14 2L9.2 6.8M2 14l4.8-4.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Expand</span></button>';
    function q1(sel) { return (o.barHost && o.barHost.querySelector(sel)) || (ctl.root && ctl.root.querySelector(sel)) || null; }
    var built = false;
    function build() {
      offB(); container.innerHTML = ''; hideTip();
      curMode = mode = modeNow();
      var root = el('div', 'kmm' + (o.fill ? ' kmm-fill' : '') + (raciOn ? '' : ' kmm-noraci')); root.setAttribute('data-map', map.id || ''); root.setAttribute('data-mode', mode);
      container.appendChild(root); ctl.root = root;
      var showView = o.chips !== false, bar = el('div', 'kmm-bar'), status = null;
      if (showView && chipList.length > 1) bar.appendChild(viewRow());
      var tools = el('div', 'kmm-tools'); tools.setAttribute('role', 'toolbar'); tools.setAttribute('aria-label', 'Map tools');
      if (mode === 'lanes') tools.innerHTML = '<button type="button" class="kmm-btn" data-a="left" aria-label="Scroll the map left">◀</button><button type="button" class="kmm-btn" data-a="right" aria-label="Scroll the map right">▶</button><button type="button" class="kmm-btn" data-a="fit">Fit to screen</button><button type="button" class="kmm-btn" data-a="read">Actual size</button>';
      tools.innerHTML += '<label class="kmm-sw"><input type="checkbox" data-a="raci" ' + (raciOn ? 'checked' : '') + '> RACI on boxes</label>' + (o.onExpand && !o.fill ? EXPAND_BTN : '');
      bar.appendChild(tools);
      if (o.barHost) { o.barHost.innerHTML = ''; o.barHost.appendChild(bar); } else root.appendChild(bar);
      if (showView) {
        /* the line that says what is shown; after a change it is filled a moment after it is drawn, so screen readers announce it */
        status = el('p', 'kmm-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); root.appendChild(status); ctl.status = status;
        if (built) setTimeout(function () { if (status.isConnected) status.textContent = statusText(); }, 30); else status.textContent = statusText();
        built = true;
      }
      if (mode === 'list') buildList(root); else buildLanes(root);
      var key = el('div', 'kmm-key'); root.appendChild(key); ctl.key = key; buildKey();
      function act(b) {
        var a = b.getAttribute('data-a');
        if (a === 'left') { if (ctl.nudge) ctl.nudge(-1); } else if (a === 'right') { if (ctl.nudge) ctl.nudge(1); } else if (a === 'fit') ctl.fit(); else if (a === 'read') ctl.readSteps();
        else if (a === 'only') ctl.toggleOnly(b.getAttribute('data-k'), true);
        else if (a === 'onlyall') { if (ctl.setOnly([], { refocus: 'all' }) && o.focusL2 && ctl.focusView) ctl.focusView(o.focusL2); }
        else if (a === 'hp') ctl.jumpTo(b.getAttribute('data-hid'));
        else if (a === 'expand') { if (o.onExpand) o.onExpand(ctl, b); }
      }
      on(root, 'click', function (e) {
        var g = e.target.closest('.kmm-gl'); if (g && root.contains(g)) { showTip(g, root); } else if (!e.target.closest('.kmm-tip')) hideTip();
        var b = e.target.closest('[data-a]'); if (!b || !root.contains(b)) return;
        act(b);
      });
      on(root, 'change', function (e) { if (e.target.getAttribute && e.target.getAttribute('data-a') === 'raci') ctl.setRaci(e.target.checked); });
      if (o.barHost) {   /* the View chips and tools live outside the map's own box: listen there too */
        onB(o.barHost, 'click', function (e) { var b = e.target.closest('[data-a]'); if (b && o.barHost.contains(b)) act(b); });
        onB(o.barHost, 'change', function (e) { if (e.target.getAttribute && e.target.getAttribute('data-a') === 'raci') ctl.setRaci(e.target.checked); });
      }
      on(root, 'keydown', function (e) { if (e.key === 'Escape') hideTip(); });
    }
    function buildKey() {
      var used = {}, order = [], ra = false;
      steps.forEach(function (s) { if (s.raci) { ['R', 'A', 'C', 'I'].forEach(function (k) { (s.raci[k] || []).forEach(function (p) { var l = abbr[p] || p; if (l !== p && !used[l]) { used[l] = p; order.push(l); } }); }); if (raciChips(s.raci, abbr).some(function (c) { return c.letter === 'R/A'; })) ra = true; } });
      var h = '<b>RACI:</b> R Responsible · A Accountable · C Consulted · I Informed';
      if (ra) h += ' · R/A the same role is both Responsible and Accountable';
      if (order.length) h += ' · <b>Short names:</b> ' + order.map(function (l) { return esc(l) + ' = ' + esc(used[l]); }).join(', ');
      h += '<br>Dashed border: the step applies only in some cases. Amber dot: the step has notes in the playbook. Dotted underline: a glossary term (hover or tap).';
      ctl.key.innerHTML = h;
    }

    /* ---------- the swimlane ---------- */
    function buildLanes(root) {
      var vsteps = steps.filter(isVisible);
      var lanes = (map.laneOrder || []).slice();
      steps.forEach(function (s) { if (lanes.indexOf(s.lane) === -1) lanes.push(s.lane); });
      if (only.length) lanes = lanes.filter(function (l) { return vsteps.some(function (s) { return s.lane === l; }); });   /* lanes with nothing to show are hidden */
      var body = el('div', 'kmm-body'), labels = el('div', 'kmm-lanes'), scroller = el('div', 'kmm-scroll');
      scroller.tabIndex = 0; scroller.setAttribute('role', 'region'); scroller.setAttribute('aria-label', 'Process map: ' + (map.title || '') + '. Use the left and right arrow keys to move sideways.');
      var inner = el('div', 'kmm-inner'), head = el('div', 'kmm-head'), zoomWrap = el('div', 'kmm-zoom'), canvas = el('div', 'kmm-canvas');
      scroller.appendChild(inner); inner.appendChild(head); inner.appendChild(zoomWrap); zoomWrap.appendChild(canvas);
      body.appendChild(labels); body.appendChild(scroller); root.appendChild(body);
      var ov = el('div', 'kmm-ov'); ov.setAttribute('role', 'group'); ov.setAttribute('aria-label', 'Overview of the whole journey. Click to jump.'); root.appendChild(ov);
      var bg = svgEl('svg', { class: 'kmm-svg' }), edgesSvg = svgEl('svg', { class: 'kmm-svg' });
      canvas.appendChild(bg); canvas.appendChild(edgesSvg);
      var els = {}, seEls = [], pillEls = [];

      /* every column of the whole map (cols), and which ones stay (visPos) */
      var cols = [], colPos = {};
      steps.forEach(function (s, i) { var c = colOf(s, i); if (colPos[c] == null) { colPos[c] = 0; cols.push(c); } });
      cols.sort(numSort); cols.forEach(function (c, i) { colPos[c] = i; });
      var posOf = function (s) { return colPos[colOf(s, idxOf[s.id])]; };
      var visSet = {}; vsteps.forEach(function (s) { visSet[posOf(s)] = 1; });
      var visPos = Object.keys(visSet).map(Number).sort(numSort), allPos = cols.map(function (c, i) { return i; });
      var edgesAll = edgesOf(map);
      var startEdge = null, endEdge = null, startAll = null, endAll = null;
      if (!map.noStartEnd) edgesAll.forEach(function (e) {
        var to = stepOf(e.to), from = stepOf(e.from);
        if (e.from === 'start' && to) { if (!startAll) startAll = e; if (!startEdge && isVisible(to)) startEdge = e; }
        if (e.to === 'end' && from) { if (!endAll) endAll = e; if (!endEdge && isVisible(from)) endEdge = e; }
      });
      var focus = o.focusL2 || '';
      vsteps.forEach(function (s) {
        var i = idxOf[s.id], dec = s.type === 'decision', b = el('button', 'kmm-step' + (dec ? ' kmm-dec' : '') + (s.condition ? ' cond' : '') + ' ' + cc(l2Of(s.l3)));
        b.type = 'button'; b.setAttribute('data-mstep', s.id); b.setAttribute('aria-label', label(s, i)); b.setAttribute('aria-pressed', 'false');
        if (s.condition) b.title = 'Applies when: ' + s.condition;
        var dot = (s.notes && s.notes.length) ? '<i class="kmm-dot" title="Has notes in the playbook" aria-hidden="true"></i>' : '';
        if (dec) b.innerHTML = '<svg class="kmm-dia" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="50,1 99,50 50,99 1,50" vector-effect="non-scaling-stroke"/></svg><span class="kmm-n">' + stepNo(s, i) + '</span>' + pillHtml(s) + dot + '<span class="kmm-dtext">' + glossify(s.text, matcher) + '</span>';
        else b.innerHTML = '<span class="kmm-hd"><span class="kmm-n">' + stepNo(s, i) + '</span>' + dot + pillHtml(s) + '</span><span class="kmm-t' + (s.sub ? ' b' : '') + '">' + glossify(s.text, matcher) + '</span>' + (s.sub ? '<span class="kmm-sub">' + glossify(s.sub, matcher) + '</span>' : '') + chipsHtml(s);
        if (focus) { if (l2Of(s.l3) === focus) b.classList.add('hi'); else b.classList.add('dim'); }
        canvas.appendChild(b); els[s.id] = b;
      });
      /* where the flow comes in from, or goes out to, a step that is hidden: a dashed pill in the lane of the visible step */
      var pillDefs = [], pillKey = {};
      if (only.length) edgesAll.forEach(function (e) {
        var a = stepOf(e.from), b = stepOf(e.to); if (!a || !b || isVisible(a) === isVisible(b)) return;
        var dir = isVisible(b) ? 'in' : 'out', vis = dir === 'in' ? b : a, hid = dir === 'in' ? a : b, k = dir + ':' + vis.id + ':' + hid.id;
        if (pillKey[k]) return;
        var n = numOf(hid.id), d = { id: 'hp-' + pillDefs.length, dir: dir, vis: vis.id, hid: hid.id, label: e.label || '', text: dir === 'in' ? '‹ Step ' + n : 'Step ' + n + ' ›', n: n };
        var p = el('button', 'kmm-hp', esc(d.text)); p.type = 'button'; p.setAttribute('data-a', 'hp'); p.setAttribute('data-hid', hid.id); p.setAttribute('data-dir', dir);
        p.setAttribute('aria-label', 'Step ' + n + ' is hidden (' + (dir === 'in' ? 'the flow comes in from it' : 'the flow goes on to it') + '). Show all steps, at step ' + n + '.');
        p.title = 'Show all steps, at step ' + n; canvas.appendChild(p); d.el = p; pillEls.push(p); pillKey[k] = d; pillDefs.push(d);
      });
      var geo = { boxes: [], byId: {}, edges: [], width: 0, height: 0, lanes: [], head: 0, pills: [], dividers: [] };
      var headH = HEAD_BAND + (map.phases && map.phases.length ? HEAD_PHASE : 0);
      var markers = svgEl('defs'); var mid = 'kmm-ar-' + (++uid); var mk = svgEl('marker', { id: mid, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto' });
      mk.appendChild(svgEl('path', { d: 'M0,0 L10,5 L0,10 z', class: 'kmm-arrow' })); markers.appendChild(mk); edgesSvg.appendChild(markers);
      var startEl = startAll ? el('span', 'kmm-se', 'Start') : null, endEl = endAll ? el('span', 'kmm-se', esc(map.endLabel || 'End')) : null;
      [startEl, endEl].forEach(function (p, k) { if (p) { p.setAttribute('data-se', k ? 'end' : 'start'); canvas.appendChild(p); seEls.push(p); } });

      /* the gap after a column grows when an arrow label (SURVEY DONE) is wider than the gap */
      var gapAfter = cols.map(function () { return GAP0; });
      edgesAll.forEach(function (e) {
        if (!e.label) return; var a = stepOf(e.from), b = stepOf(e.to); if (!a || !b) return;
        var pa = posOf(a), pb = posOf(b); if (pa === pb) return;
        var k = pb > pa ? pa : pa - 1; if (k >= 0 && k < gapAfter.length) gapAfter[k] = Math.max(gapAfter[k], Math.ceil(String(e.label).length * 6.8 + 26));
      });
      var labelNeed = function (t) { return t ? Math.ceil(String(t).length * 6.8 + 26) : 0; };

      /* x positions: the visible columns in groups ("segments") of neighbouring columns; a hidden stretch between two groups becomes a divider */
      function xlayout(vp, ex) {
        var segs = [], x = 0, colX = {}, divs = [], segOf = {};
        vp.forEach(function (p) { var s = segs[segs.length - 1]; if (s && p === s.pos[s.pos.length - 1] + 1) s.pos.push(p); else segs.push({ pos: [p] }); });
        var sw = startEl ? Math.max(54, startEl.offsetWidth) : 54, ew = endEl ? Math.max(54, endEl.offsetWidth) : 54;
        segs.forEach(function (sg, si) {
          var prev = segs[si - 1];
          if (prev) {
            var hid = []; for (var q = prev.pos[prev.pos.length - 1] + 1; q < sg.pos[0]; q++) hid.push(q);
            var nums = []; steps.forEach(function (s) { if (hid.indexOf(posOf(s)) !== -1) nums.push(numOf(s.id)); });
            var text = stepsWord(nums) + ' hidden', dw = Math.max(DIVW, Math.ceil(text.length * 5.9 + 30));
            divs.push({ x: x + dw / 2, w: dw, text: text }); x += dw;
          }
          sg.x0 = x; sg.hasStart = ex.startPos != null && sg.pos.indexOf(ex.startPos) !== -1; sg.hasEnd = ex.endPos != null && sg.pos.indexOf(ex.endPos) !== -1;
          var inW = 0, outW = 0, inG = 0, outG = 0;
          sg.pos.forEach(function (p) { inW = Math.max(inW, (ex.inW && ex.inW[p]) || 0); outW = Math.max(outW, (ex.outW && ex.outW[p]) || 0); inG = Math.max(inG, (ex.inG && ex.inG[p]) || 0); outG = Math.max(outG, (ex.outG && ex.outG[p]) || 0); });
          var cur = x + 28;
          if (sg.hasStart) { sg.startX = x + 20; cur = sg.startX + sw + 26; }
          if (inW) { sg.inX0 = cur; sg.inX1 = cur + inW; cur = sg.inX1 + Math.max(26, inG); }
          sg.pos.forEach(function (p, k) { segOf[p] = sg; colX[p] = cur; cur += W; if (k < sg.pos.length - 1) cur += gapAfter[p]; });
          if (outW) { sg.outX0 = cur + Math.max(26, outG); cur = sg.outX0 + outW; }
          if (sg.hasEnd) { sg.endX = cur + (outW ? 24 : 30); cur = sg.endX + ew; }
          sg.x1 = cur + ((outW || sg.hasEnd) ? 20 : 28); x = sg.x1;
        });
        return { segs: segs, colX: colX, segOf: segOf, total: x, dividers: divs,
          left: function (p) { var s = segOf[p]; return s.pos[0] === p ? s.x0 : colX[p] - gapAfter[p - 1] / 2; },
          right: function (p) { var s = segOf[p]; return s.pos[s.pos.length - 1] === p ? s.x1 : colX[p] + W + gapAfter[p] / 2; } };
      }
      var X = null, XF = null;
      function toFull(xf) {
        if (!only.length) return xf;
        var A = []; visPos.forEach(function (p) { A.push([X.colX[p], XF.colX[p]], [X.colX[p] + W, XF.colX[p] + W]); });
        if (!A.length) return 0; if (xf <= A[0][0]) return Math.max(0, A[0][1] - (A[0][0] - xf)); if (xf >= A[A.length - 1][0]) return Math.min(XF.total, A[A.length - 1][1] + (xf - A[A.length - 1][0]));
        for (var i = 0; i < A.length - 1; i++) if (xf <= A[i + 1][0]) { var d = A[i + 1][0] - A[i][0] || 1; return A[i][1] + (xf - A[i][0]) / d * (A[i + 1][1] - A[i][1]); }
        return xf;
      }
      function toFiltered(xu) {
        if (!only.length) return xu;
        var A = []; visPos.forEach(function (p) { A.push([X.colX[p], XF.colX[p]], [X.colX[p] + W, XF.colX[p] + W]); });
        if (!A.length) return 0; if (xu <= A[0][1]) return Math.max(0, A[0][0] - (A[0][1] - xu)); if (xu >= A[A.length - 1][1]) return Math.min(X.total, A[A.length - 1][0] + (xu - A[A.length - 1][1]));
        for (var i = 0; i < A.length - 1; i++) if (xu <= A[i + 1][1]) { var d = A[i + 1][1] - A[i][1] || 1; return A[i][0] + (xu - A[i][1]) / d * (A[i + 1][0] - A[i][0]); }
        return xu;
      }

      function layout() {
        root.classList.toggle('kmm-noraci', !raciOn);
        /* 1. natural box heights */
        var hts = {};
        vsteps.forEach(function (s) {
          var b = els[s.id]; b.style.width = W + 'px'; b.style.height = 'auto';
          if (s.type === 'decision') { var t = b.querySelector('.kmm-dtext'); var th = t.offsetHeight; var H = Math.max(96, Math.ceil(th / 0.44) + 30); hts[s.id] = H; b.style.height = H + 'px'; }
          else hts[s.id] = b.offsetHeight;
        });
        /* 2. columns across */
        var ex = { startPos: startEdge ? posOf(stepOf(startEdge.to)) : null, endPos: endEdge ? posOf(stepOf(endEdge.from)) : null, inW: {}, outW: {}, inG: {}, outG: {} };
        pillDefs.forEach(function (d) { var p = posOf(stepOf(d.vis)), k = d.dir === 'in' ? 'in' : 'out'; d.w = d.el.offsetWidth; ex[k + 'W'][p] = Math.max(ex[k + 'W'][p] || 0, d.w); ex[k + 'G'][p] = Math.max(ex[k + 'G'][p] || 0, labelNeed(d.label)); });
        X = xlayout(visPos, ex);
        XF = only.length ? xlayout(allPos, { startPos: startAll ? posOf(stepOf(startAll.to)) : null, endPos: endAll ? posOf(stepOf(endAll.from)) : null }) : X;
        var total = X.total;
        /* 3. rows and lanes */
        var rowH = {}; lanes.forEach(function (l) { rowH[l] = {}; });
        vsteps.forEach(function (s) { var r = rowOf(s); rowH[s.lane][r] = Math.max(rowH[s.lane][r] || 0, hts[s.id]); });
        var y = 0, laneGeo = [];
        lanes.forEach(function (l) {
          var rs = Object.keys(rowH[l]).map(Number).sort(numSort), top = y, yy = LANE_PAD, rowTop = {};
          rs.forEach(function (r) { rowTop[r] = top + yy; yy += rowH[l][r] + ROW_GAP; });
          var h = rs.length ? yy - ROW_GAP + LANE_PAD : MIN_LANE; h = Math.max(h, MIN_LANE);
          laneGeo.push({ name: l, top: top, h: h, rowTop: rowTop, rowH: rowH[l] }); y += h;
        });
        var totalH = y; geo.width = total; geo.height = totalH; geo.lanes = laneGeo; geo.boxes = []; geo.byId = {}; geo.head = headH;
        var laneOf = {}; laneGeo.forEach(function (lg) { laneOf[lg.name] = lg; });
        vsteps.forEach(function (s) {
          var lg = laneOf[s.lane], r = rowOf(s), h = hts[s.id], x = X.colX[posOf(s)], yb = lg.rowTop[r] + (lg.rowH[r] - h) / 2;
          var b = box(x, yb, W, h); b.id = s.id; geo.boxes.push(b); geo.byId[s.id] = b;
          var e = els[s.id]; e.style.left = x + 'px'; e.style.top = yb + 'px'; e.style.height = h + 'px';
        });
        /* 4. bands, shading, lanes, dividers */
        canvas.style.width = total + 'px'; canvas.style.height = totalH + 'px';
        [bg, edgesSvg].forEach(function (sv) { sv.setAttribute('width', total); sv.setAttribute('height', totalH); sv.setAttribute('viewBox', '0 0 ' + total + ' ' + totalH); });
        Array.prototype.slice.call(bg.childNodes).forEach(function (n) { n.remove(); });
        laneGeo.forEach(function (lg, i) { if (i % 2) bg.appendChild(svgEl('rect', { x: 0, y: lg.top, width: total, height: lg.h, class: 'kmm-lanealt' })); if (i) bg.appendChild(svgEl('line', { x1: 0, x2: total, y1: lg.top, y2: lg.top, class: 'kmm-laneline' })); });
        geo.runs = [];
        allRuns.forEach(function (r) {
          if (only.length && only.indexOf(runKey(r)) === -1) return;
          var x0 = X.left(colPos[r.fromCol]), x1 = X.right(colPos[r.toCol]);
          geo.runs.push({ run: r, x0: x0, x1: x1 });
          var g = svgEl('g', { class: cc(r.l2) });
          g.appendChild(svgEl('rect', { x: x0, y: 0, width: x1 - x0, height: totalH, class: 'kmm-shade' }));
          if (focus && r.l2 === focus) g.appendChild(svgEl('rect', { x: x0 + 2, y: 2, width: x1 - x0 - 4, height: totalH - 4, class: 'kmm-outline', rx: 8 }));
          bg.appendChild(g);
        });
        geo.dividers = X.dividers.map(function (d) { return { x: d.x, w: d.w, text: d.text }; });
        X.dividers.forEach(function (d) { bg.appendChild(svgEl('line', { x1: d.x, x2: d.x, y1: 0, y2: totalH, class: 'kmm-div' })); });
        var phaseX = [];
        (map.phases || []).forEach(function (ph) {
          var a = colPos[ph.fromCol], z = colPos[ph.toCol]; if (a == null || z == null) return;
          X.segs.forEach(function (sg) { var ps = sg.pos.filter(function (p) { return p >= a && p <= z; }); if (ps.length) phaseX.push({ name: ph.name, x0: X.left(ps[0]), x1: X.right(ps[ps.length - 1]) }); });
        });
        if (phaseX.length && !only.length) { phaseX[0].x0 = 0; phaseX[phaseX.length - 1].x1 = total; }
        geo.phases = phaseX;
        /* 5. start and end pills, and the pills for hidden steps */
        geo.se = {};
        function placeSE(kind, p, x, cy) { p.style.left = x + 'px'; p.style.top = (cy - 13) + 'px'; var bx = box(x, cy - 13, Math.max(54, p.offsetWidth), 26); bx.id = kind; geo.byId[kind] = bx; return bx; }
        var sSeg = null, eSeg = null;
        if (startEl) { if (startEdge) { sSeg = X.segOf[ex.startPos]; placeSE('start', startEl, sSeg.startX, geo.byId[startEdge.to].cy); startEl.style.display = ''; } else startEl.style.display = 'none'; }
        if (endEl) { if (endEdge) { eSeg = X.segOf[ex.endPos]; placeSE('end', endEl, eSeg.endX, geo.byId[endEdge.from].cy); endEl.style.display = ''; } else endEl.style.display = 'none'; }
        var used = {};
        geo.pills = [];
        pillDefs.forEach(function (d) {
          var B = geo.byId[d.vis], sg = X.segOf[posOf(stepOf(d.vis))], x = d.dir === 'in' ? sg.inX1 - d.w : sg.outX0, cy = B.cy, k = d.dir + sg.x0, arr = used[k] = used[k] || [];
          for (var tries = 0; tries < 8 && arr.some(function (v) { return Math.abs(v - cy) < 30; }); tries++) cy += 30;
          arr.push(cy); var bx = placeSE(d.id, d.el, x, cy); d.box = bx; geo.pills.push({ id: d.id, dir: d.dir, step: d.hid, vis: d.vis, text: d.text, box: bx });
        });
        /* 6. arrows */
        Array.prototype.slice.call(edgesSvg.childNodes).forEach(function (n) { if (n !== markers) n.remove(); });
        geo.edges = [];
        edgesAll.forEach(function (e) {
          var a = stepOf(e.from), b = stepOf(e.to), from = e.from, to = e.to;
          if (e.from === 'start') { if (!b || !isVisible(b) || !sSeg || X.segOf[posOf(b)] !== sSeg || !geo.byId.start) return; }
          else if (e.to === 'end') { if (!a || !isVisible(a) || !eSeg || X.segOf[posOf(a)] !== eSeg || !geo.byId.end) return; }
          else {
            if (!a || !b) return;
            var va = isVisible(a), vb = isVisible(b);
            if (!va && !vb) return;
            if (va !== vb) { var d = pillKey[(vb ? 'in:' + b.id + ':' + a.id : 'out:' + a.id + ':' + b.id)]; if (!d) return; if (vb) from = d.id; else to = d.id; }
          }
          var A = geo.byId[from], B = geo.byId[to]; if (!A || !B) return;
          var r = routeEdge(A, B, e.route, geo.boxes);
          /* an arrow to or from a "hidden step" pill that would cross other boxes goes along the foot (or top) of the lane instead, where there are no boxes */
          if (r.hits && (A.id.indexOf('hp-') === 0 || B.id.indexOf('hp-') === 0)) {
            var vb = A.id.indexOf('hp-') === 0 ? B : A, lg = laneGeo.filter(function (g) { return vb.cy >= g.top && vb.cy <= g.top + g.h; })[0];
            if (lg) [lg.top + lg.h - 6, lg.top + 6].forEach(function (yy) {
              var below = yy > vb.cy, alt = [pt(A.cx, below ? A.b : A.t), pt(A.cx, yy), pt(B.cx, yy), pt(B.cx, below ? B.b : B.t)], n = pathHits(alt, geo.boxes, [A.id, B.id]);
              if (n < r.hits) r = { points: alt, hits: n };
            });
          }
          var pts = r.points, dim = focus && !(l2Of((a || {}).l3) === focus || l2Of((b || {}).l3) === focus);
          var p = svgEl('path', { d: roundedPath(pts, 8), class: 'kmm-edge' + (dim ? ' dim' : ''), 'marker-end': 'url(#' + mid + ')' }); edgesSvg.appendChild(p);
          if (e.label) {
            var a0 = pts[0], a1 = pts[1], dx = a1.x - a0.x, dy = a1.y - a0.y, L = Math.hypot(dx, dy) || 1, off = 15;
            var tx = a0.x + dx / L * off + (dy !== 0 && dx === 0 ? 7 : 0), ty = a0.y + dy / L * off + (dx !== 0 && dy === 0 ? -6 : 3);
            var t = svgEl('text', { x: tx, y: ty, class: 'kmm-elabel' }); t.textContent = e.label; edgesSvg.appendChild(t);
          }
          geo.edges.push({ from: from, to: to, label: e.label || '', points: pts, hits: r.hits });
        });
        /* 7. the whole journey for the overview strip: every band, the hidden ones greyed out */
        geo.full = { width: XF.total, runs: allRuns.map(function (r) { return { run: r, x0: XF.left(colPos[r.fromCol]), x1: XF.right(colPos[r.toCol]), off: !!(only.length && only.indexOf(runKey(r)) === -1) }; }) };
        ctl.layout = geo; applyZoom(zoom, true);
      }

      var lin = null, fitted = false;
      function syncLanes() { if (lin) lin.style.transform = 'translateY(' + (-scroller.scrollTop) + 'px)'; }
      function applyZoom(z, keep) {
        fitted = false;
        var cw = scroller.clientWidth || 600; zoom = Math.max(0.05, Math.min(1, z));
        canvas.style.transform = 'scale(' + zoom + ')';
        zoomWrap.style.width = geo.width * zoom + 'px'; zoomWrap.style.height = geo.height * zoom + 'px'; inner.style.width = geo.width * zoom + 'px';
        head.style.height = headH + 'px';
        head.innerHTML = '';
        geo.runs.forEach(function (g) { var b = el('div', 'kmm-band ' + cc(g.run.l2) + ((focus && g.run.l2 === focus) ? ' focus' : ''), '<span class="kmm-bl">' + esc(g.run.l2 ? g.run.l2 + ' ' + l2Name(g.run.l2, dd) : OUTSIDE) + '</span>'); b.style.left = g.x0 * zoom + 'px'; b.style.width = (g.x1 - g.x0) * zoom + 'px'; b.setAttribute('data-l2', g.run.l2 || ''); b.title = b.textContent; head.appendChild(b); });
        /* a band too narrow for its full label shows just the service code (the full name stays in the tooltip); if even that does not fit, nothing is half-drawn */
        Array.prototype.forEach.call(head.querySelectorAll('.kmm-band'), function (b) {
          var l = b.firstChild; if (!l || !b.clientWidth) return; l.style.maxWidth = 'none';
          if (l.offsetWidth > b.clientWidth) { l.textContent = b.getAttribute('data-l2') || 'CO'; if (l.offsetWidth > b.clientWidth) l.textContent = ''; }
          l.style.maxWidth = '';
        });
        (geo.phases || []).forEach(function (p) { var b = el('div', 'kmm-phase', '<span class="kmm-bl">' + esc(p.name) + '</span>'); b.style.left = p.x0 * zoom + 'px'; b.style.width = (p.x1 - p.x0) * zoom + 'px'; b.style.top = HEAD_BAND + 'px'; head.appendChild(b); });
        (geo.dividers || []).forEach(function (d) { var b = el('div', 'kmm-divl', esc(d.text)); b.setAttribute('data-divider', ''); b.style.left = (d.x - d.w / 2) * zoom + 'px'; b.style.width = d.w * zoom + 'px'; head.appendChild(b); });
        /* lane labels, pinned on the left */
        labels.innerHTML = ''; lin = null;
        var laneHost = labels;
        if (o.fill) { lin = el('div', 'kmm-lanein'); lin.style.height = headH + geo.height * zoom + 'px'; labels.appendChild(lin); laneHost = lin; } else labels.style.height = headH + geo.height * zoom + 'px';
        var hd = el('div', 'kmm-lanehd', 'Lane'); hd.style.height = headH + 'px'; if (!o.fill) labels.appendChild(hd);
        geo.lanes.forEach(function (lg, i) { var l = el('div', 'kmm-lane', esc(lg.name)); l.style.top = headH + lg.top * zoom + 'px'; l.style.height = lg.h * zoom + 'px'; l.style.fontSize = Math.max(8, Math.min(12, lg.h * zoom / 2.2)) + 'px'; l.title = lg.name; if (!i) l.style.borderTop = '0'; laneHost.appendChild(l); });
        if (o.fill) { labels.appendChild(hd); syncLanes(); }
        zoomWrap.style.marginTop = '0';
        buildOverview(); updateFrame();
      }
      function buildOverview() {
        ov.innerHTML = ''; var fw = geo.full.width || 1;
        geo.full.runs.forEach(function (g) { var s = el('div', 'kmm-ovseg ' + cc(g.run.l2) + (g.off ? ' off' : '')); s.style.left = g.x0 / fw * 100 + '%'; s.style.width = (g.x1 - g.x0) / fw * 100 + '%'; s.title = (g.run.l2 ? g.run.l2 + ' ' + l2Name(g.run.l2, dd) : OUTSIDE) + (g.off ? ' (hidden)' : ''); ov.appendChild(s); });
        var f = el('div', 'kmm-ovframe'); ov.appendChild(f); ov._f = f;
      }
      function updateFrame() {
        var f = ov._f; if (!f) return; var fw = geo.full.width || 1, vw = scroller.clientWidth, sl = scroller.scrollLeft;
        var a = toFull(sl / zoom), z = toFull((sl + vw) / zoom);
        f.style.left = Math.max(0, Math.min(100, a / fw * 100)) + '%'; f.style.width = Math.max(0, Math.min(100 - a / fw * 100, (z - a) / fw * 100)) + '%';
      }
      function nudge(dir) { scroller.scrollBy({ left: dir * Math.max(160, scroller.clientWidth * 0.8), behavior: 'smooth' }); }
      function centerOn(id, smooth) {
        var b = geo.byId[id]; if (!b) return;
        var x = b.cx * zoom - scroller.clientWidth / 2; scroller.scrollTo({ left: Math.max(0, x), behavior: smooth ? 'smooth' : 'auto' });
        if (o.fill) scroller.scrollTop = Math.max(0, headH + b.cy * zoom - scroller.clientHeight / 2);
      }
      function ensureVisible(id) {
        var b = geo.byId[id]; if (!b) return; var l = b.l * zoom, r = b.r * zoom, sl = scroller.scrollLeft, vw = scroller.clientWidth;
        if (l < sl + 12) scroller.scrollLeft = Math.max(0, l - 24); else if (r > sl + vw - 12) scroller.scrollLeft = r - vw + 24;
        if (o.fill) { var cy = headH + b.cy * zoom, st = scroller.scrollTop, vh = scroller.clientHeight; if (cy - 50 < st + headH || cy + 50 > st + vh) scroller.scrollTop = Math.max(0, cy - vh / 2); }
      }
      ctl.nudge = nudge;
      ctl.fit = function () { var cw = scroller.clientWidth || 600; applyZoom(Math.min(1, cw / geo.width)); fitted = true; scroller.scrollLeft = 0; scroller.scrollTop = 0; };
      /* the expanded view opens on "Fit to screen" when the text would stay readable (11px or more), else at "Actual size" on the selected or first highlighted step */
      ctl.openView = function () {
        var z = Math.min(1, (scroller.clientWidth || 600) / geo.width);
        if (z >= FIT_READ_ZOOM) { ctl.fit(); return 'fit'; }
        var id = selected && geo.byId[selected] ? selected : null;
        if (!id && focus) { var f = vsteps.filter(function (s) { return l2Of(s.l3) === focus; })[0]; if (f) id = f.id; }
        applyZoom(1); scroller.scrollLeft = 0; scroller.scrollTop = 0;
        if (id) { var b = geo.byId[id]; scroller.scrollLeft = Math.max(0, b.l * zoom - 24); scroller.scrollTop = Math.max(0, headH + b.cy * zoom - scroller.clientHeight / 2); }
        return 'actual';
      };
      /* the room around the map changed (the step drawer opened or closed): keep "Fit to screen" fitting */
      ctl.resized = function () { if (fitted) { applyZoom(Math.min(1, (scroller.clientWidth || 600) / geo.width)); fitted = true; } else updateFrame(); };
      ctl.readSteps = function () { var keep = selected && geo.byId[selected] ? selected : null; applyZoom(1); if (keep) centerOn(keep); else scroller.scrollLeft = 0; };
      /* focusView(l2): open on one service. If its steps fit the window at 80% or more, show them all together (at 100% when they fit that way);
         otherwise show it at full size from its first step. Returns true when all of the service's steps are in view. */
      ctl.focusView = function (l2) {
        var rs = geo.runs.filter(function (g) { return g.run.l2 === l2; });
        if (!rs.length) return false;
        var x0 = Math.min.apply(null, rs.map(function (g) { return g.x0; })), x1 = Math.max.apply(null, rs.map(function (g) { return g.x1; })), cw = scroller.clientWidth || 600, z = Math.min(1, cw / (x1 - x0));
        if (z >= FOCUS_MIN_ZOOM) { applyZoom(z); scroller.scrollLeft = Math.max(0, x0 * zoom); return true; }
        applyZoom(1);
        var ids = []; rs.forEach(function (g) { g.run.stepIds.forEach(function (id) { ids.push(id); }); });
        var firstBox = ids.map(function (id) { return geo.byId[id]; }).filter(Boolean).sort(function (a, b) { return a.l - b.l; })[0];
        scroller.scrollLeft = firstBox ? Math.max(0, firstBox.l - 24) : 0; return false;
      };
      ctl.zoom = function () { return zoom; };
      ctl.scrollToStart = function () { scroller.scrollLeft = 0; };
      ctl.relayout = function () { layout(); };
      ctl.centerOn = function (id) { centerOn(id); };
      ctl.fitZoom = function () { return Math.min(1, (scroller.clientWidth || 600) / geo.width); };
      ctl.scroller = scroller;
      ctl.select = function (id, opt) {
        opt = opt || {}; var s = stepOf(id); if (!s) return;
        if (!els[id]) { ctl.setOnly([], { silent: opt.silent }); return ctl.select(id, opt); }   /* a hidden step: show the whole journey first */
        selected = id; Object.keys(els).forEach(function (k) { var on = k === id; els[k].classList.toggle('sel', on); els[k].setAttribute('aria-pressed', on ? 'true' : 'false'); });
        if (opt.zoomIn !== false && zoom < 1) { applyZoom(1); centerOn(id); } else if (opt.center) centerOn(id); else if (opt.scroll !== false) ensureVisible(id);
        if (opt.focus) els[id].focus({ preventScroll: true });
        if (opt.flash) { els[id].classList.add('flash'); setTimeout(function () { if (els[id]) els[id].classList.remove('flash'); }, 2200); }
        if (!opt.silent && o.onSelect) o.onSelect(id, s);
      };
      onB(canvas, 'click', function (e) { if (scroller._moved) { e.stopPropagation(); e.preventDefault(); scroller._moved = false; return; } var b = e.target.closest('.kmm-step'); if (b) ctl.select(b.getAttribute('data-mstep'), { zoomIn: true }); }, true);
      onB(canvas, 'focusin', function (e) { var b = e.target.closest && e.target.closest('.kmm-step'); if (b) ensureVisible(b.getAttribute('data-mstep')); });
      onB(scroller, 'scroll', updateFrame);
      onB(scroller, 'keydown', function (e) { if (e.target !== scroller) return; if (e.key === 'ArrowRight') { scroller.scrollLeft += 120; e.preventDefault(); } else if (e.key === 'ArrowLeft') { scroller.scrollLeft -= 120; e.preventDefault(); } else if (e.key === 'Home') { scroller.scrollLeft = 0; e.preventDefault(); } else if (e.key === 'End') { scroller.scrollLeft = scroller.scrollWidth; e.preventDefault(); } });
      /* drag to pan (mouse); touch uses the browser's own scrolling */
      var down = null;
      onB(scroller, 'pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('.kmm-hp')) return; down = { x: e.clientX, sl: scroller.scrollLeft, moved: false }; scroller._moved = false; });
      onB(window, 'pointermove', function (e) { if (!down) return; var dx = e.clientX - down.x; if (!down.moved && Math.abs(dx) > 5) { down.moved = true; scroller.classList.add('drag'); } if (down.moved) { scroller.scrollLeft = down.sl - dx; scroller._moved = true; } });
      onB(window, 'pointerup', function () { if (down) { scroller.classList.remove('drag'); var m = down.moved; down = null; if (m) setTimeout(function () { scroller._moved = false; }, 0); } });
      onB(scroller, 'scroll', syncLanes, { passive: true });
      onB(ov, 'click', function (e) { var r = ov.getBoundingClientRect(), f = (e.clientX - r.left) / r.width; scroller.scrollTo({ left: Math.max(0, toFiltered(f * (geo.full.width || 1)) * zoom - scroller.clientWidth / 2), behavior: 'smooth' }); });
      ctl.setRaci = function (v) { raciOn = !!v; var cb = q1('[data-a=raci]'); if (cb) cb.checked = raciOn; layout(); if (o.onRaci) o.onRaci(raciOn); };
      layout();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (ctl.root && ctl.root.isConnected && ctl.root === root) layout(); });
    }

    /* ---------- phone: a vertical list ---------- */
    function buildList(root) {
      var wrap = el('div', 'kmm-list'), els = {}; root.appendChild(wrap);
      var byId = {}; steps.forEach(function (s, i) { byId[s.id] = { s: s, i: i }; });
      var hiddenNums = [];
      function flushHidden() { if (hiddenNums.length) { var p = el('p', 'kmm-hidden', esc(stepsWord(hiddenNums) + ' hidden')); wrap.appendChild(p); hiddenNums = []; } }
      allRuns.forEach(function (r) {
        if (only.length && only.indexOf(runKey(r)) === -1) { r.stepIds.forEach(function (id) { hiddenNums.push(numOf(id)); }); return; }
        flushHidden();
        var h = el('h4', 'kmm-lh ' + cc(r.l2), esc(r.l2 ? r.l2 + ' ' + l2Name(r.l2, dd) : OUTSIDE)); wrap.appendChild(h);
        r.stepIds.slice().sort(function (a, b) { return steps.indexOf(byId[a].s) - steps.indexOf(byId[b].s); }).forEach(function (id) {
          var s = byId[id].s, i = byId[id].i, card = el('div', 'kmm-card' + (s.condition ? ' cond' : '') + ' ' + cc(l2Of(s.l3)));
          card.setAttribute('data-mstep', s.id);
          var nid = 'kmm-n-' + (++uid), hasN = s.notes && s.notes.length;
          card.innerHTML = '<button type="button" class="kmm-main" data-mstep="' + esc(s.id) + '" aria-pressed="false" aria-label="' + esc(label(s, i)) + '"><span class="kmm-meta"><span class="kmm-n">' + stepNo(s, i) + '</span><span>' + esc(s.lane) + (s.type === 'decision' ? ' · Decision' : '') + '</span>' + pillHtml(s) + '</span><span class="kmm-t' + (s.sub ? ' b' : '') + '">' + glossify(s.text, matcher) + '</span>' + (s.sub ? '<span class="kmm-sub">' + glossify(s.sub, matcher) + '</span>' : '') + (s.condition ? '<span class="kmm-sub">Applies when: ' + esc(s.condition) + '</span>' : '') + chipsHtml(s) + '</button>' + (hasN ? '<button type="button" class="kmm-nb" aria-expanded="false" aria-controls="' + nid + '">Notes (' + s.notes.length + ')</button><ul id="' + nid + '" hidden>' + s.notes.map(function (n) { return '<li>' + glossify(n, matcher) + '</li>'; }).join('') + '</ul>' : '');
          if (o.focusL2 && l2Of(s.l3) !== o.focusL2) card.style.opacity = '.6';
          wrap.appendChild(card); els[s.id] = card;
        });
      });
      flushHidden();
      on(wrap, 'click', function (e) {
        var nb = e.target.closest('.kmm-nb'); if (nb) { var u = document.getElementById(nb.getAttribute('aria-controls')); var open = nb.getAttribute('aria-expanded') === 'true'; nb.setAttribute('aria-expanded', open ? 'false' : 'true'); u.hidden = open; return; }
        var b = e.target.closest('.kmm-main'); if (b) ctl.select(b.getAttribute('data-mstep'));
      });
      ctl.select = function (id, opt) {
        opt = opt || {}; var s = stepOf(id); if (!s) return;
        if (!els[id]) { ctl.setOnly([], { silent: opt.silent }); return ctl.select(id, opt); }
        selected = id;
        Object.keys(els).forEach(function (k) { var on = k === id; els[k].classList.toggle('sel', on); els[k].querySelector('.kmm-main').setAttribute('aria-pressed', on ? 'true' : 'false'); });
        if (opt.scroll) els[id].scrollIntoView({ block: 'center' });
        if (opt.flash) { els[id].classList.add('flash'); setTimeout(function () { if (els[id]) els[id].classList.remove('flash'); }, 2200); }
        if (!opt.silent && o.onSelect) o.onSelect(id, s);
      };
      ctl.fit = ctl.readSteps = ctl.scrollToStart = ctl.centerOn = function () {};
      ctl.openView = function () { return ''; }; ctl.resized = function () {};
      ctl.focusView = function () { return false; };
      ctl.relayout = function () {}; ctl.zoom = function () { return 1; }; ctl.layout = null;
      ctl.setRaci = function (v) { raciOn = !!v; root.classList.toggle('kmm-noraci', !raciOn); var cb = q1('[data-a=raci]'); if (cb) cb.checked = raciOn; if (o.onRaci) o.onRaci(raciOn); };
    }

    /* ---------- "Show only": choose parts of the journey ---------- */
    ctl.setOnly = function (list, opt) {
      opt = opt || {}; var n = cleanOnly(map, list, dd);
      if (n.join('+') === only.join('+')) return false;
      only = n; zoom = 1; var keep = selected;
      build();
      if (keep) { var s = stepOf(keep); if (s && isVisible(s)) ctl.select(keep, { silent: true, zoomIn: false, scroll: false }); }
      if (opt.refocus && ctl.root) { var q = opt.refocus === 'all' ? '[data-a=onlyall]' : '[data-a=only][data-k="' + opt.refocus + '"]'; var b = q1(q); if (b) b.focus({ preventScroll: true }); }
      if (!opt.silent && o.onOnly) o.onOnly(only.slice());
      return true;
    };
    ctl.toggleOnly = function (key, user) {
      var cur = only.length ? only.slice() : [], at = cur.indexOf(key);
      if (at === -1) cur.push(key); else cur.splice(at, 1);
      ctl.setOnly(cur, { refocus: user ? key : null });
    };
    /* jumpTo(stepId): back to the whole journey with that step selected and in view (what the dashed pills do) */
    ctl.jumpTo = function (id) {
      var s = stepOf(id); if (!s) return;
      ctl.setOnly([], {});
      ctl.select(id, { zoomIn: true, center: true, flash: true });
    };
    ctl.isVisible = function (id) { var s = stepOf(id); return !!s && isVisible(s); };
    Object.defineProperty(ctl, 'only', { get: function () { return only.slice(); } });
    ctl.chips = function () { return chipList.map(function (c) { return { key: c.key, l2: c.l2, label: c.label, stepIds: c.stepIds.slice() }; }); };

    build();
    Object.defineProperty(ctl, 'mode', { get: function () { return curMode; } });
    Object.defineProperty(ctl, 'selected', { get: function () { return selected; } });
    Object.defineProperty(ctl, 'raciOn', { get: function () { return raciOn; } });
    var rz = null;
    on(window, 'resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (!ctl.root || !ctl.root.isConnected) return; if (modeNow() !== curMode) { var keep = selected; build(); if (keep) ctl.select(keep, { silent: true }); } }, 150); });
    ctl.destroy = function () { listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); }); listeners = []; offB(); hideTip(); if (o.barHost) o.barHost.innerHTML = ''; if (container) container.innerHTML = ''; ctl.root = null; };
    if (selected) { var s0 = stepOf(selected); if (s0 && isVisible(s0)) ctl.select(selected, { silent: true, zoomIn: false, scroll: false }); }
    return ctl;
  }

  window.KMMaps = {
    OUTSIDE: OUTSIDE, STATUSES: STATUSES.slice(), RACI_STATUSES: RACI_STATUSES.slice(),
    getMap: getMap, mapsForL2: mapsForL2, l2Of: l2Of, linkedL2: linkedL2, edgesOf: edgesOf, stepById: stepById, runsByL2: runsByL2, validateMap: validateMap,
    colOf: colOf, rowOf: rowOf, onlyChips: onlyChips, cleanOnly: cleanOnly, rangeText: rangeText,
    l2Name: l2Name, l3Name: l3Name, stepNumbers: stepNumbers, formatSteps: formatSteps, stepNo: stepNo,
    termMatcher: termMatcher, glossify: glossify, glossaryIn: glossaryIn, raciChips: raciChips, colorClass: cc, colorIndex: colorIndex, COLOR_NAMES: COLOR_NAMES,
    render: render, routeEdge: routeEdge
  };
})();
