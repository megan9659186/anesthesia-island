/* 麻醉誘島:好麻吉超市 MaMarket 透明櫃裡的商品圖(canvas 2D 原創繪製,不用照片、不用真實品牌的名字或商標)
   PRODUCTS.draw(ctx, 名稱, x, y, w, h):在 (x,y,w,h) 的格子裡畫出這一樣商品,底部貼齊格子下緣。
   每一樣商品長什麼樣子寫在 SPEC(容器、內容物顏色、瓶蓋顏色、標籤文字)。超市新增商品、收集冊新增醫療用品時,
   要在這裡加一筆,否則櫃子裡會畫成一個問號盒子。藥物標籤上的濃度要和書庫、圖鑑卡一致。
   island.js 之前載入。 */
(function(){
"use strict";
const F=(w,s)=>`${w} ${Math.max(6,Math.round(s))}px "Noto Sans TC","Huninn",sans-serif`;
const hex=c=>typeof c==="number"?"#"+c.toString(16).padStart(6,"0"):c;
function shade(c,a){ c=hex(c); let r=parseInt(c.slice(1,3),16), g=parseInt(c.slice(3,5),16), b=parseInt(c.slice(5,7),16);
  const t=a<0?0:255, p=Math.abs(a); r=Math.round(r+(t-r)*p); g=Math.round(g+(t-g)*p); b=Math.round(b+(t-b)*p); return `rgb(${r},${g},${b})`; }
function rgba(c,a){ c=hex(c); return `rgba(${parseInt(c.slice(1,3),16)},${parseInt(c.slice(3,5),16)},${parseInt(c.slice(5,7),16)},${a})`; }
function rr(c,x,y,w,h,r){ r=Math.min(r,w/2,h/2); c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
// 文字縮到放得下(maxW),可以多行(用 \n 分行)
function txt(c,s,cx,cy,maxW,size,col,wt=700,rot=0){ if(!s) return; const L=String(s).split("\n"); let sz=size; c.font=F(wt,sz); while(sz>6&&L.some(l=>c.measureText(l).width>maxW)){ sz*=.92; c.font=F(wt,sz); }
  c.save(); c.translate(cx,cy); if(rot) c.rotate(rot); c.fillStyle=col; c.textAlign="center"; c.textBaseline="middle"; L.forEach((l,i)=>c.fillText(l,0,(i-(L.length-1)/2)*sz*1.08)); c.restore(); }
// 圓柱形的明暗(左暗、右上亮)
function cyl(c,x,w,col,y0,y1){ const g=c.createLinearGradient(x,0,x+w,0); g.addColorStop(0,shade(col,-.45)); g.addColorStop(.18,shade(col,-.1)); g.addColorStop(.38,shade(col,.35)); g.addColorStop(.5,hex(col)); g.addColorStop(.85,shade(col,-.25)); g.addColorStop(1,shade(col,-.55)); return g; }
function gloss(c,x,y,w,h,a=.45){ const g=c.createLinearGradient(x,0,x+w,0); g.addColorStop(0,"rgba(255,255,255,0)"); g.addColorStop(.5,`rgba(255,255,255,${a})`); g.addColorStop(1,"rgba(255,255,255,0)"); c.fillStyle=g; c.fillRect(x,y,w,h); }

/* ---------- 容器 ---------- */
// 鋁罐:汽水、啤酒、沙瓦
function can(c,cx,base,w,h,s){ const W=Math.min(w*.62,h*.5), H=Math.min(h*.95,W*1.9), x=cx-W/2, y=base-H;
  c.fillStyle=cyl(c,x,W,s.col); rr(c,x,y+H*.05,W,H*.9,W*.08); c.fill();
  if(s.c2){ c.save(); rr(c,x,y+H*.05,W,H*.9,W*.08); c.clip(); c.fillStyle=s.c2; c.beginPath(); c.moveTo(x,y+H*.62); for(let i=0;i<=10;i++) c.lineTo(x+W*i/10,y+H*(.6+Math.sin(i/10*Math.PI*2)*.05)); c.lineTo(x+W,y+H*.72); for(let i=10;i>=0;i--) c.lineTo(x+W*i/10,y+H*(.7+Math.sin(i/10*Math.PI*2)*.05)); c.fill(); c.restore(); }
  for(const [yy,hh] of [[y,H*.07],[base-H*.06,H*.06]]){ const g=c.createLinearGradient(x,0,x+W,0); g.addColorStop(0,"#8E959E"); g.addColorStop(.4,"#F2F4F7"); g.addColorStop(1,"#7A818A"); c.fillStyle=g; rr(c,x+W*.04,yy,W*.92,hh,W*.05); c.fill(); }
  txt(c,s.t,cx,y+H*.38,W*.86,W*.36,s.fg||"#fff",900); if(s.sub) txt(c,s.sub,cx,y+H*.84,W*.8,W*.17,s.fg2||"rgba(255,255,255,.85)",700);
  gloss(c,x+W*.55,y+H*.08,W*.18,H*.84,.35); }
// 瓶子(寶特瓶、酒瓶、吸入麻醉劑瓶、白蛋白):肩膀弧線、瓶頸、瓶蓋、液體、標籤
function bottle(c,cx,base,W,H,s){ const bodyH=H*(s.body||.6), neckW=W*(s.neck||.38), capH=H*(s.capH||.08), x=cx-W/2, top=base-H, sh=base-bodyH, nk=top+capH+H*(s.neckH||.12);
  const path=()=>{ c.beginPath(); c.moveTo(x+W*.06,base); c.quadraticCurveTo(x,base,x,base-W*.06); c.lineTo(x,sh); c.bezierCurveTo(x,sh-(sh-nk)*.55,cx-neckW/2,nk+(sh-nk)*.35,cx-neckW/2,nk); c.lineTo(cx-neckW/2,top+capH);
    c.lineTo(cx+neckW/2,top+capH); c.lineTo(cx+neckW/2,nk); c.bezierCurveTo(cx+neckW/2,nk+(sh-nk)*.35,x+W,sh-(sh-nk)*.55,x+W,sh); c.lineTo(x+W,base-W*.06); c.quadraticCurveTo(x+W,base,x+W-W*.06,base); c.closePath(); };
  path(); c.fillStyle=s.glass?cyl(c,x,W,s.glass):"rgba(225,240,250,.35)"; c.fill();
  if(s.liq){ const lv=base-(H-capH)*(s.lvl||.86); c.save(); path(); c.clip(); c.fillStyle=s.glass?rgba(s.liq,.55):cyl(c,x,W,s.liq); c.globalAlpha=s.glass?1:(s.op||.82); c.fillRect(x-2,lv,W+4,base-lv+2); c.restore(); }
  path(); c.strokeStyle="rgba(60,80,100,.35)"; c.lineWidth=Math.max(1,W*.025); c.stroke();
  // 瓶蓋/封箔
  if(s.foil){ c.fillStyle=cyl(c,cx-neckW/2-1,neckW+2,s.foil); c.fillRect(cx-neckW/2-1,top,neckW+2,capH+H*(s.foilH||.1)); }
  else { c.fillStyle=cyl(c,cx-neckW*.6,neckW*1.2,s.cap||"#ffffff"); rr(c,cx-neckW*.6,top,neckW*1.2,capH,neckW*.15); c.fill(); c.strokeStyle="rgba(0,0,0,.18)"; c.lineWidth=1; for(let i=1;i<6;i++){ c.beginPath(); c.moveTo(cx-neckW*.6+neckW*1.2*i/6,top+2); c.lineTo(cx-neckW*.6+neckW*1.2*i/6,top+capH-2); c.stroke(); } }
  // 標籤
  if(s.lab){ const ly=base-bodyH*(s.labT||.82), lh=bodyH*(s.labH||.5); c.fillStyle=s.lab; c.fillRect(x+1,ly,W-2,lh); if(s.band){ c.fillStyle=s.band; c.fillRect(x+1,ly,W-2,lh*.22); }
    txt(c,s.t,cx,ly+lh*(s.band?.55:.42),W*.86,W*.27,s.fg||"#222",900); if(s.sub) txt(c,s.sub,cx,ly+lh*.84,W*.84,W*.15,s.fg2||"#555",700); }
  gloss(c,x+W*.58,sh-bodyH*.0+2,W*.14,bodyH*.9,.4); }
// 安瓿:細長玻璃,中間有細頸與色環,藥名直著印在瓶身
function amp(c,cx,base,w,h,s){ const W=Math.min(w*.34,h*.21), H=Math.min(h*.92,W*4.4), x=cx-W/2, top=base-H, bh=H*.6, neck=base-H*.68, hw=W*.62;
  const glassP=()=>{ c.beginPath(); c.moveTo(x,base-W*.25); c.quadraticCurveTo(x,base,cx,base); c.quadraticCurveTo(x+W,base,x+W,base-W*.25); c.lineTo(x+W,base-bh); c.quadraticCurveTo(x+W,neck+H*.03,cx+W*.17,neck); c.quadraticCurveTo(cx+W*.17,neck-H*.04,cx+hw/2,neck-H*.08);
    c.lineTo(cx+hw/2,top+hw/2); c.arc(cx,top+hw/2,hw/2,0,Math.PI,true); c.lineTo(cx-hw/2,neck-H*.08); c.quadraticCurveTo(cx-W*.17,neck-H*.04,cx-W*.17,neck); c.quadraticCurveTo(x,neck+H*.03,x,base-bh); c.closePath(); };
  glassP(); c.fillStyle=s.amber?"rgba(170,95,30,.75)":"rgba(220,236,248,.5)"; c.fill();
  c.save(); glassP(); c.clip(); c.fillStyle=s.milk?"rgba(250,250,246,.97)":rgba(s.liq||"#e8f3fb",s.amber?.4:.55); c.fillRect(x,base-bh*.88,W,bh*.88); c.restore();
  glassP(); c.strokeStyle="rgba(70,90,110,.45)"; c.lineWidth=Math.max(1,W*.04); c.stroke();
  c.fillStyle=s.ring||"#E2463F"; c.fillRect(cx-W*.2,neck-H*.035,W*.4,H*.03); if(s.ring2){ c.fillStyle=s.ring2; c.fillRect(cx-W*.24,neck+H*.012,W*.48,H*.025); }
  if(s.band){ c.fillStyle=s.band; c.fillRect(x+W*.08,base-bh*.92,W*.84,bh*.1); }
  txt(c,s.t,cx,base-bh*.48,bh*.78,W*.5,s.milk?"#2A3A5A":(s.fg||"#1F3A68"),800,-Math.PI/2);
  gloss(c,x+W*.6,base-bh,W*.16,bh*.95,.5); }
// 小瓶(vial):鋁封口 + 掀蓋;液體、粉末或乳狀
function vial(c,cx,base,w,h,s){ const W=Math.min(w*.5,h*.4)*(s.big?1.15:1), H=Math.min(h*.92,W*1.75), x=cx-W/2, top=base-H, capH=H*.14, crimpH=H*.1, neckY=top+capH+crimpH, sh=neckY+H*.1, nw=W*.62;
  const glassP=()=>{ c.beginPath(); c.moveTo(x,base-W*.1); c.quadraticCurveTo(x,base,x+W*.1,base); c.lineTo(x+W-W*.1,base); c.quadraticCurveTo(x+W,base,x+W,base-W*.1); c.lineTo(x+W,sh+H*.06); c.quadraticCurveTo(x+W,sh,cx+nw/2,sh-H*.02); c.lineTo(cx+nw/2,neckY); c.lineTo(cx-nw/2,neckY); c.lineTo(cx-nw/2,sh-H*.02); c.quadraticCurveTo(x,sh,x,sh+H*.06); c.closePath(); };
  glassP(); c.fillStyle=s.amber?"rgba(150,80,25,.8)":"rgba(222,238,250,.55)"; c.fill();
  c.save(); glassP(); c.clip();
  if(s.powder){ const ph=(base-sh)*.32; c.fillStyle=s.powder; c.fillRect(x,base-ph,W,ph); c.fillStyle="rgba(255,255,255,.45)"; for(let i=0;i<14;i++) c.fillRect(x+((i*37)%100)/100*W,base-ph+((i*53)%100)/100*ph,W*.04,W*.04); }
  else { const lv=base-(base-sh)*.78; c.fillStyle=s.milk?"rgba(251,251,247,.98)":rgba(s.liq||"#e8f3fb",.5); c.fillRect(x,lv,W,base-lv); }
  c.restore(); glassP(); c.strokeStyle="rgba(70,90,110,.4)"; c.lineWidth=Math.max(1,W*.025); c.stroke();
  const cg=c.createLinearGradient(cx-nw*.58,0,cx+nw*.58,0); cg.addColorStop(0,"#9AA1AA"); cg.addColorStop(.45,"#F4F6F8"); cg.addColorStop(1,"#868D96"); c.fillStyle=cg; c.fillRect(cx-nw*.58,top+capH,nw*1.16,crimpH);
  c.fillStyle=cyl(c,cx-nw*.62,nw*1.24,s.cap||"#E2463F"); rr(c,cx-nw*.62,top,nw*1.24,capH*1.05,capH*.3); c.fill();
  const ly=sh+(base-sh)*.12, lh=(base-sh)*.66; c.fillStyle="#FFFFFF"; c.fillRect(x+1,ly,W-2,lh); c.fillStyle=s.band||s.cap||"#E2463F"; c.fillRect(x+1,ly,W-2,lh*.2);
  if(s.ctl){ c.fillStyle="#C8102E"; c.fillRect(x+1,ly+lh*.86,W-2,lh*.14); }
  txt(c,s.t,cx,ly+lh*.47,W*.9,W*.22,"#1B2A44",900); if(s.sub) txt(c,s.sub,cx,ly+lh*.72,W*.88,W*.14,"#4A5568",700);
  gloss(c,x+W*.66,sh,W*.12,base-sh-2,.45); }
// 點滴袋/血袋
function bag(c,cx,base,w,h,s){ const W=Math.min(w*.78,h*.6)*(s.small?.8:1), H=Math.min(h*.9,W*1.45), x=cx-W/2, top=base-H;
  c.fillStyle="rgba(235,242,248,.8)"; rr(c,cx-W*.12,top,W*.24,H*.1,W*.04); c.fill(); c.fillStyle="rgba(120,140,160,.6)"; c.beginPath(); c.arc(cx,top+H*.045,W*.05,0,Math.PI*2); c.fill();
  const by=top+H*.08, bh=H*.78; rr(c,x,by,W,bh,W*.1); c.fillStyle="rgba(236,244,250,.7)"; c.fill();
  c.save(); rr(c,x,by,W,bh,W*.1); c.clip(); const lg=c.createLinearGradient(x,0,x+W,0); lg.addColorStop(0,shade(s.liq,-.25)); lg.addColorStop(.4,hex(s.liq)); lg.addColorStop(1,shade(s.liq,-.3)); c.fillStyle=lg; c.fillRect(x,by+bh*(s.lvl||.12),W,bh);
  if(s.frost){ c.fillStyle="rgba(255,255,255,.35)"; for(let i=0;i<30;i++) c.fillRect(x+((i*29)%97)/97*W,by+((i*61)%89)/89*bh,W*.06,W*.02); } c.restore();
  rr(c,x,by,W,bh,W*.1); c.strokeStyle="rgba(90,110,130,.45)"; c.lineWidth=Math.max(1,W*.02); c.stroke();
  for(const dx of [-.2,.2]){ c.fillStyle=dx<0?"#F4F6F8":"#5AB4F0"; c.fillRect(cx+W*dx-W*.04,by+bh,W*.08,H*.12); }
  if(s.tube){ c.strokeStyle=rgba(s.liq,.9); c.lineWidth=W*.035; c.beginPath(); c.moveTo(x+W*.85,by+bh*.95); c.bezierCurveTo(x+W*1.12,by+bh*.95,x+W*1.1,by+bh*.25,x+W*.92,by+bh*.18); c.stroke(); }
  const ly=by+bh*.24, lh=bh*.5; c.fillStyle=s.labBg||"#FFFFFF"; c.fillRect(x+W*.1,ly,W*.8,lh); c.fillStyle=s.band||"#1F2A44"; c.fillRect(x+W*.1,ly,W*.8,lh*.22);
  txt(c,s.t,cx,ly+lh*.52,W*.74,W*.2,"#1B2A44",900); if(s.sub) txt(c,s.sub,cx,ly+lh*.82,W*.74,W*.12,"#4A5568",700);
  gloss(c,x+W*.62,by+bh*.05,W*.12,bh*.9,.35); }
// 無菌包(紙底 + 透明膜,裡面看得到東西),下面印品名/尺寸
function pack(c,cx,base,w,h,s,inner){ const W=Math.min(w*.84,h*.62), H=Math.min(h*.95,W*1.6), x=cx-W/2, top=base-H;
  c.fillStyle="#FBFCFD"; rr(c,x,top,W,H,W*.04); c.fill(); c.strokeStyle="rgba(120,140,160,.5)"; c.lineWidth=1; c.stroke();
  c.fillStyle=s.peel||"#3C8CD8"; c.beginPath(); c.moveTo(x,top); c.lineTo(x+W,top); c.lineTo(x+W,top+H*.07); c.lineTo(cx,top+H*.13); c.lineTo(x,top+H*.07); c.closePath(); c.fill();
  c.fillStyle="rgba(215,232,245,.45)"; rr(c,x+W*.07,top+H*.16,W*.86,H*.62,W*.03); c.fill();
  c.save(); rr(c,x+W*.07,top+H*.16,W*.86,H*.62,W*.03); c.clip(); inner(c,x+W*.07,top+H*.16,W*.86,H*.62); c.restore();
  gloss(c,x+W*.55,top+H*.17,W*.15,H*.6,.35);
  txt(c,s.t,cx,top+H*.86,W*.9,W*.2,"#1B2A44",900); if(s.sub) txt(c,s.sub,cx,top+H*.95,W*.9,W*.1,"#4A5568",700); }
// 盒裝(零食盒、牛奶糖、餅乾、巧克力)
function box(c,cx,base,w,h,s){ const W=Math.min(w*.8,h*.7)*(s.ws||1), H=Math.min(h*.95,W*(s.ar||1.3)), x=cx-W/2, top=base-H;
  const g=c.createLinearGradient(x,0,x+W,0); g.addColorStop(0,shade(s.col,-.2)); g.addColorStop(.3,hex(s.col)); g.addColorStop(1,shade(s.col,-.15)); c.fillStyle=g; rr(c,x,top,W,H,W*.04); c.fill();
  c.fillStyle=shade(s.col,.25); c.beginPath(); c.moveTo(x,top); c.lineTo(x+W*.12,top-H*.05); c.lineTo(x+W*1.0,top-H*.05); c.lineTo(x+W,top); c.closePath(); c.fill();
  if(s.pic) s.pic(c,x,top,W,H); txt(c,s.t,cx,top+H*(s.ty||.25),W*.86,W*.22,s.fg||"#fff",900); if(s.sub) txt(c,s.sub,cx,top+H*.9,W*.86,W*.11,s.fg2||"rgba(255,255,255,.9)",700); }
// 枕頭型零食袋(洋芋片、海苔):上下鋸齒封口
function chips(c,cx,base,w,h,s){ const W=Math.min(w*.82,h*.66), H=Math.min(h*.95,W*1.35), x=cx-W/2, top=base-H;
  c.beginPath(); c.moveTo(x+W*.06,top+H*.06); for(let i=0;i<=12;i++) c.lineTo(x+W*.06+W*.88*i/12,top+(i%2?0:H*.05)); c.quadraticCurveTo(x+W*1.02,top+H*.5,x+W*.94,base-H*.06);
  for(let i=12;i>=0;i--) c.lineTo(x+W*.06+W*.88*i/12,base-(i%2?0:H*.05)); c.quadraticCurveTo(x-W*.02,top+H*.5,x+W*.06,top+H*.06); c.closePath();
  const g=c.createLinearGradient(x,0,x+W,0); g.addColorStop(0,shade(s.col,-.3)); g.addColorStop(.35,shade(s.col,.2)); g.addColorStop(.6,hex(s.col)); g.addColorStop(1,shade(s.col,-.35)); c.fillStyle=g; c.fill();
  if(s.pic) s.pic(c,x,top,W,H); txt(c,s.t,cx,top+H*.3,W*.8,W*.22,s.fg||"#fff",900); if(s.sub) txt(c,s.sub,cx,top+H*.88,W*.8,W*.1,"rgba(255,255,255,.9)",700); gloss(c,x+W*.6,top+H*.1,W*.12,H*.8,.3); }
// 機器(幫浦、監視器、電擊器)
function device(c,cx,base,w,h,s){ const W=Math.min(w*.86,h*.85)*(s.ws||1), H=Math.min(h*.92,W*(s.ar||.8)), x=cx-W/2, top=base-H;
  const g=c.createLinearGradient(0,top,0,base); g.addColorStop(0,shade(s.col,.2)); g.addColorStop(1,shade(s.col,-.15)); c.fillStyle=g; rr(c,x,top,W,H,W*.06); c.fill(); c.strokeStyle="rgba(0,0,0,.25)"; c.lineWidth=1; c.stroke();
  if(s.scr){ const sx=x+W*(s.scr[0]), sy=top+H*s.scr[1], sw=W*s.scr[2], shh=H*s.scr[3]; c.fillStyle="#0E1A24"; rr(c,sx,sy,sw,shh,W*.02); c.fill(); if(s.draw) s.draw(c,sx,sy,sw,shh); }
  if(s.keys){ c.fillStyle="#DDE3EA"; for(let i=0;i<3;i++) for(let j=0;j<3;j++){ rr(c,x+W*(.62+i*.11),top+H*(.42+j*.15),W*.08,H*.1,W*.015); c.fill(); } }
  if(s.extra) s.extra(c,x,top,W,H);
  if(s.t) txt(c,s.t,cx,top+H*(s.ty||.9),W*.9,W*.12,s.fg||"#1B2A44",900); }
// 手術室夥伴卡
function card(c,cx,base,w,h,s){ const W=Math.min(w*.78,h*.6), H=Math.min(h*.95,W*1.45), x=cx-W/2, top=base-H;
  const g=c.createLinearGradient(0,top,0,base); g.addColorStop(0,"#FFF6DC"); g.addColorStop(1,"#F1D9A0"); c.fillStyle=g; rr(c,x,top,W,H,W*.07); c.fill(); c.strokeStyle="#C9962F"; c.lineWidth=W*.035; c.stroke();
  c.fillStyle=s.bg||"#DFF1F5"; rr(c,x+W*.1,top+H*.1,W*.8,H*.56,W*.04); c.fill();
  const hx=cx, hy=top+H*.3, r=W*.13; c.fillStyle=s.scrub; rr(c,hx-W*.24,hy+r*.9,W*.48,H*.3,W*.12); c.fill(); c.fillStyle="#FFDCC8"; c.beginPath(); c.arc(hx,hy,r,0,Math.PI*2); c.fill();
  c.fillStyle=s.cap; c.beginPath(); c.arc(hx,hy-r*.15,r*1.05,Math.PI,0); c.fill(); if(s.mask){ c.fillStyle="#BFE3F0"; c.fillRect(hx-r*.75,hy+r*.15,r*1.5,r*.6); }
  c.fillStyle="#3B3347"; c.beginPath(); c.arc(hx-r*.38,hy,r*.1,0,Math.PI*2); c.arc(hx+r*.38,hy,r*.1,0,Math.PI*2); c.fill();
  for(let i=0;i<s.star;i++){ c.fillStyle="#E2A12E"; txt(c,"★",x+W*(.25+i*.25),top+H*.74,W*.2,W*.16,"#E2A12E",900); }
  txt(c,s.t,cx,top+H*.86,W*.86,W*.14,"#5A3A12",900); }

/* ---------- 小插圖 ---------- */
function ett(c,x,y,w,h,s){ c.lineCap="round"; c.strokeStyle="rgba(235,245,250,.95)"; c.lineWidth=w*.1; c.beginPath(); c.moveTo(x+w*.5,y+h*.12); c.bezierCurveTo(x+w*.5,y+h*.6,x+w*.3,y+h*.8,x+w*.62,y+h*.92); c.stroke();
  c.strokeStyle="rgba(120,170,200,.6)"; c.lineWidth=w*.02; c.stroke(); c.fillStyle="rgba(230,240,248,.8)"; c.beginPath(); c.ellipse(x+w*.47,y+h*.78,w*.1,h*.07,-.6,0,Math.PI*2); c.fill();
  c.fillStyle="#F4F6F8"; c.fillRect(x+w*.4,y+h*.03,w*.2,h*.1); if(s.blue){ c.strokeStyle="#3C8CD8"; c.lineWidth=w*.08; c.beginPath(); c.moveTo(x+w*.56,y+h*.2); c.bezierCurveTo(x+w*.6,y+h*.6,x+w*.45,y+h*.82,x+w*.7,y+h*.95); c.stroke(); }
  c.strokeStyle="#5AB4F0"; c.lineWidth=w*.015; c.beginPath(); c.moveTo(x+w*.45,y+h*.4); c.quadraticCurveTo(x+w*.2,y+h*.3,x+w*.22,y+h*.15); c.stroke(); c.fillStyle="#3C8CD8"; c.beginPath(); c.ellipse(x+w*.22,y+h*.12,w*.06,h*.04,0,0,Math.PI*2); c.fill(); }
function lma(c,x,y,w,h){ c.strokeStyle="rgba(240,246,250,.95)"; c.lineWidth=w*.11; c.lineCap="round"; c.beginPath(); c.moveTo(x+w*.5,y+h*.1); c.quadraticCurveTo(x+w*.5,y+h*.5,x+w*.5,y+h*.6); c.stroke();
  c.fillStyle="rgba(250,215,205,.9)"; c.beginPath(); c.ellipse(x+w*.5,y+h*.75,w*.2,h*.17,0,0,Math.PI*2); c.fill(); c.fillStyle="rgba(240,180,170,.9)"; c.beginPath(); c.ellipse(x+w*.5,y+h*.75,w*.11,h*.11,0,0,Math.PI*2); c.fill(); }
function cath(c,x,y,w,h,s){ c.strokeStyle=s.line||"#F4F6F8"; c.lineWidth=w*.05; c.lineCap="round"; for(let k=0;k<3;k++){ c.beginPath(); c.arc(x+w*.5,y+h*.62,Math.min(w,h)*(.34-k*.09),-Math.PI/2,Math.PI*1.4); c.stroke(); }
  c.beginPath(); c.moveTo(x+w*.5,y+h*.62-Math.min(w,h)*.34); c.lineTo(x+w*.5,y+h*.26); c.stroke();
  (s.hubs||["#F4F6F8"]).forEach((col,i)=>{ c.fillStyle=col; rr(c,x+w*(.2+i*.22),y+h*.06,w*.16,h*.18,w*.03); c.fill(); }); }
function ivcath(c,x,y,w,h,s){ c.fillStyle="rgba(240,246,250,.95)"; c.fillRect(x+w*.47,y+h*.08,w*.06,h*.5); c.fillStyle="#C9CED6"; c.fillRect(x+w*.49,y+h*.56,w*.02,h*.34);
  c.fillStyle=s.hub; rr(c,x+w*.3,y+h*.12,w*.4,h*.22,w*.05); c.fill(); c.fillStyle=shade(s.hub,-.2); c.fillRect(x+w*.2,y+h*.18,w*.6,h*.06); }
function blades(c,x,y,w,h,vid){ const g=c.createLinearGradient(x+w*.3,0,x+w*.55,0); g.addColorStop(0,"#7E858E"); g.addColorStop(.5,"#EEF1F4"); g.addColorStop(1,"#6E757E"); c.fillStyle=g; rr(c,x+w*.3,y+h*.35,w*.24,h*.6,w*.05); c.fill();
  c.strokeStyle="rgba(0,0,0,.25)"; c.lineWidth=1; for(let i=0;i<8;i++){ c.beginPath(); c.moveTo(x+w*.3,y+h*(.42+i*.065)); c.lineTo(x+w*.54,y+h*(.42+i*.065)); c.stroke(); }
  c.strokeStyle="#D6DAE0"; c.lineWidth=w*.08; c.lineCap="round"; c.beginPath(); c.moveTo(x+w*.42,y+h*.36); c.lineTo(x+w*.48,y+h*.3); c.quadraticCurveTo(x+w*.85,y+h*.25,x+w*.9,y+h*.5); c.stroke();
  if(vid){ c.fillStyle="#22272E"; rr(c,x+w*.2,y+h*.04,w*.48,h*.26,w*.03); c.fill(); c.fillStyle="#E39AA8"; rr(c,x+w*.25,y+h*.07,w*.38,h*.2,w*.02); c.fill(); c.fillStyle="#9A3A4A"; c.beginPath(); c.moveTo(x+w*.44,y+h*.1); c.lineTo(x+w*.36,y+h*.24); c.lineTo(x+w*.52,y+h*.24); c.closePath(); c.fill(); } }

/* ---------- 每一樣商品 ---------- */
const V=(t,o)=>Object.assign({k:"vial",t},o), A=(t,o)=>Object.assign({k:"amp",t},o);
const SPEC={
  // 麻醉藥物
  "Propofol":V("Propofol",{sub:"1% 200 mg/20 mL",milk:true,cap:"#F2F2F2",band:"#3C8CD8",big:true}),
  "Etomidate":A("Etomidate 20mg/10mL",{milk:true,ring:"#E2463F",band:"#F2C94C"}),
  "Ketamine":V("Ketamine",{sub:"500 mg/10 mL",cap:"#E2463F",band:"#7B3FA0",ctl:true}),
  "Midazolam":A("Midazolam 5mg/mL",{ring:"#2E9C97",band:"#2E9C97"}),
  "Dexmedetomidine":V("Dexmede-\ntomidine",{sub:"200 mcg/2 mL",cap:"#5AB4F0",band:"#5AB4F0"}),
  "Remimazolam":V("Remimazolam",{sub:"注射用粉末",powder:"#FFFFFF",cap:"#9B7FD1",band:"#9B7FD1"}),
  "Fentanyl":A("Fentanyl 0.1mg/2mL",{ring:"#1F6FB2",band:"#C8102E"}),
  "Morphine":A("Morphine 10mg/mL",{ring:"#C8102E",band:"#C8102E"}),
  "Remifentanil":V("Remifentanil",{sub:"1 mg 粉末",powder:"#FFFFFF",cap:"#F28A3D",band:"#C8102E",ctl:true}),
  "Meperidine":A("Meperidine 50mg/mL",{ring:"#7B3FA0",band:"#C8102E"}),
  "Sevoflurane":{k:"bottle",t:"Sevoflurane",sub:"250 mL",cap:"#F2C94C",lab:"#F2C94C",fg:"#3A2A00",glass:"#C98A2E",liq:"#F4E7C0",body:.66,neck:.4},
  "Desflurane":{k:"bottle",t:"Desflurane",sub:"240 mL",cap:"#3C8CD8",lab:"#3C8CD8",fg:"#fff",fg2:"#E6F2FF",glass:"#C98A2E",liq:"#F4E7C0",body:.66,neck:.4},
  "Isoflurane":{k:"bottle",t:"Isoflurane",sub:"250 mL",cap:"#9B4FC8",lab:"#9B4FC8",fg:"#fff",fg2:"#F2E6FF",glass:"#C98A2E",liq:"#F4E7C0",body:.66,neck:.4},
  "Rocuronium":V("Rocuronium",{sub:"50 mg/5 mL",cap:"#F28A3D",band:"#E2463F"}),
  "Cisatracurium":V("Cisatracurium",{sub:"10 mg/5 mL",cap:"#E2463F",band:"#E2463F"}),
  "Succinylcholine":V("Succinyl-\ncholine",{sub:"20 mg/mL",cap:"#E2463F",band:"#C8102E"}),
  "Sugammadex":V("Sugammadex",{sub:"200 mg/2 mL",cap:"#7B3FA0",band:"#7B3FA0"}),
  "Neostigmine":A("Neostigmine 0.5mg/mL",{ring:"#5DAE8B",band:"#5DAE8B"}),
  "Glycopyrrolate":A("Glycopyrrolate 0.2mg/mL",{ring:"#F2C94C",band:"#5DAE8B"}),
  "Atropine":A("Atropine sulfate",{ring:"#3C8CD8",band:"#5DAE8B"}),
  "Lidocaine":V("Lidocaine",{sub:"2%",cap:"#5AB4F0",band:"#3C8CD8"}),
  "Bupivacaine":A("Bupivacaine 0.5%",{ring:"#1F6FB2",band:"#3C8CD8"}),
  "Ropivacaine":A("Ropivacaine 7.5mg/mL",{ring:"#5AB4F0",band:"#3C8CD8"}),
  "Naloxone":A("Naloxone 0.4mg/mL",{ring:"#F28A3D",band:"#F28A3D"}),
  "Flumazenil":A("Flumazenil 0.5mg/5mL",{ring:"#F2C94C",band:"#F28A3D"}),
  "Dantrolene":V("Dantrolene",{sub:"20 mg 粉末",powder:"#F28A1E",cap:"#F28A1E",band:"#F28A1E",big:true}),
  "Ondansetron":A("Ondansetron 4mg/2mL",{ring:"#9B7FD1",band:"#9B7FD1"}),
  "Dexamethasone":A("Dexamethasone 5mg/mL",{ring:"#2E9C97",band:"#2E9C97"}),
  "Intralipid 20%":{k:"bag",t:"脂肪乳劑",sub:"20% 100 mL",liq:"#FBFBF6",band:"#F2C94C"},
  // 升壓與降壓藥
  "Ephedrine":A("Ephedrine",{ring:"#E2463F",band:"#E2463F"}),
  "Phenylephrine":A("Phenylephrine 10mg/mL",{ring:"#F28A3D",band:"#E2463F"}),
  "Epinephrine":A("Epinephrine 1mg/mL",{amber:true,ring:"#C8102E",band:"#C8102E",fg:"#fff"}),
  "Norepinephrine":A("Norepinephrine 4mg/4mL",{amber:true,ring:"#7B3FA0",band:"#C8102E",fg:"#fff"}),
  "Vasopressin":A("Vasopressin 20U/mL",{ring:"#3C8CD8",band:"#E2463F"}),
  "Dopamine":A("Dopamine 200mg/5mL",{ring:"#F2C94C",band:"#E2463F"}),
  "Dobutamine":V("Dobutamine",{sub:"250 mg/20 mL",cap:"#F2C94C",band:"#E2463F",big:true}),
  "Milrinone":A("Milrinone 10mg/10mL",{liq:"#F7EBA8",ring:"#5DAE8B",band:"#E2463F"}),
  "Nitroglycerin":A("Nitroglycerin",{amber:true,ring:"#E2463F",band:"#3C8CD8",fg:"#fff"}),
  "Labetalol":A("Labetalol 5mg/mL",{ring:"#3C8CD8",band:"#3C8CD8"}),
  "Esmolol":V("Esmolol",{sub:"100 mg/10 mL",cap:"#3C8CD8",band:"#3C8CD8"}),
  "Nicardipine":A("Nicardipine 10mg/10mL",{amber:true,ring:"#F2C94C",band:"#3C8CD8",fg:"#fff"}),
  "Hydralazine":A("Hydralazine 20mg/mL",{ring:"#5DAE8B",band:"#3C8CD8"}),
  "Nitroprusside":V("Nitroprusside",{sub:"50 mg 粉末・避光",powder:"#E9B48A",amber:true,cap:"#8A4A20",band:"#3C8CD8"}),
  // 血品
  "PRBC":{k:"bag",t:"PRBC",sub:"A 型 Rh+",liq:"#7A0F1E",band:"#C8102E",tube:true,lvl:.05},
  "FFP":{k:"bag",t:"FFP",sub:"新鮮冷凍血漿",liq:"#F2D16B",band:"#F2C94C",frost:true},
  "Platelet":{k:"bag",t:"Platelet",sub:"血小板",liq:"#F5C47A",band:"#F28A3D"},
  "Cryoprecipitate":{k:"bag",t:"Cryo",sub:"冷凍沉澱品",liq:"#F3E3A2",band:"#5AB4F0",small:true,frost:true},
  "Albumin":{k:"bottle",t:"Albumin",sub:"白蛋白",cap:"#3C8CD8",lab:"#FFFFFF",band:"#3C8CD8",liq:"#F2D66B",op:.7,body:.68,neck:.5},
  // 呼吸道與管路、監測
  "雙腔管 DLT":{k:"pack",t:"DLT 37Fr",sub:"雙腔管",inner:(c,x,y,w,h)=>ett(c,x,y,w,h,{blue:true})},
  "LMA":{k:"pack",t:"LMA #4",sub:"喉罩",inner:lma},
  "FloTrac":{k:"pack",t:"FloTrac",sub:"心輸出量感測器",peel:"#5DAE8B",inner:(c,x,y,w,h)=>{ c.fillStyle="#5DAE8B"; rr(c,x+w*.3,y+h*.35,w*.4,h*.25,w*.05); c.fill(); c.strokeStyle="#F4F6F8"; c.lineWidth=w*.04; c.beginPath(); c.moveTo(x+w*.1,y+h*.2); c.quadraticCurveTo(x+w*.3,y+h*.5,x+w*.5,y+h*.47); c.quadraticCurveTo(x+w*.9,y+h*.5,x+w*.85,y+h*.9); c.stroke(); }},
  "Trachway":{k:"device",t:"Trachway",col:"#E8ECF0",ar:1.2,ws:.8,scr:[.15,.08,.7,.32],draw:(c,x,y,w,h)=>{ c.fillStyle="#E39AA8"; c.fillRect(x+3,y+3,w-6,h-6); c.fillStyle="#9A3A4A"; c.beginPath(); c.moveTo(x+w*.5,y+h*.2); c.lineTo(x+w*.35,y+h*.85); c.lineTo(x+w*.65,y+h*.85); c.closePath(); c.fill(); },
    extra:(c,x,y,W,H)=>{ c.strokeStyle="#B8BEC6"; c.lineWidth=W*.06; c.lineCap="round"; c.beginPath(); c.moveTo(x+W*.5,y+H*.42); c.lineTo(x+W*.5,y+H*.68); c.quadraticCurveTo(x+W*.5,y+H*.8,x+W*.75,y+H*.8); c.stroke(); }},
  "喉頭鏡":{k:"pack",t:"喉頭鏡",sub:"Macintosh 3",peel:"#8A929C",inner:(c,x,y,w,h)=>blades(c,x,y,w,h,false)},
  "影像喉頭鏡":{k:"pack",t:"影像喉頭鏡",sub:"video laryngoscope",peel:"#1F2A44",inner:(c,x,y,w,h)=>blades(c,x,y,w,h,true)},
  "Bougie":{k:"pack",t:"Bougie",sub:"15 Fr",peel:"#F28A3D",inner:(c,x,y,w,h)=>{ c.strokeStyle="#F2A24C"; c.lineWidth=w*.06; c.lineCap="round"; c.beginPath(); c.moveTo(x+w*.5,y+h*.95); c.lineTo(x+w*.5,y+h*.18); c.quadraticCurveTo(x+w*.5,y+h*.06,x+w*.7,y+h*.05); c.stroke(); }},
  "A-line":{k:"pack",t:"A-line",sub:"20G + 壓力傳感器",peel:"#C8102E",inner:(c,x,y,w,h)=>{ ivcath(c,x,y,w*.5,h,{hub:"#F29BB8"}); c.fillStyle="#F4F6F8"; rr(c,x+w*.55,y+h*.3,w*.3,h*.3,w*.04); c.fill(); c.fillStyle="#C8102E"; c.fillRect(x+w*.6,y+h*.4,w*.2,h*.06); c.strokeStyle="#E2463F"; c.lineWidth=w*.03; c.beginPath(); c.moveTo(x+w*.7,y+h*.6); c.quadraticCurveTo(x+w*.7,y+h*.95,x+w*.4,y+h*.9); c.stroke(); }},
  "CVC":{k:"pack",t:"CVC",sub:"三腔中心靜脈導管",peel:"#3C8CD8",inner:(c,x,y,w,h)=>cath(c,x,y,w,h,{hubs:["#3C8CD8","#F4F6F8","#8A5A3A"]})},
  "PICC":{k:"pack",t:"PICC",sub:"周邊置入中心導管",peel:"#9B7FD1",inner:(c,x,y,w,h)=>cath(c,x,y,w,h,{line:"#B9A6E8",hubs:["#9B7FD1","#9B7FD1"]})},
  "IV 18G":{k:"pack",t:"IV 18G",sub:"靜脈留置針",peel:"#3FA34D",inner:(c,x,y,w,h)=>ivcath(c,x,y,w,h,{hub:"#3FA34D"})},
  "IV 20G":{k:"pack",t:"IV 20G",sub:"靜脈留置針",peel:"#F29BB8",inner:(c,x,y,w,h)=>ivcath(c,x,y,w,h,{hub:"#F29BB8"})},
  "IV 22G":{k:"pack",t:"IV 22G",sub:"靜脈留置針",peel:"#3C8CD8",inner:(c,x,y,w,h)=>ivcath(c,x,y,w,h,{hub:"#3C8CD8"})},
  "Foley":{k:"pack",t:"Foley 16Fr",sub:"導尿管 + 尿袋",peel:"#F2C94C",inner:(c,x,y,w,h)=>{ cath(c,x,y,w,h*.6,{line:"#F2E2B8",hubs:["#F2C94C","#F4F6F8"]}); c.fillStyle="rgba(240,246,250,.9)"; rr(c,x+w*.15,y+h*.62,w*.7,h*.34,w*.05); c.fill(); c.strokeStyle="#8FB8D8"; c.lineWidth=1; c.stroke(); }},
  "BIS":{k:"pack",t:"BIS 感測貼片",sub:"腦波麻醉深度",peel:"#1F6FB2",inner:(c,x,y,w,h)=>{ c.fillStyle="#F4F6F8"; for(const [px,py] of [[.25,.3],[.5,.45],[.7,.6],[.45,.75]]){ c.beginPath(); c.arc(x+w*px,y+h*py,w*.1,0,Math.PI*2); c.fill(); } c.fillStyle="#1F6FB2"; c.fillRect(x+w*.25,y+h*.28,w*.5,h*.05); c.fillRect(x+w*.4,y+h*.08,w*.2,h*.2); }},
  "NMT":{k:"device",t:"NMT 肌鬆監測",col:"#F4F6F8",ar:1.0,ws:.8,scr:[.12,.1,.76,.4],draw:(c,x,y,w,h)=>{ txt(c,"TOF 4/4",x+w/2,y+h*.35,w*.9,h*.3,"#7CFFB2",900); c.fillStyle="#7CFFB2"; for(let i=0;i<4;i++) c.fillRect(x+w*(.15+i*.2),y+h*(.9-.5*(1-i*.08)),w*.12,h*.5*(1-i*.08)); }, keys:false,
    extra:(c,x,y,W,H)=>{ for(const k of [0,1]){ c.fillStyle="#F4F6F8"; c.beginPath(); c.arc(x+W*(.3+k*.4),y+H*.68,W*.09,0,Math.PI*2); c.fill(); c.fillStyle=k?"#E2463F":"#1B1B1B"; c.beginPath(); c.arc(x+W*(.3+k*.4),y+H*.68,W*.035,0,Math.PI*2); c.fill(); } }},
  "溫毯被":{k:"chips",t:"溫毯被",sub:"充氣式保溫毯",col:"#3C8CD8",pic:(c,x,y,W,H)=>{ c.fillStyle="rgba(255,255,255,.85)"; for(let i=0;i<4;i++) rr(c,x+W*.2,y+H*(.45+i*.1),W*.6,H*.06,H*.02),c.fill(); }},
  // 手術室夥伴卡
  "麻醉主治醫師":{k:"card",t:"麻醉主治醫師",scrub:"#34507F",cap:"#2F4A7A",star:3},
  "麻醉巡迴員":{k:"card",t:"麻醉巡迴員",scrub:"#5E9E7E",cap:"#F2C94C",star:3},
  "CRNA 學姊":{k:"card",t:"CRNA 學姊",scrub:"#F2A7BE",cap:"#E46F8E",star:2},
  "外科醫師":{k:"card",t:"外科醫師",scrub:"#5E9E7E",cap:"#5DAE8B",star:2,mask:true},
  "刷手護理師":{k:"card",t:"刷手護理師",scrub:"#4A90D9",cap:"#9FC9F0",star:2,mask:true},
  // 設備
  "升降椅":{k:"food",draw:(c,cx,base,w,h)=>{ const W=w*.7, H=h*.8, x=cx-W/2, y=base-H; c.fillStyle="#2F4A7A"; c.beginPath(); c.ellipse(cx,y+H*.28,W*.42,H*.1,0,0,Math.PI*2); c.fill(); c.fillStyle="#8A929C"; c.fillRect(cx-W*.04,y+H*.33,W*.08,H*.45); c.strokeStyle="#5A6068"; c.lineWidth=W*.05;
    for(const d of [-1,0,1]){ c.beginPath(); c.moveTo(cx,y+H*.8); c.lineTo(cx+d*W*.38,y+H*.92); c.stroke(); c.fillStyle="#22272E"; c.beginPath(); c.arc(cx+d*W*.38,y+H*.95,W*.05,0,Math.PI*2); c.fill(); } NOLAB||txt(c,"升降椅",cx,y+H*.08,w,w*.15,"#1B2A44",900); }},
  "點滴架":{k:"food",draw:(c,cx,base,w,h)=>{ const H=h*.95, y=base-H, W=w*.6; c.fillStyle="#B8BEC6"; c.fillRect(cx-W*.04,y+H*.06,W*.08,H*.86); c.fillRect(cx-W*.4,y+H*.08,W*.8,H*.025); c.fillStyle="rgba(220,236,248,.85)"; rr(c,cx-W*.42,y+H*.12,W*.3,H*.22,W*.05); c.fill(); c.strokeStyle="#5A6068"; c.lineWidth=W*.05;
    for(const d of [-1,1]){ c.beginPath(); c.moveTo(cx,y+H*.9); c.lineTo(cx+d*W*.45,y+H); c.stroke(); } NOLAB||txt(c,"點滴架",cx+W*.45,y+H*.5,H*.5,w*.15,"#1B2A44",900,-Math.PI/2); }},
  "電擊器":{k:"device",t:"電擊器 AED/除顫",col:"#F2C94C",ar:.85,scr:[.08,.1,.5,.45],draw:(c,x,y,w,h)=>{ c.strokeStyle="#7CFF7C"; c.lineWidth=2; c.beginPath(); for(let i=0;i<=20;i++){ const xx=x+w*i/20; c.lineTo(xx,y+h*(.55-(i%7===3?.35:0)+(i%7===4?.15:0))); } c.stroke(); },
    extra:(c,x,y,W,H)=>{ for(const k of [0,1]){ c.fillStyle="#22272E"; rr(c,x+W*(.64),y+H*(.12+k*.3),W*.28,H*.22,W*.04); c.fill(); } c.fillStyle="#E2463F"; c.beginPath(); c.arc(x+W*.3,y+H*.72,W*.08,0,Math.PI*2); c.fill(); }},
  "Syringe pump":{k:"device",t:"Syringe pump",col:"#F4F6F8",ar:.55,ws:1,scr:[.06,.15,.3,.45],draw:(c,x,y,w,h)=>txt(c,"5.0",x+w/2,y+h/2,w*.9,h*.6,"#7CFFB2",900),
    extra:(c,x,y,W,H)=>{ c.fillStyle="rgba(225,240,250,.9)"; rr(c,x+W*.42,y+H*.2,W*.45,H*.28,W*.03); c.fill(); c.fillStyle="#F2E6B8"; c.fillRect(x+W*.44,y+H*.25,W*.3,H*.18); c.fillStyle="#8A929C"; c.fillRect(x+W*.74,y+H*.28,W*.18,H*.12); }},
  "亞培幫浦":{k:"device",t:"輸液幫浦",col:"#EEF1F4",ar:1.05,ws:.85,scr:[.1,.08,.5,.3],draw:(c,x,y,w,h)=>txt(c,"125 mL/h",x+w/2,y+h/2,w*.9,h*.5,"#7CC8FF",900),keys:true,
    extra:(c,x,y,W,H)=>{ c.fillStyle="#C9CED6"; rr(c,x+W*.1,y+H*.45,W*.45,H*.35,W*.03); c.fill(); c.strokeStyle="#5AB4F0"; c.lineWidth=W*.03; c.beginPath(); c.moveTo(x+W*.32,y); c.lineTo(x+W*.32,y+H); c.stroke(); }},
  "ANI":{k:"device",t:"ANI 監視器",col:"#2A2F36",fg:"#FFE7A8",ar:.8,scr:[.08,.1,.84,.62],draw:(c,x,y,w,h)=>{ txt(c,"ANI 62",x+w*.3,y+h*.3,w*.5,h*.3,"#FFD86B",900); c.strokeStyle="#7CC8FF"; c.lineWidth=2; c.beginPath(); for(let i=0;i<=30;i++) c.lineTo(x+w*i/30,y+h*(.7+Math.sin(i*.9)*.15)); c.stroke(); }},
  "PCA":{k:"device",t:"PCA 止痛幫浦",col:"#F4F6F8",ar:1.1,ws:.8,scr:[.12,.08,.76,.3],draw:(c,x,y,w,h)=>txt(c,"PCA",x+w/2,y+h/2,w*.9,h*.6,"#7CFFB2",900),keys:true,
    extra:(c,x,y,W,H)=>{ c.strokeStyle="#8A929C"; c.lineWidth=W*.03; c.beginPath(); c.moveTo(x+W*.2,y+H*.7); c.quadraticCurveTo(x-W*.05,y+H*.8,x+W*.12,y+H*.92); c.stroke(); c.fillStyle="#E2463F"; c.beginPath(); c.arc(x+W*.12,y+H*.92,W*.06,0,Math.PI*2); c.fill(); }},
  "PCEA":{k:"device",t:"PCEA 硬膜外幫浦",col:"#FFF6DC",ar:1.1,ws:.8,scr:[.12,.08,.76,.3],draw:(c,x,y,w,h)=>txt(c,"PCEA",x+w/2,y+h/2,w*.9,h*.6,"#FFD86B",900),keys:true,
    extra:(c,x,y,W,H)=>{ c.fillStyle="#F2C94C"; c.fillRect(x+W*.05,y+H*.45,W*.5,H*.08); txt(c,"EPIDURAL",x+W*.3,y+H*.49,W*.48,H*.06,"#3A2A00",900); }},
  // 汽水、飲料
  "可樂":{k:"can",t:"可樂",sub:"COLA 330ml",col:"#C8102E",c2:"#FFFFFF"},
  "檸檬汽水":{k:"can",t:"檸檬汽水",sub:"LEMON",col:"#8CC63F",c2:"#FFF35C"},
  "沙士":{k:"can",t:"沙士",sub:"ROOT BEER",col:"#5A2414",c2:"#F2C94C"},
  "橘子汽水":{k:"can",t:"橘子汽水",sub:"ORANGE",col:"#FF8A1E",c2:"#FFFFFF"},
  "葡萄汽水":{k:"can",t:"葡萄汽水",sub:"GRAPE",col:"#6A2C91",c2:"#C9A0E8"},
  "運動飲料":{k:"bottle",t:"運動飲料",sub:"ION 600ml",cap:"#1F6FB2",liq:"#9FD8F5",lab:"#1F6FB2",fg:"#fff",fg2:"#E6F2FF",body:.72,neck:.36},
  "無糖綠茶":{k:"bottle",t:"無糖綠茶",sub:"GREEN TEA",cap:"#3F8F4E",liq:"#C9DC86",lab:"#FFFFFF",band:"#3F8F4E",fg:"#2A5A2E",body:.72,neck:.36},
  "鮮奶茶":{k:"bottle",t:"鮮奶茶",sub:"MILK TEA",cap:"#8A5A3A",liq:"#D9B38C",op:.95,lab:"#FFF6E8",band:"#8A5A3A",fg:"#5A3A22",body:.72,neck:.4},
  "蘋果汁":{k:"bottle",t:"蘋果汁",sub:"100% APPLE",cap:"#C8102E",liq:"#F2B33D",lab:"#FFFFFF",band:"#C8102E",fg:"#8A1A1A",body:.72,neck:.4},
  "礦泉水":{k:"bottle",t:"礦泉水",sub:"WATER 600ml",cap:"#5AB4F0",liq:"#E6F6FF",op:.4,lab:"#5AB4F0",fg:"#fff",fg2:"#fff",body:.74,neck:.34},
  // 酒
  "生啤酒":{k:"can",t:"生啤酒",sub:"LAGER 500ml",col:"#E8B923",c2:"#FFFFFF",fg:"#5A3A00",fg2:"#5A3A00"},
  "黑啤酒":{k:"can",t:"黑啤酒",sub:"STOUT",col:"#2B1B12",c2:"#C98A2E"},
  "水蜜桃啤酒":{k:"can",t:"水蜜桃\n啤酒",sub:"PEACH",col:"#F29BB8",c2:"#FFFFFF"},
  "檸檬沙瓦":{k:"can",t:"檸檬\n沙瓦",sub:"SOUR 4%",col:"#DDEB7A",c2:"#3F8F4E",fg:"#2A4A10",fg2:"#2A4A10"},
  "葡萄柚沙瓦":{k:"can",t:"葡萄柚\n沙瓦",sub:"SOUR 4%",col:"#F58A7A",c2:"#FFFFFF"},
  "威士忌嗨棒":{k:"can",t:"威士忌\n嗨棒",sub:"HIGHBALL",col:"#1F2A44",c2:"#C98A2E"},
  "梅酒":{k:"bottle",t:"梅酒",sub:"UMESHU",glass:"#D9B85A",liq:"#C9952E",cap:"#5A3A22",lab:"#FFF4DC",fg:"#5A3A22",body:.62,neck:.34},
  "清酒":{k:"bottle",t:"清酒",sub:"SAKE",glass:"#F4F4F0",liq:"#F4F4EA",cap:"#C8102E",lab:"#FFFFFF",band:"#C8102E",fg:"#1B1B1B",body:.6,neck:.3},
  "高粱酒":{k:"bottle",t:"高粱酒",sub:"58%",liq:"#FBFBFB",op:.3,cap:"#C8102E",lab:"#C8102E",fg:"#FFE7A8",fg2:"#FFE7A8",body:.62,neck:.3},
  "紅酒":{k:"bottle",t:"紅酒",sub:"RED WINE",glass:"#2E1A14",cap:"#7A1F2B",foil:"#7A1F2B",lab:"#F7EEDC",fg:"#7A1F2B",body:.56,neck:.28,neckH:.2},
  "白酒":{k:"bottle",t:"白酒",sub:"WHITE WINE",glass:"#6E8E3A",liq:"#EAD98B",foil:"#D9A84E",lab:"#FFFFFF",fg:"#5A6A1E",body:.56,neck:.28,neckH:.2},
  "香檳":{k:"bottle",t:"香檳",sub:"BRUT",glass:"#1E3A22",foil:"#D9A84E",foilH:.18,lab:"#F3E2A0",fg:"#3A2A00",body:.56,neck:.3,neckH:.18},
  // 零食、冰品、熱食
  "洋芋片":{k:"chips",t:"洋芋片",sub:"原味",col:"#F2C94C",fg:"#C8102E",pic:(c,x,y,W,H)=>{ c.fillStyle="#FFE08A"; for(const [a,b] of [[.35,.6],[.55,.65],[.45,.72]]){ c.beginPath(); c.ellipse(x+W*a,y+H*b,W*.14,H*.07,.4,0,Math.PI*2); c.fill(); c.strokeStyle="#D9A23E"; c.lineWidth=1; c.stroke(); } }},
  "巧克力":{k:"box",t:"巧克力",sub:"MILK 70g",col:"#6B3E26",ar:1.5,ws:.7,pic:(c,x,y,W,H)=>{ c.fillStyle="#4A2A18"; for(let i=0;i<2;i++) for(let j=0;j<3;j++) rr(c,x+W*(.15+i*.38),y+H*(.42+j*.15),W*.32,H*.12,W*.04),c.fill(); }},
  "牛奶糖":{k:"box",t:"牛奶糖",sub:"CARAMEL",col:"#F5E6C8",fg:"#C8102E",fg2:"#8A5A3A",ar:1.5,ws:.6,pic:(c,x,y,W,H)=>{ c.fillStyle="#F2C14E"; rr(c,x+W*.2,y+H*.45,W*.6,H*.25,W*.06); c.fill(); }},
  "小熊軟糖":{k:"chips",t:"小熊軟糖",sub:"GUMMY",col:"#FF6FA8",pic:(c,x,y,W,H)=>{ ["#FFD23F","#7FD07A","#F2545B","#FFFFFF"].forEach((col,i)=>{ c.fillStyle=col; const bx=x+W*(.28+(i%2)*.28), by=y+H*(.55+Math.floor(i/2)*.17); c.beginPath(); c.arc(bx,by,W*.08,0,Math.PI*2); c.arc(bx-W*.06,by-W*.08,W*.035,0,Math.PI*2); c.arc(bx+W*.06,by-W*.08,W*.035,0,Math.PI*2); c.fill(); }); }},
  "夾心餅乾":{k:"box",t:"夾心餅乾",sub:"香草",col:"#1F4FA0",ar:1.0,pic:(c,x,y,W,H)=>{ c.fillStyle="#3A2418"; c.beginPath(); c.arc(x+W*.5,y+H*.62,W*.2,0,Math.PI*2); c.fill(); c.fillStyle="#FFFFFF"; c.fillRect(x+W*.3,y+H*.6,W*.4,H*.05); }},
  "蛋捲":{k:"can",t:"蛋捲",sub:"禮盒",col:"#D9A84E",c2:"#C8102E",fg:"#5A2A00",fg2:"#5A2A00"},
  "海苔脆片":{k:"chips",t:"海苔脆片",sub:"SEAWEED",col:"#1E3A22",pic:(c,x,y,W,H)=>{ c.fillStyle="#2E5A2E"; c.fillRect(x+W*.25,y+H*.5,W*.5,H*.25); }},
  "棒棒糖":{k:"box",t:"棒棒糖",sub:"6 支",col:"#FFFFFF",fg:"#E46F8E",fg2:"#E46F8E",ar:1.1,pic:(c,x,y,W,H)=>{ ["#FF6FA8","#5AB4F0","#FFD23F"].forEach((col,i)=>{ c.fillStyle="#FFFFFF"; c.fillRect(x+W*(.25+i*.25)-1,y+H*.6,2,H*.3); c.fillStyle=col; c.beginPath(); c.arc(x+W*(.25+i*.25),y+H*.55,W*.1,0,Math.PI*2); c.fill(); }); }},
  "布丁":{k:"box",t:"布丁",sub:"雞蛋布丁",col:"#F2C14E",fg:"#7A3E12",fg2:"#7A3E12",ar:.85,pic:(c,x,y,W,H)=>{ c.fillStyle="#7A3E12"; c.fillRect(x,y,W,H*.12); }},
  "御飯糰":{k:"box",t:"御飯糰",sub:"鮪魚",col:"#FFFFFF",fg:"#1B1B1B",fg2:"#555",ar:.9,pic:(c,x,y,W,H)=>{ c.fillStyle="#1E2A1E"; c.fillRect(x+W*.3,y+H*.55,W*.4,H*.45); c.fillStyle="#C8102E"; c.fillRect(x,y+H*.05,W,H*.06); }},
  "紅豆冰棒":{k:"chips",t:"紅豆冰棒",sub:"ICE BAR",col:"#7A2E4A"},
  "巧克力雪糕":{k:"chips",t:"巧克力雪糕",sub:"ICE CREAM",col:"#4A2A18"},
  "芒果冰棒":{k:"chips",t:"芒果冰棒",sub:"MANGO",col:"#F2A62E"},
  "霜淇淋":{k:"box",t:"霜淇淋",sub:"現做",col:"#FFF4E0",fg:"#C98A2E",fg2:"#C98A2E",ar:1.2,pic:(c,x,y,W,H)=>{ c.fillStyle="#D9A35A"; c.beginPath(); c.moveTo(x+W*.38,y+H*.55); c.lineTo(x+W*.62,y+H*.55); c.lineTo(x+W*.5,y+H*.85); c.closePath(); c.fill(); c.fillStyle="#FFFFFF"; c.beginPath(); c.arc(x+W*.5,y+H*.48,W*.14,0,Math.PI*2); c.fill(); }},
  "烤地瓜":{k:"food",draw:(c,cx,base,w,h)=>{ const W=w*.8, H=Math.min(h*.5,W*.45); c.fillStyle="#8A3A4A"; c.beginPath(); c.ellipse(cx,base-H/2,W/2,H/2,-.15,0,Math.PI*2); c.fill(); c.fillStyle="#F2B33D"; c.beginPath(); c.ellipse(cx+W*.38,base-H*.6,W*.1,H*.32,-.15,0,Math.PI*2); c.fill(); gloss(c,cx-W*.2,base-H*.95,W*.3,H*.2,.3); NOLAB||txt(c,"烤地瓜",cx,base-H-h*.12,w,w*.16,"#5A2A00",900); }},
  "熱狗堡":{k:"food",draw:(c,cx,base,w,h)=>{ const W=w*.84, H=Math.min(h*.4,W*.34); c.fillStyle="#E8B57A"; rr(c,cx-W/2,base-H,W,H,H*.5); c.fill(); c.fillStyle="#B8452E"; rr(c,cx-W*.55,base-H*1.15,W*1.1,H*.45,H*.22); c.fill(); c.strokeStyle="#F2C94C"; c.lineWidth=2; c.beginPath(); for(let i=0;i<8;i++) c.lineTo(cx-W*.45+W*.9*i/7,base-H*(1.0+(i%2)*.12)); c.stroke(); NOLAB||txt(c,"熱狗堡",cx,base-H*1.4-h*.1,w,w*.16,"#5A2A00",900); }},
  "肉包":{k:"food",draw:(c,cx,base,w,h)=>{ const W=w*.7, H=Math.min(h*.5,W*.6); c.fillStyle="#FFF6E8"; c.beginPath(); c.ellipse(cx,base-H*.45,W/2,H*.5,0,Math.PI,0); c.lineTo(cx+W/2,base); c.lineTo(cx-W/2,base); c.fill(); c.strokeStyle="#E8D2B6"; c.lineWidth=1.5; for(let i=-2;i<=2;i++){ c.beginPath(); c.moveTo(cx,base-H*.95); c.quadraticCurveTo(cx+i*W*.12,base-H*.6,cx+i*W*.2,base-H*.3); c.stroke(); } NOLAB||txt(c,"肉包",cx,base-H-h*.12,w,w*.16,"#5A2A00",900); }}
};
// 氣管內管各尺寸共用同一種包裝,只差尺寸
["3.0","3.5","4.0","4.5","5.0","5.5","6.0","6.5","7.0","7.5","8.0"].forEach(z=>SPEC["Endo "+z]={k:"pack",t:"ETT "+z,sub:+z<5?"小兒 無套囊":"有套囊",peel:+z<5?"#F29BB8":"#3C8CD8",inner:(c,x,y,w,h)=>ett(c,x,y,w,h,{})});

let NOLAB=false;
// opt.noLabel:熱食與設備不畫浮在上面的名稱字(3D 櫃子用,價格牌上已經有名稱)
function draw(c,name,x,y,w,h,opt){ const s=SPEC[name], cx=x+w/2, base=y+h; NOLAB=!!(opt&&opt.noLabel); c.save();
  if(!s){ c.fillStyle="#EEE"; rr(c,cx-w*.3,base-h*.6,w*.6,h*.6,6); c.fill(); txt(c,"?",cx,base-h*.3,w*.5,h*.3,"#999"); c.restore(); return false; }
  switch(s.k){
    case "can": can(c,cx,base,w,h,s); break;
    case "bottle": { const W=Math.min(w*.56,h*.33)*(s.wide||1), H=Math.min(h*.96,W*3.1); bottle(c,cx,base,W,H,s); break; }
    case "amp": amp(c,cx,base,w,h,s); break;
    case "vial": vial(c,cx,base,w,h,s); break;
    case "bag": bag(c,cx,base,w,h,s); break;
    case "pack": pack(c,cx,base,w,h,s,(cc,a,b,ww,hh)=>s.inner(cc,a,b,ww,hh)); break;
    case "box": box(c,cx,base,w,h,s); break;
    case "chips": chips(c,cx,base,w,h,s); break;
    case "device": device(c,cx,base,w,h,s); break;
    case "card": card(c,cx,base,w,h,s); break;
    case "food": s.draw(c,cx,base,w,h); break; }
  c.restore(); return true; }
window.PRODUCTS={draw,has:n=>!!SPEC[n],kind:n=>SPEC[n]?SPEC[n].k:"box",names:()=>Object.keys(SPEC),rr,txt};
})();
