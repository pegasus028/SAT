/* Live Vote backend: Apps Script web app (Execute as: Me, Who has access: Anyone).
   Class list: a second, private script file Roster.gs defines ROSTER (array of sign-in labels such as "5 Ploy").
   It is never put in the public repo. Without it, students type a nickname.
   No Sheet: one Script Property per student (V:<name>), plus 'state' (written only by the board) and 'epoch'.
   Students send their whole record after each answer, so 30 phones never queue on a lock. */
var P = PropertiesService.getScriptProperties();
function out(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function epoch_(){ return P.getProperty('epoch') || '1'; }
function state_(){ var s = P.getProperty('state'); return s ? JSON.parse(s) : {step:0}; }
function doGet(e){
  var a = (e && e.parameter && e.parameter.action) || '';
  if (a === 'roster') return out({ok:true, roster:(typeof ROSTER !== 'undefined' && ROSTER) ? ROSTER : []});
  if (a === 'state') return out({ok:true, state:state_(), epoch:epoch_(), now:Date.now()});
  var all = P.getProperties(), recs = [];
  for (var k in all) if (k.indexOf('V:') === 0) { try { recs.push(JSON.parse(all[k])); } catch (err) {} }
  return out({ok:true, state:all.state ? JSON.parse(all.state) : {step:0}, epoch:all.epoch || '1', students:recs, now:Date.now()});
}
function doPost(e){
  var b = {}; try { b = JSON.parse(e.postData.contents); } catch (err) { return out({ok:false, error:'bad json'}); }
  var a = b.action, ep = epoch_();
  if (a === 'join' || a === 'vote') {
    var name = String(b.name || '').trim().slice(0, 30); if (!name) return out({ok:false, error:'no name'});
    if (a === 'vote' && String(b.epoch) !== ep) return out({ok:true, stale:true, epoch:ep, state:state_()});
    var key = 'V:' + name.toLowerCase(), cur = P.getProperty(key);
    var col = Math.max(1, Math.min(12, Number(b.col) || 1));
    var rec = cur ? JSON.parse(cur) : {name:name, votes:{}, sab:{}};
    rec.name = name; rec.col = col;
    if (a === 'vote') {
      var v = b.votes || {}, clean = {};
      for (var q in v) if (String(q).length < 40) clean[q] = String(v[q]).slice(0, 4);
      rec.votes = clean;
      var s = b.sab || {};
      rec.sab = {code:String(s.code || '').slice(0, 2), tap:(s.tap === undefined || s.tap === null) ? null : Number(s.tap), find:String(s.find || '').slice(0, 2)};
    }
    rec.t = Date.now();
    P.setProperty(key, JSON.stringify(rec));
    return out({ok:true, epoch:ep, state:state_(), saved:rec});
  }
  if (a === 'state') { P.setProperty('state', JSON.stringify(b.state || {step:0})); return out({ok:true}); }
  if (a === 'reset') { var ep2 = String(Number(ep) + 1); P.deleteAllProperties(); P.setProperty('epoch', ep2);
    P.setProperty('state', JSON.stringify({step:0})); return out({ok:true, epoch:ep2}); }
  return out({ok:false, error:'unknown action'});
}
