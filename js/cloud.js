/* 麻醉誘島 雲端帳號:用「帳號＋密碼」登入,換裝置也能接續紀錄
   - 用 Firebase(Google 的免費服務):Authentication 管帳號密碼、Cloud Firestore 存紀錄。
   - 帳號名稱會轉成 <帳號>@anesthesia-island.app 交給 Firebase(只是格式需要,不會寄任何信)。
   - 每個帳號在 Firestore 有一份文件 users/<uid>:{ v: 版本號, at: 時間, data: { localStorage 的 key: 字串 } }。
   - 一定要在 island.js 之前載入:這裡攔截 localStorage.setItem,同步清單(KEYS)裡的紀錄一改就排程上傳。
   - 下面 CLOUD_CFG 還是 null 時,整個功能不出現,網站照舊只存在瀏覽器裡。
   - 直接雙擊 index.html(file://)開啟時不能登入,Firebase 只接受網址開的頁面。 */
(function () {
"use strict";

/* Firebase 主控台 → 專案設定 → 一般 → 你的應用程式 → 網頁應用程式的設定(firebaseConfig),整段貼在這裡。
   這段設定本來就會出現在網頁裡,不是密碼;資料安全靠 Firestore 的安全規則(只能讀寫自己的那一份)。 */
const CLOUD_CFG = {
  apiKey: "AIzaSyAGf560htKWBYOAZztHga2pBap11iftxfU",
  authDomain: "anesthesia-island.firebaseapp.com",
  projectId: "anesthesia-island",
  storageBucket: "anesthesia-island.firebasestorage.app",
  messagingSenderId: "708835789663",
  appId: "1:708835789663:web:8ef642c610f1107864c4ea"
};

const FB = "https://www.gstatic.com/firebasejs/10.14.1/";
// 要跟著帳號走的紀錄。裝置自己的設定(選單開合、音樂、天氣、測試模式)不同步。
const KEYS = ["ai-done", "island-coins", "island-bonus", "island-spent", "island-skills", "island-bag", "island-wrong",
  "island-scn-seen", "island-daily", "island-pet", "island-look", "island-gold", "island-face", "island-deco",
  "island-name", "island-role", "island-farm"];
const META = "island-cloud", DIRTY = "island-cloud-dirty", MSG = "island-cloud-msg";
const DOMAIN = "anesthesia-island.app";
const UNAME = /^[a-z0-9][a-z0-9_.-]{2,19}$/;
const DELAY = 8000;            // 紀錄改了 8 秒內沒再改才上傳(省 Firestore 的免費額度)

let ls = null; try { ls = window.localStorage; } catch (e) {}
const usable = !!(CLOUD_CFG && ls && /^https?:$/.test(location.protocol));
const raw = { get: (k) => { try { return Storage.prototype.getItem.call(ls, k); } catch (e) { return null; } } };

/* ---------- 攔截 localStorage:同步清單裡的紀錄有變,就標記「還沒上傳」並排程上傳 ---------- */
let muted = false;
if (usable) {
  const S = Storage.prototype, _set = S.setItem, _rm = S.removeItem;
  raw.set = (k, v) => { try { _set.call(ls, k, v); } catch (e) {} };
  raw.rm = (k) => { try { _rm.call(ls, k); } catch (e) {} };
  S.setItem = function (k, v) {
    const watch = this === ls && !muted && KEYS.includes(k), old = watch ? raw.get(k) : null;
    _set.call(this, k, v);
    if (watch && old !== String(v)) changed();
  };
  S.removeItem = function (k) {
    const watch = this === ls && !muted && KEYS.includes(k) && raw.get(k) !== null;
    _rm.call(this, k);
    if (watch) changed();
  };
}

const meta = () => { try { return JSON.parse(raw.get(META) || "null"); } catch (e) { return null; } };
const setMeta = (m) => m ? raw.set(META, JSON.stringify(m)) : raw.rm(META);
const snapshot = () => { const d = {}; KEYS.forEach(k => { const v = raw.get(k); if (v !== null) d[k] = v; }); return d; };
const same = (a, b) => { const ka = Object.keys(a || {}), kb = Object.keys(b || {}); return ka.length === kb.length && ka.every(k => a[k] === b[k]); };

// 一份紀錄的摘要(選要用哪一份時給人看):金幣、答對題數、收集冊數量、看過的情境
function summary(d) {
  d = d || {}; const J = (k, f) => { try { return JSON.parse(d[k] || "null") || f; } catch (e) { return f; } };
  const got = new Set(J("island-coins", [])); J("ai-done", []).forEach(r => got.add("q:" + r));
  const coin = Math.round((got.size * 10 + (parseFloat(d["island-bonus"]) || 0) - (parseFloat(d["island-spent"]) || 0)) * 100) / 100;
  const bag = Object.values(J("island-bag", {})).reduce((a, b) => a + (+b || 0), 0);
  return { coin, q: got.size, bag, scn: J("island-scn-seen", []).length, name: d["island-name"] || "", role: d["island-role"] || "" };
}
const hasProgress = (d) => { const s = summary(d); return s.q > 0 || s.bag > 0 || s.scn > 0 || s.coin !== 0; };
const sumHTML = (d) => { const s = summary(d); return `🪙 ${s.coin} 金幣 · 答對 ${s.q} 題 · 收集冊 ${s.bag} 樣 · 情境 ${s.scn} 題${s.name ? `<br><small>小麻:${esc(s.name)}${s.role ? "(" + esc(s.role) + ")" : ""}</small>` : ""}`; };
const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- 載入 Firebase(用到才載,沒登入過的人不多花流量) ---------- */
let fbP = null, auth = null, db = null, user = null;
function loadFB() {
  if (fbP) return fbP;
  const one = (f) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = FB + f; s.onload = ok; s.onerror = () => no(new Error("load")); document.head.appendChild(s); });
  fbP = (async () => {
    if (!window.firebase) { await one("firebase-app-compat.js"); await one("firebase-auth-compat.js"); await one("firebase-firestore-compat.js"); }
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(CLOUD_CFG);
    auth = app.auth(); db = app.firestore();
  })();
  fbP.catch(() => { fbP = null; });
  return fbP;
}
const ref = () => db.collection("users").doc(user.uid);

