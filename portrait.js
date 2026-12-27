// แต่งแสงและสีผิวของคนในภาพสด: วัดแสงที่ใบหน้า > ยกความสว่าง > ผิวเนียนนุ่ม > สีสดใส
import { CONFIG } from './config.js?v=261227171713';

export const STEPS = 4;
let step = 0;
try { step = Math.max(-STEPS, Math.min(STEPS, Math.round(+localStorage.getItem('light')) || 0)); } catch { /* โหมดส่วนตัว */ }
export const lightStep = () => step;
export function changeLight(by) {
  step = Math.max(-STEPS, Math.min(STEPS, step + by));
  try { localStorage.setItem('light', step); } catch { /* โหมดส่วนตัว */ }
  return step;
}

/* ---------- วัดแสง ---------- */
const meter = document.createElement('canvas'); meter.width = meter.height = 16;
const mctx = meter.getContext('2d', { willReadFrequently: true });
let auto = 2, radius = 4, measured = 0;
export function measureLight(src, people) {
  const now = performance.now(), first = !measured;
  if (!people.length || now - measured < 200) return;
  measured = now;
  // อ่านเฉพาะใบหน้า ห้องสว่างด้านหลังหรือเสื้อดำจึงไม่หลอกเครื่องวัด
  const levels = people.map((m) => {
    const r = m.head * .42;
    mctx.globalCompositeOperation = 'copy';
    mctx.drawImage(src, m.center.x - r, m.center.y - r, r * 2, r * 2, 0, 0, 16, 16);
    const d = mctx.getImageData(0, 0, 16, 16).data;
    let sum = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { sum += (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255; n++; }
    return n ? sum / n : .4;
  });
  const level = Math.max(.03, Math.min(.9, levels.reduce((a, b) => a + b) / levels.length));
  const want = Math.max(1.2, Math.min(CONFIG.maxLight, Math.log(1 - CONFIG.faceLight) / Math.log(1 - level)));
  auto += (want - auto) * (first ? 1 : .4);
  radius = Math.max(1.5, people.reduce((a, m) => a + m.head, 0) / people.length * .035);
}
const gain = () => Math.max(.6, auto * 1.25 ** step);

/* ---------- แต่งภาพ ---------- */
const VERT = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D m; uniform vec2 px; uniform float gain, soft, vivid;
float luma(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
// ช่วงสีผิวกว้าง ครอบคลุมทุกโทนผิว วัดจากสีไม่ใช่ความสว่าง
float skin(vec3 c){
  float y=max(luma(c),.02), r=(c.r-y)/y, b=(c.b-y)/y;
  return smoothstep(.02,.12,r)*(1.-smoothstep(.75,1.1,r))*(1.-smoothstep(-.06,.06,b))*smoothstep(-.95,-.75,b);
}
void main(){
  vec3 c=texture(m,uv).rgb, sum=c; float n=1., y0=luma(c), k=.035+.09*y0;
  for(int i=0;i<14;i++){
    float a=float(i)*2.39996, d=sqrt((float(i)+.5)/14.);
    vec3 q=texture(m,uv+vec2(cos(a),sin(a))*d*px).rgb;
    float e=(luma(q)-y0)/k, w=exp(-e*e); sum+=q*w; n+=w;
  }
  float s=skin(sum/n);
  c=mix(c,sum/n,soft*mix(.3,1.,s));
  float y=max(luma(c),.004), Y=1.-pow(1.-min(y,.995),gain);
  vec3 curve=1.-pow(1.-min(c,vec3(.995)),vec3(gain));
  c=mix(curve,min(c*Y/y,vec3(1.)),.55);
  float g=luma(c);
  c=mix(vec3(g),c,vivid);                          // สีสดขึ้น
  c=mix(c,c*vec3(1.035,1.,.965)+vec3(.012,.004,.0),s); // ผิวอมชมพูอุ่น ไม่ซีด
  c=clamp(c,0.,1.);
  c=mix(c,c*c*(3.-2.*c),.16);                      // คอนทราสต์นิดเดียว ภาพไม่แบน
  o=vec4(clamp(c,0.,1.),1.);
}`;
const out = document.createElement('canvas');
let gpu = null, broken = false;
function setup() {
  const gl = out.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl) throw new Error('webgl2');
  const prog = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const sh = gl.createShader(type); gl.shaderSource(sh, code); gl.compileShader(sh); gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray());
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
  for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  return { gl, at: (n) => gl.getUniformLocation(prog, n) };
}
out.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gpu = null; broken = true; });
out.addEventListener('webglcontextrestored', () => { broken = false; });

// วาดภาพคนที่แต่งแล้วลงใน ctx เต็มผืน
export function paintPortrait(ctx, src) {
  const g = gain(), W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'copy';
  if (!broken) {
    try {
      gpu ||= setup();
      const { gl, at } = gpu, w = W, h = H;
      if (out.width !== w || out.height !== h) { out.width = w; out.height = h; }
      gl.viewport(0, 0, w, h);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.uniform2f(at('px'), radius / src.width, radius / src.height);
      gl.uniform1f(at('gain'), g); gl.uniform1f(at('soft'), CONFIG.smoothSkin); gl.uniform1f(at('vivid'), CONFIG.vivid);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (gl.isContextLost()) throw new Error('context lost');
      ctx.drawImage(out, 0, 0);
      return;
    } catch (e) { console.warn(e); broken = true; }
  }
  // เครื่องที่ใช้ GPU ไม่ได้: เพิ่มแสงแบบ screen แทน
  ctx.drawImage(src, 0, 0, W, H);
  ctx.globalCompositeOperation = 'screen';
  for (let k = g - 1; k > .01; k -= 1) { ctx.globalAlpha = Math.min(1, k); ctx.drawImage(src, 0, 0, W, H); }
  ctx.globalAlpha = 1;
}
