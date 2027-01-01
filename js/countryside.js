// 各島共用一張地表貼圖，依橋頭和科別的實際位置繪路，避免額外的碰撞物。
function paintCountryside(THREE,scene,islands,bridges,districts,trees,top,bright,texture,paper=null){
  for(const island of islands){
    const radius=island.R-2.25, cut=paper&&(paper.all||island.i===paper.farm), size=paper&&island.i===paper.farm?2048:cut&&paper.beach?512:cut?(radius>20?1536:1024):radius>20?1024:768;
    let seed=37+island.i;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const map=texture(size,size,(c,w,h)=>{
      const scale=w/(radius*2);
      c.translate(w/2,h/2);c.scale(scale,scale);
      if(cut){
        const lanes=bridges.flatMap(b=>{
          const p=b.i===island.i?b.a:b.j===island.i?b.b:null;
          return p?[{angle:Math.atan2(p.z-island.c.z,p.x-island.c.x),start:4,end:radius+.1,width:2.8}]:[];
        });
        const farm=island.i===paper.farm;
        if(!farm&&island.dring)for(const d of districts.filter(d=>d.I===island))lanes.push({angle:Math.atan2(d.c.z-island.c.z,d.c.x-island.c.x),start:3,end:island.dring-4.5,width:2.1});
        (farm?paper.lawn:paper.beach||paper.lawn)(c,radius,scale,lanes,farm||island.i===2||island.room||island.store?0:island.i===0?7.6:island.i===6?4.8:5.6);
        return;
      }
      c.fillStyle=(bright?['#99ca45','#8cc440','#a6d54a','#91c950','#9ad348','#7ac35b','#95c945','#99d34b','#91c035']:
        ['#c4ce96','#b5c890','#c1ce94','#b6caaa','#b4c596','#abc49b','#baca91','#b7cc94','#b5bf79'])[island.i];
      c.fillRect(-radius,-radius,2*radius,2*radius);
      function dot(x,y,rx,ry,color,a=0){
        c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,a,0,Math.PI*2);c.fill();
      }
      if(bright){
        for(let x=-30;x<30;x+=3)for(let z=-30;z<30;z+=3){
          c.fillStyle=rand()<.5?'#518d2220':'#e2ffb21a';c.fillRect(x,z,3,3);
          c.strokeStyle='#42641122'; c.lineWidth=.035;c.strokeRect(x,z,3,3);
        }
      }
      for(let i=0;i<1600;i++){
        const x=(rand()-.5)*radius*2,z=(rand()-.5)*radius*2;
        const grad=c.createRadialGradient(x,z,0,x,z,2.4);
        grad.addColorStop(0,i%2?'#4f733125':bright?'#fff9cf17':'#fff9cf32');grad.addColorStop(1,'#fff0');
        dot(x,z,2.4,2.4,grad);
      }
      for(let i=0;i<12500;i++){
        const x=(rand()-.5)*radius*2,z=(rand()-.5)*radius*2;
        dot(x,z,.035,.06+rand()*.14,i%3?'#39542729':'#feffd466',rand()*2-1);
      }
      function lane(x,z,start,end,width){
        c.save();c.rotate(Math.atan2(z,x));
        c.fillStyle=bright?'#b8855d':'#bb976c';c.fillRect(start,-width/2,end-start,width);
        if(bright){
          for(let i=start;i<end;i+=.84)for(let j=0;j<4;j++){
            c.fillStyle=['#fce7c6','#f6d8b4','#f5dbc2','#fbe3cc'][Math.floor(rand()*4)];
            c.fillRect(i+.025,j*width/4-width/2+.025,.79,width/4-.05);
          }
        }else{
          c.fillStyle='#e4c49a';c.fillRect(start,-width/2+.08,end-start,width-.16);
          for(let i=0;i<(end-start)*55;i++){
            const a=start+rand()*(end-start),b=(rand()-.5)*width;
            dot(a,b,.03+rand()*.16,.06,i%2?'#84572947':'#fff3d694');
            if(Math.abs(b)>width*.41)dot(a,b,.19,.17,'#c8b18f63');
          }
        }
        c.restore();
      }
      const hub=island.store||island.room?7:island.i===2?5.5:4;
      for(const b of bridges){
        const p=b.i===island.i?b.a:b.j===island.i?b.b:null;
        if(p)lane(p.x-island.c.x,p.z-island.c.z,hub,radius+.1,2.8);
      }
      for(const d of districts.filter(d=>d.I===island)){
        if(island.dring)lane(d.c.x-island.c.x,d.c.z-island.c.z,hub,island.dring-4.5,2.1);
      }
      // 花沿草坡分簇生長，橋口留出路面。
      for(let k=0;k<36;k++){
        const a=k*2.39996, r=radius*(.82+rand()*.16), x=Math.cos(a)*r,z=Math.sin(a)*r;
        if(bridges.some(b=>[b.a,b.b].some(p=>Math.hypot(p.x-island.c.x-x,p.z-island.c.z-z)<4.8)))continue;
        for(let j=0;j<22;j++){
          const u=x+rand()*1.9-.95,v=z+rand()-.5;
          dot(u,v,.19,.09,j%2?'#4a8436':'#65973c',j);
          dot(u,v-.11,.102,.102,(bright?['#faf1ff','#9a54dc','#ffb724','#ff6834']:['#f7f4e2','#eaaa42','#d7876a','#fcce55'])[k%4]);
        }
      }
    });
    const lawn=new THREE.Mesh(new THREE.CircleGeometry(radius,120),new THREE.MeshStandardMaterial({map,roughness:1,...(cut&&paper.beach&&island.i!==paper.farm?{transparent:true,depthWrite:false}:{})}));      // 沙灘島:只有小路有顏色,其他透明,露出底下的沙
    lawn.rotation.x=-Math.PI/2;lawn.position.set(island.c.x,top+.013,island.c.z);lawn.raycast=()=>{};scene.add(lawn);
  }
  const oak=()=>{const t=new THREE.TextureLoader().load('img/storybook/oak.webp');t.colorSpace=THREE.SRGBColorSpace;return t;};
  const leaves=()=>texture(384,384,(c)=>{
    let seed=382;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const ellipse=(x,y,w,h,col,a=0)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,a,0,7);c.fill()};
    ellipse(192,353,110,20,'#36552050');
    for(const [dx,col] of [[0,'#5e321c'],[7,'#b76024'],[19,'#e49c45']]){
      c.fillStyle=col;c.beginPath();c.moveTo(142+dx,355);c.quadraticCurveTo(192+dx,312,164+dx,193);c.lineTo(218,187);c.quadraticCurveTo(189,292,242,355);c.fill();
    }
    for(const [x,y,r] of [[120,194,80],[254,185,87],[188,221,75],[85,131,62],[282,116,69],[194,126,98],[155,83,64],[229,72,58]]){
      ellipse(x,y,r,r*.88,'#345716');
      for(let i=0;i<148;i++){
        const a=i*2.4,d=Math.sqrt(rand())*r,u=x+Math.cos(a)*d,v=y+Math.sin(a)*d*.83;
        const color=['#395c1a','#59962a','#79b52c','#a0cc38','#ceea57'][Math.min(4,Math.floor((y-v)/r*2+1.8+rand()))];
        ellipse(u,v,14,7,'#406824',a);ellipse(u,v-3,13,6,color,a);
      }
    }
    for(let i=0;i<13;i++){
      const x=64+rand()*249,y=85+rand()*136;
      ellipse(x,y,10,11,'#a13412');ellipse(x,y-3,8,8,'#fa5226');ellipse(x-3,y-6,3,3,'#fff1a8');
    }
  });
  const mat=paper&&paper.grow?undefined:new THREE.SpriteMaterial({map:paper?texture(512,512,paper.tree):bright?leaves():oak(),alphaTest:.39,transparent:true});
  for(const [i,g] of trees.entries()){
    g.clear();
    if(paper&&paper.palm&&g.userData.kind){      // 雞蛋花、旅人蕉;旅人蕉的扇面大致朝著平常看島的方向
      const fan=g.userData.kind==="fan",h=fan?5.0+i%3*.25:3.5+i%3*.22,t=fan?paper.fan(h,i):paper.plumeria(h,i);g.scale.setScalar(1);if(fan)t.rotation.y=-g.rotation.y+(i%3-1)*.35;g.add(t);g.userData.crown=h*.86;continue;}
    if(paper&&paper.palm){const h=4.9+i%4*.35;g.scale.setScalar(1);g.add(paper.palm(h,i));g.userData.crown=h;continue;}      // 沙灘上其他的樹都是椰子樹
    if(paper&&paper.grow){const h=3.9+i%4*.28,t=paper.grow(h,[0xd9432f,0xe89a2e,0xd9432f,0xe7b23a][i%4]);t.rotation.y=i*2.1;g.add(t);g.userData.crown=h*.9;continue;}
    const tree=new THREE.Sprite(mat);tree.center.set(.5,.035);
    const h=(bright?4.3:5.4)+i%4*.34;tree.scale.set(h,h,1);
    g.userData.crown=h*.8;g.add(tree);
  }
  return mat;
}

