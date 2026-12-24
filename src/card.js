import * as THREE from 'three';
import { rng, lerp, clamp, CARD, foil } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), { w: W, h: H } = CARD;

const round = (w, h, r, S = THREE.Shape) => { const s = new S(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };

// 호랑가시나무 잎과 열매. gold면 잎맥과 테두리만 금박으로 긋는다
function holly(g, x, y, R, dir, gold) {
  const side = [[.12, .10], [.27, .29], [.41, .15], [.55, .28], [.68, .13], [.8, .19], [1, 0]], go = (px, py, qx, qy) => g.quadraticCurveTo((px + qx) / 2, (py + qy) / 2 * .72, qx, qy);
  for (const [a, l, c] of [[-.86, .92, '#0f4a2c'], [.86, .92, '#0f4a2c'], [0, 1, '#17663d']]) {
    g.save(); g.translate(x, y); g.rotate(dir + a); const L = R * l; g.beginPath(); g.moveTo(0, 0); let p = [0, 0]; for (const [u, w] of side) { go(...p, u * L, w * L); p = [u * L, w * L]; } for (const [u, w] of side.slice(0, -1).reverse()) { go(...p, u * L, -w * L); p = [u * L, -w * L]; } go(...p, 0, 0);
    if (gold) { g.lineWidth = R * .026; g.stroke(); g.beginPath(); g.moveTo(L * .08, 0); g.lineTo(L * .88, 0); for (const u of [.3, .5, .7]) for (const s of [-1, 1]) { g.moveTo(L * (u - .08), 0); g.lineTo(L * (u + .03), s * L * .11); } g.lineWidth = R * .018; g.stroke(); } else { g.fillStyle = c; g.fill(); } g.restore();
  }
  for (const [a, d] of [[.3, .13], [2.4, .14], [4.5, .13]]) { const X = x + Math.cos(dir + a) * R * d, Y = y + Math.sin(dir + a) * R * d; g.beginPath(); if (gold) { g.arc(X - R * .04, Y - R * .045, R * .028, 0, 7); g.fill(); } else { g.fillStyle = '#d81f30'; g.arc(X, Y, R * .115, 0, 7); g.fill(); } }
}
const SPRIGS = [[104, 104, 104, Math.PI / 4], [796, 104, 104, Math.PI * .75], [104, 1156, 78, -Math.PI / 4], [796, 1156, 78, -Math.PI * .75]], HUTS = [[158, 806, 1], [742, 806, 1]];
// 금박 밑의 색 그림: 호랑가시, 눈 덮인 작은 집, 눈 언덕
function tinted(g, w) {
  const u = w / 900; for (const [x, y, r, a] of SPRIGS) holly(g, x * u, y * u, r * u, a, false);
  for (const [x, y] of HUTS) { g.fillStyle = '#4a1016'; g.fillRect((x - 26) * u, (y - 42) * u, 52 * u, 42 * u); g.fillStyle = '#f3e6cf'; g.beginPath(); g.moveTo((x - 38) * u, (y - 36) * u); g.lineTo(x * u, (y - 78) * u); g.lineTo((x + 38) * u, (y - 36) * u); g.quadraticCurveTo(x * u, (y - 50) * u, (x - 38) * u, (y - 36) * u); g.fill(); }
  g.fillStyle = '#f3e6cf'; g.beginPath(); g.moveTo(98 * u, 822 * u); g.quadraticCurveTo(170 * u, 792 * u, 300 * u, 808 * u); g.quadraticCurveTo(450 * u, 822 * u, 600 * u, 808 * u); g.quadraticCurveTo(730 * u, 792 * u, 802 * u, 822 * u); g.quadraticCurveTo(450 * u, 836 * u, 98 * u, 822 * u); g.fill();
}

// 표지의 금박 그림: 이중 테두리, 가지마다 잎이 난 전나무, 글씨
function cover(g, w, h, name) {
  const u = w / 900; g.lineCap = g.lineJoin = 'round';
  const frame = (m, t, r) => { g.lineWidth = t * u; g.beginPath(); const a = m * u, q = r * u, x1 = w - a, y1 = h - a; g.moveTo(a + q, a); g.lineTo(x1 - q, a); g.arc(x1, a, q, Math.PI, Math.PI / 2, true); g.lineTo(x1, y1 - q); g.arc(x1, y1, q, -Math.PI / 2, Math.PI, true); g.lineTo(a + q, y1); g.arc(a, y1, q, 0, -Math.PI / 2, true); g.lineTo(a, a + q); g.arc(a, a, q, Math.PI / 2, 0, true); g.closePath(); g.stroke(); };
  frame(42, 7, 62); frame(62, 2.4, 62);
  const flake = (x, y, r, t) => { g.lineWidth = t; for (let k = 0; k < 6; k++) { g.save(); g.translate(x, y); g.rotate(k * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); for (const [a, b] of [[.45, .26], [.7, .2]]) { g.moveTo(0, -r * a); g.lineTo(r * b, -r * (a + b * .75)); g.moveTo(0, -r * a); g.lineTo(-r * b, -r * (a + b * .75)); } g.stroke(); g.restore(); } };
  for (const [x, y, q, a] of SPRIGS) holly(g, x * u, y * u, q * u, a, true); for (const [x, y] of HUTS) for (const s of [-1, 1]) g.fillRect((x + s * 11 - 6) * u, (y - 30) * u, 12 * u, 14 * u);
  const cx = w / 2, top = 205 * u, bot = 725 * u, r = rng(31);
  g.lineWidth = 4 * u; g.beginPath(); g.moveTo(cx, top); g.lineTo(cx, bot + 46 * u); g.stroke();
  for (let i = 0; i < 13; i++) for (const s of [-1, 1]) {
    const k = i / 12, y = lerp(top + 26 * u, bot, k), L = lerp(34, 236, Math.pow(k, .92)) * u * (.94 + r() * .1), dx = s * L, dy = L * .3, at = t => [cx + dx * t, y + dy * t * t * 1.25 - L * .05 * t];
    g.lineWidth = 2.8 * u; g.beginPath(); g.moveTo(...at(0)); for (let t = .1; t <= 1.001; t += .1) g.lineTo(...at(t)); g.stroke();
    const n = Math.round(L / (10.5 * u)); for (let j = 1; j <= n; j++) for (const q of [-1, 1]) { const t = j / n, [x, Y] = at(t), a = Math.atan2(dy * 2.5 * t - L * .05, dx) + q * s * .72, l = lerp(24, 11, t) * u; g.beginPath(); g.moveTo(x, Y); g.quadraticCurveTo(x + Math.cos(a - .18 * q * s) * l * .6, Y + Math.sin(a - .18 * q * s) * l * .6, x + Math.cos(a) * l, Y + Math.sin(a) * l); g.lineWidth = 2.6 * u; g.stroke(); }
    if (i > 1 && i % 2 === (s > 0 ? 0 : 1)) { const [x, Y] = at(.98); g.beginPath(); g.arc(x, Y + 17 * u, 9.5 * u, 0, 7); g.fill(); }
  }
  g.save(); g.translate(cx, top - 30 * u); g.beginPath(); for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8 - Math.PI / 2, q = (k % 2 ? 10 : k % 4 ? 26 : 50) * u; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); g.restore();
  for (let i = 0; i < 34; i++) { const x = lerp(110, 790, r()), y = lerp(130, 600, r()), k = clamp((y - 205) / 520); if (Math.abs(x - 450) < 90 + k * 210 || (y < 270 && Math.abs(x - 450) > 190)) continue; r() < .3 ? flake(x * u, y * u, (9 + r() * 9) * u, 2 * u) : (g.beginPath(), g.arc(x * u, y * u, (2 + r() * 2.6) * u, 0, 7), g.fill()); }
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `800 ${90 * u}px "SUIT Variable"`; g.fillText('Merry Christmas', cx, 906 * u, w - 170 * u);
  g.lineWidth = 2 * u; g.beginPath(); g.moveTo(cx - 150 * u, 972 * u); g.lineTo(cx - 22 * u, 972 * u); g.moveTo(cx + 22 * u, 972 * u); g.lineTo(cx + 150 * u, 972 * u); g.stroke(); g.save(); g.translate(cx, 972 * u); g.rotate(Math.PI / 4); g.fillRect(-6 * u, -6 * u, 12 * u, 12 * u); g.restore();
  g.font = `700 ${50 * u}px "SUIT Variable"`; g.fillText(name, cx, 1066 * u, w - 220 * u);
}

