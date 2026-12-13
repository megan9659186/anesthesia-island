// 海底使用獨立座標，地面角色和任務留在原島。
function openReef(reward,finish){
  if(document.getElementById("reef"))return;
  const root=document.createElement("dialog");
  root.id="reef";
  root.innerHTML=`<canvas aria-label="海底世界，點擊或用方向鍵游泳"></canvas>
    <div class="tank"><b>氧氣瓶　<span>01:30</span></b><meter min="0" max="90" low="16" optimum="90" value="90"></meter></div>
    <button>↑ 上浮</button><output aria-live="polite">點擊海水游動，靠近漂流瓶或垃圾就能拾取</output>
    <section hidden><strong>氧氣耗盡</strong>小麻缺氧昏倒了，救援隊已將她帶回岸上。<button>回到島上</button></section>`;
  document.body.append(root);root.showModal();
  const find=s=>root.querySelector(s),canvas=find("canvas"),c=canvas.getContext("2d");
  const meter=find("meter"),notice=find("output"),panel=find("section");
  const {sin,cos,PI}=Math,clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  let width,scale,cam=0,x=340,y=270,tx=x,ty=y,dir=1,frame,dead=0,closed=false;
  const start=performance.now(),keys=new Set();
  let last=start,until=start+5500,warning=false;
  const objects=[[170,427,1],[560,395,0],[770,470,1],[975,340,0],[1210,430,0],[1420,325,1],[1660,470,0],[1830,360,1],[2030,445,0],[2260,390,0]];
  function resize(){
    scale=Math.min(innerHeight/600,innerWidth/340);width=innerWidth/scale;
    const ratio=Math.min(2,devicePixelRatio);
    canvas.width=innerWidth*ratio;canvas.height=innerHeight*ratio;
    c.setTransform(scale*ratio,0,0,scale*ratio,0,(innerHeight-600*scale)*ratio/2);
  }
  function close(){
    if(closed)return;closed=true;cancelAnimationFrame(frame);
    window.removeEventListener("resize",resize);
    root.close();root.remove();finish();
  }
  find("button").onclick=()=>{if(!dead)close();};
  find("section button").onclick=close;
  root.oncancel=e=>{e.preventDefault();if(!dead||!panel.hidden)close();};
  root.onkeydown=e=>{e.stopPropagation();if(e.key.startsWith("Arrow")){keys.add(e.key);e.preventDefault();}};
  root.onkeyup=e=>keys.delete(e.key);
  root.onfocusout=()=>keys.clear();
  window.addEventListener("resize",resize);resize();
  function aim(e){
    if(dead)return;
    tx=clamp(cam+e.clientX/scale,45,2355);ty=clamp(300+(e.clientY-innerHeight/2)/scale,83,490);
    const item=objects.find(([a,b])=>Math.hypot(a-tx,b-ty)<39);
    if(item)[tx,ty]=item;
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);aim(e);};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))aim(e);};
  function oval(a,b,r,h,color,angle=0){
    c.fillStyle=color;c.beginPath();c.ellipse(a,b,r,h,angle,0,2*PI);c.fill();
  }
  function path(d,color,weight=0){
    const p=new Path2D(d);
    if(weight){c.lineWidth=weight;c.strokeStyle=color;c.stroke(p);}
    else{c.fillStyle=color;c.fill(p);}
  }
  function transform(a,b,w,h=w){c.save();c.translate(a,b);c.scale(w,h);}
  function reef(a,b,s,color){
    transform(a,b,s);
    for(let i=-3;i<=3;i++){
      const h=50+30*cos(i*2.2);
      transform(i*6,0,1);c.rotate(.27*i);
      const d='M0 0 Q-6 -25 0 -'+h+' M-2 -28 Q14 -32 12 -48 M-2 -18 Q-17 -22 -14 -35';
      path(d,"#344462",10);path(d,color,8);c.translate(-1,-1);path(d,"#fff8ba88",2);c.restore();
    }
    c.restore();
  }
  function fish(a,b,s,i,t){
    transform(a,b,s,Math.abs(s));
    const colors=["#ff9945","#53dfe0","#ffda47","#b695ff","#f96285"];
    const col=colors[i%5];
    if(i===1||i===5){
      // 神仙魚的背鰭與腹鰭
      path("M-18 0 Q-18 -22 -5 -31 L18 0 L-12 34Z",col);
      path("M-2 6 Q-3 23 -26 34 M5 6 Q6 25 -17 38","#f9ffdf",1.3);
      c.scale(.92,1.45);
    }else if(i===3){
      c.scale(1.42,.6);
    }else if(i===4){
      for(let j=0;j<12;j++){
        c.rotate(PI/6);path("M-3 -14 L0 -23 L4 -14Z","#ecbb47");
      }
      c.scale(.95,1.55);
    }
    transform(-19,0,1+.23*sin(t*8+i),1);
    path("M5 0 L-15 -13 Q-10 0 -15 12Z",col);c.restore();
    path("M-11 -5 Q-6 -25 10 -9 L0 0Z",col);
    oval(0,0,23,12,col);c.save();c.clip();
    if(i===4){
      for(let j=0;j<10;j++)oval(-14+4*(j%5),j<5?-5:5,1.4,1.4,"#823335");
    }else for(let j=-12;j<10;j+=13)oval(j,-5,3,17,i%2?"#19477588":"#fffbe5",-.22);
    c.restore();oval(-2,4,8,4,"#12446560",-.35);
    oval(13,-2,4,4,"white");oval(14,-2,2.6,2.6,"#15314f");
    c.restore();
  }
  function diver(t,moving){
    transform(x,y+3*sin(t*3),dir,1);
    c.rotate(dead?Math.min(1,(performance.now()-dead)/850)*1.7:clamp((ty-y)/290,-.43,.43));
    for(const side of [-1,1]){
      transform(-14,3,1);c.rotate(side*sin(t*(moving?9:3))*.4);
      path("M0 0 L-17 3 L-32 0","#163756",10);
      path("M-30 -4 L-51 -10 L-50 3 L-30 4Z","#ffbc37");c.restore();
    }
    oval(-5,0,24,13,"#102b4d");oval(-5,-1,21,9,"#108d9f");
    path("M-20 -14 H3","#25395b",15);path("M-20 -14 H3","#ffbd3c",11);path("M-13 -19 V-9","#397592",4);
    path("M5 5 Q18 19 32 13","#174561",8);oval(32,13,5,4,"#ffbf92");
    oval(19,-7,22,22,"#183657");oval(23,-5,18,17,"#ffd1a5");
    path("M0 -13 Q8 -41 34 -25 L41 -13Z","#119fa4");path("M17 -25 V-16 M12 -21 H22","white",3);
    oval(30,-7,16,11,"#0e3046");oval(30,-7,13,8,"#98edf8");
    for(const q of [26,36])if(dead)path('M'+(q-3)+' -7h6',"#143454",2);else oval(q,-7,2,3,"#133151");
    path("M-1 -14 Q8 22 35 6","#123953",4);oval(36,5,6,4,"#344e65");c.restore();
  }
  function draw(now){
    const t=(now-start)/1000,dt=Math.min(.06,(now-last)/1000);last=now;
    const left=Math.max(0,90-t);
    meter.value=left;find("span").textContent=new Date(Math.ceil(left)*1000).toISOString().slice(14,19);
    if(left<=15&&!warning){warning=true;find(".tank").classList.add("low");notice.textContent="氧氣快用完了，請上浮！";until=now+4000;}
    if(!left&&!dead){dead=now;find("button").disabled=true;until=0;}
    const dx=Number(keys.has("ArrowRight"))-Number(keys.has("ArrowLeft")),dy=Number(keys.has("ArrowDown"))-Number(keys.has("ArrowUp"));
    if(dx||dy){tx=clamp(x+dx*55,45,2355);ty=clamp(y+dy*55,83,490);}
    const dist=Math.hypot(tx-x,ty-y),step=Math.min(1,dt*200/(dist||1));
    if(dead)y=Math.min(490,y+dt*70);
    else{
      if(Math.abs(tx-x)>1)dir=Math.sign(tx-x);
      x+=(tx-x)*step;y+=(ty-y)*step;
      for(let i=objects.length-1;i>=0;i--){
        const [a,b,trash]=objects[i];
        if(Math.hypot(a-x,b-y)<37){
          objects.splice(i,1);notice.textContent=reward(trash);until=now+3500;
        }
      }
    }
    notice.hidden=now>until;
    cam=width>2400?(2400-width)/2:clamp(x-width/2,0,2400-width);
    c.lineCap="round";c.lineJoin="round";
    const sea=c.createLinearGradient(0,0,0,570);
    ["#76ece4","#169dbc","#125989","#102f57"].forEach((v,i)=>sea.addColorStop(i/3,v));
    c.fillStyle=sea;c.fillRect(0,-1000,width,2600);
    c.save();c.translate(-cam,0);
    for(let i=-2;i<25;i++){
      transform(i*130+sin(t+i)*15,0,1);path("M0 0 H46 L-145 470 L-270 470Z","#effff712");c.restore();
      for(let j=0;j<6;j++)oval(i*130+j*26,13+7*sin(t+i+j),27,2,"#f0ffff72");
    }
    for(let i=-5;i<55;i++)oval(i*57,540,90,135+75*cos(i*2),"#104b71");
    for(let i=-3;i<28;i++)oval(i*110,590,195,87+16*sin(i),"#64c6bb");
    for(let i=0;i<260;i++)oval(i*9.4,531+41*sin(i*7),3+i%7,2,"#267a8e66");
    for(const a of [1000,2070]){
      transform(a,461,1);
      oval(0,-40,155,136,"#183d61");oval(0,-23,105,113,"#091f43");
      for(let i=0;i<11;i++){
        const u=i*.314;oval(132*cos(u),-145*sin(u),42,44,"#215477");oval(132*cos(u),-145*sin(u)-11,39,31,"#327596");
      }
      oval(0,0,101,12,"#41c3cb77");c.restore();
    }
    for(let i=0;i<7;i++)for(let j=0;j<7;j++){
      const sign=i%2?-1:1;
      fish(((i*387+sign*t*(30+i*5)+j*43+12000)%2600)-80,113+i*43+sin(i+j+t)*23,sign*(.45+.12*(j%5)),i,t);
    }
    for(let i=0;i<100;i++){
      const a=i*24+sin(t+i)*9,b=555-(i*37+t*23)%560;
      oval(a,b,1+i%3,1+i%3,"#ecffff66");
    }
    for(let i=0;i<30;i++){
      const a=i*83,b=523+13*cos(i);
      for(let j=-2;j<=2;j++){
        transform(a,b,1);c.rotate(j*.23+.12*sin(i+t*1.6));
        c.scale(1,.6+.44*cos(i+j));
        path("M0 0 C-30 -51 7 -60 -9 -115 Q21 -75 0 0",j%2?"#168e85":"#59d491");
        c.restore();
      }
    }
    for(let i=0;i<26;i++){
      const a=35+i*96,b=525+17*cos(i);
      reef(a,b,.45+.85*(.5+.5*sin(i*4)),["#ff7566","#ffa741","#bc87f5","#f6548e"][i%4]);
      for(let j=0;j<5;j++){
        oval(a+j*14-26,b,20,12+j%3*5,j%2?"#23627e":"#327f8b");
        oval(a+j*14-26,b-10,10,3,"#84d6bc");
      }
    }
    for(const [a,b,trash] of objects){
      transform(a,b+3*sin(t*2+a),1);oval(0,0,26,26,trash?"#fff3":"#fff8aa66");c.rotate(.4);
      if(trash){
        path("M-11 -16 H11 L7 0 L11 15 H-11 L-7 0Z","#dde8ef");path("M-10 -10 H10 L7 0 L10 10 H-10 L-7 0Z","#e75353");oval(0,-16,11,3,"#435666");
      }else{
        const d="M-4 -19 H4 V-10 L11 -5 V18 H-11 V-5 L-4 -10Z";
        path(d,"#4cdfb0");path(d,"white",2);path("M-4 -20 H4","#9a5435",6);path("M-5 11 L5 1","#fff2c4",9);
        path("M16 -26 V-12 M9 -19 H23","#fffad1",3);
      }c.restore();
    }
    if(!dead&&dist>5){c.beginPath();c.arc(tx,ty,11+sin(t*5)*3,0,PI*2);c.strokeStyle="white";c.lineWidth=2;c.stroke();}
    diver(t,dist>5&&!dead);
    if(!dead)for(let i=0;i<6;i++){
      const v=(t*38+i*16)%96;oval(x+dir*39+6*sin(v/12),y-v,2+v/26,2+v/26,"#ccffff88");
    }
    c.restore();
    if(dead&&now-dead>1600){panel.hidden=false;find("section button").focus();return;}
    frame=requestAnimationFrame(draw);
  }
  frame=requestAnimationFrame(draw);
}
