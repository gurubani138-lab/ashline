/* ASHLINE — animated first-person props and hands. */
(() => {
'use strict';
window.makeView = function () {
  const T = THREE, V = T.Vector3, pi=Math.PI, sin=Math.sin, cos=Math.cos;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(59,1,.012,8);
  const lerp=(a,b,t)=>a+(b-a)*t, clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  let seed=12069;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function texture(w,h,fn) {
    const c=document.createElement('canvas'); c.width=w; c.height=h;
    fn(c.getContext('2d'),w,h);
    const map=new T.CanvasTexture(c); map.colorSpace=T.SRGBColorSpace;
    return map;
  }
  function surface(woven) {
    const map=texture(512,512,(c,w,h)=>{
      const data=c.createImageData(w,h), pix=data.data;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
        let i=(y*w+x)*4;
        let v=224+(rand()-.5)*50+6*sin(x*.97+y*2)+5*sin(x*.23+y*.07);
        if(woven) v+=((x+y*2)%7<3?-24:15)+(((x-y)%6<2)?-20:0);
        else v+=rand()>.99?-60:0;
        pix[i]=pix[i+1]=pix[i+2]=v; pix[i+3]=255;
      }
      c.putImageData(data,0,0);
      for(let i=0;i<120;i++){
        let x=rand()*512,y=rand()*512,r=12+rand()*48;
        let g=c.createRadialGradient(x,y,0,x,y,r);
        g.addColorStop(0,'rgba(28,21,12,'+rand()*.28+')'); g.addColorStop(1,'rgba(20,18,14,0)');
        c.fillStyle=g; c.fillRect(x-r,y-r,r*2,r*2);
      }
      for(let i=0;i<850;i++){
        c.strokeStyle=rand()<.46?'rgba(255,248,228,.8)':'rgba(58,50,42,.6)';
        let x=rand()*512,y=rand()*512,d=rand()**4;
        c.lineWidth=.35+rand()*1.35;
        c.beginPath();c.moveTo(x,y);c.lineTo(x+d*46+2,y+(rand()-.4)*27*d);c.stroke();
      }
    });
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=2;
    return map;
  }
  const metal=new T.MeshPhongMaterial({map:surface(false),vertexColors:true,specular:0x767168,shininess:34});
  const cloth=new T.MeshPhongMaterial({map:surface(true),vertexColors:true,specular:0x383431,shininess:13});
  const glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const flashMap=texture(256,256,(c,w,h)=>{
    let g=c.createRadialGradient(128,128,1,128,128,128);
    for(let [t,v] of [[0,1],[.095,.94],[.2,.48],[.49,.12],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+v+')');
    c.fillStyle=g; c.fillRect(0,0,w,h);
  });
  const starMap=texture(512,512,(c,w,h)=>{
    c.translate(256,256);
    let g=c.createRadialGradient(0,0,0,0,0,246);
    for(let [t,v] of [[0,1],[.14,1],[.33,.46],[.86,.11],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+v+')');
    c.fillStyle=g;
    for(let i=0;i<22;i++){
      c.rotate((1+rand())*.83);
      const len=87+rand()*171, wid=4+rand()**2*26;
      c.beginPath(); c.moveTo(-18,-wid); c.lineTo(len*.4,-wid*.285); c.lineTo(len,0);
      c.lineTo(len*.45,wid*.38); c.lineTo(-18,wid); c.fill();
    }
  });
  function halo(parent,color,w,h,x,y,z,map=flashMap){
    let m=new T.SpriteMaterial({map,color,transparent:true,opacity:.65,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
    let s=new T.Sprite(m);s.position.set(x,y,z);s.scale.set(w,h,1);parent.add(s);return s;
  }
  const black=0x15181b, jet=0x24292e, carbon=0x363c41, gun=0x52585b,
    panel=0x646357, edge=0x858881, light=0xc7bda3, ivory=0xf1e5bf, leather=0x353237;
  const n=new V(0,1,0);
  function group(parent,x=0,y=0,z=0,a=0,b=0,c=0){
    const root=new T.Group();root.position.set(x,y,z);root.rotation.set(a,b,c);parent.add(root);return root;
  }
  const unitSphere=new T.SphereGeometry(1,12,8);
  // Assemble individual bevels, inlays and stitched fabric into a few material batches.
  function assembly(parent) {
    const bins=new Map();
    function emit(geo,col,mt,x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
      if(!bins.has(mt))bins.set(mt,{pos:[],norm:[],uv:[],rgb:[]});
      const data=bins.get(mt), color=new T.Color(col), offset=rand(),v=new V(),normal=new V();
      const q=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
      const vs=geo.attributes.position, ns=geo.attributes.normal, cs=geo.attributes.color;
      const ii=geo.index, count=ii?ii.count:vs.count;
      for(let i=0;i<count;i++) {
        const j=ii?ii.getX(i):i;
        v.fromBufferAttribute(vs,j);v.set(v.x*sx,v.y*sy,v.z*sz);
        normal.fromBufferAttribute(ns,j);normal.set(normal.x/sx,normal.y/sy,normal.z/sz).normalize();
        const orient=Math.max(Math.abs(normal.x),Math.abs(normal.y),Math.abs(normal.z));
        const scale=mt===cloth?6:3.9;
        data.uv.push((Math.abs(normal.x)===orient?v.z:v.x)*scale+offset,(Math.abs(normal.y)===orient?v.z:v.y)*scale);
        v.applyQuaternion(q); normal.applyQuaternion(q);
        data.pos.push(v.x+x,v.y+y,v.z+z);
        data.norm.push(normal.x,normal.y,normal.z);
        const gain=cs?cs.getX(j):1;
        data.rgb.push(color.r*gain,color.g*gain,color.b*gain);
      }
    }
    function solid(x,y,z,w,h,d,col,cut=.003,rx=0,ry=0,rz=0,mt=metal) {
      const bevel=Math.min(.0023,cut*.56,w*.12,h*.12,d*.16),a=w*.5,b=h*.5,c=d*.5;
      if(cut<=0 || bevel<.00012){emit(unitBox,col,mt,x,y,z,rx,ry,rz,w,h,d);return;}
      const geo=new T.BufferGeometry(),v=[],gain=[];
      function ring(z,inset) {
        let W=a-inset,H=b-inset,k=Math.min(cut-inset*.4,W*.84,H*.84);
        return [[-W+k,-H,z],[W-k,-H,z],[W,-H+k,z],[W,H-k,z],[W-k,H,z],[-W+k,H,z],[-W,H-k,z],[-W,-H+k,z]];
      }
      function tri(p,q,r,t) {v.push(...p,...q,...r);gain.push(t,t,t,t,t,t,t,t,t);}
      let rings=[ring(-c,bevel),ring(-c+bevel,0),ring(c-bevel,0),ring(c,bevel)];
      for(let i=0;i<8;i++){
        let j=(i+1)%8;
        for(let k=0;k<3;k++) {
          const lo=rings[k],hi=rings[k+1],gain=k===1?(i%2?1.3:1):1.85;
          tri(lo[i],lo[j],hi[j],gain);tri(lo[i],hi[j],hi[i],gain);
        }
        tri([0,0,-c],rings[0][j],rings[0][i],1);
        tri([0,0,c],rings[3][i],rings[3][j],1);
      }
      geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('color',new T.Float32BufferAttribute(gain,3));geo.computeVertexNormals();
      emit(geo,col,mt,x,y,z,rx,ry,rz);
    }
    function tube(x,y,z,r,len,col,axis='x',segs=12,mt=metal,r2=r) {
      const geo=new T.CylinderGeometry(r,r2,len,segs,1);
      emit(geo,col,mt,x,y,z,axis==='z'?pi/2:0,0,axis==='x'?-pi/2:0);
    }
    function oval(x,y,z,w,h,d,col,rx=0,ry=0,rz=0,mt=cloth) {
      emit(unitSphere,col,mt,x,y,z,rx,ry,rz,w*.5,h*.5,d*.5);
    }
    function line(points,r,col,mt=metal) {
      const curve=new T.CatmullRomCurve3(points.map(v=>new V(...v)));
      emit(new T.TubeGeometry(curve,Math.max(4,points.length*2),r,7,false),col,mt,0,0,0);
    }
    function flush(){
      for(let [mat,d] of bins){
        let g=new T.BufferGeometry();
        for(const [a,v,k] of [['position',d.pos,3],['normal',d.norm,3],['color',d.rgb,3],['uv',d.uv,2]])g.setAttribute(a,new T.Float32BufferAttribute(v,k));
        parent.add(new T.Mesh(g,mat));
      }bins.clear();
    }
    return {solid,tube,oval,line,flush,emit};
  }
  const unitBox=new T.BoxGeometry(1,1,1);
  function flat(parent,map,x,y,z,w,h,rx=0,ry=0,rz=0,lit=false){
    const ctor=lit?T.MeshBasicMaterial:T.MeshPhongMaterial;
    const m=new ctor({map,transparent:true,depthWrite:false,toneMapped:false});
    let mesh=new T.Mesh(new T.PlaneGeometry(w,h),m);
    mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz,'YXZ');parent.add(mesh);return mesh;
  }
  function addGloves(root,wide){
    const parent=group(root), arm=assembly(parent);
    const {solid:B,oval:O,line:L,tube:C}=arm;
    const delta=wide?-.015:0;
    // Flexible gauntlet, raised wrist bands and tightly ribbed sleeve.
    const base=new V(-.104+delta,-.091,-.166);
    const tail=new V(-.393,-.323,.133);
    const q=new T.Quaternion().setFromUnitVectors(n,tail.clone().sub(base).normalize());
    const rotation=new T.Euler().setFromQuaternion(q,'YXZ');
    let slices=[[0,.041,jet],[.035,.051,leather],[.081,.056,carbon],[.091,.058,black],
      [.103,.057,gun],[.112,.058,jet],[.148,.062,black],[.157,.063,carbon],
      [.164,.068,0x58483a],[.183,.078,0x806045],[.194,.077,0x423e3a],[.212,.075,0x544e3f],
      [.229,.082,0x675845],[.245,.079,0x3d3b32],[.255,.082,0xb44d27],[.313,.085,0xdc5926],
      [.327,.082,0x4b453a],[.353,.087,0x5e5443],[.391,.08,0x433d36],[.43,.089,0x62594b],[.53,.093,0x524737]];
    for(let i=1;i<slices.length;i++){
      let [at,w,col]=slices[i], [prev,pw]=slices[i-1],mid=(prev+at)*.5;
      let v=base.clone().lerp(tail,mid/tail.distanceTo(base));
      const geo=new T.CylinderGeometry(w,pw,at-prev+.0018,14,2);
      const p=geo.attributes.position;
      for(let k=0;k<p.count;k++){
        let x=p.getX(k),y=p.getY(k),z=p.getZ(k);
        let drift=mid>.158?.0025*sin((Math.atan2(z,x)+mid)*6):0;
        p.setXYZ(k,x,y*.999+drift,z+drift);
      }
      geo.computeVertexNormals();
      arm.emit(geo,col,cloth,v.x,v.y,v.z,rotation.x,rotation.y,rotation.z);
    }
    O(-.063+delta,-.08,-.227,.126,.105,.176,jet,-.16,.24,.07);
    O(-.087+delta,-.063,-.213,.069,.088,.119,leather,-.33,-.15,.1);
    // Curled fingers with worn segmented pads and pale double seams.
    for(let i=0;i<4;i++){
      let z=-.281+i*.031,x=-.063+delta+.002*i,y=-.043-.003*i;
      O(x,y,z,.056,.087,.039,jet,.05,0,-.18);
      O(x+.023,y+.031,z,.075,.036,.035,carbon,.04,.03,-.35);
      O(x-.012,y-.006,z,.047,.058,.032,carbon,.11,.11,-.23);
      B(x-.033,y+.0005,z,.009,.027,.023,jet,.004,.02,0,-.13,cloth);
      B(x-.039,y+.001,z,.003,.006,.018,0x797066,.001,.09,0,-.12,cloth);
      L([[x-.022,y+.012,z-.01],[x-.025,y+.016,z],[x-.021,y+.014,z+.011]],.00115,0x978977,cloth);
    }
    O(-.092+delta,-.036,-.188,.06,.065,.114,leather,.35,-.12,-.19);
    O(-.081+delta,-.012,-.239,.05,.051,.103,carbon,.23,-.24,.1);
    O(-.094+delta,-.002,-.239,.031,.035,.081,jet,.23,-.24,.1);
    L([[-.122+delta,-.031,-.18],[-.116+delta,-.004,-.205],[-.112+delta,.005,-.233],[-.095+delta,.012,-.266]],.0018,0x776e5d,cloth);
    for(let i=0;i<3;i++)B(-.139+delta-i*.009,-.068-i*.007,-.087+i*.011,.072,.01,.009,i===1?0xe3732a:jet,.002,.18,-.62,.22,cloth);
    // Other arm is revealed by the upward tilt during a charge cycle.
    O(.043,-.116,.146,.139,.131,.157,leather,-.16,-.28,.13);
    O(.093,-.157,.236,.154,.153,.273,jet,.43,.58,.24);
    for(let i=0;i<4;i++) O(-.01,-.077-i*.026,.086,.108,.041,.054,carbon,.05,.09,.03);
    arm.flush();
    return parent;
  }
  function counter(root,wide,paint,accent) {
    const cradle=group(root,-.002,.061,.179,-.33,-.125);
    const a=assembly(cradle),B=a.solid;
    B(0,0,-.012,.122,.08,.029,gun,.013);
    B(0,0,.002,.112,.069,.01,black,.008);
    B(0,0,.006,.099,.059,.004,jet,.004);
    for(const s of [-1,1]){
      B(.057*s,0,-.005,.009,.055,.023,paint,.003);
      for(const t of [-1,1]) {
        a.tube(s*.052,t*.022,.008,.0036,.003,edge,'z',8);
        a.tube(s*.052,t*.022,.009,.0017,.002,black,'z',6);
      }
      B(.038*s,.036,-.005,.024,.0035,.01,accent,.001,0,0,0,glow);
    }
    a.flush();
    let ctx, prev='';
    const map=texture(256,144,c=>{ctx=c;});
    flat(cradle,map,0,0,.0085,.094,.053,0,0,0,true);
    return (ammo,capacity,reload,dim)=>{
      let count=Math.max(0,Math.round(ammo)), pct=reload>0?clamp(reload*1.28):count/(capacity||1);
      const sig=count+'/'+Math.round(pct*10)+'/'+(reload>0)+'/'+dim;
      if(sig===prev)return;prev=sig;
      let color=pct<.25&&!reload?'#ff512c':wide?'#63faff':'#ffad4b';
      ctx.fillStyle='#090f13';ctx.fillRect(0,0,256,144);
      ctx.strokeStyle='#293537';ctx.lineWidth=2;ctx.strokeRect(1,1,254,142);
      if(dim){
        ctx.fillStyle='#222b2d';
        for(let i=0;i<8;i++)ctx.fillRect(9,5+i*17,238,7);
        ctx.fillStyle=color;
        ctx.globalAlpha=.55;
        for(let i=0;i<3;i++)ctx.fillRect(12+i*21,11,15,6);
        ctx.globalAlpha=1;
        map.needsUpdate=true;return;
      }
      ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=10;
      ctx.font='900 116px Arial, sans-serif';ctx.textAlign='left';
      ctx.fillText(String(count).padStart(2,'0'),10,103);
      ctx.shadowBlur=0;ctx.fillStyle='#b0aea5';ctx.font='bold 29px monospace';
      ctx.fillText(wide?'AX-8':'AX-32',150,44);
      ctx.fillStyle=color;ctx.font='bold 36px monospace';
      ctx.fillText(reload>0?'...':wide?'PUL':'ARC',152,95);
      for(let i=0;i<10;i++){
        ctx.fillStyle=i<Math.round(pct*10)?color:'#223138';ctx.fillRect(12+i*23.5,116,19,15);
      }
      ctx.fillStyle='rgba(4,12,20,.13)';for(let i=0;i<144;i+=4)ctx.fillRect(0,i,256,1);
      map.needsUpdate=true;
    };
  }
  function build(wide) {
    const root=group(scene),hull=group(root),body=assembly(hull);
    const {solid:B,tube:C,line:L}=body;
    const paint=wide?0xbdbba0:0xe66527,trim=wide?0x387a86:0x993617;
    const hot=wide?0x45efff:0xff8526, pale=wide?0xc3ffff:0xffe096, oxide=wide?0x2c6367:0x9e4b24;
    const lit=(x,y,z,w,h,d,col=hot,rx=0,ry=0,rz=0)=>B(x,y,z,w,h,d,col,0,rx,ry,rz,glow);
    const length=wide?.421:.553;
    // Armored pressure case and segmented ceramic spine.
    B(0,-.004,-.047,.123,.122,.423,jet,.021);
    B(0,-.061,.033,.099,.065,.22,gun,.014);
    B(0,-.084,.131,.091,.15,.119,carbon,.018,-.3);
    B(0,.017,.113,.119,.117,.067,carbon,.021);
    B(0,.017,.153,.112,.116,.04,jet,.018);
    B(0,-.032,.179,.096,.094,.024,gun,.011);
    B(0,-.029,.192,.073,.069,.009,black,.009);
    B(0,-.029,.196,.059,.059,.006,carbon,.005);
    for(let i=0;i<4;i++) B(0,-.047+i*.011,.199,.048,.006,.004,jet,.001);
    for(let s of [-1,1]){
      B(.042*s,-.03,.187,.008,.063,.012,paint,.002);
      C(.036*s,-.069,.19,.004,.006,black,'z',8);
    }
    B(0,.055,-.04,.101,.051,.284,gun,.009);
    B(0,.075,-.051,.084,.027,.314,jet,.006);
    B(0,.085,-.031,.052,.012,.28,black,.004);
    B(0,.086,.077,.1,.011,.022,paint,.003);
    B(0,.09,.059,.054,.005,.006,black,.001);
    for(let i=0;i<3;i++)lit((i-1)*.013,.0926,.062,.007,.002,.011,i===1?pale:hot);
    for(let i=0;i<6;i++)B(0,.089,-.22+i*.02,.077,.011,.015,i%3?gun:edge,.003);
    B(0,-.004,-.246,wide?.162:.117,.14,.192,gun,.022);
    B(0,-.048,-.23,.093,.08,.17,black,.014);
    B(0,.032,-.265,wide?.147:.107,.092,.118,trim,.018);
    B(0,.059,-.269,wide?.144:.111,.047,.113,paint,.013);
    B(0,.079,-.271,.06,.015,.087,black,.003);
    for(let i=0;i<4;i++)B(0,.086,-.303+i*.022,.046,.006,.01,carbon,.002);
    for(let s of [-1,1]){
      // Layered composite armor, exposed energy channels and ventilation fins.
      B(.06*s,-.002,-.004,.021,.091,.257,carbon,.006);
      B(.068*s,.014,-.007,.014,.067,.214,paint,.006);
      B(.071*s,-.014,.008,.015,.042,.199,trim,.006);
      B(.074*s,-.009,-.004,.014,.018,.183,black,.004);
      lit(.0813*s,-.008,-.014,.002,.004,.152,hot);
      B(.075*s,.018,.069,.01,.038,.075,gun,.004);
      B(.074*s,.033,-.054,.01,.035,.124,jet,.004);
      B(.073*s,-.022,-.117,.011,.074,.021,gun,.004,.1);
      B(.078*s,.01,-.094,.012,.073,.013,edge,.003,.1);
      B(.072*s,.01,.117,.024,.098,.047,gun,.008);
      B(.078*s,.013,.117,.019,.076,.036,jet,.006);
      B(.076*s,.047,.111,.016,.02,.061,edge,.003);
      B(.06*s,.051,-.015,.024,.023,.22,gun,.004,0,0,s*-.51);
      B(.055*s,.066,.026,.017,.014,.162,paint,.003,0,0,s*-.51);
      B(.034*s,.08,-.054,.007,.008,.267,edge,.002);
      lit(.034*s,.0842,.018,.003,.001,.096,pale);
      for(let i=0;i<6;i++) {
        B(.08*s,.033,-.078+i*.012,.003,.023,.007,black,.001,-.34);
        B(.081*s,.032,-.074+i*.012,.003,.021,.002,gun,.0006,-.34);
      }
      for(let i=0;i<4;i++) {
        B(.059*s,.065,-.02+i*.009,.021,.002,.004,black,0,0,.35,s*-.53);
      }
      for(let [y,z] of [[.028,.046],[.022,.091],[-.017,.114],[-.016,-.113],[.04,-.106]]){
        C(.081*s,y,z,.0068,.009,jet,'x',12);
        C(.086*s,y,z,.0055,.003,edge,'x',8);
        C(.0875*s,y,z,.0028,.001,black,'x',6);
      }
      for(let i=0;i<2;i++)C(.043*s,.068,-.17+i*.03,.005,.022,carbon,'y',8);
      L([[.059*s,.033,.143],[.082*s,.043,.126],[.092*s,.044,.086],[.093*s,.007,.052],[.082*s,-.017,.004]],.006,jet);
      L([[.063*s,.029,.144],[.087*s,.023,.126],[.091*s,.019,.102],[.091*s,-.012,.055],[.078*s,-.035,.047]],.0034,oxide);
      B((wide?.087:.062)*s,.041,-.228,.024,.053,.125,paint,.006);
      B((wide?.096:.073)*s,.045,-.225,.009,.027,.113,jet,.004);
      for(let i=0;i<5;i++)lit((wide?.101:.0778)*s,.044,-.263+i*.019,.002,.015,.004,i===4?hot:pale,.19);
    }
    if(!wide) {
      // Copper induction lattice with a bright core and chipped black heat guards.
      C(0,.009,-.408,.037,.176,jet,'z',12);
      C(0,.009,-.412,.04,.18,hot,'z',12,glow);
      for(let i=0;i<6;i++){
        C(0,.009,-.346-i*.023,.051,.014,i%3?carbon:gun,'z',12);
        C(0,.009,-.349-i*.023,.052,.003,i===2?paint:edge,'z',12);
      }
      for(let s of [-1,1]){
        B(.047*s,.008,-.393,.022,.043,.151,gun,.006);
        B(.056*s,.008,-.394,.008,.035,.139,jet,.003);
        lit(.0602*s,.008,-.394,.001,.008,.112);
        B(.025*s,.052,-.392,.022,.014,.144,carbon,.003);
      }
      C(0,.009,-.512,.049,.072,gun,'z',10);
      C(0,.009,-.48,.056,.013,paint,'z',10);
      C(0,.009,-.494,.051,.009,black,'z',10);
      C(0,.009,-.512,.054,.019,jet,'z',10);
      C(0,.009,-.528,.05,.007,hot,'z',10,glow);
      C(0,.009,-.541,.053,.018,carbon,'z',10);
      B(0,.058,-.497,.037,.028,.053,jet,.004);
      B(0,.071,-.49,.011,.011,.027,edge,.002);
      lit(0,.073,-.478,.004,.007,.006);
    } else {
      // Paired broad ceramic pods and high-voltage cooling vanes.
      B(0,.015,-.368,.195,.136,.093,carbon,.028);
      B(0,.015,-.389,.202,.142,.032,gun,.026);
      B(0,.016,-.407,.187,.118,.028,black,.024);
      B(0,.091,-.358,.104,.021,.07,paint,.006);
      for(let s of [-1,1]){
        B(.089*s,.017,-.299,.052,.115,.144,carbon,.015);
        B(.103*s,.02,-.298,.037,.106,.132,paint,.014);
        B(.114*s,.018,-.311,.017,.084,.083,jet,.007);
        C(.121*s,.014,-.31,.034,.018,gun,'x',12);
        C(.132*s,.014,-.31,.027,.014,hot,'x',12,glow);
        C(.138*s,.014,-.31,.021,.009,black,'x',12);
        C(.143*s,.014,-.31,.013,.006,gun,'x',6);
        for(let i=0;i<4;i++)B(.075*s,.076,-.337+i*.024,.06,.018,.013,i===2?trim:gun,.004);
        lit(.082*s,.064,-.36,.032,.008,.11);
        B(.093*s,.016,-.248,.053,.105,.018,jet,.011);
        C(.099*s,.036,.008,.047,.231,jet,'z',12);
        C(.099*s,.036,.014,.041,.245,gun,'z',12);
        C(.099*s,.036,.012,.038,.259,paint,'z',12);
        C(.099*s,.036,.014,.031,.269,hot,'z',12,glow);
        C(.099*s,.036,.016,.024,.27,jet,'z',12);
        C(.099*s,.036,.018,.009,.272,pale,'z',12,glow);
        C(.099*s,.036,-.014,.049,.118,hot,'z',12,glow);
        for(let i=0;i<6;i++)C(.099*s,.036,-.073+i*.023,.051,.016,i%2?gun:carbon,'z',12);
        B(.099*s,.078,-.015,.049,.024,.221,paint,.008);
        for(let i=0;i<4;i++) B(.099*s,.09,.019+i*.016,.041,.003,.01,jet,0,0,.17*s);
        lit(.099*s,.09,-.056,.011,.003,.065,pale);
        B(.138*s,.041,-.005,.022,.021,.208,trim,.005);
      }
      for(let i=0;i<3;i++)lit((i-1)*.02,.102,-.357,.01,.003,.039);
    }
    // Raised open frame. Free space through its center remains aligned with the HUD.
    const sightY=.139, half=wide?.054:.047;
    B(0,.087,-.037,.119,.027,.073,black,.007);
    B(0,.096,-.035,.123,.019,.061,gun,.007);
    B(0,.101,-.03,.103,.013,.054,jet,.005);
    for(let s of [-1,1]){
      B(s*half,sightY,-.038,.015,.078,.046,jet,.005);
      B(s*(half+.002),sightY,-.038,.018,.074,.036,gun,.005);
      B(s*(half+.007),sightY-.008,-.037,.012,.051,.05,carbon,.004);
      if(!wide){
      B(s*(half-.009),sightY+.034,-.038,.016,.038,.044,jet,.004,0,0,s*.78);
      B(s*(half-.007),sightY+.035,-.037,.014,.04,.038,gun,.005,0,0,s*.78);
      } else {
        B(s*half,sightY+.036,-.037,.024,.011,.045,paint,.003);
        lit(s*half,sightY+.041,-.037,.008,.004,.032);
        lit(s*half,sightY+.018,-.013,.003,.024,.003);
      }
      B(s*(half+.006),sightY+.007,-.013,.011,.016,.006,paint,.002);
      lit(s*(half-.002),sightY,-.014,.006,.003,.003,pale);
      B(s*.038,.099,-.009,.011,.011,.008,paint,.002);
      C(s*.039,.094,-.002,.005,.006,gun,'z',8);
      C(s*.039,.094,.001,.002,.002,black,'z',6);
      if(s<0){
        C(s*(half+.011),sightY-.013,-.042,.017,.025,black,'x',10);
        C(s*(half+.022),sightY-.013,-.042,.014,.009,edge,'x',10);
        C(s*(half+.027),sightY-.013,-.042,.011,.004,jet,'x',10);
      }
    }
    if(!wide) B(0,sightY+.045,-.038,(half-.014)*2,.013,.044,carbon,.004);
    if(!wide) B(0,sightY+.051,-.037,(half-.018)*2,.005,.033,paint,.002);
    B(0,.104,-.006,.043,.012,.016,black,.002);
    lit(0,.106,.002,.015,.003,.002,pale);
    body.flush();
    // Stencilled serial plate.
    const serial=texture(512,128,(c)=>{
      c.fillStyle='#e9d9b5';c.font='900 78px sans-serif';c.fillText(wide?'SCAT / 08':'ARC / 32',6,75);
      for(let i=0;i<62;i++)c.fillRect(11+i*7,87,2+rand()*3,23);
      c.globalCompositeOperation='destination-out';
      for(let i=0;i<350;i++)c.fillRect(rand()*512,rand()*128,rand()*6,rand()*5);
    });
    if(!wide) flat(hull,serial,-.076,.015,-.033,.066,.016,0,-pi/2);
    const hand=addGloves(root,wide),refresh=counter(hull,wide,paint,hot);
    const flareGroup=group(hull,0,.014,-length-.014);
    const flare=halo(flareGroup,hot,.49,.49,0,0,0);
    const star=halo(flareGroup,pale,.36,.36,0,0,0,starMap);
    const jetFlare=halo(flareGroup,hot,.34,.34,0,0,-.168,starMap);
    const bulb=halo(flareGroup,0xffffe5,.18,.18,0,0,-.02);
    for(const sprite of [flare,star,bulb])sprite.material.depthTest=false;
    const backlight=halo(hull,hot,.151,.108,-(wide?.104:.078),.04,-.232);
    return {root,hull,hand,refresh,flareGroup,flare,star,jetFlare,bulb,backlight,hot,length};
  }
  const models=[build(false),build(true)];
  function sun(col,power,x,y,z) {
    const light=new T.DirectionalLight(col,power);
    light.position.set(x,y,z);scene.add(light);
  }
  scene.add(new T.HemisphereLight(0xeef4ff,0xb9805c,1.06));
  sun(0xffb066,2.45,-3,4,-8);
  sun(0x9fbbd5,1.15,-4,2,4);
  sun(0xffdeb5,1.6,8,2,-2);
  const kickLight=new T.PointLight(0xff9039,0,1.1,1.3);
  scene.add(kickLight);
  let sx=0,sy=0;
  function draw(renderer,params) {
    const {aspect=1.77,t=0,dt=.016,move=0,run=0,bob=0,aim=0,recoil=0,flash=0,reload=0,
      swap=0,slot=0,ammo=0,dx=0,dy=0}=params;
    const i=slot===1?1:0, model=models[i],root=model.root;
    root.visible=true;models[1-i].root.visible=false;
    if(camera.aspect!==aspect){
      camera.aspect=aspect;
      camera.fov=59+clamp((1.28-aspect)*1.2)*13;
      camera.updateProjectionMatrix();
    }
    const fit=clamp((aspect-.52)/.9),ads=smooth(aim),idle=1-ads;
    const kick=clamp(recoil)*(i?1.4:1), f=clamp(flash);
    const response=1-Math.exp(-14*Math.max(.001,dt));
    sx=lerp(sx,Math.min(1,Math.max(-1,dx)),response);
    sy=lerp(sy,Math.min(1,Math.max(-1,dy)),response);
    const rush=run*idle, swing=move*(1+rush*.46)*(.25+.75*idle);
    const tilt=smooth(reload/.24)*(1-smooth((reload-.69)/.31));
    const pulse=sin(pi*clamp((reload-.24)/.37));
    const seal=sin(pi*clamp((reload-.63)/.17));
    const dip=smooth(swap);
    const strideX=sin(bob)*swing,strideY=cos(bob*2)*swing;
    const hip=lerp(.108,.214,fit), rise=lerp(.246,.220,fit);
    root.position.set(
      hip*idle+(.0035*sin(t*1.47)+.011*strideX-.016*sx)*idle-.071*tilt-.022*rush+.003*kick,
      -lerp(rise,.139,ads)+(.0043*sin(2.15*t)+.008*strideY+.011*sy)*idle-.043*rush-.036*tilt+.01*seal-.31*dip+.007*kick,
      -.569-.058*ads+.025*strideY*.23+.045*kick-.092*tilt-.04*(1-fit)+.1*dip
    );
    root.rotation.set(
      .126*idle+.06*kick*(.3+.7*idle)+.016*sy*idle-.122*rush+.27*tilt-.064*seal-.49*dip,
      lerp(.089,.227,fit)*idle+.018*sx*idle+.012*strideX*idle+.205*rush-.151*tilt-.041*pulse,
      -.041*idle-.029*strideX*idle-.022*kick-.18*rush-.65*tilt+.069*seal-.38*dip,'YXZ'
    );
    model.hull.position.z=.014*kick+.011*seal;
    model.hand.position.set(-.034*pulse,.053*pulse-.04*seal,.143*pulse+.009*kick);
    model.hand.rotation.set(.15*pulse,-.15*pulse,-.09*tilt);
    model.refresh(ammo,params.capacity||(i?8:32),reload,aspect<1.98&&aim<.42&&reload<.08);
    model.backlight.material.opacity=.21+.05*sin(t*4)+.55*pulse;
    model.flareGroup.visible=f>.006;
    kickLight.intensity=.85*f+.085*seal;
    if(f>.006||seal>.001){
      kickLight.color.setHex(model.hot);
      kickLight.position.set(-.08,.147,-model.length-.02).applyEuler(root.rotation).add(root.position);
    }
    if(f>.006) {
      const scale=(.73+f*.34)*(i?1.53:1)*(1-.36*ads);
      model.flareGroup.scale.setScalar(scale);
      model.flare.material.opacity=(.83-.55*ads)*f;
      model.star.material.opacity=(1-.61*ads)*f;
      model.star.material.rotation=Math.floor(t*34)*2.4;
      model.jetFlare.material.opacity=.95*f;
      model.jetFlare.material.rotation=-t*8;
      model.bulb.material.opacity=(1-.65*ads)*f;
    }
    renderer.render(scene,camera);
  }
  return {draw};
};
})();