/* ---------- 上傳與下載 ---------- */
let timer = 0, busy = false, again = false, state = "off";   // off 沒登入、ok 已同步、wait 待上傳、sync 上傳中、err 連不上
function changed() { if (!meta()) return; raw.set(DIRTY, "1"); setState("wait"); clearTimeout(timer); timer = setTimeout(push, DELAY); }

// 上傳這台的紀錄。帳號在別台被更新過(版本號不同)就不蓋掉,改問要用哪一份;force 是使用者已經選了「用這台的」。
async function push(force) {
  clearTimeout(timer); const m = meta(); if (!user || !m) return;
  if (busy) { again = true; return; }
  busy = true; setState("sync");
  const data = snapshot(); let nv = 0, other = null;
  try {
    await db.runTransaction(async (t) => {
      const d = await t.get(ref()); const cur = d.exists ? (d.data().v || 0) : 0;
      if (!force && d.exists && cur !== (m.v || 0)) { other = d.data(); return; }
      nv = cur + 1; t.set(ref(), { v: nv, at: Date.now(), data });
    });
    if (other) { busy = false; conflict(other); return; }
    setMeta(Object.assign(meta() || m, { v: nv }));
    if (same(data, snapshot())) raw.rm(DIRTY);
    setState(raw.get(DIRTY) ? "wait" : "ok");
  } catch (e) { setState("err"); }
  busy = false;
  if (again || raw.get(DIRTY)) { again = false; clearTimeout(timer); timer = setTimeout(push, state === "err" ? 30000 : DELAY); }
}

// 用帳號裡的紀錄取代這台的,然後重新整理頁面(island.js 只在載入時讀紀錄)
function apply(doc, msg) {
  muted = true;
  KEYS.forEach(k => raw.rm(k));
  Object.entries((doc && doc.data) || {}).forEach(([k, v]) => { if (KEYS.includes(k)) raw.set(k, String(v)); });
  setMeta(Object.assign(meta() || {}, { v: (doc && doc.v) || 0 })); raw.rm(DIRTY);
  if (msg) try { sessionStorage.setItem(MSG, msg); } catch (e) {}
  location.reload();
}

