/* Podium kit copied from the Investigative Reporter board: original Web Audio music loop, synthesised crowd, confetti, drawn mascots and clapping hands.
   The board decides when music plays by setting PK.musicWanted. Intensity stays at 0 (no round timer here). */
var running=false, expirationMs=0;
let actx=null, crowd=null, crowdMuted=false;
function ac(){ actx = actx || new (window.AudioContext||window.webkitAudioContext)(); if(actx.state==='suspended') actx.resume(); return actx; }
document.addEventListener('click',()=>{ try{ ac(); }catch(e){} },{once:true});

/* ---------- game soundtrack: an original looping synth track, made in the browser (no audio file) ----------
   The track builds gradually towards the end of the round instead of jumping:
   over the ramp window (the last 40% of the round, between 60 s and 150 s) the tempo
   climbs smoothly from 116 to 150 BPM, the filter opens, and extra layers fade in
   (16th-note hats, a lead on every pass, claps, a busier bass). In the last 10 s a
   soft tick marks every beat. */
let music=null, musicOn=true;
try{ musicOn = localStorage.getItem('livevote-music')!=='off'; }catch(e){}
const mtof=n=>440*Math.pow(2,(n-69)/12);
const CHORDS=[[45,57,60,64],[45,57,60,64],[41,53,57,60],[43,55,59,62],[45,57,60,64],[48,60,64,67],[41,53,57,60],[40,52,56,59]]; // Am Am F G | Am C F E
const ARP=[0,2,1,2,3,2,1,2,0,2,1,3,2,3,1,2], BASS=[1,0,0,1,0,0,1,0,1,0,0,1,0,1,0,0], BASS2=[1,0,1,1,0,1,1,0,1,0,1,1,0,1,1,1];
const LEAD=[[0,76],[6,79],[10,76],[16,74],[22,72],[26,74],[32,76],[38,81],[42,79],[48,76],[54,74],[58,71]]; // step in a 4-bar phrase, midi note
const BPM_START=116, BPM_END=150;
let roundExp=0, roundLen=0;            // length of the current round, so the ramp scales with it
function noteRound(){
  if(!running||!expirationMs){ roundExp=0; return; }
  if(expirationMs!==roundExp){ roundExp=expirationMs; roundLen=Math.max(0,expirationMs-Date.now()); }
}
/* 0 = calm, 1 = full intensity at the buzzer */
function intensity(){
  if(!running||!expirationMs) return 0;
  const rem=expirationMs-Date.now();
  const win=Math.min(Math.max(roundLen*0.4, 60000), 150000, roundLen||150000);
  if(rem>=win) return 0;
  const x=Math.min(1, Math.max(0, 1-rem/win));
  return x*x*(3-2*x)*0.35 + x*0.65;    // mostly linear, with soft corners at both ends
}
function startMusic(){
  if(music||!musicOn) return;
  try{
    const c=ac(), out=c.createGain(); out.gain.value=.0001; out.connect(c.destination);
    out.gain.exponentialRampToValueAtTime(.16,c.currentTime+1.2);
    const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=1800; lp.Q.value=6; lp.connect(out);
    const nb=noiseBuffer(c,1);
    const tone=(t,f,type,dur,vol,dest)=>{ const o=c.createOscillator(), g=c.createGain(); o.type=type; o.frequency.value=f;
      g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+.008); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
      o.connect(g); g.connect(dest); o.start(t); o.stop(t+dur+.03); };
    const pad=(t,f,dur,vol)=>{ const o=c.createOscillator(), g=c.createGain(); o.type='triangle'; o.frequency.value=f; o.detune.value=(Math.random()-.5)*10;
      g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol,t+dur*.3); g.gain.linearRampToValueAtTime(.0001,t+dur);
      o.connect(g); g.connect(lp); o.start(t); o.stop(t+dur+.05); };
    const noise=(t,dur,vol,hp)=>{ const s=c.createBufferSource(), g=c.createGain(), f=c.createBiquadFilter(); s.buffer=nb; f.type='highpass'; f.frequency.value=hp;
      g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.0001,t+dur); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t+dur+.02); };
    const kick=t=>{ const o=c.createOscillator(), g=c.createGain(); o.frequency.setValueAtTime(140,t); o.frequency.exponentialRampToValueAtTime(42,t+.13);
      g.gain.setValueAtTime(.9,t); g.gain.exponentialRampToValueAtTime(.0001,t+.2); o.connect(g); g.connect(out); o.start(t); o.stop(t+.22); };
    const m={out, step:0, next:c.currentTime+.12, timer:null};
    m.timer=setInterval(()=>{
      noteRound();
      const k=intensity(), rem = running&&expirationMs ? expirationMs-Date.now() : 1e9;
      const bpm = BPM_START + (BPM_END-BPM_START)*k, sp=60/bpm/4;
      m.bpm=bpm; m.k=k;
      lp.frequency.setTargetAtTime(1800+1600*k, c.currentTime, .5);
      out.gain.setTargetAtTime(.16+.04*k, c.currentTime, 1);
      while(m.next < c.currentTime+.25){
        const t=m.next, s=m.step%16, bar=Math.floor(m.step/16)%8, ch=CHORDS[bar], ph=m.step%64, pass=Math.floor(m.step/64)%2;
        const lastBarOfPhrase = Math.floor(m.step/16)%4===3;
        if(s===0) ch.slice(1).forEach(n=>pad(t, mtof(n), sp*16, .035*(1-.5*k)));       // soft chord pad, thins out as it builds
        tone(t, mtof(ch[ARP[s]]+12), 'sawtooth', sp*.9, .15, lp);                        // arpeggio
        if((k>.55?BASS2:BASS)[s]) tone(t, mtof(ch[0]-12), 'square', sp*1.6, .2, lp);   // bass pulse, busier later
        if(s%4===0) kick(t);
        if(s%4===2) noise(t,.035,.11,7000);                                              // off-beat hat
        if(k>.25 && s%2===1) noise(t,.02,.05*Math.min(1,(k-.25)/.2),9000);              // 16th hats fade in
        if(s===4||s===12){ noise(t,.11,.16,1800); if(k>.6) noise(t+.012,.08,.09,1200); } // snare (+ clap later)
        if(k>.8 && lastBarOfPhrase && s>=12) noise(t,.05,.07+.03*(s-12),2200);          // snare build into each phrase
        if(pass===1 || k>.45){ const n=LEAD.find(x=>x[0]===ph); if(n) { const hi=pass===0; tone(t, mtof(n[1]+(hi?12:0)), 'triangle', sp*3.6, hi?.11:.18, out); } }
        if(rem<=10000 && rem>0 && s%4===0) tone(t, 1760, 'sine', .05, .08, out);          // countdown tick, last 10 s
        m.next+=sp; m.step++;
      }
    },60);
    music=m;
  }catch(e){ music=null; }
}
function stopMusic(){
  if(!music) return; const m=music; music=null; clearInterval(m.timer);
  try{ const c=ac(); m.out.gain.cancelScheduledValues(c.currentTime); m.out.gain.setValueAtTime(Math.max(m.out.gain.value,.0001),c.currentTime);
       m.out.gain.exponentialRampToValueAtTime(.0001,c.currentTime+.5); setTimeout(()=>{ try{m.out.disconnect();}catch(e){} },800); }catch(e){}
}
/* music plays only while a round is live and the podium is closed */
function musicSync(){
  const live = running && expirationMs && expirationMs-Date.now()>0 && !document.getElementById('podium').classList.contains('show');
  if(live && musicOn) startMusic(); else stopMusic();
}


