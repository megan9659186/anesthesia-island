/* 下雪與積雪
   ① 飄雪:雪花的位置在顯示卡上算,跟著鏡頭走;鏡頭遠近都看得到差不多密的雪。
      網站用平行投影的鏡頭,點的大小要自己算成像素(PointsMaterial 的 size 會變成小於 1 像素,等於沒畫)。
   ② 薄雪:所有 MeshStandardMaterial 朝上的面(屋頂、樹、石頭、柵欄、平台邊)慢慢變白。一個共用的變數控制,不用改每個材質、也不會多編譯程式。
      會動的東西(小麻、動物、寵物)、科別圖案、田裡的土要呼叫 off() 才不會變白;室內用 dry 的範圍擋掉。
   ③ 雪毯:每座島一張會越堆越厚的雪,樹和石頭旁邊堆得高一點。第一次下雪時才做。
      每座島有一張「鏟雪地圖」(每格 .42):R 是上次鏟到這裡時已經下了多少雪、G 是推到路邊的雪堤、B 是不積雪的地方。
      某個地方現在的雪 = min(1, 下了多少 - R) - 融化,所以鏟過的地方會再慢慢積起來,不必每格更新整張地圖。 */
function makeSnow(THREE,{top}){
  const amount={x:0,y:0,z:0,w:0}, none={x:0,y:0,z:0,w:0};      // x:積雪覆蓋的程度 0~1,y:雪毯的厚度(世界單位)。普通物件:材質複製設定時會共用同一個,不會各自一份
  for(const k of ["standard","physical"]) THREE.ShaderLib[k].uniforms.uSnow={value:amount};
  const noise=`
    float snHash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
    float snNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(snHash(i),snHash(i+vec2(1,0)),f.x),mix(snHash(i+vec2(0,1)),snHash(i+vec2(1,1)),f.x),f.y);}`;
  const C=THREE.ShaderChunk, pars=C.lights_physical_pars_fragment, body=C.lights_physical_fragment, n=v=>(+v).toFixed(3);
  // 室內不積雪:{c, r, y} 圓形或 {c, w, d, yaw, y} 方形(w、d 是半寬半深);y 以上(屋頂)照樣積雪
  function dry(list){
    const test=list.map(b=>b.r?`if(snW.y<${n(b.y)}&&distance(snW.xz,vec2(${n(b.c.x)},${n(b.c.z)}))<${n(b.r)})snK=0.;`:
      `{vec2 q=snW.xz-vec2(${n(b.c.x)},${n(b.c.z)});q=vec2(q.x*${n(Math.cos(b.yaw))}-q.y*${n(Math.sin(b.yaw))},q.x*${n(Math.sin(b.yaw))}+q.y*${n(Math.cos(b.yaw))});if(snW.y<${n(b.y)}&&abs(q.x)<${n(b.w)}&&abs(q.y)<${n(b.d)})snK=0.;}`).join("\n");
    C.lights_physical_pars_fragment=pars+"\nuniform vec4 uSnow;"+noise;
    C.lights_physical_fragment=`
      if(uSnow.x>.002){
        vec3 snW=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz; float snY=(vec4(normal,0.)*viewMatrix).y, snK=smoothstep(${n(top+.09)},${n(top+.16)},snW.y);      // 地面交給雪毯,鏟過才會露出沙灘和草地
        ${test}
        float snN=.62*snNoise(snW.xz*1.7+snW.y*.6)+.38*snNoise(snW.xz*6.3+snW.y*2.), snT=mix(1.28,.40,uSnow.x);
        snK*=smoothstep(snT,snT+.20,snY+(snN-.5)*.55);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.90,.94,1.)*(.95+.07*snN),snK);
        roughnessFactor=mix(roughnessFactor,.82,snK); metalnessFactor*=1.-snK; totalEmissiveRadiance*=1.-.7*snK;
      }
    `+body;
  }
  dry([]);
  const off=root=>{ root&&root.traverse(o=>{ if(o.isMesh) for(const m of [].concat(o.material)) offMat(m); }); return root; };
  function offMat(m){ if(!m||!m.isMeshStandardMaterial||m.userData.noSnow) return; m.userData.noSnow=true;
    const key=m.customProgramCacheKey(), old=m.onBeforeCompile; m.onBeforeCompile=function(s,r){ old.call(this,s,r); s.uniforms.uSnow={value:none}; }; m.customProgramCacheKey=()=>key; m.needsUpdate=true; }      // 繪圖程式和原本的共用,只換變數

  // 屋頂上寫著字的:只積薄薄一點,字還看得到
  const few={x:0,y:0,z:0,w:0}; const thin=m=>{ offMat(m); const old=m.onBeforeCompile; m.onBeforeCompile=function(s,r){ old.call(this,s,r); s.uniforms.uSnow={value:few}; }; };

  /* ---------- 飄雪 ---------- */
  const N=3200, seedA=new Float32Array(N*3), kind=new Float32Array(N*2);
  for(let i=0;i<N;i++){ seedA.set([Math.random(),Math.random(),Math.random()],i*3); kind.set([Math.random(),Math.random()*6.283],i*2); }
  const fg=new THREE.BufferGeometry(); fg.setAttribute("position",new THREE.BufferAttribute(seedA,3)); fg.setAttribute("kind",new THREE.BufferAttribute(kind,2));
  const fu={uOff:{value:new THREE.Vector3()},uMid:{value:new THREE.Vector3()},uBox:{value:new THREE.Vector3(60,40,60)},uT:{value:0},uPx:{value:1},uA:{value:0},uTone:{value:1}};
  const flakes=new THREE.Points(fg,new THREE.ShaderMaterial({uniforms:fu,transparent:true,depthWrite:false,fog:false,
    vertexShader:`attribute vec2 kind; uniform vec3 uOff,uMid,uBox; uniform float uT,uPx; varying float vA;
      void main(){ float sp=.75+.5*kind.x; vec3 q=position+vec3(uOff.x,uOff.y*sp,uOff.z); vec3 f=fract(q); vec3 w=uMid+(f-.5)*uBox;
        w.x+=sin(uT*(.7+kind.x*.5)+kind.y)*uBox.x*.008; w.z+=cos(uT*(.6+kind.x*.4)+kind.y*1.7)*uBox.x*.008;
        vA=smoothstep(0.,.10,f.y)*smoothstep(1.,.90,f.y)*(.72+.28*kind.x); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
        gl_PointSize=(2.6+5.4*kind.x*kind.x*kind.x+1.2*kind.x)*uPx; }`,
    fragmentShader:`uniform float uA,uTone; varying float vA;
      void main(){ float d=length(gl_PointCoord-.5)*2.; float core=1.-smoothstep(.42,.72,d), halo=(1.-smoothstep(.55,1.,d))*.55;      // 白色的雪花外面有一圈淡淡的藍灰,落在白雪前面也看得到
        float a=max(core,halo); if(a<.02)discard; gl_FragColor=vec4(mix(vec3(.50,.62,.78),vec3(1.),core)*uTone,a*uA*vA); }`}));
  flakes.frustumCulled=false; flakes.visible=false; flakes.renderOrder=6; flakes.raycast=()=>{};
  const last=new THREE.Vector3(); let started=false;

  /* ---------- 雪毯 ---------- */
  const FILL=200, MELT=35, WET=14, DEEP=.66, CELL=.42, HALF=THREE.DataUtils.toHalfFloat;      // 幾秒積滿、幾秒融完(下雨更快)、最厚多厚
  const clock={x:0,y:0,z:0,w:0};      // x:下了多少(一直增加),y:融化了多少
  const fields=[]; let plan=null;
  const ss=(x,a,b)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
  const rise=l=>DEEP*(.07*ss(l,0,.12)+.93*ss(l,.06,1.05));
  const field=`
    uniform vec4 uClock; uniform sampler2D uPlow; uniform vec3 uField;
    vec4 snMap(vec2 p){return texture2D(uPlow,(p-uField.xy)/uField.z+.5);}
    float snNow(vec4 m){return max(0.,min(1.,uClock.x-m.r)-uClock.y);}
    float snRise(float l){return ${n(DEEP)}*(.07*smoothstep(0.,.12,l)+.93*smoothstep(.06,1.05,l));}
`;
  function skin(f){ const m=new THREE.MeshStandardMaterial({color:0xFFFFFF,roughness:.9,metalness:0,transparent:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
    m.userData.noSnow=true; m.customProgramCacheKey=()=>"snow-blanket";
    m.onBeforeCompile=s=>{ s.uniforms.uClock={value:clock}; s.uniforms.uPlow={value:f.map}; s.uniforms.uField={value:new THREE.Vector3(f.I.c.x,f.I.c.z,f.size)};
      s.vertexShader="attribute vec3 lay; varying vec3 vSn;\n"+field+`
        float snHigh(vec2 p,float k){vec4 m=snMap(p);float l=snNow(m);return (k*snRise(l)+max(0.,m.g-uClock.y)*.95)*(1.-smoothstep(.1,.9,m.b));}\n`+s.vertexShader
        .replace("#include <beginnormal_vertex>",`vec2 snP=(modelMatrix*vec4(position,1.)).xz; float snE=.34, snH=snHigh(snP,lay.x);
          vec3 objectNormal=normalize(vec3(-(snHigh(snP+vec2(snE,0.),lay.x+lay.y*snE)-snHigh(snP-vec2(snE,0.),lay.x-lay.y*snE))/(2.*snE),1.,-(snHigh(snP+vec2(0.,snE),lay.x+lay.z*snE)-snHigh(snP-vec2(0.,snE),lay.x-lay.z*snE))/(2.*snE)));`)
        .replace("#include <begin_vertex>","vec3 transformed=position; transformed.y+=snH; vSn=(modelMatrix*vec4(transformed,1.)).xyz;");
      s.fragmentShader="varying vec3 vSn;\n"+field+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
          vec4 snM=snMap(vSn.xz); float snL=max(snNow(snM),max(0.,snM.g-uClock.y)), snA=.60*snNoise(vSn.xz*.55)+.28*snNoise(vSn.xz*2.1+7.)+.12*snNoise(vSn.xz*9.), snT=mix(1.02,-.30,min(1.,snL*3.4));
          float snEdge=1.-smoothstep(uField.z*.5-3.1,uField.z*.5-2.5,distance(vSn.xz,uField.xy)+(snA-.5)*1.1);
          diffuseColor.a*=smoothstep(snT,snT+.24,snA)*snEdge*(1.-smoothstep(.35,.65,snM.b+(snA-.5)*.3)); if(diffuseColor.a<.03)discard;
          float snS=length(fwidth(vSn.xz)); vec2 snC=floor(vSn.xz*26.), snD=fract(vSn.xz*26.)-.5;
          diffuseColor.rgb=mix(vec3(.88,.93,1.),vec3(1.),clamp(.45+.9*(snA-.3),0.,1.));
          diffuseColor.rgb+=.4*step(.985,snHash(snC))*(1.-smoothstep(.12,.34,length(snD)))*(1.-smoothstep(.006,.022,snS))*(.5+.5*sin(snHash(snC+3.)*40.+cameraPosition.x*2.+cameraPosition.z*1.6));      // 近看有細細的閃光`)
        .replace("#include <lights_physical_fragment>",body);      // 雪毯自己就是雪,不用再加一次
    };
    return m; }
  /* plan() 回傳 {islands:[{c,R}], mounds:[{x,z,r}] 雪會堆在旁邊的東西, bare(x,z) 不積雪的地方} */
  function lazy(make){ plan=make; }
  function build(scene){ const {islands,mounds,bare}=plan(); plan=null;
    const val=(x,z)=>.5+.22*Math.sin(x*.31+1.3*Math.sin(z*.17))+.18*Math.sin(z*.43+1.1*Math.sin(x*.23+2.))+.10*Math.sin(x*.97+z*.71);
    for(const I of islands){ const near=mounds.filter(m=>Math.hypot(m.x-I.c.x,m.z-I.c.z)<I.R+2), rad=I.R-.55, A=Math.round(rad*7), K=Math.round(rad/.55), size=2*I.R+4, G=Math.ceil(size/CELL);
      const high=(x,z)=>{ let h=.72+.56*val(x,z), up=0; for(const m of near){ const d=Math.hypot(x-m.x,z-m.z)-m.r; if(d<2.2) up=Math.max(up,.42*Math.exp(-Math.max(0,d)*Math.max(0,d)*1.1)); } return (h+up)*Math.min(1,Math.max(0,(rad-Math.hypot(x-I.c.x,z-I.c.z))/2.2)); };
      const cut=new Float32Array(G*G), bank=new Float32Array(G*G), dryA=new Uint8Array(G*G), half=new Uint16Array(G*G*4);
      for(let j=0;j<G;j++) for(let i=0;i<G;i++){ const x=I.c.x+((i+.5)/G-.5)*size, z=I.c.z+((j+.5)/G-.5)*size; if(Math.hypot(x-I.c.x,z-I.c.z)<I.R&&bare(x,z)){ dryA[j*G+i]=1; half[(j*G+i)*4+2]=HALF(1); } }
      const map=new THREE.DataTexture(half,G,G,THREE.RGBAFormat,THREE.HalfFloatType); map.minFilter=map.magFilter=THREE.LinearFilter; map.needsUpdate=true;
      const P=[], N=[], L=[], X=[], put=(x,z)=>{ const q=.3, wx=I.c.x+x, wz=I.c.z+z; P.push(x,0,z); N.push(0,1,0); L.push(high(wx,wz),(high(wx+q,wz)-high(wx-q,wz))/(2*q),(high(wx,wz+q)-high(wx,wz-q))/(2*q)); };
      put(0,0); for(let k=1;k<=K;k++) for(let a=0;a<A;a++){ const t=a/A*Math.PI*2, r=rad*k/K; put(Math.cos(t)*r,Math.sin(t)*r); }
      for(let a=0;a<A;a++) X.push(0,1+(a+1)%A,1+a);
      for(let k=1;k<K;k++) for(let a=0;a<A;a++){ const p=1+(k-1)*A+a, q=1+(k-1)*A+(a+1)%A; X.push(p,q,p+A,q,q+A,p+A); }
      const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3)); g.setAttribute("lay",new THREE.Float32BufferAttribute(L,3)); g.setIndex(X);
      const f={I,size,G,cut,bank,dryA,half,map,high,dirty:false}; f.mesh=new THREE.Mesh(g,skin(f)); f.mesh.position.set(I.c.x,top+.022,I.c.z); f.mesh.receiveShadow=true; f.mesh.raycast=()=>{}; f.mesh.visible=false; scene.add(f.mesh); fields.push(f); } }
  const fieldAt=(x,z)=>fields.find(f=>Math.hypot(x-f.I.c.x,z-f.I.c.z)<f.I.R);
  const cell=(f,x,z)=>{ const i=Math.floor(((x-f.I.c.x)/f.size+.5)*f.G), j=Math.floor(((z-f.I.c.z)/f.size+.5)*f.G); return i<0||j<0||i>=f.G||j>=f.G?-1:j*f.G+i; };
  const now=(f,c)=>f.dryA[c]?0:Math.max(0,Math.min(1,clock.x-f.cut[c])-clock.y);
  // 這裡的雪:0 沒有~1 積滿
  function at(x,z){ const f=fieldAt(x,z), c=f?cell(f,x,z):-1; return c<0?0:now(f,c); }
  const height=(x,z)=>{ const f=fieldAt(x,z), c=f?cell(f,x,z):-1; return c<0?0:f.high(x,z)*rise(now(f,c))+Math.max(0,f.bank[c]-clock.y)*.95*(f.dryA[c]?0:1); };
  const save=(f,c)=>{ f.half[c*4]=HALF(f.cut[c]); f.half[c*4+1]=HALF(f.bank[c]); f.dirty=true; };
  // 鏟過一個圓形範圍:中間清乾淨,推開的雪堆在兩旁
  function clear(x,z,r){ const f=fieldAt(x,z); if(!f) return 0; const w=Math.ceil((r+1)/CELL), ci=Math.floor(((x-f.I.c.x)/f.size+.5)*f.G), cj=Math.floor(((z-f.I.c.z)/f.size+.5)*f.G); let moved=0;
    for(let j=Math.max(0,cj-w);j<=Math.min(f.G-1,cj+w);j++) for(let i=Math.max(0,ci-w);i<=Math.min(f.G-1,ci+w);i++){ const c=j*f.G+i, d=Math.hypot(f.I.c.x+((i+.5)/f.G-.5)*f.size-x,f.I.c.z+((j+.5)/f.G-.5)*f.size-z), l=now(f,c);
      if(d<r){ if(l>.015||f.bank[c]>0){ moved+=l; f.cut[c]=clock.x-clock.y; f.bank[c]=0; save(f,c); } }
      else if(d<r+.95&&l>.2){ const b=clock.y+.42*l*Math.sin(Math.PI*(d-r)/.95); if(b>f.bank[c]){ f.bank[c]=b; save(f,c); } } }
    return moved; }
  // 下雪→融雪→又下雪:把每一格現在的雪重新記成起點
  function rebase(){ const rem=Math.max(0,Math.min(1,clock.x)-clock.y); for(const f of fields) for(let c=0;c<f.cut.length;c++){ const l=now(f,c), b=Math.max(0,f.bank[c]-clock.y), k=rem-l; if(f.cut[c]===k&&f.bank[c]===b) continue; f.cut[c]=k; f.bank[c]=b; save(f,c); } clock.x=rem; clock.y=0; }

  /* ---------- 鏟起來的雪花 ---------- */
  const M=260, pp=new Float32Array(M*3), ps=new Float32Array(M*2), pv=Array.from({length:M},()=>({x:0,y:0,z:0,t:9,s:1})); let next=0;
  const pg=new THREE.BufferGeometry(); pg.setAttribute("position",new THREE.BufferAttribute(pp,3)); pg.setAttribute("puff",new THREE.BufferAttribute(ps,2));
  const pu={uH:{value:800},uTone:fu.uTone}, puffs=new THREE.Points(pg,new THREE.ShaderMaterial({uniforms:pu,transparent:true,depthWrite:false,
    vertexShader:"attribute vec2 puff; uniform float uH; varying float vA; void main(){ vA=puff.y; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); gl_PointSize=vA>0.?puff.x*projectionMatrix[1][1]*uH*.5/gl_Position.w:0.; }",
    fragmentShader:"uniform float uTone; varying float vA; void main(){ float d=length(gl_PointCoord-vec2(.5))*2.; float a=(1.-smoothstep(.55,1.,d))*vA; if(a<.02)discard; gl_FragColor=vec4(mix(vec3(1.),vec3(.78,.86,.96),smoothstep(.1,.9,gl_PointCoord.y))*uTone,a); }"}));
  puffs.frustumCulled=false; puffs.visible=false; puffs.renderOrder=5; puffs.raycast=()=>{};
  function throwSnow(x,y,z,vx,vy,vz,s){ const i=next=(next+1)%M; pp.set([x,y,z],i*3); Object.assign(pv[i],{x:vx,y:vy,z:vz,t:0,s}); }

  /* ---------- 每一格 ---------- */
  let was=false;
  function step(dt,tt,{scene,snowing,rain,night,target,distance,pixelRatio,indoor,height:H}){
    const on=snowing>.5;
    if(on){ if(!was&&clock.y>0) rebase(); clock.x+=dt/FILL; if(clock.x>6) rebase(); }
    else if(clock.x>0){ clock.y+=dt/(rain?WET:MELT); if(clock.y>=1.5){ clock.y=1.5; for(const f of fields){ f.cut.fill(0); f.bank.fill(0); for(let c=0;c<f.cut.length;c++) save(f,c); } clock.x=clock.y=0; } }
    was=on;
    const pile=Math.max(0,Math.min(1,clock.x)-clock.y); amount.x=.55*ss(pile,0,.30)+.45*ss(pile,0,.75); few.x=Math.min(.36,amount.x);
    if(clock.x>0&&plan) build(scene);
    for(const f of fields){ f.mesh.visible=clock.x>0; if(f.dirty){ f.dirty=false; f.map.needsUpdate=true; } }
    flakes.visible=snowing>.02&&!indoor;
    if(flakes.visible){ const D=Math.min(190,Math.max(8,distance)), B=fu.uBox.value.set(D*2.5,D*1.5,D*2.5), v=1.1+D*.055;
      if(!started){ started=true; last.copy(target); }
      const o=fu.uOff.value; o.x+=(dt*v*.28-(target.x-last.x))/B.x; o.z+=(dt*v*.10-(target.z-last.z))/B.z; o.y-=dt*v/B.y; for(const k of ["x","z"]) o[k]-=Math.floor(o[k]); last.copy(target);
      fu.uMid.value.copy(target).setY(target.y+D*.12); fu.uT.value=tt%1000; fu.uPx.value=pixelRatio; fu.uA.value=Math.min(1,snowing)*.95; }
    fu.uTone.value=1-night*.25;
    let live=0; for(let i=0;i<M;i++){ const p=pv[i]; if(p.t>1.1){ ps[i*2+1]=0; continue; } live++; p.t+=dt; p.y-=7.5*dt; const j=i*3; pp[j]+=p.x*dt; pp[j+1]=Math.max(top+.05,pp[j+1]+p.y*dt); pp[j+2]+=p.z*dt; ps[i*2]=p.s*(1+p.t*.8); ps[i*2+1]=.95*(1-ss(p.t,.5,1.1)); }
    puffs.visible=live>0; if(live){ pu.uH.value=H; pg.attributes.position.needsUpdate=pg.attributes.puff.needsUpdate=true; }
  }
  return {flakes,puffs,off,offMat,thin,dry,lazy,step,at,height,clear,throwSnow,fieldAt,
    get fallen(){ return clock.x; }, get pile(){ return Math.max(0,Math.min(1,clock.x)-clock.y); }, set pile(v){ clock.x=v; clock.y=0; },
    cleared:(x,z,since)=>{ const f=fieldAt(x,z), c=f?cell(f,x,z):-1; return c<0||!!f.dryA[c]||f.cut[c]>=since; }, bare:(x,z)=>{ const f=fieldAt(x,z), c=f?cell(f,x,z):-1; return c<0||!!f.dryA[c]; }};
}
