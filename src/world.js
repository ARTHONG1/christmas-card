import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, lerp, U, NOISE, FOG, LIT, TZ, BASE, TALL, LAMP, ROAD, girth, ground, canvas, texture, foil } from './util.js';
import { pines, bulbs } from './pine.js';
import { makeProps, strands, phase, PARTY } from './props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), v = value => ({ value });
export const MOON = V(.112, .205, -1).normalize();
// 다섯 방울의 [나무 위 높이, 각도]. 위에서 아래로 지그재그로 내려온다
export const BALLS = [[9.3, -.42], [7.55, .4], [5.9, -.3], [4.3, .46], [2.75, -.12]].map(([h, a]) => { const r = girth(h) + .62; return { h, a, r, y: BASE + h, p: V(Math.sin(a) * r, BASE + h, TZ + Math.cos(a) * r) }; });

// 사진관 조명판. 금박과 유리에 또렷한 빛줄기를 만든다
function panels(k = 1) {
  const G = new THREE.Group(); for (const [w, h, c, p] of [[9, 13, [7, 4.9, 3], [-13, 11, 11]], [3, 15, [2.2, 3, 5], [16, 5, 4]], [16, 3, [3.4, 1.9, .9], [2, -14, 9]], [4, 4, [5, 3.4, 2], [6, 9, 17]]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); G.add(m); } return G;
}
/** 다 지어진 겨울밤을 트리 앞에서 사방으로 찍어, 장식마다 진짜 풍경이 비치게 한다 */
export function realEnv(renderer, scene, hide) {
  const at = V(.6, BASE + 5, TZ + 8.5), G = panels(.5), was = hide.map(o => o.visible), keep = [U.uPx, U.uWave, U.uLit, U.uAp, U.uAir].map(u => [u, u.value]); G.position.copy(at); scene.add(G); hide.forEach(o => { o.visible = false; });
  U.uPx.value = 128; U.uWave.value = 16; U.uLit.value = .42; U.uAp.value = 0; U.uAir.value = 1; const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(scene, 0, .3, 420, { position: at }).texture; p.dispose();
  keep.forEach(([u, x]) => { u.value = x; }); hide.forEach((o, i) => { o.visible = was[i]; }); scene.remove(G); G.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); return t;
}

export function makeEnv(renderer) {
  const s = new THREE.Scene(), add = (g, c, p) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); }, r = rng(3); s.add(panels());
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; void main(){ gl_FragColor = vec4(mix(vec3(.10,.045,.025), vec3(.05,.085,.17), smoothstep(-.5,.7,p.y))*(.6+.5*p.z), 1.); }' })));
  for (let i = 0; i < 90; i++) { const a = r() * 6.28, y = r() * 1.7 - .8, q = Math.sqrt(Math.max(0, 1 - y * y)), d = 18; add(new THREE.CircleGeometry(.2 + r() * .3, 10), [16, 8, 2.6], [Math.cos(a) * q * d, y * d, Math.sin(a) * q * d]); }
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .012).texture; p.dispose(); return t;
}

function sky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(230, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uTime: U.uTime, uMoon: v(MOON), uMoonR: U.uMoonR, uAur: U.uAur }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vP; uniform float uTime, uMoonR, uAur; uniform vec3 uMoon; ${NOISE}
void main(){ vec3 d = normalize(vP); float y = max(d.y, 0.); vec3 c = mix(vec3(.092,.066,.135), vec3(.026,.030,.088), smoothstep(-.02,.24,y)); c = mix(c, vec3(.005,.010,.036), smoothstep(.14,.66,y)); c += vec3(.17,.066,.034)*exp(-y*13.)+vec3(.045,.016,.030)*exp(-y*4.5);
  vec2 s = vec2(atan(d.x, -d.z), asin(clamp(d.y,-1.,1.)))*115.; vec2 i = floor(s), f = fract(s)-.5; float h = h21(i); vec2 o = (vec2(h21(i+7.), h21(i+13.))-.5)*.7; float st = step(.915, h)*exp(-dot(f-o,f-o)*mix(230.,60.,h21(i+3.)))*(.55+.45*sin(uTime*(1.+h21(i+5.)*3.)+h*90.)); c += st*mix(vec3(.7,.85,1.3), vec3(1.3,1.05,.8), h21(i+9.))*1.3*smoothstep(.02,.16,y);
  float ax = atan(d.x, -d.z); for(int k=0;k<2;k++){ float K = float(k), q = .2+K*.075+.045*sin(ax*3.1+uTime*.05+K*2.)+.03*sin(ax*7.3-uTime*.07+K); float ray = .45+.55*vn(vec2(ax*34.+uTime*.22+K*9., K)); c += mix(vec3(.03,.30,.19), vec3(.10,.13,.36), smoothstep(0.,.13,y-q))*smoothstep(-.012,.02,y-q)*exp(-max(0.,y-q)*13.)*ray*(.3-.09*K)*uAur; }
  float a = acos(clamp(dot(d, uMoon), -1., 1.)); vec3 X = normalize(cross(vec3(0,1,0), uMoon)), Y = cross(uMoon, X); vec2 q = vec2(dot(d,X), dot(d,Y))/uMoonR; float R = length(q);
  c += vec3(.46,.40,.46)*(.018/(a+.03))*.34 + vec3(.80,.62,.50)*exp(-a*16.)*.16; if(R < 1.05){ float n = fbm(q*1.7+4.), z = sqrt(max(0.,1.-R*R)); c = mix(c, vec3(1.85,1.66,1.34)*(.62+.38*z)*(1.-.42*smoothstep(.42,.68,n)), smoothstep(1.03,.97,R)); }
  gl_FragColor = vec4(c, 1.); }` })); m.position.set(0, BASE, TZ); m.renderOrder = -2; return m;
}

function snowfield() {
  // 가운데는 촘촘하고 멀수록 성기다. 하늘에서 내려다봐도 끝이 보이지 않게 사방 320까지 깐다
  const g = new THREE.PlaneGeometry(2, 2, 190, 190), far = u => Math.sign(u) * (Math.abs(u) * 78 + Math.abs(u) ** 3 * 242); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = far(p.getX(i)), z = TZ + far(p.getZ(i)); p.setXYZ(i, x, ground(x, z), z); } g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uLit: U.uLit, uPeak: U.uPeak, uWave: U.uWave, uAir: U.uAir, uRing: U.uRing, uCard: U.uCard, uPool: U.uPool, uMoon: v(MOON), uTree: v(V(0, BASE, TZ)), uHome: v(HOME) }, vertexShader: 'varying vec3 vW, vN; varying float vD; void main(){ vec4 w = modelMatrix*vec4(position,1.), e = viewMatrix*w; vW = w.xyz; vN = normal; vD = -e.z; gl_Position = projectionMatrix*e; }', fragmentShader: `varying vec3 vW, vN; varying float vD; uniform vec2 uRing; uniform float uCard; uniform vec3 uPool; uniform vec3 uMoon, uTree, uHome; ${NOISE}${FOG}${LIT}${ROAD}
