// Ashline infected: one shared, rigid-weighted skin per archetype.
(() => {
  'use strict';
  const { abs, cos, sin, min, max, PI } = Math;
  const T = THREE;
  const v = (x=0, y=0, z=0) => new T.Vector3(x,y,z);
  const cache = {};
  const unitBox = new T.BoxGeometry(1,1,1).toNonIndexed().attributes.position;
  const unitRock = new T.IcosahedronGeometry(1,0).attributes.position;
  const ink = 0x131416, shade = 0x242528, rubber = 0x35363a, iron = 0x55565a, steel = 0x969083;
  const bone = 0xe4d2b1, rust = 0x944029, paint = 0xdc591f, tooth = 0xdec49a;
  const skin = 0x705148, raw = 0xa5503b, sinew = 0x4c332e, leather = 0x483830;
  // Negative values mark bioluminescence.
  const lava = -0xff3908, coal = -0xae1605, fire = -0xff7709, heat = -0xffdb71;
  const clamp = a => max(0,min(1,a));
  const step = (a,b,t) => { const x=clamp((t-a)/(b-a));return x*x*(3-2*x); };
  const mix = (x,y,a) => x+(y-x)*a;

  function anatomy(type) {
    const big=type==='titan', fast=type==='runner';
    const width=big?1.47:fast?.87:1;
    const thickness=big?1.24:fast?.92:1;
    const heft=big?1.36:fast?.87:1;
    const shoulder=(big?.32:.309)*width, hip=.127*width;
    const upperArm=big?.42:fast?.4:.366;
    const forearm=big?.41:fast?.405:.37;
    const layout=[
      ['hip',null,0,.99,0], ['body','hip',0,.025,0],
      ['head','body',0,.85,.103], ['jaw','head',0,-.032,.004]
    ];
    for(const s of [-1,1]) layout.push(
      ['thigh'+s,'hip',s*hip,0,0], ['shin'+s,'thigh'+s,0,-.46,0], ['foot'+s,'shin'+s,0,-.46,0],
      ['arm'+s,'body',s*shoulder,.59,0], ['elbow'+s,'arm'+s,0,-upperArm,0],
      ['hand'+s,'elbow'+s,0,-forearm,0]
    );
    const offsets={}, indices={};
    layout.forEach(([id,parent,x,y,z],i)=>{
      indices[id]=i;
      offsets[id]=v(x,y,z).add(parent?offsets[parent]:v());
    });

    const position=[], colors=[], joints=[], weights=[], tones={};
    let rand=137;
    function noise(){ rand=(Math.imul(rand,1664525)+1013904223)>>>0;return rand/4294967296; }
    function tri(id,p,q,r,col,lum=1){
      const o=offsets[id],m=indices[id], c=tones[col]||(tones[col]=new T.Color(abs(col)));
      const lit=col<0?1:lum*(.88+.21*noise());
      for(const a of [p,q,r]) {
        position.push(o.x+a.x,o.y+a.y,o.z+a.z);
        colors.push(col<0?2+c.r:c.r*lit,c.g*lit,c.b*lit);
        joints.push(m,0,0,0);
        weights.push(1,0,0,0);
      }
    }
    // Rings have y, horizontal/depth radii, z, x, then optional band color.
    function loft(id,rings,col,n=8,round=1,wear=.055) {
      const curve=x=>Math.sign(x)*Math.pow(abs(x),round);
      let prev,last;
      for(const [y,w,d,z=0,x=0,band=col] of rings){
        const ring=[];
        for(let i=0;i<n;i++){
          const a=2*PI*i/n, t=1+(noise()-.5)*wear;
          ring.push(v(x+w*t*curve(sin(a)),y,z+d*t*curve(cos(a))));
        }
        const center=v(x,y,z);
        for(let i=0;i<n;i++){
          const j=(i+1)%n;
          if(prev){
            tri(id,prev[i],prev[j],ring[j],band);
            tri(id,prev[i],ring[j],ring[i],band);
          }else tri(id,center,ring[j],ring[i],band,.7);
        }
        prev=ring;last=center;
      }
      for(let i=0;i<n;i++)tri(id,last,prev[i],prev[(i+1)%n],col);
    }
    function form(src,id,p,size,col,e){
      const rot=e?new T.Quaternion().setFromEuler(new T.Euler(...e)):null;
      const point=i=>{
        const a=v().fromBufferAttribute(src,i).multiply(v(...size));
        if(rot)a.applyQuaternion(rot);
        return a.add(v(...p));
      };
      for(let i=0;i<src.count;i+=3)tri(id,point(i),point(i+1),point(i+2),col);
    }
    const rock=(...args)=>form(unitRock,...args);
    const box=(...args)=>form(unitBox,...args);
    function strut(id,start,end,r0,r1,col,n=6){
      const a=v(...start), b=v(...end), axis=b.clone().sub(a).normalize();
      const u=v().crossVectors(axis,abs(axis.z)>.93?v(1,0,0):v(0,0,1)).normalize(), w=v().crossVectors(u,axis);
      let p0,q0;
      for(let i=0;i<=n;i++){
        const ang=i*2*PI/n;
        const d=u.clone().multiplyScalar(sin(ang)).addScaledVector(w,cos(ang));
        const p=a.clone().addScaledVector(d,r0), q=b.clone().addScaledVector(d,r1);
        if(i){
          tri(id,p0,p,q,col);
          if(r1)tri(id,p0,q,q0,col);
          if(r1)tri(id,b,q0,q,col);
          tri(id,a,p,p0,col,.6);
        }
        p0=p;q0=q;
      }
    }
    const pants=big?0x453e3b:fast?0x47352b:0x3d4344;
    const jacket=big?0x514b45:fast?rust:0x3e5255;
    const trim=fast?fire:lava;
    const muscle=fast?0x925033:0x70534a;

    // Hips, trouser folds, waist belt and hardware.
    loft('hip',[[-.132,.162*width,.095],[-.05,.218*width,.147],[.078,.193*width,.138],[.136,.17*width,.111]],pants,10);
    loft('hip',[[.035,.217*width,.154],[.114,.205*width,.149]],ink,10,.68);
    box('hip',[0,.073,.151],[.121,.067,.025],steel);
    box('hip',[0,.073,.169],[.079,.04,.014],shade);
    for(const s of [-1,1]){
      const thigh='thigh'+s,shin='shin'+s,foot='foot'+s,k=heft;
      const h=s===1?0:.036;
      loft(thigh,[[-.493,.072*k,.082*k],[-.438,.088*k,.101*k],[-.397,.092*k,.091*k,.005],[-.335,.113*k,.109*k],
        [-.16,.126*k,.132*k],[-.059,.125*k,.144*k],[.041,.096*k,.119*k]],pants,8);
      loft(shin,[[-.48,.064*k,.07*k],[-.385,.074*k,.078*k],[-.256,.083*k,.09*k,-.013],[-.16,.097*k,.103*k,-.017],
        [-.094,.082*k,.082*k],[-.036,.096*k,.097*k],[.029,.078*k,.088*k]],s===1&&!big?sinew:pants);
      loft(shin,[[-.465,.083*k,.093*k],[-.366,.079*k,.091*k],[-.249+h,.094*k,.092*k],[-.226+h,.097*k,.099*k]],s===1?leather:shade,8,.75);
      loft(foot,[[-.112,.095*k,.163*k,.064],[-.08,.098*k,.164*k,.063,0,rubber],[-.03,.088*k,.148*k,.049],[.057,.077*k,.085*k]],ink,8,.5);
      box(foot,[0,-.039,.158*k],[.15*k,.046,.109*k],rubber,[-.14,0,0]);
      for(let j=0;j<2;j++)box(shin,[0,-.299-j*.067,.091*k],[.138*k,.022,.02],s===1?iron:leather,[0,0,s*.092]);
      if(big||s<0){
        loft(thigh,[[-.369,.11*k,.112*k],[-.323,.12*k,.12*k]],leather);
        box(thigh,[s*.115*k,-.217,-.01],[.072*k,.171,.164*k],jacket,[0,0,s*.06]);
        box(thigh,[s*.125*k,-.17,-.01],[.08*k,.051,.166*k],rubber);
        box(shin,[0,-.021,.078*k],[.14*k,.159,.064*k],shade,[.21,0,0]);
        rock(shin,[0,-.029,.107*k],[.098*k,.109,.045],iron);
        box(shin,[.019*s,-.02,.146*k],[.029,.082,.009],paint,[.16,0,-s*.2]);
      }else{
        strut(shin,[-.04,-.224,.055],[.052,-.107,.072],.012,.009,trim,5);
        strut(shin,[.048,-.122,.071],[.029,-.072,.088],.012,.009,coal,5);
        rock(shin,[.023,-.039,.082],[.06,.075,.04],skin);
      }
      // Belt pouches
      box('hip',[s*.185*width,.04,.101],[.082,.136,.08],leather,[0,s*.412,0]);
      box('hip',[s*.191*width,.068,.114],[.092,.052,.09],jacket,[0,s*.412,0]);
    }

    // Thorax. A glowing vent sits behind a split, soot blackened rib cage.
    const W=width,D=thickness;
    loft('body',[[.043,.152*W,.105*D],[.16,.168*W,.121*D],[.27,.171*W,.121*D],
      [.465,.262*W,.169*D],[.574,.273*W,.155*D],[.667,.167*W,.119*D],[.701,.091*W,.096*D]],
      fast?sinew:shade,12,.92);
    loft('body',[[.601,.122,.137],[.728,.096,.093,.036],[.85,.101,.092,.086]],muscle);
    // Ragged, asymmetrically torn coat tails.
    if(!fast)for(const s of [-1,1]){
      loft('body',[[-.147-(s<0?.138:0),.042,.09,-.075,s*.233*W],[-.037,.081,.108,-.049,s*.191*W],
        [.135,.06,.098,-.056,s*.16*W],[.314,.071,.107,-.039,s*.16*W],[.496,.085,.126,-.021,s*.218*W],
        [.617,.091,.13,-.014,s*.213*W],[.667,.071,.101,-.024,s*.15*W]],jacket,7);
      strut('body',[s*.181*W,.18,.065*D],[s*.228*W,.587,.122*D],.033,.051,leather);
      strut('body',[s*.16*W,.122,.063*D],[s*.2*W,.571,.145*D],.012,.021,steel,4);
      box('body',[s*.207*W,.51,.126*D],[.061,.089,.041],rubber,[0,s*.43,-s*.07]);
    }
    for(const s of [-1,1]){
      rock('body',[s*.085*W,.228,.116*D],[.081*W,.15,.047],sinew,[0,0,s*.19]);
      rock('body',[s*.126*W,.518,.121*D],[.132*W,.116,.062],muscle,[0,0,s*.16]);
      for(let j=0;j<4;j++){
        const y=.283+j*.079, z=(.14+j*.012)*D, x=(.126+j*.016)*W;
        strut('body',[s*.017*W,y-.017,z+.006],[s*x,y+.048,z-.01],.031,.024,j%2?skin:rubber,5);
        strut('body',[s*.024*W,y+.016,z+.013],[s*x*.78,y+.061,z+.009],.011,.005,j===0?coal:trim,4);
      }
      strut('body',[s*.02,.167,.121*D],[s*.043,.275,.149*D],.007,.014,coal,4);
      strut('body',[s*.145*W,.56,.171*D],[s*.038,.601,.157*D],.008,.004,trim,4);
      rock('body',[s*.183*W,.615,.077*D],[.146*W,.086,.112],jacket,[0,0,-s*.216]);
    }
    rock('body',[0,.448,.177*D],[.083*W,.154,.044],coal);
    rock('body',[0,.464,.191*D],[.063*W,.113,.039],trim);
    rock('body',[0,.476,.206*D],[.022*W,.069,.031],fast?heat:fire,[0,0,-.145]);
    if(big){
      for(const s of [-1,1]){
        const x=s*.194*W;
        box('body',[x,.455,.173],[.186,.29,.091],rubber,[-.17,s*.47,-s*.22]);
        box('body',[s*.181*W,.481,.213],[.171,.222,.067],iron,[-.17,s*.47,-s*.22]);
        box('body',[s*.178*W,.49,.249],[.105,.041,.014],paint,[-.17,s*.47,-s*.22]);
        strut('body',[s*.12,.307,.198],[s*.169,.605,.217],.024,.028,steel,5);
      }
      for(let j=0;j<3;j++)box('body',[0,.373+j*.084,.278],[.224,.024,.026],shade);
      box('body',[0,.399,-.22],[.547,.465,.161],ink);
    }
    // Mutated dorsal growth fans out on the left side.
    for(let j=0;j<6;j++){
      const a=.31+j*.364, x=-W*(.083+.044*j), y=.64-.017*j, z=-.091+j*.017;
      const reach=(big?.53:fast?.32:.247)*(.65+.48*noise());
      const base=[x,y,z], mid=[x-sin(a)*reach*.34,y+cos(a)*reach*.33,z-.07];
      const tip=[x-sin(a)*reach,y+cos(a)*reach,z-.15];
      strut('body',base,mid,.072*heft,.066*heft,j%2?rubber:sinew,5);
      strut('body',mid,tip,.07*heft,0,j%2?iron:shade,5);
      if(j>0)strut('body',[x,y,z+.076], [mid[0]-.028,mid[1]+.034,mid[2]+.042],.019,.006,trim,4);
    }
    for(let i=0;i<6;i++){
      rock('body',[0,.208+i*.082,-(.135+.016*i)*D],[.081,.065,.078],iron);
      strut('body',[0,.242+i*.082,-(.159+.016*i)*D],[0,.254+i*.092,-(.222+.016*i)*D],.022,0,jacket,5);
    }
    if(fast){
      loft('body',[[.58,.139,.142,.04],[.644,.193,.178,.037],[.717,.173,.154,.042],[.741,.128,.138,.059]],paint,9);
      strut('body',[.123,.701,-.06],[.287,.633,-.477],.08,.049,rust,5);
      strut('body',[.287,.633,-.477],[.432,.475,-.783],.05,0,paint,5);
    }else if(!big)loft('body',[[.597,.181,.147,.024],[.672,.179,.15,.024],[.73,.196,.157,.041]],jacket,9);

    // Blackened skull, detached mandible, hot slits under the brow ridges.
    const H=big?1.12:1;
    loft('head',[[-.122,.077*H,.075,-.004],[-.041,.139*H,.127,.008],
      [.047,.149*H,.149,.001],[.124,.145*H,.133,-.015],[.171,.109*H,.103,-.019],[.194,.059,.064,-.022]],
      fast?skin:0x806a5b,10,.85);
    loft('jaw',[[-.143,.063,.054,.105],[-.108,.086,.084,.091],[-.067,.096,.079,.081],
      [-.039,.091,.054,.047],[.03,.107,.048,.03]],sinew,8,.75);
    rock('head',[0,-.089,.081],[.087,.093,.087],ink);
    rock('head',[0,-.044,.115],[.113,.065,.068],0x957768);
    rock('head',[0,-.014,.15],[.033,.04,.045],ink);
    for(const s of [-1,1]){
      rock('head',[s*.093*H,-.019,.114],[.061,.051,.051],0x987763,[.1,s*.204,s*.12]);
      rock('head',[s*.068*H,.025,.135],[.085,.056,.046],ink,[0,s*.22,s*.205]);
      rock('head',[s*.067*H,.072,.14],[.103,.041,.057],rubber,[.11,s*.259,s*.32]);
      rock('head',[s*.066*H,.021,.17],[.069*H,.024,.026],lava,[.02,s*.323,s*.256]);
      rock('head',[s*.062*H,.022,.187],[.044*H,.012,.015],heat,[.02,s*.323,s*.256]);
      strut('head',[s*.116,.037,.144],[s*.141,.088,.077],.016,.003,trim,4);
      strut('head',[s*.098*H,-.019,.152],[s*.087*H,-.078,.119],.012,.004,coal,4);
      rock('head',[s*.143*H,.011,-.003],[.034,.062,.039],sinew);
      rock('jaw',[s*.086,-.055,.075],[.033,.079,.041],skin,[-.56,0,0]);
      for(let j=0;j<3;j++){
        const x=.014+j*.024,z=.17-j*.008;
        strut('head',[s*x,-.068,z],[s*x,-.101-.008*j,z+.002],.015,0,tooth,4);
        strut('jaw',[s*x,-.095,z-.017],[s*x,-.059-.002*j,z-.002],.014,0,tooth,4);
      }
    }
    if(big){
      loft('head',[[.044,.176,.164,-.011],[.117,.185,.18,-.012],[.202,.135,.133,-.031],[.222,.067,.094,-.036]],rubber,10,.77);
      box('head',[0,.086,.161],[.349,.047,.079],iron,[-.171,0,0]);
      box('head',[0,.137,.172],[.08,.108,.032],paint,[-.18,0,0]);
      box('jaw',[0,-.099,.157],[.19,.097,.037],iron,[.133,0,0]);
      for(let j=-2;j<=2;j++)box('jaw',[.032*j,-.094,.18],[.012,.065,.02],ink);
      for(const s of [-1,1]){
        box('head',[s*.155,.014,0],[.051,.156,.14],iron);
        strut('head',[s*.156,.019,.031],[s*.085,-.13,.125],.028,.023,leather);
      }
    }else{
      rock('head',[-.057,.124,.078],[.092,.072,.101],rubber,[.2,.16,-.25]);
      strut('head',[-.066,.107,.125],[-.101,.189,.02],.013,.004,coal,4);
      strut('head',[-.097,.123,-.034],[-.173,.22,-.112],.048,0,shade,5);
      if(fast)for(let i=0;i<5;i++){
        const x=(i-2)*.05;
        strut('head',[x,.141,.021],[x*1.64,.225-abs(x),-.128],.05,0,i===2?paint:shade,5);
      }
    }

    for(const s of [-1,1]){
      const arm='arm'+s, elbow='elbow'+s, hand='hand'+s;
      const large=s===-1,k=heft*(large?1.13:.97);
      const u=upperArm,f=forearm;
      loft(arm,[[-u-.052,.064*k,.063*k],[-u+.028,.071*k,.069*k],[-u+.083,.082*k,.091*k],
        [-.159,.106*k,.1*k],[-.073,.116*k,.119*k],[.019,.111*k,.116*k],[.082,.066*k,.071*k]],fast||large?muscle:jacket);
      rock(arm,[s*.018,-.022,0],[.136*k,.144*k,.136*k],large?rubber:jacket);
      if(big||!large&&!fast){
        loft(arm,[[-.127,.131*k,.14*k],[-.061,.148*k,.15*k],[.044,.143*k,.138*k],[.11,.08*k,.082*k]],big?iron:jacket,8,.65);
        loft(arm,[[-.204,.119*k,.12*k],[-.148,.122*k,.123*k]],big?ink:paint,8,.78);
        if(big){
          box(arm,[0,-.028,.134*k],[.218*k,.17,.048],rubber,[.037,s*.09,.149*s]);
          for(let j=0;j<3;j++)box(arm,[(j-1)*.076,-.022,.165*k],[.031,.13,.014],paint,[.037,s*.09,-.35*s]);
          for(let j=0;j<3;j++)strut(arm,[s*.09*k,.029,-.076+j*.078],
            [s*(.211+j*.048)*k,.194-.048*j,-.079+j*.086],.061,0,iron,5);
        }else{
          box(arm,[0,-.063,.139*k],[.101,.083,.022],leather,[0,s*.12,0]);
          box(arm,[0,-.057,.153*k],[.073,.023,.014],bone);
        }
      }
      if(large||fast){
        for(let j=0;j<3;j++){
          const y=-.036-j*.08;
          strut(arm,[s*(.086-j*.009)*k,y,0],[s*(.246-.042*j)*k,y+.131-j*.022,-.099],.068*k,0,shade,5);
          strut(arm,[s*.071*k,y-.004,.112*k],[s*.119*k,y+.05,.068*k],.016,.006,trim,4);
        }
        rock(arm,[0,-.174,.082*k],[.05*k,.101,.033],sinew);
        strut(arm,[s*.023,-.241,.097*k],[-s*.024,-.131,.12*k],.009,.015,coal,4);
      }
      loft(elbow,[[-f-.033,.054*k,.05*k],[-f+.045,.061*k,.062*k],[-.187,.088*k,.091*k],[-.111,.101*k,.098*k],
        [-.031,.083*k,.081*k],[.04,.048*k,.06*k]],large?rubber:muscle,8);
      if(big){
        loft(elbow,[[-f+.024,.099*k,.101*k],[-f+.096,.098*k,.11*k],[-.089,.13*k,.141*k],[-.058,.113*k,.123*k]],rubber,8,.59);
        box(elbow,[0,-.206,.122*k],[.203,.28,.053],iron,[.116,0,.09*s]);
        box(elbow,[0,-.207,.144*k],[.061,.203,.02],paint,[.116,0,.09*s]);
        loft(elbow,[[-.136,.133*k,.14*k],[-.096,.138*k,.145*k]],ink,8,.59);
      }else{
        for(let j=0;j<2;j++)strut(elbow,[s*.079*k,-.082-j*.093,-.034],[s*(.151-.019*j)*k,-.021-j*.07,-.131],.046*k,0,shade,5);
        strut(elbow,[-.027,-.272,.067*k],[.028,-.16,.092*k],.011,.016,trim,4);
        strut(elbow,[.028,-.16,.092*k],[-.017,-.111,.099*k],.012,.007,trim,4);
        loft(elbow,[[-f+.019,.07*k,.07*k],[-f+.098,.08*k,.083*k]],leather,7);
        loft(elbow,[[-f+.023,.078*k,.08*k],[-f+.044,.079*k,.08*k]],steel,7);
      }
      const palm=big?1.52:k;
      rock(hand,[0,-.067,0],[.073*palm,.117*palm,.102*palm],large?rubber:sinew);
      for(let j=0;j<4;j++){
        const z=(j-1.5)*.042*palm,x=s*(.017-.009*j)*palm,reach=fast?.108:big?.074:.077;
        const base=[x,-.101*palm,z],mid=[x-s*.016,-.168*palm,z*1.184];
        const tip=[x-s*reach,-(.167+reach)*palm+abs(z)*.45,z*1.308+.015];
        strut(hand,base,mid,.027*palm,.019*palm,skin,5);
        strut(hand,mid,tip,.023*palm,0,fast?tooth:iron,5);
      }
      strut(hand,[0,-.019,.051*palm],[-s*.103*palm,-.119*palm,.102*palm],.041*palm,0,skin,5);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
    geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    geometry.computeVertexNormals();
    return {geometry,layout};
  }

  function makeShadow(){
    const n=64, pixels=new Uint8Array(n*n*4);
    for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++){
      const r2=((x-31.5)**2+(y-31.5)**2)/1024;
      const a=clamp((1-r2)**3*.53+Math.exp(-r2*11)*.46);
      pixels.set([255,255,255,Math.round(255*a)],i);i+=4;
    }
    const map=new T.DataTexture(pixels,n,n);
    map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
    const plane=new T.PlaneGeometry(1,1).rotateX(-PI/2);
    const mat=new T.MeshBasicMaterial({map,color:0x0c0705,transparent:true,depthWrite:false,opacity:.89});
    return new T.Mesh(plane,mat);
  }

  // Baked vertex shading + procedural speckling. Bright orange stays readable in shadow.
  function ashShader(shader){
    shader.vertexShader='varying vec3 vRest;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vRest = position;');
    // Every vertex belongs to exactly one joint. Fetch only its matrix.
    shader.vertexShader=shader.vertexShader
      .replace('#include <skinbase_vertex>', 'mat4 rigidPose = bindMatrixInverse * getBoneMatrix(skinIndex.x);')
      .replace('#include <skinnormal_vertex>', 'objectNormal = mat3(rigidPose) * objectNormal;')
      .replace('#include <skinning_vertex>', 'transformed = (rigidPose * vec4(transformed,1.0)).xyz;');
    shader.fragmentShader='varying vec3 vRest;\n'+shader.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'if(vColor.r > 1.5){',
      '   vec3 glow = vec3(vColor.r - 2.0, vColor.g, vColor.b);',
      '   diffuseColor.rgb = glow * 0.16;',
      '   totalEmissiveRadiance += glow * 1.36;',
      '}else{',
      '   vec3 pixel = fract(floor(vRest * 147.0) * vec3(.2031,.2137,.1973));',
      '   pixel += dot(pixel, pixel.yzx + 37.139);',
      '   float dust = fract((pixel.x+pixel.y) * pixel.z);',
      '   diffuseColor.rgb *= .68 + .54 * dust;',
      '   diffuseColor.rgb += vec3(.087,.055,.025) * smoothstep(.94,.999,dust);',
      '}'
    ].join('\n'));
  }
  let contact;
  window.createMutant=function(type,seed=1){
    const fast=type==='runner', big=type==='titan';
    const height=big?3.35:fast?1.78:2.05,scale=height/(big?2.04:fast?1.946:2.047);
    const {geometry,layout}=cache[type]||(cache[type]=anatomy(type));
    const root=new T.Group(), nodes={}, bones=[];
    const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:14,specular:0x26211c});
    mat.onBeforeCompile=ashShader;
    const mesh=new T.SkinnedMesh(geometry,mat);
    for(const [id,parent,x,y,z] of layout){
      const joint=new T.Bone();
      joint.name=id;joint.position.set(x,y,z);
      nodes[id]=joint;bones.push(joint);
      (parent?nodes[parent]:mesh).add(joint);
    }
    mesh.bind(new T.Skeleton(bones));
    mesh.boundingSphere=new T.Sphere(v(0,.92,0),2.2);
    mesh.scale.setScalar(scale);
    const shadow=(contact||(contact=makeShadow())).clone();
    shadow.position.set(0,.016,0);
    root.add(mesh,shadow);
    root.addEventListener('removed',()=>{mesh.skeleton.dispose();mat.dispose();});
    const phase=(Number(seed)||0)*37.782, lead=sin(phase)>0?1:-1;
    const {hip,body,head,jaw}=nodes;
    const tint=.5+.5*cos(phase*3.31);
    mat.color.setRGB(.92+tint*.29,.915+.22*(1-tint),.765+.435*(1-tint));
    let prev=-1,cycle=phase,blend=0;
    function animate(t,speed=0,attack=0,hurt=0,death=0) {
      const dt=prev<0?0:min(.095,max(0,t-prev));
      prev=t;
      const pace=clamp(speed/(1.25*scale));
      blend += (pace-blend)*(1-Math.exp(-dt*16));
      const sprint=clamp(speed/scale*.345);
      cycle+=dt*((big?2:fast?4:2.7)+speed/scale*(fast?1.42:1.63))*blend;
      const wind=step(.0,.32,attack)*(1-step(.335,.627,attack));
      const strike=step(.364,.652,attack)*(1-step(.658,1,attack));
      const topple=step(.12,.67,death),fold=step(.0,.41,death),sink=step(.71,1,death);
      const walk=blend*(1-.89*wind-.96*strike)*(1-fold);
      const clock=t*(fast?4.7:big?2.43:3.25)+phase;
      const gasp=sin(clock),shimmy=cos(clock*.744);
      const swing=sin(cycle)*walk, bounce=sin(cycle*2-.5);
      const impact=clamp(hurt);
      const pop=sin(PI*step(0,.42,death));
      const rise=(fast?.958:.995)+.009*gasp+walk*((fast?.031:.023)*bounce-.012*sprint);
      hip.position.set((.026*swing+.012*shimmy)*(1-fold),
        rise-.051*strike-.034*wind-.16*fold-.63*topple-.96*sink,
        .07*strike-.28*fold-.147*topple);
      hip.rotation.set(-1.579*topple,-.074*swing+.191*lead*topple,.05*swing+lead*.105*topple);
      const bend=fast?.384:big?.238:.192;
      body.rotation.set(
        bend+.025*gasp+.018*walk*bounce+.09*walk*sprint-.21*wind+.274*strike-.247*impact-.4*pop-.052*topple,
        .178*swing+.048*shimmy+lead*(.71*wind-.63*strike+.244*impact+.22*fold),
        .032*shimmy-.028*swing+lead*(.113*wind-.11*strike+.15*impact+.24*topple),'YXZ');
      head.rotation.set(-body.rotation.x*.78+.048*gasp-.063*swing-.26*impact-.22*wind+.18*strike+.2*topple,
        -body.rotation.y*.881+.066*shimmy,.052*lead+.054*sin(clock*1.781)+.29*lead*impact);
      jaw.rotation.x=.041+.095*(1+sin(clock*1.51))+.18*wind+.29*strike+.15*impact;
      for(const s of [-1,1]){
        // Two-bone inverse kinematics keep both feet close to the road while stalking.
        const thigh=nodes['thigh'+s], shin=nodes['shin'+s], foot=nodes['foot'+s];
        const reach=(.227+.114*sprint)*swing*s+.137*s*lead*(1-walk)+.112*s*lead*strike;
        const lift=max(0,cos(cycle)*s)*walk;
        const dy=hip.position.y-.115-(.135+.124*sprint)*lift;
        const angle=Math.acos(min(1,Math.hypot(reach,dy)/.92));
        thigh.rotation.x=mix(Math.atan2(-reach,dy)-angle,-.42+.17*s*lead,fold);
        thigh.rotation.y=.067*s;
        thigh.rotation.z=s*(.071+.046*(1-walk)+.234*fold);
        shin.rotation.x=mix(2*angle,1.21-.694*topple,fold);
        foot.rotation.x=mix(-thigh.rotation.x-shin.rotation.x+.284*lift,.302,fold);
        foot.rotation.y=.09*s;

        // Wind up, lunge and rake diagonally across the player's view.
        const arm=nodes['arm'+s], elbow=nodes['elbow'+s], hand=nodes['hand'+s];
        const active=s===lead;
        const slash=active?strike:.254*strike;
        arm.rotation.set(
          mix((fast?-.48:-.61)+s*swing*(fast?.842:.48)+.124*shimmy*s-.082*lead*s
             +(active?-.71:.32)*wind,fast?-2.22:big?-1.59:-1.93,slash)+.343*impact+.562*fold,
          s*((active?.953:.08)*wind-(active?.427:-.32)*strike+.062*gasp),
          s*((big?.336:.265)+.063*gasp+.187*wind+.107*strike+.226*fold),'YXZ');
        elbow.rotation.set(mix((fast?-.86:-.54)+.108*s*swing+.087*gasp-.41*wind,-.204,slash)+.412*topple,
          -.078*s,.065*s+.114*shimmy);
        hand.rotation.set(.158+.13*shimmy+.464*wind-.462*slash,-s*.322,s*.113);
      }
      const size=(big?1.95:1.72)*scale*(1-.791*sink);
      shadow.scale.set(size,1,size*(.82+topple*.702));
      shadow.position.z=-.323*topple*scale;
      mat.emissive.setRGB(impact*.87,impact*.307,impact*.152);
    }
    animate(0);
    return {root,height,animate};
  };
})();
