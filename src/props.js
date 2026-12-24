import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, lerp, U, TZ, BASE, ground, canvas, texture } from './util.js';
import { bulbs } from './pine.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), v = value => ({ value }), TAU = Math.PI * 2;
const hues = (...c) => v(c.map(q => V(...q)));
export const PARTY = hues([1, .52, .17], [1, .10, .06], [.16, .80, .24], [1, .70, .30]); // 금빛, 빨강, 초록, 촛불빛
/** 전구 색 넷 중 k번째가 나오는 위상. n은 깜빡임을 어긋나게 한다 */
export const phase = (k, n) => ((n % 12) + (k + .5) / 4) / 13.7;

/** 같은 재질끼리 한 덩어리로 합쳐 그리는 횟수를 줄인다 */
function kit() {
  const bins = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  return {
    add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute('uv'); g.applyMatrix4(M.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), V(sx, sy, sz))); if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(g); return this; },
    done() { const G = new THREE.Group(); for (const [m, list] of bins) G.add(new THREE.Mesh(mergeGeometries(list), m)); return G; },
  };
}
const ball = (r, n = 24) => new THREE.SphereGeometry(r, n, Math.round(n * .7)), tube = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n), box = (w, h, d, r = .03) => new RoundedBoxGeometry(w, h, d, 3, r), hoop = (r, t, n = 28) => new THREE.TorusGeometry(r, t, 10, n);
const bend = (pts, r, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 8);
const sit = (g, x, z, a = 0, up = 0) => { g.position.set(x, ground(x, z) + up, z); g.rotation.y = a; return g; };

function paints(env) {
  const std = o => new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: .6, ...o });
  return {
    snow: std({ color: 0xbdb7bf, roughness: .95, envMapIntensity: .3 }), red: std({ color: 0xa80f1c, roughness: .34, metalness: .2 }), wool: std({ color: 0xa31220, roughness: .95, envMapIntensity: .3 }), green: std({ color: 0x0f5a35, roughness: .36, metalness: .2 }),
    gold: std({ color: 0xe9b355, roughness: .28, metalness: 1, envMapIntensity: 1.1 }), cream: std({ color: 0xc9b48e, roughness: .5 }), wood: std({ color: 0x5a3218, roughness: .85, envMapIntensity: .3 }), coal: std({ color: 0x0d0b0d, roughness: .5 }), carrot: std({ color: 0xd9601a, roughness: .7 }), blush: std({ color: 0xc25a58, roughness: .95, envMapIntensity: .3 }), sack: std({ color: 0x7a5230, roughness: 1, envMapIntensity: .3 }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 1.75, .55) }),
  };
}
const bow = (k, m, x, y, z, s = 1) => { for (const q of [-1, 1]) k.add(m, hoop(.13, .036), x + q * .13 * s, y + .03 * s, z, .1, 0, q * .42, 1.15 * s, .72 * s, 1.5 * s).add(m, box(.07, .3, .025, .01), x + q * .07 * s, y - .16 * s, z, 0, 0, q * .32, s); return k.add(m, ball(.055, 12), x, y, z + .02 * s, 0, 0, 0, s); };
const parcel = (k, paper, silk, x, y, z, w, h, d, a = 0) => { k.add(paper, box(w, h, d), x, y + h / 2, z, 0, a, 0).add(silk, box(w * .16, h + .02, d + .02, .008), x, y + h / 2, z, 0, a, 0).add(silk, box(w + .02, h + .02, d * .16, .008), x, y + h / 2, z, 0, a, 0); for (const q of [-1, 1]) k.add(silk, hoop(.08, .022, 18), x + q * .075, y + h + .05, z, .2, a, q * .45, 1.1, .75, 1.4); };

