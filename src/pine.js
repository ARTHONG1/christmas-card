import * as THREE from 'three';
import { rng, lerp, U, NOISE, FOG, LIT, HUE } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// 잔가지 하나. +z로 뻗고 +y가 위다. 바늘잎은 끝이 뾰족한 삼각형 한 장씩이다
function twig(seed) {
  const r = rng(seed), pos = [], nor = [], kind = [];
  const needle = (p, dir, out, len, w) => { const s = dir.clone().cross(V(r() - .5, r() - .5, r() - .5)).normalize().multiplyScalar(w), t = p.clone().addScaledVector(dir, len), k = r();
    for (const [q, tip] of [[p.clone().add(s), 0], [p.clone().sub(s), 0], [t, 1]]) { pos.push(q.x, q.y, q.z); nor.push(out.x, out.y, out.z); kind.push(k * .98 + .01, tip); } };
  const stem = (a, b, w) => { const d = b.clone().sub(a).normalize(); for (const s of [V(d.z, 0, -d.x), V(0, 1, 0)]) { s.normalize().multiplyScalar(w); for (const q of [a.clone().add(s), a.clone().sub(s), b]) { pos.push(q.x, q.y, q.z); nor.push(0, 1, 0); kind.push(-1, 0); } } };
  const branch = (a, dir, len, n) => { const b = a.clone().addScaledVector(dir, len), side = V(dir.z, 0, -dir.x).normalize(), up = V(0, 1, 0); stem(a, b, .011);
    for (let i = 0; i < n; i++) { const t = (i + r() * .8) / n, f = r() * Math.PI * 2, o = side.clone().multiplyScalar(Math.cos(f)).addScaledVector(up, Math.sin(f) * .72 + .12).normalize(), d = dir.clone().multiplyScalar(lerp(.62, 1.15, t)).addScaledVector(o, .85).normalize(); needle(a.clone().lerp(b, t), d, o, lerp(.2, .13, t) * (.8 + r() * .4), .0098); } };
  branch(V(0, 0, 0), V(0, .04, 1).normalize(), .92, 66);
  for (const [t, s] of [[.2, 1], [.3, -1], [.46, 1], [.56, -1], [.7, 1], [.76, -1]]) branch(V(0, .04 * t, t * .92), V(s * .78, .02, .72).normalize(), lerp(.46, .2, t), Math.round(lerp(22, 11, t)));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 2)); return g;
}

/**
 * 잔가지를 여럿 심는다. 가지마다 꼬마전구를 하나씩 달 수 있고, 전구 빛은 그 둘레의 잎만 실제로 물들인다
 * spots: { p, dir, up, s, light: null | [x, y, z], ph }
 */
