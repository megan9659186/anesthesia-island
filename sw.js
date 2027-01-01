/* 麻醉誘島 service worker(PWA:加到主畫面、沒網路也能開)
   - 網站自己的檔案:有網路時一律先抓最新版(network-first),所以更新上傳後大家馬上看得到;
     沒網路或網路很慢(超過 4 秒)才用手機裡存的那份。
   - three.js、Firebase 程式(網址裡有固定版本號)與字型:先用存好的(cache-first),第二次打開快很多。
   - 安裝時讀 index.html,把裡面所有 <script src> 與 <link href> 的檔案先存起來;新增資料檔不用改這裡。
   改了這個檔案的快取策略時,把 VER 加 1,舊的快取會被清掉。 */
const VER = 4;
const SITE = "island-site-v" + VER, LIB = "island-lib-v" + VER;
const CORE = ["./", "index.html", "style.css", "manifest.webmanifest", "img/icon-192.png", "img/icon-512.png", "img/qrcode.svg"];

const ART = {
  medical: "age amb cts cv endoc ent equip eye fluid gi gsx icu monitor neuro nsx ob ortho pain pharm plast pos preop renal resp safety thor trauma uro".split(" "),
  ranch: ["horse","donkey","cow","sheep","rabbit","collie","pinto","grey"],
  storybook: ["meadow","horizon","oak"],
  animals: "barn collie cow crab donkey horse otter rabbit seal sheep turtle pinto grey".split(" "),
};

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(SITE);
    await c.addAll(CORE);
    try {
      const html = await (await fetch("index.html", { cache: "no-cache" })).text();
      const refs = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)].map(m => m[1])
        .filter(u => !/^(https?:)?\/\//.test(u) && !u.startsWith("data:"));
      await c.addAll([...new Set(refs)]);
    } catch (err) { /* 少存幾個檔案沒關係,用到時會再存 */ }
    await Promise.allSettled(Object.entries(ART).flatMap(([group, ids]) =>
      ids.map(id => c.add(`img/${group}/${id}.webp`))));
    self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== SITE && k !== LIB) await caches.delete(k);
    await self.clients.claim();
  })());
});

const LIB_HOST = /^https:\/\/(cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|www\.gstatic\.com\/firebasejs)\//;

self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (LIB_HOST.test(req.url)) { e.respondWith(cacheFirst(req)); return; }
  if (url.origin !== location.origin) return;
  e.respondWith(networkFirst(req));
});

async function cacheFirst(req) {
  const c = await caches.open(LIB), hit = await c.match(req); if (hit) return hit;
  const res = await fetch(req); if (res.ok || res.type === "opaque") c.put(req, res.clone()); return res;
}

async function networkFirst(req) {
  const c = await caches.open(SITE);
  const net = fetch(req, { cache: "no-cache" }).then(res => { if (res.ok) c.put(req, res.clone()); return res; });
  const slow = new Promise(ok => setTimeout(ok, 4000));
  try {
    const res = await Promise.race([net, slow.then(() => null)]);
    if (res) return res;
    return (await c.match(req, { ignoreSearch: req.mode === "navigate" })) || await net;   // 網路很慢:先用存好的;程式檔要同一個版本(?v=)才能用,免得新舊混在一起
  } catch (err) {
    const hit = await c.match(req) || await c.match(req, { ignoreSearch: true }) || (req.mode === "navigate" && await c.match("index.html"));
    if (hit) return hit; throw err;
  }
}
