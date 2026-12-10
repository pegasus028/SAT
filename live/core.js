/* Shared by the board and the phones: the step sequence and the scoring. */
(function(){
  function steps(set){
    var s = [{kind:'lobby'}];
    set.items.forEach(function(it, i){
      s.push({kind:'intro', i:i});
      if (it.read) { s.push({kind:'read', i:i}); s.push({kind:'readRev', i:i}); }
      s.push({kind:'fix', i:i}); s.push({kind:'fixRev', i:i});
    });
    if (set.sabotage) { s.push({kind:'sabMake'}); s.push({kind:'sabFind'}); s.push({kind:'sabRev'}); }
    s.push({kind:'final'});
    return s;
  }
  function words(t){ return t.split(' '); }
  function wrongIndex(br){ return words(br.text).indexOf(br.wrong); }
  /* rec = a student's record; finderOf = map maker name -> finder record (board only) */
  function score(set, rec, step){
    var pts = 0, right = 0, asked = 0, S = steps(set), upto = (step === undefined) ? S.length : step;
    var revealed = {};
    for (var k = 0; k <= upto && k < S.length; k++) revealed[S[k].kind + (S[k].i !== undefined ? ':' + S[k].i : '')] = 1;
    var v = (rec && rec.votes) || {};
    set.items.forEach(function(it, i){
      if (it.read && revealed['readRev:' + i]) { asked++; if (v[it.id + '.read'] === it.read.answer) { pts += 5; right++; } }
      if (revealed['fixRev:' + i]) { asked++; if (String(v[it.id + '.fix']) === String(it.fix.answer)) { pts += it.bonus ? 20 : 10; right++; } }
    });
    var sab = (rec && rec.sab) || {};
    if (set.sabotage && revealed['sabRev']) {
      if (sab.code) pts += 5;
      var a = rec.assign;
      if (a && a.code && set.sabotage.breaks[a.code]) {
        asked++;
        var ok = 0;
        if (sab.tap === wrongIndex(set.sabotage.breaks[a.code])) { pts += 5; ok++; }
        if (sab.find === a.code) { pts += 5; ok++; }
        if (ok === 2) right++;
      }
    }
    return {pts:pts, right:right, asked:asked};
  }
  window.LIVE = {steps:steps, score:score, words:words, wrongIndex:wrongIndex,
    full:function(id){ var L = window.LIVE_SETS; for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return L[0]; },
    /* pick = ordered item ids for this play (null = all, bank order). Bonus always last. Rounds are renumbered. */
    set:function(id, pick){ var f = window.LIVE.full(id), n = 0, by = {};
      f.items.forEach(function(it){ by[it.id] = it; });
      var list = pick ? pick.map(function(k){ return by[k]; }).filter(Boolean) : f.items.slice();
      list = list.filter(function(it){ return !it.bonus; }).concat(list.filter(function(it){ return it.bonus; }));
      var items = list.map(function(it){ var c = Object.assign({}, it); if (!it.bonus) c.label = 'Round ' + (++n); return c; });
      return Object.assign({}, f, {items:items}); },
    shuffle:function(a){ a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; },
    /* a fresh random play: n rounds (or all) spread across the chosen categories, shuffled, bonus last */
    randomPick:function(id, n, cats){ var f = window.LIVE.full(id), L = window.LIVE;
      var pool = f.items.filter(function(it){ return !it.bonus && (!cats || cats.indexOf(it.cat) >= 0); });
      var groups = {}; L.shuffle(pool).forEach(function(it){ (groups[it.cat] = groups[it.cat] || []).push(it.id); });
      var keys = L.shuffle(Object.keys(groups)), out = [], want = (n === 'all' || !n) ? pool.length : Math.min(n, pool.length);
      while (out.length < want) keys.forEach(function(k){ if (out.length < want && groups[k].length) out.push(groups[k].shift()); });
      return L.shuffle(out).concat(f.items.filter(function(it){ return it.bonus; }).map(function(it){ return it.id; })); }};
})();
