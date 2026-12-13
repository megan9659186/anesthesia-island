/* 牧場以水彩網格繪製大動物，Canvas 負責騎士和小動物圖層。 */
function createRanchAnimalBuilders(THREE,inkWorld) {
  const paintedArt=createPaintedRanchArt(THREE,inkWorld.subject);
  const ink="#35231a", thin="#754c34";
  const outline=3.1;
  const path=(c,d,fill,stroke=ink,width=outline)=>{
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p);}
  };
  const oval=(c,x,y,rx,ry,fill,stroke=ink)=>{
    const p=new Path2D();
    p.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    c.fillStyle=fill;c.fill(p);
    if(stroke){c.strokeStyle=stroke;c.lineWidth=outline;c.stroke(p);}
  };
  const sketch=(c,d,stroke=thin,width=1.38)=>path(c,d,null,stroke,width);
  function eye(c,x,y,open,small=false){
    if(open<.35){sketch(c,`M${x-5} ${y+2} q5 3 10 0`,ink,2.3);return;}
    oval(c,x,y,small?5:6.6,small?5.9:7.7,"#f5dfba",ink);
    oval(c,x-1.2,y+1,small?3.2:4.5,small?4:5.2,"#2d201a",null);
    oval(c,x+.5,y-1.9,1.48,1.60,"#fff4d5",null);
  }

  function rider(c){
    path(c,"M163 102 q-11 -14 -5 -28 l22 -5 q7 13 4 26 l-5 18 q-2 5 -9 2Z","#3b7773",ink,2.2);
    path(c,"M168 101 Q176 103 175 112 l-5 17 q-3 6-12 3 l-5-4 l9-4Z","#304952",ink,2.4);
    path(c,"M171 84 Q163 80 156 87 L145 96 Q139 96 137 91 Q148 81 155 75 Q163 72 171 76Z","#5d9a86",ink,2.1);
    oval(c,165,62,13,15,"#e6b38e");
    path(c,"M151 63 Q146 51 155 44 Q164 36 174 43 Q183 48 179 62 Q167 57 152 63Z","#619685");
    sketch(c,"M157 65 h2 m0 6 q3 2 6 0",ink,1.5);
  }

  const specs={
    horse:[3.55,1.23,.58],
    pinto:[3.45,1.23,.58],
    grey:[3.55,1.23,.58],
    donkey:[3.12,1.20,.48],
    cow:[2.85,1.20,.49],
    sheep:[1.90,1.13,.30],
    rabbit:[1.16,.55,.21],
    collie:[1.80,.26,0],
  };
  const depth=new THREE.Vector3();
  const cameraDirection=new THREE.Vector3();
  const facing=new THREE.Quaternion();

  function create(kind,color){
    const [h,graze,drop]=specs[kind];
    const g=new THREE.Group();
    const hd=new THREE.Group();
    const jaw=new THREE.Group();
    const tl=new THREE.Group();
    const eyelid=new THREE.Group();
    const legs=Array.from({length:4},()=>new THREE.Group());
    let riderLayer=null;
    if(kind==="horse"){
      const canvas=document.createElement("canvas");
      canvas.width=384; canvas.height=288;
      const map=new THREE.CanvasTexture(canvas);
      map.colorSpace=THREE.SRGBColorSpace;
      map.generateMipmaps=false;
      map.minFilter=THREE.LinearFilter;
      riderLayer=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,alphaTest:.45,toneMapped:false}));
      riderLayer.center.set(.50,.038);
      riderLayer.visible=false;
      g.add(riderLayer);
      inkWorld.protect(riderLayer);
    }
    const mark=new THREE.Mesh(new THREE.CircleGeometry(1,26),
      new THREE.MeshBasicMaterial({color:0x403522,transparent:true,opacity:.17,depthWrite:false}));
    mark.rotation.x=-Math.PI/2; mark.position.y=.039; mark.scale.set(h*.235,h*.37,1);
    mark.raycast=()=>{};
    g.add(mark);
    const illustration=paintedArt(kind,g,h,color);
    let last="",side=1;
    const a={g,hd,jaw,tl,legs,h,graze,drop,look:[eyelid],hop:kind==="rabbit",
      ...(kind==="horse"&&{saddle:{y:2.67,z:.025}})};
    // 每個週期先支撐，再抬腳回擺。前後足錯開四分之一圈，快跑才換對角步。
    const stride={cow:.43,sheep:.46,donkey:.48,rabbit:.78,collie:.84}[kind]||.51;
    a.bob=0;
    a.gait=(distance,dt,speed)=>{
      const trot=(kind==="collie"&&speed>2)||speed>3.5;
      const length=h*stride*(trot&&kind!=="collie"?1.65:1);
      a.ph+=distance/length*2*Math.PI;
      const cycle=a.ph/(2*Math.PI)%1;
      const settle=1-Math.exp(-dt*15);
      const hop=Math.sin(Math.PI*Math.min(1,cycle/.78));
      a.bob+=((distance?(a.hop?.18*hop:.009*(1-Math.cos(4*Math.PI*cycle)))*h:0)-a.bob)*settle;
      legs.forEach((leg,i)=>{
        const phase=(cycle+(trot?[0,.5,.5,0]:[0,.5,.25,.75])[i])%1;
        const contact=trot?.46:.62;
        const swing=Math.max(0,(phase-contact)/(1-contact));
        let reach=phase<contact?1-2*phase/contact:-Math.cos(Math.PI*swing);
        let lift=Math.sin(Math.PI*swing);
        if(a.hop){
          reach=(i<2?1:-1)*Math.sin(2*Math.PI*cycle);
          lift=i<2?hop:Math.max(0,Math.sin(2*Math.PI*(cycle-.32)));
        }
        leg.rotation.x=distance?reach*(trot?.34:.29):leg.rotation.x*(1-settle);
        leg.userData.lift=distance?lift:(leg.userData.lift||0)*(1-settle);
      });
    };
    a.redraw=camera=>{
      depth.copy(g.position).project(camera);
      if(depth.z>1||Math.abs(depth.x)>1.35||Math.abs(depth.y)>1.40)return;
      camera.getWorldDirection(cameraDirection).negate();
      const across=Math.sin(g.rotation.y)*cameraDirection.z-Math.cos(g.rotation.y)*cameraDirection.x;
      if(Math.abs(across)>.12)side=across>0?-1:1;
      const flatten=.84+.16*Math.abs(across);
      const q=(n,step)=>Math.round(n/step)*step;
      const pose={bob:q(a.bob/h,.002),lift:legs.map(l=>q(l.userData.lift||0,.04)),
        legs:legs.map(l=>q(l.rotation.x,.012)),tail:q(tl.rotation.z,.07),
        head:q(hd.rotation.x*.86,.055),chew:q(jaw.rotation.x*32,.95),open:q(eyelid.scale.y,.22)};
      const art=illustration.render(camera,pose,side,flatten);
      if(!riderLayer)return;
      riderLayer.visible=art.ready&&!!a.ride;
      if(!riderLayer.visible)return;
      riderLayer.scale.set(art.width,art.height,1);
      g.getWorldQuaternion(facing).invert();
      riderLayer.position.copy(cameraDirection).multiplyScalar(.035).addScaledVector(depth.set(0,1,0).applyQuaternion(camera.quaternion),a.bob).applyQuaternion(facing);
      if(side===last)return;
      last=side;
      const map=riderLayer.material.map;
      const c=map.image.getContext("2d");
      c.setTransform(side*1.2,0,0,1.2,side>0?0:384,0);
      c.clearRect(0,0,320,240);
      c.lineJoin="round"; c.lineCap="round";
      c.translate((art.seat[0]-.54)*320,(art.seat[1]-.422)*240);
      rider(c);
      map.needsUpdate=true;
    };
    return a;
  }
  function smallFigure(size,draw){
    const g=new THREE.Group();
    const canvas=document.createElement("canvas");
    canvas.width=128; canvas.height=96;
    const c=canvas.getContext("2d");
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.generateMipmaps=false;
    map.minFilter=THREE.LinearFilter;
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,alphaTest:.44,transparent:true,toneMapped:false}));
    sprite.scale.set(size,size*.75,1);
    sprite.center.set(.5,.14);
    g.add(sprite);
    let drawn="";
    g.userData.paint=(look=1,pose=0,detail=0)=>{
      const step=Math.round(pose*8)/8, facing=look<0?-1:1;
      const accent=Math.round(detail);
      const key=`${facing}/${step}/${accent}`;
      if(key===drawn)return;
      drawn=key;
      c.setTransform(facing,0,0,1,facing<0?128:0,0);
      c.clearRect(0,0,128,96);
      c.lineCap="round"; c.lineJoin="round";
      draw(c,step,accent);
      map.needsUpdate=true;
    };
    g.userData.paint();
    g.userData.sprite=sprite;
    g.userData.dispose=()=>{map.dispose();sprite.material.dispose();};
    return g;
  }

  function hen(color){
    const hue=`#${color.toString(16).padStart(6,"0")}`;
    return smallFigure(1.02,(c,peck)=>{
      sketch(c,"M59 66 l-3 15 h-9 M74 66 l-1 15 h-9","#a46c35",3.5);
      path(c,"M82 57 Q91 42 104 35 Q108 38 103 51 Q97 61 89 64Z",hue);
      path(c,"M36 58 Q36 40 55 39 Q79 38 94 51 Q96 71 77 75 Q48 79 36 58Z",hue);
      path(c,"M58 49 Q78 47 85 56 Q79 68 62 63 Q57 60 58 49Z",hue,thin,1.8);
      c.save();c.translate(45,53);c.rotate(-peck);
      path(c,"M-16 -14 q-3 -10 3 -12 q4 0 5 6 q7 -10 10 -6 q5 8 -2 13Z","#ba5948");
      oval(c,-7,-4,14,13,hue);
      path(c,"M-19 -6 L-32 2 L-17 5Z","#d2a44f");
      eye(c,-11,-7,1,true);c.restore();
    });
  }

  function bee(){
    return smallFigure(.32,(c,flap)=>{
      c.save();c.translate(64,66);c.scale(.87,1);
      path(c,`M-5 -5 Q-43 ${-15-flap*9} -38 ${-37-flap*14} Q-29 ${-49-flap*9} 0 -19
        Q14 -54 30 ${-48-flap*14} Q42 ${-32-flap*9} 9 -6Z`,"#dfe4c4");
      oval(c,0,0,29,18,"#dca743");
      sketch(c,"M1 -15 q-11 11-2 29 M13-12 q-7 10 1 22",ink,6);
      oval(c,-19,-2,14,14,"#dca743");
      eye(c,-22,-5,1,true); c.restore();
    });
  }

  function pet(cfg,size=1.42){
    const collar=/^#[a-f0-9]{6}$/i.test(cfg.col||"")?cfg.col:"#bd7465";
    return smallFigure(size,(c,step,headLift)=>{
      const turtle=cfg.kind==="turtle", seal=cfg.kind==="seal", crab=cfg.kind==="crab";
      c.save();c.translate(0,step*2);
      let x=40,y=43;
      if(turtle){
        const green="#839863";
        for(const [x,dir] of [[32,-1],[77,1]]){
          c.save();c.translate(x,65);c.rotate(step*.45*dir);
          path(c,`M0 0 q${dir*12} -2 ${dir*22} 14 q${-dir*11} 8 ${-dir*25} -6Z`,green);
          c.restore();
        }
        path(c,"M31 67 Q31 43 52 37 Q81 29 96 49 L106 68 Q90 80 56 77Z","#9d8055");
        path(c,"M34 65 Q49 39 71 42 Q90 41 99 65 Q72 75 34 65Z","#798e60");
        sketch(c,"M54 46 L62 56 L55 69 M62 56 L79 55 L86 66 M79 55 L81 46",thin,2);
        x=29;y=53-headLift;oval(c,x,y,17,15,green);
      }else if(crab){
        for(const x of [36,53,67,83])sketch(c,`M${x} 64 q${-7+step*4} 4 ${-10-step*5} 14`,ink,3);
        path(c,"M48 66 Q44 38 63 25 Q85 15 101 38 Q110 58 95 70Z","#d3a174");
        sketch(c,"M96 48 Q92 28 74 35 Q58 42 68 54 Q76 60 84 52 Q86 47 81 44",thin,2.2);
        oval(c,48,66,19,10,"#b86657");
        path(c,"M34 65 Q20 57 17 67 Q15 77 29 77 Q40 72 34 65Z","#b86657");
        sketch(c,"M41 62 L35 45 M51 62 L48 44",ink,3.5);
        x=35;y=43;eye(c,48,43,1,true);
      }else{
        const fur=seal?"#a5a19a":"#a37252", belly=seal?"#d6caba":"#ecd4a7";
        path(c,seal?"M86 62 Q101 60 113 50 Q116 67 106 74 L120 73 Q114 83 94 76Z":
          "M87 66 Q107 66 112 53 Q119 61 112 71 Q103 82 81 76Z",fur);
        path(c,"M38 56 Q58 43 88 52 Q107 58 102 69 Q95 83 63 77 Q39 79 29 66Z",fur);
        path(c,"M61 65 Q51 77 47 79 L62 79 Q71 73 73 65Z",fur,thin,2);
        if(!seal){oval(c,x-12,y-14,7,7,fur);oval(c,x+10,y-15,7,7,fur);}
        oval(c,x,y,20,18,fur);
        oval(c,x-8,y+7,12,9,belly,null);
        oval(c,x-15,y+5,4,3,ink,null);
        sketch(c,`M${x-11} ${y+11} q5 3 10-1 M${x-11} ${y+9} l-14-1`,thin,1.4);
      }
      eye(c,x,y,1,true);
      if(!crab&&cfg.acc!=="wild"){
        sketch(c,`M${x+13} ${y+9} q5 7 2 13`,collar,4);
        oval(c,x+17,y+21,3.1,3.3,"#e9bb63",thin);
      }
      if(cfg.acc==="bow")path(c,`M${x-1} ${y-15} q-13-11-12 2 q5 4 12 0 q10 6 11 -2 q-1-7-11 0Z`,collar,thin,1.8);
      if(cfg.acc==="hat")path(c,`M${x-19} ${y-13} q0-5 10-5 l3-10 q9-2 16 2 l3 8 q10 2 8 6 q-17 6-40-1Z`,"#d8ad68",thin,1.8);
      if(cfg.acc==="shades")path(c,`M${x-12} ${y-3} h24 l-3 8 q-8 3-11-4 q-2 7-8 4Z`,"#4b3e3e",ink,1.8);
      if(cfg.acc==="lei")for(let i=0;i<4;i++)oval(c,x+8+i*3,y+13+i*3,3.5,3.5,i%2?"#deb260":"#c17e84",thin);
      c.restore();
    });
  }

  const hex=(color)=>`#${color.toString(16).padStart(6,"0")}`;
  function gull(){
    return smallFigure(2.65,(c,flap)=>{
      const wing=44-flap*26;
      path(c,`M63 66 Q79 ${wing} 111 ${wing+1} Q102 ${wing+17} 79 68Z`,"#aaa59a");
      path(c,"M31 55 Q39 43 51 54 Q65 58 78 59 L110 70 Q94 76 84 70 Q61 83 43 73 Q32 68 31 55Z","#f6e9ce");
      path(c,"M33 57 L17 63 L34 66Z","#c79547");
      path(c,`M53 67 Q61 ${wing-5} 102 ${wing-9} Q91 ${wing+8} 83 ${wing+11} Q91 ${wing+9} 93 ${wing+12} Q85 ${wing+24} 68 73Z`,"#e5dac0");
      path(c,`M84 ${wing-7} Q97 ${wing-12} 102 ${wing-9} Q91 ${wing+8} 83 ${wing+11} L88 ${wing+7} L80 ${wing+6}Z`,"#64574b",null);
      oval(c,40,57,2.7,2.9,ink,null);
      sketch(c,"M51 70 q5 3 12 1");
    });
  }

  function swimmer(kind){
    const orca=kind==="orca", flying=kind==="flying";
    return smallFigure(orca?6.3:flying?2.2:3.7,(c,stroke)=>{
      const coat=orca?"#494643":flying?"#74929a":"#78929b";
      const pale=orca?"#f4e6ca":"#c8c9b3";
      const tail=58+stroke*12;
      path(c,`M87 61 Q101 58 107 ${tail} Q113 ${tail-11} 123 ${tail-9}
        Q121 ${tail+0} 116 ${tail+5} Q120 ${tail+7} 122 ${tail+13} Q111 ${tail+10} 106 ${tail+8} L86 70Z`,coat);
      path(c,orca?"M51 51 Q57 23 61 13 Q68 22 66 40 L74 53Z":"M53 52 Q62 33 76 32 Q67 40 72 53Z",coat);
      path(c,orca?"M18 54 Q26 42 46 42 Q72 44 90 58 L108 65 Q101 73 91 69 Q67 79 36 74 Q17 68 18 54Z":
        "M17 54 Q28 43 46 45 Q69 43 90 58 L108 65 Q97 73 89 69 Q64 78 37 72 Q28 69 25 64 L12 64 Q6 60 17 54Z",coat);
      path(c,"M18 61 Q42 65 58 66 Q76 67 91 63 L102 65 Q85 74 66 73 Q37 79 18 65Z",pale,null);
      if(orca)path(c,"M29 54 Q36 47 47 48 Q42 59 31 60Z",pale,null);
      path(c,flying?`M40 58 Q45 ${25-stroke*9} 91 ${19-stroke*9} Q87 ${39-stroke*8} 58 65Z`:
        "M52 61 Q63 67 57 81 Q51 78 48 66Z",flying?"#a9c2be":coat);
      if(flying)sketch(c,`M49 56 L80 ${24-stroke*9} M53 59 L81 ${35-stroke*8}`,thin,1.1);
      oval(c,orca?25:28,55,2.1,2.5,ink,null);
      sketch(c,"M14 62 q10 1 18-1",ink,1.3);
    });
  }

  function insect(color,night=false){
    return smallFigure(night?.31:.61,(c,flap)=>{
      const width=19+Math.abs(flap)*29;
      if(night)oval(c,64,61,22,19,"#dbc35b58",null);
      for(const side of [-1,1]){
        c.save();c.translate(64,58);c.scale(side,1);
        path(c,`M1 5 Q${width} 26 ${width+1} 2 Q${width+10} -24 ${width*.72} -25 Q${width*.4} -30 1 -5Z`,hex(color));
        if(!night)sketch(c,`M4 -2 Q${width*.45} -9 ${width*.76} -19 M5 2 L${width*.75} 9`,thin,1.8);
        c.restore();
      }
      oval(c,64,59,5,12,night?"#dcc253":ink);
      sketch(c,"M62 49 q-2 -7-7-7 M66 49 q3-7 7-7",ink,1.7);
    });
  }

  function catchArt(kind,color,stripe){
    return smallFigure(1.82,(c)=>{
      const hue=hex(color);
      if(kind==="star"){
        const points=Array.from({length:10},(_,i)=>{
          const angle=i*Math.PI/5-Math.PI/2,r=i%2?15:39;
          return `${64+Math.cos(angle)*r} ${47+Math.sin(angle)*r}`;
        });
        path(c,`M${points.join("L")}Z`,hue);
        for(let i=0;i<5;i++)oval(c,64+Math.cos(i*1.257)*9,47+Math.sin(i*1.257)*9,2.3,2.3,"#f1cd96",null);
      }else if(kind==="octo"){
        for(let i=0;i<8;i++){const x=30+i*10;sketch(c,`M${49+i*4} 55 Q${x} 76 ${x-4} ${67+i%3*5}`,ink,10);sketch(c,`M${49+i*4} 55 Q${x} 76 ${x-4} ${67+i%3*5}`,hue,6);}
        oval(c,64,49,25,22,hue);eye(c,55,49,1,true);eye(c,73,49,1,true);
      }else if(kind==="crab"){
        for(const side of [-1,1]){
          c.save();c.translate(64,52);c.scale(side,1);
          sketch(c,"M11 5 l24 11 m-20-8 l10 15 m-13-24 l20-15",ink,4);
          path(c,"M28 -13 q-2 -10 7 -15 l4 9 l8-5 q3 11-7 16Z",hue);
          c.restore();
        }
        oval(c,64,52,25,15,hue);
        for(const x of [55,73]){sketch(c,`M${x} 46 v-11`,ink,3);oval(c,x,35,4,4,hue);oval(c,x,35,1.7,2,ink,null);}
      }else{
        const round=kind==="puffer";
        path(c,"M79 46 Q92 38 107 34 L103 50 L108 64 Q94 62 79 56Z",hue);
        if(round){
          oval(c,57,50,29,26,hue);
          for(let i=0;i<12;i++){const a=i*Math.PI/6,x=57+Math.cos(a)*27,y=50+Math.sin(a)*24;
            sketch(c,`M${x} ${y} l${Math.cos(a)*6} ${Math.sin(a)*6}`,ink,2);}
        }else{
          path(c,"M24 50 Q43 24 73 39 Q84 42 89 51 Q61 76 28 57Z",hue);
          const band=hex(stripe||0xdcb97e);
          path(c,"M48 35 q7-1 12 1 q-10 13-3 30 l-10-1 q-8-14 1-30Z",band,null);
          sketch(c,"M59 51 q12 2 12 8 q-11 4-18-2");
        }
        eye(c,39,48,1,true);
      }
    });
  }

  const animals=Object.fromEntries(Object.keys(specs).map(kind=>[kind,color=>create(kind,color)]));
  return {...animals,hen,bee,pet,gull,swimmer,insect,catchArt};
}