export function pines(spots, { snow = .5, lush = 0, key = [.3, .6, -.7], keyCol = [.35, .5, .9], amb = [.05, .08, .15], back = 1, fog = true, base = 0, axis = null, seed = 5 }) {
  const mesh = new THREE.InstancedMesh(twig(seed), new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: U.uTime, uLit: U.uLit, uPeak: U.uPeak, uWave: U.uWave, uAir: U.uAir, uHue: U.uHue, uSnow: { value: snow }, uLush: { value: lush }, uKey: { value: V(...key).normalize() }, uKeyCol: { value: V(...keyCol) }, uAmb: { value: V(...amb) }, uBack: { value: back }, uBase: { value: base }, uAxis: { value: V(...(axis ?? [0, 0, 1e4])) } },
    vertexShader: `attribute vec2 aKind; attribute vec4 aLight; varying vec3 vN, vW; varying vec2 vK; varying float vG, vD, vIn; varying vec3 vH; uniform float uTime, uBase; uniform vec3 uAxis; ${LIT}${HUE}
void main(){ vec4 w = modelMatrix*instanceMatrix*vec4(position, 1.), e = viewMatrix*w; vW = (instanceMatrix*vec4(position, 1.)).xyz; vH = hueAt(aLight.w); vN = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal); vK = aKind; vD = -e.z;
  vec3 q = aLight.xyz-position; float tw = .78+.22*sin(uTime*(1.3+aLight.w*2.)+aLight.w*61.); vG = aLight.w > 0. ? tw*litAt(w.y-uBase)/(1.+dot(q,q)*46.) : 0.;
  float R = 4.6*(1.-(w.y-uBase)/13.)+.3; vIn = uAxis.z > 9e3 ? 1. : smoothstep(.35, 1.02, length(w.xz-uAxis.xz)/max(R, .3)); gl_Position = projectionMatrix*e; }`,
    fragmentShader: `varying vec3 vN, vW; varying vec2 vK; varying float vG, vD, vIn; varying vec3 vH; uniform float uSnow, uBack, uLush; uniform vec3 uKey, uKeyCol, uAmb; ${NOISE}${FOG}
void main(){ vec3 N = normalize(vN); float n = vn3(vW*2.1), m = vn3(vW*.8+9.);
  vec3 c = vK.x < 0. ? vec3(.055,.03,.016) : mix(vec3(.012,.05,.024), vec3(.05,.13,.052), vK.x)*(.7+.75*vK.y); c = mix(c, c*vec3(1.5,1.2,.6), smoothstep(.6,.9,m)*.4); c = mix(c, vK.x < 0. ? c : mix(vec3(.007,.050,.020), vec3(.046,.190,.052), vK.x*vK.x)*(.55+.95*vK.y)*(.8+.45*m), uLush);
  float s = smoothstep(.62-uSnow*.55, .95-uSnow*.4, N.y*.42+n*.55+m*.22) * step(-.5, vK.x+uSnow); c = mix(c, vec3(.74,.8,.9), s*.92);
  float k = max(0., dot(N, uKey)*.62+.38), t = pow(max(0., dot(N, uKey)), 2.)*vK.y; float ao = mix(.12, 1., vIn);
  vec3 l = uAmb*(.55+.6*max(0.,N.y+.3)) + uKeyCol*(k*k+t*.5*uBack); vec3 o = c*l*ao + (c*2.1+vec3(.012,.006,.001)*(1.-.7*uLush))*vH*vG*mix(vec3(5.2), vec3(2.1, 3.7, 3.), uLush);
  gl_FragColor = vec4(${fog ? 'night(o, vD)' : 'o'}, 1.); }`,
  }), spots.length);
  const M = new THREE.Matrix4(), S = V(), x = V(), y = V(), z = V(), L = new Float32Array(spots.length * 4), lights = [];
  spots.forEach((q, i) => {
    z.copy(q.dir).normalize(); x.crossVectors(q.up ?? V(0, 1, 0), z).normalize(); y.crossVectors(z, x); M.makeBasis(x, y, z).scale(S.setScalar(q.s)).setPosition(q.p); mesh.setMatrixAt(i, M);
    if (q.light) { L.set([...q.light, q.ph], i * 4); lights.push({ p: V(...q.light).applyMatrix4(M), ph: q.ph }); }
  });
  mesh.geometry.setAttribute('aLight', new THREE.InstancedBufferAttribute(L, 4)); mesh.frustumCulled = false; return { mesh, lights };
}

/** 꼬마전구. 초점에서 벗어날수록 둥근 빛망울로 커진다 */
export function bulbs(lights, { size = .05, base = 0, power = 1, hue = U.uHue } = {}) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lights.flatMap(l => l.p.toArray()), 3)); g.setAttribute('aPh', new THREE.Float32BufferAttribute(lights.map(l => l.ph), 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uHue: hue, uSize: { value: size }, uBase: { value: base }, uPow: { value: power } },
    vertexShader: `attribute float aPh; uniform float uTime, uFocus, uAp, uMaxC, uPx, uSize, uBase, uPow; varying float vI, vB; varying vec3 vH; ${LIT}${HUE}
void main(){ vec4 e = modelViewMatrix*vec4(position, 1.); float d = -e.z, c = min(abs(uAp*(d-uFocus)/d), 1.)*uMaxC, r0 = max(uSize*uPx/d, 1.1), r = r0*2.6+c*.95; e.z += .22;
  vH = hueAt(aPh); float tw = .78+.22*sin(uTime*(1.3+aPh*2.)+aPh*61.); vB = smoothstep(2., 9., c); vI = litAt(position.y-uBase)*tw*uPow*mix(3.4, 1.3, vB)*pow(r0*2.6/r, mix(1.7, 1.25, vB)); gl_PointSize = min(r*2., 420.); gl_Position = projectionMatrix*e; }`,
    fragmentShader: `varying float vI, vB; varying vec3 vH; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = length(q); if(r > 1.) discard; float core = exp(-r*r*7.)*1.5+exp(-r*r*70.)*5., disc = smoothstep(1., .9, r)*(.72+.5*smoothstep(.55,.95,r));
  gl_FragColor = vec4(mix(vH, mix(vH, vec3(1.,.96,.9), .55), exp(-r*r*18.)*(1.-vB)+vB*.25)*mix(core, disc, vB)*vI, 1.); }`,
  })); m.frustumCulled = false; return m;
}