float H(vec2 p){ float h = fbm(p*.32)*1.1; if(vD < 70.) h += fbm(p*1.5)*.17+vn(p*9.)*.018*smoothstep(40.,8.,vD); return h; }
void main(){ vec2 p = vW.xz, e = vec2(.09,0.); float h = H(p); vec3 G = normalize(vN); vec2 mt = G.xz/max(G.y,.2); float high = smoothstep(3., 13., vW.y); vec3 N = normalize(vec3((H(p-e.xy)-H(p+e.xy))/.18*mix(1.,1.5,high)+mt.x, 1., (H(p-e.yx)-H(p+e.yx))/.18*mix(1.,1.5,high)+mt.y)); vec3 Vw = normalize(cameraPosition-vW);
  vec2 q = p-uTree.xz; float r = length(q), across = abs(q.x-(-uMoon.x)*(q.y)*1.), sh = smoothstep(.0, 5.6, across-max(0., 3.9-q.y*.07))*.0; float shade = mix(1., mix(.3, 1., smoothstep(-1.4, 2.4, across-max(.3, 4.3-q.y*.1))), smoothstep(-2., 4., q.y)*smoothstep(46., 30., q.y));
  float m = max(0., dot(N, normalize(vec3(uMoon.x*1.2, .62, -1.)))), rim = pow(max(0., dot(reflect(-Vw, N), normalize(vec3(uMoon.x, .3, -1.)))), 9.);
  vec3 c = vec3(.90,.88,.95)*(vec3(.046,.044,.080) + vec3(.150,.158,.250)*m*shade + vec3(.21,.19,.25)*rim*shade);
  // 산: 가파른 곳은 바위가 드러나고 옆빛이 능선을 세운다
  float cliff = smoothstep(.26, .46, 1.-G.y+(fbm(p*.21)-.5)*.42)*high; c = mix(c, c*vec3(.22,.24,.30), cliff*.85) + high*vec3(.055,.085,.165)*max(0., dot(N, normalize(vec3(-.75,.45,.35))));
  // 등불 길: 다져진 눈과 등마다 번지는 빛
  float rx = p.x-road(p.y), on = step(${(LAMP.from - 2.3).toFixed(1)}, p.y)*step(p.y, ${(LAMP.from + LAMP.gap * LAMP.n).toFixed(1)}), lz = (fract((p.y-(${LAMP.from.toFixed(1)}))/${LAMP.gap.toFixed(1)}+.5)-.5)*${LAMP.gap.toFixed(1)}, l2 = pow(abs(rx)-${LAMP.side.toFixed(2)}, 2.)+lz*lz;
  c *= 1.-.24*on*smoothstep(1.5, .9, abs(rx)+vn(p*2.)*.3); c += vec3(1.,.50,.16)*on*(.62*exp(-l2*.95)+.10*exp(-l2*.16))*(1.-uCard*smoothstep(5.5,3.5,abs(p.y)))*smoothstep(-24.,-17.,p.y);
  // 떠 있는 카드의 그림자와 금빛, 카드가 멈출 때 퍼지는 고리
  float cd = length(p*vec2(.8,1.1)), rg = length(p)-uRing.x; c = c*(1.-.45*uCard*exp(-cd*cd*.35)) + vec3(1.,.56,.2)*(uCard*.34*exp(-cd*.55) + uRing.y*(exp(-rg*rg*.16)+.3*exp(-abs(rg)*.16)*step(rg,0.)));
  float pool = litAt(1.2); vec3 L = normalize(vec3(-q.x, 3.2, -q.y)); c += uPool*pool*.78*max(0.,dot(N,L)*.75+.25)*exp(-max(0., r-3.2)*.20)*smoothstep(1.,4.6,r);
  c += vec3(1.,.46,.20)*.085*exp(-pow((r-10.2)*.42, 2.))*smoothstep(8.5, 4., q.y); // 줄전구 아래
  c += vec3(1.,.5,.15)*.46*exp(-length((p-uHome.xz-vec2(1.2,4.6))*vec2(.8,1.))*.42); c *= mix(.16, 1., smoothstep(.6, 4.9, r));
  vec2 g = floor(p*26.); float s = h21(g); if(s > .986 && vD < 34.){ float t = pow(.5+.5*sin(s*900.+dot(Vw, vec3(31.,17.,43.))*9.), 22.); vec2 f = fract(p*26.)-.5; c += t*exp(-dot(f,f)*26.)*mix(vec3(1.1,1.05,1.35), vec3(1.6,1.,.5), exp(-max(0.,r-4.)*.2))*1.7*smoothstep(34.,12.,vD); }
  gl_FragColor = vec4(night(c, vD), 1.); }` }));
}
export const HOME = V(-9.6, 0, TZ - 17);

// 먼 숲. 층층이 겹친 가지 치마로 만든 전나무
export function fir(T, n) { // T: 층 수, n: 한 바퀴의 가지 수
  const parts = []; for (let t = 0; t < T; t++) { const k = t / T, R = lerp(.30, .045, k), y0 = lerp(.1, .86, k), y1 = y0 + lerp(.24, .14, k), pos = [], nor = []; for (let i = 0; i < n; i++) { const A = j => j / n * Math.PI * 2 + t * .7, q = j => R * (j % 2 ? .66 : 1) * (.86 + .28 * Math.abs(Math.sin(j * 12.9 + t * 7.1))); const a = A(i), b = A(i + 1), ra = q(i % n), rb = q((i + 1) % n), ya = y0 - (i % 2 ? 0 : .035), yb = y0 - ((i + 1) % 2 ? 0 : .035); pos.push(Math.sin(a) * ra, ya, Math.cos(a) * ra, Math.sin(b) * rb, yb, Math.cos(b) * rb, 0, y1, 0); for (const c of [a, b, (a + b) / 2]) nor.push(Math.sin(c) * .8, .6, Math.cos(c) * .8); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); parts.push(g); } return mergeGeometries(parts);
}
function forest() {
  const r = rng(41), list = []; for (let i = 0; i < 400 && list.length < 120; i++) { const x = (r() - .5) * 110, z = TZ + lerp(8, -58, Math.pow(r(), .7)), d = Math.hypot(x, z - TZ); if (d < 18 || (z > TZ - 9 && Math.abs(x) < 19) || Math.hypot(x - HOME.x, z - HOME.z) < 7 || (z > HOME.z && Math.abs(x - HOME.x * .8) < 4.5)) continue; if (list.some(q => Math.hypot(q[0] - x, q[1] - z) < 2.4)) continue; list.push([x, z, lerp(6, 12.5, r()), r() * 6]); }
  const m = grove(fir(9, 22), list), near = list.filter(([x, z]) => Math.hypot(x, z - TZ) < 44).filter((_, i) => i % 3 === 0); m.add(strands(near, 34, 1.05)); return m;
}
/** list: [x, z, 키, 돌린 각도] */
export function grove(geo, list) {
  const m = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uMoon: v(MOON), uAir: U.uAir, uRing: U.uRing }, vertexShader: 'varying vec3 vN, vW, vP; varying float vD; void main(){ vec4 w = modelMatrix*instanceMatrix*vec4(position,1.), e = viewMatrix*w; vP = position; vW = w.xyz; vN = normalize(mat3(instanceMatrix)*normal); vD = -e.z; gl_Position = projectionMatrix*e; }', fragmentShader: `varying vec3 vN, vW, vP; varying float vD; uniform vec3 uMoon; uniform vec2 uRing; ${NOISE}${FOG} void main(){ vec3 N = normalize(vN); float n = vn3(vW*3.2)*.6+vn3(vW*9.)*.4, r = length(vP.xz)/(.33*(1.-vP.y)+.04); float s = smoothstep(.34,.72, n*.75+r*.32-.12); vec3 c = mix(vec3(.010,.026,.024), vec3(.60,.58,.70), s*.76); float k = .5+.5*dot(N, normalize(vec3(uMoon.x,.5,-.5))); c *= vec3(.080,.078,.135)+vec3(.30,.315,.46)*k*k; c *= mix(.4,1.,smoothstep(.3,.95,r)); float rg = length(vW.xz)-uRing.x; c += vec3(1.,.56,.2)*uRing.y*.6*exp(-rg*rg*.1)*(s*.8+.2); gl_FragColor = vec4(night(c, vD*1.12), 1.); }` }), list.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); list.forEach(([x, z, s, a], i) => m.setMatrixAt(i, M.compose(V(x, ground(x, z) - .3, z), Q.setFromAxisAngle(V(0, 1, 0), a), V(s * 1.15, s, s * 1.15)))); m.frustumCulled = false; return m;
}

function cabin(env) {
  const G = new THREE.Group(), std = o => new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: .25, ...o }), add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); G.add(o); return o; };
  const log = std({ color: 0x4a2a18, roughness: .9 }), snow = std({ color: 0xcfdcf2, roughness: .95 }), dark = std({ color: 0x24140c, roughness: .9 }), glass = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 2.05, .62) });
  for (let i = 0; i < 9; i++) for (const z of [-1.7, 1.7]) { const l = add(new THREE.CylinderGeometry(.17, .17, 5.2, 10), log, 0, .17 + i * .3, z); l.rotation.z = Math.PI / 2; } for (let i = 0; i < 9; i++) for (const x of [-2.4, 2.4]) { const l = add(new THREE.CylinderGeometry(.17, .17, 3.8, 10), log, x, .17 + i * .3, 0); l.rotation.x = Math.PI / 2; }
  const tri = new THREE.Shape(); tri.moveTo(-1.9, 0); tri.lineTo(1.9, 0); tri.lineTo(0, 1.75); for (const x of [-2.42, 2.3]) { const o = add(new THREE.ExtrudeGeometry(tri, { depth: .12, bevelEnabled: false }), log, x, 2.65, 0); o.rotation.y = Math.PI / 2; }
  for (const s of [-1, 1]) { const o = add(new RoundedBoxGeometry(6.1, .34, 2.95, 4, .16), snow, 0, 3.66, s * 1.06); o.rotation.x = s * .745; const b = add(new THREE.BoxGeometry(6, .1, 2.95), dark, 0, 3.46, s * 1.02); b.rotation.x = s * .745; }
  add(new THREE.BoxGeometry(.62, 1.6, .62), std({ color: 0x5b3a30, roughness: 1 }), 1.4, 4.3, -.7); add(new RoundedBoxGeometry(.8, .24, .8, 3, .1), snow, 1.4, 5.16, -.7);
  for (const x of [-1.45, 1.45]) { add(new THREE.PlaneGeometry(.92, .92), glass, x, 1.55, 1.9); for (const [w, h, dx, dy] of [[1.1, .1, 0, .5], [1.1, .1, 0, -.5], [.1, 1.1, .5, 0], [.1, 1.1, -.5, 0], [.05, .95, 0, 0], [.95, .05, 0, 0]]) add(new THREE.BoxGeometry(w, h, .08), dark, x + dx, 1.55 + dy, 1.93); add(new RoundedBoxGeometry(1.16, .13, .26, 3, .06), snow, x, 1.06, 1.98); }
  add(new THREE.BoxGeometry(.95, 1.85, .1), std({ color: 0x5c1414, roughness: .7 }), 0, .95, 1.92); const w = add(new THREE.TorusGeometry(.24, .08, 10, 26), std({ color: 0x1c4a28, roughness: 1 }), 0, 1.3, 2.02); w.scale.z = .7;
  const smoke = add(new THREE.PlaneGeometry(3.2, 7), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vUv; uniform float uTime; ${NOISE} void main(){ float y = vUv.y, x = (vUv.x-.5+.1*sin(y*5.-uTime*.35)*y-.16*y*y)/(.06+.2*y); float n = fbm(vec2(x*1.1, y*4.-uTime*.34)); gl_FragColor = vec4(vec3(.17,.21,.31), exp(-x*x*2.)*smoothstep(.18,.75,n)*smoothstep(0.,.06,y)*(1.-smoothstep(.35,1.,y))*.6); }` }), 1.4, 8.7, -.7); smoke.rotation.y = -.2;
  add(new THREE.SphereGeometry(.05, 10, 8), std({ color: 0xc01424 }), 0, 1.06, 2.08); const eave = []; for (const s of [-1, 1]) for (let i = 0; i < 17; i++) eave.push({ p: V(lerp(-2.95, 2.95, i / 16), 2.58 - .07 * (i % 2), s * 2.2), ph: phase(i % 4, i * 5) }); for (let i = 1; i < 9; i++) for (const s of [-1, 1]) eave.push({ p: V(3.08, lerp(2.62, 4.7, i / 9), s * lerp(2.15, .05, i / 9)), ph: phase(i % 4, i * 3) }); G.add(bulbs(eave, { size: .06, base: 1000, power: 1.1, hue: PARTY }));
  G.position.set(HOME.x, ground(HOME.x, HOME.z) - .15, HOME.z); G.rotation.y = .42; return G;
}

