{
const $ = id => document.getElementById(id);
const v = $('v'), c = $('c'), g = c.getContext('2d');
// ara: iki atış arası, dolum: şarjör süresi (ms). mekanik: atıştan sonra kurma karesinin [başı, sonu]
// sesler: şarjör değiştirirken çalınanlar [ms, ses]
const SILAH = [
  { id: 'tabanca', ad: 'Tabanca', sarjor: 12, hasar: 9, ara: 165, dolum: 1600, sac: 1, yayil: 0, zoom: 1, tep: .55, mekanik: [0, 70], alev: .34, sesler: [[0, 'tabanca_sarjor']] },
  { id: 'tufek', ad: 'Tüfek', sarjor: 30, hasar: 5, ara: 92, dolum: 1900, sac: 1, yayil: .012, zoom: 1, oto: true, tep: .3, mekanik: [0, 45], alev: .3, sesler: [[250, 'tufek_cikar'], [1150, 'tufek_tak']] },
  { id: 'pompali', ad: 'Pompalı', sarjor: 6, hasar: 4, ara: 850, dolum: 2300, sac: 9, yayil: .07, zoom: 1, tep: 1.3, mekanik: [300, 520], alev: .5, atisSes: [[290, 'pompa']], sesler: [[350, 'fisek'], [700, 'fisek'], [1050, 'fisek'], [1400, 'fisek'], [1900, 'pompa']] },
  { id: 'keskin', ad: 'Keskin nişancı', sarjor: 5, hasar: 45, ara: 1250, dolum: 2400, sac: 1, yayil: 0, zoom: 2.5, tep: 1.4, mekanik: [350, 800], alev: .5, atisSes: [[380, 'mekanizma']], sesler: [[500, 'sarjor1'], [1350, 'sarjor2'], [1850, 'mekanizma']] },
];
// ad ve can; guven: yeni hedef açmak için gereken en düşük algılama puanı.
// Daha zayıf algılamalar yalnızca zaten açılmış hedefi takip eder, eşyalar hedef olmaz.
const TUR = { person: ['Hedef', 100, .5], bird: ['Kuş', 40, .45], cat: ['Kedi', 60, .45], dog: ['Köpek', 80, .45], horse: ['At', 160, .5], sheep: ['Koyun', 100, .5], cow: ['İnek', 160, .5], elephant: ['Fil', 300, .55], bear: ['Ayı', 200, .55], zebra: ['Zebra', 160, .5], giraffe: ['Zürafa', 200, .5] };
const KARE = ['dur', 'ates', 'd1', 'd2', 'd3'];
const GORSEL = {"tabanca": {"kutu": [0.4531, 0.524, 0.7883, 1.0], "namlu": [0.5784, 0.6292]}, "tufek": {"kutu": [0.3797, 0.4125, 0.9227, 1.0], "namlu": [0.5089, 0.576]}, "pompali": {"kutu": [0.4734, 0.3865, 0.9688, 1.0], "namlu": [0.5054, 0.552]}, "keskin": {"kutu": [0.443, 0.4052, 1.125, 1.0], "namlu": [0.4916, 0.5575]}}; // her silahın kare içindeki yeri ve namlu ucu (0..1)
let W = 1, H = 1, S = 1, D = 1, zoom = 1;
let oyunda = false, sureli = true, bitis = 0, puan = 0, vurulan = 0, atis = 0, isabet = 0, kafadan = 0, seri = 0, sonEleme = 0;
let si = 0, mermi = [], sonAtis = -9999, dolum = null, basili = false, gecis = 0;
let hedefler = [], sayac = 0, efekt = [], tepme = 0, isaret = -999, isaretTip = 0;
const simdi = () => performance.now();

// ---------- ses ----------
let ac, cikis, gurultu;
const sesler = {}, SESLER = ['tabanca', 'tufek', 'pompali', 'keskin', 'tabanca_sarjor', 'tufek_cikar', 'tufek_tak', 'pompa', 'fisek', 'sarjor1', 'sarjor2', 'mekanizma'];
function sesAc() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone sessizdeyken de çalsın
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      const k = ac.createDynamicsCompressor(); k.threshold.value = -10; k.ratio.value = 5; k.attack.value = .002; k.release.value = .12;
      cikis = ac.createGain(); cikis.gain.value = .9; cikis.connect(k).connect(ac.destination);
      gurultu = ac.createBuffer(1, ac.sampleRate / 4, ac.sampleRate); const d = gurultu.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume();
  } catch { ac = null; }
}
async function sesYukle() {
  if (!ac) return;
  await Promise.all(SESLER.filter(a => !sesler[a]).map(async a => {
    try { const b = await (await fetch(`ses/${a}.mp3`)).arrayBuffer(); sesler[a] = await new Promise((ok, no) => ac.decodeAudioData(b, ok, no)); } catch (e) { console.warn('ses', a, e); }
  }));
}
let dolumSes = [];
function cal(ad, { ses = 1, gec = 0, hiz = 1 } = {}) {
  if (!ac || !sesler[ad]) return null;
  const n = ac.createBufferSource(), a = ac.createGain(); n.buffer = sesler[ad]; n.playbackRate.value = hiz; a.gain.value = ses;
  n.connect(a).connect(cikis); n.start(ac.currentTime + gec / 1000); return n;
}
function tik(frek, sure, ses, tip = 'bandpass') { // isabet sesi
  if (!ac) return;
  const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain();
  n.buffer = gurultu; f.type = tip; f.frequency.value = frek; f.Q.value = 3; a.gain.setValueAtTime(ses, t); a.gain.exponentialRampToValueAtTime(.001, t + sure);
  n.connect(f).connect(a).connect(cikis); n.start(t, 0, sure);
}
function ton(f1, f2, sure, ses, tip = 'sine', gec = 0) {
  if (!ac) return;
  const t = ac.currentTime + gec, o = ac.createOscillator(), a = ac.createGain(); o.type = tip;
  o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + sure); a.gain.setValueAtTime(ses, t); a.gain.exponentialRampToValueAtTime(.001, t + sure);
  o.connect(a).connect(cikis); o.start(t); o.stop(t + sure);
}

