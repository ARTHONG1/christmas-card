import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
export const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export const FOV = 40, TAN = Math.tan(FOV * Math.PI / 360);
// 탁자는 z=0, 카드 안의 겨울밤은 z<0에 있다. 나무는 (0, BASE, TZ)에서 자란다
export const TZ = -30, BASE = -3, TALL = 13, CARD = { w: 3, h: 4.2 };
export const girth = h => 4.6 * (1 - h / TALL) + .22;
// 먼 산. 나무에서 70 넘게 떨어진 곳부터 솟고, 드론이 날아오는 앞쪽 골짜기와 달 아래는 낮게 둔다
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
export const peaks = (x, z) => {
  const r = Math.hypot(x, z - TZ), k = smooth(70, 200, r); if (!k) return 0;
  let s = 0, a = .55, X = x * .017 + 3, Y = z * .017 + 8; for (let i = 0; i < 5; i++) { const n = 1 - Math.abs(noise(X, Y) * 2 - 1); s += a * n * n; a *= .46; [X, Y] = [X * 1.7 + Y * 1.1 + 5, Y * 1.7 - X * 1.1 + 2]; }
  return k * lerp(24, 74, smooth(.25, .75, Math.abs(x) / r)) * lerp(1, smooth(34, 110, Math.abs(x)), smooth(-30, 30, z)) * (.12 + s);
};
export const ground = (x, z) => BASE - .15 + (.5 * Math.sin(x * .13 + 1) * Math.sin(z * .11) + .22 * Math.sin(x * .31 + z * .22)) * smooth(3, 14, Math.hypot(x, z - TZ)) + peaks(x, z);
// 마을에서 나무까지 이어지는 등불 길
export const LAMP = { from: -19, gap: 4.6, n: 30, side: 1.75 }, road = z => 5 * Math.sin(z * .05) * smooth(-20, 10, z);
export const ROAD = `float road(float z){ return 5.*sin(z*.05)*smoothstep(-20., 10., z); }`;

// 모든 재질이 함께 쓰는 값
export const U = {
  uTime: { value: 0 }, uFocus: { value: 10 }, uAp: { value: 0 }, uMaxC: { value: 20 }, uPx: { value: 1000 },
  uLit: { value: .6 }, uPeak: { value: 1.5 }, uWave: { value: -2 }, uClip: { value: 0 },
  uAir: { value: 1 }, uRing: { value: new THREE.Vector2(0, 0) }, uCard: { value: 0 }, uMoonR: { value: .034 }, uAur: { value: .4 },
  uHue: { value: Array.from({ length: 4 }, () => new THREE.Vector3(1, .53, .18)) }, uPool: { value: new THREE.Vector3(1, .5, .17) }, // 트리 전구의 네 가지 색, 눈에 번지는 트리 빛
  // 공기의 짙음, 땅에 퍼지는 빛 고리, 카드 아래 빛, 달 크기, 오로라 세기
};

export const NOISE = `
float h11(float p){ p = fract(p*.1031); p *= p+33.33; return fract(p*(p+p)); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h31(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }`;
export const FOG = `uniform float uAir; vec3 night(vec3 c, float d){ float f = 1.-exp(-pow(d*.0125*uAir, 1.7)); return mix(c, vec3(.072,.058,.112), f); }`;
export const LIT = `uniform float uLit, uPeak, uWave; float litAt(float h){ return mix(uLit, uPeak, smoothstep(0., 1.6, uWave-h)) + 1.6*exp(-pow((uWave-h-.8)*1.1, 2.)); }`;

export const HUE = `uniform vec3 uHue[4]; vec3 hueAt(float p){ float k = fract(p*13.7)*4.; return k < 1. ? uHue[0] : k < 2. ? uHue[1] : k < 3. ? uHue[2] : uHue[3]; }`;

