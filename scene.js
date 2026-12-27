import { CAST, SCENES } from './config.js?v=261227175704';
import { paintPortrait } from './portrait.js?v=261227175704';

const load = (src) => { const i = new Image(); i.src = src; return i; };
const dino = Object.fromEntries(['blue', 'grey', 'pink', 'orange'].map((id) => [id, load(`./assets/dino-${id}.webp`)]));

// ฉากโหลดเมื่อเลือก ฉากใหม่ยังไม่มาก็ใช้ฉากเดิมไปก่อน
const backs = {};
let back = null, wanted = null;
export async function pickScene(id) {
  const s = SCENES.find((c) => c.id === id) || SCENES[0];
  wanted = s.id;
  const b = backs[s.id] ||= { ...s, pic: load(`./assets/${s.img}`) };
  try { await b.pic.decode(); } catch (e) { delete backs[s.id]; throw e; }
  if (wanted === s.id) back = b;
}
export const artReady = Promise.all([pickScene(SCENES[0].id), ...Object.values(dino).map((i) => i.decode())]);

const cut = document.createElement('canvas'), glow = document.createElement('canvas');
const rnd = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

function drawCave(ctx, W, H) {
  // ครอปโดยยึดกึ่งกลางโลโก้ โลโก้จึงอยู่ครบทุกขนาดจอ
  const p = back.pic, w = Math.min(p.width, p.height * W / H), h = w * H / W;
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
  const saved = JSON.parse(localStorage.getItem('layout')) || {};
  for (const mode of ['portrait', 'landscape']) for (const { id } of CAST[mode]) {
    const c = saved[mode]?.[id];
    if (c && FIELDS.every((k) => Number.isFinite(c[k]))) (layout[mode] ||= {})[id] = c;
  }
} catch { /* โหมดส่วนตัว หรือข้อมูลเสีย: ใช้ตำแหน่งเดิม */ }
const modeOf = (W, H) => W > H ? 'landscape' : 'portrait';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const customised = (W, H) => Boolean(layout[modeOf(W, H)]);
// เรียงตามระดับเท้า ตัวที่ยืนต่ำกว่าอยู่หน้ากว่า
const castFor = (W, H, home) => (home && W <= H ? CAST.home : CAST[modeOf(W, H)])
  .map((c, i) => ({ ...c, ...(home ? null : layout[modeOf(W, H)]?.[c.id]), i })).sort((a, b) => a.foot - b.foot);
export const getDino = (id, W, H) => castFor(W, H).find((c) => c.id === id);
export function setDino(id, W, H, change) {
  const mode = modeOf(W, H), base = CAST[mode].find((c) => c.id === id), now = { ...getDino(id, W, H), ...change };
  (layout[mode] ||= {})[id] = { x: clamp(now.x, .02, .98), foot: clamp(now.foot, .2, 1.12), h: clamp(now.h, base.h * .45, base.h * 1.9), front: Boolean(now.front) };
}
export function keepLayout() { try { localStorage.setItem('layout', JSON.stringify(layout)); } catch { /* โหมดส่วนตัว */ } }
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

// หาขนาดและจุดยืนให้หัวอยู่ใต้โลโก้และเท้าแตะพื้นถ้ำ คืนค่าเป็นสัดส่วนของภาพ
export function placePeople(people, src, W, H, group) {
  const wide = W > H, top = group ? group.top : Math.min(...people.map((m) => m.center.y - m.head * 1.15));
  const feet = people.map((m) => m.p.slice(27, 33)).flat();
  const standing = group ? group.bottom < src.height * .97 : people.every((m) => m.p[27].v > .5 && m.p[28].v > .5) && Math.max(...feet.map((q) => q.y)) < src.height * .985;
  const bottom = group && standing ? group.bottom : standing ? Math.max(...feet.map((q) => q.y)) : src.height;
  const xs = people.flatMap((m) => m.p.filter((q) => q.v > .4).map((q) => q.x).concat(m.center.x - m.head, m.center.x + m.head));
  const l = group ? group.l : Math.max(0, Math.min(...xs)), r = group ? group.r : Math.min(src.width, Math.max(...xs));
  const floor = (standing ? wide ? .945 : .925 : 1) * H, headLine = (wide ? .4 : .405) * H;
  const s = Math.min((floor - headLine) / Math.max(1, bottom - top), (wide ? people.length > 2 || group ? .92 : .68 : .98) * W / (r - l), (group ? 4 : 2.2) * W / src.width);
  const mid = (l + r) / 2, x = W / 2 + (mid - src.width / 2) * s * .25 - mid * s;
  return { x: x / W, y: (floor - bottom * s) / H, s: s / W, box: [l, top, r, bottom], feet: standing ? group ? group.bodies.map((b) => ({ x: (b.l + b.r) / 2, w: (b.r - b.l) * .6 })) : people.map((m) => ({ x: (m.p[27].x + m.p[28].x) / 2, w: m.shoulder })) : [] };
}
export const flipPlace = (f, srcW) => ({ ...f, x: 1 - f.x - srcW * f.s, box: [srcW - f.box[2], f.box[1], srcW - f.box[0], f.box[3]], feet: f.feet.map((q) => ({ ...q, x: srcW - q.x })) });

