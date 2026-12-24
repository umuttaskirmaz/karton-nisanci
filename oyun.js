{
const $ = id => document.getElementById(id);
const v = $('v'), c = $('c'), g = c.getContext('2d');
const SILAH = [
  { ad: 'Tabanca', sarjor: 12, hasar: 20, ara: 170, dolum: 1100, sac: 1, yayil: 0, zoom: 1, renk: '#e2291f', kat: 5, boy: .42, en: .17, tep: .5 },
  { ad: 'Tüfek', sarjor: 30, hasar: 12, ara: 95, dolum: 1700, sac: 1, yayil: .012, zoom: 1, oto: true, renk: '#1f8a4c', kat: 7, boy: .62, en: .2, tep: .35 },
  { ad: 'Pompalı', sarjor: 6, hasar: 9, ara: 700, dolum: 2100, sac: 9, yayil: .075, zoom: 1, renk: '#ffd21f', kat: 9, boy: .55, en: .26, tep: 1.1 },
  { ad: 'Keskin', sarjor: 5, hasar: 75, ara: 1000, dolum: 2300, sac: 1, yayil: 0, zoom: 2.5, renk: '#2a6fd6', kat: 6, boy: .72, en: .17, tep: 1.2 },
];
let W = 1, H = 1, S = 1, zoom = 1;
let mod = null;          // null: menü, 'kamera', 'demo'
let sureli = true, bitis = 0, puan = 0, vurulan = 0, atis = 0, isabet = 0;
let si = 0, mermi = SILAH.map(s => s.sarjor), sonAtis = 0, dolum = null, basili = false;
let hedefler = [], sayac = 0, efekt = [], tepme = 0, flas = 0, isaret = 0, isaretKafa = false, duyuru = null;
let nisan = { x: 0, y: 0 };
const simdi = () => performance.now();

// ---------- ses ----------
let ac, gurultu;
function sesAc() {
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    ac.resume();
    if (!gurultu) { gurultu = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = gurultu.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  } catch { ac = null; }
}
function pat(sure, frek, ses) {
  if (!ac) return;
  const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain();
  n.buffer = gurultu; f.type = 'lowpass'; f.frequency.setValueAtTime(frek, t); f.frequency.exponentialRampToValueAtTime(120, t + sure);
  a.gain.setValueAtTime(ses, t); a.gain.exponentialRampToValueAtTime(.001, t + sure);
  n.connect(f).connect(a).connect(ac.destination); n.start(t, Math.random() * .5, sure);
}
function bip(f1, f2, sure, ses = .15, tip = 'square', gec = 0) {
  if (!ac) return;
  const t = ac.currentTime + gec, o = ac.createOscillator(), a = ac.createGain();
  o.type = tip; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + sure);
  a.gain.setValueAtTime(ses, t); a.gain.exponentialRampToValueAtTime(.001, t + sure);
  o.connect(a).connect(ac.destination); o.start(t); o.stop(t + sure);
}

// ---------- görüntü ile ekran arasında dönüşüm ----------
function kaynak() { return mod === 'kamera' && v.videoWidth ? [v.videoWidth, v.videoHeight] : [W, H]; }
function cerceve() { // görüntünün ekranda kapladığı alan (cover + zoom)
  const [vw, vh] = kaynak(), k = Math.max(W / vw, H / vh) * (mod === 'kamera' ? zoom : 1);
  return { x: (W - vw * k) / 2, y: (H - vh * k) / 2, w: vw * k, h: vh * k };
}
function ekrana(b) { const f = cerceve(); return { x: f.x + b.x * f.w, y: f.y + b.y * f.h, w: b.w * f.w, h: b.h * f.h }; }