// ---------- görüntü ile ekran arasında dönüşüm ----------
let F = { x: 0, y: 0, w: 1, h: 1 };
function cerceve() { // görüntünün ekranda kapladığı alan (cover + dürbün)
  const vw = v.videoWidth || W, vh = v.videoHeight || H, k = Math.max(W / vw, H / vh) * zoom;
  F = { x: (W - vw * k) / 2, y: (H - vh * k) / 2, w: vw * k, h: vh * k };
}
const ekrana = b => ({ x: F.x + b.x * F.w, y: F.y + b.y * F.h, w: b.w * F.w, h: b.h * F.h });

// ---------- hedef takibi ----------
function ortusme(a, b) {
  const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return x <= 0 || y <= 0 ? 0 : x * y / (a.w * a.h + b.w * b.h - x * y);
}
function icinde(a, b) { // a'nın ne kadarı b'nin içinde
  const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return x <= 0 || y <= 0 ? 0 : x * y / (a.w * a.h);
}
const ONAY = 3; // hedef sayılmak için gereken algılama
const ALAN = ['x', 'y', 'w', 'h'];
function guncelle(kutular, tz) {
  const t = simdi(), cift = [];
  kutular.forEach((k, i) => hedefler.forEach(h => {
    const o = ortusme(k, h.son), d = Math.hypot(k.x + k.w / 2 - h.son.x - h.son.w / 2, (k.y + k.h / 2 - h.son.y - h.son.h / 2) * .6) / Math.max(k.w, h.son.w);
    if ((k.tur === 'person') === (h.tur === 'person') && (o > .15 || d < .7)) cift.push([o - d * .3, i, h]);
  }));
  cift.sort((a, b) => b[0] - a[0]);
  const kutu = new Set(), hed = new Set();
  for (const [, i, h] of cift) {
    if (kutu.has(i) || hed.has(h)) continue;
    kutu.add(i); hed.add(h); if (kutular[i].guclu) h.guclu = t;
    const k = kutular[i]; if (k.kesik && icinde(k, h.son) > .7) { h.gor = t; continue; } // kesik kutu tam kutuyu bozmasın
    const dt = (tz - h.tz) / 1000;
    if (dt > .02) for (const a of ALAN) { const hz = dt < .5 ? (k[a] - h.son[a]) / dt : 0; h.hiz[a] = h.hiz[a] * .4 + (Math.abs(hz) < .06 ? 0 : hz) * .6; }
    h.son = k; h.tz = tz; h.gor = t; h.kez++;
    if (h.kez === ONAY) { ton(1400, 1400, .05, .05, 'square'); ton(1900, 1900, .06, .05, 'square', .07); }
  }
  kutular.forEach((k, i) => {
    if (kutu.has(i) || !k.guclu || hedefler.some(h => icinde(k, h.son) > .75 && t - h.gor < 700)) return;
    hedefler.push({ no: ++sayac, son: k, kutu: { x: k.x, y: k.y, w: k.w, h: k.h }, hiz: { x: 0, y: 0, w: 0, h: 0 }, tz, gor: t, kez: 1, guclu: t, tur: k.tur, ad: `${TUR[k.tur][0]} ${sayac}`, tam: TUR[k.tur][1], can: TUR[k.tur][1], canG: TUR[k.tur][1], oldu: 0, vur: 0 });
  });
  hedefler = hedefler.filter(h => t - h.gor < 1800 && t - h.guclu < 3000 && (h.kez >= ONAY || t - h.gor < 700) && !hedefler.some(b => b.no < h.no && ortusme(b.son, h.son) > .6));
}
const gorunur = h => h.kez >= ONAY && simdi() - h.gor < 700;