function wrap(kind) { const [c, g] = canvas(256, 256); const set = { red: ['#8d101c', '#c79a4c'], green: ['#12402b', '#d9b36a'], cream: ['#eadcc0', '#a11826'], gold: ['#b98a3c', '#f4dfae'], night: ['#1a2a4c', '#cfd9ee'] }[kind]; g.fillStyle = set[0]; g.fillRect(0, 0, 256, 256); g.fillStyle = g.strokeStyle = set[1];
  if (kind === 'red' || kind === 'night') for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = x * 64 + (y % 2 ? 48 : 16), Y = y * 64 + 32; g.lineWidth = 2.4; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(X - Math.cos(a) * 11, Y - Math.sin(a) * 11); g.lineTo(X + Math.cos(a) * 11, Y + Math.sin(a) * 11); g.stroke(); } }
  else if (kind === 'cream') for (let i = -4; i < 8; i++) { g.save(); g.translate(i * 64, 0); g.transform(1, 0, 1, 1, 0, 0); g.fillRect(0, 0, 20, 256); g.fillRect(28, 0, 4, 256); g.restore(); }
  else for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 32 + (y % 2 ? 24 : 8), y * 32 + 16, 4, 0, 7); g.fill(); } return texture(c); }

function gifts(env) {
  const G = new THREE.Group(), std = o => new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: .8, ...o }), paper = {}; for (const k of ['red', 'green', 'cream', 'gold', 'night']) paper[k] = std({ map: wrap(k), roughness: .42, metalness: k === 'gold' ? .7 : .12 });
  const silk = { gold: std({ color: 0xe2ad4c, metalness: .85, roughness: .32 }), red: std({ color: 0xa5121f, metalness: .25, roughness: .38 }) }, loop = new THREE.TorusGeometry(.2, .055, 10, 28);
  for (const [x, z, w, h, d, a, p, s] of [[-2.9, 4.5, 1.7, 1.25, 1.5, .3, 'red', 'gold'], [-1.35, 5.25, 1.15, .8, 1.1, -.25, 'cream', 'red'], [.35, 4.85, 1.5, 1.6, 1.4, .12, 'green', 'gold'], [1.75, 5.35, 1.05, .72, 1.25, .5, 'gold', 'red'], [3.2, 4.4, 1.6, 1.1, 1.5, -.4, 'night', 'gold'], [-4.35, 3.5, 1.1, 1.5, 1.1, .7, 'green', 'red'], [4.75, 3.2, 1.1, .8, 1.2, .2, 'red', 'gold'], [.65, 6.35, .8, .5, .8, -.5, 'red', 'gold']]) {
    const g = new THREE.Group(); g.add(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, .045), paper[p])); for (const [a, b] of [[w * .15, d + .02], [w + .02, d * .15]]) g.add(new THREE.Mesh(new RoundedBoxGeometry(a, h + .025, b, 2, .02), silk[s]));
    for (const q of [-1, 1]) { const o = new THREE.Mesh(loop, silk[s]); o.scale.set(1.15, .72, 1.7); o.position.set(q * .2, h / 2 + .13, 0); o.rotation.set(.25, 0, q * .42); g.add(o); const t = new THREE.Mesh(new RoundedBoxGeometry(.34, .03, .13, 2, .012), silk[s]); t.position.set(q * .2, h / 2 + .045, .16); t.rotation.set(.12, q * -.6, q * -.14); g.add(t); } const k = new THREE.Mesh(new THREE.SphereGeometry(.085, 14, 10), silk[s]); k.position.y = h / 2 + .1; g.add(k);
    g.position.set(x, ground(x, TZ + z) + h / 2 - .06, TZ + z); g.rotation.y = a; G.add(g);
  } return G;
}