// ---------- hedef takibi ----------
function ortusme(a, b) {
  const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (x <= 0 || y <= 0) return 0;
  return x * y / (a.w * a.h + b.w * b.h - x * y);
}
function guncelle(kutular) {
  const t = simdi(), ciftler = [];
  kutular.forEach((k, i) => hedefler.forEach(h => {
    const o = ortusme(k, h.son), d = Math.hypot(k.x + k.w / 2 - h.son.x - h.son.w / 2, k.y + k.h / 2 - h.son.y - h.son.h / 2) / Math.max(k.w, h.son.w);
    if (o > .15 || d < .7) ciftler.push([o - d * .3, i, h]);
  }));
  ciftler.sort((a, b) => b[0] - a[0]);
  const kutu = new Set(), hed = new Set();
  for (const [, i, h] of ciftler) {
    if (kutu.has(i) || hed.has(h)) continue;
    kutu.add(i); hed.add(h); h.son = kutular[i]; h.gor = t; h.kez++;
    if (h.kez === 2) { duyuru = { yazi: 'Hedef görüldü', t }; bip(620, 930, .12, .1); }
  }
  kutular.forEach((k, i) => { if (!kutu.has(i)) hedefler.push({ no: ++sayac, son: k, kutu: { ...k }, gor: t, kez: 1, can: 100, canG: 100, oldu: 0, vur: 0 }); });
  hedefler = hedefler.filter(h => t - h.gor < 1500);
}
const gorunur = h => h.kez > 1 && simdi() - h.gor < 600;

// ---------- algılayıcı ----------
let isci = null, dedHazir = null, mesgul = false, sonKare = 0, sayfada = false;
const kucuk = document.createElement('canvas');
const BOY = { 'model.tflite': 7254339, 'vision_wasm_internal.wasm': 9574032 };
async function indir(ad, say) {
  const r = await fetch(ad); if (!r.ok) throw Error(ad + ' ' + r.status);
  if (!r.body) return r.arrayBuffer();
  const o = r.body.getReader(), p = []; let n = 0;
  for (;;) { const { done, value } = await o.read(); if (done) break; p.push(value); n += value.length; say(value.length); }
  const tum = new Uint8Array(n); let i = 0; for (const x of p) { tum.set(x, i); i += x.length; }
  return tum.buffer;
}
const betik = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error(src)); document.head.append(s); });
function hazirla() {
  return dedHazir ||= (async () => {
    let n = 0; const top = Object.values(BOY).reduce((a, b) => a + b);
    const say = x => { n += x; mesaj(`Algılayıcı yükleniyor: %${Math.min(99, Math.round(n / top * 100))}`); };
    const [model] = await Promise.all(Object.keys(BOY).map(a => indir(a, say)));
    mesaj('Algılayıcı açılıyor…');
    try {
      await new Promise((ok, no) => {
        isci = new Worker('dedektor.js');
        const z = setTimeout(() => no(Error('zaman')), 20000);
        isci.onerror = e => { clearTimeout(z); no(Error(e.message || 'worker')); };
        isci.onmessage = e => { clearTimeout(z); e.data.ready ? ok() : no(Error(e.data.error)); };
        isci.postMessage({ model });
      });
      isci.onerror = () => { mesgul = false; };
      isci.onmessage = e => { mesgul = false; if (e.data.boxes) sonucAl(e.data.boxes); };
    } catch (e) {
      console.warn('Worker açılamadı, sayfada çalışıyor:', e.message);
      isci?.terminate(); isci = null; sayfada = true;
      self.exports = {}; self.module = { exports: self.exports };
      await betik('vision.js'); self.exports = self.module.exports;
      await betik('dedektor.js'); await self.Dedektor.init(model);
    }
  })().catch(e => { dedHazir = null; throw e; });
}
// Model kare görüntü ister. Oranı bozmamak için iki kare taranır:
// tüm ekran (boşluklu) ve nişangâhın çevresi (yakından, uzaktaki insanlar için).
const kareler = [kucuk, document.createElement('canvas')], KB = 320;
kareler.forEach(k => { k.width = k.height = KB; });
let bolge = null;
function sonucAl(listeler) {
  if (mod !== 'kamera' || !bolge) return;
  const hepsi = [];
  listeler.forEach((l, i) => l.forEach(b => {
    const r = bolge[i], x1 = Math.max(0, r.x + b.x * r.w), y1 = Math.max(0, r.y + b.y * r.h), x2 = Math.min(1, r.x + (b.x + b.w) * r.w), y2 = Math.min(1, r.y + (b.y + b.h) * r.h);
    // yakın karenin yan kenarında kesilmiş kişi
    const kesik = i === 1 && (b.x < .02 || b.x + b.w > .98);
    if (x2 > x1 && y2 > y1) hepsi.push({ x: x1, y: y1, w: x2 - x1, h: y2 - y1, kesik });
  }));
  hepsi.sort((a, b) => a.kesik - b.kesik || b.w * b.h - a.w * a.h);
  const kalan = [];
  for (const a of hepsi) {
    const ayni = kalan.some(b => {
      if (ortusme(a, b) > .45) return true;
      const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      return a.kesik && x > 0 && y > 0 && x * y > a.w * a.h * .7;
    });
    if (!ayni) kalan.push(a);
  }
  guncelle(kalan);
}
async function kareGonder(t) {
  if (mesgul || t - sonKare < (sayfada ? 200 : 60) || !v.videoWidth || v.readyState < 2) return;
  mesgul = true; sonKare = t;
  // yalnızca ekranda görünen bölge taranır; dürbün açıkken uzaktakiler de büyür
  const f = cerceve(), vw = v.videoWidth, vh = v.videoHeight;
  bolge = [Math.max(W, H), Math.min(W, H)].slice(0, Math.max(W, H) / Math.min(W, H) > 1.2 ? 2 : 1)
    .map(k => ({ x: ((W - k) / 2 - f.x) / f.w, y: ((H - k) / 2 - f.y) / f.h, w: k / f.w, h: k / f.h }));
  bolge.forEach((r, i) => {
    const q = kareler[i].getContext('2d'), x1 = Math.max(0, r.x, -f.x / f.w), y1 = Math.max(0, r.y, -f.y / f.h), x2 = Math.min(1, r.x + r.w, (W - f.x) / f.w), y2 = Math.min(1, r.y + r.h, (H - f.y) / f.h);
    q.fillStyle = '#808080'; q.fillRect(0, 0, KB, KB);
    q.drawImage(v, x1 * vw, y1 * vh, (x2 - x1) * vw, (y2 - y1) * vh, (x1 - r.x) / r.w * KB, (y1 - r.y) / r.h * KB, (x2 - x1) / r.w * KB, (y2 - y1) / r.h * KB);
  });
  const liste = kareler.slice(0, bolge.length);
  try {
    if (sayfada) { sonucAl(liste.map(self.Dedektor.find)); mesgul = false; }
    else { const imgs = await Promise.all(liste.map(k => createImageBitmap(k))); isci.postMessage({ imgs }, imgs); }
  } catch { mesgul = false; }
}