// 목도리를 두른 눈사람. 산타 모자를 쓰고 트리 앞에 서 있다
function snowman(p) {
  const k = kit(); k.add(p.snow, ball(.82, 36), 0, .66, 0, 0, 0, 0, 1, .92, 1).add(p.snow, ball(.6, 32), 0, 1.62, 0, 0, 0, 0, 1, .95, 1).add(p.snow, ball(.46, 32), 0, 2.36, 0);
  for (const s of [-1, 1]) k.add(p.coal, ball(.052, 14), s * .155, 2.46, .415).add(p.blush, ball(.085, 14), s * .265, 2.31, .345, 0, s * .6, 0, 1, .72, .3).add(p.wood, bend([V(s * .5, 1.75, 0), V(s * .86, 1.98, .08), V(s * 1.18, 2.02, .16)], .034), 0, 0, 0).add(p.wool, ball(.13, 18), s * 1.22, 2.06, .17).add(p.wool, ball(.055, 12), s * 1.13, 2.14, .2);
  k.add(p.carrot, new THREE.ConeGeometry(.062, .36, 14), 0, 2.35, .6, Math.PI / 2 + .06, 0, 0); for (let i = 0; i < 6; i++) { const a = lerp(-.62, .62, i / 5); k.add(p.coal, ball(.024, 10), Math.sin(a) * .25, 2.29 - Math.cos(a) * .13, .415); } for (const y of [1.42, 1.64, 1.86]) k.add(p.coal, ball(.045, 12), 0, y, .585 - Math.abs(y - 1.64) * .12);
  k.add(p.wool, hoop(.4, .105, 36), 0, 2.0, 0, Math.PI / 2, 0, 0).add(p.wool, box(.21, .66, .09, .04), .22, 1.68, .56, -.1, .2, .1).add(p.cream, box(.215, .07, .1, .02), .24, 1.5, .585, -.1, .2, .1).add(p.cream, box(.215, .07, .1, .02), .22, 1.68, .57, -.1, .2, .1);
  k.add(p.snow, hoop(.36, .1, 32), 0, 2.68, 0, Math.PI / 2 - .1, 0, 0).add(p.wool, new THREE.LatheGeometry([[.37, 0], [.33, .2], [.22, .45], [.1, .66], [.02, .76]].map(q => new THREE.Vector2(...q)), 28), 0, 2.68, 0, -.06, 0, -.14).add(p.wool, bend([V(.08, 3.36, 0), V(.26, 3.42, .02), V(.42, 3.2, .05)], .055), 0, 0, 0).add(p.snow, ball(.12, 18), .45, 3.1, .06);
  return k.done();
}

// 선물을 가득 실은 나무 썰매
function sleigh(p) {
  const k = kit(); for (const z of [-.42, .42]) { k.add(p.gold, bend([V(-1.15, .1, z), V(-.4, .05, z), V(.7, .05, z), V(1.2, .16, z), V(1.42, .48, z), V(1.26, .74, z), V(1.06, .66, z)], .04, 40)); for (const x of [-.75, .1, .8]) k.add(p.wood, tube(.032, .032, .4, 10), x, .26, z); }
  for (let i = 0; i < 4; i++) k.add(p.red, box(2.1, .06, .22, .02), 0, .48, -.39 + i * .26); k.add(p.gold, tube(.03, .03, .9, 10), 1.26, .74, 0, Math.PI / 2);
  k.add(p.sack, ball(.5, 26), -.55, .93, 0, 0, 0, 0, 1, .95, .85).add(p.sack, new THREE.ConeGeometry(.3, .42, 20), -.55, 1.42, 0, Math.PI, 0, 0).add(p.gold, hoop(.17, .03, 24), -.55, 1.33, 0, Math.PI / 2); parcel(k, p.green, p.gold, .3, .51, -.12, .62, .5, .56, .2); parcel(k, p.cream, p.red, .82, .51, .16, .42, .32, .42, -.3); parcel(k, p.red, p.gold, .3, 1.01, -.08, .4, .3, .38, -.35); return k.done();
}