function leadChangeChime(){
  try{
    const c=ac(), t0=c.currentTime;
    [784,988,1319].forEach((f,i)=>{
      const o=c.createOscillator(), g=c.createGain();
      o.type='sine'; o.frequency.value=f;
      g.gain.setValueAtTime(.0001,t0+i*.08);
      g.gain.exponentialRampToValueAtTime(.10,t0+i*.08+.02);
      g.gain.exponentialRampToValueAtTime(.0001,t0+i*.08+.45);
      o.connect(g); g.connect(c.destination); o.start(t0+i*.08); o.stop(t0+i*.08+.5);
    });
  }catch(e){}
}

/* Crowd = looping filtered noise "roar" + randomly scheduled claps + occasional whistles.
   Entirely synthesised, so the page stays self-contained and works offline. */
function noiseBuffer(c, seconds){
  const len=Math.floor(c.sampleRate*seconds);
  const buf=c.createBuffer(1,len,c.sampleRate), d=buf.getChannelData(0);
  let last=0;
  for(let i=0;i<len;i++){ const w=Math.random()*2-1; last=(last+0.02*w)/1.02; d[i]=last*3.2; }
  return buf;
}
function startCrowd(){
  stopCrowd();
  try{
    const c=ac();
    const out=c.createGain(); out.gain.value=0; out.connect(c.destination);

    /* base roar */
    const src=c.createBufferSource(); src.buffer=noiseBuffer(c,4); src.loop=true;
    const bp=c.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=1100; bp.Q.value=.65;
    const roarGain=c.createGain(); roarGain.gain.value=.42;
    src.connect(bp); bp.connect(roarGain); roarGain.connect(out);
    src.start();

    /* slow swell so the roar breathes */
    const lfo=c.createOscillator(), lfoG=c.createGain();
    lfo.frequency.value=0.18; lfoG.gain.value=.16;
    lfo.connect(lfoG); lfoG.connect(roarGain.gain); lfo.start();

    /* fade in */
    const t0=c.currentTime;
    out.gain.setValueAtTime(.0001,t0);
    out.gain.exponentialRampToValueAtTime(crowdMuted?.0001:.5,t0+.7);

    /* claps + whistles */
    const clapBuf=noiseBuffer(c,.35);
    function clap(){
      const s=c.createBufferSource(); s.buffer=clapBuf;
      const hp=c.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=1400+Math.random()*900;
      const g=c.createGain();
      const t=c.currentTime;
      g.gain.setValueAtTime(.0001,t);
      g.gain.exponentialRampToValueAtTime(.10+Math.random()*.16,t+.006);
      g.gain.exponentialRampToValueAtTime(.0001,t+.09+Math.random()*.08);
      s.connect(hp); hp.connect(g); g.connect(out); s.start(t); s.stop(t+.35);
    }
    function whistle(){
      const o=c.createOscillator(), g=c.createGain(), t=c.currentTime;
      o.type='sine';
      o.frequency.setValueAtTime(1700+Math.random()*500,t);
      o.frequency.linearRampToValueAtTime(2500+Math.random()*700,t+.16);
      o.frequency.linearRampToValueAtTime(1900+Math.random()*400,t+.34);
      g.gain.setValueAtTime(.0001,t);
      g.gain.exponentialRampToValueAtTime(.07,t+.05);
      g.gain.exponentialRampToValueAtTime(.0001,t+.4);
      o.connect(g); g.connect(out); o.start(t); o.stop(t+.42);
    }
    const clapTimer=setInterval(()=>{ const n=2+Math.floor(Math.random()*4); for(let i=0;i<n;i++) setTimeout(clap,Math.random()*260); },170);
    const whistleTimer=setInterval(()=>{ if(Math.random()<.55) whistle(); },1500);

    crowd={out,src,lfo,clapTimer,whistleTimer};
  }catch(e){}
}
function stopCrowd(){
  if(!crowd) return;
  try{
    clearInterval(crowd.clapTimer); clearInterval(crowd.whistleTimer);
    const c=ac(), t=c.currentTime;
    crowd.out.gain.cancelScheduledValues(t);
    crowd.out.gain.setValueAtTime(Math.max(.0001,crowd.out.gain.value),t);
    crowd.out.gain.exponentialRampToValueAtTime(.0001,t+.6);
    const cr=crowd;
    setTimeout(()=>{ try{cr.src.stop();cr.lfo.stop();}catch(e){} },800);
  }catch(e){}
  crowd=null;
}