// แสงนวลอยู่หลังไดโนเสาร์ด้วย สีตัวละครจึงไม่ซีด
function backlight(ctx, W, H, place) {
  const s = place.s * W, x = place.x * W, y = place.y * H;
  // แสงนวลด้านหลัง แยกตัวคนออกจากถ้ำที่มืด
  const cx = x + (place.box[0] + place.box[2]) / 2 * s, cy = y + (place.box[1] + place.box[3]) / 2 * s;
  const rx = (place.box[2] - place.box[0]) * s * .5 + W * .16, ry = (place.box[3] - place.box[1]) * s * .5 + H * .08;
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.translate(cx, cy); ctx.scale(rx, ry);
  const halo = ctx.createRadialGradient(0, 0, .2, 0, 0, 1);
  halo.addColorStop(0, `rgba(${back.light},.5)`); halo.addColorStop(.6, `rgba(${back.light},.24)`); halo.addColorStop(1, `rgba(${back.light},0)`);
  ctx.fillStyle = halo; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
}

let drawn = null;
// ตัวคนที่ล้นขอบกล้องซ้ายขวา: ไล่ให้จางหาย แทนรอยตัดเส้นตรง
function feather(c, w, h) {
  c.globalCompositeOperation = 'destination-out';
  for (const [from, to] of [[0, w * .1], [w, w * .9]]) {
    const g = c.createLinearGradient(from, 0, to, 0);
    g.addColorStop(0, '#000'); g.addColorStop(.15, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(Math.min(from, to), 0, w * .1, h);
  }
}
function drawPeople(ctx, W, H, src, mask, place, stamp) {
  const c = cut.getContext('2d'), w = src.width, h = src.height;
  // ภาพสดทำที่ความละเอียดพอดีจอ และทำใหม่เฉพาะเมื่อกล้องส่งเฟรมใหม่ / ภาพที่บันทึกทำเต็มความละเอียด
  if (stamp === undefined || stamp !== drawn) {
    const k = stamp === undefined ? 1 : Math.min(1, 1280 / Math.max(w, h)), cw = Math.round(w * k), ch = Math.round(h * k);
    if (cut.width !== cw || cut.height !== ch) { cut.width = cw; cut.height = ch; }
    paintPortrait(c, src, mask, place.s * W);
    feather(c, cw, ch);
    drawn = stamp;
  }

  if (glow.width !== mask.width || glow.height !== mask.height) { glow.width = mask.width; glow.height = mask.height; }
  const q = glow.getContext('2d');
  q.globalCompositeOperation = 'copy'; q.drawImage(mask, 0, 0);
  feather(q, glow.width, glow.height);
  q.globalCompositeOperation = 'source-in'; q.fillStyle = `rgb(${back.light})`; q.fillRect(0, 0, glow.width, glow.height);

  const s = place.s * W, x = place.x * W, y = place.y * H;
  place.feet.forEach((f) => shadow(ctx, x + f.x * s, H * (W > H ? .94 : .92), f.w * s * 1.1, .75));
  ctx.globalAlpha = .075;
  for (let i = 0; i < 16; i++) {
    const a = i / 8 * Math.PI * 2, e = Math.min(W, H) * (i < 8 ? .004 : .009);
    ctx.drawImage(glow, x + Math.cos(a) * e, y + Math.sin(a) * e, w * s, h * s);
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(cut, x, y, w * s, h * s);
}

// ลำดับชั้น: ถ้ำ > แสงและละออง > ไดโนเสาร์แถวหลัง > คน > ไดโนเสาร์แถวหน้า
export function renderScene(ctx, W, H, { src, mask, people = [], place, joy = 0, t, home, preview, stamp, held, mirror }) {
  const cast = castFor(W, H, home);
  const dinos = (front) => {
    ctx.save();
    if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); } // กลับด้านพร้อมคน ตัวละครจึงอยู่ข้างคนเดิม
    cast.forEach((c) => { if (Boolean(c.front) === front) drawDino(ctx, W, H, c, t, joy, home, held); });
    ctx.restore();
  };
  ctx.save(); ctx.imageSmoothingQuality = 'high';
  const plain = people.length && !mask; // เครื่องตัดตัวคนไม่ได้: ใช้ภาพกล้องเต็มจอแทนถ้ำ
  if (plain) {
    const k = Math.max(W / src.width, H / src.height), w = src.width * k, h = src.height * k;
    ctx.drawImage(src, (W - w) / 2, (H - h) / 2, w, h);
  } else drawCave(ctx, W, H);
  if (mask && place) backlight(ctx, W, H, place);
  sparkles(ctx, W, H, t, joy);
  if (!plain) dinos(false);
  if (mask && place) drawPeople(ctx, W, H, src, mask, place, stamp);
  dinos(true);
  if (preview && src && !people.length) {
    // ยังไม่เจอคน: โชว์ภาพกล้องเล็ก ๆ ให้จัดตัวเองเข้ากล้อง
    const h = H * .3, w = h * src.width / src.height, x = (W - w) / 2, y = H * .47;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h * .07); ctx.save(); ctx.clip(); ctx.drawImage(src, x, y, w, h); ctx.restore();
    ctx.strokeStyle = '#F6C04A'; ctx.lineWidth = H * .006; ctx.stroke();
  }
  ctx.restore();
}
