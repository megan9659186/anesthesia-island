#!/usr/bin/env node
/* 麻醉誘島:穿模(穿牆、穿過東西)自動檢查
   用法(在儲存庫根目錄):node tools/collision-check.js        完整檢查
                         node tools/collision-check.js --quick 只跑一小部分
                         node tools/collision-check.js --only=walk1,walk2 只跑指定的段落;各段互不相依,可以開好幾個同時跑:
                         walk1 前五座島、walk2 後四座島、objects 點在東西上、store 田與超市、ranch 馬廄與動物、ride 騎馬、room 手術室與連線朋友
   CHROME_EXE=<Chromium 執行檔> 可指定瀏覽器(同時會改用顯示卡繪圖,黏土畫風用 CPU 畫會很慢)。
   需要 Playwright(require('playwright') 可用)。three.js 預設從 CDN 載入;CDN 連不上時,
   設定 THREE_DIR=<three@0.160.0 套件資料夾>(例如 node_modules/three)改用本機檔案。

   檢查內容:每一格畫面呼叫 world._clipCheck(),看有沒有人卡進障礙物或牆裡
   - 小麻在各座島上隨機走動(繞開書櫃、樹、擺設、好麻吉超商與戶外桌椅、玩家佈置)
   - 直接點在樹、擺設、超商、桌椅上:小麻要停在旁邊,走到了、站著的地方也不能在東西裡面
   - 小麻進出模擬手術室(只能走門)、手術室裡走動、走去恢復室
   - 模擬一位連線朋友:故意送出直接穿過手術台、牆、書櫃的位置,畫面上的朋友不能穿過去
   - 手術室成員(巡迴護理師、呼救進來的主治醫師與 CRNA)不能卡在牆裡
   - 寵物一路跟著小麻(也會去撿垃圾、金幣),不能穿過東西或牆
   - 走進好麻吉超市(只能走自動門)、在店裡各區櫃子之間逛、再走出來到戶外座位
   - 好麻吉農場:走進馬廄(只能走大門)、去摸牧場的動物、騎馬到處跑;動物與牧羊犬走動時也不能穿過東西
   加 --baseline 會關掉每一格畫面的防穿模保護(只剩路線規劃),用來確認這個檢查真的抓得到穿模。
   有任何穿模就列出來並以 exit code 1 結束。改到任何會動的東西、障礙物、牆、擺設之後都要跑一次。 */
const http=require("http"), fs=require("fs"), path=require("path");
const { chromium }=require("playwright");
const ROOT=path.resolve(__dirname,".."), QUICK=process.argv.includes("--quick"), BASE=process.argv.includes("--baseline");   // --baseline:關掉防穿模保護,看看原本會穿模的地方
const ONLY=(process.argv.find(a=>a.startsWith("--only="))||"").slice(7).split(",").filter(Boolean), on=k=>!ONLY.length||ONLY.includes(k), EXE=process.env.CHROME_EXE;
const TYPES={".webp":"image/webp",".html":"text/html",".js":"application/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png",".json":"application/json"};
const srv=http.createServer((q,r)=>{ let f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0])); if(f.endsWith("/")) f+="index.html";
  if(!f.startsWith(ROOT)||!fs.existsSync(f)){ r.writeHead(404); r.end(); return; } r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"}); fs.createReadStream(f).pipe(r); });
