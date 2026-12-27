import { CONFIG } from './config.js?v=261227171713';
import { loadVision, loadProgress, visionReady, resetTracking, track, handUp, flip } from './vision.js?v=261227171713';
import { measureLight, changeLight, lightStep, STEPS } from './portrait.js?v=261227171713';
import { renderScene, placePeople, flipPlace, artReady } from './scene.js?v=261227171713';

const $ = (s) => document.querySelector(s);
const pages = ['home', 'play', 'result'];
const video = $('#video'), view = $('#view'), stage = $('#stage');
const src = document.createElement('canvas');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const cam = new URLSearchParams(location.search).get('cam');

let page = 'home', stream = null, request = 0, visionError = false;
let facing = cam === 'back' ? 'environment' : cam === 'front' ? 'user' : CONFIG.camera;
let charge = 0, last = 0, lastFrame = -1, scene = null, counting = 0, place = null, url = null, file = null, idle = 0;

function go(next) { if (location.hash === `#/${next}`) show(next); else location.hash = `#/${next}`; }
function show(next) {
  if (!pages.includes(next) || (next === 'result' && !file)) next = 'home';
  page = next;
  pages.forEach((id) => { $(`#${id}`).hidden = id !== next; });
  clearTimeout(idle);
  counting = 0; $('#count').textContent = '';
  if (next === 'play') { charge = 0; startCamera(); } else stopCamera();
  if (next === 'result') armIdle();
}
addEventListener('hashchange', () => show(location.hash.slice(2)));
$('#back').onclick = $('#home-link').onclick = () => go('home');
$('#again').onclick = () => go('play');
$('#switch').onclick = () => { if (counting) return; facing = facing === 'user' ? 'environment' : 'user'; startCamera(); };
$('#retry').onclick = startCamera;

let lightTold = 0;
function light(by) {
  const s = changeLight(by);
  if (by) lightTold = performance.now() + 1200;
  $('#darker').disabled = s <= -STEPS; $('#brighter').disabled = s >= STEPS;
}
$('#darker').onclick = () => light(-1);
$('#brighter').onclick = () => light(1);
light(0);

function armIdle() {
  clearTimeout(idle);
  if (page === 'result' && CONFIG.idleResetSeconds) idle = setTimeout(() => go('home'), CONFIG.idleResetSeconds * 1000);
}
addEventListener('pointerdown', armIdle);

/* ---------- กล้อง ---------- */
function notify(text, retry = false) {
  $('#notice').hidden = !text; $('#notice p').textContent = text || ''; $('#retry').hidden = !retry;
}
function stopCamera() {
  request++; stream?.getTracks().forEach((t) => t.stop());
  stream = null; video.srcObject = null; scene = null; place = null; lastFrame = -1;
}
async function startCamera() {
  stopCamera(); resetTracking(); fit();
  const mine = request;
  $('#shoot').disabled = true;
  view.getContext('2d').clearRect(0, 0, view.width, view.height);
  if (!navigator.mediaDevices?.getUserMedia) return notify('เปิดกล้องไม่ได้ ลองเปิดลิงก์นี้ใน Safari หรือ Chrome');
  notify('กำลังเปิดกล้อง กดอนุญาตเมื่อเครื่องถาม');
  loadVision().then(() => { visionError = false; }, () => { visionError = true; });
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    if (mine !== request) return s.getTracks().forEach((t) => t.stop());
    stream = s; video.srcObject = s;
    await video.play();
    if (mine !== request) return;
    notify(''); $('#shoot').disabled = false;
  } catch (e) {
    if (mine !== request) return;
    notify(e.name === 'NotAllowedError' ? 'ยังไม่ได้รับอนุญาตให้ใช้กล้อง เปิดสิทธิ์กล้องให้เว็บนี้ในการตั้งค่า แล้วลองอีกครั้ง'
      : e.name === 'NotReadableError' ? 'แอปอื่นกำลังใช้กล้องอยู่ ปิดแอปนั้นแล้วลองอีกครั้ง'
      : 'เปิดกล้องไม่ได้ ตรวจกล้องแล้วลองอีกครั้ง', true);
  }
}