// ---------- algılayıcı ----------
let isci = null, dedHazir = null, mesgul = false, sonBitis = 0, sonSure = 50, sayfada = false, sira = 0, bolge = null, bolgeNo = 0, kareT = 0;
const BOY = { 'insan.tflite': 4602795, 'vision_wasm_internal.wasm': 9574032 }, KB = 320;
const kucuk = document.createElement('canvas'), kg = kucuk.getContext('2d', { alpha: false }); kucuk.width = kucuk.height = KB;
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
    let n = 0; const top = Object.values(BOY).reduce((a, b) => a + b); $('cubuk').hidden = false;
    const say = x => { n += x; const y = Math.min(100, Math.round(n / top * 100)); $('cubuk').firstChild.style.width = y + '%'; mesaj(`Yükleniyor %${y}`); };
    const [model] = await Promise.all(Object.keys(BOY).map(a => indir(a, say)));
    mesaj('Hazırlanıyor…');
    try {
      await new Promise((ok, no) => {
        isci = new Worker('dedektor.js?v=3');
        const z = setTimeout(() => no(Error('zaman')), 25000);
        isci.onerror = e => { clearTimeout(z); no(Error(e.message || 'worker')); };
        isci.onmessage = e => { clearTimeout(z); e.data.ready ? ok() : no(Error(e.data.error)); };
        isci.postMessage({ model });
      });
      isci.onerror = () => { mesgul = false; };
      isci.onmessage = e => { mesgul = false; sonBitis = simdi(); if (e.data.boxes) { sonSure = sonSure * .7 + e.data.sure * .3; sonucAl(e.data.boxes); } };
    } catch (e) {
      console.warn('Worker açılamadı, sayfada çalışıyor:', e.message);
      isci?.terminate(); isci = null; sayfada = true;
      self.exports = {}; self.module = { exports: self.exports };
      await betik('vision.js'); self.exports = self.module.exports;
      await betik('dedektor.js?v=3'); await self.Dedektor.init(model);
    }
    $('cubuk').hidden = true;
  })().catch(e => { dedHazir = null; $('cubuk').hidden = true; throw e; });
}
function sonucAl(liste) {
  if (!oyunda || !bolge) return;
  const r = bolge, k = [];
  for (const b of liste) {
    const x1 = Math.max(0, r.x + b.x * r.w), y1 = Math.max(0, r.y + b.y * r.h), x2 = Math.min(1, r.x + (b.x + b.w) * r.w), y2 = Math.min(1, r.y + (b.y + b.h) * r.h);
    if (x2 > x1 && y2 > y1) k.push({ x: x1, y: y1, w: x2 - x1, h: y2 - y1, tur: b.tur, guclu: b.guven >= TUR[b.tur][2], kesik: bolgeNo === 1 && (b.x < .02 || b.x + b.w > .98 || b.y < .01 && W < H || b.y + b.h > .99 && W < H) });
  }
  guncelle(k, kareT);
}
// Her seferinde tek kare taranır: sırayla tüm ekran ve nişangâhın yakın çevresi.
// İki tarama arasında işlem süresi kadar dinlenir, böylece telefon ısınıp yavaşlamaz.
async function kareGonder(t) {
  if (mesgul || t - sonBitis < Math.min(150, Math.max(25, sonSure * (sayfada ? 3 : .8))) || !v.videoWidth || v.readyState < 2) return;
  mesgul = true; kareT = t;
  const uzun = Math.max(W, H), kisa = Math.min(W, H); bolgeNo = uzun / kisa > 1.2 ? sira++ % 2 : 0;
  const k = bolgeNo ? kisa : uzun, vw = v.videoWidth, vh = v.videoHeight;
  const r = bolge = { x: ((W - k) / 2 - F.x) / F.w, y: ((H - k) / 2 - F.y) / F.h, w: k / F.w, h: k / F.h };
  const x1 = Math.max(0, r.x, -F.x / F.w), y1 = Math.max(0, r.y, -F.y / F.h), x2 = Math.min(1, r.x + r.w, (W - F.x) / F.w), y2 = Math.min(1, r.y + r.h, (H - F.y) / F.h);
  try {
    kg.fillStyle = '#808080'; kg.fillRect(0, 0, KB, KB);
    kg.drawImage(v, x1 * vw, y1 * vh, (x2 - x1) * vw, (y2 - y1) * vh, (x1 - r.x) / r.w * KB, (y1 - r.y) / r.h * KB, (x2 - x1) / r.w * KB, (y2 - y1) / r.h * KB);
    if (sayfada) { const b = simdi(), l = self.Dedektor.find(kucuk); sonBitis = simdi(); sonSure = sonBitis - b; sonucAl(l); mesgul = false; }
    else { const img = await createImageBitmap(kucuk); isci.postMessage({ img }, [img]); }
  } catch { mesgul = false; sonBitis = simdi(); }
}

