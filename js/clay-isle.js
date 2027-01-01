/* 整座麻醉島的黏土偶佈景(農場島以外的八座島):延續 js/clay-set.js 的手捏黏土。
   ① critters:寵物、海龜、寄居蟹、海鷗、海豚、蝴蝶、蜜蜂、釣到的魚都捏成真的 3D(介面和 js/ranch-animals.js 的小圖一樣,走路、避障、飛行仍由原本的程式決定)
   ② plaque:街區平台上的科別圖案,變成一塊鼓鼓的黏土浮雕
   ③ mold:把方塊、圓柱、小石頭的銳角揉圓,材質換成有指痕的黏土
   ④ garden:草叢、小花與草地邊緣的鵝卵石(都很矮,只是裝飾,不是障礙物) */
function createClayIsle(THREE,set,RoundedBox){
  const {part,eyeball,clayMaterial,skins}=set,both=f=>[f(1),f(-1)],V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const skin=skins[2],ink=0x2b2320;
  const flat=c=>clayMaterial({color:c,roughness:.6},.8,3.4);
  const flats=new Map(),clay=c=>{if(!flats.has(c))flats.set(c,flat(c));return flats.get(c);};
  const hex=c=>new THREE.Color(c).getHex();
  const shade=(c,k)=>new THREE.Color(c).multiplyScalar(k).getHex();
  const mesh=(g,m,parent,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;};
  const eyes=(parent,x,y,z,r,turn=.3)=>both(s=>{const e=eyeball(r,null);e.position.set(s*x,y,z);e.rotation.y=s*turn;parent.add(e);return e;});

  /* ---------- ① 小動物 ----------
     body 裡面朝 +z 捏好,turn 轉到原本程式用的方向。pose(姿勢, 細節, 面向) 每一拍改一次。 */
  function critter(size,build,{turn=0,lift=0}={}){
    const g=new THREE.Group(),body=new THREE.Group();g.add(body);
    body.scale.setScalar(size);body.rotation.y=turn;body.position.y=lift;
    const pose=build(body)||(()=>{});
    g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    let beat=-1;
    g.userData.paint=(look=1,step=0,detail=0)=>{const now=Math.floor(performance.now()/83);if(now===beat)return;beat=now;pose(step,detail,look);};    // 一秒 12 張
    g.userData.sprite={center:{set(){}},material:{rotation:0,opacity:1,dispose(){}}};     // 原本是平面小圖,留著同樣的欄位
    g.userData.dispose=()=>g.traverse(o=>{if(o.isMesh&&o.geometry.type!=="BufferGeometry")o.geometry.dispose();});     // 捏好的身體(sculpt)大家共用,留著;配件的小零件丟掉
    pose(0,0,1);
    return g;
  }
  const PETS={
    otter:{
      list:()=>{const fur=0x96643f,pale=0xecd4a7;return [
        {a:[0,.25,-.20],b:[0,.27,.10],r:.215,r2:.195,c:fur},{a:[0,.33,.18],b:[0,.45,.30],r:.17,r2:.205,c:fur,k:.16},
        {a:[0,.20,-.38],b:[0,.09,-.78],r:.12,r2:.05,c:fur,k:.14},
        {a:[0,.16,.20],b:[0,.12,-.16],r:.15,c:pale,paint:true,raise:.012},
        ...both(s=>({a:[s*.055,.385,.475],r:.082,c:pale,k:.05,sharp:160})),{a:[0,.435,.545],r:.036,c:ink,k:.012,sharp:320},
        ...both(s=>({a:[s*.165,.60,.25],r:.055,c:fur,k:.035})),
        ...both(s=>({a:[s*.13,.10,.20],b:[s*.15,.045,.29],r:.075,r2:.06,c:shade(fur,.82),k:.05})),
        ...both(s=>({a:[s*.15,.12,-.22],b:[s*.18,.045,-.15],r:.095,r2:.065,c:shade(fur,.82),k:.05}))];},
      eyes:[.098,.505,.448,.056],head:[0,.47,.30,.205],neck:[0,.375,.205,.225]},
    seal:{
      list:()=>{const fur=0xb4b3ad,pale=0xe6dcca;return [
        {a:[0,.25,.10],b:[0,.17,-.34],r:.245,r2:.155,c:fur},{a:[0,.17,-.34],b:[0,.09,-.60],r:.155,r2:.07,c:fur,k:.12},
        {a:[0,.36,.20],b:[0,.45,.28],r:.20,r2:.22,c:fur,k:.18},{a:[0,.15,.22],b:[0,.08,-.2],r:.17,c:pale,paint:true,raise:.012},
        ...both(s=>({a:[s*.06,.385,.475],r:.083,c:pale,k:.05,sharp:160})),{a:[0,.435,.545],r:.036,c:ink,k:.012,sharp:320},
        ...both(s=>({a:[s*.20,.15,.12],b:[s*.42,.045,.02],r:.075,r2:.055,c:shade(fur,.88),k:.06})),
        ...both(s=>({a:[s*.02,.08,-.60],b:[s*.20,.06,-.80],r:.065,r2:.06,c:shade(fur,.88),k:.05}))];},
      eyes:[.105,.50,.440,.062],head:[0,.46,.28,.22],neck:[0,.345,.185,.248]}
  };
  function dressUp(body,cfg,[hx,hy,hz,hr],[nx,ny,nz,nr]){
    const col=/^#[a-f0-9]{6}$/i.test(cfg.col||"")?hex(cfg.col):0xbd7465;
    if(cfg.acc==="wild")return;
    if(nr){const c=mesh(new THREE.TorusGeometry(nr,.028,8,30),clay(col),body,nx,ny,nz);c.rotation.x=Math.PI/2-.95;
      mesh(new THREE.SphereGeometry(.042,12,10),clay(0xe9bb63),body,0,ny-nr*.62,nz+nr*.94);}
    const g=new THREE.Group();g.position.set(hx,hy,hz);g.scale.setScalar(hr/.21);body.add(g);
    if(cfg.acc==="bow"){mesh(part("bow"+col,[...both(s=>({a:[s*.03,0,0],b:[s*.13,.015,0],r:.03,r2:.075,c:col,k:.02})),{a:[0,0,.01],r:.045,c:shade(col,.75),k:.01,sharp:300}],26),skin,g,.09,.20,.02).rotation.z=-.35;}
    if(cfg.acc==="hat"){const h=new THREE.Group();h.position.set(0,.165,-.02);h.rotation.x=-.12;g.add(h);
      mesh(new THREE.SphereGeometry(.26,26,14),clay(0xd8ad68),h).scale.set(1,.11,1);mesh(new THREE.SphereGeometry(.15,22,14),clay(0xd8ad68),h,0,.04,0).scale.set(1,.85,1);
      const band=mesh(new THREE.TorusGeometry(.148,.021,8,26),clay(col),h,0,.045,0);band.rotation.x=Math.PI/2;}
    if(cfg.acc==="shades"){for(const s of [1,-1]){const l=mesh(new THREE.SphereGeometry(.075,18,12),clay(0x2d2a2c),g,s*.095,.045,.185);l.scale.set(1,.78,.42);l.rotation.y=s*.25;}
      mesh(new THREE.CapsuleGeometry(.013,.08,4,8),clay(0x2d2a2c),g,0,.06,.21).rotation.z=Math.PI/2;}
    if(cfg.acc==="lei")for(let i=0;i<12;i++){const a=i/12*Math.PI*2,r=nr||.32;mesh(new THREE.SphereGeometry(.05,10,8),clay([0xe77f8e,0xf2c14e,0xf7efe0][i%3]),body,nx+Math.cos(a)*r*1.08,ny+.01+Math.sin(a)*r*-.62,nz+Math.sin(a)*r*.86);}
  }
  function pet(cfg,size=1.42){
    const k=size/1.42;
    if(cfg.kind==="turtle")return critter(k,b=>{
      const skinC=0x86a062,shellC=0x6d7f45,spot=0xa3ab63;
      mesh(part("turtleShell",[{a:[0,.05,0],r:.44,above:.12,c:shellC,k:.05},{a:[0,.50,0],r:.13,c:spot,paint:true,raise:.02},
        ...[0,1,2,3,4,5].map(i=>({a:[Math.sin(i*1.047)*.30,.36,Math.cos(i*1.047)*.30],r:.115,c:spot,paint:true,raise:.02}))],44),skin,b);
      const rim=mesh(new THREE.TorusGeometry(.42,.065,10,40),clay(0xb08a58),b,0,.15,0);rim.rotation.x=Math.PI/2;
      mesh(new THREE.SphereGeometry(.38,24,12),clay(0xd9c791),b,0,.13,0).scale.y=.22;
      mesh(part("turtleTail",[{a:[0,.12,-.42],b:[0,.08,-.58],r:.06,r2:.02,c:skinC}],14),skin,b);
      const head=new THREE.Group();head.position.set(0,.20,.42);b.add(head);
      mesh(part("turtleHead",[{a:[0,-.04,-.12],b:[0,.05,.10],r:.095,r2:.115,c:skinC},{a:[0,.075,.15],r:.145,c:skinC,k:.08}],28),skin,head);if(cfg.acc!=="shades")eyes(head,.082,.135,.235,.045);
      if(cfg.acc!=="wild"){const c=new THREE.Group();c.position.set(0,-.13,0);head.add(c);dressUp(c,cfg,[0,.205,.13,.15],[0,.12,0,.125]);}
      const limb=part("turtleLimb",[{a:[0,0,0],b:[.24,-.05,.05],r:.085,r2:.07,c:skinC}],18);
      const legs=[[1,1],[-1,1],[1,-1],[-1,-1]].map(([s,f])=>{const l=new THREE.Group();l.position.set(s*.30,.12,f*.26);const m=mesh(limb,skin,l);m.rotation.y=s>0?-f*.55:Math.PI+f*.55;b.add(l);return l;});
      return (step,up)=>{legs.forEach((l,i)=>{l.rotation.y=step*(i%3?-.9:.9);});head.position.y=.20+up/28;head.rotation.z=Math.sin(performance.now()/900)*.06;};
    });
    if(cfg.kind==="crab")return critter(k,b=>{
      const red=0xc4614c,shell=0xe2bd8b,band=0xb98055;
      mesh(part("hermitShell",[{a:[0,.34,-.14],r:.31,c:shell},{a:[.05,.56,-.25],r:.205,c:shell,k:.05},{a:[.09,.72,-.34],r:.125,c:shell,k:.04},{a:[.12,.82,-.40],r:.065,c:shell,k:.03},
        {a:[-.26,.40,-.02],b:[.28,.52,-.16],r:.05,c:band,paint:true,raise:.012},{a:[-.13,.60,-.16],b:[.21,.67,-.27],r:.035,c:band,paint:true,raise:.012},{a:[-.28,.20,-.10],b:[.30,.26,-.24],r:.05,c:band,paint:true,raise:.012}],46),skin,b);
      mesh(part("hermitBody",[{a:[0,.17,.14],r:.155,c:red,w:1.25},...both(s=>({a:[s*.07,.24,.22],b:[s*.085,.40,.27],r:.032,r2:.03,c:red,k:.03}))],30),skin,b);
      eyes(b,.085,.43,.285,.058,.15);
      const claw=part("hermitClaw",[{a:[0,0,0],b:[.10,-.02,.13],r:.05,r2:.06,c:red},{a:[.11,-.01,.21],r:.095,c:red,k:.05},{a:[.075,.02,.27],b:[.055,.03,.37],r:.05,r2:.022,c:red,k:.03},{a:[.145,.02,.27],b:[.145,.03,.36],r:.04,r2:.02,c:red,k:.02}],30);
      const claws=both(s=>{const c=new THREE.Group();c.position.set(s*.15,.15,.18);c.scale.x=s;mesh(claw,skin,c);b.add(c);return c;});
      const leg=part("hermitLeg",[{a:[0,0,0],b:[.17,.05,0],r:.035,c:red},{a:[.17,.05,0],b:[.27,-.14,.02],r:.034,r2:.018,c:red,k:.03}],18);
      const legs=[0,1,2,3].map(i=>{const l=new THREE.Group(),s=i%2?-1:1;l.position.set(s*.12,.15,i<2?.10:-.02);l.scale.x=s;l.rotation.y=(i<2?-.35:.25)*s;mesh(leg,skin,l);b.add(l);return l;});
      if(cfg.acc!=="wild"&&cfg.acc!=="shades")dressUp(b,cfg,[0,.30,.16,.17],cfg.acc==="lei"?[0,.27,-.12,0]:[0,.17,.12,0]);else if(cfg.acc==="shades")dressUp(b,cfg,[0,.38,.17,.19],[0,.17,.12,0]);
      return step=>{legs.forEach((l,i)=>{l.rotation.z=(i%3?1:-1)*step*.22;});claws.forEach((c,i)=>{c.rotation.x=-.12+(i?1:-1)*step*.12;});};
    });
    const kind=PETS[cfg.kind]?cfg.kind:"otter",p=PETS[kind];
    return critter(k,b=>{
      mesh(part("pet"+kind,p.list(),52),skin,b);const [x,y,z,r]=p.eyes;if(cfg.acc!=="shades")eyes(b,x,y,z,r);
      dressUp(b,cfg,p.head,p.neck);
      return step=>{b.rotation.y=step*(kind==="seal"?.16:.09);};
    });
  }
  function gull(){
    return critter(1.62,b=>{
      const white=0xf4ede0,grey=0xa9adb0;
      mesh(part("gull",[{a:[0,.17,-.16],b:[0,.21,.12],r:.145,r2:.155,c:white},{a:[0,.33,.24],r:.125,c:white,k:.14},{a:[0,.18,-.28],b:[0,.20,-.50],r:.085,r2:.05,w:1.7,c:grey,k:.1},
        {a:[0,.315,.35],b:[0,.295,.46],r:.040,r2:.018,c:0xe59a35,k:.012,sharp:300}],42),skin,b);
      eyes(b,.062,.375,.325,.036,.45);
      const wing=part("gullWing",[{a:[0,0,0],b:[.42,0,-.05],r:.15,r2:.12,c:grey},{a:[.42,0,-.05],b:[.72,0,-.17],r:.12,r2:.05,c:grey,k:.1},{a:[.76,0,-.17],r:.16,c:0x3b3a3c,paint:true,raise:.01}],36);
      const wings=both(s=>{const w=new THREE.Group();w.position.set(s*.09,.26,0);const m=mesh(wing,skin,w);m.scale.set(s,.30,1);b.add(w);return w;});
      const foot=clay(0xe59a35);for(const s of [1,-1])mesh(new THREE.CapsuleGeometry(.018,.07,4,6),foot,b,s*.06,.04,-.05);
      return step=>{wings.forEach((w,i)=>{w.rotation.z=(i?-1:1)*(.12+step*.85);});};
    },{turn:Math.PI/2});
  }
  function swimmer(kind){
    const orca=kind==="orca",fly=kind==="flying",size=orca?2.45:fly?.80:1.42;
    const coat=orca?0x33353a:fly?0x5f8fa3:0x6f93a6,pale=orca?0xf3ead9:0xd8dccf;
    return critter(size,b=>{
      const thin=fly?.72:1;
      mesh(part("swim"+kind,[{a:[0,0,.34],b:[0,.01,-.10],r:.25*thin,r2:.26*thin,c:coat},{a:[0,.01,-.10],b:[0,.03,-.78],r:.25*thin,r2:.075,c:coat,k:.22},
        {a:[0,.01,.52],r:.215*thin,c:coat,k:.2},...(orca||fly?[]:[{a:[0,-.055,.70],b:[0,-.07,.92],r:.080,r2:.052,c:coat,k:.07}]),
        ...(fly?[]:[{a:[0,.20,.02],b:[0,orca?.62:.43,-.20],r:.09,r2:.03,w:.55,c:coat,k:.09}]),
        {a:[0,-.24*thin,.60],b:[0,-.20*thin,-.42],r:.19*thin,c:pale,paint:true,raise:.012},
        ...(orca?both(s=>({a:[s*.20,.10,.52],b:[s*.22,.11,.38],r:.060,c:pale,paint:true,raise:.012})):[]),
        ...(fly?[]:both(s=>({a:[s*.17,-.12,.24],b:[s*.42,-.27,.06],r:orca?.10:.075,r2:orca?.075:.036,c:coat,k:.06})))],56),skin,b);
      eyes(b,(orca?.205:.175)*thin,orca?.02:.05,orca?.62:.60,orca?.035:.042,.9);
      const tail=new THREE.Group();tail.position.set(0,.03,-.72);b.add(tail);
      const fluke=mesh(part("fluke"+kind,[{a:[0,0,.06],b:[0,0,-.06],r:.08,r2:.07,c:coat},...both(s=>({a:[0,0,-.05],b:[s*.30,0,-.22],r:.085,r2:.035,c:coat,k:.06}))],32),skin,tail);fluke.scale.y=.55;if(fly)fluke.rotation.z=Math.PI/2;
      const wings=fly?both(s=>{const w=new THREE.Group();w.position.set(s*.12,.06,.20);const m=mesh(part("finWing",[{a:[0,0,0],b:[.62,0,-.26],r:.07,r2:.17,c:0xa9cdd2},{a:[.1,0,-.06],b:[.60,0,-.46],r:.05,r2:.10,c:0x8fb8c2,k:.08}],34),skin,w);m.scale.set(s,.18,1);b.add(w);return w;}):[];
      return step=>{tail.rotation.x=fly?0:step*.38;tail.rotation.y=fly?step*.4:0;wings.forEach((w,i)=>{w.rotation.z=(i?-1:1)*(.30+step*.30);});};
    },{turn:Math.PI/2});
  }
  function insect(color,night=false){
    if(night){                       // 螢火蟲:一顆發亮的小黏土球
      const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:0xf4e27a,transparent:true});g.add(new THREE.Mesh(new THREE.SphereGeometry(.055,12,10),m));
      g.userData={paint(){},dispose(){},sprite:{center:{set(){}},material:m}};return g;
    }
    return critter(.42,b=>{
      mesh(new THREE.CapsuleGeometry(.055,.30,6,12),clay(0x3a2d28),b,0,.42,0).rotation.x=Math.PI/2;
      mesh(new THREE.SphereGeometry(.075,14,10),clay(0x3a2d28),b,0,.44,.23);eyes(b,.045,.475,.28,.030);
      const c=hex(color),wing=part("fly"+c,[{a:[.10,0,.06],b:[.40,0,.20],r:.09,r2:.19,c},{a:[.10,0,-.06],b:[.32,0,-.22],r:.08,r2:.145,c:shade(c,.82),k:.03},{a:[.44,0,.22],r:.075,c:0xfff0d2,paint:true,raise:.012}],34);
      const wings=both(s=>{const w=new THREE.Group();w.position.set(s*.02,.44,0);const m=mesh(wing,skin,w);m.scale.set(s,.22,1);b.add(w);return w;});
      return step=>{wings.forEach((w,i)=>{w.rotation.z=(i?-1:1)*(.15+Math.abs(step)*1.05);});};
    });
  }
  function bee(){
    return critter(.30,b=>{
      mesh(part("bee",[{a:[0,.45,-.14],b:[0,.45,.10],r:.21,r2:.20,c:0xe9b23e},{a:[0,.47,.30],r:.15,c:0xe9b23e,k:.06},...[-.24,-.02].map(z=>({a:[0,.45,z],r:.30,c:0x3a2d28,paint:true,clip:[z-.045,z+.045],raise:.01}))],28),skin,b);
      eyes(b,.075,.51,.40,.05);
      const wings=both(s=>{const w=mesh(new THREE.SphereGeometry(.17,14,10),clay(0xf3f1e6),b,s*.17,.68,-.04);w.scale.set(1.25,.16,.8);w.castShadow=false;return w;});
      return (step,_,look)=>{b.rotation.y=-Math.max(-1,Math.min(1,look))*Math.PI/2;wings.forEach((w,i)=>{w.rotation.z=(i?-1:1)*(.45+step*.5);});};
    });
  }
  function catchArt(kind,color,stripe){
    const c=hex(color);
    return critter(1.15,b=>{
      if(kind==="star"){
        const arms=[0,1,2,3,4].map(i=>Math.PI/2+i*1.2566);
        mesh(part("star"+c,[{a:[0,0,0],r:.17,c},...arms.map(a=>({a:[0,0,0],b:[Math.cos(a)*.44,Math.sin(a)*.44,0],r:.145,r2:.062,c,k:.06})),
          ...arms.flatMap(a=>[.13,.25,.36].map(r=>({a:[Math.cos(a)*r,Math.sin(a)*r,.13-r*.14],r:.030,c:0xf6dcae,paint:true,raise:.014})))],46),skin,b).scale.z=.62;
        return;
      }
      if(kind==="octo"){
        mesh(part("octo"+c,[{a:[0,.10,0],r:.27,c},...[0,1,2,3,4,5,6,7].flatMap(i=>{const a=i*.785+.2,x=Math.cos(a),z=Math.sin(a);return [{a:[x*.14,-.10,z*.14],b:[x*.30,-.27,z*.30],r:.085,r2:.06,c,k:.06},{a:[x*.30,-.27,z*.30],b:[x*.46,-.20,z*.46],r:.06,r2:.03,c,k:.04}];})],50),skin,b);
        eyes(b,.11,.15,.235,.066);return;
      }
      if(kind==="crab"){
        mesh(part("ccrab"+c,[{a:[0,0,0],r:.19,w:1.55,c},...both(s=>({a:[s*.26,.04,.06],b:[s*.40,.17,.10],r:.05,c,k:.03})),...both(s=>({a:[s*.42,.25,.10],r:.10,c,k:.04})),...both(s=>({a:[s*.36,.32,.10],b:[s*.34,.42,.10],r:.045,r2:.02,c,k:.02})),...both(s=>({a:[s*.47,.32,.10],b:[s*.48,.41,.10],r:.045,r2:.02,c,k:.02})),
          ...both(s=>({a:[s*.08,.14,.09],b:[s*.09,.27,.11],r:.03,c,k:.02})),...[-.12,0,.12].flatMap(z=>both(s=>({a:[s*.24,-.06,z],b:[s*.44,-.20,z*1.4],r:.036,r2:.018,c,k:.02})))],52),skin,b);
        eyes(b,.09,.30,.125,.052,.1);return;
      }
      const puff=kind==="puffer",band=hex(stripe||0xdcb97e);
      mesh(part("fish"+kind+c+band,[...(puff?[{a:[-.04,0,0],r:.29,c},...Array.from({length:18},(_,i)=>{const y=1-2*(i+.5)/18,r=Math.sqrt(1-y*y),a=i*2.4;return {a:[-.04+Math.cos(a)*r*.27,y*.27,Math.sin(a)*r*.27],b:[-.04+Math.cos(a)*r*.37,y*.37,Math.sin(a)*r*.37],r:.030,r2:.010,c:shade(c,.8),k:.02};})]
        :[{a:[-.24,0,0],b:[.12,.01,0],r:.20,r2:.17,c},{a:[.12,.01,0],b:[.34,0,0],r:.17,r2:.05,c,k:.08},{a:[-.02,.18,0],b:[.12,.30,0],r:.07,r2:.035,c:band,k:.05},{a:[-.03,0,0],r:.3,clip:[-9,9],c,k:.01,paint:true},
          {a:[-.04,.20,0],b:[-.04,-.20,0],r:.075,c:band,paint:true,raise:.012},{a:[-.04,.1,.17],b:[-.04,-.1,.17],r:.07,c:band,paint:true,raise:.012},{a:[-.04,.1,-.17],b:[-.04,-.1,-.17],r:.07,c:band,paint:true,raise:.012}]),
        {a:[.32,0,0],b:[.50,.17,0],r:.06,r2:.05,c:band,k:.05},{a:[.32,0,0],b:[.50,-.17,0],r:.06,r2:.05,c:band,k:.05}],50),skin,b);
      for(const s of [1,-1]){const e=eyeball(.062,null);e.position.set(-.27,.07,s*(puff?.20:.135));e.rotation.y=s>0?-.35:Math.PI+.35;b.add(e);}
    },{lift:kind==="star"?0:.28});
  }

  /* ---------- ② 街區的黏土浮雕 ---------- */
  const lathe=(profile,seg=64)=>new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),seg);
  function hexSlab(radius,height,flare=.3){       // 六角形平台:角揉圓、上下緣有圓弧(頂面在 y=height/2,和原本的圓柱一樣)
    const s=new THREE.Shape(),n=6,c=.55,at=k=>[Math.sin(k*Math.PI/3)*radius,Math.cos(k*Math.PI/3)*radius],bevel=.20;
    for(let k=0;k<n;k++){
      const p=at(k),a=at(k+5),b=at(k+1),t=c/radius,q=[p[0]+(a[0]-p[0])*t,p[1]+(a[1]-p[1])*t],r=[p[0]+(b[0]-p[0])*t,p[1]+(b[1]-p[1])*t];
      s[k?"lineTo":"moveTo"](...q);s.quadraticCurveTo(...p,...r);
    }
    const g=new THREE.ExtrudeGeometry(s,{depth:height-bevel*2,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:5,bevelOffset:-bevel*.4,curveSegments:6});
    g.rotateX(-Math.PI/2);g.translate(0,-height/2+bevel,0);
    const p=g.attributes.position;for(let i=0;i<p.count;i++){const k=1+flare/radius*(.5-p.getY(i)/height);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k);}
    return g;
  }
  const blurred=(a,n,r)=>{      // 兩個方向各抹一次
    const out=new Float32Array(a.length),tmp=new Float32Array(a.length);
    for(const [src,dst,dx,dy] of [[a,tmp,1,0],[tmp,out,0,1]])for(let y=0;y<n;y++)for(let x=0;x<n;x++){let s=0;for(let i=-r;i<=r;i++){const u=x+dx*i,v=y+dy*i;if(u>=0&&v>=0&&u<n&&v<n)s+=src[v*n+u];}dst[y*n+x]=s/(2*r+1);}
    return out;
  };
  function plaque(color){       // 底盤:科別顏色的一圈黏土條、奶油色圓盤、葉子花邊;圖案載入後用 stamp 壓上去
    const g=new THREE.Group();
    mesh(lathe([[4.28,-.06],[4.24,.05],[4.12,.10],[3.6,.10],[0,.10]]),clay(0xf6ead0),g);
    const ring=mesh(new THREE.TorusGeometry(4.28,.23,14,72),clay(shade(color,.92)),g,0,.06,0);ring.rotation.x=Math.PI/2;
    const leaves=[],blob=(a,r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r];
    for(const s of [1,-1])for(let j=0;j<7;j++){const a=s*(.24+j*.17);leaves.push({a:blob(a,4.22,.28),b:blob(a+s*.085,j%2?4.72:3.86,.24),r:.155,r2:.045,c:j%2?0x5f8f3c:0x8db04a,k:.03,sharp:60});}
    for(let i=0;i<6;i++){const a=i*1.047;leaves.push({a:[Math.sin(a)*.24,.36,4.26+Math.cos(a)*.24],r:.165,c:0xfbf3e2,k:.03,sharp:120});}
    leaves.push({a:[0,.46,4.26],r:.13,c:0xf0ab35,k:.01,sharp:300});
    mesh(part("garland",leaves,120),skin,g);
    g.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.raycast=()=>{};}});
    g.userData.stamp=im=>{
      if(!im)return;const n=128,W=5.9,seg=60;
      const c=document.createElement("canvas");c.width=c.height=n;const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(im,0,0,n,n);
      let px;try{px=x.getImageData(0,0,n,n).data;}catch(e){px=null;}             // 直接雙擊打開網頁時讀不到圖片的像素,就貼平的
      const art=document.createElement("canvas");art.width=art.height=512;art.getContext("2d").drawImage(im,0,0,512,512);
      const map=new THREE.CanvasTexture(art);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
      const geo=new THREE.PlaneGeometry(W,W,seg,seg);geo.rotateX(-Math.PI/2);
      if(px){
        const alpha=new Float32Array(n*n);for(let i=0;i<n*n;i++)alpha[i]=px[i*4+3]/255;
        const soft=blurred(blurred(alpha,n,5),n,4),p=geo.attributes.position;
        for(let i=0;i<p.count;i++){
          const u=Math.min(n-1,Math.round((p.getX(i)/W+.5)*(n-1))),v=Math.min(n-1,Math.round((p.getZ(i)/W+.5)*(n-1))),k=Math.max(0,(soft[v*n+u]-.42)/.58);
          p.setY(i,.05+.40*Math.sqrt(k));            // 邊緣貼著底盤,中間鼓起來
        }
        geo.computeVertexNormals();
      }
      const mat=clayMaterial({map,alphaTest:.5,roughness:.55,bumpMap:map,bumpScale:3.2},.9,2.4);
      const m=mesh(geo,mat,g,0,.10,0);m.castShadow=m.receiveShadow=true;m.raycast=()=>{};
    };
    return g;
  }

  /* ---------- ③ 揉圓、換成黏土 ---------- */
  const molds=new Map(),scaleOf=V(0,0,0);
  const once=(key,make)=>{if(!molds.has(key))molds.set(key,make());return molds.get(key);};
  const arc=(cx,cy,r,from,to,n=3)=>Array.from({length:n+1},(_,i)=>{const a=from+(to-from)*i/n;return [cx+Math.cos(a)*r,cy+Math.sin(a)*r];});
  function lump(r,k){           // 小石頭、花苞:不規則的黏土球
    const g=new THREE.SphereGeometry(r,16,12),p=g.attributes.position,v=V(0,0,0);
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).divideScalar(r);const d=1+.09*Math.sin(v.x*2.7+k)+.08*Math.sin(v.y*3.1+k*2.1)+.08*Math.sin(v.z*2.9+k*1.3);p.setXYZ(i,v.x*r*d,v.y*r*d,v.z*r*d);}
    g.computeVertexNormals();
    const N=g.attributes.normal,row=17;for(let j=0;j<=12;j++){const a=j*row,b=a+16;for(const f of ["X","Y","Z"]){const m=(N["get"+f](a)+N["get"+f](b))/2;N["set"+f](a,m);N["set"+f](b,m);}}     // 接縫兩側的法線一樣,看不到線
    return g;
  }
  function soften(g,world){
    const q=g.parameters,t=g.type;if(!q||g instanceof RoundedBox)return null;      // 本來就有圓角的方塊,parameters 永遠寫 1×1×1,不能拿來重做
    if(t==="BoxGeometry"){
      const {width:w,height:h,depth:d}=q,least=Math.min(w,h,d);if(Math.max(w,h,d)*world<.22||least<=0)return null;
      const r=Math.min(least*.42,.16/world);
      return once(["box",w,h,d,r.toFixed(4)].join(),()=>new RoundedBox(w,h,d,least*world<.12?1:2,r));
    }
    if((t==="CylinderGeometry"||t==="ConeGeometry")&&!q.openEnded&&q.thetaLength>6.28){
      const top=t==="ConeGeometry"?0:q.radiusTop,low=t==="ConeGeometry"?q.radius:q.radiusBottom,h=q.height,seg=q.radialSegments,big=Math.max(top,low);
      if((seg<8&&big*world>.5)||big*world<.03)return null;
      const at=Math.min(top*.45,h*.4,.14/world),al=Math.min(low*.45,h*.4,.14/world),tip=Math.min(big*.16,.10/world);
      return once(["cyl",top,low,h,seg,at.toFixed(4),al.toFixed(4)].join(),()=>lathe([[0,-h/2],...(low?arc(low-al,-h/2+al,al,-Math.PI/2,0):[[tip*.7,-h/2+tip*.3],[tip,-h/2+tip]]),...(top?arc(top-at,h/2-at,at,0,Math.PI/2):[[tip,h/2-tip*1.3],[tip*.7,h/2-tip*.7]]),[0,h/2-(top?0:tip*.5)]],Math.max(seg,12)));
    }
    if((t==="IcosahedronGeometry"||t==="DodecahedronGeometry"||t==="OctahedronGeometry")&&q.detail<2)return once(["lump",q.radius,t].join(),()=>lump(q.radius,t.length+q.radius*7));
    return null;
  }
  function mold(root,skip=new Set()){
    const seen=new Set(),box=new THREE.Box3(),mid=V(0,0,0),dim=V(0,0,0);
    (function walk(o){
      if(skip.has(o))return;
      if(o.isMesh&&!o.isSkinnedMesh&&!o.userData.plain&&!o.userData.fur&&o.geometry&&!o.geometry.userData.molded){
        const list=[].concat(o.material),g=o.geometry,shaped=list.every(m=>m.isMeshStandardMaterial||(m.isMeshBasicMaterial&&!m.map));
        if(shaped&&!(g.type!=="BoxGeometry"&&(list.length>1||list[0].map))){
          o.getWorldScale(scaleOf);const world=Math.max(scaleOf.x,scaleOf.y,scaleOf.z)||1,n=soften(g,world);
          if(n){
            g.computeBoundingBox();g.boundingBox.getCenter(mid);n.computeBoundingBox();n.boundingBox.getSize(dim);
            g.boundingBox.getSize(scaleOf);
            const near=Math.abs(dim.x-scaleOf.x)<.3*scaleOf.x&&Math.abs(dim.y-scaleOf.y)<.3*scaleOf.y&&Math.abs(dim.z-scaleOf.z)<.3*scaleOf.z;          // 做好之後又轉過、縮放過的零件不換
            if(near||g.type.startsWith("Ico")||g.type.startsWith("Dod")||g.type.startsWith("Oct")){
              let use=n;if(mid.length()>1e-3){use=n.clone();const c=n.boundingBox.getCenter(V(0,0,0));use.translate(mid.x-c.x,mid.y-c.y,mid.z-c.z);}
              use.parameters=g.parameters;use.userData.molded=true;o.geometry=use;
            }
          }
        }
        for(const m of list){
          if(seen.has(m)||!m.isMeshStandardMaterial)continue;seen.add(m);
          if(m.flatShading){m.flatShading=false;m.needsUpdate=true;}
          if(m.metalness>=.3&&!m.transparent){m.metalness=.12;m.roughness=Math.max(.45,m.roughness);}
        }
      }
      for(const c of o.children)walk(c);
    })(root);
    set.dress(root,false,skip,1.5);
    return root;
  }

  /* ---------- ④ 草地上的小東西 ---------- */
  let seed=6151;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const pebble=lump(1,2.2),stoneMat=clayMaterial({roughness:.9},1.4),petalMat=clayMaterial({roughness:.6},.5),bloom=(()=>{      // 五片花瓣加花心,做成一個形狀
    const P=[],N=[],C=[],I=[],ball=new THREE.SphereGeometry(1,9,6),p=ball.attributes.position,put=(x,y,z,a,b,c,core)=>{const f=P.length/3;for(let i=0;i<p.count;i++){P.push(x+p.getX(i)*a,y+p.getY(i)*b,z+p.getZ(i)*c);const n=V(p.getX(i)/a,p.getY(i)/b,p.getZ(i)/c).normalize();N.push(n.x,n.y,n.z);C.push(...(core?[1,.62,.12]:[1,1,1]));}for(const i of ball.index.array)I.push(f+i);};
    for(let i=0;i<5;i++){const a=i*1.2566;put(Math.cos(a)*.085,.17,Math.sin(a)*.085,.068,.03,.068);}put(0,.19,0,.045,.035,.045,true);
    const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(P,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3));g.setAttribute("color",new THREE.Float32BufferAttribute(C,3));g.setIndex(I);return g;})();
  const bloomMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6});
  function garden(radius,ok,edgeOK){
    const g=new THREE.Group(),o=new THREE.Object3D(),c=new THREE.Color(),lawn=radius-2.25;
    g.add(set.tufts(lawn+1.35,ok,Math.round(3.1*lawn*lawn)));
    const spots=[];for(let k=0;k<26;k++){const a=rand()*6.283,r=Math.sqrt(rand())*(lawn-1),x=Math.sin(a)*r,z=Math.cos(a)*r,hue=[0xfff4e2,0xf09aa8,0xf6c54a,0xe8794f,0xb99bd8][k%5];
      for(let i=0;i<6;i++){const u=x+(rand()-.5)*1.7,v=z+(rand()-.5)*1.7;if(Math.hypot(u,v)<lawn-.3&&ok(u,v))spots.push([u,v,hue]);}}
    const flowers=new THREE.InstancedMesh(bloom,bloomMat,Math.max(1,spots.length));flowers.count=spots.length;
    spots.forEach(([x,z,h],i)=>{o.position.set(x,.02,z);o.rotation.set((rand()-.5)*.3,rand()*6,(rand()-.5)*.3);o.scale.setScalar(1.1+rand()*.6);o.updateMatrix();flowers.setMatrixAt(i,o.matrix);flowers.setColorAt(i,c.set(h));});
    const rim=[];for(let a=0;a<6.283;a+=(.20+rand()*.34)/lawn*1.5){const r=lawn+(rand()-.5)*.16,x=Math.sin(a)*r,z=Math.cos(a)*r;if(edgeOK(x,z))rim.push([x,z,a]);}
    const stones=new THREE.InstancedMesh(pebble,stoneMat,Math.max(1,rim.length));stones.count=rim.length;
    rim.forEach(([x,z,a],i)=>{const w=.13+rand()*.13;o.position.set(x,.03,z);o.rotation.set(0,a+(rand()-.5)*.6,0);o.scale.set(w*1.2,.075+rand()*.05,w);o.updateMatrix();stones.setMatrixAt(i,o.matrix);stones.setColorAt(i,c.setHSL(.085+rand()*.03,.10+rand()*.12,.50+rand()*.22));});
    for(const m of [flowers,stones]){m.castShadow=m.receiveShadow=true;m.raycast=()=>{};g.add(m);}
    return g;
  }
  return {pet,gull,swimmer,insect,bee,catchArt,plaque,hexSlab,mold,garden,clay};
}