// 打開網站時(之前登入過):看帳號有沒有在別台更新過
async function check() {
  const m = meta(); if (!m) return;
  setState("sync");
  try { await loadFB(); } catch (e) { setState("err"); return; }
  let first = true;
  auth.onAuthStateChanged(async (u) => {
    if (!first) return; first = false;
    if (!u || u.uid !== m.uid) { user = null; if (meta()) { setMeta(null); raw.rm(DIRTY); } setState("off"); return; }
    user = u;
    let d = null; try { d = await ref().get(); } catch (e) { setState("err"); return; }
    if (!d.exists) { push(true); return; }
    const doc = d.data();
    if ((doc.v || 0) !== (m.v || 0)) {
      if (!raw.get(DIRTY) || same(doc.data, snapshot())) apply(doc, "☁️ 已載入你在其他裝置的最新紀錄");
      else conflict(doc);
      return;
    }
    if (raw.get(DIRTY)) push(); else setState("ok");
  });
}

/* ---------- 畫面:左上角的雲朵按鈕、登入視窗、選紀錄視窗 ---------- */
const TXT = { off: "☁️ 登入", ok: "☁️", wait: "☁️…", sync: "☁️⟳", err: "☁️⚠️" };
function setState(s) { state = s; const b = document.getElementById("cloudChip"); if (!b) return;
  const m = meta(); b.textContent = s === "off" || !m ? TXT.off : `${TXT[s]} ${m.u}`;
  b.title = { off: "登入帳號,換裝置也能接續紀錄", ok: "紀錄已存到帳號", wait: "有新紀錄,等一下會存到帳號", sync: "正在和帳號同步⋯", err: "暫時連不上,有網路時會再存" }[s] || "";
  b.classList.toggle("on", !!m && s !== "off"); }
function chip() {
  const t = document.querySelector(".ttl"); if (!t || document.getElementById("cloudChip")) return;
  const b = document.createElement("button"); b.type = "button"; b.id = "cloudChip"; b.className = "cloudchip"; b.onclick = openPanel;
  const me = document.getElementById("meChip"); me && me.nextSibling ? t.insertBefore(b, me.nextSibling) : t.appendChild(b);
  setState(state);
}