/** 밤하늘에 떠 있는 카드. 표지 너머의 뚫린 틀로 겨울밤이 보인다 */
export function makeCard(env) {
  const G = new THREE.Group(), std = o => new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1, ...o });
  // 안쪽 종이 틀. 구멍 너머가 카드 안의 세상이다
  const page = round(W, H, .05); page.holes.push(round(W - .3, H - .3, .1, THREE.Path));
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(page, { depth: .035, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2, curveSegments: 6 }), std({ color: 0xf2e4c8, roughness: .8, envMapIntensity: .4 })); rim.castShadow = rim.receiveShadow = true; G.add(rim);
  const lip = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(round(W - .3, H - .3, .1).getPoints(12).slice(1).map(p => V(p.x, p.y, .045)), true, 'catmullrom', .02), 240, .014, 6, true), std({ color: 0xffc766, metalness: 1, roughness: .28 })); G.add(lip);

  // 휘면서 열리는 표지
  const NX = 28, geo = new THREE.PlaneGeometry(W, H, NX, 1), front = new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1.25, normalScale: new THREE.Vector2(1, 1) }), pos = geo.attributes.position, nor = geo.attributes.normal;
  const inner = std({ ...foil(450, 630, (g, w, h) => { g.lineWidth = 3; g.strokeRect(26, 26, w - 52, h - 52); g.lineWidth = 1.2; g.strokeRect(35, 35, w - 70, h - 70); for (const [x, y, a] of [[56, 56, .785], [w - 56, 56, 2.356], [56, h - 56, -.785], [w - 56, h - 56, -2.356]]) holly(g, x, y, 54, a, true); }, { paper: 0xf4e7cc, r: 1, art: (g, w, h) => { for (const [x, y, a] of [[56, 56, .785], [w - 56, 56, 2.356], [56, h - 56, -.785], [w - 56, h - 56, -2.356]]) holly(g, x, y, 54, a, false); } }), side: THREE.BackSide, envMapIntensity: .8 });
  const leaf = new THREE.Mesh(geo, front), lining = new THREE.Mesh(geo, inner); leaf.castShadow = true; leaf.receiveShadow = lining.receiveShadow = true; front.shadowSide = THREE.DoubleSide; leaf.frustumCulled = lining.frustumCulled = false; G.add(leaf, lining);
  // 금색 밀랍 봉인
  const seal = new THREE.Group(), r0 = rng(12), blob = new THREE.Shape(), amp = Array.from({ length: 5 }, () => r0() * 6.28); for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2, q = .27 + .012 * Math.sin(a * 3 + amp[0]) + .009 * Math.sin(a * 5 + amp[1]) + .006 * Math.sin(a * 9 + amp[2]); blob[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  const wax = std({ color: 0xd9a03f, metalness: .92, roughness: .34, envMapIntensity: 1.2 }), body = new THREE.Mesh(new THREE.ExtrudeGeometry(blob, { depth: .03, bevelEnabled: true, bevelSize: .035, bevelThickness: .04, bevelSegments: 6 }), wax); body.castShadow = true;
  const dent = new THREE.Mesh(new THREE.TorusGeometry(.205, .014, 10, 64), wax); dent.position.z = .072; seal.add(body, dent);
  for (let k = 0; k < 6; k++) for (const [x, y, l, a] of [[0, .085, .155, 0], [.026, .105, .06, -.85], [-.026, .105, .06, .85]]) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(.0105, l, 4, 8), wax), p = V(x, y, 0).applyAxisAngle(V(0, 0, 1), k * Math.PI / 3); b.position.set(p.x, p.y, .074); b.rotation.z = k * Math.PI / 3 + a; seal.add(b); } G.add(seal);
  function open(k) {
    const T = k * 2.86, c = 1.15 * Math.sin(Math.PI * Math.min(1, k * 1.04)); let x = -W / 2, z = .062;
    for (let i = 0; i <= NX; i++) {
      const s = i / NX, a = Math.max(0, T + c * (s - .55)); if (i) { x += Math.cos(a) * W / NX; z += Math.sin(a) * W / NX; }
      for (const j of [i, i + NX + 1]) { pos.setX(j, x); pos.setZ(j, z); nor.setXYZ(j, -Math.sin(a), 0, Math.cos(a)); }
      if (i === NX - 3) { seal.position.set(x - Math.sin(a) * .035, -.12, z + Math.cos(a) * .035); seal.rotation.y = -a; }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }
  open(0);

  const key = new THREE.SpotLight(0xffd9a8, 520, 24, .62, .8, 2); key.position.set(-5, 7.5, 11.5); key.target.position.set(.4, -.2, 0); key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.camera.near = 6; key.shadow.camera.far = 22; key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .02; G.add(key, key.target);
  let maps = null;
  return { group: G, open, name(text) { const m = foil(900, 1260, (g, w, h) => cover(g, w, h, text), { press: 2.4, r: 2, paper: 0x7a0b19, art: tinted }); if (maps) for (const t of new Set([maps.map, maps.roughnessMap, maps.normalMap])) t.dispose(); maps = m; Object.assign(front, m); front.needsUpdate = true; } };
}