export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
export function texture(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// 상자 흐림 세 번. Safari에 없는 ctx.filter 대신 쓴다
function blur(a, w, h, r) {
  const b = new Float32Array(a.length), n = 2 * r + 1;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += a[o + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { b[o + x] = s / n; s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s / n; s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; } }
  }
  return a;
}
const rgb = c => [c >> 16 & 255, c >> 8 & 255, c & 255];

/** 흰색으로 그린 그림을 금박으로 바꾼다. 가장자리가 눌린 듯 도드라지게 높이에서 법선을 구한다 */
export function foil(w, h, draw, { paper = 0x6d0c18, gold = 0xf3c469, press = 2.2, r = 2, alpha = false, grain = 10, art = null } = {}) {
  const [c, g] = canvas(w, h); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = '#fff'; draw(g, w, h);
  const src = g.getImageData(0, 0, w, h).data, m = new Float32Array(w * h), rand = rng(7); for (let i = 0; i < m.length; i++) m[i] = src[i * 4] / 255;
  // art: 금박 밑에 깔리는 색 그림. 종이보다 조금 도드라진다
  let A = null; if (art) { const [, q] = canvas(w, h); art(q, w, h); A = q.getImageData(0, 0, w, h).data; }
  const H = blur(A ? m.map((k, i) => Math.max(k, A[i * 4 + 3] / 255 * .5)) : m.slice(), w, h, r), P = rgb(paper), G = rgb(gold), under = (p, j) => A ? lerp(P[j], A[p + j], A[p + 3] / 255) : P[j];
  const make = fn => { const [k, x] = canvas(w, h), im = x.createImageData(w, h); fn(im.data); x.putImageData(im, 0, 0); return k; };
  const tooth = new Float32Array(w * h); for (let i = 0; i < tooth.length; i++) tooth[i] = rand(); if (!alpha) blur(tooth, w, h, 1);
  const color = make(d => { for (let i = 0, p = 0; i < m.length; i++, p += 4) { const k = m[i], n = (tooth[i] - .5) * grain * (1 - k); d[p] = lerp(under(p, 0), G[0], k) + n; d[p + 1] = lerp(under(p, 1), G[1], k) + n; d[p + 2] = lerp(under(p, 2), G[2], k) + n; d[p + 3] = alpha ? k * 255 : 255; } });
  const orm = make(d => { for (let i = 0, p = 0; i < m.length; i++, p += 4) { d[p] = 255; d[p + 1] = lerp(188, 66 + tooth[i] * 16, m[i]); d[p + 2] = m[i] * 255; d[p + 3] = 255; } });
  const normal = make(d => { for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const at = (X, Y) => { const q = clamp(Y, 0, h - 1) * w + clamp(X, 0, w - 1); return H[q] * press + tooth[q] * .16; };
    const a = at(x - 1, y) - at(x + 1, y), b = at(x, y + 1) - at(x, y - 1), l = 1 / Math.hypot(a, b, 1), p = i * 4; d[p] = (a * l * .5 + .5) * 255; d[p + 1] = (b * l * .5 + .5) * 255; d[p + 2] = (l * .5 + .5) * 255; d[p + 3] = 255;
  } });
  const map = texture(color), rough = texture(orm, false), nrm = texture(normal, false);
  return { map, roughnessMap: rough, metalnessMap: rough, normalMap: nrm, metalness: 1, roughness: 1 };
}

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), only = new THREE.Scene(); quad.frustumCulled = false; only.add(quad);
export const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
export function pass(renderer, material, target) { quad.material = material; renderer.setRenderTarget(target); renderer.render(only, flat); }
/** 무늬를 GPU에서 한 번만 그려 텍스처로 굳힌다 */
export function bake(renderer, size, body) {
  const t = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, depthBuffer: false, anisotropy: 8 });
  const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: `varying vec2 vUv;${NOISE}${body}`, depthTest: false, depthWrite: false }); pass(renderer, m, t); renderer.setRenderTarget(null); m.dispose(); return t.texture;
}
