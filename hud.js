(()=>{
'use strict';
const {PI,min,max,cos,sin,ceil,hypot,atan2}=Math;
const amber='#ff8837',ice='#63ebff',mint='#75ffbb',white='#fff7e8',glass='rgba(10,16,17,.72)',red='#ff573b';
const pad=n=>String(n).padStart(2,'0');
const paths={
 bolt:'M14 1 3 14h7l-1 9L21 9h-8Z',hp:'M8 2h8v6h6v8h-6v6H8v-6H2V8h6Z',
 skull:'M12 1Q2 2 2 10v4l4 3 1 5h3v-4h1v4h2v-4h1v4h3l1-5 4-3v-4Q22 2 12 1M6 9l5 2q-1 4-5 2ZM18 9l-5 2q1 4 5 2Z',
 player:'M12 1 2 22l10-5 10 5Z'
};
for(let k in paths)paths[k]=new Path2D(paths[k]);
window.makeHUD=function(canvas){
 const g=canvas.getContext('2d'),project=new THREE.Vector3();
 let w,h,u,ratio,edge,touch,compact,dim,damage;
 function text(s,x,y,size=16,color=white,align='left',latin=false,weight=700){
   g.textBaseline='middle';g.textAlign=align;g.fillStyle=color;g.font=weight+' '+size+'px '+(latin?'Cond, sans-serif':'"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif');
   g.shadowColor='rgba(0,0,0,.8)';g.shadowBlur=3;g.shadowOffsetY=1;g.fillText(s,x,y);g.shadowBlur=0;g.shadowOffsetY=0;
 }
 function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
 function line(x,y,x2,y2,c,s=1){g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.lineWidth=s;g.strokeStyle=c;g.stroke()}
 function arc(x,y,r,c,width,start=0,end=2*PI){
   g.beginPath();g.arc(x,y,r,start,end);
   if(width){g.lineWidth=width;g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}
 }
 function icon(path,x,y,size,color){
   g.save();g.translate(x-size*.5,y-size*.5);g.scale(size/24,size/24);g.fillStyle=color;g.fill(paths[path],'evenodd');g.restore()
 }
 function bevel(x,y,len,height,c,side=1){
   g.fillStyle=c;g.beginPath();g.moveTo(x,y);g.lineTo(x+len,y);g.lineTo(x+len-side*11,y+height);g.lineTo(x-side*11,y+height);g.closePath();g.fill()
 }
 function size(){
   touch=menuUI.isTouch();compact=innerHeight<540||innerWidth<760;
   ratio=min(devicePixelRatio,1.65);
   canvas.width=Math.round(innerWidth*ratio);canvas.height=Math.round(innerHeight*ratio);
   u=min(1.45,max(.65,min(innerHeight/768,innerWidth/1270)));
   if(innerWidth<550)u=.75;
   w=innerWidth/u;h=innerHeight/u;edge=min(w*.032,h*.045);
   g.setTransform(ratio*u,0,0,ratio*u,0,0);
   const r=hypot(w,h)/2;
   dim=g.createRadialGradient(w/2,h/2,r*.36,w/2,h/2,r);dim.addColorStop(0,'#03060900');dim.addColorStop(1,'#00050972');
   damage=g.createRadialGradient(w/2,h/2,h*.16,w/2,h/2,h*.75);damage.addColorStop(0,'#9c120000');damage.addColorStop(1,'#ce1804e0')
 }
 function radar(sim){
   const {p,foes,items,boxes}=sim,R=compact?55:67,x=edge+R,y=edge+R;
   g.save();g.translate(x,y);
   arc(0,0,R+4,'#080e11b6',2);arc(0,0,R,glass);arc(0,0,R,'#fff2da8c',1.3);
   g.save();g.beginPath();g.arc(0,0,R-.5,0,7);g.clip();
   g.rotate(-p.yaw);
   const sc=R/25;
   for(let a of boxes)rect((a.x-a.w/2-p.x)*sc,(a.z-a.d/2-p.z)*sc,a.w*sc,a.d*sc,'#a1a5a37a');
   g.strokeStyle='#dbd7c381';g.lineWidth=1.1;g.strokeRect((-20-p.x)*sc,(-20-p.z)*sc,40*sc,40*sc);
   for(let a of items)if(a.cool<=0){let x=(a.x-p.x)*sc,y=(a.z-p.z)*sc;
     if(a.kind==='health')icon('hp',x,y,8,mint);else rect(x-2.5,y-2.5,5,5,amber)}
   g.rotate(p.yaw);
   arc(0,0,R*.5,'#d6dec238',1);
   g.fillStyle='#fffcda25';g.beginPath();g.moveTo(0,0);g.arc(0,0,R,-2.27,-.87);g.fill();
   g.rotate(-p.yaw);
   for(let a of p.evac?[AshRun.goal]:foes){
     if(a.death)continue;
     const dx=a.x-p.x,dz=a.z-p.z,s=min(sc,(R-5)/hypot(dx,dz));
     arc(dx*s,dz*s,a.type==='titan'?6.3:4,'#381205a6');
     arc(dx*s,dz*s,a.type==='titan'?4.9:3.1,p.evac?ice:a.type==='runner'?'#ff9149':'#ff4938')
   }
   g.restore();icon('player',0,-.5,14,white);
   text('N',-sin(p.yaw)*(R+10),-cos(p.yaw)*(R+10),13,white,'center',true);
   g.restore()
 }
 function draw(sim,camera,msg,locked){
   const {p,foes}=sim,slot=p.slot,gun=AshRun.spec[slot],clip=p.ammo[slot],cx=w*.5,cy=h*.5;
   g.clearRect(0,0,w,h);rect(0,0,w,h,dim);
   if(p.hurt>0||p.hp<30){
     g.globalAlpha=max(p.hurt,p.hp<30?.35+.1*sin(p.t*4):0);rect(0,0,w,h,damage);g.globalAlpha=1;
     if(p.hurt>0){g.globalAlpha=p.hurt;const a=p.from-p.yaw-PI/2;arc(cx,cy,84,red,5,a-.4,a+.4);g.globalAlpha=1}
   }
   if(p.pulse>0){g.globalAlpha=p.pulse*.18;rect(0,0,w,h,amber);g.globalAlpha=1}
   const skinny=w<725;
   radar(sim);
   if(menuUI.cfg.fps&&msg.fps)text(msg.fps+' FPS',edge,edge+(compact?131:157),16,white,'left',true);
   const oy=edge+19;
   const mid=skinny?cx+7:cx;
   bevel(mid-103,oy-18,216,39,glass);
   if(!p.evac){
     text('波次',mid-88,oy+1,15,'#dfded5');
     text(p.wave+' / 3',mid-45,oy+1,23,amber,'left',true);
     rect(mid-1,oy-9,1,20,'#ffffff47');
     text('剩余',mid+16,oy+1,15,'#dfded5');
     text(pad(p.remaining),mid+86,oy+1,23,white,'right',true);
     for(let i=0;i<3;i++)rect(mid-112+i*73,oy+21,70,3,p.wave>i?amber:'#b9b2a188')
   }else text('前往蓝色撤离点',mid,oy,17,ice,'center');
   const scoreX=skinny?w-edge:w-edge-64,scoreY=skinny?oy+57:oy;
   text(p.score.toLocaleString('zh-CN'),scoreX,scoreY,27,white,'right',true);
   if(!skinny)text('得分',scoreX-g.measureText(p.score.toLocaleString('zh-CN')).width-10,scoreY+1,15,white,'right');
   icon('skull',scoreX-40,scoreY+33,16,'#ffdfbe');text(pad(p.kills),scoreX,scoreY+33,21,white,'right',true);
   const boss=foes.find(a=>a.type==='titan'&&!a.death);
   if(boss){
     const y=oy+60;
     text('重装暴君',cx,y-8,17,white,'center');
     rect(cx-119,y+10,238,8,glass);rect(cx-118,y+11,236*boss.hp/boss.maxHp,6,red)
   }
   const bottom=h-edge;
   g.save();g.translate(edge,bottom);if(skinny)g.scale(.83,.83);
   const health=p.hp<30?red:white;
   icon('hp',12,-40,23,health);text(p.hp,33,-41,41,health,'left',true);
   text('/ 100',33+g.measureText(String(p.hp)).width+7,-35,20,'#dddcd5','left',true);
   rect(0,-18,184,12,glass);
   for(let i=0;i<10;i++){rect(2+i*18,-16,16,8,'#fff2');if(i*10<p.hp)rect(2+i*18,-16,16*min(1,(p.hp-10*i)/10),8,health)}
   g.translate(skinny?147:236,skinny?-65:-33);
   arc(0,0,26,glass);arc(0,0,25,'#efe5d049',2.5);
   arc(0,0,25,amber,3,-PI/2,PI*1.5-p.pulseCD/12*PI*2);
   if(p.pulseCD)text(ceil(p.pulseCD),0,0,22,white,'center',true);else icon('bolt',0,0,24,amber);
   if(!touch&&!skinny){text('震荡脉冲',37,0,14,'#f6eee0');text('Q',0,31,17,white,'center',true)}
   g.restore();
   const hue=slot?ice:amber;
   g.save();g.translate(w-edge,bottom);if(skinny)g.scale(.86,.86);
   const bg=g.createLinearGradient(-230,0,0,0);
   bg.addColorStop(0,'#05090a00');bg.addColorStop(.24,'#05090aa3');bg.addColorStop(1,'#05090abd');
   bevel(-219,-103,241,111,bg);
   const col=clip<=gun.cap*.25?amber:white;
   text(' /  '+pad(p.stock[slot]),0,-34,26,'#f5ebdb','right',true);
   text(pad(clip),-g.measureText(' /  '+pad(p.stock[slot])).width-11,-44,54,col,'right',true);
   text(gun.name,0,-86,16,white,'right');text(gun.code,-91,-86,18,hue,'right',true);
   rect(-163,-17,163,11,glass);
   for(let i=0;i<gun.cap;i++)rect(-161+160/gun.cap*i,-15,160/gun.cap-1,7,i<clip?hue:'#fff3');
   g.restore();
   const centerNotice=(s,y,color=white,size=15)=>{
     g.font='700 '+size+'px "Microsoft YaHei","Noto Sans CJK SC",sans-serif';
     const l=g.measureText(s).width+32;bevel(cx-l/2+5,y-16,l,32,glass);text(s,cx,y,size,color,'center')
   };
   if(p.stage==='break'){
     centerNotice('防线稳固    ·    下一波  '+ceil(p.breakTime)+' 秒',oy+67,white,18);
     text('生命与弹药已补充',cx,oy+102,15,mint,'center')
   }else if(p.evac){
     const dx=-p.x,dz=-11-p.z,range=hypot(dx,dz),a=atan2(dx,-dz)-p.yaw;
     project.set(0,2,-11).project(camera);
     const on=Math.abs(project.x)<.82&&Math.abs(project.y)<.68&&project.z<1;
     const x=on?(project.x+1)*cx:cx+sin(a)*min(180,cx*.68),y=on?max(oy+80,(1-project.y)*cy-25):cy-115*cos(a);
     g.save();g.translate(x,y);g.rotate(on?PI:a);icon('player',0,0,20,ice);g.restore();
     text('撤离  '+ceil(range)+' m',x,y-28,16,ice,'center')
   }else if(msg.banner&&msg.until>p.t){
     g.globalAlpha=min(1,(msg.until-p.t)*2);centerNotice(msg.banner,oy+(boss?112:67),white,17);g.globalAlpha=1
   }
   const target=sim.trace().enemy;
   if(target&&target.hp<target.maxHp&&target.type!=='titan'){
     project.set(target.x,target.height+.2,target.z).project(camera);
     const x=(1+project.x)*cx,y=(1-project.y)*cy;
     rect(x-26,y-1,52,6,glass);rect(x-25,y,50*target.hp/target.maxHp,4,red)
   }
   if(!p.aim||p.aim<.87){
     const gap=7+7*p.recoil+3*p.move+slot*5,c=target?'#ffc28b':white;
     for(let i=0;i<4;i++){
       let dx=cos(i*PI*.5),dy=sin(i*PI*.5);
       for(let [a,b] of [['#171510b0',4],[c,2]])line(cx+gap*dx,cy+gap*dy,cx+(gap+8)*dx,cy+(gap+8)*dy,a,b)
     }
   }
   arc(cx,cy,2.7,'#110d09b0');arc(cx,cy,1.65,p.aim>.8?'#ff5633':white);
   if(p.hit>0){
     for(let i of [-1,1])for(let j of [-1,1])line(cx+i*7,cy+j*7,cx+i*14,cy+j*14,p.crit?red:white,2.6)
   }
   if(p.reload){
     arc(cx,cy,27,'#171514a6',3);arc(cx,cy,27,white,3,-PI/2,2*PI*p.reload-PI/2);
     text('装填中',cx,cy+47,14,white,'center')
   }else if(!clip&&!p.stock[slot])centerNotice('弹药耗尽，切换武器或寻找橙色补给箱',cy+74,amber);
   if(msg.award&&p.t<msg.awardEnd){
     g.globalAlpha=min(1,(msg.awardEnd-p.t)*2.4);
     text(msg.award,cx,cy-62-15*(1-(msg.awardEnd-p.t)),18,msg.gold?amber:white,'center');
     g.globalAlpha=1
   }
   if(msg.toast&&p.t<msg.toastEnd)centerNotice(msg.toast,cy+h*.21,msg.color||white);
   if(!touch&&!skinny&&!compact){
     let help=p.t<7?'WASD  移动     左键  射击     右键  瞄准     Q  震荡脉冲':'';
     if(!locked&&!p.win&&!p.death&&p.t<8)help='WASD  移动     拖动转向     左键射击     Q  震荡脉冲     Esc  暂停';
     if(help)centerNotice(help,bottom-92,white,14)
   }
 }
 return {draw,size}
};
})();
