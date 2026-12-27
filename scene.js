import { CAST } from './config.js';

const load = (src) => { const i = new Image(); i.src = src; return i; };
const cave = load('./assets/cave.jpg');
const dino = Object.fromEntries(['blue', 'grey', 'pink', 'orange'].map((id) => [id, load(`./assets/dino-${id}.png`)]));
export const artReady = Promise.all([cave, ...Object.values(dino)].map((i) => i.decode()));

const LOGO_X = 1140; // กึ่งกลางโลโก้ในภาพถ้ำ ครอปภาพโดยยึดจุดนี้ โลโก้จึงอยู่ครบทุกขนาดจอ
const cut = document.createElement('canvas'), glow = document.createElement('canvas');
const rnd = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

function drawCave(ctx, W, H) {
  const w = Math.min(cave.width, cave.height * W / H), h = w * H / W;
  ctx.drawImage(cave, Math.max(0, Math.min(cave.width - w, LOGO_X - w / 2)), 0, w, h, 0, 0, W, H);
}
function shadow(ctx, x, y, w, a = .6) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, .17);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w);
  g.addColorStop(0, `rgba(6,2,26,${a})`); g.addColorStop(.6, `rgba(6,2,26,${a * .6})`); g.addColorStop(1, 'rgba(6,2,26,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, w, 0, 7); ctx.fill(); ctx.restore();
}
function drawDino(ctx, W, H, c, i, t, joy, home) {
  // จอแคบ: ย่อตัวละครตามความกว้าง ไม่ให้ล้นขอบ
  const img = dino[c.id], h = c.h * H * (home || W > H ? 1 : Math.min(1, W / H / .66)), w = h * img.width / img.height, x = c.x * W, y = c.foot * H;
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
export function placePeople(people, src, W, H) {
  const wide = W > H, top = Math.min(...people.map((m) => m.center.y - m.head * 1.15));
  const feet = people.map((m) => m.p.slice(27, 33)).flat();
  const standing = people.every((m) => m.p[27].v > .5 && m.p[28].v > .5) && Math.max(...feet.map((q) => q.y)) < src.height * .985;
  const bottom = standing ? Math.max(...feet.map((q) => q.y)) : src.height;
  const xs = people.flatMap((m) => m.p.filter((q) => q.v > .4).map((q) => q.x).concat(m.center.x - m.head, m.center.x + m.head));
  const l = Math.max(0, Math.min(...xs)), r = Math.min(src.width, Math.max(...xs));
  const floor = (standing ? wide ? .945 : .925 : 1) * H, headLine = (wide ? .4 : .405) * H;
  const s = Math.min((floor - headLine) / Math.max(1, bottom - top), (wide ? .68 : .98) * W / (r - l), 2.2 * W / src.width);
  const mid = (l + r) / 2, x = W / 2 + (mid - src.width / 2) * s * .25 - mid * s;
  return { x: x / W, y: (floor - bottom * s) / H, s: s / W, feet: standing ? people.map((m) => ({ x: (m.p[27].x + m.p[28].x) / 2, w: m.shoulder })) : [] };
}
export const flipPlace = (f, srcW) => ({ ...f, x: 1 - f.x - srcW * f.s, feet: f.feet.map((q) => ({ ...q, x: srcW - q.x })) });

function drawPeople(ctx, W, H, src, mask, place) {
  if (cut.width !== src.width || cut.height !== src.height) { cut.width = src.width; cut.height = src.height; }
  const c = cut.getContext('2d'), w = src.width, h = src.height;
  c.globalCompositeOperation = 'copy'; c.drawImage(mask, 0, 0, w, h);
  c.globalCompositeOperation = 'source-in'; c.drawImage(src, 0, 0);
  // แสงถ้ำบนตัวคน: อมฟ้าจากคริสตัล เข้มลงทางพื้น ใบหน้ายังใส
  c.globalCompositeOperation = 'source-atop';
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(60,90,255,.05)'); g.addColorStop(1, 'rgba(38,14,110,.38)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);

  if (glow.width !== mask.width || glow.height !== mask.height) { glow.width = mask.width; glow.height = mask.height; }
  const q = glow.getContext('2d');
  q.globalCompositeOperation = 'copy'; q.drawImage(mask, 0, 0);
  q.globalCompositeOperation = 'source-in'; q.fillStyle = '#58C8FF'; q.fillRect(0, 0, glow.width, glow.height);

  const s = place.s * W, x = place.x * W, y = place.y * H;
  place.feet.forEach((f) => shadow(ctx, x + f.x * s, H * (W > H ? .94 : .92), f.w * s * 1.1, .75));
  ctx.globalAlpha = .085;
  for (let i = 0; i < 16; i++) {
    const a = i / 8 * Math.PI * 2, e = Math.min(W, H) * (i < 8 ? .005 : .011);
    ctx.drawImage(glow, x + Math.cos(a) * e, y + Math.sin(a) * e, w * s, h * s);
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(cut, x, y, w * s, h * s);
}

// ลำดับชั้น: ถ้ำ > ไดโนเสาร์แถวหลัง > คน > ไดโนเสาร์แถวหน้า > ละอองแสง
export function renderScene(ctx, W, H, { src, mask, people = [], place, joy = 0, t, home, preview }) {
  const cast = CAST[W > H ? 'landscape' : home ? 'home' : 'portrait'];
  ctx.save(); ctx.imageSmoothingQuality = 'high';
  const plain = people.length && !mask; // เครื่องตัดตัวคนไม่ได้: ใช้ภาพกล้องเต็มจอแทนถ้ำ
  if (plain) ctx.drawImage(src, 0, 0, W, H); else drawCave(ctx, W, H);
  if (!plain) cast.forEach((c, i) => { if (!c.front) drawDino(ctx, W, H, c, i, t, joy, home); });
  if (mask && place) drawPeople(ctx, W, H, src, mask, place);
  cast.forEach((c, i) => { if (c.front) drawDino(ctx, W, H, c, i, t, joy, home); });
  sparkles(ctx, W, H, t, joy);
  if (preview && src && !people.length) {
    // ยังไม่เจอคน: โชว์ภาพกล้องเล็ก ๆ ให้จัดตัวเองเข้ากล้อง
    const h = H * .3, w = h * src.width / src.height, x = (W - w) / 2, y = H * .47;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h * .07); ctx.save(); ctx.clip(); ctx.drawImage(src, x, y, w, h); ctx.restore();
    ctx.strokeStyle = '#F6C04A'; ctx.lineWidth = H * .006; ctx.stroke();
  }
  ctx.restore();
}