// 트리 둘레를 도는 장난감 기차
export const RAIL = 8.4, PACE = .1; const onRail = a => { const x = Math.sin(a) * RAIL, z = TZ + Math.cos(a) * RAIL; return V(x, ground(x, z) + .09, z); };
function train(p) {
  const G = new THREE.Group(), cars = [], ring = r => { const c = Array.from({ length: 120 }, (_, i) => { const a = i / 120 * TAU, q = onRail(a); return V(Math.sin(a) * r, q.y, TZ + Math.cos(a) * r); }); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c, true), 360, .024, 6, true); };
  const bed = kit(); bed.add(p.gold, ring(RAIL - .2)).add(p.gold, ring(RAIL + .2)); G.add(bed.done());
  const n = 104, ties = new THREE.InstancedMesh(box(.13, .05, .66, .015), p.wood, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(); for (let i = 0; i < n; i++) { const a = i / n * TAU, q = onRail(a); q.y -= .045; ties.setMatrixAt(i, M.compose(q, Q.setFromAxisAngle(V(0, 1, 0), a), V(1, 1, 1))); } ties.frustumCulled = false; G.add(ties);
  const wheels = (k, xs, r) => { for (const x of xs) for (const s of [-1, 1]) k.add(p.gold, hoop(r, .026, 22), x, r + .02, s * .235).add(p.coal, tube(r, r, .04, 22), x, r + .02, s * .225, Math.PI / 2); };
  { const k = kit(); wheels(k, [-.42, -.02], .17); wheels(k, [.34, .58], .11); k.add(p.coal, box(1.42, .09, .44), .04, .3, 0).add(p.red, tube(.23, .23, .86, 28), .24, .6, 0, 0, 0, Math.PI / 2).add(p.gold, tube(.235, .235, .05, 28), .68, .6, 0, 0, 0, Math.PI / 2).add(p.gold, hoop(.235, .02), .36, .6, 0, 0, Math.PI / 2).add(p.gold, hoop(.235, .02), .04, .6, 0, 0, Math.PI / 2).add(p.green, box(.5, .74, .52), -.4, .7, 0).add(p.red, box(.64, .07, .64), -.4, 1.1, 0).add(p.snow, box(.6, .06, .6), -.4, 1.15, 0).add(p.coal, tube(.1, .065, .3, 20), .5, .93, 0).add(p.gold, hoop(.1, .02), .5, 1.08, 0, Math.PI / 2).add(p.gold, ball(.09, 18), .18, .84, 0).add(p.gold, new THREE.ConeGeometry(.24, .2, 4), .78, .2, 0, 0, Math.PI / 4, -Math.PI / 2, 1, .8, 1); for (const s of [-1, 1]) k.add(p.glow, box(.24, .24, .02, .01), -.4, .84, s * .262); k.add(p.glow, tube(.065, .065, .04, 16), .72, .74, 0, 0, 0, Math.PI / 2);
    // 앞머리의 작은 리스
    k.add(p.green, hoop(.15, .045), .72, .56, 0, 0, Math.PI / 2); for (let i = 0; i < 7; i++) k.add(p.red, ball(.026, 10), .765, .56 + Math.sin(i / 7 * TAU) * .15, Math.cos(i / 7 * TAU) * .15); const g = k.done(); g.add(bulbs([{ p: V(.78, .74, 0), ph: phase(0, 2) }], { size: .07, base: 1000, power: 1.2, hue: PARTY })); cars.push(g); }
  for (const [body, trim, load] of [[p.green, p.gold, 0], [p.red, p.gold, 1], [p.cream, p.red, 2]]) {
    const k = kit(); wheels(k, [-.34, .34], .13); k.add(p.coal, box(1.1, .07, .4), 0, .28, 0).add(body, box(1.02, .34, .54, .05), 0, .48, 0).add(trim, box(1.06, .045, .58, .015), 0, .65, 0).add(p.coal, box(.3, .04, .07), .64, .27, 0);
    if (load === 0) { parcel(k, p.red, p.gold, -.24, .62, 0, .38, .36, .4, .15); parcel(k, p.cream, p.red, .24, .62, .02, .36, .26, .36, -.2); }
    if (load === 1) { for (const [y, r] of [[.72, .27], [.92, .21], [1.1, .14]]) k.add(p.green, new THREE.ConeGeometry(r, .3, 18), 0, y + .1, 0); k.add(p.gold, ball(.05, 12), 0, 1.38, 0); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = i / 9; k.add(i % 2 ? p.gold : p.red, ball(.034, 10), Math.sin(a) * lerp(.25, .09, q), .74 + q * .44, Math.cos(a) * lerp(.25, .09, q)); } }
    if (load === 2) { k.add(p.sack, ball(.27, 22), -.16, .82, 0, 0, 0, 0, 1.1, 1, .9).add(p.gold, hoop(.09, .02), -.16, 1.05, 0, Math.PI / 2).add(p.sack, new THREE.ConeGeometry(.15, .2, 16), -.16, 1.11, 0, Math.PI); parcel(k, p.green, p.gold, .3, .62, 0, .3, .3, .34, .1); }
    cars.push(k.done());
  }
  cars.forEach(c => { c.rotation.order = 'YXZ'; G.add(c); });
  // 굴뚝에서 피어올라 뒤로 흩어지는 김
  const N = 26, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aI', new THREE.Float32BufferAttribute(Array.from({ length: N }, (_, i) => i / N), 1));
  const u = { uTime: U.uTime, uPx: U.uPx, uA: v(0), uY: v(0) }, steam = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: `attribute float aI; uniform float uTime, uPx, uA, uY; varying float k; void main(){ k = fract(uTime*.26+aI); float a = uA+${(.5 / RAIL).toFixed(4)}-k*3.8*${PACE.toFixed(3)}, R = ${RAIL.toFixed(1)}+sin(aI*40.+k*3.)*.16*k; vec4 e = viewMatrix*vec4(sin(a)*R, uY+1.12+k*1.5, ${TZ.toFixed(1)}+cos(a)*R, 1.); gl_PointSize = min((.09+.42*k)*2.*uPx/-e.z, 220.); gl_Position = projectionMatrix*e; }`, fragmentShader: 'varying float k; void main(){ float r = length(gl_PointCoord*2.-1.); gl_FragColor = vec4(vec3(.62,.50,.47), .20*exp(-r*r*3.)*smoothstep(1.,.6,r)*smoothstep(0.,.08,k)*pow(1.-k, 1.4)); }' })); steam.frustumCulled = false; G.add(steam);
  const step = t => { const a0 = .35 + t * PACE; u.uA.value = a0; cars.forEach((c, i) => { const a = a0 - i * 1.27 / RAIL, q = onRail(a), e = .05; c.position.copy(q); c.rotation.set(0, a, Math.atan2(onRail(a + e).y - onRail(a - e).y, 2 * e * RAIL)); if (!i) u.uY.value = q.y; }); };
  step(0); return { G, step };
}