// 나무 발치의 굵고 붉은 초. 불꽃은 바람에 살짝 눕는다
function candles() {
  const at = [[-2.15, 6.35, .26, .9], [-2.75, 6.75, .22, .55], [-1.7, 6.95, .2, .4], [2.45, 6.55, .27, 1.05], [3.05, 6.2, .22, .62], [1.85, 6.95, .2, .42], [-5.35, 4.7, .25, .8], [-5.8, 4.1, .2, .5], [5.7, 4.5, .25, .9], [6.15, 3.9, .2, .52], [4.35, 5.6, .21, .5], [-3.95, 5.65, .22, .62]].map(([x, z, r, h]) => ({ p: V(x, ground(x, TZ + z) - .06, TZ + z), r, h }));
  const prof = [[0, .93], [.5, .925], [.86, .985], [.97, 1], [1, .96], [1, 0]].map(q => new THREE.Vector2(...q)), wax = new THREE.InstancedMesh(new THREE.LatheGeometry(prof, 30), new THREE.MeshStandardMaterial({ color: 0xa80f17, roughness: .5, emissive: 0x7a1206, emissiveIntensity: .5 }), at.length), M = new THREE.Matrix4(); at.forEach((c, i) => wax.setMatrixAt(i, M.makeScale(c.r, c.h, c.r).setPosition(c.p))); wax.frustumCulled = false;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap(c => [c.p.x, c.p.y + c.h + .13, c.p.z]), 3)); g.setAttribute('aPh', new THREE.Float32BufferAttribute(at.map((_, i) => i * 1.7), 1));
  const fire = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uPx: U.uPx }, vertexShader: 'attribute float aPh; uniform float uPx; varying float p; void main(){ p = aPh; vec4 e = modelViewMatrix*vec4(position,1.); gl_PointSize = min(2.1*uPx/-e.z, 500.); e.z += .3; gl_Position = projectionMatrix*e; }',
    fragmentShader: 'varying float p; uniform float uTime; void main(){ vec2 q = gl_PointCoord*2.-1.; q.y = -q.y; float f = .85+.15*sin(uTime*9.+p*5.)*sin(uTime*5.3+p), k = (q.y+.13)/(.42*f), x = q.x-.05*sin(uTime*2.3+p)*max(k, 0.)*k; float w = .115*sqrt(clamp(k*2.2, 0., 1.))*pow(clamp(1.-k, 0., 1.), .8), a = smoothstep(w, w*.35, abs(x))*step(0., k)*step(k, 1.); gl_FragColor = vec4(mix(vec3(1.,.42,.08), vec3(1.,.86,.5), smoothstep(.9,.2,k))*a*4.2 + vec3(1.,.40,.11)*(exp(-dot(q,q)*5.)*.34+exp(-dot(q,q)*22.)*.5)*f*smoothstep(1.,.6,length(q)), 1.); }' })); fire.frustumCulled = false;
  const G = new THREE.Group(); G.add(wax, fire); return G;
}