/* ---------- ขนาดภาพ: แนวของรูปตามแนวของจอเสมอ จึงไม่ตะแคง ---------- */
function fit() {
  const box = $('#space'), w = box.clientWidth, h = box.clientHeight;
  if (!w || !h) return;
  const ratio = innerWidth > innerHeight ? 4 / 3 : Math.max(9 / 16, Math.min(3 / 4, w / h));
  const width = Math.min(w, h * ratio);
  stage.style.width = `${width}px`; stage.style.height = `${width / ratio}px`;
  const long = Math.min(1280, Math.max(width, width / ratio) * Math.min(2, devicePixelRatio));
  view.width = Math.round(ratio > 1 ? long : long * ratio); view.height = Math.round(view.width / ratio);
}
new ResizeObserver(fit).observe($('#space'));

function grab() {
  const vw = video.videoWidth, vh = video.videoHeight, ratio = view.width / view.height;
  const w = Math.min(vw, vh * ratio), h = w / ratio;
  const W = Math.round(w), H = Math.round(h);
  if (src.width !== W || src.height !== H) { src.width = W; src.height = H; resetTracking(); }
  const c = src.getContext('2d');
  c.setTransform(...(facing === 'user' ? [-1, 0, 0, 1, W, 0] : [1, 0, 0, 1, 0, 0]));
  c.drawImage(video, (vw - w) / 2, (vh - h) / 2, w, h, 0, 0, W, H);
}

/* ---------- วงรอบหลัก ---------- */
const homeView = $('#home-view');
function drawHome(now) {
  const d = Math.min(2, devicePixelRatio), w = Math.round(homeView.clientWidth * d), h = Math.round(homeView.clientHeight * d);
  if (!w || !h) return;
  if (homeView.width !== w || homeView.height !== h) { homeView.width = w; homeView.height = h; }
  renderScene(homeView.getContext('2d'), w, h, { t: calm ? 1 : now / 1000, home: true });
}

// ค่อย ๆ เลื่อนไปหาจุดยืนใหม่ คนในภาพจะไม่กระตุก
function follow(next) {
  if (!next) { place = null; return; }
  if (!place) { place = next; return; }
  const ease = (a, b) => a + (b - a) * .14;
  place = { x: ease(place.x, next.x), y: ease(place.y, next.y), s: ease(place.s, next.s), box: next.box, feet: next.feet };
  // เห็นแค่ครึ่งตัว: ขอบล่างต้องชิดขอบภาพเสมอ ตัวจะไม่ลอย
  if (!next.feet.length) place.y = Math.max(place.y, 1 - src.height * place.s * view.width / view.height);
}

let artOk = false;
artReady.then(() => { artOk = true; }, () => { visionError = true; });
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (!artOk) return;
  if (page === 'home') return drawHome(now);
  if (page !== 'play' || !stream || video.readyState < 2 || !video.videoWidth) return;
  if (video.currentTime !== lastFrame) {
    lastFrame = video.currentTime;
    grab();
    let seen = { people: [], mask: null };
    try { seen = track(src); } catch (e) { console.error(e); }
    scene = { src, ...seen };
    if (seen.mask) measureLight(src, seen.people);
    follow(seen.people.length && seen.mask ? placePeople(seen.people, src, view.width, view.height) : null);
  }
  if (!scene) return;
  const hit = scene.people.some(handUp);
  if (!counting) charge = Math.max(0, Math.min(1, charge + (hit ? dt / 1.1 : -dt / .6)));
  renderScene(view.getContext('2d'), view.width, view.height, { ...scene, place, joy: charge, t: now / 1000, preview: true, stamp: lastFrame });
  $('#meter').style.transform = `scaleX(${visionReady() ? charge : loadProgress()})`;
  const cue = now < lightTold ? `ความสว่าง ${lightStep() > 0 ? '+' : ''}${lightStep()}` : visionError ? 'โหลดฉากไม่ได้ ตรวจอินเทอร์เน็ตแล้วเปิดหน้านี้ใหม่' : !visionReady() ? `กำลังเปิดประตูถ้ำ ${Math.round(loadProgress() * 100)}%`
    : counting ? 'มองกล้องแล้วยิ้ม' : !scene.people.length ? 'ยืนให้กล้องเห็นตัว' : hit ? 'ค้างมือไว้' : CONFIG.autoShoot ? 'ยกมือค้างไว้เพื่อถ่ายรูป' : 'กดปุ่มเพื่อถ่ายรูป';
  if ($('#cue').textContent !== cue) $('#cue').textContent = cue;
  if (CONFIG.autoShoot && charge >= 1 && !counting) countdown();
}

