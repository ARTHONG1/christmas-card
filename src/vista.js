import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lerp, U, NOISE, FOG, TZ, LAMP, road, ground, peaks } from './util.js';
import { MOON, HOME, fir, grove } from './world.js';
import { bulbs } from './pine.js';
import { strands, phase, PARTY } from './props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), v = value => ({ value });
// 드론이 도는 원 안과 카드가 뜨는 앞마당은 비워 둔다
const open = (x, z) => Math.hypot(x, z - TZ) < 26 || (z > TZ && z < 30 && Math.abs(x) < 11 + (z - TZ) * .06);

// 눈 덮인 작은 집. aT: 0 벽, 1 눈, 2 불 켜진 창, 3 문
function house() {
  const part = (g, t, x = 0, y = 0, z = 0, rx = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.rotateX(rx); g.translate(x, y, z); g.setAttribute('aT', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(t), 1)); return g; }, box = (...a) => new THREE.BoxGeometry(...a);
  const gable = new THREE.Shape(); gable.moveTo(-1.3, 0); gable.lineTo(1.3, 0); gable.lineTo(0, 1.25); const tri = new THREE.ExtrudeGeometry(gable, { depth: 3, bevelEnabled: false }); tri.rotateY(Math.PI / 2); tri.translate(-1.5, 2, 0);
  const list = [part(box(3, 2.4, 2.6), 0, 0, .8), part(tri, 0), part(box(3.7, .3, 2.05), 1, 0, 2.62, .74, .765), part(box(3.7, .3, 2.05), 1, 0, 2.62, -.74, -.765), part(box(.42, 1.1, .42), 0, .8, 3.2, -.4), part(box(.54, .16, .54), 1, .8, 3.8, -.4), part(box(.6, 1.15, .06), 3, 0, .6, 1.32)];
  for (const s of [-1, 1]) for (const x of [-.92, .92]) list.push(part(box(.58, .62, .06), 2, x, 1.15, s * 1.32)); for (const s of [-1, 1]) list.push(part(box(.06, .6, .6), 2, s * 1.52, 1.15, 0), part(box(.06, .42, .42), 2, s * 1.52, 2.45, 0));
  return mergeGeometries(list);
}
function village(r) {
  const at = []; for (let i = 0; i < 900 && at.length < 46; i++) { const near = at.length < 34, z = near ? lerp(26, 118, r()) : lerp(TZ - 34, 22, r()), x = (near ? road(z) : 0) + (r() < .5 ? -1 : 1) * lerp(near ? 6.2 : 24, near ? 30 : 46, r() ** 1.4); if (open(x, z) || at.some(q => Math.hypot(q[0] - x, q[1] - z) < 6.4) || Math.hypot(x - HOME.x, z - HOME.z) < 12 || peaks(x, z) > 5) continue; at.push([x, z, lerp(.85, 1.3, r()), Math.atan2(road(z) - x, 3) * .55 + (r() - .5) * .5]); }
  const m = new THREE.InstancedMesh(house(), new THREE.ShaderMaterial({ uniforms: { uAir: U.uAir, uTime: U.uTime, uMoon: v(MOON) }, vertexShader: 'attribute float aT; varying float vT, vD, vR; varying vec3 vN, vP; void main(){ vec4 e = modelViewMatrix*instanceMatrix*vec4(position,1.); vT = aT; vP = position; vN = normalize(mat3(instanceMatrix)*normal); vD = -e.z; vR = fract(instanceMatrix[3].x*3.7); gl_Position = projectionMatrix*e; }', fragmentShader: `varying float vT, vD, vR; varying vec3 vN, vP; uniform float uTime; uniform vec3 uMoon; ${NOISE}${FOG} void main(){ vec3 N = normalize(vN); float k = .5+.5*dot(N, normalize(vec3(uMoon.x,.7,-.5))); vec3 light = vec3(.080,.078,.135)+vec3(.32,.33,.48)*k*k;
  vec3 c = vT < .5 ? vec3(.30,.17,.10)*light*(.75+.25*step(.12, fract(vP.y*3.4))) + vec3(1.,.45,.13)*.05*smoothstep(2.6,.4,vP.y) : vT < 1.5 ? vec3(.8,.87,.98)*light + vec3(1.,.5,.16)*.04 : vT < 2.5 ? vec3(3.7,1.72,.5)*(.8+.35*vR)*(.94+.06*sin(uTime*3.+vR*40.)) : vec3(.34,.05,.04)*(light+.1);
  if(vT > 1.5 && vT < 2.5 && abs(N.y) > .5) c *= .1; gl_FragColor = vec4(night(c, vD), 1.); }` }), at.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); at.forEach(([x, z, s, a], i) => m.setMatrixAt(i, M.compose(V(x, ground(x, z) - .1, z), Q.setFromAxisAngle(V(0, 1, 0), a), V(s, s, s)))); m.frustumCulled = false;
  // 처마마다 늘어진 색전구
  const eave = [], P = V(); at.forEach((_, i) => { m.getMatrixAt(i, M); for (const s of [-1, 1]) for (let j = 0; j < 9; j++) eave.push({ p: P.set(lerp(-1.8, 1.8, j / 8), 1.84 - .06 * (j % 2), s * 1.52).applyMatrix4(M).clone(), ph: phase((i + j) % 4, i + j * 3) }); }); m.add(bulbs(eave, { size: .07, base: 1000, power: 1, hue: PARTY })); return { m, at };
}

