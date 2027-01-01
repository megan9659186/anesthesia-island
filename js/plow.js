/* 紅色鏟雪車:前面是 +z;小麻坐在開放的駕駛座(看得到她),前面一片黃黑條紋的大鏟子。
   seat:小麻屁股的位置,wheel:方向盤(手要握的地方)。 */
function makePlow(THREE,RoundedBox,claySet){
  const g=new THREE.Group(), spin=[], M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.5,...o});
  const red=M(0xD8242B), deep=M(0xA81820), dark=M(0x2A2C33,{roughness:.8}), steel=M(0xB9C2CC,{roughness:.4}), yellow=M(0xF7C325), cream=M(0xFFF3DC), lamp=M(0xFFF2B8,{emissive:0xFFDE7A,emissiveIntensity:.7}), amber=M(0xFF9A1F,{emissive:0xFF7A00,emissiveIntensity:.5});
  const box=(w,h,d,m,x,y,z,r=.1,p=g)=>{ const o=new THREE.Mesh(new RoundedBox(w,h,d,3,Math.min(r,w*.48,h*.48,d*.48)),m); o.position.set(x,y,z); p.add(o); return o; };
  const tube=(a,b,r,m,p=g)=>{ const A=new THREE.Vector3(...a), B=new THREE.Vector3(...b), o=new THREE.Mesh(new THREE.CapsuleGeometry(r,A.distanceTo(B),5,12),m); o.position.copy(A).lerp(B,.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),B.clone().sub(A).normalize()); p.add(o); return o; };
  box(1.34,.34,3.0,dark,0,.52,-.10,.12);                       // 底盤
  box(1.42,.72,1.16,red,0,1.02,.92,.24);                       // 引擎蓋
  box(1.10,.10,.80,deep,0,1.40,.92,.05);
  box(1.50,.42,1.50,red,0,.86,-.72,.18);                       // 駕駛座底
  for(const s of [-1,1]){ box(.20,.52,1.34,red,s*.80,1.12,-.72,.10); box(.44,.14,.98,deep,s*.90,1.00,-.98,.07); box(.44,.12,.72,deep,s*.90,.94,.92,.06); }      // 側板、擋泥板
  box(.92,.16,.74,dark,0,1.06,-.78,.08); box(.92,.72,.18,dark,0,1.42,-1.22,.09);                                    // 座椅
  for(const s of [-1,1]) tube([s*.68,1.1,-1.42],[s*.68,2.55,-1.50],.065,cream); tube([-.68,2.55,-1.50],[.68,2.55,-1.50],.065,cream);      // 座椅後面的防滾架
  const bea=new THREE.Mesh(new THREE.CylinderGeometry(.13,.16,.24,16),amber); bea.position.set(0,2.74,-1.50); g.add(bea);
  box(.90,.34,.08,dark,0,1.02,1.50,.05); for(let i=-2;i<=2;i++) box(.07,.26,.05,steel,i*.16,1.02,1.545,.02);       // 水箱罩
  for(const s of [-1,1]){ const l=new THREE.Mesh(new THREE.SphereGeometry(.135,18,12),lamp); l.scale.z=.55; l.position.set(s*.56,1.16,1.50); g.add(l); }
  tube([.48,1.36,.62],[.48,2.02,.62],.07,steel);                // 排氣管
  const wheel=new THREE.Group(); wheel.position.set(0,1.66,.20); wheel.rotation.x=-.95; g.add(wheel); { const r=new THREE.Mesh(new THREE.TorusGeometry(.27,.045,10,26),dark); wheel.add(r); const c=new THREE.Mesh(new THREE.SphereGeometry(.07,12,8),steel); wheel.add(c); for(const a of [0,2.09,4.19]) tube([0,0,0],[Math.cos(a)*.22,Math.sin(a)*.22,0],.02,steel,wheel); } tube([0,1.30,.42],[0,1.64,.21],.05,dark);
  for(const [x,z,r,w] of [[.84,.92,.46,.36],[-.84,.92,.46,.36],[.86,-.98,.58,.42],[-.86,-.98,.58,.42]]){ const h=new THREE.Group(); h.position.set(x,r,z); g.add(h);      // 輪胎
    const t=new THREE.Mesh(new THREE.CylinderGeometry(r,r,w,26),dark); t.rotation.z=Math.PI/2; h.add(t); for(let i=0;i<12;i++){ const a=i/12*Math.PI*2, b=box(w*1.02,.08,.14,dark,0,Math.cos(a)*r,Math.sin(a)*r,.03,h); b.rotation.x=a; }
    const c=new THREE.Mesh(new THREE.CylinderGeometry(r*.5,r*.5,w*1.06,20),yellow); c.rotation.z=Math.PI/2; h.add(c); spin.push({h,r}); }
  const blade=new THREE.Group(); blade.position.set(0,.12,2.02); g.add(blade);                                       // 鏟子:微微內凹的弧面
  { const s=new THREE.Shape(), a=[[-.02,0],[-.14,.22],[-.17,.46],[-.10,.72],[.06,.96]]; s.moveTo(.06,0); s.lineTo(...a[0]); s.splineThru(a.slice(1).map(p=>new THREE.Vector2(...p))); s.lineTo(.15,.93); s.splineThru([[-.01,.70],[-.08,.46],[-.05,.22],[.06,0]].map(p=>new THREE.Vector2(...p)));
    const geo=new THREE.ExtrudeGeometry(s,{depth:2.7,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:2,curveSegments:10}); geo.translate(0,0,-1.35); geo.rotateY(-Math.PI/2); blade.add(new THREE.Mesh(geo,red));
    box(2.76,.15,.12,yellow,0,.07,.07,.04,blade); for(let i=-4;i<=4;i++){ const b=box(.13,.155,.126,dark,i*.30,.07,.072,.02,blade); b.rotation.z=.0; } box(2.74,.10,.16,cream,0,.97,.10,.05,blade); }
  for(const s of [-1,1]) tube([s*.42,.50,1.30],[s*.55,.52,1.92],.075,steel);
  if(claySet) claySet.dress(g,true);
  g.traverse(o=>{ if(o.isMesh){ o.castShadow=o.receiveShadow=true; } });
  return {g,wheel,blade,seat:new THREE.Vector3(0,1.10,-.70),hands:s=>new THREE.Vector3(s*.25,1.72,.14),front:2.1,
    rest(){ amber.emissiveIntensity=.25; },
    roll(d,tt){ for(const w of spin) w.h.rotation.x+=d/w.r; amber.emissiveIntensity=.35+1.3*Math.max(0,Math.sin(tt*6)); }};
}
