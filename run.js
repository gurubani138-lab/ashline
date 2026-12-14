// Simulation uses metres, seconds, and a yaw of zero facing the north gate.
(()=>{
'use strict';
const {min,max,sqrt,sin,cos,atan2,hypot,abs,PI,exp}=Math;
const clamp=(n,l,h)=>max(l,min(h,n)),dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const spec=[
  {name:'脉冲连发器',code:'AX-32',cap:32,stock:128,cadence:.103,charge:1.38},
  {name:'聚能散射器',code:'AX-8',cap:8,stock:32,cadence:.64,charge:1.85}
];
const bestiary={
  walker:[2.05,86,1.54,12,100,1.42],
  runner:[1.78,62,3.14,9,150,1.39],
  titan:[3.35,790,1.7,26,1000,2.35]
};
const spawns=[
 [0,-17.8],[-11,-18],[10,-18],[-18,-8],[18,-5],[-17.7,7],[18,10],[-8,18],[11,18],[18,-17],[-18,-17],[0,18]
];
const waves=['wwwwwr','wrwwrwrwrw','rwwrwrwtrwrwrw'];
const eMap={w:'walker',r:'runner',t:'titan'};
const goal={x:0,z:-11};
const supplies=[[-10,8],[11,-1],[0,-15],[5,8],[-9,-6],[13,-15]];

// Intersection with an expanded rectangle on the road plane.
function slab(x,z,dx,dz,b,pad,limit){
  let x0=b.x-b.w*.5-pad-x,x1=x0+b.w+2*pad;
  let z0=b.z-b.d*.5-pad-z,z1=z0+b.d+2*pad;
  let lo=0,hi=limit;
  if(abs(dx)<1e-8){if(x0>0||x1<0)return Infinity}
  else {x0/=dx;x1/=dx;lo=max(lo,min(x0,x1));hi=min(hi,max(x0,x1));if(hi<lo)return Infinity}
  if(abs(dz)<1e-8){if(z0>0||z1<0)return Infinity}
  else {z0/=dz;z1/=dz;lo=max(lo,min(z0,z1));hi=min(hi,max(z0,z1))}
  return hi>=lo?lo:Infinity
}
function wallRay(x,y,z,dx,dy,dz,boxes){
  let hit=dy<-.0001?-y/dy:80;
  for(const b of boxes){
    let t=slab(x,z,dx,dz,b,0,hit);
    if(t===Infinity)continue;
    if(y+t*dy>b.h){
      if(dy>=0)continue;
      t=(b.h-y)/dy;
      if(t>hit||abs(x+dx*t-b.x)>b.w*.5||abs(z+dz*t-b.z)>b.d*.5)continue;
    }
    hit=t;
  }
  return hit
}
function ellipsoid(ox,oy,oz,dx,dy,dz,x,y,z,w,h){
  x=(x-ox)/w;y=(y-oy)/h;z=(z-oz)/w;dx/=w;dy/=h;dz/=w;
  const a=dx*dx+dy*dy+dz*dz,b=x*dx+y*dy+z*dz,c=x*x+y*y+z*z-1,det=b*b-a*c;
  return det<0||b<0?Infinity:max(.001,(b-sqrt(det))/a)
}
class AshRun{
 constructor(boxes,output,options){
   this.boxes=boxes;this.output=output;this.cfg=options;
   this.nodes=[];
   for(const b of boxes)for(let i of [-1,1])for(let j of [-1,1]){
     const q={x:b.x+(b.w*.5+.66)*i,z:b.z+(b.d*.5+.66)*j,edges:[],cost:0};
     if(abs(q.x)<19&&abs(q.z)<19&&this.free(q,q,.49))this.nodes.push(q)
   }
   for(let a of this.nodes)for(let b of this.nodes)if(a!==b&&this.free(a,b,.47))a.edges.push([b,dist(a,b)]);
   this.reset()
 }
 reset(){
   this.p={x:0,z:11,y:0,yaw:0,pitch:0,vx:0,vz:0,vy:0,eye:1.65,hp:100,move:0,run:0,bob:0,t:0,aim:0,slot:0,next:0,swap:0,swapTime:0,
    recoil:0,flash:0,cd:0,reload:0,hit:0,hurt:0,shake:0,inv:0,pulse:0,pulseCD:0,score:0,kills:0,crit:false,combo:0,chain:0,
    wave:1,stage:'wave',breakTime:0,evac:false,death:false,win:false,remaining:waves[0].length,spawned:0,spawnIn:0,iron:false,
    stock:spec.map(o=>o.stock),ammo:spec.map(o=>o.cap)};
   this.foes=[];this.items=supplies.map(([x,z],i)=>({x,z,kind:i<3?'health':'ammo',cool:0}));
   this.navIn=0;this.serial=0;this.stepPhase=0;this.fired=false;this.target=null;this.dx=this.dy=0;
   this.spawn();this.spawn();this.spawn();this.p.spawnIn=3.8;
 }
 free(a,b,pad=.41){
   for(const r of this.boxes)if(slab(a.x,a.z,b.x-a.x,b.z-a.z,r,pad,1)<=1)return false;
   return true
 }
 // Reuse a shortest-path tree rooted at the player for all chasing actors.
 repath(){
   const p=this.p,queue=[];
   for(const n of this.nodes){
     n.cost=this.free(n,p,.37999)?dist(n,p):Infinity;n.done=false;
     if(n.cost<Infinity)queue.push(n)
   }
   while(queue.length){
     let k=0;for(let j=1;j<queue.length;j++)if(queue[j].cost<queue[k].cost)k=j;
     const a=queue[k];queue[k]=queue[queue.length-1];queue.pop();if(a.done)continue;a.done=true;
     for(let [b,d] of a.edges)if(a.cost+d<b.cost){if(b.cost===Infinity)queue.push(b);b.cost=a.cost+d}
   }
   for(const a of this.foes){
     a.to=p;
     if(a.death||this.free(a,p,.37999))continue;
     let best=Infinity;
     for(const b of this.nodes){
       const d=dist(a,b);
       if(d<.2||b.cost+d>=best)continue;
       if(this.free(a,b,.37999)){best=b.cost+d;a.to=b}
     }
   }
 }
 slide(a,x,z,r){
   const lo=-19,hi=19;
   a.x=clamp(a.x+x,lo,hi);
   for(const b of this.boxes){
     let w=b.w*.5+r,d=b.d*.5+r;
     if(abs(a.z-b.z)<d-.00001&&abs(a.x-b.x)<w)a.x=b.x+(a.x>=b.x?w:-w);
   }
   a.z=clamp(a.z+z,lo,hi);
   for(const b of this.boxes){
     let w=b.w*.5+r,d=b.d*.5+r;
     if(abs(a.x-b.x)<w-.00001&&abs(a.z-b.z)<d)a.z=b.z+(a.z>=b.z?d:-d);
   }
 }
 spawn(){
   const p=this.p,k=p.spawned++,type=eMap[waves[p.wave-1][k]],id=++this.serial;
   let [height,hp,speed,damage,pts,reach]=bestiary[type];
   let x,z;
   if(id<=3)[x,z]=[[0,-4],[-3.2,-6],[4,-10]][id-1];
   else{
     let best=-Infinity;
     for(let i=0;i<spawns.length;i++){
       const [sx,sz]=spawns[i],loc={x:sx,z:sz},d=dist(p,loc);
       const far=this.foes.every(b=>b.death||dist(b,loc)>3);
       const value=Math.random()*9+(far?8:-20)+(d<11?-30:0)-abs(d-20)*.31+(p.wave===1&&sz>0?-20:0);
       if(value>best){best=value;x=sx;z=sz}
     }
   }
   const a={id,x,z,hp,maxHp:hp,height,type,damage,pts,reach,speed:0,rate:speed*(1+.07*(p.wave-1)+((id*3)%7-3)*.025),yaw:atan2(p.x-x,p.z-z),hurt:0,death:0,attack:0,wait:.65,stun:0,kx:0,kz:0,to:p,noise:1+Math.random()*3};
   this.foes.push(a);this.navIn=0;
   if(type==='titan')this.output('boss',{a});
   p.spawnIn=[3,2.25,1.8][p.wave-1]+Math.random()*.6
 }
 look(x,y){
   let p=this.p;if(p.win||p.death)return;
   const k=.0006+this.cfg.sense*.000034;
   p.yaw+=x*k*(1-.46*p.aim);p.pitch=clamp(p.pitch-y*k*(1-.46*p.aim),-1.18,1.18);
   this.dx=clamp(x/30,-1,1);this.dy=clamp(y/30,-1,1)
 }
 action(name){
   const p=this.p,s=p.slot;
   if(p.win||p.death)return;
   switch(name){
     case 'swap':case '0':case '1':{
       const next=name==='swap'?1-s:+name;
       if(next===s||p.swapTime>0)return;
       p.next=next;p.swapTime=.36;p.reload=0;p.cd=.36;this.output('swap');break;
     }
     case 'jump':if(p.y<=.001&&p.vy<=0){p.vy=5.55;this.output('dash')}break;
     case 'reload':
       if(!p.reload&&!p.swapTime&&p.ammo[s]<spec[s].cap&&p.stock[s]>0){p.reload=.0001;this.output('reload')}
       break;
     case 'pulse':
       if(p.pulseCD>0)return;
       p.pulse=1;p.pulseCD=12;p.shake=.48;this.output('pulse');
       for(const a of this.foes){
         const d=max(.1,dist(a,p));
         if(a.death||d>8.5)continue;
         const push=a.type==='titan'?6:16;
         a.kx=(a.x-p.x)/d*push;a.kz=(a.z-p.z)/d*push;a.stun=a.type==='titan'?.7:1.6;a.attack=0;
         this.damage(a,d<4.5?88:48,false)
       }
       break;
   }
 }
 trace(yaw=this.p.yaw,pitch=this.p.pitch,extra=0){
   const p=this.p,dx=sin(yaw)*cos(pitch),dy=sin(pitch),dz=-cos(yaw)*cos(pitch);
   let range=wallRay(p.x,p.eye,p.z,dx,dy,dz,this.boxes),enemy=null,crit=false;
   const cut=range;
   for(let a of this.foes){
     if(a.death)continue;
     const h=a.height,off=(a.type==='runner'?.2:.13)*h,frontX=sin(a.yaw),frontZ=cos(a.yaw);
     const pad=this.cfg.assist?min(.25,dist(p,a)*.011+.035)+extra:0;
     const ray=(forward,l,w,r)=>ellipsoid(p.x,p.eye,p.z,dx,dy,dz,a.x+frontX*forward,l*h,a.z+frontZ*forward,w*h+pad,r*h+pad*.52);
     const top=ray(off,.865,.118,.133),body=ray(.05*h,.54,a.type==='titan'?.259:.208,.339),low=ray(0,.23,.155,.24);
     const t=min(top,body,low);
     if(t<range){enemy=a;range=t;crit=top<cut&&top<=t+.18}
   }
   return {enemy,crit,range,x:p.x+dx*range,y:p.eye+dy*range,z:p.z+dz*range}
 }
 damage(a,dmg,crit){
   let p=this.p;
   a.hp-=dmg;a.hurt=1;p.hit=.135;p.crit=crit;
   if(a.hp>0)return;
   a.death=.001;a.attack=0;a.speed=0;
   p.combo=p.chain>0?p.combo+1:1;p.chain=3.5;
   const value=a.pts+(crit?50:0)+min(5,p.combo-1)*25;
   p.kills++;p.remaining--;p.score+=value;
   this.output('kill',{a,value,crit,combo:p.combo})
 }
 fire(){
   const p=this.p,s=p.slot,gun=spec[s];
   if(p.cd>0||p.reload||p.swapTime)return;
   if(!p.ammo[s]){
     if(p.stock[s]){this.action('reload');return}
     this.output('empty');p.cd=.35;return
   }
   p.ammo[s]--;p.cd+=gun.cadence;p.recoil=1;p.flash=1;p.shake=max(p.shake,s?.65:.22);
   let hits=[],touched=false,crit=false;
   for(let i=0;i<(s?10:1);i++){
     const r=i?sqrt(i/9)*(.096-.036*p.aim):0,theta=i*2.4+p.t*30;
     const hit=this.trace(p.yaw+r*sin(theta),p.pitch+r*cos(theta));
     hits.push(hit);
     if(hit.enemy){
       const damage=s?max(9,23-max(0,hit.range-6)*1.1):32;
       this.damage(hit.enemy,Math.round(damage*(hit.crit?(s?1.55:2.35):1)),hit.crit);
       touched=true;crit=crit||hit.crit
     }
   }
   this.output(s?'burst':'shot',{hits,touched,crit})
 }
 stepEnemy(a,dt){
   const p=this.p,titan=a.type==='titan';
   if(a.death){a.death+=dt*1.06;a.hurt=max(0,a.hurt-dt*5.8);return}
   const d=max(.01,dist(p,a)),reach=a.reach;
   a.wait=max(0,a.wait-dt);a.hurt=max(0,a.hurt-dt*4.7);a.stun=max(0,a.stun-dt);
   a.noise-=dt;
   if(a.noise<0&&d<13){a.noise=4+Math.random()*6;this.output('roar',{a,d})}
   if(!a.attack&&!a.wait&&!a.stun&&d<reach&&this.free(a,p,.01))a.attack=.001;
   const close=d<reach&&this.free(a,p,.02);const target=a.attack||close?a.to=p:a.to;
   if(target!==p&&dist(target,a)<.16)this.navIn=0;
   let dir=atan2(target.x-a.x,target.z-a.z);
   let delta=dir-a.yaw;a.yaw+=atan2(sin(delta),cos(delta))*min(1,dt*12);
   let speed=a.stun||a.attack||(close&&d<(titan?1.65:1.05))?0:a.rate*(1-min(.35,a.hurt*.5));
   a.speed=speed;
   let vx=sin(dir)*speed+a.kx,vz=cos(dir)*speed+a.kz;
   a.kx*=exp(-dt*4);a.kz*=exp(-dt*4);
   for(const b of this.foes){
     if(a===b||b.death)continue;
     const r=dist(a,b),gap=(a.height+b.height)*.226;
     if(r<gap&&r>.0001){
       const f=(gap-r)*(titan?1.8:5.2)/r;vx+=f*(a.x-b.x);vz+=f*(a.z-b.z)
     }
   }
   if(d<.82){vx+=11*(.82-d)*(a.x-p.x)/d;vz+=11*(.82-d)*(a.z-p.z)/d}
   this.slide(a,vx*dt,vz*dt,.38);
   if(a.attack){
     const old=a.attack;a.attack+=dt/(titan?1.06:.82);
     if(old<.58&&a.attack>=.58){
       this.output('swipe',{a,d});
       if(p.inv<=0&&d<reach+.4&&this.free(a,p,.02)&&p.y<.81){
         p.hp=max(0,p.hp-a.damage);p.hurt=1;p.inv=.49;p.shake=1;p.from=atan2(a.x-p.x,p.z-a.z);this.output('hurt',{a});
         if(!p.hp){p.death=true;this.output('dead')}
       }
     }
     if(a.attack>=1){a.attack=0;a.wait=titan?.91:.59}
   }
 }
 tick(dt,key){
   const p=this.p;if(p.win||p.death)return;
   p.t+=dt;
   for(const k of ['hit','inv','chain','pulseCD','spawnIn'])p[k]=max(0,p[k]-dt);
   p.hurt=max(0,p.hurt-1.7*dt);p.shake=max(0,p.shake-4*dt);p.recoil=max(0,p.recoil-dt*5.3);p.flash=max(0,p.flash-dt*14);
   p.pulse=max(0,p.pulse-1.5*dt);this.dx*=exp(-dt*9);this.dy*=exp(-dt*9);
   p.cd=max(-dt*.65,p.cd-dt);
   if(p.swapTime>0){
     p.swapTime=max(0,p.swapTime-dt);p.swap=sin(p.swapTime/.36*PI);
     if(p.swapTime<.18)p.slot=p.next
   }
   const s=p.slot;
   if(p.reload){
     p.reload+=dt/spec[s].charge;
     if(p.reload>=1){
       let amount=min(p.stock[s],spec[s].cap-p.ammo[s]);p.ammo[s]+=amount;p.stock[s]-=amount;p.reload=0;
     }
   } else if(!p.ammo[s]&&p.cd<=0&&p.stock[s])this.action('reload');
   let f=key.f,r=key.r;
   const len=max(1,hypot(f,r));f/=len;r/=len;
   const move=hypot(f,r),aim=key.aim&&!p.reload&&!p.swapTime,run=key.run&&!aim&&move>.1&&!key.fire;
   p.aim+=(+aim-p.aim)*min(1,dt*14);p.run+=(+run-p.run)*min(1,dt*8);p.move+=(move-p.move)*min(1,dt*9);
   const speed=4.6+2.75*p.run-2.15*p.aim;
   p.vx+=((sin(p.yaw)*f+cos(p.yaw)*r)*speed-p.vx)*min(1,dt*14);
   p.vz+=((-cos(p.yaw)*f+sin(p.yaw)*r)*speed-p.vz)*min(1,dt*14);
   const oldx=p.x,oldz=p.z;this.slide(p,p.vx*dt,p.vz*dt,.385);
   const length=hypot(p.x-oldx,p.z-oldz);p.bob+=length*2.03;this.stepPhase+=length;
   if(this.stepPhase>1.67&&!p.y){this.output('step');this.stepPhase=0}
   p.y+=p.vy*dt-7.75*dt*dt;p.vy-=15.5*dt;
   if(p.y<=0){if(p.vy<-4)this.output('step');p.y=p.vy=0}
   p.eye=1.65+p.y+(this.cfg.shake?sin(p.bob*2)*p.move*.026:0);
   if(this.navIn<=0){this.repath();this.navIn=.18}
   this.navIn-=dt;
   if(key.fire||this.fired)this.fire();this.fired=false;
   for(const a of this.foes){this.stepEnemy(a,dt);if(p.death)return}
   this.foes=this.foes.filter(a=>a.death<1);
   for(const item of this.items){
     if(item.cool>0){item.cool-=dt;continue}
     if(dist(item,p)>1.55)continue;
     if(item.kind==='health'){
       if(p.hp>=100)continue;
       let gain=min(100-p.hp,38);p.hp+=gain;this.output('pickup',{msg:'生命恢复  +'+gain});
     }else{
       if(p.stock.every((n,i)=>n>=spec[i].stock))continue;
       p.stock=p.stock.map((n,i)=>min(spec[i].stock,n+(i?12:54)));this.output('pickup',{msg:'已补充两种弹药'})
     }
     item.cool=item.kind==='health'?31:21
   }
   if(p.evac){
     if(dist(p,goal)<2.25){p.win=true;p.score+=1000+p.hp*5;this.output('victory')}
   }else if(p.stage==='break'){
     p.breakTime-=dt;
     if(p.breakTime<=0){
       p.wave++;p.stage='wave';p.remaining=waves[p.wave-1].length;p.spawned=0;
       this.spawn();this.spawn();this.spawn();this.output('wave')
     }
   }else{
     if(p.spawnIn<=0&&p.spawned<waves[p.wave-1].length&&this.foes.length<9)this.spawn();
     if(p.remaining===0){
       if(p.wave===3){p.evac=true;p.stage='evac';this.output('extract')}
       else {
         p.stage='break';p.breakTime=6;p.hp=min(100,p.hp+25);p.stock=p.stock.map((n,i)=>min(spec[i].stock,n+(i?6:32)));p.pulseCD=0;p.score+=300;
         this.output('clear')
       }
     }
   }
 }
}
AshRun.spec=spec;AshRun.goal=goal;window.AshRun=AshRun
})();
