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

  window.KMMaps = {
    OUTSIDE: OUTSIDE, STATUSES: STATUSES.slice(), RACI_STATUSES: RACI_STATUSES.slice(),
    getMap: getMap, mapsForL2: mapsForL2, l2Of: l2Of, linkedL2: linkedL2, edgesOf: edgesOf, stepById: stepById, runsByL2: runsByL2, validateMap: validateMap,
    colOf: colOf, rowOf: rowOf
  };
})();