/* ============================================================
   CONFETTI — continuous rainfall while the podium is open
   ============================================================ */
const cvs=document.getElementById('confetti'), cctx=cvs.getContext('2d');
let bits=[], confRAF=null, confOn=false;
const CONF_COLORS=['#c8961e','#f4ead7','#2f7d52','#b8442f','#7a5cc4','#e2851d','#cfc3a8'];
function sizeCanvas(){ cvs.width=innerWidth; cvs.height=innerHeight; }
addEventListener('resize',sizeCanvas); sizeCanvas();

function makeBit(atTop){
  return {
    x:Math.random()*cvs.width,
    y:atTop? -20-Math.random()*cvs.height*0.4 : Math.random()*cvs.height,
    w:6+Math.random()*8, h:9+Math.random()*13,
    vy:55+Math.random()*115,
    sway:18+Math.random()*46, phase:Math.random()*Math.PI*2, swaySpd:.7+Math.random()*1.5,
    rot:Math.random()*Math.PI, vrot:(Math.random()-.5)*4.5,
    col:CONF_COLORS[Math.floor(Math.random()*CONF_COLORS.length)],
    flip:Math.random()*Math.PI*2, vflip:2+Math.random()*3
  };
}
function startConfetti(){
  if(confOn) return;
  confOn=true; cvs.classList.add('show');
  bits=[]; for(let i=0;i<190;i++) bits.push(makeBit(false));
  let last=performance.now();
  (function loop(now){
    if(!confOn) return;
    const dt=Math.min(.05,(now-last)/1000); last=now;
    cctx.clearRect(0,0,cvs.width,cvs.height);
    bits.forEach(b=>{
      b.y += b.vy*dt;
      b.phase += b.swaySpd*dt;
      b.x += Math.sin(b.phase)*b.sway*dt;
      b.rot += b.vrot*dt;
      b.flip += b.vflip*dt;
      if(b.y > cvs.height+30){ Object.assign(b, makeBit(true)); b.y=-20; }   // continuous rainfall
      cctx.save();
      cctx.translate(b.x,b.y); cctx.rotate(b.rot);
      cctx.globalAlpha=.92;
      cctx.fillStyle=b.col;
      const h=b.h*Math.abs(Math.cos(b.flip));      // paper twisting in the light
      cctx.fillRect(-b.w/2,-h/2,b.w,Math.max(2,h));
      cctx.restore();
    });
    confRAF=requestAnimationFrame(loop);
  })(last);
}
function stopConfetti(){
  confOn=false; cancelAnimationFrame(confRAF);
  cctx.clearRect(0,0,cvs.width,cvs.height);
  cvs.classList.remove('show');
}
/* Original podium mascots: chunky big-head characters in the school blouse, navy skirt and white hair bow.
   place = 1, 2 or 3 picks the dance and the medal colour. */