// ---------- silah ----------
function sec(i) { if (dolum && i !== si) dolum = null; si = i; zoom = SILAH[i].zoom; v.style.transform = `scale(${zoom})`; basili = false; bip(300, 500, .06, .08); hud(); }
function doldur() {
  if (!mod || dolum || mermi[si] === SILAH[si].sarjor) return;
  basili = false; dolum = { t: simdi(), i: si };
  bip(240, 120, .07, .2); pat(.08, 2500, .3);
  efekt.push({ tip: 'sarjor', t: simdi(), omur: 700, renk: SILAH[si].renk });
  hud();
}
function ates() {
  const s = SILAH[si], t = simdi();
  if (!mod || dolum || t - sonAtis < s.ara) return;
  sonAtis = t;
  if (!mermi[si]) { basili = false; bip(900, 500, .04, .12); duyuru = { yazi: 'Şarjör boş', t }; hud(); return; }
  mermi[si]--; atis++; tepme = Math.min(1.4, tepme + s.tep); flas = t;
  pat(s.sac > 1 || s.zoom > 1 ? .45 : .2, s.zoom > 1 ? 5000 : 3200, .7); bip(180, 45, .12, .35, 'triangle');
  try { navigator.vibrate?.(25); } catch {}
  const toplam = new Map();
  for (let i = 0; i < s.sac; i++) {
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * s.yayil * S, x = nisan.x + Math.cos(a) * r, y = nisan.y + Math.sin(a) * r;
    let en = null;
    for (const h of hedefler) {
      if (!gorunur(h) || h.oldu) continue;
      const b = ekrana(h.kutu), p = Math.max(0, 14 - b.w / 2);
      if (x > b.x + b.w * .08 - p && x < b.x + b.w * .92 + p && y > b.y - p && y < b.y + b.h + p && (!en || b.h > en.b.h)) en = { h, b };
    }
    if (!en) { efekt.push({ tip: 'delik', x, y, t, omur: 350 }); continue; }
    const { h, b } = en, kafaBoy = b.h / b.w > 1.5 ? .17 : .32;
    const kafa = y < b.y + b.h * kafaBoy && Math.abs(x - b.x - b.w / 2) < b.w * .32;
    const o = toplam.get(h) || { d: 0, kafa: false, b }; o.d += s.hasar * (kafa ? 2 : 1); o.kafa ||= kafa; toplam.set(h, o);
    for (let j = 0; j < (s.sac > 1 ? 3 : 8); j++) efekt.push({ tip: 'parca', x, y, vx: (Math.random() - .5) * 420, vy: -Math.random() * 330, t, omur: 550, renk: j % 2 ? s.renk : '#d3a263' });
  }
  if (toplam.size) { isabet++; isaret = t; isaretKafa = false; }
  for (const [h, o] of toplam) {
    h.can = Math.max(0, h.can - o.d); h.vur = t; puan += Math.round(o.d); if (o.kafa) isaretKafa = true;
    efekt.push({ tip: 'yazi', x: nisan.x + (Math.random() - .5) * 40, y: nisan.y - 20, yazi: (o.kafa ? 'Kafa! ' : '') + '-' + Math.round(o.d), kafa: o.kafa, t, omur: 800 });
    bip(o.kafa ? 1500 : 1000, o.kafa ? 2200 : 1200, .07, .14);
    if (!h.can) { h.oldu = t; vurulan++; puan += 100; duyuru = { yazi: `Hedef ${h.no} elendi  +100`, t }; [520, 660, 880].forEach((f, i) => bip(f, f, .12, .14, 'square', .08 + i * .08)); }
  }
  hud();
}
function hud() {
  $('puan').textContent = puan; $('kalan').textContent = dolum ? '…' : mermi[si];
  const s = SILAH[si];
  $('fisek').replaceChildren(...Array.from({ length: s.sarjor }, (_, i) => { const e = document.createElement('i'); if (i < s.sarjor - mermi[si]) e.className = 'bos'; return e; }));
  $('doldur').className = !mermi[si] && !dolum ? 'acil' : ''; $('doldur').textContent = dolum ? 'Dolduruluyor' : 'Şarjör değiştir';
  [...$('silahlar').children].forEach((b, i) => { b.className = 'sec'; b.setAttribute('aria-pressed', i === si); });
}

