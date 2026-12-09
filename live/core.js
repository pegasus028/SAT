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
    /* pick = the item ids the teacher switched on in the lobby (null = all). Rounds are renumbered. */
    set:function(id, pick){ var f = window.LIVE.full(id), n = 0;
      var items = f.items.filter(function(it){ return !pick || pick.indexOf(it.id) >= 0; }).map(function(it){
        var c = Object.assign({}, it); if (!it.bonus && it.id !== 'w') c.label = 'Round ' + (++n); return c; });
      return Object.assign({}, f, {items:items}); }};
})();