// 큰 방울 다섯 개의 금박 무늬: 별, 눈꽃, 하트, 종, 나무. 가운데가 (0,0)이고 크기 1이 방울 무늬 폭이다
const MOTIF = [
  g => { g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? .115 : .29; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); },
  g => { g.lineWidth = .026; for (let k = 0; k < 6; k++) { g.save(); g.rotate(k * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -.3); for (const [a, b] of [[.1, .06], [.17, .085], [.24, .05]]) for (const s of [-1, 1]) { g.moveTo(0, -a); g.lineTo(s * b, -a - b * .75); } g.stroke(); g.restore(); } },
  g => { g.beginPath(); g.moveTo(0, .27); g.bezierCurveTo(-.42, .0, -.28, -.3, 0, -.12); g.bezierCurveTo(.28, -.3, .42, .0, 0, .27); g.fill(); },
  g => { g.beginPath(); g.moveTo(-.24, .15); g.bezierCurveTo(-.13, .08, -.19, -.2, 0, -.22); g.bezierCurveTo(.19, -.2, .13, .08, .24, .15); g.closePath(); g.fill(); g.beginPath(); g.arc(0, .2, .05, 0, 7); g.fill(); g.beginPath(); g.lineWidth = .024; g.arc(0, -.255, .035, 0, 7); g.stroke(); },
  g => { for (const [y, w, h] of [[-.29, .11, .19], [-.17, .17, .22], [-.02, .23, .23]]) { g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(w * .4, y + h * .7, w, y + h); g.quadraticCurveTo(0, y + h * 1.14, -w, y + h); g.quadraticCurveTo(-w * .4, y + h * .7, 0, y); g.fill(); } g.fillRect(-.03, .2, .06, .1); },
];
function bauble(env, motif, i) {
  const G = new THREE.Group(), hang = new THREE.Group(), R = .62, red = i % 2 === 0;
  hang.add(new THREE.Mesh(new THREE.SphereGeometry(R, 72, 48), new THREE.MeshPhysicalMaterial({ envMap: env, envMapIntensity: 1.2, color: red ? 0xa20815 : 0x0b4d31, metalness: .62, roughness: .17, clearcoat: 1, clearcoatRoughness: .04 })));
  const maps = foil(640, 640, (g, w) => { g.translate(w / 2, w / 2); g.save(); g.scale(w, w); g.lineCap = g.lineJoin = 'round'; motif(g); g.restore();
    for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2; g.beginPath(); g.arc(Math.cos(a) * w * .43, Math.sin(a) * w * .43, k % 4 ? w * .005 : w * .011, 0, 7); g.fill(); } g.lineWidth = w * .005; g.beginPath(); g.arc(0, 0, w * .4, 0, 7); g.stroke(); }, { alpha: true, gold: 0xffce73, press: 3.4, r: 3 });
  const s = 1.86, skin = new THREE.Mesh(new THREE.SphereGeometry(R * 1.004, 56, 56, Math.PI / 2 - s / 2, s, Math.PI / 2 - s / 2, s), new THREE.MeshStandardMaterial({ ...maps, envMap: env, envMapIntensity: 1.7, transparent: true, emissive: 0xffb347, emissiveMap: maps.map, emissiveIntensity: .1 })); hang.add(skin);
  const gold = new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1.2, color: 0xf0c06a, metalness: 1, roughness: .26 });
  const prof = [[0, .13], [.1, .13], [.135, .1], [.15, .02], [.16, 0], [.15, -.03]].map(p => new THREE.Vector2(...p)).reverse(), cap = new THREE.Mesh(new THREE.LatheGeometry(prof, 36), gold); cap.position.y = R * .985; const hoop = new THREE.Mesh(new THREE.TorusGeometry(.075, .014, 10, 28), gold); hoop.position.y = R + .19; hang.add(cap, hoop);
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, .25, 0), V(.02, .42, -.02), V(0, .62, -.16), V(-.01, .7, -.4)]), 20, .009, 6), gold); wire.position.y = R; hang.add(wire);
  hang.position.y = -R - .3; G.add(hang); const b = BALLS[i]; G.position.copy(b.p); G.position.y += R + .3; G.rotation.y = b.a; return { G, hang, skin };
}

