import { CAST, SCENES } from './config.js?v=261227190104';
import { paintPortrait } from './portrait.js?v=261227190104';

const load = (src) => { const i = new Image(); i.src = src; return i; };
const logo = load('./assets/logo.webp');
const dino = Object.fromEntries(['blue', 'grey', 'pink', 'orange'].map((id) => [id, load(`./assets/dino-${id}.webp`)]));

// ฉากโหลดเมื่อเลือก ฉากใหม่ยังไม่มาก็ใช้ฉากเดิมไปก่อน
const backs = {};
let back = null, wanted = null;
export async function pickScene(id) {
  const s = SCENES.find((c) => c.id === id) || SCENES[0];
  wanted = s.id;
  const b = backs[s.id] ||= { ...s, pic: load(`./assets/${s.img}`) };
  try { await b.pic.decode(); } catch (e) { delete backs[s.id]; throw e; }
  b.clean ||= withoutLogo(b);
  if (wanted === s.id) back = b;
}
export const artReady = Promise.all([pickScene(SCENES[0].id), logo.decode(), ...Object.values(dino).map((i) => i.decode())]);

const cam = document.createElement('canvas'), cut = document.createElement('canvas');
const rnd = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

// ลบโลโก้ที่ฝังอยู่ในภาพฉาก โดยยืมผนังถ้ำข้าง ๆ มาปิด กรอบรูปจะใช้โลโก้แยกแทน
function withoutLogo({ pic, logo: box }) {
  if (!box) return pic;
  const c = document.createElement('canvas'), p = document.createElement('canvas');
  c.width = pic.width; c.height = pic.height;
  const [x, y, w, h] = box.map((v, i) => Math.round(v * (i % 2 ? pic.height : pic.width)));
  p.width = w; p.height = h;
  const q = p.getContext('2d'); q.drawImage(pic, x - w, y, w, h, 0, 0, w, h);
  q.globalCompositeOperation = 'destination-in'; // ขอบจางสามด้าน (ด้านบนชิดขอบภาพ)
  for (const [x1, y1, stops] of [[w, 0, [[0, 0], [.1, 1], [.9, 1], [1, 0]]], [0, h, [[0, 1], [.78, 1], [1, 0]]]]) {
    const g = q.createLinearGradient(0, 0, x1, y1);
    stops.forEach(([at, a]) => g.addColorStop(at, `rgba(0,0,0,${a})`));
    q.fillStyle = g; q.fillRect(0, 0, w, h);
  }
  const o = c.getContext('2d'); o.drawImage(pic, 0, 0); o.drawImage(p, x, y);
  return c;
}
function drawBack(ctx, W, H, clean) {
  // ครอปโดยยึดกึ่งกลางโลโก้ โลโก้จึงอยู่ครบทุกขนาดจอ
  const p = clean ? back.clean : back.pic, w = Math.min(p.width, p.height * W / H), h = w * H / W;
  ctx.drawImage(p, Math.max(0, Math.min(p.width - w, back.center * p.width - w / 2)), 0, w, h, 0, 0, W, H);
}
function shadow(ctx, x, y, w, a = .6) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, .17);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w);
  g.addColorStop(0, `rgba(6,2,26,${a})`); g.addColorStop(.6, `rgba(6,2,26,${a * .6})`); g.addColorStop(1, 'rgba(6,2,26,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, w, 0, 7); ctx.fill(); ctx.restore();
}

/* ---------- จัดวางตัวละครเอง: เก็บแยกแนวตั้งและแนวนอน ---------- */
const FIELDS = ['x', 'foot', 'h'];
let layout = {};
try {
  const saved = JSON.parse(localStorage.getItem('layout3')) || {};
  for (const mode of ['portrait', 'landscape']) for (const { id } of CAST[mode]) {
    const c = saved[mode]?.[id];
    if (c && FIELDS.every((k) => Number.isFinite(c[k]))) (layout[mode] ||= {})[id] = c;
  }
} catch { /* โหมดส่วนตัว หรือข้อมูลเสีย: ใช้ตำแหน่งเดิม */ }
const modeOf = (W, H) => W > H ? 'landscape' : 'portrait';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const usesMask = (W, H) => castFor(W, H).some((c) => !c.front); // มีตัวละครอยู่หลังคน จึงต้องตัดตัวคน
export const customised = (W, H) => Boolean(layout[modeOf(W, H)]);
// เรียงตามระดับเท้า ตัวที่ยืนต่ำกว่าอยู่หน้ากว่า
const castFor = (W, H, home) => (home ? W > H ? CAST.homeWide : CAST.home : CAST[modeOf(W, H)])
  .map((c, i) => ({ ...c, ...(home ? null : layout[modeOf(W, H)]?.[c.id]), i })).sort((a, b) => a.foot - b.foot);
