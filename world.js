/* Ashline | the I-07 checkpoint
 * Geometry and material atlas are original. The road carries a baked solar
 * shadow and contact occlusion pass from these same world coordinates.
 */
window.buildWorld = function buildWorld(scene) {
  'use strict';
  const T = THREE, loader = new T.TextureLoader();
  const tex = (file, anisotropy=4) => {
    const img=T.Cache.get(file);
    const m=img?new T.Texture(img):loader.load(file);
    if(img)m.needsUpdate=true;
    m.colorSpace=T.SRGBColorSpace; m.anisotropy=anisotropy;
    return m;
  };
  const kit=tex('ash-kit.webp'), deck=tex('ash-road.webp',8), veil=tex('ash-cut.webp',2);
  const floor=new T.Mesh(new T.PlaneGeometry(42,42),new T.MeshBasicMaterial({map:deck}));
  floor.rotation.x=-Math.PI/2;
  floor.name='I-07 : fire-scarred asphalt';
  scene.add(floor);

  // Accumulate static triangular surfaces into two batches, solids and
  // cutouts. Each atlas tile has its own gutter against mipmap bleed.
  const batches=[0,1].map(()=>({p:[],c:[],u:[],i:[]}));
  const boxes=[], fires=[];
  let seed=17148;
  function r(a=0,b=1) {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a+(b-a)*(seed/4294967296)}
  const pick=xs=>xs[Math.floor(r(0,xs.length))], pi=Math.PI, tau=2*pi, half=pi/2;
  const {sin,cos,max,min,hypot}=Math;
  const ccache=new Map();
  
  const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=(a,s=1)=>{const k=s/(hypot(...a)||1);return [a[0]*k,a[1]*k,a[2]*k]};
  let ax=0,ay=0,az=0,cs=1,sn=0;
  function P([x,y,z]) {return [ax+x*cs+z*sn,ay+y,az+z*cs-x*sn]}
  function at(x,y,z,rot,fn) {
    const old=[ax,ay,az,cs,sn];[ax,ay,az]=P([x,y,z]);
    const c=cos(rot),s=sin(rot);[cs,sn]=[cs*c-sn*s,cs*s+sn*c];
    fn();[ax,ay,az,cs,sn]=old;
  }
  function collider(x,z,w,d,h) {boxes.push({x,z,w,d,h})}
  const uv4=[[0,1],[1,1],[1,0],[0,0]];
  // Atlas 0 pavement, 1 rusted plate, 2 cargo, 3 iron, 4 hazard stripes,
  // 5 container door, 6 shutter, 7 windows, 8 gantry, 12-15 stencils;
  // 16 and 17 use the cutout atlas (woven fence and weeds).
  function Q(a,b,c,d,col,mat=3,gain=1,uv=uv4) {
    a=P(a);b=P(b);c=P(c);d=P(d);
    const alpha=mat>=16, N=alpha?2:4, B=batches[alpha?1:0], k=B.p.length/3;
    const tile=alpha?mat-16:mat,left=tile%N, row=tile/N|0, span=(tile===8?4:1);
    const [x,y,z]=norm(cross(add(b,a,-1),add(d,a,-1)));
    const sun=max(0,-.34*x+.5*y-.8*z), sky=max(0,y);
    let R=.46+sun*.95+sky*.23, G=.45+sun*.65+sky*.14, U=.47+sun*.33+sky*.07;
    if(mat===8||mat===12||mat===14||mat===15) {R+=.64;G+=.5;U+=.38}
    if(mat===17) {R=1.09;G=.89;U=.62}
    if(!ccache.has(col))ccache.set(col,new T.Color(col));
    const C=ccache.get(col);
    const verts=[a,b,c,d];
    for(let i=0;i<4;i++) {
      const p=verts[i],f=gain*(mat===17?(i<2?.24:1):(.58+.42*min(1,max(0,p[1]*1.7))));
      B.p.push(...p);
      B.c.push(C.r*R*f,C.g*G*f,C.b*U*f);
      B.u.push((left+.012+uv[i][0]*(span-.024))/N, 1-(row+.012+uv[i][1]*.976)/N);
    }
    B.i.push(k,k+1,k+2,k,k+2,k+3);
  }
  function panel(x,y,z,w,h,col,mat=1,gain=1) {
    Q([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],col,mat,gain);
  }
  function box(x,y,z,w,h,d,col,mat=3,gain=1) {
    const L=x-w/2,R=x+w/2,A=z-d/2,B=z+d/2,O=y-h/2,H=y+h/2;
    const a=[L,O,B],b=[R,O,B],c=[R,H,B],e=[L,H,B],f=[L,O,A],g=[R,O,A],i=[R,H,A],j=[L,H,A];
    Q(a,b,c,e,col,mat,gain); Q(g,f,j,i,col,mat,gain);
    Q(f,a,e,j,col,mat,gain); Q(b,g,i,c,col,mat,gain);
    Q(e,c,i,j,col,mat,gain); if(O>.04)Q(f,g,b,a,col,mat,gain*.57);
  }
  function rod(a,b,rad,col,n=5,end=rad,cap=false,gain=1) {
    const dir=norm(add(b,a,-1)),u=norm(cross(dir,Math.abs(dir[1])>.92?[1,0,0]:[0,1,0])),v=cross(dir,u);
    let p=add(a,u,rad),q=add(b,u,end);
    for(let j=1;j<=n;j++){
      const angle=tau*j/n, c=cos(angle),s=sin(angle);
      const dir2=[c*u[0]+s*v[0],c*u[1]+s*v[1],c*u[2]+s*v[2]];
      const nextP=add(a,dir2,rad),nextQ=add(b,dir2,end);
      Q(p,nextP,nextQ,q,col,3,gain);
      if(cap)Q(q,nextQ,b,b,col,3,gain);
      p=nextP;q=nextQ;
    }
  }
  function wire(a,b,drop,rad=.022,col=0x191d21,count=13) {
    let p=a;
    for(let i=1;i<=count;i++) {
      const t=i/count, q=add(a,add(b,a,-1),t); q[1]-=drop*4*t*(1-t);
      rod(p,q,rad,col,3);p=q;
    }
  }
  const white=0xffffff,iron=0x7f7668, rust=0x9e583c, dark=0x35383a, tires=0x292928, bone=0xc9baa0;
  function fire(x,y,z,s){const p=P([x,y,z]);fires.push({x:p[0],y:p[1],z:p[2],s,phase:r(0,tau)})}
  function weeds(x,z,h) {
    at(x,.015,z,r(0,pi),()=>{
      const color=pick([0xe8ce94,0xc2b388,0xffebc5,0xdcd1ab]);
      panel(0,h/2,0,h*1.45,h,color,17);
      at(0,0,0,half,()=>panel(0,h*.46,0,h*1.44,h*.92,color,17));
    });
  }

  // Jersey barriers with beveled bases and two lifting eyes.
  function barrier(w=4,striped=true) {
    const profile=[[-.43,.01],[-.43,.19],[-.22,.52],[-.145,1.04],[.145,1.04],[.22,.52],[.43,.19],[.43,.01]];
    for(let k=0;k<7;k++){
      const [z,y]=profile[k],[z1,y1]=profile[k+1];
      const stripe=striped&&(k===2||k===4);
      Q([-w/2,y1,z1],[w/2,y1,z1],[w/2,y,z],[-w/2,y,z],stripe?white:bone,stripe?4:0);
    }
    for(const s of [-1,1]) {
      const x=w/2*s;
      for(let k=0;k<3;k++){
        const [z,y]=profile[k],[z1,y1]=profile[k+1];
        Q([x,y,-z*s],[x,y,z*s],[x,y1,z1*s],[x,y1,-z1*s],bone,0);
      }
      if(striped) {
        rod([s*w*.32-.07,1.04,0],[s*w*.32,1.13,0],.018,iron,4);
        rod([s*w*.32+.07,1.04,0],[s*w*.32,1.13,0],.018,iron,4);
      }
    }
  }
  function cargo(x,z,angle,col,stack=false) {
    collider(x,z,angle?2.58:6.16,angle?6.16:2.58,stack?5.26:2.63);
    function one(c) {
      box(0,1.32,0,6,2.52,2.39,c,2);
      for(const s of [-1,1]){
        for(const q of [-1,1])box(3*s,1.32,1.2*q,.14,2.64,.14,c,1,1.14);
        for(const y of [.09,2.55])box(0,y,1.205*s,6,.15,.095,c,1,.96);
        at(3.01*s,0,0,s*half,()=>{
          panel(0,1.32,0,2.31,2.48,c,5,1.26);
          for(const j of [-.85,-.24,.24,.85])rod([j,.16,.025],[j,2.53,.025],.034,iron,5);
          for(const h of [.15,2.5])box(0,h,0,2.4,.115,.11,c);
        });
        at(0,0,0,s>0?0:pi,()=>{
          panel(-1.97,1.47,1.203,.91,.94,white,13,1.25);
          panel(2.48,1.56,1.203,.38,.41,white,12);
          for(let k=0;k<4;k++)box(-.69,1.69-.12*k,1.201,.98-k*.12,.045,.01,bone);
        });
      }
    }
    at(x,0,z,angle,()=>{one(col);if(stack)at(0,2.64,0,0,()=>one(0x81513b))});
  }
  function oilDrum(x,z,lit=false) {
    at(x,.015,z,0,()=>{
      const color=lit?0x693926:pick([0xaa4423,0x776f50,0x516360]);
      rod([0,0,0],[0,.92,0],.31,color,12,.315,true);
      for(const h of [.02,.29,.61,.9])rod([0,h,0],[0,h+.045,0],.324,iron,12);
      rod([0,.33,0],[0,.56,0],.318,bone,12);
      if(lit)fire(0,.855,0,1.16);
    });
  }
  function roadblock(x,z,w=3.7,flame=true) {
    collider(x+.36,z,w+.8,.92,1.05);
    at(x,0,z,0,()=>{barrier(w);oilDrum(w/2+.38,.05,flame)});
  }
  cargo(-10,14,0,0x586868);
  cargo(-5.2,-10,half,0xba5528);
  cargo(12,6,0,0xaa4822);
  cargo(14,-9,half,0x51666a,true);
  roadblock(-8,-.85,4.8);
  roadblock(5.92,2,3.2,false);
  roadblock(6.9,-14,3.9,true);
  // Tethered power cabinets by the abandoned checkpoint.
  function cabinet(x,z) {
    collider(x,z,1.91,1.34,1.91);
    at(x,0,z,0,()=>{
      box(0,.96,0,1.82,1.91,1.28,0x918567,1);
      box(0,1.88,0,1.93,.1,1.35,0x635543);
      panel(0,1.01,.65,1.64,1.56,0x999483,6);
      panel(.48,1.37,.662,.46,.47,white,12);
      box(-.7,.89,.69,.11,.18,.11,iron);
    });
  }
  cabinet(-14.5,4); cabinet(15.1,12);

  // Burnt civilian cars and relief trucks. Axles, wheel wells, door seams,
  // broken windscreens and exposed seat frames are geometry, not billboards.
  function vehicle(x,z,angle,col,van=false,lit=false) {
    const length=van?5.65:4.45,rl=length*.5;
    collider(x,z,2.17+Math.abs(sin(angle))*length,length+.12,van?2.48:1.52);
    at(x,0,z,angle,()=>{
      const y=van?1.25:.94, front=rl-.03;
      box(0,.42,0,1.73,.27,length-.25,0x312f2e);
      box(0,y-.22,0,1.94,.44,length,col,1);
      box(0,y-.015,0,1.98,.06,length-.26,col,1,.86);
      if(van) {
        box(0,1.44,-.99,2,2.06,3.73,col,2);
        box(0,2.44,-.99,2.07,.115,3.79,0xa59987,1);
        at(0,0,-rl-.057,pi,()=>{
          panel(0,1.45,0,1.96,1.91,col,5,1.44);
          panel(-.51,1.73,.013,.59,.59,white,15);
        });
      }
      const roofY=van?2.28:1.46, nose=van?2.29:1.17;
      const windtop=van?1.85:.5, back=van?.91:-1.74, backtop=van?.91:-1.04;
      box(0,roofY,(windtop+backtop)/2,1.78,.082,windtop-backtop+.13,col,1,.85);
      box(0,y+.031,(nose+back)*.5,1.76,.081,nose-back,0x181c20);
      for(const s of [-1,1]) {
        const rx=.935*s;
        rod([rx,y,nose],[.844*s,roofY,windtop],.058,col,5);
        rod([rx,y,back],[.846*s,roofY,backtop],.084,col,5);
        rod([rx,y,van?.97:-.39],[.841*s,roofY,van?.97:-.45],.051,0x444140,5);
        if(!van) {
          Q([rx,y,back],[rx,y,-.9],[.85*s,roofY,-.75],[.85*s,roofY,backtop],col,1);
          Q([rx,y,-.85],[rx,y,-.43],[.841*s,roofY,-.44],[.841*s,roofY,-.78],0x252829,1);
          Q([rx,y,-.33],[rx,y,.93],[.87*s,y+.084,.51],[.87*s,y+.19,.02],0x414748);
        } else at(1.018*s,0,-.99,s*half,()=>{
          panel(0,1.58,0,.92,.92,white,15);
          box(0,1.08,.017,3.69,.063,.016,0xc75c37);
          box(0,.74,.019,3.69,.21,.016,0xbd642f);
        });
        box(.45*s,y+.136,van?1.19:-.068,.64,.38,.23,0x242326);
        box(.45*s,y+.375,van?1.19:-.068,.32,.17,.19,0x3b3836);
        if(!van)box(.45*s,y+.12,-.93,.66,.27,.23,0x343032);
        const R=van?.452:.36;
        for(const h of [-1,1]) {
          const wz=h*(rl-(van?.97:.81)),wy=R-.063;
          rod([.76*s,wy,wz],[1.035*s,wy,wz],R,tires,13,R,true,.78);
          rod([1.034*s,wy,wz],[1.052*s,wy,wz],R*.63,iron,12,R*.62,true);
          rod([1.052*s,wy,wz],[1.062*s,wy,wz],R*.465,0x483932,10,R*.4,true);
          rod([1.063*s,wy,wz],[1.088*s,wy,wz],R*.19,iron,8,R*.18,true);
          for(let j=0;j<6;j++){
            const a=j*tau/6;
            box(1.066*s,wy+R*.318*cos(a),wz+R*.318*sin(a),.02,.043,.043,tires);
          }
        }
        const depth=van?.71:1.68;
        box(.944*s,(y-.16)/2+.13,van?1.25:0,.109,y-.41,depth,col,1,.83);
        box(1.006*s,y-.21,van?1.22:-.23,.037,.058,.194,iron);
        if(!van){
          box(1.005*s,y-.21,-.691,.026,.059,.18,iron);
          box(1.005*s,.478,0,.019,.072,1.73,0x433d34);
          box(.991*s,y-.046,0,.027,.038,4.27,0x464343);
          box(.939*s,y-.359,-1.56,.025,.038,1.09,dark);
          box(.928*s,roofY-.048,-.263,.039,.049,1.53,0x514a41);
          box(.807*s,y+.095,-.446,.057,.081,.08,0x302921);
          const top=y+.05;
          Q([.931*s,top,.96],[.917*s,top,.532],[.88*s,y+.36,.643],[.873*s,y+.324,.811],0x635344,3,.47);
          rod([.91*s,y+.064,1.171],[.238*s,y+.086,1.154],.017,dark,4);
          rod([.888*s,roofY-.006,-.96],[.86*s,roofY-.013,.5],.041,dark,5);
        }
        box(.997*s,(y-.16)/2+.13,van?.94:-.35,.012,y-.43,.021,dark);
        box(.99*s,.43,rl-.38,.046,.28,.76,col,1);
        box(1.038*s,y+.103,nose-.245,.201,.111,.16,0x514b44);
        box(.716*s,y-.13,rl+.01,.438,.19,.042,0x383839,1);
        box(.724*s,y-.137,rl+.04,.32,.114,.054,0xb29f7e,6);
        box(.713*s,y-.18,-rl-.011,.39,.156,.067,0x8d2f21,1);
        box(.932*s,y-.17,rl-.021,.086,.119,.18,0xdc792e,1);
        box(0,.385,s*rl,2.011,.164,.162,0x79726a,1);
        box(0,.355,s*(rl+.082),1.966,.074,.062,0x3f3c3a,1);
      }
      panel(0,y-.195,rl+.029,1.014,.32,0x393432,6);
      if(!van) {
        box(0,.661,-rl-.038,.58,.248,.082,0x3b3432,1);
        box(0,.664,-rl-.089,.42,.115,.021,bone,1);
        for(let j=0;j<6;j++)box(-.139+j*.059,.668,-rl-.106,.03,.061,.009,dark);
        box(0,.562,-rl-.019,1.73,.024,.05,0x483f38);
      }
      box(0,.387,rl+.088,.54,.136,.043,bone,1);
      for(let j=0;j<8;j++)box(-.19+j*.056,.402,rl+.114,.021,r(.03,.076),.006,dark);
      if(!van) {
        Q([-.91,y,-1.68],[.91,y,-1.68],[.837,roofY-.04,-1.035],[-.837,roofY-.04,-1.035],0x29272a,1);
        // A detached hood resting at an angle.
        Q([-.914,y+.154,front],[.914,y+.27,front],[.9,y+.035,nose],[-.9,y+.035,nose],col,1);
        if(lit)fire(.21,y-.03,1.81,1.42);
      } else {
        Q([-.91,y,nose],[.91,y,nose],[.824,roofY,windtop],[-.825,roofY,windtop],0x272829,1);
        rod([-.84,y+.04,nose],[.2,y+.124,nose-.03],.018,dark,3);
        if(lit)fire(.51,y-.14,2.45,1.32);
      }
    });
  }
  vehicle(-5.74,5.93,.179,0x856046,false,true);
  vehicle(6.59,-5.22,-.218,0x70716d,false,false);
  vehicle(6.36,13.75,pi-.075,0xcac1aa,true,false);
  vehicle(-14.06,-5.82,.14,0xa0947d,true,false);

  // The battered overhead portal and its sagging service lines.
  for(const x of [-10,10]) {
    collider(x,-14,.77,.95,6.71);
    at(x,0,-14,0,()=>{
      box(0,.47,0,.77,.942,.96,bone,0);
      for(const d of [-.36,.36]){
        rod([0,.93,d],[0,6.37,d],.122,iron,7);
        for(let i=0;i<3;i++)rod([0,1.03+i*.36,d],[0,1.207+i*.36,d],.125,0xcf7e35,7);
      }
      for(let j=0;j<6;j++)rod([0,.94+j*.88,.36],[0,1.82+j*.88,-.36],.052,iron,4);
    });
  }
  at(0,0,-14,0,()=>{
    for(const z of [-.36,.36]) for(const y of [5.46,6.31])box(0,y,z,20.37,.151,.153,iron,1);
    for(let i=-10;i<10;i++){
      rod([i,5.47,-.36],[i,5.47,.36],.061,iron,4);
      rod([i,5.47+(i%2===0?.84:0),.36],[i+1,5.47+(i%2===0?0:.84),.36],.071,iron,4);
    }
    box(-5.31,5.71,.47,8.91,2.25,.18,0x484944,1);
    panel(-5.31,5.71,.58,8.84,2.19,white,8);
    for(let i=0;i<3;i++){
      const x=-8.81+3.5*i;
      rod([x,6.772,.49],[x,7.06,1.32],.042,iron,4);
      box(x,7,1.32,.77,.129,.21,dark);
      box(x,6.925,1.32,.649,.029,.192,0xffcf7c,3,2.5);
    }
    wire([.87,5.54,.3],[9.9,4.76,0],1.52,.03);
    wire([.87,5.54,.27],[9.9,5.02,0],1.81,.02);
    wire([-9.73,4.7,.14],[-3.7,4.71,.31],.85,.029);
  });

  // The guardrail runs along all four edges. Missing mesh sections open up
  // long sight lines to the city below. A few sections have been patched.
  for(let l=0;l<4;l++)at(0,0,0,half*l,()=>{
    for(let j=0;j<8;j++){
      const x=-17.5+j*5;
      at(x,0,-20,0,()=>{
        barrier(4.94,(l+j)%4===1);
        if((l===0&&(j===3||j===4))||(j+l)%5===1)return;
        for(const s of [-1,1]){
          rod([s*2.43,.68,0],[s*2.43,2.94,0],.048,iron,4);
          rod([s*2.43,2.93,0],[s*2.43,3.24,-.3],.039,iron,4);
          panel(1.212*s,1.86,.023,2.425,1.97,white,16);
        }
        rod([-2.49,2.88,0],[2.49,2.88,0],.042,iron,5);
        for(let i=0;i<2;i++)wire([-2.5,3.06+.17*i,-.13*i],[2.5,3.06+.17*i,-.13*i],.067,.012,dark,5);
        if((l+j)%3===0)panel(.25,1.95,.061,.774,.803,white,12);
        if((l+j)%6===2)panel(-.7,1.69,.065,2.84,1.47,0x8c553b,2);
      });
    }
    const ends=[];
    for(const n of [-1,1]) {
      const x=11*n;
      at(x,0,-20.15,0,()=>{
        const top=r(7.5,10.39),slope=r(-.6,.77);
        rod([0,0,0],[slope,top,0],.152,dark,6,.071);
        rod([slope,top,0],[slope+.1,top+.17,2.22],.066,iron,5);
        box(slope+.1,top+.12,2.28,.49,.22,1.31,0x4b4d48,1);
        box(slope+.1,top-.012,2.32,.387,.055,1.06,0xfeb361,3,3.95);
        ends.push([x+slope*.69,top*.69,-20.15]);
        box(slope*.69,top*.69,0,.27,.23,.29,iron);
        if((l+n+1)%2===0) {
          rod([-2*n,-7,-7],[-2*n,top*.9,-7],.14,iron,5,.087);
          box(-2*n,top*.84,-7,2.11,.113,.14,iron);
          box(slope*.69,top*.69,0,2.11,.101,.122,dark);
          for(const p of [-1,1])wire([slope*.69+.74*p,top*.69,0],[-2*n+.76*p,top*.84,-7],r(.64,1.5),.023);
        }
      });
    }
    wire(ends[0],ends[1],1.76,.028);
    wire(ends[0],ends[1],2.29,.019);
    if(l>0) {
      at(6,0,-19.68,0,()=>{
        box(0,1.47,0,2.81,1.22,.12,dark,1);
        panel(0,1.47,.09,2.79,1.2,white,14);
      });
    }
  });
  // Ruined midground façades with exposed slabs and rebar. Leave the
  // northward gap open so the setting sun stays visible.
  function ruin(x,z,angle,w,base,floors) {
    at(x,base,z,angle,()=>{
      const yTop=floors*3.2;
      box(0,yTop*.5,0,w,yTop,9,0x75685b,0);
      for(let i=0;i<floors;i+=4){
        const y=i*3.2+6.4;
        if(i+4>floors)break;
        for(const s of [-1,1]){
          at(0,0,0,s<0?pi:0,()=>panel(0,y,4.53,w-.54,12.58,0xae9d8c,7));
          at(0,0,0,half*s,()=>panel(0,y,w/2+.027,8.82,12.58,0xa1907f,7));
        }
      }
      box(0,yTop,0,w+.49,.39,9.37,iron,0);
      const h=r(2.3,4.66);
      for(let i=0;i<5;i++){
        const u=(i-2)*(w/4-.15);
        for(const s of [-1,1]) {
          const col=i>=3?h:r(.25,h*.94);
          box(u,yTop+col/2,s*4.19,.42,col,.51,bone,0);
          if(i<3)rod([u,yTop+col,s*4.19],[u+r(-.46,.46),yTop+col+.92,s*4.16],.027,rust,3);
        }
      }
      const saved=seed;
      const baseCol=pick([0x695b4a,0x554b44,0x50453d]);
      box(.334*w,yTop+h,0,.395*w,.36,9.21,iron,0);
      // Crumbling lift towers, varying pitched struts and exposed conduit.
      const shaftH=r(1.28,h+1.75),sx=r(-.31,.17)*w;
      box(sx,yTop+shaftH*.5,0,.27*w,shaftH,4.8,baseCol,1);
      box(sx,yTop+shaftH,0,.29*w,.16,5.1,iron,0);
      for(let j=0;j<7;j++){
        const u=r(-.44,.455)*w, a=yTop+r(.2,1.02);
        box(u,a-.36,r(-2.7,2.8),r(.48,1.57),r(.42,1.16),r(.54,1.46),baseCol,0);
      }
      for(const s of [-1,1]) {
        const t=yTop+h;
        for(const u of [.23,.47]) {
          const v=u*w;
          const len=r(.6,3.49);
          rod([v,t,4.16*s],[v+r(-.59,.48),t+len,s*4.1],.062,dark,4);
        }
        rod([.21*w,t,4.55*s],[.5*w,yTop+.21,4.6*s],.105,iron,4);
        rod([-.16*w,yTop+.06,3.5*s],[.18*w,t-.2,3.72*s],.17,baseCol,5);
        const ew=.5*w+.042;
        for(let j=0;j<4;j++){
          const xx=(j-1.5)*w/4;
          if(r()<.73) {
            const yy=yTop-r(1.33,4.2);
            rod([xx,yTop,4.7*s],[xx+r(-.42,.26),yy,4.91*s],.084,iron,5);
          }
          if(r()<.55){
            const v=r(.22,.62);
            for(let k=0;k<2;k++) box(xx-.37+k*.83,yTop-1.48,4.57*s,.61,2.57,.054,0x514438,2,v);
          }
          box((j-2)*w/4,yTop-5.72,4.56*s,.124,11.45,.112,0x77695a,0);
          if(j<3)box(ew*s,yTop-4.56,2.25*(j-1),.114,9.32,.135,baseCol,0);
        }
        wire([-w*.42,yTop-.24,4.82*s],[w*.31,yTop-2.41,4.68*s],r(1.4,4.1),.044,dark,8);
        wire([ew*s,yTop,-3.73],[ew*s,yTop-3.44,4.47],r(1,4),.048,dark,8);
      }
      // Antenna masts and a leaning roof panel break the flat skyline.
      if(x<0||z>15) {
        const top=yTop+shaftH+r(2.81,5.16);
        rod([sx,yTop+shaftH,1.39],[sx,top,1.39],.11,dark,5,.051);
        for(let k=0;k<4;k++)box(sx,top-.69-k*.52,1.39,1.2+k*.32,.066,.077,dark);
        rod([sx,top-1.04,1.39],[sx-3.81,yTop,3.5],.025,dark,3);
      }
      Q([-w*.45,yTop+.15,3.61],[-w*.25,yTop+.15,3.61],[-w*.17,yTop+2.16,2.02],[-w*.37,yTop+2.16,2.02],baseCol,2);
      seed=saved;
    });
  }
  ruin(-27,-23,.29,12,-11,8);
  ruin(25,-32,-.21,13,-12,4);
  ruin(-29,6,half-.22,16,-17,8);
  ruin(32,6,-half+.13,14,-14,8);
  ruin(-22,32,pi+.17,12,-11,4);
  ruin(8,32,pi-.11,15,-16,8);

  // Broken planks, glass, cracked rocks and windblown grass, concentrated
  // near cover to preserve a clear runway and readable silhouettes.
  function rock(x,z,s) {
    const h=r(.19,.81)*s,col=pick([0xa3937f,0x85614b,0xb1a797,0x6b655e,0x7a746b]);
    const p=[x-s,.009,z-s*.55],q=[x+s*.58,.012,z-s*.85],a=[x+s,.014,z+s*.69],b=[x-s*r(.27,.94),.014,z+s*.88];
    const e=[x-s*.52,h*.7,z+s*.06],f=[x+s*.45,h,z-s*.36];
    Q(p,e,f,q,col,0);Q(b,a,f,e,col,0); Q(b,e,p,p,col,0); Q(a,q,f,f,col,0);
  }
  for(let i=0;i<91;i++) {
    let x=r(-19,19),z=r(-19,19);
    if(i<58){
      const b=pick(boxes); x=b.x+pick([-1,1])*(b.w/2+.21); z=b.z+r(-.62,.65)*b.d;
    }
    const size=Math.abs(x)<3.5?.32:1;
    if(r()<.89) weeds(x,z,size*r(.21,.79));
    for(let j=0;j<7;j++)rock(x+r(-1.22,1.22),z+r(-1.09,1.09),r(.029,.197)*size);
    if(i%3===0) at(x,.041,z,r(-pi,pi),()=>box(0,0,0,r(.44,1.64)*size,.073,.142,0x705440,1));
  }
  for(let j=0;j<126;j++) {
    const x=r(-19.5,19.5),z=r(-19.5,19.5);
    if(j%2===0)rock(x,z,r(.021,.083));
    else at(x,r(.008,.014),z,r(0,pi),()=>{
      const h=r(.058,.178),c=pick([0xc2b69d,0x807360,0x999889,0x786c60]);
      Q([-h,0,h],[h,0,h],[h,r(.009,.043),-h*.62],[-h,0,-h*.68],c,1);
    });
  }
  for(const [idx,B] of batches.entries()) {
    const g=new T.BufferGeometry();
    for(const [key,array,n] of [['position',B.p,3],['color',B.c,3],['uv',B.u,2]])g.setAttribute(key,new T.Float32BufferAttribute(array,n));
    g.setIndex(B.i);
    const m=new T.MeshBasicMaterial({vertexColors:true,map:idx?veil:kit,side:T.DoubleSide,alphaTest:idx?.42:0});
    const mesh=new T.Mesh(g,m);mesh.name=idx?'Weeds & fence':'I-07 : structure';scene.add(mesh);
  }

  const flameMap=veil.clone(),smokeMap=veil.clone();
  flameMap.repeat.set(.491,.491);flameMap.offset.set(.004,.004);
  smokeMap.repeat.set(.491,.491);smokeMap.offset.set(.504,.004);
  // TextureLoader shares the source object with the two cropped maps.
  // Dirty the copies once their common image has finished loading.
  let ready=false;
  function sprite(map,blend,color=white) {
    const s=new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,depthWrite:false,blending:blend,fog:blend===T.NormalBlending}));
    scene.add(s);
    return s;
  }
  for(const f of fires) {
    f.core=sprite(flameMap,T.AdditiveBlending);
    f.tip=sprite(flameMap,T.AdditiveBlending,0xffb950);
    f.haze=sprite(smokeMap,T.AdditiveBlending,0xff7b24);
    f.haze.material.color.multiplyScalar(9);
    f.plume=Array.from({length:4},()=>sprite(smokeMap,T.NormalBlending));
  }
  function update(t) {
    if(!ready && veil.image) {flameMap.needsUpdate=smokeMap.needsUpdate=true;ready=true}
    for(const f of fires) {
      const {x,y,z,s,phase,core,tip,haze,plume}=f;
      const l=t+phase, flicker=1+.09*sin(l*15.1)+.053*sin(l*24.7)+.07*sin(l*8.4);
      core.scale.set(s*.96,s*1.11*flicker,1);
      core.position.set(x,y+s*.47*flicker,z);
      core.material.rotation=.056*sin(l*9)-.116;
      core.material.opacity=.94;
      tip.scale.set(s*.73,s*1.44/flicker,1);
      tip.position.set(x+.09,y+s*.61/flicker,z+.013);
      tip.material.rotation=.12*sin(7*l)-.18;tip.material.opacity=.71;
      haze.position.set(x,y+.32*s,z);
      haze.scale.setScalar(3.03*s*flicker);
      haze.material.opacity=.46*flicker;
      for(let k=0;k<plume.length;k++){
        const a=(l*.32+k*.25)%1,p=plume[k];
        p.scale.setScalar(s*(.89+2.88*a));
        p.material.rotation=a*2.45+k*3;
        p.material.opacity=.74*sin(Math.PI*a);
        p.position.set(x+s*(a*a*1.96+.15*sin(a*7+k)),y+s*(.6+3.58*a),z-.13);
      }
    }
  }
  update(0);
  return {boxes,update};
};