(async()=>{ await new Promise(ok=>srv.listen(0,ok)); const port=srv.address().port;
  const b=await chromium.launch(EXE?{executablePath:EXE,args:["--use-angle=metal","--ignore-gpu-blocklist"]}:{args:["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]});
  const pg=await (await b.newContext({viewport:{width:480,height:360}})).newPage();
  const errs=[]; pg.on("pageerror",e=>errs.push(e.message));
  if(process.env.THREE_DIR){ const T=path.resolve(process.env.THREE_DIR);
    await pg.route("https://cdn.jsdelivr.net/npm/three@0.160.0/**",r=>{ const rel=new URL(r.request().url()).pathname.replace("/npm/three@0.160.0/",""), f=path.join(T,rel); if(fs.existsSync(f)) r.fulfill({body:fs.readFileSync(f),contentType:"application/javascript"}); else r.abort(); }); }
  await pg.route(/unpkg\.com|fonts\.g/,r=>r.abort());
  await pg.addInitScript(()=>{ localStorage.setItem("island-name","檢查"); localStorage.setItem("island-role","SNA"); localStorage.setItem("island-pet",JSON.stringify({kind:"otter",name:"檢查",col:"#4FA3E0",acc:"hat"})); localStorage.removeItem("island-wx"); });
  if(BASE) await pg.addInitScript(()=>{ window.__noSolid=true; });
  await pg.goto(`http://localhost:${port}/index.html`); await pg.waitForFunction(()=>window.__world,null,{timeout:120000});
  await pg.evaluate(()=>{ const f=document.querySelector(".intro form"); if(f) f.requestSubmit(); });
  // 每一格畫面收集穿模
  await pg.evaluate(()=>{ window.__clips=[]; const seen=new Set(); const loop=()=>{ for(const v of window.__world._clipCheck()){ const k=v.who+v.what+Math.round(v.x)+","+Math.round(v.z); if(!seen.has(k)){ seen.add(k); window.__clips.push(v); } } requestAnimationFrame(loop); }; loop(); });
  const walking=()=>pg.evaluate(()=>!!window.__world._walkP());
  async function walkTo(x,z,lim=40000){ await pg.evaluate(([x,z])=>window.__world._walk(x,z),[x,z]); const t0=Date.now(); await pg.waitForTimeout(300); while(await walking()&&Date.now()-t0<lim) await pg.waitForTimeout(250); }
  const isl=await pg.evaluate(()=>window.__world._isl()), room=await pg.evaluate(()=>{ const R=window.__world._room(); return {doorOut:R.doorOut,c:R.c}; });
  let seed=7; const rnd=()=>{ seed=(seed*16807)%2147483647; return (seed-1)/2147483646; };
  // ① 各座島隨機走動
  const per=QUICK?2:5;
  for(let i=0;i<isl.length;i++){ if(!on(i<5?"walk1":"walk2")) continue; const [cx,cz,R]=isl[i]; for(let k=0;k<per;k++){ const a=rnd()*Math.PI*2, r=4+rnd()*(R-7); await walkTo(cx+Math.cos(a)*r,cz+Math.sin(a)*r); } }
  // ①b 直接點在樹、擺設、超商、桌椅上(目的地在東西裡面):要停在東西旁邊,不能走進去
  if(on("objects")){ const obs=await pg.evaluate(()=>window.__world._obsAll()); const pick=[]; const step=Math.max(1,Math.floor(obs.length/(QUICK?6:18))); for(let i=0;i<obs.length;i+=step) pick.push(obs[i]);
    for(const [x,z] of pick){ await walkTo(x,z,20000); await pg.waitForTimeout(400); } }
  // ①c 好麻吉農場島:走到每一畝田的內側(會打開那畝田的面板,關掉再走下一畝)
  if(on("store")&&await pg.evaluate(()=>!!(window.__world._farm&&window.__world._farm()))) for(let i=0;i<6;i+=(QUICK?2:1)){ await pg.evaluate(i=>window.__world.farmAt(i),i); const t0=Date.now(); await pg.waitForTimeout(300); while(await walking()&&Date.now()-t0<40000) await pg.waitForTimeout(250); await pg.evaluate(()=>document.querySelectorAll(".farm").forEach(m=>m.remove())); }
  const waitWalk=async(lim=40000)=>{ const t0=Date.now(); await pg.waitForTimeout(300); while(await walking()&&Date.now()-t0<lim) await pg.waitForTimeout(250); };
  // ①d 好麻吉超市:從自動門走進去,在各區櫃子前逛(商店視窗關掉再走下一區),最後走出來坐到戶外座位
  if(on("store")&&await pg.evaluate(()=>!!window.__world._store())){ for(const sec of (QUICK?["med","snack","cafe"]:["med","soda","alc","snack","oden","cafe","seed","egg"])){ await pg.evaluate(s=>window.__world._shop(s),sec); await waitWalk(); await pg.evaluate(()=>document.querySelectorAll(".about.store").forEach(m=>m.remove())); }
    await pg.evaluate(()=>window.__world.goSeat()); await waitWalk(); await pg.waitForTimeout(500); }
  // ①e 好麻吉農場:走進馬廄、去摸幾隻動物(動物一直在走,順便檢查牠們)、再走出馬廄
  if((on("ranch")||on("ride"))&&await pg.evaluate(()=>!!(window.__world._farm&&window.__world._farm()))){ await pg.evaluate(()=>window.__world._stable()); await waitWalk(); await pg.waitForTimeout(800);
    if(on("ranch")) for(const i of (QUICK?[0,9]:[0,3,6,1,9,2,12,14])){ await pg.evaluate(i=>window.__world._animal(i),i); await waitWalk(); await pg.waitForTimeout(600); }
    await pg.evaluate(()=>window.__world._stable()); await waitWalk(); await pg.waitForTimeout(QUICK?2000:6000);
    // ①f 騎馬:騎上栗子,在農場島上到處跑、過橋到好麻吉超市島再回來(人和馬都不能穿過東西)
    if(on("ride")){ await pg.evaluate(()=>window.__world._animal(0)); await waitWalk(); const [fx,fz,fR]=isl[8];
    for(let k=0;k<(QUICK?4:9);k++){ const a=rnd()*Math.PI*2, r=6+rnd()*(fR-9); await walkTo(fx+Math.cos(a)*r,fz+Math.sin(a)*r); }
    if(!QUICK){ const [sx,sz]=isl[7]; await walkTo(sx-11,sz+3); await walkTo(fx,fz-10); }
    await pg.evaluate(()=>window.__world.rideEnd()); await pg.waitForTimeout(500);
    // 墨點、銀霧也要騎得上去,騎著跑也不能穿過東西
    for(const i of [10,11]){ await pg.evaluate(i=>window.__world._animal(i),i); await waitWalk(); await pg.waitForTimeout(300);
      if(!await pg.evaluate(()=>window.__world._ride())) errs.push("第 "+i+" 隻動物(馬)騎不上去");
      for(let k=0;k<(QUICK?2:4);k++){ const a=rnd()*Math.PI*2, r=6+rnd()*(fR-9); await walkTo(fx+Math.cos(a)*r,fz+Math.sin(a)*r); }
      await pg.evaluate(()=>window.__world.rideEnd()); await pg.waitForTimeout(500); } } }
  // ② 模擬手術室:走進去、在裡面走動、走去恢復室、再出來
  if(on("room")){ const [rx,rz]=room.c; const inner=QUICK?[[0,5],[-6,3]]:[[0,5],[-6,3],[6,-5],[-7,-5],[5,6],[-2,-6]];
  await walkTo(room.doorOut[0],room.doorOut[1]);
  for(const [dx,dz] of inner) await walkTo(rx+dx,rz+dz);   // 世界座標附近的點;程式會拉回手術室裡可以站的地方
  await walkTo(room.doorOut[0]+6,room.doorOut[1]+2);
  // ③ 連線朋友:送出一條直接穿過手術室(牆、手術台)與書櫃的路線
  await pg.evaluate(()=>window.__world.netAdd("bot",{name:"朋友",role:"SNA"}));
  const line=[[rx+16,rz-12],[rx-16,rz+12],[0,0],[isl[1][0],isl[1][1]+12],[isl[1][0],isl[1][1]-12]];
  const q=[0,0,0,1]; let cur=line[0];
  for(let s=1;s<line.length;s++){ const [x0,z0]=cur, [x1,z1]=line[s], n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.6);
    for(let k=1;k<=n;k++){ const x=x0+(x1-x0)*k/n, z=z0+(z1-z0)*k/n; await pg.evaluate(([x,z,q])=>window.__world.netUpd("bot",{p:[x,3,z],q,a:""}),[x,z,q]); await pg.waitForTimeout(60); } cur=line[s]; }
  await pg.waitForTimeout(800); await pg.evaluate(()=>window.__world.netDel("bot"));
  // ④ 呼救:主治醫師與 CRNA 從門口衝進手術室
  await pg.evaluate(()=>window.__world.orHelp()); await pg.waitForTimeout(QUICK?4000:9000); }
  const clips=await pg.evaluate(()=>window.__clips); await b.close(); srv.close();
  if(errs.length) console.log("⚠️ 頁面錯誤:",errs.slice(0,5));
  if(!clips.length){ console.log("✅ 沒有穿模"); process.exit(errs.length?1:0); }
  console.log(`❌ 發現 ${clips.length} 處穿模:`); clips.slice(0,40).forEach(c=>console.log("  ",JSON.stringify(c))); process.exit(1); })().catch(e=>{ console.error(e); srv.close(); process.exit(2); });