export const getDino = (id, W, H) => castFor(W, H).find((c) => c.id === id);
export function setDino(id, W, H, change) {
  const mode = modeOf(W, H), base = CAST[mode].find((c) => c.id === id), now = { ...getDino(id, W, H), ...change };
  (layout[mode] ||= {})[id] = { x: clamp(now.x, .02, .98), foot: clamp(now.foot, .2, 1.12), h: clamp(now.h, base.h * .45, base.h * 1.9), front: Boolean(now.front) };
}
export function keepLayout() { try { localStorage.setItem('layout3', JSON.stringify(layout)); } catch { /* โหมดส่วนตัว */ } }
export function resetLayout(W, H) { delete layout[modeOf(W, H)]; keepLayout(); }
function sizeOf(c, W, H, home) {
  // จอแคบ: ย่อตัวละครตามความกว้าง ไม่ให้ล้นขอบ
  const img = dino[c.id], h = c.h * H * (home || W > H ? 1 : Math.min(1, W / H / .66));
  return { h, w: h * img.width / img.height };
}
// หาตัวละครตรงจุดที่แตะ (x, y เป็นสัดส่วนของภาพ) ตัวที่อยู่หน้าสุดก่อน
export function hitDino(x, y, W, H) {
  const order = castFor(W, H), top = [...order.filter((c) => !c.front), ...order.filter((c) => c.front)].reverse();
  return top.find((c) => {
    const { w, h } = sizeOf(c, W, H);
    return Math.abs(x - c.x) * W < Math.max(w * .46, 22) && y * H < c.foot * H + h * .04 && y * H > c.foot * H - h * 1.02;
  })?.id;
}

function drawDino(ctx, W, H, c, t, joy, home, held) {
  const img = dino[c.id], i = c.i, { w, h } = sizeOf(c, W, H, home), x = c.x * W, y = c.foot * H;
  if (held === c.id) {
    ctx.save(); ctx.strokeStyle = '#F6C04A'; ctx.lineWidth = Math.min(W, H) * .008;
    ctx.beginPath(); ctx.ellipse(x, y - h * .025, w * .58, w * .13, 0, 0, 7); ctx.stroke(); ctx.restore();
  }
  const hop = Math.abs(Math.sin(t * 5.5 + i * .8)) * h * .09 * joy;
  shadow(ctx, x, y - h * .025, w * (.56 - hop / h), .7);
  ctx.save(); ctx.translate(x, y - hop);
  ctx.rotate(Math.sin(t * (c.id === 'blue' ? 2.6 : 1.5) + i * 1.7) * (.012 + .03 * joy));
  const breathe = Math.sin(t * 2 + i) * .008;
  ctx.scale(1 - breathe, 1 + breathe);
  ctx.drawImage(img, -w / 2, -h, w, h); ctx.restore();
}
function sparkles(ctx, W, H, t, joy) {
  const u = Math.min(W, H);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 34 + joy * 40; i++) {
    const life = (rnd(i) + t * (.03 + rnd(i + 7) * .05)) % 1;
    const x = (rnd(i + 20) + Math.sin(t * .6 + i) * .02) * W, y = (1.02 - life * .95) * H;
    const r = u * (.002 + rnd(i + 40) * .005) * (1 + joy * .9);
    ctx.globalAlpha = Math.sin(life * Math.PI) * (.45 + .4 * Math.sin(t * 3 + i * 2));
    if (ctx.globalAlpha <= 0) continue;
    ctx.fillStyle = i % 3 ? '#7FD8FF' : '#FFD66B';
    ctx.beginPath();
    if (i % 4) ctx.arc(x, y, r, 0, 7);
    else for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, s = j % 2 ? r * .7 : r * 3; ctx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); }
    ctx.fill();
  }
  ctx.restore();
}