// 果園的木牌、彩釉與花葉，保留各科原本的辨識圖案。
function farmBadge(c,color,icon){
  c.save();
  function oval(x,y,w,h,fill,a=0){
    c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fillStyle=fill;c.fill();
  }
  oval(256,256,251,251,"#884528");
  oval(256,251,245,245,"#ffdb91");
  c.save();c.clip();
  for(let i=0;i<9;i++){
    c.fillStyle=i%2?"#dc8542":"#e99951";c.fillRect(i*60,0,57,512);
    for(let j=0;j<4;j++)oval(i*60+12*j+10,255,2,100+70*Math.sin(i+j),"#a445252d");
  }
  c.restore();
  oval(256,255,221,221,"#8d4726");oval(256,252,215,215,color);
  oval(256,250,198,198,"#fffef4");
  if(icon){
    c.shadowColor="#98411e55";c.shadowBlur=7;c.shadowOffsetY=8;
    c.filter="saturate(1.22) sepia(.13)";c.drawImage(icon,93,82,326,326);c.filter="none";c.shadowColor="transparent";
  }
  for(const side of [-1,1]){
    for(let j=0;j<6;j++){
      const a=.14+j*.17,x=256+side*211*Math.sin(a),y=253+211*Math.cos(a);
      oval(x,y,13,29,"#38723a",side*(a+.48));oval(x,y-5,9,25,"#9dd440",side*(a+.48));
    }
    oval(256+side*231,246,8,8,"#834633");
  }
  for(let i=0;i<6;i++)oval(256+17*Math.cos(i*1.047),459+17*Math.sin(i*1.047),13,13,"white");
  oval(256,459,12,12,"#ffac21");c.restore();
}