/* ---------- ถ่ายภาพ ---------- */
$('#shoot').onclick = () => { if (!counting) countdown(); };
async function countdown() {
  const token = counting = performance.now();
  $('#shoot').disabled = true;
  const from = charge;
  for (let n = CONFIG.countdown; n > 0; n--) {
    $('#count').textContent = n;
    for (let i = 1; i <= 20; i++) {
      await new Promise((r) => setTimeout(r, 50));
      if (counting !== token || page !== 'play') return;
      if (n === CONFIG.countdown) charge = Math.max(charge, from + (1 - from) * i / 20);
    }
  }
  $('#count').textContent = '';
  if (!scene) { counting = 0; $('#shoot').disabled = false; return; }
  $('#flash').classList.remove('on'); void $('#flash').offsetWidth; $('#flash').classList.add('on');
  try {
    const blob = await makeCard();
    if (counting !== token) return;
    if (url) URL.revokeObjectURL(url);
    file = new File([blob], `bugabuga-${Date.now()}.jpg`, { type: 'image/jpeg' });
    url = URL.createObjectURL(file);
    $('#photo').src = url; $('#save').href = url; $('#save').download = file.name;
    $('#share').hidden = !navigator.canShare?.({ files: [file] });
    go('result');
  } catch (e) {
    console.error(e); counting = 0; charge = 0; $('#shoot').disabled = false;
    $('#cue').textContent = 'บันทึกภาพไม่สำเร็จ ลองถ่ายอีกครั้ง';
  }
}
$('#share').onclick = async () => {
  try { await navigator.share({ files: [file], title: CONFIG.brand }); }
  catch (e) { if (e.name !== 'AbortError') $('#tip').textContent = 'แชร์ไม่ได้ในเบราว์เซอร์นี้ ลองบันทึกภาพแทน'; }
};

const mirrored = (c) => {
  const o = document.createElement('canvas'); o.width = c.width; o.height = c.height;
  const x = o.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return o;
};
async function makeCard() {
  const wide = view.width > view.height, W = wide ? 1800 : 1200, H = Math.round(W * view.height / view.width);
  // กล้องหน้าแสดงแบบกระจก แต่ภาพที่ได้กลับด้านให้อ่านตัวหนังสือบนเสื้อออก
  let s = { ...scene, place };
  if (facing === 'user') s = { src: mirrored(s.src), mask: s.mask && mirrored(s.mask), people: s.people.map((m) => flip(m, src.width)), place: place && flipPlace(place, src.width) };
  const card = document.createElement('canvas'); card.width = W; card.height = H;
  renderScene(card.getContext('2d'), W, H, { ...s, joy: .35, t: performance.now() / 1000 });
  return new Promise((ok, no) => card.toBlob((b) => b ? ok(b) : no(new Error('toBlob')), 'image/jpeg', .92));
}

$('#start').onclick = () => go('play');
show('home');
if (location.hash && location.hash !== '#/home') location.replace('#/home');
loadVision().catch(() => { visionError = true; });
requestAnimationFrame(frame);
// เก็บไฟล์ใหญ่ไว้ในเครื่อง เปิดครั้งต่อไปไม่ต้องโหลดใหม่
navigator.serviceWorker?.register('./sw.js').catch(() => {});
