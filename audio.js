/* ASHLINE • Procedural soundscape
   Effects are rendered once and then replayed from memory. The independent
   loop lengths let the wind drift in and out of phase with the score. */
(() => {
  'use strict';
  const tau = Math.PI * 2, min = Math.min, max = Math.max;
  const clamp = (x, lo, hi) => min(hi, max(lo, +x || 0));
  const wave = new Float32Array(16384);
  for (let i = 0; i < wave.length; i++) wave[i] = Math.sin(tau*i/16384);
  let seed = 12416;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // A voice is a pitched transient or a band of filtered noise. A circular
  // write lets the reverb tail of the last note bleed into the first beat.
  function canvasTrack(data, rate, circular = false) {
    const len = data.length;
    function tone(start, dur, level, from, to = from, rise = .004, decay = 3, grit = 0, bend = 4) {
      const i0 = Math.round(start * rate);
      const n = min(Math.round(dur * rate), circular ? len : len - i0);
      let phase = 0, delta = (from - to) * 16384 / rate;
      const end = to * 16384 / rate, mult = Math.exp(-bend/n);
      const attack = max(1, rise * rate), fade = Math.exp(-decay/n);
      let a = level;
      for (let i = 0, j = i0 % len; i < n; i++, j++) {
        if (j === len) j = 0;
        phase += end + delta;
        delta *= mult;
        const x = wave[phase&16383];
        const y = grit ? (x + grit * (.52*wave[(phase*2.006)&16383] + .32*wave[(phase*3.01)&16383] + .16*wave[(phase*5.005)&16383])) : x;
        data[j] += y * a * min(i/attack, 1, (n-i)*12/n);
        a *= fade;
      }
    }
    function noise(start, dur, level, freq, q = .8, rise = .002, decay = 4) {
      const i0 = Math.round(start * rate);
      const n = min(Math.round(dur * rate), circular ? len : len - i0);
      const w = tau * min(rate*.42, freq) / rate;
      const alpha = Math.sin(w) / (2*q);
      const c = 2*Math.cos(w)/(1+alpha), d = (alpha-1)/(1+alpha);
      const b = Math.sqrt(alpha/(1+alpha)) * level;
      const attack = max(1, rise * rate), fade = Math.exp(-decay/n);
      let z1 = 0, z2 = 0, x1 = 0, x2 = 0, a = b;
      for (let i = 0, j = i0 % len; i < n; i++, j++) {
        if (j === len) j = 0;
        const x = rand()*2-1, y = (x-x2) + c*z1 + d*z2;
        x2 = x1; x1 = x; z2 = z1; z1 = y;
        data[j] += y * a * min(i/attack, 1, (n-i)*12/n);
        a *= fade;
      }
    }
    function clang(start, level, hz, dur = .16) {
      noise(start, dur*.28, level*.56, hz*2.4, .7, .001);
      tone(start, dur, level*.54, hz*1.22, hz, .001, 6, .23);
      tone(start, dur*.76, level*.38, hz*2.69, hz*2.68, .001, 5);
      noise(start+.01, dur, level*.28, hz*.51, 2);
    }
    return {tone, noise, clang};
  }

  // [duration, gain, amount of random pitch variation, minimum retrigger time, score]
  const patches = {
    ui: [.21,.25,.02,.045, (t,n,c) => {
      c(0,.38,932,.061); t(.019,.16,.21,1244,1244,.002,5);
    }],
    start: [1.8,.63,0,.4, (t,n,c) => {
      n(0,.53,.20,970,.9,.10); n(.11,1.38,.29,102,1);
      t(.11,.98,.76,188,46,.002,4,.33,18);
      c(.115,.38,495); c(.191,.25,744);
      t(.13,1.55,.18,164,146.83,.12,2,.37);
      t(.14,1.45,.12,219,220,.18,2,.31);
    }],
    shot: [.47,.73,.077,.035, (t,n,c) => {
      n(0,.098,.48,3050,.62,.00065,6); n(0,.20,.37,481,.84,.0012,6);
      t(.001,.18,.83,220,68,.002,4,.47,9);
      t(0,.087,.42,1540,205,.001,3.2,.55,4.7);
      t(.009,.122,.23,804,133,.002,4.1,.3,3.2);
      c(.033,.24,1876,.09);
      n(.042,.38,.15,265,.96,.016);
      n(.076,.24,.08,1600,.88,.008);
    }],
    burst: [.83,.93,.065,.085, (t,n,c) => {
      n(0,.18,.6,1550,.61,.0007,5.9);
      n(.004,.46,.56,258,.79,.0018,5.3);
      t(.001,.35,1.05,229,49,.003,4.7,.55,14);
      t(.003,.135,.6,1120,93,.002,4,.46,5);
      t(.008,.146,.39,752,156,.002,3,.51,4);
      n(.026,.28,.22,3870,.74,.002);
      c(.10,.29,952,.15); c(.134,.24,1700,.16);
      n(.09,.72,.23,153,1,.027);
      n(.14,.45,.106,990,.91,.017);
    }],
    empty: [.23,.38,.06,.17, (t,n,c) => {
      c(0,.73,649,.079); t(.031,.13,.15,211,170,.001,5,.33);
    }],
    reload: [1.07,.41,.02,.28, (t,n,c) => {
      c(0,.59,574); c(.078,.61,877); n(.05,.26,.27,1802,1.3,.056);
      n(.16,.36,.28,391,.87,.062); c(.52,.88,425,.116); c(.55,.52,1366);
      n(.56,.33,.35,2040,1,.08); t(.57,.30,.13,328,801,.083,1,.19,1);
      c(.806,.93,730); c(.855,.46,1148); t(.82,.16,.44,176,108,.003,5,.52);
    }],
    swap: [.38,.38,.055,.12, (t,n,c) => {
      n(0,.3,.31,403,.64,.045); n(.046,.21,.24,1734,1,.06);
      c(.138,.38,1010,.105); c(.178,.6,470);
    }],
    hit: [.21,.35,.09,.049, (t,n,c) => {
      n(0,.09,.43,3550,.8,.001,5); n(.001,.14,.44,792,1.46,.001);
      t(.002,.097,.52,411,123,.001,5,.6); c(.016,.21,1610,.057);
    }],
    kill: [.52,.41,.025,.081, (t,n,c) => {
      c(.001,.52,1568); c(.054,.41,1175);
      t(.003,.29,.51,470,80,.002,5,.64,10);
      t(.048,.38,.25,784,784,.004,5,.1);
      n(.026,.33,.27,260,.63,.004);
    }],
    crit: [.49,.42,.018,.079, (t,n,c) => {
      c(0,.6,1230,.077); c(.039,.41,2201,.14);
      t(.023,.42,.26,1460,1468,.002,5);
      t(.054,.34,.19,2200,2200,.003,5); n(.003,.21,.39,890,.6);
    }],
    hurt: [.74,.68,.085,.105, (t,n,c) => {
      n(.003,.43,.60,152,.8,.002); t(0,.37,.58,145,49,.002,3.3,.38,8);
      n(.005,.24,.27,1499,.68,.004);
      n(.056,.43,.39,372,2,.029); t(.053,.39,.19,137,77,.024,2,.74);
      t(.235,.41,.39,91,53,.009,5,.3);
    }],
    step: [.32,.226,.23,.103, (t,n,c) => {
      n(.001,.138,.54,155,1.18,.003,5); t(.002,.1,.44,119,65,.004,4,.2);
      n(.008,.21,.23,1130,.78,.006,5);
      n(.052,.18,.11,3760,.6,.012,5); n(.113,.119,.068,1998,.8,.004);
    }],
    dash: [.53,.50,.042,.18, (t,n,c) => {
      n(0,.51,.51,246,.7,.045,2.8); n(.043,.36,.30,1540,.76,.031,2.4);
      t(.011,.28,.42,362,64,.019,2.9,.25,4); t(0,.33,.19,179,61,.02,3);
    }],
    pulse: [1.51,.82,.02,.3, (t,n,c) => {
      t(0,.138,.51,144,1198,.03,1,.2,1.4);
      n(0,.38,.31,2988,.9,.082); t(.079,.79,.8,252,41,.008,4,.47,18);
      n(.081,.76,.45,339,.7,.009); n(.118,.79,.27,1257,1,.015);
      for(let i=0;i<3;i++) t(.091+i*.024,1.27,.23,913+i*212,146+i*74,.028,4.1,.17,7);
    }],
    pickup: [.69,.36,.02,.12, (t,n,c) => {
      c(0,.38,714,.07);
      [587.33,880,1174.66].forEach((f,i)=>t(.014+.063*i,.46,.37-i*.061,f*.98,f,.003,5,.21,14));
    }],
    roar: [1.33,.53,.19,.31, (t,n,c) => {
      n(0,1.11,.44,361,1.95,.152,2.3); n(.06,.82,.22,1209,2.64,.11,3);
      n(.126,1.13,.34,136,1.3,.081,3.7);
      for(let i=1;i<=4;i++) t(.04,.97,.32/Math.sqrt(i),i*152,(i+.013)*53,.107,2,.82,2);
      t(.124,.86,.19,207,61,.089,2.29,.73,3);
    }],
    swipe: [.45,.37,.21,.16, (t,n,c) => {
      n(0,.36,.61,427,.71,.061,2.8); n(.071,.25,.33,2150,.62,.047,3.1);
      t(.03,.242,.27,332,69,.045,3.4,.48);
    }],
    wave: [1.61,.54,.007,.43, (t,n,c) => {
      for (let i=0;i<2;i++){
        const a = i*.424;
        t(a,.71,.39,199,220,.023,3.1,.68,12);
        t(a,.64,.16,398,441,.061,2.9,.4,12);
        n(a,.42,.09,824,.91,.057);
      }
      t(.04,1.41,.41,105,54,.021,3.54,.52,9);
    }],
    clear: [1.68,.47,0,.55, (t,n,c) => {
      [293.66,440,587.33].forEach((f,i)=>{
        t(i*.129,1.35,.46/(1+i*.3),f,f,.009,4.6,.24);
        t(i*.129,1.27,.23/(1+i*.3),f*2.003,f*2.003,.009,4.1);
      });
      n(0,1.22,.15,950,.93,.241);
    }],
    evac: [3.6,.59,0,.78, (t,n,c) => {
      t(0,2.61,.56,100,73.42,.058,3,.37,22);
      [146.83,220,293.66,369.99,440,587.33].forEach((f,i) => {
        t(.094*i,2.93,.28-i*.015,f*.992,f,.098,3.2,.52,19);
        t(.094*i,2.91,.14,f,f*1.004,.132,3.5);
      });
      n(0,2.38,.086,1400,.66,.277);
    }],
    fall: [2.94,.54,0,.64, (t,n,c) => {
      n(0,1.96,.33,180,.83,.026);
      t(.001,1.92,.58,127,44,.031,3,.42,12);
      t(.021,2.82,.26,248,133,.081,3,.39,2);
      t(.014,2.74,.21,241,118,.08,3,.36,2);
    }]
  };

  let ctx, master, fx, space, volume = .77, mode = 'menu';
  const samples = new Map(), last = new Map(), active = new Set(), layers = {};
  const scenes = {
    menu:    [.84, .94, 0],
    play:    [.61, .62, .91],
    pause:   [.22, .24, 0],
    dead:    [.41, .26, 0],
    victory: [.37, .20, 0]
  };
  function smooth(param, value, speed = .044) {
    param.setTargetAtTime(value, ctx.currentTime, speed);
  }
  function applyMode() {
    for (const i in layers) smooth(layers[i].gain,scenes[mode][i],.37);
    smooth(fx.gain, mode==='pause' ? .46 : 1);
  }
  function setMode(next) {
    if (!Object.prototype.hasOwnProperty.call(scenes, next) || mode===next) return;
    mode = next;
    if (ctx) {
      applyMode();
      if (next==='dead') sfx('fall');
    }
  }
  function setVolume(value) {
    volume = clamp(value, 0, 1);
    if (master) smooth(master.gain, volume, .016);
  }

  const prepared = new Map();
  function effect(name) {
    const [dur,,,,render] = patches[name];
    const a=new Float32Array(Math.ceil(32000*dur));
    const {tone,noise,clang}=canvasTrack(a,32000);
    render(tone,noise,clang);
    let peak=.1;
    for(let i=0;i<a.length;i++) peak=max(peak,Math.abs(a[i]));
    const scale=1.55/peak;
    for(let i=0;i<a.length;i++) {
      const x=a[i]*scale;
      a[i]=x/(1+.56*Math.abs(x));
    }
    return a;
  }
  function sfx(name, pan=0, level=1) {
    if (!ctx || !volume || !(level>0) || ctx.state==='closed' || !Object.prototype.hasOwnProperty.call(patches,name)) return;
    const [,gain,drift,gap] = patches[name], now = ctx.currentTime;
    if (now-(last.get(name) ?? -2) < gap || active.size>=44) return;
    last.set(name,now);
    if (!samples.has(name)) {
      const a=prepared.get(name) || effect(name);
      const buf=ctx.createBuffer(1,a.length,32000);
      buf.getChannelData(0).set(a);
      prepared.delete(name);
      samples.set(name,buf);
    }
    const src=ctx.createBufferSource(), output=ctx.createGain();
    src.buffer=samples.get(name);
    src.playbackRate.value=1+(Math.random()*2-1)*drift;
    output.gain.value=gain*clamp(level,0,1.5);
    src.connect(output);
    let node=output;
    if (Math.abs(pan)>.004 && ctx.createStereoPanner) {
      node=ctx.createStereoPanner();
      node.pan.value=clamp(pan,-1,1);
      output.connect(node);
    }
    node.connect(fx);
    if (name!=='ui' && name!=='step' && name!=='hit') node.connect(space);
    active.add(src);
    src.onended=()=>{
      active.delete(src);
      src.disconnect(); output.disconnect();
      if (node!==output) node.disconnect();
    };
    src.start();
  }

  const rate=16000;
  function wind(a, ch) {
    const {noise, tone}=canvasTrack(a,rate,true);
    for(let i=0; i<10; i++) {
      const at=i*1.9+.33*ch, freq=98+rand()*130;
      noise(at,5.97,.063,freq,.72,1.5,1.56);
      noise(at+.19,4.07,.017,703+rand()*720,1.3,1.28,1.8);
      noise(at+.36,4,.008,3290,.74,1.37,1.9);
    }
    // Wisps of wire whistle and distant building movement.
    tone(1.9,4.2,.017,581+ch*3,550,.95,2.72,.2,2);
    tone(11.3,5.8,.022,298,316+ch*2,1.9,2.8,.1,1);
    for(const k of [4.2,14.67]) {
      noise(k+ch*.042,3.56,.073,84,1.48,.26,4);
      tone(k+ch*.037,3.12,.033,90,52,.14,3.6,.31);
      noise(k+.28,2.92,.023,457,.63,.06,4.4);
    }
  }
  function pad(a,ch) {
    const {tone}=canvasTrack(a,rate,true);
    for(let i=0;i<4;i++) {
      const s=i*6, drift=ch*.146;
      tone(s,10.4,.096,73.37+drift,73.45+drift,2.3,1.54,.24,2);
      tone(s+.9,8.68,.063,54.92+drift,55.02,.99,2.03,.45);
      const f=[146.83,155.56,130.81,110][i];
      tone(s+.4,8.46,.052,f*.996+drift,f+drift,1.43,1.93,.31);
      tone(s+1.7,5.81,.029,2*f*.999,2*f+drift,1.49,2.4,.32);
    }
    // Distant, slightly detuned bell partials.
    for(const [at,f] of [[.75,440],[3.375,466.16],[7.5,293.66],[14.25,349.23],[15,293.66],[18.75,220],[22.125,233.08]]) {
      tone(at+ch*.022,4.6,.034,f,f+ch*.46,.054,4.85,.25);
      tone(at+ch*.037,3.76,.011,f*2.006,f*2.002,.023,5);
      tone(at+.46+ch*.051,3.24,.012,f*.998,f,.039,4.31);
    }
  }
  function rhythm(a,ch) {
    const {tone,noise,clang}=canvasTrack(a,rate,true);
    for(let i=0;i<16;i++) {
      const at=i*.75;
      if(i%4!==3 || i===7) {
        tone(at,.54,.225,115,48,.006,5,.47,8);
        noise(at,.24,.051,439,.68,.004);
      }
      if(i%4===2 || i===15) {
        noise(at,.46,.065,233,1.28,.019,4.1);
        clang(at+.009+ch*.016,.029,676,.33);
        tone(at,.32,.074,173,91,.014,3.77,.64,7);
      }
      if(i%2===0 || i===13) tone(at+.375,.46,.097,91,55,.012,6,.49);
      noise(at+.375,.163,.028,3442,1,.009,4.7);
      if(i%4===3) {
        noise(at+.5625,.118,.024,1724,1.4,.004,5.3);
        tone(at+.5625,.187,.093,210,82,.008,3.96,.47);
      }
    }
  }
  function composition(i) {
    const size=rate*[19,24,12][i];
    const channels=[new Float32Array(size),new Float32Array(size)];
    const write=[wind,pad,rhythm][i];
    for(let k=0;k<2;k++) write(channels[k],k);
    return channels;
  }
  function makeLayer(i) {
    if (!ctx || ctx.state==='closed' || layers[i] || !prepared.has(i)) return;
    const channels=prepared.get(i);
    const buffer=ctx.createBuffer(2,channels[0].length,rate);
    for(let k=0;k<2;k++) buffer.getChannelData(k).set(channels[k]);
    prepared.delete(i);
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    source.buffer=buffer; source.loop=true;
    gain.gain.value=0;
    source.connect(gain); gain.connect(mix);
    source.start();
    layers[i]=gain;
    smooth(gain.gain,scenes[mode][i],.54);

  }
  let mix;
  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      try {ctx = new AC({latencyHint:'interactive'});} catch (_) {return;}
      master=ctx.createGain(); master.gain.value=volume;
      mix=ctx.createGain(); fx=ctx.createGain();
      fx.connect(mix);
      // Two high-cut echoes for reflections from the concrete perimeter.
      space=ctx.createBiquadFilter(); space.type='lowpass'; space.frequency.value=2450;
      for(const [delay,level,pan] of [[.093,.137,-.61],[.197,.078,.57]]){
        const d=ctx.createDelay(.5), tap=ctx.createGain();
        d.delayTime.value=delay; tap.gain.value=level;
        space.connect(d); d.connect(tap);
        if(ctx.createStereoPanner) {
          const p=ctx.createStereoPanner(); p.pan.value=pan;
          tap.connect(p); p.connect(fx);
        } else tap.connect(fx);
      }
      const comp=ctx.createDynamicsCompressor();
      comp.threshold.value=-13; comp.knee.value=9; comp.ratio.value=5;
      comp.attack.value=.004; comp.release.value=.16;
      const limiter=ctx.createWaveShaper(), shape=new Float32Array(2049);
      for(let j=0;j<shape.length;j++) shape[j]=Math.tanh((j/1024-1)*1.25);
      limiter.curve=shape;
      mix.connect(comp); comp.connect(limiter); limiter.connect(master);
      master.connect(ctx.destination);
      applyMode();
      [0,1,2].forEach(makeLayer);
      if (!hasWorker) fallback();
    }
    if (ctx.state==='suspended'||ctx.state==='interrupted') ctx.resume().catch(()=>{});
  }
  // Reuse the same script as a short-lived synthesis worker. It prepares
  // PCM in the menu without creating (or unlocking) a browser AudioContext.
  if (typeof window==='undefined') {
    for (const name of Object.keys(patches)) {
      const a=effect(name);
      self.postMessage([name,a],[a.buffer]);
    }
    for(const i of [0,1,2]) {
      const channels=composition(i);
      self.postMessage([i,channels],channels.map(a=>a.buffer));
    }
    self.close();
    return;
  }
  function fallback(i=0) {
    if(i>2) return;
    setTimeout(()=>{
      if(!layers[i]) {
        prepared.set(i,composition(i));
        makeLayer(i);
      }
      fallback(i+1);
    },165);
  }
  let hasWorker=false;
  const url=typeof document!=='undefined' && document.currentScript?.src;
  if (url && window.Worker && !url.startsWith('file:')) {
    try {
      const worker=new Worker(url);
      hasWorker=true;
      worker.onmessage=({data:[key,data]})=>{
        if(samples.has(key)) return;
        prepared.set(key,data);
        if(typeof key==='number') makeLayer(key);
      };
      worker.onerror=e=>{
        e.preventDefault();
        worker.terminate();
        hasWorker=false;
        if(ctx) fallback();
      };
    } catch (_) { /* Direct synthesis on first use. */ }
  }
  window.ashAudio={init,volume:setVolume,mode:setMode,sfx};
})();