function star(env) {
  const pos = [], P = Array.from({ length: 10 }, (_, k) => { const a = k * Math.PI / 5 + Math.PI / 2, r = k % 2 ? .3 : .74; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }); for (let k = 0; k < 10; k++) { const a = P[k], b = P[(k + 1) % 10]; pos.push(...a, ...b, 0, 0, .23, ...b, ...a, 0, 0, -.23); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const G = new THREE.Group(), m = new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1.5, color: 0xffcf73, metalness: 1, roughness: .24, emissive: 0xff9a2e, emissiveIntensity: .4 }); const body = new THREE.Mesh(g, m); G.add(body);
  const flare = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: v(.2), uTime: U.uTime }, vertexShader: 'varying vec2 q; void main(){ q = uv*2.-1.; vec4 e = modelViewMatrix*vec4(0.,0.,0.,1.); e.xy += position.xy; e.z += .6; gl_Position = projectionMatrix*e; }', fragmentShader: 'varying vec2 q; uniform float k, uTime; void main(){ float r = length(q), a = atan(q.y,q.x), f = max(0.,1.-r); float ray = exp(-abs(q.x)*70.)*exp(-abs(q.y)*4.)+exp(-abs(q.y)*70.)*exp(-abs(q.x)*4.6), d = exp(-abs(q.x-q.y)*60.)*exp(-r*7.)+exp(-abs(q.x+q.y)*60.)*exp(-r*7.); float s = .5+.5*sin(a*13.+uTime*.3)*sin(a*7.-uTime*.21); gl_FragColor = vec4(vec3(1.,.66,.28)*(exp(-r*7.)*.9+ray*1.1+d*.6+s*exp(-r*5.)*.25)*f*k, 1.); }' })); G.add(flare);
  G.position.set(0, BASE + TALL + .62, TZ); return { G, m, flare, body };
}