function lanterns() {
  const parts = [[.09, 1.15, .09, .57], [.3, .05, .3, 1.16], [.34, .1, .34, 1.52]].map(([w, h, d, y]) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, y, 0); return g; }), at = [];
  for (let i = 0; i < LAMP.n; i++) { const z = LAMP.from + i * LAMP.gap; if (Math.abs(z) < 5) continue; for (const s of [-1, 1]) at.push(V(road(z) + s * LAMP.side, ground(road(z) + s * LAMP.side, z), z)); }
  const m = new THREE.InstancedMesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ color: new THREE.Color(.018, .014, .014) }), at.length), M = new THREE.Matrix4(); at.forEach((p, i) => m.setMatrixAt(i, M.makeTranslation(p.x, p.y, p.z))); m.frustumCulled = false;
  return { m, glow: bulbs(at.map((p, i) => ({ p: p.clone().setY(p.y + 1.34), ph: (i * .37) % 1 })), { size: .085, base: 1000, power: 1.2, hue: v(Array.from({ length: 4 }, () => V(1, .5, .16))) }) }; // base를 높게 두면 나무 전구의 물결과 상관없이 늘 켜져 있다
}

// 집과 등 둘레에 부옇게 번지는 빛
function halos(at) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap(([x, z, s]) => [x, ground(x, z) + 1.5 * s, z]), 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, uniforms: { uPx: U.uPx, uAir: U.uAir }, vertexShader: 'uniform float uPx, uAir; varying float k; void main(){ vec4 e = viewMatrix*vec4(position,1.); float d = -e.z; e.z += 1.6; k = smoothstep(3.,12.,d)*exp(-d*.011*uAir); gl_PointSize = min(9.*uPx/d, 700.); gl_Position = projectionMatrix*e; }', fragmentShader: 'varying float k; void main(){ float r = length(gl_PointCoord*2.-1.); gl_FragColor = vec4(vec3(1.,.5,.17)*(exp(-r*r*7.)*.26)*k*step(r,1.), 1.); }' })); m.frustumCulled = false; return m;
}

// 카드 둘레를 도는 금빛 가루
function halo(n) {
  const r = rng(61), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([r(), r(), r(), r()], i * 4); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4));
  const u = { uTime: U.uTime, uPx: U.uPx, uShow: v(0), uAt: v(V(0, 0, 0)) }, m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: `attribute vec4 aR; uniform float uTime, uPx, uShow; uniform vec3 uAt; varying float k; void main(){ float two = step(.5, aR.w), a = aR.x*6.2832+uTime*(.34+.12*two)*(two > .5 ? 1. : -1.), R = 2.35+.5*aR.y*aR.y+.35*two; vec3 p = vec3(cos(a)*R, sin(a)*mix(.95,-1.25,two)+(aR.z-.5)*.5*(.4+aR.y), sin(a)*R*.62); p += .1*sin(uTime*vec3(.9,1.1,.7)+aR.xyz*40.); vec4 e = viewMatrix*vec4(uAt+p*mix(2.2,1.,smoothstep(0.,1.,uShow)),1.); float t = pow(.5+.5*sin(uTime*(1.6+aR.z*3.)+aR.w*90.), 4.), head = pow(fract(aR.x*2.+aR.w), 2.); k = uShow*(.10+1.1*t)*(.35+.65*head); gl_PointSize = clamp((.012+.03*aR.z*aR.z)*uPx/-e.z*2.4, 1.6, 40.); gl_Position = projectionMatrix*e; }`, fragmentShader: 'varying float k; void main(){ float r = length(gl_PointCoord*2.-1.); gl_FragColor = vec4(vec3(1.,.72,.32)*(exp(-r*r*5.)+exp(-r*r*40.)*2.4)*k*1.5*step(r,1.), 1.); }' })); m.frustumCulled = false; return { m, show: u.uShow, at: u.uAt.value };
}

/** 하늘에서 내려다보는 풍경: 넓은 숲, 마을, 등불 길 */
export function makeVista(rich) {
  const G = new THREE.Group(), r = rng(88), { m, at } = village(r), lamp = lanterns(), wood = [], cell = new Map(), key = (x, z) => `${Math.floor(x / 3)},${Math.floor(z / 3)}`;
  for (let i = 0, most = rich ? 1900 : 1100; i < 14000 && wood.length < most; i++) {
    const wide = r() < .45, z = lerp(-190, 142, r()), x = wide ? (r() - .5) * 330 : road(z) + (r() < .5 ? -1 : 1) * lerp(6.5, 74, r() ** 1.25);
    if (open(x, z) || (Math.abs(x) < 55 && z > TZ - 62 && z < TZ + 9) || Math.abs(x - road(z)) < 6.5 || peaks(x, z) > 30 * (.5 + r()) || cell.has(key(x, z)) || at.some(q => Math.hypot(q[0] - x, q[1] - z) < 4.3)) continue;
    cell.set(key(x, z), 1); wood.push([x, z, lerp(4.6, 10.5, r()), r() * 6]);
  }
  const lit = wood.filter(([x, z]) => z > -14 && z < 122 && Math.abs(x - road(z)) < 20).filter((_, i) => i % 4 === 0).slice(0, 56); G.add(strands(lit, rich ? 22 : 16, 1.05)); // 길가의 불 켜진 전나무
  const h = halo(rich ? 620 : 380); G.add(grove(fir(6, 14), wood), m, halos(at), lamp.m, lamp.glow, h.m); return { group: G, halo: h, wood, at };
}