// ---------- silah görselleri ----------
const kutuS = $('silah'), resim = {}; let acikKare = null, sy = { x: 0, y: 0, h: 1 };
const alevler = [1, 2, 3].map(i => { const m = new Image(); m.src = `gorsel/alev${i}.webp`; return m; });
function gorselYukle() {
  return Promise.all(SILAH.flatMap(s => KARE.map(async k => {
    const a = s.id + '_' + k; if (resim[a]) return;
    const m = new Image(); m.src = `gorsel/${a}.webp`; m.alt = ''; resim[a] = m; kutuS.append(m);
    try { await m.decode(); } catch {}
  })));
}
function yerlestir() { // silah karesi ekranın altına oturur
  sy.h = Math.min(H * 1.1, W * 1.3); sy.x = W / 2 - (W < H ? W * .13 : 0); sy.y = Math.max(H / 2, H * 1.05 - sy.h / 2);
  for (const s of SILAH) for (const k of KARE) {
    const m = resim[s.id + '_' + k], b = GORSEL[s.id]?.kutu; if (!m || !b) continue;
    const w = sy.h * 4 / 3; m.style.left = sy.x + (b[0] - .5) * w + 'px'; m.style.top = sy.y + (b[1] - .5) * sy.h + 'px'; m.style.width = (b[2] - b[0]) * w + 'px'; m.style.height = (b[3] - b[1]) * sy.h + 'px';
  }
}
function kareSec(k) { const a = SILAH[si].id + '_' + k; if (a === acikKare) return; resim[acikKare]?.classList.remove('on'); resim[a]?.classList.add('on'); acikKare = a; }
const yumusak = p => p * p * (3 - 2 * p);
function silahKonum(t) {
  const s = SILAH[si], gec = t - sonAtis; let k = 'dur', dx = 0, dy = 0, don = 0;
  if (dolum) {
    const p = (t - dolum.t) / s.dolum;
    k = p < .1 ? 'dur' : p < .24 ? 'd1' : p < .32 ? 'd2' : p < .6 ? 'd3' : p < .68 ? 'd2' : p < .88 ? 'd1' : 'dur';
    // poz değişirken silah hafif iner, kare geçişi göze batmaz
    const in_ = q => Math.max(0, 1 - Math.abs(p - q) / .1); dy += (yumusak(in_(.1)) + yumusak(in_(.88))) * sy.h * .13;
    if (p > .24 && p < .7) { dy += Math.sin(p * 40) * sy.h * .006; don += Math.sin(p * 26) * .8; }
    if (p > .66 && p < .74) dy -= sy.h * .02;
  } else if (gec >= s.mekanik[0] && gec < s.mekanik[1]) k = 'ates';
  if (t - gecis < 260) dy += (1 - yumusak((t - gecis) / 260)) * sy.h * .5;
  const n = simdi() / 1000; dx += Math.sin(n * 1.1) * 2.5; dy += Math.sin(n * 2.2) * 1.8 + 2 + tepme * sy.h * .035; dx += tepme * sy.h * .012; don += tepme * 1.6;
  kareSec(k); const o = 1 + tepme * .05;
  kutuS.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) rotate(${don.toFixed(2)}deg) scale(${o.toFixed(3)})`;
}

// ---------- oynanış ----------
function sec(i) {
  if (!oyunda) return;
  dolumIptal(); si = i; zoom = SILAH[i].zoom; v.style.transform = zoom > 1 ? `scale(${zoom})` : ''; basili = false; gecis = simdi(); sonAtis = -9999; cerceve(); cal('sarjor2', { ses: .4 }); hud(); durbunAyar();
}
function dolumIptal() { dolum = null; dolumSes.forEach(n => { try { n?.stop(); } catch {} }); dolumSes = []; }
function durbunAyar() { const d = SILAH[si].zoom > 1 && !dolum; $('durbun').hidden = !d; kutuS.style.visibility = d ? 'hidden' : 'visible'; }
function doldur() {
  if (!oyunda || dolum || mermi[si] === SILAH[si].sarjor) return;
  basili = false; dolum = { t: simdi() }; dolumSes = SILAH[si].sesler.map(([g, a]) => cal(a, { gec: g, ses: .9 })); hud(); durbunAyar();
}
function ates() {
  const s = SILAH[si], t = simdi();
  if (!oyunda || dolum || t - sonAtis < s.ara || t - gecis < 260) return;
  if (!mermi[si]) { basili = false; if (t - bosT > 200) { bosT = t; tik(2500, .04, .6); hud(); } return; }
  sonAtis = t; mermi[si]--; atis++; tepme = Math.min(1.5, tepme + s.tep);
  cal(s.id, { hiz: .96 + Math.random() * .08 }); s.atisSes?.forEach(([g, a]) => cal(a, { gec: g, ses: .8 }));
  try { navigator.vibrate?.(20); } catch {}
  if (s.zoom === 1) efekt.push({ tip: 'alev', t, omur: 55, no: Math.random() * 3 | 0, don: Math.random() * 6.3 });
  const top = new Map(), cx = W / 2, cy = H / 2;
  for (let i = 0; i < s.sac; i++) {
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * s.yayil * S, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    let en = null;
    for (const h of hedefler) {
      if (!gorunur(h) || h.oldu) continue;
      const b = ekrana(h.kutu), p = Math.max(4, 16 - b.w / 2);
      if (x > b.x + b.w * .06 - p && x < b.x + b.w * .94 + p && y > b.y - p && y < b.y + b.h + p && (!en || b.h > en.b.h)) en = { h, b };
    }
    if (!en) { if (s.sac === 1 || i < 4) efekt.push({ tip: 'toz', x, y, t, omur: 300 }); continue; }
    const { h, b } = en, kafa = h.tur === 'person' && y < b.y + b.h * (b.h / b.w > 1.5 ? .17 : .32) && Math.abs(x - b.x - b.w / 2) < b.w * .32;
    const o = top.get(h) || { d: 0, kafa: false }; o.d += s.hasar * (kafa ? 2 : 1); o.kafa ||= kafa; top.set(h, o);
    kan(h, b, x, y, s, kafa);
  }
  if (top.size) { isabet++; isaret = t; isaretTip = 0; }
  for (const [h, o] of top) {
    h.can = Math.max(0, h.can - o.d); h.vur = t; if (o.kafa) isaretTip = Math.max(isaretTip, 1);
    if (h.can) { puan += 10; olay('+10'); tik(o.kafa ? 5200 : 3600, .05, 1.1); if (o.kafa) ton(2100, 2100, .09, .16); }
    else {
      h.oldu = t; vurulan++; isaretTip = 2; if (o.kafa) kafadan++; const p = o.kafa ? 150 : 100; puan += p; olay('+' + p);
      seri = t - sonEleme < 4500 ? seri + 1 : 1; sonEleme = t;
      madalya(seri > 1 ? ['', '', 'İkili eleme', 'Üçlü eleme', 'Dörtlü eleme'][seri] || 'Durdurulamıyor' : o.kafa ? 'Kafadan vuruş' : '');
      tik(3000, .08, 1.3); ton(150, 60, .22, .5); ton(1250, 1250, .1, .12, 'triangle', .04); ton(1870, 1870, .2, .12, 'triangle', .1); akis(h.ad, s);
    }
  }
  hud();
}
// Oyun efekti: vurulan noktadan damlalar saçılır ve söner. Nokta hedefle birlikte hareket eder.
function kan(h, b, x, y, s, kafa) {
  const t = simdi(), u = (x - b.x) / b.w, w = (y - b.y) / b.h, o = Math.max(.55, Math.min(1.5, b.h / 230)) * (s.zoom > 1 ? 1.3 : 1), n = s.sac > 1 ? 5 : kafa || s.zoom > 1 ? 18 : 11;
  if (efekt.length > 170) efekt.splice(0, 40);
  efekt.push({ tip: 'leke', h, u, w, t, omur: 420, r: (s.sac > 1 ? 8 : 15) * o, a: Math.random() * 6.3 });
  for (let i = 0; i < n; i++) { const a = -1.571 + (Math.random() - .5) * 4.2, z = (60 + Math.random() * 230) * o; efekt.push({ tip: 'damla', h, u, w, vx: Math.cos(a) * z, vy: Math.sin(a) * z, r: (1.2 + Math.random() * 3) * o, t, omur: 380 + Math.random() * 380, renk: i % 3 ? '#a30d0d' : '#d01c16' }); }
}
let bosT = 0;
function ekle(id, m, sure, azami = 4) { if (!m) return; const k = $(id), d = document.createElement('div'); d.append(...[].concat(m)); k.prepend(d); while (k.children.length > azami) k.lastChild.remove(); setTimeout(() => d.remove(), sure); }
const olay = m => ekle('olay', m, 950, 3), madalya = m => { if (m) { $('madalya').replaceChildren(); ekle('madalya', m, 1500, 1); } };
function akis(ad, s) { const m = new Image(); m.src = `gorsel/ikon_${s.id}.webp`; m.alt = s.ad; const i = document.createElement('i'); i.textContent = ad; ekle('akis', ['Sen', m, i], 4000); }
function yaz(id, m) { const e = $(id); if (e.textContent !== String(m)) e.textContent = m; }
function hud() {
  const s = SILAH[si], n = mermi[si]; yaz('puan', puan); yaz('kalan', dolum ? '--' : n); yaz('tam', '/ ' + s.sarjor); yaz('sad', s.ad);
  $('kalan').className = !dolum && n <= s.sarjor * .25 ? 'az' : ''; $('doldur').className = !n && !dolum ? 'acil' : '';
  yaz('uyari', dolum ? 'Şarjör değiştiriliyor' : !n ? 'Şarjör boş' : '');
  [...$('silahlar').children].forEach((b, i) => b.setAttribute('aria-pressed', i === si));
}

// ---------- çizim ----------
function yazi(m, x, y, b, renk, hiza = 'left') { g.font = `600 ${b}px "Barlow Condensed","Arial Narrow",sans-serif`; g.textAlign = hiza; g.fillStyle = '#000b'; g.fillText(m, x + 1, y + 1.5); g.fillStyle = renk; g.fillText(m, x, y); }
let etiket = [];
function hedefCiz(h, dt, t) {
  // algılama gecikmesini kapatmak için kutu son hızıyla ileri taşınır
  const ileri = Math.min(.22, (t - h.tz) / 1000), k = 1 - Math.exp(-dt * 18);
  for (const a of ALAN) h.kutu[a] += (h.son[a] + h.hiz[a] * ileri * (a === 'x' || a === 'y' ? 1 : .5) - h.kutu[a]) * k;
  h.canG += (h.can - h.canG) * (1 - Math.exp(-dt * 7));
  if (h.oldu && t - h.oldu > 5000) { h.oldu = 0; h.can = h.canG = h.tam; }
  if (!gorunur(h)) return;
  const b = ekrana(h.kutu); if (b.x > W || b.x + b.w < 0) return;
  const sar = t - h.vur < 110, L = Math.max(7, Math.min(22, Math.min(b.w, b.h) * .16));
  g.strokeStyle = h.oldu ? '#ffffff55' : sar ? '#fff' : '#ff3b30'; g.lineWidth = sar ? 3 : 2; g.beginPath();
  for (const [x, y, p, q] of [[b.x, b.y, 1, 1], [b.x + b.w, b.y, -1, 1], [b.x, b.y + b.h, 1, -1], [b.x + b.w, b.y + b.h, -1, -1]]) { g.moveTo(x + p * L, y); g.lineTo(x, y); g.lineTo(x, y + q * L); }
  g.stroke();
  const en = Math.max(92, Math.min(150, b.w)), x = Math.max(8, Math.min(W - en - 8, b.x + b.w / 2 - en / 2)); let y = Math.max(W < H ? 190 : 84, b.y - 12);
  for (let i = 0; i < 6 && etiket.some(e => Math.abs(e.y - y) < 27 && x < e.x + e.en + 8 && e.x < x + en + 8); i++) y += 28;
  etiket.push({ x, y, en });
  if (h.oldu) { yazi('Elendi', x + en / 2, y, 21, '#ffffffcc', 'center'); return; }
  yazi(h.ad, x, y - 5, 17, '#fff');
  // boyu 1,7 m sayarak kabaca uzaklık
  if (h.tur === 'person' && h.kutu.y > .02 && h.kutu.y + h.kutu.h < .98) yazi(Math.max(1, Math.round(1.7 / (h.kutu.h * (v.videoWidth > v.videoHeight ? .75 : 1.27)))) + ' m', x + en, y - 5, 16, '#ffffffc0', 'right');
  g.fillStyle = '#000a'; g.fillRect(x - 1, y - 1, en + 2, 8); g.fillStyle = '#fff'; g.fillRect(x, y, en * h.canG / h.tam, 6); g.fillStyle = h.can > h.tam * .35 ? '#ff3b30' : '#ff9d2e'; g.fillRect(x, y, en * h.can / h.tam, 6);
  g.fillStyle = '#000a'; for (let i = 1; i < 4; i++) g.fillRect(x + en * i / 4 - .75, y, 1.5, 6);
}
function nisangah(t) {
  const x = W / 2, y = H / 2, s = SILAH[si];
  if (dolum) { g.lineWidth = 3; g.strokeStyle = '#0008'; g.beginPath(); g.arc(x, y, 26, 0, 7); g.stroke(); g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, 26, -1.571, -1.571 + 6.283 * Math.min(1, (t - dolum.t) / s.dolum)); g.stroke(); }
  else if (s.zoom === 1) {
    const r = 6 + tepme * 13 + s.yayil * S, l = s.sac > 1 ? 7 : 11;
    for (const [a, w, u] of [['#000a', 4, 1], ['#fff', 2, 0]]) { g.strokeStyle = a; g.lineWidth = w; g.beginPath(); for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + p * (r - u), y + q * (r - u)); g.lineTo(x + p * (r + l + u), y + q * (r + l + u)); } g.stroke(); }
    g.fillStyle = '#fff'; g.fillRect(x - 1, y - 1, 2, 2);
  } else { g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); }
  const p = (t - isaret) / (isaretTip === 2 ? 320 : 190);
  if (p < 1) { const a = 8 + (isaretTip === 2 ? 3 : 0), z = a + (isaretTip === 2 ? 15 : 11); g.globalAlpha = 1 - p * p; g.strokeStyle = isaretTip === 2 ? '#ff3b30' : isaretTip ? '#ffd84a' : '#fff'; g.lineWidth = isaretTip === 2 ? 3.5 : 2.5; g.beginPath(); for (const [q, w] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.moveTo(x + q * a, y + w * a); g.lineTo(x + q * z, y + w * z); } g.stroke(); g.globalAlpha = 1; }
}
function efektCiz(t) {
  let n = 0;
  for (const e of efekt) {
    const p = (t - e.t) / e.omur; if (p >= 1) continue; efekt[n++] = e;
    if (e.tip === 'alev') {
      const m = GORSEL[SILAH[si].id]?.namlu, b = SILAH[si].alev * sy.h * (1 - p * .35); if (!m) continue;
      g.save(); g.globalCompositeOperation = 'lighter'; g.translate(sy.x + (m[0] - .5) * sy.h * 4 / 3, sy.y + (m[1] - .5) * sy.h); g.rotate(e.don); g.drawImage(alevler[e.no], -b, -b, b * 2, b * 2); g.restore();
    } else if (e.tip === 'toz') { g.globalAlpha = (1 - p) * .55; g.fillStyle = '#d8d5cf'; g.beginPath(); g.arc(e.x, e.y, 3 + p * 11, 0, 7); g.fill(); g.globalAlpha = 1; }
    else {
      const b = ekrana(e.h.kutu), x = b.x + e.u * b.w, y = b.y + e.w * b.h, s = (t - e.t) / 1000; g.globalAlpha = Math.min(1, (1 - p) * 1.8);
      if (e.tip === 'leke') { g.fillStyle = '#8e0a0a'; const r = e.r * (.55 + Math.sqrt(p) * .6); g.beginPath(); for (let i = 0; i <= 14; i++) { const q = r * (i % 2 ? .5 : .8 + .35 * Math.sin(i * 2.7 + e.a)), a = e.a + i * .4488; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
      else { const vy = e.vy + 620 * s; g.strokeStyle = e.renk; g.lineCap = 'round'; g.lineWidth = e.r * 2 * (1 - p * .4); const X = x + e.vx * s, Y = y + e.vy * s + 310 * s * s; g.beginPath(); g.moveTo(X, Y); g.lineTo(X - e.vx * .022, Y - vy * .022); g.stroke(); g.lineCap = 'butt'; }
      g.globalAlpha = 1;
    }
  }
  efekt.length = n;
}
let onceki = 0, ort = 16, yavas = 0, olcum = null;
function dongu() {
  if (!oyunda) return;
  requestAnimationFrame(dongu);
  const t = simdi(), dt = Math.min(.1, (t - onceki) / 1000); ort = ort * .95 + Math.min(200, t - onceki) * .05; onceki = t;
  // telefon yetişemiyorsa çizim çözünürlüğünü düşür
  if (ort > 40 && D > 1) { if (++yavas > 60) { yavas = 0; D = 1; tuval(); } } else yavas = 0;
  g.clearRect(0, 0, W, H); cerceve(); kareGonder(t);
  if (dolum && t - dolum.t >= SILAH[si].dolum) { mermi[si] = SILAH[si].sarjor; dolum = null; dolumSes = []; hud(); durbunAyar(); }
  if (basili && SILAH[si].oto) ates();
  tepme *= Math.exp(-dt * 10);
  etiket = []; for (const h of hedefler) hedefCiz(h, dt, t);
  silahKonum(t); efektCiz(t); nisangah(t);
  if (olcum) yaz('uyari', `${Math.round(1000 / ort)} fps, algılama ${Math.round(sonSure)} ms${sayfada ? ' (sayfada)' : ''}`);
  if (sureli) { const k = Math.max(0, Math.ceil((bitis - t) / 1000)); yaz('sure', `${k / 60 | 0}:${String(k % 60).padStart(2, '0')}`); $('sure').className = k <= 10 ? 'az' : ''; if (!k) son(); }
}

// ---------- akış ----------
function mesaj(m) { $('msg').textContent = m; }
function rekor(yeni) { try { const e = +localStorage.getItem('nisanciRekor') || 0; if (yeni > e) localStorage.setItem('nisanciRekor', yeni); return Math.max(e, yeni); } catch { return yeni; } }
function menuGoster() { $('menu').hidden = false; $('sonuc').hidden = true; mesaj(''); const r = rekor(0); $('rekor').textContent = r ? `Rekor: ${r}.` : ''; }
const SAHNE = ['v', 'c', 'silah', 'golge', 'hud'];
function basla() {
  puan = vurulan = atis = isabet = kafadan = seri = 0; mermi = SILAH.map(s => s.sarjor); hedefler = []; sayac = 0; efekt = []; tepme = 0; sonAtis = isaret = -9999; sonEleme = -99999; mesgul = false; ort = 16;
  oyunda = true; $('sure').hidden = !sureli; $('menu').hidden = $('sonuc').hidden = true; SAHNE.forEach(i => $(i).hidden = false); mesaj('');
  boyut(); sec(0); onceki = simdi(); bitis = onceki + 90000; requestAnimationFrame(dongu);
}
function kapat() { v.srcObject?.getTracks().forEach(i => i.stop()); v.srcObject = null; }
function son() {
  oyunda = false; basili = false; dolumIptal(); kapat(); SAHNE.concat('durbun').forEach(i => $(i).hidden = true); $('sonuc').hidden = false;
  yaz('sbas', puan + ' puan'); yaz('sel', vurulan); yaz('sis', '%' + (atis ? Math.round(isabet / atis * 100) : 0)); yaz('ska', kafadan); yaz('sre', rekor(puan));
}
let aciliyor = false;
async function kamera() {
  if (aciliyor) return; aciliyor = true; sesAc(); $('menu').hidden = false; $('sonuc').hidden = true; mesaj('Kamera izni bekleniyor…');
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(Error(), { name: 'NotAllowedError' });
    v.srcObject = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } } });
    v.srcObject.getVideoTracks()[0].onended = () => { if (oyunda) son(); };
    await v.play(); await Promise.all([hazirla(), gorselYukle(), sesYukle()]); basla();
    try { await navigator.wakeLock?.request('screen'); } catch {}
  } catch (e) {
    kapat(); console.warn(e);
    mesaj(e.name === 'NotAllowedError' ? 'Kamera izni yok. Tarayıcı ayarlarından kameraya izin verip tekrar bas.' : e.name === 'NotFoundError' ? 'Bu cihazda kamera bulunamadı.' : 'Yüklenemedi. İnternetini kontrol edip tekrar bas.');
  }
  aciliyor = false;
}
function tuval() { c.width = W * D; c.height = H * D; g.setTransform(D, 0, 0, D, 0, 0); }
function boyut() { W = innerWidth; H = innerHeight; S = Math.min(W, H); D = Math.min(1.5, devicePixelRatio || 1); tuval(); cerceve(); yerlestir(); }
addEventListener('resize', boyut); boyut();

$('silahlar').append(...SILAH.map((s, i) => { const b = document.createElement('button'), m = new Image(); m.src = `gorsel/ikon_${s.id}.webp`; m.alt = ''; b.append(m); b.setAttribute('aria-label', s.ad); b.onclick = () => { if (i !== si) sec(i); }; return b; }));
$('basla').onclick = $('tekrar').onclick = kamera; $('menuye').onclick = menuGoster; $('bitir').onclick = son; $('doldur').onpointerdown = doldur; $('doldur').onclick = doldur;
const secim = s => { sureli = s; $('m90').setAttribute('aria-pressed', s); $('mser').setAttribute('aria-pressed', !s); };
$('m90').onclick = () => secim(true); $('mser').onclick = () => secim(false);
let atesPar = null;
c.addEventListener('pointerdown', e => {
  if (!oyunda) return; e.preventDefault(); sesAc();
  if (e.clientX < W * .35) return doldur();
  atesPar = e.pointerId; basili = true; ates();
});
for (const o of ['pointerup', 'pointercancel']) addEventListener(o, e => { if (e.pointerId === atesPar) basili = false; });
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (oyunda) e.preventDefault(); }, { passive: false });
document.addEventListener('dblclick', e => e.preventDefault());
addEventListener('keydown', e => {
  if (!oyunda || e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); basili = true; ates(); } else if (e.code === 'KeyR') doldur(); else if (+e.key >= 1 && +e.key <= 4) sec(e.key - 1);
});
addEventListener('keyup', e => { if (e.code === 'Space') basili = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden && oyunda) son(); });
olcum = location.hash === '#olcum';
menuGoster();
}