function snowfall(n) {
  const r = rng(9), a = new Float32Array(n * 3), b = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a.set([r(), r(), r()], i * 3); b.set([r(), r()], i * 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aR', new THREE.BufferAttribute(b, 2));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uMid: v(V(0, 0, 0)) }, vertexShader: `attribute vec2 aR; uniform float uTime, uFocus, uAp, uMaxC, uPx, uClip; uniform vec3 uMid; varying float vA, vB, vC;
void main(){ vC = step(.84, aR.y); vec3 B = vec3(30., 20., 36.), o = position*B+vec3(uTime*(.18+aR.x*.2)+sin(uTime*(.5+aR.y)+aR.x*40.)*.35, -uTime*(.62+aR.y*.7), cos(uTime*(.4+aR.x)+aR.y*30.)*.3); vec3 w = mod(o-uMid+B*.5, B)-B*.5+uMid; vec4 e = viewMatrix*vec4(w,1.); float d = -e.z, c = min(abs(uAp*(d-uFocus)/d),1.)*uMaxC, r0 = max((.016+aR.x*.026)*uPx/d, .9), r = r0+c*.8;
  vB = smoothstep(2.,8.,c); vA = (.85*pow(r0/r, 1.5)+.02*vB)*smoothstep(.4,1.6,d)*smoothstep(24.,12.,d)*smoothstep(36.,26.,w.y); if(uClip > .5 && w.z > -.7) vA = 0.; gl_PointSize = vA > .002 ? min(r*2., 160.) : 0.; gl_Position = vA > .002 ? projectionMatrix*e : vec4(2.,2.,2.,1.); }`, fragmentShader: 'varying float vA, vB, vC; void main(){ float r = length(gl_PointCoord*2.-1.); gl_FragColor = vec4(mix(vec3(.90,.88,.97), vec3(1.35,.80,.36), vC), vA*mix(exp(-r*r*3.2)*smoothstep(1.,.7,r), smoothstep(1.,.86,r)*(.8+.3*r), vB)); }' })); m.frustumCulled = false; return m;
}

// 나무를 감고 오르는 금빛 가루
function ribbon(n) {
  const r = rng(15), k = new Float32Array(n), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { k[i] = r(); a.set([r() + r() - 1, r() + r() - 1, r()], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aK', new THREE.BufferAttribute(k, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uShow: v(0) }, vertexShader: `attribute float aK; uniform float uTime, uPx, uWave, uShow; varying float vA; void main(){ float h = aK*13.6, a = aK*25.-uTime*.42; vec3 w = vec3(sin(a),0.,cos(a))*(4.6*(1.-h/13.6)+.75+position.x*.3)+vec3(0., ${BASE.toFixed(1)}+h+position.y*.34+.1*sin(uTime+position.z*50.), ${TZ.toFixed(1)}); vec4 e = viewMatrix*vec4(w,1.); float t = pow(.5+.5*sin(uTime*(2.+position.z*3.)+position.z*80.), 3.); vA = uShow*smoothstep(0.,.8,uWave-h)*(.15+t)*exp(-dot(position.xy,position.xy)*1.6); gl_PointSize = max(2.2, (.05+.06*position.z)*uPx/-e.z*2.); gl_Position = projectionMatrix*e; }`, fragmentShader: 'varying float vA; void main(){ float r = length(gl_PointCoord*2.-1.); gl_FragColor = vec4(vec3(1.,.72,.32)*(exp(-r*r*5.)+exp(-r*r*40.)*2.)*vA*1.5*step(r,1.), 1.); }' })); m.frustumCulled = false; return m;
}

export function makeBurst(n = 260) {
  const r = rng(27), a = new Float32Array(n * 3), b = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const y = r() * 2 - 1, f = r() * 6.28, q = Math.sqrt(1 - y * y), s = .35 + Math.pow(r(), 2) * 1.3; a.set([Math.cos(f) * q * s, y * s, Math.sin(f) * q * s], i * 3); b.set([r(), r()], i * 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aR', new THREE.BufferAttribute(b, 2));
  const u = { ...U, uAt: v(V(0, 0, 0)), uAge: v(99), uSpread: v(1) }, m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute vec2 aR; uniform vec3 uAt; uniform float uAge, uSpread, uPx, uTime; varying float vA; void main(){ float life = 1.3+aR.x*1.9, k = uAge/life; vec3 w = uAt+position*uSpread*(1.-exp(-uAge*2.3))+vec3(sin(uTime+aR.y*30.)*.08*uAge, -.13*uAge*uAge*uSpread*.6, 0.); vec4 e = viewMatrix*vec4(w,1.); vA = k < 1. ? (1.-k)*(.4+.6*sin(uTime*14.+aR.y*90.)) : 0.; gl_PointSize = max(1.5, (.012+.02*aR.y)*uSpread*uPx/-e.z*2.2); gl_Position = k < 1. ? projectionMatrix*e : vec4(2.,2.,2.,1.); }', fragmentShader: 'varying float vA; void main(){ float r = length(gl_PointCoord*2.-1.); gl_FragColor = vec4(vec3(1.,.72,.34)*(exp(-r*r*4.)+exp(-r*r*36.)*3.)*max(vA,0.)*1.8*step(r,1.), 1.); }' })); m.frustumCulled = false;
  return { m, age: u.uAge, fire(p, s) { u.uAt.value.copy(p); u.uSpread.value = s; u.uAge.value = 0; } };
}

export function makeWorld(env, rich) {
  const G = new THREE.Group(), spin = new THREE.Group(), T = new THREE.Group(), r = rng(2024), spots = [], small = [];
  for (let h = .55; h < TALL - .25; h += lerp(.42, .27, h / TALL)) {
    const R = girth(h), n = Math.round(7.6 + R * (rich ? 3 : 2.7)), off = r() * 6;
    for (let i = 0; i < n; i++) {
      const a = off + (i + r() * .55) / n * Math.PI * 2, L = R * (.86 + r() * .24), m = Math.max(2, Math.round(L * 1.05 + .9)), D = V(Math.sin(a), 0, Math.cos(a)), S = V(D.z, 0, -D.x);
      for (let j = 0; j < m; j++) {
        const f = lerp(.34, .9, m > 1 ? j / (m - 1) : 1), q = L * f, tip = j === m - 1, p = V(0, BASE + h - .16 * q - .012 * q * q, TZ).addScaledVector(D, q).addScaledVector(S, tip ? 0 : (r() - .5) * .7);
        const d = D.clone().multiplyScalar(1).addScaledVector(S, tip ? (r() - .5) * .35 : (j % 2 ? 1 : -1) * (.35 + r() * .6)).setY(-.2 + r() * .22), s = lerp(1.32, .62, h / TALL) * (.82 + r() * .36);
        const lit = f > .55 && r() < .72; spots.push({ p, dir: d, s, light: lit ? [(r() - .5) * .24, .06, .55 + r() * .4] : null, ph: r() * .98 + .01 });
        if (tip && r() < .3 && !BALLS.some(b => b.p.distanceTo(p) < 1.6)) small.push([p.clone().addScaledVector(D, s * .62).add(V(0, -.2, 0)), .075 + r() * .11, r()]);
      }
    }
  }
  for (let i = 0; i < 9; i++) { const a = i * 2.4; spots.push({ p: V(0, BASE + TALL - .5 + i * .07, TZ), dir: V(Math.sin(a) * .55, 1, Math.cos(a) * .55), up: V(Math.sin(a), -.5, Math.cos(a)), s: .5, light: null, ph: 0 }); }
  for (let i = spots.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[spots[i], spots[j]] = [spots[j], spots[i]]; } // 성능이 모자라면 뒤에서부터 고르게 덜어 낸다
  const tree = pines(spots, { snow: .03, lush: 1, key: [.12, .6, -.72], keyCol: [.42, .6, 1.05], amb: [.08, .12, .13], base: BASE, axis: [0, 0, TZ] }), lights = bulbs(tree.lights, { size: .031, base: BASE }); spin.position.z = TZ; T.position.z = -TZ; spin.add(T); G.add(spin); T.add(tree.mesh, lights); // spin을 돌리면 장식까지 함께 돈다
  const core = new THREE.Mesh(new THREE.ConeGeometry(2.7, TALL - 1.6, 20, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(.004, .010, .008) })); core.position.set(0, BASE + TALL / 2 + .1, TZ); const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.3, .42, 1.6, 14), new THREE.MeshStandardMaterial({ color: 0x3a2214, roughness: 1 })); trunk.position.set(0, BASE + .4, TZ); T.add(core, trunk);
  const M = new THREE.Matrix4(), balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1.25, metalness: .88, roughness: .2 }), small.length), tint = [0xb30d1c, 0xe7b04e, 0xf0d9ac, 0x8f0a18, 0xd9983a].map(c => new THREE.Color(c)); small.forEach(([p, s, k], i) => { balls.setMatrixAt(i, M.makeScale(s, s, s).setPosition(p)); balls.setColorAt(i, tint[k * 5 | 0]); }); balls.frustumCulled = false; T.add(balls);
  const letters = MOTIF.map((m, i) => bauble(env, m, i)); letters.forEach(l => T.add(l.G)); const top = star(env); T.add(top.G);
  const snow = snowfall(rich ? 2600 : 1500), band = ribbon(rich ? 1500 : 800), dome = sky(), props = makeProps(env); G.add(props.G, dome, snowfield(), forest(), cabin(env), gifts(env), candles(), snow, band);
  const moon = new THREE.DirectionalLight(0xb9c0f2, 1.6); moon.position.set(8, 16, TZ - 40); moon.target.position.set(0, 0, TZ); const warm = new THREE.PointLight(0xffa04c, 70, 28, 1.7); warm.position.set(1.5, BASE + 3.4, TZ + 9.5); const porch = new THREE.PointLight(0xffa04a, 26, 12, 2); porch.position.set(HOME.x + 1.6, BASE + 2, HOME.z + 5); G.add(moon, moon.target, warm, porch);
  // 가끔 떨어지는 별똥별
  const shoot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: v(0) }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vUv; uniform float k; void main(){ float y = abs(vUv.y-.5)*2., x = vUv.x; gl_FragColor = vec4(vec3(.8,.9,1.2)*pow(x,3.)*exp(-y*y*mix(60.,9.,x))*smoothstep(1.,.985,x)*k*3., 1.); }' })); shoot.scale.set(20, .55, 1); shoot.visible = false; G.add(shoot);
  return { group: G, props, spin: T, turn: spin, balls, tree: tree.mesh, all: spots.length, letters, star: top, snow, band, warm, shoot, sky: dome };
}