// ---------- çizim ----------
const yazi = (m, x, y, b, renk, hiza = 'center') => {
  g.font = `800 ${b}px "Baloo 2",system-ui,sans-serif`; g.textAlign = hiza; g.lineJoin = 'round';
  g.lineWidth = b * .22; g.strokeStyle = '#24170d'; g.strokeText(m, x, y); g.fillStyle = renk; g.fillText(m, x, y);
};
const cokgen = (p, renk) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = renk; g.fill(); };
const ara = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

function market(t) { // kamerasız mod ve menü arka planı
  const u = H * .4;
  g.fillStyle = '#f1dfc0'; g.fillRect(0, 0, W, u); g.fillStyle = '#d9cfbf'; g.fillRect(0, u, W, H - u);
  g.strokeStyle = '#c2b6a3'; g.lineWidth = 2;
  for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(W / 2 + i * W * .05, u); g.lineTo(W / 2 + i * W * .3, H); g.stroke(); }
  for (let i = 1; i < 6; i++) { const y = u + (H - u) * (i / 5) ** 2; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.fillStyle = '#fff'; for (let i = 0; i < 7; i++) g.fillRect(W * (i / 7 + .03), H * .03, W * .08, H * .018);
  g.fillStyle = '#1b7a43'; g.fillRect(0, H * .1, W, H * .085);
  yazi('MEYVE  SEBZE', W * .7, H * .165, H * .055, '#fff3dc');
  const renk = ['#e2291f', '#f07f1e', '#7fae3a', '#f2ecd2', '#6d2a63', '#ffd21f'], n = 6, kw = W / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = '#9a5f2c'; g.fillRect(i * kw, u - H * .02, kw - 4, H * .13); g.fillStyle = '#14513a'; g.fillRect(i * kw, u - H * .06, kw - 4, H * .05);
    const r = H * .024;
    for (let s = 0; s < 3; s++) for (let j = 0; j * r * 1.8 < kw - r * 2 - s * r * 2; j++) { g.beginPath(); g.arc(i * kw + r + s * r + j * r * 1.8, u - H * .065 - s * r * 1.3, r, 0, 7); g.fillStyle = renk[i]; g.fill(); g.fillStyle = '#ffffff44'; g.beginPath(); g.arc(i * kw + r * .7 + s * r + j * r * 1.8, u - H * .072 - s * r * 1.3, r * .3, 0, 7); g.fill(); }
  }
}
const KUKLA = [{ d: .52, h: .012, f: .3, r: '#2a6fd6' }, { d: .72, h: .02, f: 2.6, r: '#e2291f' }, { d: .42, h: .026, f: 4.4, r: '#ffd21f' }];
const kuklaKutu = (k, t) => { const h = H * k.d, w = h * .36, x = W * (.5 + .38 * Math.sin(t / 1000 * k.h * 20 + k.f)); return { x: (x - w / 2) / W, y: (H * (.5 + k.d * .5) - h) / H, w: w / W, h: h / H }; };
function kukla(k, t) {
  const b = kuklaKutu(k, t), x = (b.x + b.w / 2) * W, y = b.y * H, h = b.h * H, w = b.w * W, s = Math.sin(t / 160 + k.f) * w * .13;
  const e = hedefler.find(z => ortusme(z.son, b) > .6 && z.oldu);
  g.save(); if (e) { g.globalAlpha = .35; }
  g.fillStyle = '#0002'; g.beginPath(); g.ellipse(x, y + h, w * .5, h * .025, 0, 0, 7); g.fill();
  g.lineCap = 'round'; g.lineWidth = w * .22; g.strokeStyle = '#4d3a2b';
  for (const q of [-1, 1]) { g.beginPath(); g.moveTo(x + q * w * .13, y + h * .58); g.lineTo(x + q * w * .15 + q * s, y + h * .95); g.stroke(); }
  g.strokeStyle = k.r; g.lineWidth = w * .17;
  for (const q of [-1, 1]) { g.beginPath(); g.moveTo(x + q * w * .3, y + h * .25); g.lineTo(x + q * w * .4 - s * q, y + h * .5); g.stroke(); }
  g.fillStyle = k.r; g.beginPath(); g.roundRect(x - w * .33, y + h * .18, w * .66, h * .43, w * .13); g.fill();
  g.fillStyle = '#d3a263'; g.beginPath(); g.roundRect(x - w * .24, y, w * .48, h * .17, w * .05); g.fill(); // karton kutu kafa
  g.fillStyle = '#b98645'; g.fillRect(x - w * .24, y, w * .48, h * .025);
  g.fillStyle = '#24170d'; for (const q of [-1, 1]) { g.beginPath(); g.arc(x + q * w * .1, y + h * .085, w * .035, 0, 7); g.fill(); }
  g.fillRect(x - w * .07, y + h * .125, w * .14, h * .009);
  g.restore();
}
function hedefCiz(h, dt, t) {
  const k = 1 - Math.exp(-dt * 16); for (const a of ['x', 'y', 'w', 'h']) h.kutu[a] += (h.son[a] - h.kutu[a]) * k;
  h.canG += (h.can - h.canG) * (1 - Math.exp(-dt * 6));
  if (h.oldu && t - h.oldu > 5000) { h.oldu = 0; h.can = h.canG = 100; }
  if (!gorunur(h)) return;
  const b = ekrana(h.kutu), cx = b.x + b.w / 2, sar = t - h.vur < 130;
  const L = Math.min(b.w, b.h) * .2; g.lineWidth = 4; g.lineCap = 'square'; g.strokeStyle = h.oldu ? '#fff6' : sar ? '#fff' : '#e2291f';
  for (const [x, y, p, q] of [[b.x, b.y, 1, 1], [b.x + b.w, b.y, -1, 1], [b.x, b.y + b.h, 1, -1], [b.x + b.w, b.y + b.h, -1, -1]]) { g.beginPath(); g.moveTo(x + p * L, y); g.lineTo(x, y); g.lineTo(x, y + q * L); g.stroke(); }
  if (sar) { g.fillStyle = '#e2291f44'; g.fillRect(b.x, b.y, b.w, b.h); }
  const en = Math.max(112, Math.min(190, b.w)), x = Math.max(6, Math.min(W - en - 6, cx - en / 2));
  let y = Math.max(W < 560 ? 152 : 88, b.y - 18);
  for (let i = 0; i < 6 && etiketler.some(e => Math.abs(e.y - y) < 34 && x < e.x + e.en + 8 && e.x < x + en + 8); i++) y += 35;
  etiketler.push({ x, y, en });
  if (h.oldu) { yazi('Elendi', x + en / 2, y + 8, 24, '#fff3dc'); yazi(`${Math.ceil((5000 - t + h.oldu) / 1000)} sn sonra döner`, x + en / 2, y + 28, 15, '#ffd21f'); return; }
  yazi(`Hedef ${h.no}`, x, y - 6, 16, '#fff3dc', 'left'); yazi(Math.ceil(h.can), x + en, y - 6, 16, '#fff3dc', 'right');
  g.fillStyle = '#24170d'; g.fillRect(x - 3, y - 3, en + 6, 16);
  g.fillStyle = '#fff'; g.fillRect(x, y, en * h.canG / 100, 10);
  g.fillStyle = h.can > 60 ? '#35b561' : h.can > 30 ? '#ffd21f' : '#e2291f'; g.fillRect(x, y, en * h.can / 100, 10);
}
function silahCiz(t) {
  const s = SILAH[si]; let in_ = 0;
  if (dolum) { const p = (t - dolum.t) / s.dolum; in_ = p < .25 ? p / .25 : p > .75 ? (1 - p) / .25 : 1; }
  const w = S * s.en, h = S * .17, tp = tepme * S * .05, k = .36;
  const cx = mod === 'demo' ? W / 2 + (nisan.x - W / 2) * .5 : W / 2;
  const bx = cx + S * (W < 560 ? .06 : .24), by = H - h * .78 + tp + in_ * S * .25;
  const ux = bx + (nisan.x - bx) * s.boy, uy = by + (nisan.y - by) * s.boy + in_ * S * .3 - tp * .6;
  const A = [[bx - w / 2, by], [bx + w / 2, by], [bx + w / 2, by + h], [bx - w / 2, by + h]];
  const B = [[ux - w * k / 2, uy], [ux + w * k / 2, uy], [ux + w * k / 2, uy + h * k], [ux - w * k / 2, uy + h * k]];
  if (t - flas < 60) { g.save(); g.translate(ux, uy + h * k * .3); g.rotate(t); for (const [r, q] of [[S * .13, '#ffd21f'], [S * .07, '#fff']]) { g.fillStyle = q; g.beginPath(); for (let i = 0; i < 16; i++) { const z = i % 2 ? r * .4 : r; g.lineTo(Math.cos(i * .3927) * z, Math.sin(i * .3927) * z); } g.fill(); } g.restore(); }
  cokgen([A[0], A[3], B[3], B[0]], '#9c6b34'); // yan
  cokgen([A[0], A[1], B[1], B[0]], '#d3a263'); // üst
  g.strokeStyle = '#8a5b2a'; g.lineWidth = Math.max(1, S * .004);
  for (let i = 1; i < s.kat; i++) { const p = ara(A[0], A[1], i / s.kat), q = ara(B[0], B[1], i / s.kat); g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); }
  for (const [a, b] of [[.12, .3], [.7, .82]]) { // renkli bant
    cokgen([ara(A[0], B[0], a), ara(A[1], B[1], a), ara(A[1], B[1], b), ara(A[0], B[0], b)], s.renk);
    g.globalAlpha = .75; cokgen([ara(A[0], B[0], a), ara(A[3], B[3], a), ara(A[3], B[3], b), ara(A[0], B[0], b)], s.renk); g.globalAlpha = 1;
  }
  const ar = ara(B[0], B[1], .5); cokgen([[ar[0] - S * .008, ar[1]], [ar[0], ar[1] - S * .035], [ar[0] + S * .008, ar[1]]], '#e2291f');
  if (s.zoom > 1) { const p = ara(ara(A[0], A[1], .5), ara(B[0], B[1], .5), .42); g.fillStyle = '#24170d'; g.beginPath(); g.arc(p[0], p[1] - S * .035, S * .048, 0, 7); g.fill(); g.fillStyle = '#8fd0f5'; g.beginPath(); g.arc(p[0], p[1] - S * .035, S * .034, 0, 7); g.fill(); }
  // arka yüz: oluklu mukavva katları
  cokgen(A, '#b98645'); const kw = w / s.kat;
  for (let i = 0; i < s.kat; i++) {
    const x = A[0][0] + i * kw; g.fillStyle = '#5e3c1a'; g.fillRect(x + kw * .14, by, kw * .72, h);
    g.strokeStyle = '#d3a263'; g.lineWidth = kw * .16; g.beginPath();
    for (let y = 0; y <= h; y += 3) g.lineTo(x + kw / 2 + Math.sin(y / kw * 3.6 + i) * kw * .27, by + y);
    g.stroke();
  }
}
function efektCiz(t) {
  efekt = efekt.filter(e => t - e.t < e.omur);
  for (const e of efekt) {
    const p = (t - e.t) / e.omur, s = (t - e.t) / 1000; g.globalAlpha = Math.min(1, (1 - p) * 2);
    if (e.tip === 'parca') { g.save(); g.translate(e.x + e.vx * s, e.y + e.vy * s + 700 * s * s); g.rotate(e.vx * s * .05); g.fillStyle = e.renk; g.fillRect(-5, -3, 10, 6); g.restore(); }
    else if (e.tip === 'delik') { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(e.x, e.y, 3 + p * 12, 0, 7); g.stroke(); }
    else if (e.tip === 'yazi') yazi(e.yazi, e.x, e.y - p * 60, e.kafa ? 34 : 26, e.kafa ? '#ffd21f' : '#fff');
    else { g.save(); g.translate(W / 2 + S * .2, H - S * .2 + 900 * s * s); g.rotate(s * 4); g.fillStyle = '#b98645'; g.fillRect(-S * .035, -S * .07, S * .07, S * .14); g.fillStyle = e.renk; g.fillRect(-S * .035, -S * .02, S * .07, S * .03); g.restore(); }
  }
  g.globalAlpha = 1;
}
function nisangah(t) {
  const { x, y } = nisan, s = SILAH[si], r = 10 + tepme * 14 + s.yayil * S;
  if (s.zoom > 1 && !dolum) { const R = S * .44; g.fillStyle = '#120b06d9'; g.beginPath(); g.rect(0, 0, W, H); g.moveTo(x + R, y); g.arc(x, y, R, 0, 7, true); g.fill(); }
  for (const [renk, l] of [['#24170d', 6], ['#fff', 3]]) {
    g.strokeStyle = renk; g.lineWidth = l; g.lineCap = 'butt'; g.beginPath();
    for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + p * r, y + q * r); g.lineTo(x + p * (r + 13), y + q * (r + 13)); }
    g.stroke();
  }
  g.fillStyle = '#e2291f'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
  if (t - isaret < 180) { g.strokeStyle = isaretKafa ? '#ffd21f' : '#fff'; g.lineWidth = 5; g.beginPath(); for (const [p, q] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.moveTo(x + p * 9, y + q * 9); g.lineTo(x + p * 24, y + q * 24); } g.stroke(); }
  if (dolum) { g.strokeStyle = '#24170d'; g.lineWidth = 11; g.beginPath(); g.arc(x, y, 38, 0, 7); g.stroke(); g.strokeStyle = '#ffd21f'; g.lineWidth = 7; g.beginPath(); g.arc(x, y, 38, -1.571, -1.571 + 6.283 * Math.min(1, (t - dolum.t) / s.dolum)); g.stroke(); }
}
let onceki = simdi(), etiketler = [];
function dongu() {
  const t = simdi(), dt = Math.min(.1, (t - onceki) / 1000); onceki = t;
  g.clearRect(0, 0, W, H);
  if (mod !== 'kamera') { market(t); [...KUKLA].sort((a, b) => a.d - b.d).forEach(k => kukla(k, t)); }
  if (mod) {
    if (mod === 'kamera') { nisan = { x: W / 2, y: H / 2 }; kareGonder(t); } else guncelle(KUKLA.map(k => kuklaKutu(k, t)));
    if (dolum && t - dolum.t >= SILAH[si].dolum) { mermi[si] = SILAH[si].sarjor; dolum = null; bip(200, 420, .08, .25); pat(.06, 4000, .3); hud(); }
    if (basili && SILAH[si].oto) ates();
    tepme *= Math.exp(-dt * 9);
    etiketler = []; hedefler.forEach(h => hedefCiz(h, dt, t)); nisangah(t); if (SILAH[si].zoom === 1 || dolum) silahCiz(t); efektCiz(t);
    if (duyuru && t - duyuru.t < 1300) yazi(duyuru.yazi, W / 2, H * .5 + Math.min(110, H * .27), 25, '#ffd21f');
    if (sureli) { const k = Math.max(0, Math.ceil((bitis - t) / 1000)), y = k + ' sn'; if ($('sure').textContent !== y) $('sure').textContent = y; if (!k) son(); }
  }
  requestAnimationFrame(dongu);
}