function dancerSVG(place){
  const skin='#f2c39b', hair='#231815', blouse='#ece4fb', skirt='#22336a', shoe='#15151a';
  const medal=['#e0a62b','#cfd3da','#c98a52'][place-1];
  const sparks = place===1 ? '<path class="spark" d="M14 22 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#ffd95a"/>'+
    '<path class="spark s2" d="M128 14 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4z" fill="#fff3b0"/>'+
    '<path class="spark s3" d="M132 70 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#ffd95a"/>' : '';
  return '<svg class="dancer d'+place+'" viewBox="0 0 144 168" aria-hidden="true">'+sparks+
    '<ellipse class="shadow" cx="72" cy="162" rx="34" ry="5" fill="#000" opacity=".5"/>'+
    '<g class="hop"><g class="flip">'+
      '<g class="legL"><rect x="54" y="128" width="13" height="26" rx="6.5" fill="'+skin+'"/><rect x="49" y="149" width="20" height="10" rx="5" fill="'+shoe+'"/></g>'+
      '<g class="legR"><rect x="77" y="128" width="13" height="26" rx="6.5" fill="'+skin+'"/><rect x="75" y="149" width="20" height="10" rx="5" fill="'+shoe+'"/></g>'+
      '<path d="M44 136 L52 108 H92 L100 136 Q72 144 44 136 Z" fill="'+skirt+'"/>'+
      '<g class="armL"><rect x="36" y="88" width="13" height="34" rx="6.5" fill="'+blouse+'"/><circle cx="42.5" cy="122" r="7.5" fill="'+skin+'"/></g>'+
      '<g class="armR"><rect x="95" y="88" width="13" height="34" rx="6.5" fill="'+blouse+'"/><circle cx="101.5" cy="122" r="7.5" fill="'+skin+'"/></g>'+
      '<rect x="48" y="82" width="48" height="34" rx="13" fill="'+blouse+'"/>'+
      '<path d="M62 82 L72 94 L82 82 Z" fill="#fff"/>'+
      '<rect x="50" y="108" width="44" height="6" rx="2" fill="#16161c"/>'+
      '<path d="M66 92 l6 14 6 -14" fill="none" stroke="#b3261e" stroke-width="3"/><circle cx="72" cy="108" r="7" fill="'+medal+'" stroke="#fff" stroke-width="1.5"/>'+
      '<g class="head">'+
        '<g class="tail"><path d="M104 34 C132 34 136 70 122 92 C122 70 112 56 98 52 Z" fill="'+hair+'"/></g>'+
        '<circle cx="72" cy="50" r="38" fill="'+skin+'"/>'+
        '<path d="M34 54 C28 6 116 4 110 54 C104 34 86 26 60 30 C50 32 40 40 34 54 Z" fill="'+hair+'"/>'+
        '<path d="M104 26 l-13 -10 v19 Z M104 26 l13 -10 v19 Z" fill="#fff" stroke="#d6cfe6" stroke-width="1.2"/><circle cx="104" cy="26" r="3.6" fill="#fff" stroke="#d6cfe6" stroke-width="1.2"/>'+
        '<ellipse cx="57" cy="56" rx="5.2" ry="7" fill="#2a1c16"/><ellipse cx="87" cy="56" rx="5.2" ry="7" fill="#2a1c16"/>'+
        '<circle cx="59" cy="53" r="2" fill="#fff"/><circle cx="89" cy="53" r="2" fill="#fff"/>'+
        '<ellipse cx="46" cy="67" rx="6.5" ry="4" fill="#f59a8c" opacity=".75"/><ellipse cx="98" cy="67" rx="6.5" ry="4" fill="#f59a8c" opacity=".75"/>'+
        '<path d="M61 68 Q72 82 83 68 Z" fill="#8c2f24"/><path d="M66 74 Q72 79 78 74 Q72 72 66 74 Z" fill="#f08b8b"/>'+
      '</g>'+
    '</g></g></svg>';
}
/* Two drawn hands with the fingertips pointing right; the right-hand panel is mirrored in CSS, so both sides point at the podium. */
function clapSVG(){
  const hand=(cls,fill,edge)=>'<g class="'+cls+'">'+
    '<rect x="6" y="36" width="44" height="30" rx="12" fill="'+fill+'" stroke="'+edge+'" stroke-width="2"/>'+
    '<rect x="40" y="36" width="42" height="8.5" rx="4.2" fill="'+fill+'" stroke="'+edge+'" stroke-width="2"/>'+
    '<rect x="40" y="43.5" width="48" height="8.5" rx="4.2" fill="'+fill+'" stroke="'+edge+'" stroke-width="2"/>'+
    '<rect x="40" y="51" width="45" height="8.5" rx="4.2" fill="'+fill+'" stroke="'+edge+'" stroke-width="2"/>'+
    '<rect x="40" y="58.5" width="36" height="8" rx="4" fill="'+fill+'" stroke="'+edge+'" stroke-width="2"/>'+
    '<rect x="22" y="'+(cls==='hA'?26:64)+'" width="26" height="11" rx="5.5" fill="'+fill+'" stroke="'+edge+'" stroke-width="2"/>'+
    '<rect x="12" y="40" width="34" height="22" rx="9" fill="'+fill+'"/></g>';
  return '<svg viewBox="0 0 110 102" aria-hidden="true">'+hand('hB','#f2a922','#b9770e')+hand('hA','#ffc83d','#c98a12')+
    '<g class="zap" stroke="#fff3b0" stroke-width="3.2" stroke-linecap="round"><path d="M95 30 l9 -9"/><path d="M98 51 h11"/><path d="M95 72 l9 9"/></g></svg>';
}
function fillClaps(){
  ['clapL','clapR'].forEach(id=>{
    const el=document.getElementById(id); if(!el||el.children.length) return;
    let s=''; for(let i=0;i<15;i++){ s+='<div style="--d:'+(0.17+Math.random()*0.1).toFixed(2)+'s;--dl:-'+(Math.random()*0.4).toFixed(2)+'s">'+clapSVG()+'</div>'; }
    el.innerHTML=s;
  });
}