function modal(html, cls) {
  const m = document.createElement("div"); m.className = "cloudm " + (cls || "");
  m.innerHTML = `<div class="cbox" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(m); return m;
}
const closeable = (m) => { m.onclick = e => { if (e.target === m) m.remove(); }; const x = m.querySelector(".cx"); if (x) x.onclick = () => m.remove(); };

function openPanel() { if (meta() && user) account(); else if (meta()) { loadFB().then(() => { if (!user) login(); else account(); }).catch(() => netErr()); } else login(); }
function netErr() { const m = modal(`<h3>☁️ 連不上帳號服務</h3><p>請確認有網路後再試一次。紀錄還是會先存在這台裝置裡。</p><button type="button" class="cgo cx">好</button>`); closeable(m); }

function login() {
  const m = modal(`<button type="button" class="cx" aria-label="關閉">✕</button>
    <h3>☁️ 帳號登入</h3><p class="cmeta">登入後紀錄(金幣、收集冊、錯題本、裝扮、佈置、寵物⋯)會存到帳號裡,換手機或電腦登入同一個帳號就能接續。</p>
    <div class="ctabs" role="tablist"><button type="button" role="tab" data-m="in" aria-selected="true">登入</button><button type="button" role="tab" data-m="up" aria-selected="false">第一次用:註冊</button></div>
    <form>
      <label class="clab" for="cU">帳號</label><input id="cU" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" placeholder="英文小寫、數字,3–20 字">
      <label class="clab" for="cP">密碼</label><input id="cP" type="password" autocomplete="current-password" maxlength="64" placeholder="至少 6 個字">
      <div class="cup" hidden><label class="clab" for="cP2">再輸入一次密碼</label><input id="cP2" type="password" autocomplete="new-password" maxlength="64"></div>
      <p class="cerr" role="alert"></p>
      <button type="submit" class="cgo">登入</button>
      <p class="cnote">密碼請自己記好:忘記密碼沒辦法自己重設,要請 Megan 幫忙。</p>
    </form>`);
  closeable(m);
  let mode = "in"; const $ = (s) => m.querySelector(s), err = $(".cerr");
  m.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { mode = b.dataset.m; m.querySelectorAll("[data-m]").forEach(x => x.setAttribute("aria-selected", x === b));
    $(".cup").hidden = mode !== "up"; $(".cgo").textContent = mode === "up" ? "註冊並登入" : "登入"; $("#cP").autocomplete = mode === "up" ? "new-password" : "current-password"; err.textContent = ""; });
  $("form").onsubmit = async (e) => {
    e.preventDefault(); err.textContent = "";
    const u = $("#cU").value.trim().toLowerCase(), p = $("#cP").value;
    if (!UNAME.test(u)) { err.textContent = "帳號只能用英文小寫、數字和 _ . -,3–20 個字,開頭要是英文或數字。"; return; }
    if (p.length < 6) { err.textContent = "密碼至少要 6 個字。"; return; }
    if (mode === "up" && p !== $("#cP2").value) { err.textContent = "兩次輸入的密碼不一樣。"; return; }
    const go = $(".cgo"); go.disabled = true; go.textContent = "連線中⋯";
    try {
      await loadFB();
      const cred = mode === "up" ? await auth.createUserWithEmailAndPassword(`${u}@${DOMAIN}`, p) : await auth.signInWithEmailAndPassword(`${u}@${DOMAIN}`, p);
      user = cred.user; m.remove(); await afterLogin(u);
    } catch (ex) {
      const c = (ex && ex.code) || "";
      err.textContent = c === "auth/email-already-in-use" ? "這個帳號已經有人用了,換一個,或切到「登入」。"
        : /wrong-password|user-not-found|invalid-credential|invalid-login/.test(c) ? "帳號或密碼不對。"
        : c === "auth/too-many-requests" ? "試太多次了,請過幾分鐘再試。"
        : c === "auth/weak-password" ? "密碼太簡單,至少 6 個字。"
        : c === "auth/network-request-failed" || (ex && ex.message === "load") ? "連不上網路,請確認有網路後再試。"
        : "登入失敗,請再試一次。" + (c ? `(${c})` : "");
      go.disabled = false; go.textContent = mode === "up" ? "註冊並登入" : "登入";
    }
  };
  setTimeout(() => $("#cU").focus(), 50);
}

// 剛登入:帳號裡沒有紀錄就把這台的存上去;都有就問要用哪一份
async function afterLogin(u) {
  setMeta({ u, uid: user.uid, v: 0 }); setState("sync");
  let d = null; try { d = await ref().get(); } catch (e) { setState("err"); return; }
  const local = snapshot();
  if (!d.exists) { raw.set(DIRTY, "1"); await push(true); toast(raw.get(DIRTY) ? "☁️ 已登入,但紀錄還沒存上去,有網路時會自動再存" : "☁️ 登入成功!這台裝置的紀錄已存到帳號"); return; }
  const doc = d.data();
  if (same(doc.data, local)) { setMeta(Object.assign(meta(), { v: doc.v || 0 })); raw.rm(DIRTY); setState("ok"); toast("☁️ 登入成功"); return; }
  if (!hasProgress(local)) { apply(doc, "☁️ 登入成功,已載入帳號裡的紀錄"); return; }
  choose(doc, "這台裝置和帳號裡都有紀錄,要用哪一份?", "另一份會被取代。");
}

// 兩邊都有不一樣的紀錄:讓人選
function conflict(doc) { choose(doc, "這台裝置有還沒存到帳號的紀錄,但帳號在其他裝置也更新過了。要用哪一份?", "另一份會被取代。"); }
function choose(doc, q, note) {
  setState("wait");
  if (document.querySelector(".cloudm.pick")) return;
  const m = modal(`<h3>☁️ 要用哪一份紀錄?</h3><p class="cmeta">${q}</p>
    <button type="button" class="cpick" data-c="cloud"><b>帳號裡的紀錄</b><span>${sumHTML(doc.data)}</span></button>
    <button type="button" class="cpick" data-c="here"><b>這台裝置的紀錄</b><span>${sumHTML(snapshot())}</span></button>
    <p class="cnote">${note}</p>`, "pick");
  m.querySelector('[data-c="cloud"]').onclick = () => { m.remove(); apply(doc, "☁️ 已載入帳號裡的紀錄"); };
  m.querySelector('[data-c="here"]').onclick = async () => { m.remove(); raw.set(DIRTY, "1"); await push(true); toast(raw.get(DIRTY) ? "☁️ 紀錄還沒存上去,有網路時會自動再存" : "☁️ 已用這台裝置的紀錄存到帳號"); };
}

function account() {
  const m = meta();
  const p = modal(`<button type="button" class="cx" aria-label="關閉">✕</button>
    <h3>☁️ ${esc(m.u)}</h3><p class="cmeta">${{ ok: "紀錄已存到帳號。", wait: "有新紀錄,幾秒後會存到帳號。", sync: "正在和帳號同步⋯", err: "暫時連不上,有網路時會自動再存。" }[state] || ""}<br>換裝置時登入同一個帳號就能接續。</p>
    <div class="csum">${sumHTML(snapshot())}</div>
    <button type="button" class="cgo" data-a="sync">立即同步</button>
    <details class="cpw"><summary>修改密碼</summary>
      <form><label class="clab" for="cOld">目前的密碼</label><input id="cOld" type="password" autocomplete="current-password">
      <label class="clab" for="cNew">新密碼(至少 6 個字)</label><input id="cNew" type="password" autocomplete="new-password">
      <p class="cerr" role="alert"></p><button type="submit" class="cgo2">修改密碼</button></form></details>
    <button type="button" class="cout" data-a="out">登出</button>
    <p class="cnote">登出後這台裝置會變回全新的島,紀錄都留在帳號裡,下次登入就回來。共用電腦用完記得登出。</p>`);
  closeable(p);
  p.querySelector('[data-a="sync"]').onclick = async () => { p.remove(); raw.set(DIRTY, "1"); await push(); if (state === "ok") toast("☁️ 已存到帳號"); };
  p.querySelector('[data-a="out"]').onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true; b.textContent = "登出中⋯";
    if (raw.get(DIRTY)) await push();
    if (raw.get(DIRTY) && !confirm("有些紀錄還沒存到帳號(可能沒有網路)。現在登出,這些紀錄會不見。確定要登出嗎?")) { b.disabled = false; b.textContent = "登出"; return; }
    try { await auth.signOut(); } catch (err) {}
    user = null; muted = true; KEYS.forEach(k => raw.rm(k)); setMeta(null); raw.rm(DIRTY);
    try { sessionStorage.setItem(MSG, "☁️ 已登出"); } catch (err) {}
    location.reload();
  };
  const f = p.querySelector(".cpw form"), er = f.querySelector(".cerr");
  f.onsubmit = async (e) => { e.preventDefault(); er.textContent = "";
    const o = f.querySelector("#cOld").value, n = f.querySelector("#cNew").value;
    if (n.length < 6) { er.textContent = "新密碼至少要 6 個字。"; return; }
    try { await user.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(user.email, o)); await user.updatePassword(n); p.remove(); toast("☁️ 密碼已修改"); }
    catch (ex) { er.textContent = /wrong-password|invalid-credential|invalid-login/.test((ex && ex.code) || "") ? "目前的密碼不對。" : "修改失敗,請確認有網路後再試。"; } };
}

function toast(t) { const d = document.createElement("div"); d.className = "cloudtoast"; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.classList.add("out"), 2600); setTimeout(() => d.remove(), 3200); }

// 入口畫面(取名字的視窗)多一行:登入帳號
function introRow(box) {
  if (box.querySelector(".cintro")) return;
  const r = document.createElement("div"); r.className = "cintro"; const m = meta();
  r.innerHTML = m ? `☁️ 已登入 <b>${esc(m.u)}</b>,紀錄會自動存到帳號` : `<button type="button">☁️ 用帳號登入</button><span>換裝置也能接續紀錄</span>`;
  const b = r.querySelector("button"); if (b) b.onclick = login;
  const go = box.querySelector(".go"); go ? box.insertBefore(r, go) : box.appendChild(r);
}

/* ---------- 開始 ---------- */
window.CLOUD = { on: usable, keys: KEYS.slice(), state: () => state, user: () => meta() };
if (!usable) return;
addEventListener("pagehide", () => { if (raw.get(DIRTY) && user) push(); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && raw.get(DIRTY) && user) push(); });
addEventListener("online", () => { if (user && raw.get(DIRTY)) push(); });
const start = () => {
  chip(); new MutationObserver(() => { chip(); const ib = document.querySelector(".intro .ibox"); if (ib) introRow(ib); }).observe(document.body, { childList: true });
  const ib = document.querySelector(".intro .ibox"); if (ib) introRow(ib);
  let msg = null; try { msg = sessionStorage.getItem(MSG); sessionStorage.removeItem(MSG); } catch (e) {}
  if (msg) setTimeout(() => toast(msg), 600);
  if (meta()) check(); else setState("off");
};
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", start) : start();
})();