// ---------- akış ----------
function mesaj(m) { $('msg').textContent = m; }
function rekor(yeni) { try { const e = +localStorage.getItem('kartonRekor') || 0; if (yeni > e) localStorage.setItem('kartonRekor', yeni); return Math.max(e, yeni || 0); } catch { return yeni || 0; } }
function menuGoster() { $('menu').hidden = false; $('sonuc').hidden = true; const r = rekor(0); $('rekor').textContent = r ? `Rekorun: ${r}.` : ''; }
function oyna(m) {
  mod = m; sonMod = m; puan = vurulan = atis = isabet = 0; mermi = SILAH.map(s => s.sarjor); hedefler = []; sayac = 0; efekt = []; dolum = null; duyuru = null; basili = false;
  nisan = { x: W / 2, y: H / 2 }; bitis = simdi() + 90000; $('sure').hidden = !sureli; $('menu').hidden = $('sonuc').hidden = true; $('hud').hidden = false; v.hidden = m !== 'kamera'; sec(0); mesaj('');
}
let sonMod = 'demo';
function kapat() { v.srcObject?.getTracks().forEach(i => i.stop()); v.srcObject = null; v.hidden = true; }
function son() {
  mod = null; basili = false; kapat(); $('hud').hidden = true; $('sonuc').hidden = false;
  const e = rekor(0); rekor(puan);
  $('sbas').textContent = `${puan} puan`;
  $('sdet').textContent = `${vurulan} hedef eledin, isabetin %${atis ? Math.round(isabet / atis * 100) : 0}. ` + (puan > e ? 'Yeni rekor!' : `Rekorun ${e}.`);
}
let aciliyor = false;
async function kamera() {
  if (aciliyor) return; aciliyor = true; sesAc(); $('menu').hidden = false; $('sonuc').hidden = true; mesaj('Kamera izni bekleniyor…');
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(Error(), { name: 'NotAllowedError' });
    v.srcObject = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    v.hidden = false; await v.play();
    await hazirla(); oyna('kamera');
    try { await navigator.wakeLock?.request('screen'); } catch {}
  } catch (e) {
    kapat(); console.warn(e);
    mesaj(e.name === 'NotAllowedError' ? 'Kamera açılamadı. Linki Safari ya da Chrome’da aç, izin verip tekrar bas.' : e.name === 'NotFoundError' ? 'Bu cihazda kamera bulunamadı. Kamerasız deneyebilirsin.' : 'Algılayıcı yüklenemedi. İnternetini kontrol edip tekrar dene.');
  }
  aciliyor = false;
}
function boyut() { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; S = Math.min(W, H); c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); nisan = { x: W / 2, y: H / 2 }; }
addEventListener('resize', boyut); boyut();