// 뒤뜰을 빙 두른 줄전구. 트리 앞은 비워 둔다
function garland(p) {
  const k = kit(), at = [], from = .95, n = 9, R = 10.4, tops = Array.from({ length: n }, (_, i) => { const a = from + (TAU - from * 2) * i / (n - 1), x = Math.sin(a) * R, z = TZ + Math.cos(a) * R, y = ground(x, z); k.add(p.wood, tube(.06, .085, 3.7, 12), x, y + 1.85, z).add(p.snow, ball(.13, 14), x, y + 3.72, z, 0, 0, 0, 1, .6, 1); bow(k, p.red, x - Math.sin(a) * .1, y + 3.3, z - Math.cos(a) * .1, 1.1); return V(x, y + 3.5, z); });
  for (let i = 1; i < n; i++) { const a = tops[i - 1], b = tops[i], sag = q => a.clone().lerp(b, q).add(V(0, -.95 * 4 * q * (1 - q), 0)); k.add(p.coal, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 11 }, (_, j) => sag(j / 10))), 24, .014, 5)); for (let j = 1; j < 15; j++) at.push({ p: sag(j / 15).add(V(0, -.09, 0)), ph: phase((i * 14 + j) % 4, i * 5 + j * 3) }); }
  const G = k.done(); G.add(bulbs(at, { size: .066, base: 1000, power: 1.1, hue: PARTY })); return G;
}

// 등불 길 어귀의 지팡이 사탕
function canes(p) {
  const [c, g] = canvas(64, 64); g.fillStyle = '#d8cfc6'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#b0101f'; for (const o of [-64, 0, 64]) { g.beginPath(); g.moveTo(o, 0); g.lineTo(o + 30, 0); g.lineTo(o + 94, 64); g.lineTo(o + 64, 64); g.fill(); } const map = texture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(9, 1);
  const pts = [V(0, 0, 0), V(0, .8, 0), V(0, 1.6, 0)]; for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI * 1.08; pts.push(V(.36 - Math.cos(a) * .36, 1.6 + Math.sin(a) * .4, 0)); } const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 70, .1, 14), m = new THREE.MeshStandardMaterial({ map, roughness: .22, envMap: p.red.envMap, envMapIntensity: .8 }), k = kit(), G = new THREE.Group();
  for (const z of [-17.2, -12.4]) for (const s of [-1, 1]) { const o = new THREE.Mesh(geo, m), x = s * 2.35; sit(o, x, z, s > 0 ? Math.PI : 0, -.08); G.add(o); bow(k, p.green, x, ground(x, z) + 1.12, z + .13, 1.15); } G.add(k.done()); return G;
}

/** 전나무 몇 그루에 꼬마전구를 감는다. list: [x, z, 키, 각도] */
export function strands(list, n, power = 1) {
  const r = rng(73), at = []; list.forEach(([x, z, s], i) => { const one = [0, 3, 1, 0, 2][i % 5], y = ground(x, z) - .3; for (let j = 0; j < n; j++) { const k = (j + r() * .7) / n, a = k * 21 + i, q = lerp(.31, .035, k) * 1.12 * s; at.push({ p: V(x + Math.sin(a) * q, y + lerp(.13, .94, k) * s, z + Math.cos(a) * q), ph: phase(one, i + j * 5) }); } }); return bulbs(at, { size: .055, base: 1000, power, hue: PARTY });
}

export function makeProps(env) {
  const G = new THREE.Group(), p = paints(env), t = train(p); G.add(t.G, garland(p), canes(p), sit(snowman(p), 5.3, TZ + 9.3, -.32, -.1), sit(sleigh(p), -5.4, TZ + 9.2, -.42, -.03)); return { G, step: t.step };
}
