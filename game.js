(()=>{
'use strict';
const $=id=>document.getElementById(id);
const cv=$('scene'),play=$('play'),hud=makeHUD($('overlay'));
const {cfg,isTouch}=menuUI, audio=window.ashAudio||{init(){},sfx(){},volume(){},mode(){}};
const keys=new Set(),touches=new Map(),{sin,cos,atan2,hypot,min,max}=Math;
const sky=new Image();
THREE.Cache.enabled=true;
const textures=['sky.webp','ash-road.webp','ash-kit.webp','ash-cut.webp'];
const status=$('load').querySelector('b');
let loaded=0;
status.textContent='正在载入战场 0 / '+textures.length;
const ready=Promise.all(textures.map((src,i)=>new Promise(resolve=>{
  const img=i?new Image():sky;
  img.onload=()=>{
    THREE.Cache.add(src,img);
    loaded++;
    status.textContent=loaded===textures.length?'正在进入第七隔离区':'正在载入战场 '+loaded+' / '+textures.length;
    resolve(true);
  };
  img.onerror=()=>resolve(false);
  img.src=src;
})));
let state='menu',renderer,sim,msg={},last=0,wasLocked=false,mouseFire=false,mouseAim=false,dragX=0,dragY=0,joyX=0,joyY=0,pausedAt=0;
let tickID=0,measureAt=0,frames=0;
const locked=()=>document.pointerLockElement===cv;
function lock(){
  if(isTouch()||locked()||!cv.requestPointerLock)return;
  try{const pending=cv.requestPointerLock();pending?.catch(()=>{})}catch{}
}
function release(){
  if(locked())document.exitPointerLock();
  wasLocked=false;
}
function resetKeys(){
 keys.clear();touches.clear();
 if(sim)sim.fired=false;
 mouseFire=mouseAim=false;joyX=joyY=0;
 $('stick').firstElementChild.style.transform='';
 document.querySelectorAll('#mobile .active').forEach(b=>b.classList.remove('active'))
}
function resize(){if(renderer&&state!=='menu'){renderer.size();hud.size()}}
function banner(s,t=2.6){msg.banner=s;msg.until=sim.p.t+t}
function toast(s,c,t=1.7){msg.toast=s;msg.color=c;msg.toastEnd=sim.p.t+t}
function emit(event,data={}){
 const p=sim.p;
 if(event==='shot'||event==='burst'){
   audio.sfx(event);renderer.effect(p,data.hits);
   if(data.touched)audio.sfx(data.crit?'crit':'hit',0,.85);
 }else if(event==='kill'){
   audio.sfx('kill');
   msg.award=(data.crit?'暴击  ':'击杀  ')+'+'+data.value+(data.combo>1?'   ×'+data.combo:'');
   msg.awardEnd=p.t+1.12;msg.gold=data.crit||data.combo>1;
 }else if(event==='roar'||event==='swipe'){
   const a=data.a;audio.sfx(event,sin(atan2(a.x-p.x,p.z-a.z)-p.yaw)*.85,min(1,4/(data.d+.3)))
 }else if(event==='boss'){audio.sfx('roar');banner('重装暴君已进入战场')}
 else if(event==='pickup'){audio.sfx('pickup');toast(data.msg,'#b7ffce')}
 else if(event==='wave'){
   audio.sfx('wave');banner(p.wave===2?'第 2 波    /    疾跑者来袭':'最终波    /    清除全部变异体')
 }else if(event==='clear')audio.sfx('clear');
 else if(event==='extract'){audio.sfx('clear');toast('防线已肃清，进入蓝色光柱即可撤离','#64ecff',4)}
 else if(event==='dead'||event==='victory'){
   audio.mode(event);if(event==='victory')audio.sfx('evac');
 }else{
   audio.sfx(event);
   if(event==='empty')toast('弹药耗尽','#ffaf7c',.6);
   if(event==='swap')toast(AshRun.spec[p.next].name,undefined,.75)
 }
}
function fail(e){
 console.error(e);state='menu';release();resetKeys();
 menuUI.fail(e.message?.includes('资源')?e.message:'无法启动战场。请关闭占用显存的其他页面，刷新后重试。')
}
function begin(){
 state='loading';cancelLoop();resetKeys();lock();
 audio.init();audio.volume(cfg.muted?0:cfg.volume/100);audio.sfx('start');
 requestAnimationFrame(async()=>{
   try{
     if(!(await ready).every(Boolean))throw Error('战场资源未能完整加载，请刷新页面重试。');
     if(!renderer){renderer=new BattleRenderer(cv,sky,cfg);sim=new AshRun(renderer.world.boxes,emit,cfg)}
     else {renderer.reset();sim.reset()}
     msg={};resize();banner('第 1 波    /    守住第七隔离区',3.6);
     renderer.draw(sim,0);hud.draw(sim,renderer.cam,msg,locked());
     state='playing';menuUI.ready();audio.mode('play');
     if(document.hidden){pause();return}
     last=0;frames=0;measureAt=0;schedule();
   }catch(e){fail(e)}
 })
}
function pause(){
 if(state!=='playing')return;
 pausedAt=performance.now();state='paused';cancelLoop();
 release();resetKeys();audio.mode('pause');menuUI.pause()
}
function resume(){
 if(state!=='paused')return;
 state='playing';resetKeys();lock();resize();audio.init();audio.mode('play');
 last=0;frames=0;measureAt=0;schedule();
}
function stop(){state='menu';cancelLoop();release();resetKeys();renderer?.reset()}
function finish(){
 state='result';resetKeys();release();let p=sim.p;
 menuUI.result(p.win,{score:p.score,kills:p.kills,wave:p.wave,seconds:p.t})
}
// Avoid stalling the simulation if a visible embedded browser holds animation
// callbacks for hundreds of milliseconds. Background and blurred games pause.
let backup;
function cancelLoop(){
  clearTimeout(backup);cancelAnimationFrame(tickID);
}
function schedule(){
  tickID=requestAnimationFrame(()=>frame(performance.now()));
  backup=setTimeout(()=>{
    if(state==='playing'&&!document.hidden){
      cancelAnimationFrame(tickID);
      frame(performance.now());
    }
  },Math.max(8,34-(performance.now()-last)));
}
function frame(now){
 clearTimeout(backup);
 if(state!=='playing')return;
 try{
   if(!measureAt)measureAt=now;
   if(now-measureAt>650){
     msg.fps=Math.round(1000*frames/(now-measureAt));frames=0;measureAt=now;
   }
   frames++;
   let dt=!last ? .016 : min(.115,max(.001,(now-last)*.001));last=now;
   const k=name=>Number(keys.has(name));
   sim.p.yaw+=(k('ArrowRight')-k('ArrowLeft'))*2.05*dt;
   sim.p.pitch=max(-1.19,min(1.19,sim.p.pitch+(k('ArrowUp')-k('ArrowDown'))*dt*1.3));
   const input={f:k('KeyW')-k('KeyS')-joyY,r:k('KeyD')-k('KeyA')+joyX,aim:mouseAim||!!k('KeyE'),
     run:!!(k('ShiftLeft')||k('ShiftRight')||hypot(joyX,joyY)>.92),fire:mouseFire||!!k('KeyF')||Array.from(touches.values()).some(a=>a.btn==='fire')};
   const count=ceilDt(dt);
   for(let i=0;i<count;i++)sim.tick(dt/count,input);
   renderer.draw(sim,dt);hud.draw(sim,renderer.cam,msg,locked());
   if(sim.p.death||sim.p.win){finish();return}
   schedule()
 }catch(e){fail(e)}
}
const ceilDt=dt=>Math.max(1,Math.ceil(dt*80));
window.combat={start:begin,resume,end:stop};
const actions={Space:'jump',KeyQ:'pulse',KeyR:'reload',Digit1:'0',Digit2:'1'};
window.addEventListener('keydown',e=>{
  if(state!=='playing'||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.code==='Escape'||e.code==='KeyP'){
    if(!e.repeat)pause();return
  }
  if(['Space','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ArrowRight','ArrowLeft','ArrowDown','ArrowUp','KeyF','KeyE','Digit1','Digit2','KeyQ','KeyR'].includes(e.code)){
   e.preventDefault();keys.add(e.code);if(!e.repeat&&actions[e.code])sim.action(actions[e.code]);
   if(e.code==='KeyF'&&!e.repeat)sim.fired=true
  }
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('blur',pause);
document.addEventListener('pointerlockchange',()=>{
 if(locked()){
   if(state==='menu'||state==='paused'||state==='result'){release();return}
   wasLocked=true;
 }else if(wasLocked){wasLocked=false;if(state==='playing')pause()}
});
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();pause()});
document.addEventListener('contextmenu',e=>{if(state==='playing')e.preventDefault()});
play.addEventListener('wheel',e=>{if(state==='playing'){e.preventDefault();sim.action('swap')}},{passive:false});
$('pauseBtn').onclick=pause;
function stick(x,y){
 let s=$('stick'),r=s.getBoundingClientRect(),a=x-(r.left+r.width*.5),b=y-(r.top+r.height*.5),d=max(r.width*.34,hypot(a,b));
 joyX=a/d;joyY=b/d;s.firstElementChild.style.transform='translate('+joyX*r.width*.29+'px,'+joyY*r.height*.29+'px)'
}
play.addEventListener('pointerdown',e=>{
 if(state!=='playing'||e.target.closest('#pauseBtn'))return;
 if(e.pointerType==='touch'||e.pointerType==='pen'){
   e.preventDefault();
   if(!document.body.classList.contains('touch')){document.body.classList.add('touch');release();resize()}
   const btn=e.target.closest('[data-btn]')?.dataset.btn;
   let isJoy=e.target.closest('#stick');
   const touch={x:e.clientX,y:e.clientY,btn,joy:!!isJoy,look:!isJoy&&(!btn||btn==='fire')};touches.set(e.pointerId,touch);
   if(isJoy)stick(touch.x,touch.y);
   if(btn){
     e.target.closest('button')?.classList.add('active');
     if(btn==='fire')sim.fired=true;else sim.action(btn)
   }
   try{play.setPointerCapture(e.pointerId)}catch{}
 }else{
   if(e.button===0){mouseFire=true;sim.fired=true}
   if(e.button===2)mouseAim=true;
   dragX=e.clientX;dragY=e.clientY;
   if(!locked())lock()
 }
});
document.addEventListener('pointermove',e=>{
 if(state!=='playing')return;
 const touch=touches.get(e.pointerId);
 if(touch){
   if(touch.joy)stick(e.clientX,e.clientY);
   else if(touch.look){
     const speed=max(1.7,1850/innerWidth);
     sim.look((e.clientX-touch.x)*speed,(e.clientY-touch.y)*speed*.87)
   }
   touch.x=e.clientX;touch.y=e.clientY;return
 }
 if(e.pointerType!=='mouse')return;
 if(e.buttons&3||mouseFire||mouseAim){
   mouseFire=!!(e.buttons&1);mouseAim=!!(e.buttons&2);
 }
 if(locked())return;
 if(mouseFire||mouseAim){sim.look((e.clientX-dragX)*2.15,(e.clientY-dragY)*2.15);dragX=e.clientX;dragY=e.clientY}
});
// Some engines retarget mouse events without their pointer equivalents while locked.
document.addEventListener('mousedown',e=>{
  if(state!=='playing'||!locked())return;
  if(e.button===0){if(!mouseFire)sim.fired=true;mouseFire=true}
  if(e.button===2)mouseAim=true
});
document.addEventListener('mouseup',e=>{
  if(e.button===0)mouseFire=false;if(e.button===2)mouseAim=false;
});
document.addEventListener('mousemove',e=>{
 if(state==='playing'&&locked()&&Math.abs(e.movementX)<700&&Math.abs(e.movementY)<700)sim.look(e.movementX,e.movementY)
});
function up(e){
 const touch=touches.get(e.pointerId);
 if(touch){
   if(touch.joy){joyX=joyY=0;$('stick').firstElementChild.style.transform=''}
   if(touch.btn)document.querySelector('[data-btn="'+touch.btn+'"]')?.classList.remove('active');
   touches.delete(e.pointerId)
 }else{
   if(e.button===0||e.buttons===0)mouseFire=false;
   if(e.button===2||e.buttons===0)mouseAim=false
 }
}
document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);
})();
