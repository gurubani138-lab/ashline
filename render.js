(()=>{
'use strict';
const T=THREE,{PI,cos,sin,min,max,random}=Math;
function field(scene,skyImage){
  const texture=new T.Texture(skyImage);
  texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;texture.wrapS=T.MirroredRepeatWrapping;
  const skyMat=new T.ShaderMaterial({
    uniforms:{map:{value:texture}},side:T.BackSide,depthWrite:false,depthTest:false,
    vertexShader:'varying vec3 pos; void main(){pos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 pos; uniform sampler2D map;
    void main(){
      vec3 d=normalize(pos);
      float u=atan(d.x,-d.z)/3.14159265+.476;
      float v=asin(d.y)*.905+.183;
      vec3 col=texture2D(map,vec2(u,v)).rgb;
      col=mix(col,vec3(.095,.054,.047),smoothstep(.84,1.47,v));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  });
  const sky=new T.Mesh(new T.SphereGeometry(70,40,22),skyMat);
  sky.renderOrder=-200;scene.add(sky);return sky;
}
const basic=(color,extra={})=>new T.MeshBasicMaterial({color,...extra});
function mesh(parent,geom,mat,x=0,y=0,z=0){
  let m=new T.Mesh(geom,mat);m.position.set(x,y,z);parent.add(m);return m;
}
function ring(parent,r1,r2,mat,x,y,z){
 const r=mesh(parent,new T.RingGeometry(r1,r2,64),mat,x,y,z);r.rotation.x=-PI/2;return r
}
const translucent={transparent:true,depthWrite:false,side:T.DoubleSide};
function box(parent,x,y,z,w,h,d,mat){
  const m=mesh(parent,new T.BoxGeometry(w,h,d),mat,x,y,z);return m
}
function supply(scene,health){
  const m=new T.Group(),top=new T.Group();scene.add(m);
  const hue=health?0x5effb5:0xffa338;
  const dark=new T.MeshStandardMaterial({color:0x27302d,roughness:.67});
  const paint=new T.MeshStandardMaterial({color:health?0x287951:0x995021});
  const lit=basic(hue);
  box(m,0,.23,0,.91,.42,.62,dark);
  box(m,0,.39,0,.92,.13,.64,paint);
  box(m,0,.34,0,.923,.027,.647,lit);
  for(let s of [-1,1])box(m,.32*s,.246,0,.075,.47,.69,dark);
  ring(m,.64,.68,basic(hue,{...translucent,opacity:.8}),0,.024,0);
  ring(m,.02,.89,basic(hue,{...translucent,opacity:.11}),0,.015,0);
  m.add(top);
  if(health){box(top,0,0,0,.13,.43,.045,lit);box(top,0,0,0,.43,.13,.045,lit)}
  else for(let i of [-1,0,1])box(top,i*.139,0,0,.085,.32,.044,lit).rotation.z=-.18;
  return {m,top}
}
function beacon(scene){
 const m=new T.Group();scene.add(m);const cyan=0x62ecff;
 ring(m,2.06,2.25,basic(cyan),0,.04,0);
 ring(m,.02,2.06,basic(cyan,{...translucent,opacity:.22}),0,.03,0);
 mesh(m,new T.CylinderGeometry(2.24,2.24,1,48,1,true),basic(cyan,{...translucent,opacity:.11}),0,.5,0);
 for(const r of [.09,.33,.56])mesh(m,new T.CylinderGeometry(r,r,24,24,1,true),basic(cyan,{...translucent,opacity:.059/r}),0,12,0);
 m.position.set(0,0,-11);m.visible=false;return m
}
class Render{
 constructor(canvas,skyImage,cfg){
   this.canvas=canvas;this.cfg=cfg;let scene=this.scene=new T.Scene();
   this.cam=new T.PerspectiveCamera(66,1,.055,128);
   this.world=buildWorld(scene);
   this.actors=new Map();
   const opts={alpha:false,antialias:false,powerPreference:'high-performance'};
   let gl;
   try{gl=canvas.getContext('webgl2',opts)||canvas.getContext('webgl',opts)}catch{}
   if(!gl){
     this.compat=createCompat(canvas,this.world.boxes,skyImage,scene);return
   }
   this.renderer=new T.WebGLRenderer({canvas,context:gl,...opts});
   this.renderer.autoClear=false;this.renderer.setClearColor(0xab6243);
   this.sun=new T.DirectionalLight(0xffc07e,2.6);this.sun.position.set(-15,20,-40);
   scene.fog=new T.FogExp2(0xbe7850,.020);
   scene.add(this.sun,new T.HemisphereLight(0xffe5cf,0xa99e9d,1.85));
   this.sky=field(scene,skyImage);
   this.view=makeView();this.exit=beacon(scene);
   this.items=Array.from({length:6},(_,i)=>supply(scene,i<3));
   this.shock=ring(scene,.94,1,basic(0xffb762,{...translucent,blending:T.AdditiveBlending}),0,.45,0);
   this.shock.visible=false;
   const ash=new Float32Array(1050);
   for(let i=0;i<ash.length;i+=3){ash[i]=(random()-.5)*40;ash[i+1]=random()*9;ash[i+2]=(random()-.5)*40}
   let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(ash,3));
   this.ash=new T.Points(g,new T.PointsMaterial({size:.033,color:0xffba6f,transparent:true,opacity:.87,depthWrite:false}));
   scene.add(this.ash);
   this.fx=[];this.sparkGeo=new T.BoxGeometry(.036,.036,.13);
   this.sparkMats=[basic(0xffb854),basic(0x76edff),basic(0xff5216)];
 }
 size(){
   const w=innerWidth,h=innerHeight;
   const pixels=this.compat?310000:1860000;
   let scale=min(this.compat?1:1.2,min(1.45,devicePixelRatio),Math.sqrt(pixels/w/h))*this.cfg.quality/(this.compat?90:89);
   if(this.renderer)this.renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
   else{this.canvas.width=Math.round(w*scale);this.canvas.height=Math.round(h*scale)}
   this.cam.aspect=w/h;this.cam.updateProjectionMatrix()
 }
 effect(p,hits){
   if(this.compat)return;
   for(let hit of hits){
     if(hit.range>50||hit.y>14)continue;
     let n=p.slot?2:9;
     for(let i=0;i<n;i++){
       if(this.fx.length>95)break;
       const m=mesh(this.scene,this.sparkGeo,this.sparkMats[hit.enemy&&i%2?2:p.slot],hit.x,hit.y,hit.z);
       m.rotation.set(random()*6,random()*6,random()*6);
       this.fx.push({m,vx:random()*5-2.5,vy:random()*5-1,vz:random()*5-2.5,t:.12+random()*.25})
     }
   }
 }
 reset(){
   if(this.compat)return;
   for(const [a,model] of this.actors)this.scene.remove(model.root);
   this.actors.clear();
   for(const f of this.fx)this.scene.remove(f.m);this.fx.length=0
 }
 draw(sim,dt){
   const {p,foes,items}=sim,t=p.t;
   const {cam,scene,renderer}=this;
   const j=this.cfg.shake?p.shake:0;
   cam.fov=64+max(0,1.3-cam.aspect)*18+5*p.run-p.aim*20;
   cam.position.set(p.x,p.eye,p.z);
   cam.rotation.set(p.pitch+.013*j*sin(128*t),-p.yaw+.01*j*cos(145*t),j*.02*sin(56*t),'YXZ');
   cam.updateProjectionMatrix();cam.updateMatrixWorld();
   if(this.compat){this.world.update(t,dt);this.compat.draw(p,foes,items,[],cam);return}
   this.sky.position.copy(cam.position);
   this.world.update(t,dt);this.exit.visible=p.evac;
   for(const [a,model] of this.actors)if(!foes.includes(a)){scene.remove(model.root);this.actors.delete(a)}
   for(const a of foes){
     let model=this.actors.get(a);
     if(!model){model=createMutant(a.type,a.id*733+13);this.actors.set(a,model);scene.add(model.root)}
     model.root.position.set(a.x,0,a.z);model.root.rotation.y=a.yaw;
     model.animate(t,a.speed,a.attack,a.hurt,min(1,a.death))
   }
   for(let i=0;i<items.length;i++){
     const {m,top}=this.items[i],a=items[i];m.visible=a.cool<=0;
     if(m.visible){m.position.set(a.x,0,a.z);top.position.y=1.08+sin(t*2.7+i)*.087;top.quaternion.copy(cam.quaternion)}
   }
   this.shock.visible=p.pulse>0;
   if(p.pulse>.96)this.shock.position.set(p.x,.44,p.z);
   this.shock.scale.setScalar(.5+(1-p.pulse)*10.5);this.shock.material.opacity=p.pulse*.85;
   const ash=this.ash.geometry.attributes.position;
   for(let i=0;i<ash.count;i++){
     let x=ash.getX(i)+dt*(.25+.05*(i%15)),y=ash.getY(i)+dt*(.24+sin(t+i)*.33);
     ash.setX(i,x>20?-20:x);ash.setY(i,y>9?.03:y)
   }
   ash.needsUpdate=true;
   for(let i=this.fx.length-1;i>=0;i--){
     const f=this.fx[i];f.t-=dt;
     if(f.t<=0){scene.remove(f.m);this.fx.splice(i,1);continue}
     f.m.position.x+=dt*f.vx;f.m.position.z+=dt*f.vz;f.m.position.y+=dt*f.vy;f.vy-=dt*10;
     f.m.scale.setScalar(min(1,f.t*6));f.m.rotateX(dt*10)
   }
   renderer.clear();renderer.render(scene,cam);renderer.clearDepth();
   this.view.draw(renderer,{aspect:cam.aspect,t,dt,move:p.move,run:p.run,bob:p.bob,aim:p.aim,recoil:p.recoil,flash:p.flash,reload:p.reload,swap:p.swap,
     slot:p.slot,ammo:p.ammo[p.slot],capacity:AshRun.spec[p.slot].cap,dx:sim.dx,dy:sim.dy})
 }
}
window.BattleRenderer=Render;
})();
