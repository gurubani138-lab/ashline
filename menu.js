(()=>{
'use strict';
const $=s=>document.getElementById(s);
function wordmark(){
  const c=$('logo'),g=c.getContext('2d'),w=c.width,h=c.height;
  let s=72;
  function rand(){return(s=s*16807%2147483647)/2147483647}
  g.fillStyle=g.strokeStyle='#f4f1e6';g.lineWidth=43;g.lineJoin='bevel';
  for(let i=0;i<4;i++){
    g.setTransform(.5,0,.060,-.519,4+i*507,468);
    const p=new Path2D(titleOutlines[i]);g.fill(p);g.stroke(p);
  }
  g.resetTransform();g.globalCompositeOperation='destination-out';
  g.fillStyle='#000';g.strokeStyle='#000';
  for(let i=0;i<14050;i++){
    const x=rand()*w,y=rand()*h,r=(rand()**7)*4+.6;
    g.globalAlpha=.22+rand()*.75;
    g.beginPath();g.moveTo(x-r*1.4,y);g.lineTo(x+r*.4,y-r*.6);g.lineTo(x+r,y-r);g.lineTo(x+r*.4,y+r*.7);g.lineTo(x-r,y+r);g.fill();
  }
  for(let i=0;i<300;i++){
    let x=rand()*w,y=rand()*h;
    for(let j=0;j<30;j++){g.globalAlpha=rand();g.fillRect(x+rand()*25,y+rand()*12,rand()*5,rand()*4)}
  }
  for(let i=0;i<175;i++){
    let x=rand()*w,y=rand()*h,d=rand()*95+8;
    g.globalAlpha=.3+rand()*.6;g.beginPath();g.moveTo(x,y);g.lineTo(x+1,y+1+rand()*2.6);g.lineTo(x+d,y-d*(i%5?.27:.89));g.fill()
  }
  const noise=document.createElement('canvas');noise.width=360;noise.height=80;const n=noise.getContext('2d');
  for(let i=0;i<4000;i++){n.globalAlpha=rand()*.6;n.fillRect(360*rand(),80*rand(),rand()*1.5,rand()*1.2)}
  document.documentElement.style.setProperty('--wear','url('+noise.toDataURL()+')');
}
wordmark();
const el=$('embers'),g=el.getContext('2d'),embers=Array.from({length:95},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);
let last=0;
function sparks(t){
  requestAnimationFrame(sparks);if($('home').hidden||t-last<32)return;last=t;
  if(el.width!==innerWidth||el.height!==innerHeight){el.width=innerWidth;el.height=innerHeight}
  const w=el.width,h=el.height;
  g.clearRect(0,0,w,h);g.shadowBlur=7;g.shadowColor='#f94b00';
  for(let [u,v,a,b] of embers){
    const y=((v-t*.000025*(.4+a)+1000)%1),x=((u+t*.000018*(.1+b))%1)*w+Math.sin(y*10+u*30)*18;
    g.globalAlpha=(.5+Math.sin(t*.002*b+u*90)*.35)*Math.min(1,y*2)*Math.min(1,(1-y)*6);
    g.strokeStyle=a>.4?'#ff7224':'#ffbf73';g.lineWidth=1.9*a+.45;
    g.beginPath();g.moveTo(x,y*h);g.lineTo(x+a*4,y*h-b*3);g.stroke();
  }
}
if(!matchMedia('(prefers-reduced-motion: reduce)').matches)requestAnimationFrame(sparks);
const defaults={volume:65,muted:false,sense:48,quality:80,shake:true,assist:true,fps:false,score:0,kills:0};
let cfg={...defaults};
try{Object.assign(cfg,JSON.parse(localStorage.getItem('ashline1')||'{}'))}catch{}
const save=()=>{try{localStorage.setItem('ashline1',JSON.stringify(cfg))}catch{}}
const sound=()=>window.ashAudio||{init(){},sfx(){},volume(){},mode(){}};
const feedback=()=>{sound().init();sound().volume(cfg.muted?0:cfg.volume/100);sound().sfx('ui')};
function records(){
  $('record').textContent=cfg.score.toLocaleString('zh-CN');$('bestKills').textContent=cfg.kills;
}
records();
function icon(el,href,label){
  $(el).querySelector('use').setAttribute('href','#'+href);$(el).title=label;$(el).ariaLabel=label;
}
function vol(){
  const m=cfg.muted||!cfg.volume;icon('audioBtn',m?'mute':'sound',m?'开启声音':'静音');sound().volume(m?0:cfg.volume/100);
}
vol();$('audioBtn').onclick=()=>{cfg.muted=!(cfg.muted||!cfg.volume);if(!cfg.volume)cfg.volume=65;save();vol();feedback()};
$('fullBtn').onclick=async()=>{feedback();try{
  if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();
}catch{info('全屏模式','当前窗口限制了全屏显示。请在独立浏览器窗口中打开游戏，或按 F11。')}};
document.addEventListener('fullscreenchange',()=>icon('fullBtn',document.fullscreenElement?'shrink':'expand',document.fullscreenElement?'退出全屏':'进入全屏'));
const D=$('dialog'),box=$('panel'),isTouch=()=>matchMedia('(pointer:coarse)').matches||document.body.classList.contains('touch');
let back=null, page='home', prevFocus=null;
function close(){D.hidden=true;back=null;page='';prevFocus?.focus({preventScroll:true});prevFocus=null}
function show(title,sub,content,exit=null){
  if(D.hidden)prevFocus=document.activeElement;
  D.hidden=false;back=exit;page=sub;
  $('heading').textContent=title;D.querySelector('.kicker').textContent=sub;
  $('closeBtn').hidden=!exit;box.innerHTML=content;
  D.querySelector('article').scrollTop=0;
}
function btn(text,fn,primary=false){
  const b=document.createElement('button');b.className='action'+(primary?' prime':'');b.textContent=text;b.onclick=()=>{feedback();fn()};box.append(b);return b;
}
function info(title,text){show(title,'ASHLINE','<p></p>',close);box.querySelector('p').textContent=text;btn('知道了',close,true)}
$('closeBtn').onclick=()=>{feedback();back?.()};
D.addEventListener('click',e=>{if(e.target===D)back?.()});
function guide(leave){
  const keys=[['移动','W A S D'],['转动视角','鼠标'],['射击','左键'],['瞄准','右键'],['切换武器','1 2'],['换弹','R'],['疾跑','Shift'],['跳跃','空格'],['震荡脉冲','Q'],['暂停','Esc']];
  const inputs=isTouch()?'<p>左手拖动摇杆移动，推到边缘疾跑。右手滑动屏幕转向，按住准星键开火，可同时滑动瞄准。圆形箭头换弹，双箭头切换武器，闪电释放脉冲。横屏体验更佳。</p>':'<div class="keygrid">'+keys.map(([a,b])=>'<div class="line">'+a+'<div>'+b.split(' ').map(s=>'<kbd>'+s+'</kbd>').join(' ')+'</div></div>').join('')+'</div>';
  show('操作指南','FIELD MANUAL','<p><b>第七隔离区</b>　抵御三波变异体，摧毁重装首领后，进入蓝色信标区域撤离。</p>'+inputs+(isTouch()?'':'<p>鼠标未锁定时，可拖动转向，也可用方向键瞄准，按 F 开火。</p>')+'<p class="tip">震荡脉冲能击退身边的敌人，每 12 秒恢复。绿色补给箱恢复生命，橙色补充弹药。</p>',leave);
  btn('明白了',leave,true)
}
function settings(leave){
  show('游戏设置','SETTINGS','',leave);
  for(const [name,key,low,high] of [['音量','volume',0,100],['视角灵敏度','sense',5,100],['渲染精度','quality',45,100],['画面震动','shake'],['辅助瞄准','assist'],['显示帧率','fps']]){
    const line=document.createElement('label');line.className='line';
    const v=key==='volume'&&cfg.muted?0:cfg[key],isCheck=high==null;
    line.innerHTML='<span>'+name+'</span>'+(isCheck?'<input type="checkbox" '+(v?'checked':'')+'>':'<input type="range" min="'+low+'" max="'+high+'" value="'+v+'"><output>'+v+'%</output>');
    const input=line.querySelector('input');
    input.oninput=()=>{
      cfg[key]=isCheck?input.checked:+input.value;
      if(!isCheck)line.querySelector('output').textContent=cfg[key]+'%';
      if(key==='volume'){cfg.muted=cfg.volume===0;vol()}
      save()
    };input.onchange=feedback;box.append(line);
  }
  box.insertAdjacentHTML('beforeend','<p class="tip">降低渲染精度可以提升帧率。辅助瞄准会略微扩大变异体的命中范围。</p>');
  btn('完成',leave,true)
}
$('guide').onclick=()=>{feedback();guide(close)};$('settings').onclick=()=>{feedback();settings(close)};
function menu(){close();$('play').hidden=true;$('home').hidden=false;sound().mode('menu');window.combat?.end()}
function pause(){
  show('已暂停','PAUSED','',()=>resume());
  btn('继续游戏',resume,true);btn('操作指南',()=>guide(pause));btn('游戏设置',()=>settings(pause));btn('重新开始',start);btn('返回主菜单',menu);
}
function resume(){close();window.combat.resume()}
function result(win,data){
  const {score,kills,seconds,wave}=data;
  const best=score>cfg.score;cfg.score=Math.max(cfg.score,score);cfg.kills=Math.max(cfg.kills,kills);records();save();
  const pad=x=>String(Math.floor(x)).padStart(2,'0');
  const stats=[['得分',score.toLocaleString('zh-CN')],['击杀',kills],['波次',wave+' / 3'],['时间',pad(seconds/60)+':'+pad(seconds%60)]];
  show(win?'撤离成功':'防线失守',win?'EXTRACTED':'SIGNAL LOST','<p>'+(best?'<b class="highlight">刷新最高得分</b>　':'')+(win?'你已离开第七隔离区。':'信号中断，未能撤离。')+'</p><div class="stats">'+stats.map(([key,value])=>'<span>'+key+'<b>'+value+'</b></span>').join('')+'</div>');
  btn('再来一局',start,true);btn('返回主菜单',menu);
}
function fail(reason){$('load').hidden=true;menu();info('战场载入失败',reason)}
function start(e){
  if(e?.pointerType==='touch'||isTouch())document.body.classList.add('touch');
  feedback();close();$('home').hidden=true;$('play').hidden=false;$('load').hidden=false;
  if(!window.combat){
    const launch=()=>window.combat?window.combat.start():fail('部分资源未能加载，请刷新页面重试。');
    if(scriptsReady)launch();
    else document.addEventListener('DOMContentLoaded',launch,{once:true});
    return
  }
  window.combat.start();
}
let scriptsReady=document.readyState==='complete';
document.addEventListener('DOMContentLoaded',()=>{scriptsReady=true},{once:true});
$('start').onclick=start;
window.addEventListener('keydown',e=>{
  if(!D.hidden){
    if(e.code==='Escape'&&!e.repeat){e.preventDefault();back?.()}
    if(e.code==='Tab'){
      const els=Array.from(D.querySelectorAll('button:not([hidden]),input'));let i=els.indexOf(document.activeElement);e.preventDefault();els[(i+(e.shiftKey?-1:1)+els.length)%els.length]?.focus()
    }
    return
  }
  if(!$('home').hidden&&e.code==='Enter'&&document.activeElement===document.body){e.preventDefault();start()}
});
window.menuUI={cfg,fail,pause,result,ready(){ $('load').hidden=true },isTouch};
$('start').querySelector('span').textContent='开始游戏';
$('home').removeAttribute('inert');
})();
