/* CPU renderer for browsers without WebGL. Geometry, materials and animations
   are shared with the main renderer. The backing resolution stays bounded. */
window.createCompat=function createCompat(canvas,boxes,skyImage,scene){
  'use strict';
  const T=THREE, out=canvas.getContext('2d',{alpha:false}), surface=document.createElement('canvas'),ctx=surface.getContext('2d');
  const {min,max,ceil,floor,abs,sin,cos,PI,sqrt}=Math;
  const world=scene&&scene.isScene?scene:new T.Scene(), local=!world.getObjectByName('I-07 : structure')?window.buildWorld(world):null;
  const staticParts=world.children.filter(m=>m.isMesh&&(/I-07|Weeds/.test(m.name)));
  const materialCache=new WeakMap(), actorCache=new WeakMap();
  let W,H,F,O,Y,depth,buffer,pixel,sky=skyImage,baseW=720,previous=0;
  const view=window.makeView(),model=new T.Matrix4(),boneMatrix=new T.Matrix4();
  const white={w:1,h:1,d:new Uint32Array([0xffffffff])},stage=document.createElement('canvas'),stageCtx=stage.getContext('2d',{willReadFrequently:true});
  function texture(map,road=false) {
    if(!map||!map.image||!map.image.width)return white;
    const old=materialCache.get(map);
    if(old&&old.version===map.version)return old;
    let im=map.image,w=im.width,h=im.height;
    if(im.data)return white;
    w=min(2048,2**Math.ceil(Math.log2(w)));h=min(2048,2**Math.ceil(Math.log2(h)));
    stage.width=w;stage.height=h;
    try {
      stageCtx.drawImage(im,0,0,w,h);
      const t={d:new Uint32Array(stageCtx.getImageData(0,0,w,h).data.buffer),w,h,version:map.version};
      if(road&&w>512&&h>512){
        // Limit shimmering at grazing angles with a short road mip chain.
        for(let i=1;i<=4;i++){
          stage.width=w>>i;stage.height=h>>i;
          stageCtx.imageSmoothingQuality='high';stageCtx.drawImage(im,0,0,w>>i,h>>i);
          t[i]=new Uint32Array(stageCtx.getImageData(0,0,w>>i,h>>i).data.buffer);
        }
      }
      materialCache.set(map,t);return t;
    } catch(_) {materialCache.set(map,white);return white}
  }
  /* Projective scan conversion. q is reciprocal eye distance, u and v
     are multiplied by q. Z testing includes the fence cutouts. */
  let data,mips,tw,th,mode,red,green,blue,fr,fg,fb;
  const near=.04;
  const vertex=()=>({a:0,b:0,z:0,u:0,v:0,x:0,y:0,q:0,U:0,V:0,clip:0});
  const p0=vertex(),p1=vertex(),p2=vertex(),cut0=vertex(),cut1=vertex();
  function project(p){
    const q=1/p.z;p.q=q;
    const x=O+p.a*q*F,y=Y-p.b*q*F;
    p.x=x;p.y=y;p.U=p.u*q;p.V=p.v*q;
    p.clip=(x<0?1:x>=W?2:0)|(y<0?4:y>=H?8:0);
    return p;
  }
  function set(p,positions,uv,i,m){
    const ii=i*3,x=positions[ii],y=positions[ii+1],z=positions[ii+2];
    p.z=-(m[2]*x+m[6]*y+m[10]*z+m[14]);
    p.a=m[0]*x+m[4]*y+m[8]*z+m[12];
    p.b=m[1]*x+m[5]*y+m[9]*z+m[13];
    p.u=uv?uv[i*2]*tw:0;p.v=uv?(1-uv[i*2+1])*th:0;
    if(p.z>=near)project(p);else p.clip=16;
  }
  function cut(a,b,c){
    let t=(near-a.z)/(b.z-a.z);
    c.a=a.a+(b.a-a.a)*t;c.b=a.b+(b.b-a.b)*t;
    c.u=a.u+(b.u-a.u)*t;c.v=a.v+(b.v-a.v)*t;c.z=near;
    return project(c);
  }
  function raster(a,b,c){
    if(a.clip&b.clip&c.clip)return;
    let tmp;
    if(a.y>b.y){tmp=a;a=b;b=tmp}
    if(a.y>c.y){tmp=a;a=c;c=tmp}
    if(b.y>c.y){tmp=b;b=c;c=tmp}
    const ya=max(ceil(a.y),0),yc=min(ceil(c.y),H);
    if(ya>=yc)return;
    const x1=b.x-a.x,x2=c.x-a.x,y1=b.y-a.y,y2=c.y-a.y;
    const area=x1*y2-x2*y1;
    if(abs(area)<.02)return;
    const inv=1/area,sx=x2/y2;
    const dq=((b.q-a.q)*y2-(c.q-a.q)*y1)*inv,
          du=((b.U-a.U)*y2-(c.U-a.U)*y1)*inv,
          dv=((b.V-a.V)*y2-(c.V-a.V)*y1)*inv;
    const qy=(c.q-a.q)/y2,uy=(c.U-a.U)/y2,vy=(c.V-a.V)/y2;
    let block=0xff000000|min(255,red*255+fr)|(min(255,green*255+fg)<<8)|(min(255,blue*255+fb)<<16);
    for(let part=0;part<2;part++) {
      const start=part?max(ya,ceil(b.y)):ya,end=part?yc:min(yc,ceil(b.y));
      if(end<=start)continue;
      let d=part?b:a,ex=part?(c.x-b.x)/(c.y-b.y):x1/y1;
      for(let y=start;y<end;y++){
        const off=y-a.y,mid=a.x+sx*off,side=d.x+ex*(y-d.y);
        const left=max(0,ceil(min(mid,side))),right=min(W,ceil(max(mid,side)));
        if(left>=right)continue;
        let q=a.q+qy*off+dq*(left-mid),u=a.U+uy*off+du*(left-mid),v=a.V+vy*off+dv*(left-mid);
        const end=y*W+right;
        if(mode===2){
          const dist=1/(q+.5*dq*(right-left)), lod=!mips[1]?0:dist<4?0:dist<7?1:dist<12?2:dist<20?3:4;
          const tex=lod?mips[lod]:data,dx=tw>>lod,dy=th>>lod;
          const fog=min(.77,dist*dist*.00043),keep=1-fog;
          for(let j=y*W+left;j<end;j++,q+=dq,u+=du,v+=dv){
            if(q<=depth[j])continue;
            const z=1/q,tx=(floor(u*z)>>lod)&(dx-1),ty=(floor(v*z)>>lod)&(dy-1);
            const val=tex[ty*dx+tx];
            depth[j]=q;
            pixel[j]=0xff000000|(keep*(val&255)+fog*186)|((keep*((val>>8)&255)+fog*112)<<8)|((keep*((val>>16)&255)+fog*75)<<16);
          }
        }else if(mode===1){
          for(let j=y*W+left;j<end;j++,q+=dq)if(q>depth[j]){depth[j]=q;pixel[j]=block}
        }else{
          for(let j=y*W+left;j<end;j++,q+=dq,u+=du,v+=dv){
            if(q<=depth[j])continue;
            const z=1/q,tx=(floor(u*z)&(tw-1)),ty=(floor(v*z)&(th-1));
            const val=data[ty*tw+tx];
            if(mode===5){
              const op=(val>>>24)/255;
              if(op<.04)continue;
              const v=pixel[j],d=1-op*.73;
              pixel[j]=0xff000000|((v&255)*d)|((((v>>>8)&255)*d)<<8)|((((v>>>16)&255)*d)<<16);
              continue;
            }
            if((val>>>24)<102)continue;
            depth[j]=q;
            pixel[j]=0xff000000|min(255,(val&255)*red+fr)|(min(255,((val>>8)&255)*green+fg)<<8)|(min(255,((val>>16)&255)*blue+fb)<<16);
          }
        }
      }
    }
  }
  function clip(a,b,c){
    if(a.z>=near){if(b.z<near){let t=a;a=b;b=c;c=t}else{let t=c;c=b;b=a;a=t}}
    if(b.z<near)raster(c,cut(a,c,cut0),cut(b,c,cut1));
    else if(c.z<near)raster(b,cut(a,b,cut0),cut(c,b,cut1));
    else{raster(b,c,cut(a,c,cut0));raster(b,cut0,cut(a,b,cut1))}
  }
  // Reject offscreen spatial batches before transforming individual vertices.
  const boundsCache=new WeakMap(),chunk=48;
  function batches(geo,pos,idx,count){
    if(boundsCache.has(geo))return boundsCache.get(geo);
    const array=new Float32Array(Math.ceil(count/chunk)*4);
    for(let i=0,j=0;i<count;i+=chunk,j+=4){
      let x=1e3,y=1e3,z=1e3,X=-1e3,Y=-1e3,Z=-1e3;
      for(let k=i;k<min(i+chunk,count);k++){
        let a=3*(idx?idx[k]:k);
        x=min(x,pos[a]);X=max(X,pos[a]);y=min(y,pos[a+1]);Y=max(Y,pos[a+1]);z=min(z,pos[a+2]);Z=max(Z,pos[a+2])
      }
      array[j]=(x+X)*.5;array[j+1]=(y+Y)*.5;array[j+2]=(z+Z)*.5;
      array[j+3]=.501*Math.hypot(x-X,y-Y,z-Z);
    }
    boundsCache.set(geo,array);return array;
  }
  function drawMesh(mesh,camera,kind=0,hurt=0) {
    const geo=mesh.geometry,attr=geo.attributes,pos=attr.position.array,uv=attr.uv?.array,col=attr.color?.array,norm=attr.normal?.array;
    const mat=mesh.material,tex=texture(mat.map,kind===2),idx=geo.index?.array;
    tw=tex.w;th=tex.h;data=tex.d;mips=tex;
    let M=model.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld).elements;
    let skin=mesh.isSkinnedMesh?attr.skinIndex.array:null,arr;
    if(skin){
      mesh.skeleton.update();arr=mesh.skeleton.boneMatrices;
    }
    const count=idx?idx.length:pos.length/3;
    let joint=-1;
    const bounds=!skin&&count>192?batches(geo,pos,idx,count):null,
      htan=O/F,vtan=Y/F,hsec=sqrt(1+htan*htan),vsec=sqrt(1+vtan*vtan);
    mode=kind===5?5:kind===2?2:tex===white?1:0;
    for(let i=0;i<count;i+=3) {
      if(bounds && i%chunk===0){
        const j=i/chunk*4,x=bounds[j],y=bounds[j+1],z=bounds[j+2],r=bounds[j+3];
        const D=-(M[2]*x+M[6]*y+M[10]*z+M[14]);
        if(D+r<near || abs(M[0]*x+M[4]*y+M[8]*z+M[12])>htan*D+r*hsec ||
           abs(M[1]*x+M[5]*y+M[9]*z+M[13])>vtan*D+r*vsec){
          i+=chunk-3;continue;
        }
      }
      const a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2,ii=3*a;
      if(skin&&joint!==skin[a*4]){
        joint=skin[a*4];
        M=model.multiplyMatrices(camera.matrixWorldInverse,boneMatrix.fromArray(arr,16*joint)).elements;
      }
      set(p0,pos,uv,a,M);set(p1,pos,uv,b,M);set(p2,pos,uv,c,M);
      if(p0.clip&p1.clip&p2.clip)continue;
      const partial=(p0.clip|p1.clip|p2.clip)&16;
      if(!partial&&kind>=3&&mat.side===T.FrontSide&&
          (p1.x-p0.x)*(p2.y-p0.y)>(p1.y-p0.y)*(p2.x-p0.x))continue;
      const z=(p0.z+p1.z+p2.z)/3, fog=kind===4?0:min(.8,.00042*z*z);
      fr=186*fog;fg=112*fog;fb=75*fog;
      if(kind===6&&hurt>0){fr+=156*hurt;fg+=53*hurt;fb+=13*hurt}
      let r=1,g=1,bv=1;
      if(col){r=col[ii];g=col[ii+1];bv=col[ii+2]}
      if(kind===0&&col){
        r=(r+col[b*3]+col[c*3])/3;
        g=(g+col[b*3+1]+col[c*3+1])/3;
        bv=(bv+col[b*3+2]+col[c*3+2])/3;
      }
      if(kind===3&&r>1.5){r=1.5;g*=1.4;bv*=1.4}
      else if(kind>=3&&norm&&!mat.isMeshBasicMaterial){
        let nx=norm[ii],ny=norm[ii+1],nz=norm[ii+2];
        const x=M[0]*nx+M[4]*ny+M[8]*nz,y=M[1]*nx+M[5]*ny+M[9]*nz,z=M[2]*nx+M[6]*ny+M[10]*nz;
        const highlight=max(0,.12*z+.83*y-.49*x),fill=max(0,.68*x+.5*y-.46*z);
        r*=.46+highlight*1.3+fill*1.04;g*=.54+highlight*.98+fill*.6;bv*=.61+highlight*.76+fill*.42;
        if(hurt>0){r+=.86*hurt;g+=.29*hurt;bv+=.117*hurt}
      }
      red=sqrt(max(0,r))*(1-fog);green=sqrt(max(0,g))*(1-fog);blue=sqrt(max(0,bv))*(1-fog);
      if(partial)clip(p0,p1,p2);else raster(p0,p1,p2);
    }
  }
  function panel(w,h,fn,size=128) {
    const c=document.createElement('canvas');
    c.width=c.height=size;const g=c.getContext('2d');
    fn(g,size);
    return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),side:T.DoubleSide}));
  }
  const shadow=panel(1,1,(g,n)=>{
    const a=g.createRadialGradient(n/2,n/2,4,n/2,n/2,n/2);
    a.addColorStop(0,'#000');a.addColorStop(.5,'#0007');a.addColorStop(1,'#0000');
    g.fillStyle=a;g.fillRect(0,0,n,n)
  },32);
  shadow.rotation.x=-PI/2;
  function shade(x,z,r,cam){
    shadow.position.set(x,.014,z);shadow.scale.set(r,r*.9,1);shadow.updateMatrixWorld();
    drawMesh(shadow,cam,5)
  }
  const packs=[0,1].map(i=>panel(.77,.77,g=>{
    const c=i?'#ff952d':'#4ff0a5';
    g.strokeStyle=c;g.fillStyle='#17252b';g.lineWidth=5;g.fillRect(7,14,114,104);g.strokeRect(8,14,112,104);
    g.fillStyle='#34383a';g.fillRect(14,25,100,82);
    g.fillStyle=c;g.fillRect(1,29,8,66);g.fillRect(119,29,8,66);
    if(i){for(let x of [36,56,76]){g.fillRect(x,38,14,44);g.fillRect(x,86,14,8)}}
    else{g.fillRect(53,34,22,64);g.fillRect(32,55,64,22)}
    g.fillStyle='#fcf6d9';g.fillRect(25,14,78,5);
  }));
  const evac=panel(4.25,4.25,g=>{
    g.strokeStyle='#68f1ff';g.lineWidth=5;
    for(let r of [50,60]){g.beginPath();g.arc(64,64,r,0,2*PI);g.stroke()}
    g.fillStyle='#1ea2bd';g.fillRect(42,57,44,14);g.fillRect(57,42,14,44)
  });
  evac.rotation.x=-PI/2;
  // A low-power path uses poses sampled from the original articulated meshes.
  const sheetImage=new Image();
  const billboard=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.Texture(sheetImage),side:T.DoubleSide}));
  sheetImage.src='actors.webp';
  function pose(a,p,cam){
    const h=a.height;
    const k=a.type==='walker'?0:a.type==='runner'?1:2;
    const row=3*k+(a.death?2:a.attack?1:0);
    const f=a.death||a.attack;
    const column=f?min(11,floor(f*12)):a.speed>.2?floor((p.t*[10,16,7][k]+a.id*3)%12):0;
    const left=(column+.007)/12,right=(column+.993)/12,top=1-(row+.007)/9,bottom=1-(row+.993)/9;
    const coords=billboard.geometry.attributes.uv;
    coords.setXY(0,left,top);coords.setXY(1,right,top);coords.setXY(2,left,bottom);coords.setXY(3,right,bottom);
    billboard.position.set(a.x,.5*h,a.z);
    billboard.rotation.y=Math.atan2(p.x-a.x,p.z-a.z);
    billboard.scale.setScalar(h*1.47);
    billboard.updateMatrixWorld(true);
    drawMesh(billboard,cam,6,a.hurt);
  }
  function drawObjects(cam,p,actors,items){
    const m=cam.matrixWorldInverse.elements,frustum=1/cam.projectionMatrix.elements[0];
    function visible(x,z,r){
      const dist=-(m[2]*x+m[6]+m[10]*z+m[14]);
      return dist>-r&&abs(m[0]*x+m[4]+m[8]*z+m[12])<dist*frustum+2*r;
    }
    if(p.evac){
      evac.position.set(0,.02,-11);evac.updateMatrixWorld();drawMesh(evac,cam,0);
    }
    for(const item of items){
      if(item.cool>0||!visible(item.x,item.z,1))continue;
      const mesh=packs[+(item.kind==='ammo')];
      shade(item.x,item.z,1.4,cam);
      mesh.position.set(item.x,.59+sin(p.t*2+item.z)*.06,item.z);
      mesh.rotation.y=Math.atan2(p.x-item.x,p.z-item.z);mesh.updateMatrixWorld();
      drawMesh(mesh,cam,0);
    }
    for(const a of actors){
      if(!visible(a.x,a.z,a.height))continue;
      if(sheetImage.naturalWidth){
        shade(a.x,a.z,a.height*.78,cam);
        pose(a,p,cam);continue
      }
      let actor=actorCache.get(a);
      if(!actor){actor=window.createMutant(a.type,a.id*733+13);actorCache.set(a,actor)}
      const root=actor.root;
      root.position.set(a.x,0,a.z);root.rotation.y=a.yaw??Math.atan2(p.x-a.x,p.z-a.z);
      actor.animate(p.t,a.speed,a.attack,a.hurt,a.death);
      root.updateMatrixWorld(true);
      shade(a.x,a.z,a.height*.78,cam);
      drawMesh(root.children[0],cam,3,a.hurt);
    }
  }
  const projected=new T.Vector3();
  function location(x,y,z,camera){
    projected.set(x,y,z).applyMatrix4(camera.matrixWorldInverse);
    const z1=-projected.z;if(z1<.19)return null;
    const k=F/z1,X=O+projected.x*k,Yc=Y-projected.y*k;
    if(X<0||X>=W||Yc<0||Yc>=H||depth[(Yc|0)*W+(X|0)]>1/(z1-.18))return null;
    return {x:X,y:Yc,k}
  }
  const volcano=world.children.filter(m=>m.isSprite&&m.material.map&&m.material.map.offset.x<.01&&m.material.map.repeat.x<.6);
  let shockOrigin=null;
  function fire(cam,p){
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(const s of volcano){
      const im=s.material.map.image;if(!im?.width)continue;
      const pos=location(s.position.x,s.position.y,s.position.z,cam);if(!pos)continue;
      const w=s.scale.x*pos.k,h=s.scale.y*pos.k;
      ctx.globalAlpha=s.material.opacity;
      ctx.drawImage(im,0,im.height/2,im.width/2,im.height/2,pos.x-w*.5,pos.y-h*.5,w,h);
    }
    if(p.pulse>0){
      shockOrigin??={x:p.x,z:p.z};
      const radius=.5+(1-p.pulse)*10.5;
      ctx.globalAlpha=p.pulse;ctx.lineWidth=2.4;ctx.strokeStyle='#ffb460';
      ctx.beginPath();let inLine=false;
      for(let k=0;k<=96;k++){
        const a=k*PI/48;
        const q=location(shockOrigin.x+radius*sin(a),.44,shockOrigin.z+radius*cos(a),cam);
        if(q){if(!inLine)ctx.moveTo(q.x,q.y);else ctx.lineTo(q.x,q.y)}
        inLine=!!q;
      }
      ctx.stroke();
    } else shockOrigin=null;
    if(p.evac){
      const pos=location(0,1,-11,cam);
      if(pos){
        const w=pos.k*3,a=ctx.createLinearGradient(pos.x-w/2,0,pos.x+w/2,0);
        a.addColorStop(0,'#7bddff00');a.addColorStop(.5,'#5be7f981');a.addColorStop(1,'#7bddff00');
        ctx.globalAlpha=.7+sin(p.t*4)*.22;ctx.fillStyle=a;ctx.fillRect(pos.x-w/2,0,w,pos.y+pos.k);
      }
    }
    ctx.restore();
  }
  function horizon(p,cam){
    out.save();
    out.scale(canvas.width/W,canvas.height/H);
    out.fillStyle='#743121';out.fillRect(0,0,W,H);
    const img=sky?.image||sky;
    if(img&&img.width&&img.height){
      const shift=Math.atan2(cam.matrixWorld.elements[6],cam.matrixWorld.elements[5]);
      const fov=2*Math.atan(.5*W/F),w=PI*W/fov,h=w*img.height/img.width;
      const top=Y+F*(p.pitch??shift)-.817*h;
      const x=O-w*(.476+p.yaw/PI);
      for(let i=floor(-x/w);x+i*w<W;i++){
        out.save();
        if(i&1){out.translate(x+(i+1)*w,top);out.scale(-1,1)}else out.translate(x+i*w,top);
        out.drawImage(img,0,0,w+.6,h);
        if(top>0)out.drawImage(img,0,0,img.width,1,0,-top,w+.6,top+1);
        if(top+h<H)out.drawImage(img,0,img.height-1,img.width,1,0,h-1,w+.6,H-top-h+1);
        out.restore()
      }
    }
    out.restore();
  }
  const pass={render(s,c){
    s.updateMatrixWorld(true);c.updateMatrixWorld(true);F=Y*c.projectionMatrix.elements[5];
    depth.fill(0);
    s.traverseVisible(m=>{if(m.isMesh)drawMesh(m,c,4)});
    ctx.putImageData(buffer,0,0);
    ctx.save();ctx.globalCompositeOperation='lighter';
    s.traverseVisible(m=>{
      if(!m.isSprite||m.material.opacity<.03)return;
      const e=m.matrixWorld.elements;
      const pos=location(e[12],e[13],e[14],c);if(!pos)return;
      const r=max(2,.55*pos.k*m.scale.x);
      const g=ctx.createRadialGradient(pos.x,pos.y,0,pos.x,pos.y,r);
      g.addColorStop(0,'#fff3d8');g.addColorStop(.19,'#'+m.material.color.getHexString()+'b8');g.addColorStop(1,'#ff680000');
      ctx.globalAlpha=m.material.opacity;ctx.fillStyle=g;ctx.fillRect(pos.x-r,pos.y-r,2*r,2*r)
    });
    ctx.restore()
  }};
  // The roadway and solid occluders do not change between camera moves.
  // Keep a colour and reciprocal-depth snapshot so moving objects may pass
  // behind the same cover on every frame without rerasterizing the level.
  let fixed=null,staticRGB,staticDepth,slow=0,fast=0,warm=0;
  const props=new Map();
  function drawStatic(p,cam){
    let revision=0;
    for(const mesh of staticParts)revision=revision*31+(mesh.material.map?.version||0);
    if(fixed&&revision===fixed.revision&&abs(fixed.x-p.x)<.004&&abs(fixed.z-p.z)<.004&&
        abs(fixed.eye-p.eye)<.004&&abs(fixed.yaw-p.yaw)<.00075&&abs(fixed.pitch-p.pitch)<.00075&&
        abs(fixed.fov-cam.fov)<.08){
      pixel.set(staticRGB);depth.set(staticDepth);return true;
    }
    depth.fill(0);pixel.fill(0);
    for(const obj of staticParts){
      obj.updateMatrixWorld();drawMesh(obj,cam,obj===staticParts[0]?2:0);
    }
    staticRGB.set(pixel);staticDepth.set(depth);
    fixed={revision,x:p.x,z:p.z,eye:p.eye,yaw:p.yaw,pitch:p.pitch,fov:cam.fov};
    return false;
  }
  // A stationary prop has an exact cached projection. Keep the illuminated
  // ammunition panel separate so each shot can update it at almost no cost.
  const noopPass={render(){}};
  function drawProp(p,cam,dt,w,h){
    const aim=p.aim>.5?1:0,slot=p.slot,params={slot,dt,aspect:cam.aspect,ammo:p.ammo?.[slot]??0,capacity:slot?8:32};
    if(p.reload>0||p.swap>.01||abs(aim-p.aim)>.033){
      pixel.fill(0);
      view.draw(pass,{...p,...params});
      out.drawImage(surface,0,0,w,h);
      return;
    }
    const idx=slot*2+aim;
    let cached=props.get(idx);
    if(!cached){
      const layer=document.createElement('canvas');
      layer.width=W;layer.height=H;
      cached={layer,ammo:params.ammo,mx:O,my:Y};
      pixel.fill(0);
      view.draw({render(s,c){
        pass.render(s,c);
        layer.getContext('2d').drawImage(surface,0,0);
        const screen=(node,i)=>{
          let a=new T.Vector3().fromBufferAttribute(node.geometry.attributes.position,i).applyMatrix4(node.matrixWorld).project(c);
          return [(1+a.x)*O,(1-a.y)*Y];
        };
        const active=s.children.find(m=>m.isGroup&&m.visible);
        active?.traverse(m=>{
          if(m.isSprite&&m.scale.x>.48){
            const point=new T.Vector3().setFromMatrixPosition(m.matrixWorld).project(c);
            cached.mx=O*(1+point.x);cached.my=Y*(1-point.y);
          }
          if(!m.isMesh||m.material.map?.image?.height!==144||(!aim&&cam.aspect<1.98))return;
          const [x,y]=screen(m,0),[r,t]=screen(m,1),[l,b]=screen(m,2);
          cached.screen=m.material.map.image;
          cached.transform=[(r-x)/256,(t-y)/256,(l-x)/144,(b-y)/144,x,y];
        });
      }},{...params,aim});
      props.set(idx,cached);
    }
    if(cached.screen&&cached.ammo!==params.ammo){
      view.draw(noopPass,{...params,aim});
      const g=cached.layer.getContext('2d');
      g.save();g.setTransform(...cached.transform);g.drawImage(cached.screen,0,0);g.restore();
      cached.ammo=params.ammo;
    }
    const k=p.recoil*(slot?1.26:1),idle=1-aim,step=p.move*(1+.5*p.run);
    const ax=idle*(.004*sin(1.5*p.t)+.012*sin(p.bob)*step+.011*p.run),
          ay=idle*(.004*cos(2.24*p.t)+.01*cos(p.bob*2)*step+.066*p.run);
    const size=1+.043*k+.033*idle;
    const x=(.5-.5*size)*w+(ax+.009*k*idle)*h,y=(.5-.5*size+ay-.013*k)*h;
    out.drawImage(cached.layer,x,y,w*size,h*size);
    if(p.flash>.01){
      const X=x+cached.mx*w*size/W,Y=y+cached.my*h*size/H,R=h*(slot?.198:.146)*(1-.34*aim);
      const f=out.createRadialGradient(X,Y,0,X,Y,R);
      f.addColorStop(0,'#fffee8');f.addColorStop(.2,slot?'#86fcffcd':'#ffae42cd');
      f.addColorStop(1,slot?'#35dbff00':'#ff7e2e00');
      out.save();out.globalCompositeOperation='lighter';out.globalAlpha=p.flash;
      out.fillStyle=f;out.fillRect(X-R,Y-R,R*2,R*2);out.restore();
    }
  }
  function draw(p,foes,items,fx,cam){
    const began=performance.now();
    let w=canvas.width,h=canvas.height;
    if(!w||!h)return;
    const scale=min(1,baseW/max(w,h),sqrt(310000/(w*h)));
    if(W!==Math.round(w*scale)||H!==Math.round(h*scale)){
      W=surface.width=max(1,Math.round(w*scale));H=surface.height=max(1,Math.round(h*scale));
      O=W/2;Y=H/2;depth=new Float32Array(W*H);
      buffer=ctx.createImageData(W,H);pixel=new Uint32Array(buffer.data.buffer);
      staticRGB=new Uint32Array(W*H);staticDepth=new Float32Array(W*H);fixed=null;props.clear();
    }
    local?.update(p.t);
    cam.updateMatrixWorld();F=Y*cam.projectionMatrix.elements[5];
    horizon(p,cam);
    const reused=drawStatic(p,cam);
    drawObjects(cam,p,foes,items);
    const dt=min(.1,max(.001,p.t-previous));previous=p.t;
    // Fire and main scene are composited before the prop pass.
    ctx.putImageData(buffer,0,0);fire(cam,p);
    out.drawImage(surface,0,0,w,h);
    drawProp(p,cam,dt,w,h);
    // Lower resolution only after several expensive frames. Avoid switching
    // quality on an idle camera or during asset initialization.
    const cost=performance.now()-began;
    if(warm++>2&&!reused){
      slow=cost>42?slow+1:max(0,slow-1);
      fast=cost<17?fast+1:0;
      if(slow>=3&&baseW>384){baseW=baseW>532?512:384;slow=0}
      if(fast>=140&&baseW<720){baseW=baseW<512?512:720;fast=0}
    }
  }
  return {draw};
};
