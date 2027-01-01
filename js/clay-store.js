/* 黏土模型的存放處:動物、花邊這些黏土造型要算很久(手機大約一秒多),算過一次就存在這台裝置的瀏覽器裡(IndexedDB),
   下次開啟直接拿來用。造型的寫法或 js/clay-set.js 的計算方式一改,鑰匙就不同,會自動重算,不用手動清除。
   讀不到、存不進去(無痕模式、空間不足)都沒關係,就和以前一樣當場算。 */
(function(){
"use strict";
const DB="island-clay", BOX="parts", found=new Map(), used=new Set(), fresh=new Map(); let prefix=null, timer=0;
const open=()=>new Promise((ok,no)=>{ const q=indexedDB.open(DB,1); q.onupgradeneeded=()=>q.result.createObjectStore(BOX); q.onsuccess=()=>ok(q.result); q.onerror=q.onblocked=()=>no(q.error); });
const read=(async()=>{ const db=await open(); await new Promise((ok,no)=>{ const s=db.transaction(BOX).objectStore(BOX), k=s.getAllKeys(), v=s.getAll();
  v.onsuccess=()=>{ k.result.forEach((key,i)=>found.set(key,v.result[i])); ok(); }; v.onerror=()=>no(v.error); }); db.close(); })().catch(()=>{});
const hash=s=>{ let a=0xdeadbeef,b=0x41c6ce57; for(let i=0;i<s.length;i++){ const c=s.charCodeAt(i); a=Math.imul(a^c,2654435761); b=Math.imul(b^c,1597334677); } return (a>>>0).toString(36)+(b>>>0).toString(36); };
async function save(){ timer=0; if(!fresh.size) return; const list=[...fresh]; fresh.clear();
  try{ const db=await open(), t=db.transaction(BOX,"readwrite"), s=t.objectStore(BOX);
    const spare=[...found.keys()].filter(k=>!used.has(k)), old=spare.filter(k=>!k.startsWith(prefix)), stale=spare.length-old.length>40?spare:old;      // 舊算法的全部清掉;同一套算法但沒用到的,累積太多才清
    for(const k of stale){ s.delete(k); found.delete(k); } for(const [k,v] of list) s.put(v,k);
    t.oncomplete=t.onabort=()=>db.close(); }catch(e){} }
window.clayStore={
  ready:Promise.race([read,new Promise(ok=>setTimeout(ok,1200))]),      // 有些 iPhone 偶爾打不開資料庫:從網頁一開始算起,最多等 1.2 秒
  version(code){ prefix=hash(code)+"|"; },
  key:(...what)=>prefix+JSON.stringify(what,(k,v)=>v===Infinity?"inf":v===-Infinity?"-inf":v),
  get(key){ const v=found.get(key); if(v) used.add(key); return v; },
  put(key,arrays){ const copy={}; for(const k in arrays) copy[k]=arrays[k].slice(); fresh.set(key,copy); clearTimeout(timer); timer=setTimeout(save,4000); }      // 等島建好、畫面順了才寫進去
};
})();