/* ---------- กรอบรูป: ฉากอยู่ชั้นหลัง ภาพกล้องจริงซ้อนด้านหน้า ---------- */
// ระยะเป็นพิกเซลของรูปที่บันทึก (กว้าง width) ขอบซ้าย ขวา ล่าง เท่ากัน / top = ที่ว่างให้โลโก้
export const FRAME = {
  portrait: { width: 1500, edge: 60, top: 352, logo: 450 },
  landscape: { width: 2000, edge: 60, top: 220, logo: 300 },
};
// ภาพกล้องไม่ถูกตัดซ้ายขวาเลย คนริมภาพจึงไม่หลุด ตัดได้เฉพาะบนล่างเมื่อภาพสูงเกินกรอบ
const shownRatio = (wide, camera) => wide ? Math.max(camera, 4 / 3) : Math.max(camera, .68);
// ความสูงของรูปปรับตามภาพกล้อง ขอบจึงเท่าเดิมทุกเครื่อง
export function frameRatio(wide, camera) {
  const f = wide ? FRAME.landscape : FRAME.portrait;
  return Math.min(wide ? 2 : .75, f.width / (f.top + (f.width - f.edge * 2) / shownRatio(wide, camera) + f.edge));
}
export function windowOf(W, H, camera) {
  const f = FRAME[modeOf(W, H)], u = W / f.width, w = W - f.edge * 2 * u, h = w / shownRatio(W > H, camera);
  return { x: f.edge * u, y: H - f.edge * u - h, w, h }; // ชิดล่างเสมอ ที่เหลือเป็นของโลโก้
}
function drawLogo(ctx, W, H) {
  const f = FRAME[modeOf(W, H)], u = W / f.width, h = f.logo * u, w = h * logo.width / logo.height;
  ctx.drawImage(logo, (W - w) / 2, 17 * u, w, h);
}

let drawn = null;
// ภาพสดทำที่ความละเอียดพอดีจอ และทำใหม่เฉพาะเมื่อกล้องส่งเฟรมใหม่ / ภาพที่บันทึกทำเต็มความละเอียด
function develop(src, mask, scale, stamp) {
  if (stamp !== undefined && stamp === drawn) return;
  const k = stamp === undefined ? 1 : Math.min(1, 1280 / Math.max(src.width, src.height)), w = Math.round(src.width * k), h = Math.round(src.height * k);
  for (const c of [cam, cut]) if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  paintPortrait(cam.getContext('2d'), src, null, scale);
  if (mask) {
    const c = cut.getContext('2d');
    if (stamp === undefined) paintPortrait(c, src, mask, scale); // ขอบละเอียดเฉพาะภาพที่บันทึก
    else {
      c.globalCompositeOperation = 'copy'; c.drawImage(cam, 0, 0);
      c.globalCompositeOperation = 'destination-in'; c.drawImage(mask, 0, 0, w, h);
    }
  }
  drawn = stamp ?? null;
}

// ลำดับชั้น: ฉาก > ภาพกล้องจริง > ไดโนเสาร์แถวหลัง > คน > ไดโนเสาร์แถวหน้า > โลโก้
export function renderScene(ctx, W, H, { src, mask, joy = 0, t, home, stamp, held, mirror }) {
  const cast = castFor(W, H, home);
  const dinos = (front) => {
    ctx.save();
    if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); } // กลับด้านพร้อมคน ตัวละครจึงอยู่ข้างคนเดิม
    cast.forEach((c) => { if (Boolean(c.front) === front) drawDino(ctx, W, H, c, t, joy, home, held); });
    ctx.restore();
  };
  ctx.save(); ctx.imageSmoothingQuality = 'high';
  drawBack(ctx, W, H, !home);
  sparkles(ctx, W, H, t, joy);
  if (home) { dinos(false); dinos(true); ctx.restore(); return; }

  const f = windowOf(W, H, src.width / src.height), line = Math.min(W, H) * .007, r = Math.min(W, H) * .022;
  const behind = mask && cast.some((c) => !c.front);
  develop(src, behind ? mask : null, f.w / src.width, stamp);
  const shot = (pic) => {
    const h = pic.width * f.h / f.w;
    ctx.save(); ctx.beginPath(); ctx.roundRect(f.x, f.y, f.w, f.h, r); ctx.clip();
    ctx.drawImage(pic, 0, (pic.height - h) / 2, pic.width, h, f.x, f.y, f.w, f.h); ctx.restore();
  };
  ctx.save(); ctx.shadowColor = 'rgba(4,1,20,.75)'; ctx.shadowBlur = line * 5; ctx.shadowOffsetY = line * 1.5;
  ctx.fillStyle = '#F6C04A'; ctx.beginPath(); ctx.roundRect(f.x - line, f.y - line, f.w + line * 2, f.h + line * 2, r + line); ctx.fill(); ctx.restore();
  shot(cam);
  dinos(false);
  if (behind) shot(cut);
  drawLogo(ctx, W, H);
  dinos(true);
  ctx.restore();
}