$('silahlar').append(...SILAH.map((s, i) => { const b = document.createElement('button'); b.textContent = s.ad; b.onclick = () => sec(i); return b; }));
$('basla').onclick = kamera; $('dene').onclick = () => { sesAc(); oyna('demo'); };
$('tekrar').onclick = () => { sesAc(); sonMod === 'kamera' ? kamera() : oyna('demo'); };
$('menuye').onclick = menuGoster; $('bitir').onclick = son;
$('doldur').onpointerdown = doldur; $('doldur').onclick = doldur;
const secim = s => { sureli = s; $('m90').setAttribute('aria-pressed', s); $('mser').setAttribute('aria-pressed', !s); };
$('m90').onclick = () => secim(true); $('mser').onclick = () => secim(false);
let atesPar = null;
c.addEventListener('pointerdown', e => {
  if (!mod) return; e.preventDefault(); sesAc();
  if (mod === 'demo') nisan = { x: e.clientX, y: e.clientY };
  else if (e.clientX < W * .35) return doldur();
  atesPar = e.pointerId; basili = true; ates();
});
c.addEventListener('pointermove', e => { if (mod === 'demo') nisan = { x: e.clientX, y: e.clientY }; });
for (const o of ['pointerup', 'pointercancel']) addEventListener(o, e => { if (e.pointerId === atesPar) basili = false; });
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (mod) e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => {
  if (!mod || e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); basili = true; ates(); } else if (e.code === 'KeyR') doldur(); else if (+e.key >= 1 && +e.key <= 4) sec(e.key - 1);
});
addEventListener('keyup', e => { if (e.code === 'Space') basili = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden && mod === 'kamera') son(); });
menuGoster(); dongu();
}
