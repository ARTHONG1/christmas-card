import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, lerp, clamp, U, NOISE, TZ, BASE, TALL, girth } from './util.js';
import { BALLS } from './world.js';
import { KINDS, DOLLS, TINTS, LAMPS, MAX, height, angle, near } from './tree.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), TAU = Math.PI * 2;
const OUT = .74, sizeAt = h => lerp(1.36, .92, h / TALL), BIG = k => DOLLS.includes(k) ? 1.32 : 1;
/** 장식의 크기와 가운데 자리. 화면에서 고를 때도 쓴다 */
export const span = i => sizeAt(height(i[2])) * BIG(i[0]);

// ── 장식 재질 하나로 모두 그린다. 꼭짓점마다 색·금속성·거칠기를 품고, 고른 색은 장식마다 따로 받는다
// 색 칸: 0 정한 색, 1 고른 색, 2 고른 색에 투명 광택, 3 고른 색에 글리터, -1 정한 색에 투명 광택
function paint(env) {
  const m = new THREE.MeshPhysicalMaterial({ envMap: env, envMapIntensity: 1.25, side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: .05 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCol, aMat; attribute vec4 aTint; varying vec3 vCol, vMat, vP; varying float vGl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vCol = mix(aCol, aTint.rgb, clamp(aMat.x, 0., 1.)); vMat = aMat; vGl = aTint.a;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol, vMat, vP; varying float vGl; uniform float uTime;' + NOISE).replace('#include <color_fragment>', FUZZ).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.z;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= coat;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y-2.*hot;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal+nap);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vCol*(vGl+hot*(hot > 2. ? .9+.22*sin(uTime*11.+vGl*90.)*sin(uTime*7.3) : .8)) + vCol*woolly*.42*pow(1.-clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.2);'); s.uniforms.uTime = U.uTime;
  }; return m;
}
// 금속성 칸에 2씩 더한 만큼 스스로 빛난다(코, 불꽃). 가까이 보면 털이 한 올씩 보이고 멀면 부드럽게 뭉개진다
const FUZZ = `float skin = floor(vMat.x+.5), glit = step(2.5, skin), coat = max(step(1.5, skin)-glit, step(skin, -.5)), hot = floor((vMat.y+.01)/2.), woolly = smoothstep(.88, .93, vMat.z); vec3 nap = vec3(0.); float tone = 1.;
if(woolly > 0.){ float k = woolly*(1.-smoothstep(.25, .9, length(fwidth(vP))*62.)); vec3 q = vP*vec3(74., 52., 74.); if(k > .01) nap = (vec3(vn3(q), vn3(q+17.), vn3(q+41.))-.5)*1.5*k; tone = .9+.2*vn3(vP*19.)+nap.x*.22; }
if(glit > 0.){ float k = 1.-smoothstep(.35, 1.3, length(fwidth(vP))*64.); vec3 q = floor(vP*64.); vec3 r = vec3(vn3(q), vn3(q+31.), vn3(q+67.)); nap = (r-.5)*1.7*k; tone = .8+.55*r.y*r.y*k+.18*(1.-k); }
diffuseColor.rgb = vCol*tone;`;
const spec = (hex, tint, metal, rough) => ({ c: new THREE.Color(hex), tint, metal, rough });
const TINT = spec(0xffffff, 2, .62, .3), GLIT = spec(0xffffff, 3, .9, .3), CANDY = spec(0xffffff, 2, 0, .34), SATIN = spec(0xffffff, 1, .22, .36), WOOL = spec(0xffffff, 1, 0, .82), GOLD = spec(0xf0c06a, 0, 1, .26), CREAM = spec(0xfff4e0, 0, .05, .5), SNOW = spec(0xf4f7fc, 0, 0, .7), COAL = spec(0x120d0c, -1, .1, .4), COOKIE = spec(0x9a5522, 0, 0, .82), CARROT = spec(0xe8641e, 0, 0, .6);
/** 도형에 재질을 입힌다. how가 함수면 삼각형마다 무게중심을 보고 고른다 */
function part(g, how, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  g = g.index ? g.toNonIndexed() : g; const uv = g.attributes.uv, n = g.attributes.position.count, col = new Float32Array(n * 3), mat = new Float32Array(n * 3), p = g.attributes.position;
  for (let i = 0; i < n; i += 3) { const s = typeof how === 'function' ? how((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, uv ? (uv.getX(i) + uv.getX(i + 1) + uv.getX(i + 2)) / 3 : 0, uv ? (uv.getY(i) + uv.getY(i + 1) + uv.getY(i + 2)) / 3 : 0) : how; for (let j = i; j < i + 3; j++) { col.set([s.c.r, s.c.g, s.c.b], j * 3); mat.set([s.tint, s.metal, s.rough], j * 3); } }
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(mat, 3));
  return g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
}
const ball = (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h), pill = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10), slab = (s, d, b, n = 4) => { const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: n, curveSegments: 14 }); g.translate(0, 0, -d / 2); return g; };
const ring = (y = 0) => part(new THREE.TorusGeometry(.055, .012, 8, 20), GOLD, 0, y, 0), cap = y => [part(new THREE.CylinderGeometry(.075, .085, .075, 18), GOLD, 0, y, 0), ring(y + .075)];
const bow = (s, how, y = 0, z = 0) => { const L = q => { const g = new THREE.TorusGeometry(.17 * s, .052 * s, 10, 30); g.scale(1.2, .78, 1.9); return part(g, how, q * .2 * s, y + .05 * s, z, .15, q * -.25, q * .42); }, T = q => part(new RoundedBoxGeometry(.13 * s, .36 * s, .03 * s, 2, .012 * s), how, q * .12 * s, y - .19 * s, z, 0, 0, q * .42); const k = ball(.085 * s, 16, 12); k.scale(1, 1.05, .95); return [L(-1), L(1), T(-1), T(1), part(k, how, 0, y + .01 * s, z + .05 * s)]; };

// 열여섯 가지 장식. 매다는 고리가 원점이고 몸통은 그 아래에 온다
const MAKE = [
  () => [part(ball(.36, 40, 28), TINT, 0, -.48, 0), ...cap(-.1)],
  () => [part(ball(.36, 60, 48), (x, y, z) => { const b = Math.abs(y), a = Math.atan2(z, x), zig = .06 * Math.abs(((a * 7 / Math.PI) % 1 + 1) % 1 * 2 - 1); return b < .035 + zig ? CREAM : b > .16 && b < .185 || b > .25 && b < .265 ? GOLD : TINT; }, 0, -.48, 0), ...cap(-.1)],
  () => { const p = [[0, .30], [.05, .30], [.11, .27], [.15, .2], [.175, .08], [.205, -.06], [.26, -.18], [.33, -.25], [.335, -.285], [.3, -.28], [.24, -.2], [.17, -.04], [.12, .18], [0, .24]].map(q => new THREE.Vector2(...q)); return [part(new THREE.LatheGeometry(new THREE.SplineCurve(p).getPoints(44), 44), (x, y) => y > -.13 && y < -.1 || y > -.16 && y < -.148 ? GOLD : GLIT, 0, -.45, 0), part(ball(.075, 18, 14), GOLD, 0, -.76, 0), ring(-.09)]; },
  () => { const c = new THREE.CatmullRomCurve3([V(.13, -.92, 0), V(.13, -.6, 0), V(.13, -.32, 0), V(.1, -.17, 0), V(-.02, -.1, 0), V(-.15, -.15, 0), V(-.2, -.3, 0)]), s = (x, y, z, u, v) => { const k = ((u * 7.5 + v) % 1 + 1) % 1; return k < .46 || k > .66 && k < .74 ? CANDY : spec(0xfffaf2, -1, 0, .4); }; return [part(new THREE.TubeGeometry(c, 130, .068, 20), s), part(ball(.068, 16, 12), CREAM, .13, -.92, 0), part(ball(.068, 16, 12), CREAM, -.2, -.3, 0), ...bow(.62, GOLD, -.42, .07).map(g => g.translate(.13, 0, 0)), ring(-.02)]; },
  () => bow(1.5, SATIN, -.4),
  () => { const P = Array.from({ length: 10 }, (_, k) => { const a = k * Math.PI / 5 + Math.PI / 2, r = k % 2 ? .175 : .43; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), pos = []; for (let k = 0; k < 10; k++) { const a = P[k], b = P[(k + 1) % 10]; pos.push(...a, ...b, 0, 0, .14, ...b, ...a, 0, 0, -.14); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return [part(g, GLIT, 0, -.5, 0), ring(-.04)]; },
  () => { const l = [], how = GLIT; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, add = (r, len, t, b) => { const g = pill(t, len); g.translate(0, len / 2, 0); g.rotateZ(b); g.translate(0, r, 0); g.rotateZ(a); l.push(part(g, how, 0, -.5, 0)); }; add(0, .37, .024, 0); for (const [r, s] of [[.14, .1], [.24, .12]]) for (const q of [-1, 1]) add(r, s, .017, q * .95); const t = ball(.036, 12, 10); t.translate(0, .4, 0); t.rotateZ(a); l.push(part(t, GOLD, 0, -.5, 0)); } l.push(part(ball(.06, 16, 12), GOLD, 0, -.5, 0), ring(-.03)); return l; },
  () => { const l = [], b = (g, x, y, z = 0, rz = 0) => l.push(part(g, COOKIE, x, y, z, 0, 0, rz)), flat = g => { g.scale(1, 1, .42); return g; }; b(flat(ball(.185, 26, 20)), 0, -.27); const t = flat(pill(.165, .16)); b(t, 0, -.55); for (const q of [-1, 1]) { b(flat(pill(.075, .2)), q * .2, -.46, 0, q * 1.12); b(flat(pill(.09, .19)), q * .11, -.76, 0, q * .28); const w = new THREE.TorusGeometry(.055, .013, 6, 14, Math.PI); l.push(part(w, SNOW, q * .29, -.5, .035, 0, 0, q * -.5), part(w.clone(), SNOW, q * .14, -.87, .04), part(ball(.022, 10, 8), COAL, q * .065, -.235, .07)); }
    l.push(part(new THREE.TorusGeometry(.075, .012, 6, 18, Math.PI), SNOW, 0, -.275, .072, 0, 0, Math.PI)); for (const y of [-.46, -.55, -.64]) l.push(part(ball(.032, 12, 10), spec(0xffffff, 1, .1, .25), 0, y, .068)); l.push(...bow(.42, SATIN, -.4, .075), ring(-.04)); return l; },
  () => [part(new RoundedBoxGeometry(.56, .5, .56, 4, .03), SATIN, 0, -.53, 0), part(new RoundedBoxGeometry(.1, .52, .585, 2, .012), GOLD, 0, -.53, 0), part(new RoundedBoxGeometry(.585, .52, .1, 2, .012), GOLD, 0, -.53, 0), ...bow(.78, GOLD, -.2), ring(-.02)],
  () => { const s = new THREE.Shape(); s.moveTo(-.13, .3); s.lineTo(.13, .3); s.lineTo(.13, -.02); s.bezierCurveTo(.14, -.12, .3, -.13, .34, -.22); s.bezierCurveTo(.38, -.36, .24, -.4, .1, -.38); s.bezierCurveTo(-.08, -.36, -.15, -.28, -.13, -.1); s.closePath(); return [part(slab(s, .09, .04, 5), (x, y) => x > .22 || x < -.02 && y < -.24 ? CREAM : WOOL, -.05, -.45, 0), part(new RoundedBoxGeometry(.38, .15, .24, 4, .06), SNOW, -.05, -.16, 0), ring(-.05)]; },
  () => [part(ball(.255, 30, 22), SNOW, 0, -.68, 0), part(ball(.18, 28, 20), SNOW, 0, -.34, 0), part(new THREE.TorusGeometry(.15, .05, 10, 28), WOOL, 0, -.475, 0, Math.PI / 2), part(new RoundedBoxGeometry(.09, .24, .05, 3, .02), WOOL, .09, -.58, .235, -.2, 0, .12), part(new THREE.ConeGeometry(.026, .15, 10), CARROT, 0, -.345, .235, Math.PI / 2), ...[-1, 1].map(q => part(ball(.021, 10, 8), COAL, q * .062, -.29, .165)), ...[-.62, -.73].map(y => part(ball(.025, 10, 8), COAL, 0, y, .25)), part(new THREE.CylinderGeometry(.2, .2, .025, 26), COAL, 0, -.19, 0), part(new THREE.CylinderGeometry(.12, .125, .17, 24), COAL, 0, -.1, 0), part(new THREE.CylinderGeometry(.128, .128, .045, 24), WOOL, 0, -.155, 0), ring(.02)],
  () => { return [part(slab(heart(), .05, .085, 8), TINT, 0, -.48, 0), ring(-.17), part(new THREE.CylinderGeometry(.008, .008, .16, 6), GOLD, 0, -.07, 0)]; },
];

// ── 인형. 털은 거칠기 .95로 두면 셰이더가 보송하게 그린다
const fur = hex => spec(hex, 0, 0, .95), PINK = fur(0xf08a94), NOSE = spec(0xe60d1b, -1, 2, .3), GLINT = spec(0xffffff, 0, 2, .2), SILVER = spec(0xe8dcc8, 0, .72, .34);
const egg = (r, sx, sy, sz, how, x, y, z, rx = 0, ry = 0, rz = 0, w = 16, h = 12) => { const g = ball(r, w, h); g.scale(sx, sy, sz); return part(g, how, x, y, z, rx, ry, rz); };
const tube = (pts, r, how, n = 18, m = 10) => { const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), e = pts.at(-1); return [part(new THREE.TubeGeometry(c, n, r, m), how), part(ball(r, m, 8), how, ...e)]; };
const both = f => [-1, 1].flatMap(f);
/** 큰 머리, 통통한 배, 짧은 팔다리. 얼굴은 아래로 모아 어려 보이게 한다 */
function plush(coat, light, pad) {
  return [
    egg(.29, 1.13, 1, 1, coat, 0, -.37, 0, 0, 0, 0, 30, 22), egg(.25, 1.08, 1, .98, coat, 0, -.79, 0, 0, 0, 0, 24, 18), egg(.18, 1.02, 1.05, .6, light, 0, -.79, .155, 0, 0, 0, 20, 14),
    egg(.125, 1.12, .8, .74, light, 0, -.455, .245, 0, 0, 0, 20, 14),
    ...both(q => [
      egg(.082, .95, 1.6, .95, coat, q * .245, -.71, .1, -.5, 0, q * .62), egg(.112, 1, 1.08, 1.12, coat, q * .165, -.965, .16, -.25, q * .22, 0), egg(.062, 1, 1.08, .4, pad, q * .185, -.965, .275, -.1, q * .3, 0),
      egg(.043, .92, 1.16, .7, COAL, q * .128, -.375, .262, 0, q * .42, 0), egg(.0135, 1, 1, .7, GLINT, q * .128 + .014, -.357, .295), egg(.05, 1.15, .75, .4, PINK, q * .213, -.45, .205, 0, q * .8, 0),
    ]),
    part(new THREE.TorusGeometry(.028, .0075, 6, 12, Math.PI), COAL, -.027, -.478, .336, 0, 0, Math.PI), part(new THREE.TorusGeometry(.028, .0075, 6, 12, Math.PI), COAL, .027, -.478, .336, 0, 0, Math.PI),
  ];
}
const scarf = () => [part(new THREE.TorusGeometry(.17, .06, 12, 30), WOOL, 0, -.61, .01, Math.PI / 2 + .1), part(new RoundedBoxGeometry(.105, .25, .05, 3, .022), WOOL, .115, -.735, .235, -.28, .2, .16), part(new RoundedBoxGeometry(.108, .035, .054, 2, .012), CREAM, .131, -.815, .259, -.28, .2, .16)];
const heart = () => { const s = new THREE.Shape(); s.moveTo(0, -.3); s.bezierCurveTo(-.12, -.18, -.33, -.04, -.31, .13); s.bezierCurveTo(-.29, .3, -.07, .3, 0, .15); s.bezierCurveTo(.07, .3, .29, .3, .31, .13); s.bezierCurveTo(.33, -.04, .12, -.18, 0, -.3); return s; };
MAKE.push(
  // 순록: 반짝이는 뿔과 빨간 코
  () => { const coat = fur(0xa9682f), light = fur(0xf6e3c6); return [...plush(coat, light, fur(0x5d3519)), egg(.075, 1.08, .92, .9, NOSE, 0, -.415, .345, 0, 0, 0, 20, 16), ...scarf(), part(ball(.052, 16, 12), GOLD, -.02, -.665, .225),
    ...both(q => [egg(.085, 1.5, .74, .5, coat, q * .355, -.27, 0, 0, q * -.3, q * .32), egg(.052, 1.5, .7, .4, PINK, q * .36, -.27, .028, 0, q * -.3, q * .32),
      ...tube([[q * .1, -.13, 0], [q * .17, -.02, -.01], [q * .235, .1, 0], [q * .22, .25, .03]], .031, SILVER), ...tube([[q * .165, -.03, 0], [q * .27, .015, .03], [q * .345, .085, .05]], .025, SILVER, 10), ...tube([[q * .228, .09, 0], [q * .3, .14, -.01], [q * .335, .215, 0]], .022, SILVER, 10)]), ring(-.045)]; },
  // 토끼: 한쪽이 접힌 긴 귀, 두 손에 든 하트
  () => { const coat = fur(0xfaf1e8), ear = p => tube(p, .068, coat, 22, 12), pink = p => tube(p, .036, PINK, 20, 8); const h = slab(heart(), .05, .085, 5); h.scale(.36, .36, .5); return [...plush(coat, fur(0xffffff), PINK), egg(.034, 1.25, .85, .8, spec(0xe8556a, 0, 0, .3), 0, -.425, .34), part(h, TINT, 0, -.755, .29, -.12),
    ...ear([[-.11, -.15, 0], [-.145, .03, -.01], [-.165, .2, 0], [-.15, .33, .01]]), ...pink([[-.115, -.1, .038], [-.147, .04, .036], [-.165, .19, .045], [-.153, .3, .052]]), ...ear([[.11, -.15, 0], [.155, .03, -.01], [.225, .17, .01], [.33, .17, .06], [.385, .06, .1]]), ...pink([[.122, -.09, .04], [.163, .04, .036], [.232, .14, .056], [.32, .145, .102], [.366, .06, .142]]), ...bow(.62, SATIN, -.6, .2), ring(-.045)]; },
  // 곰: 동그란 귀와 목도리
  () => { const coat = fur(0xcf8a45), light = fur(0xfbe6c4); return [...plush(coat, light, light), egg(.045, 1.3, .9, .8, COAL, 0, -.412, .342), ...both(q => [egg(.115, 1, 1, .58, coat, q * .235, -.155, -.01, 0, 0, 0, 20, 14), egg(.07, 1, 1, .4, PINK, q * .235, -.155, .05)]), ...scarf(), ring(-.05)]; },
  // 촛불: 금 받침 위의 굵은 초
  () => { const wax = spec(0xffffff, 1, .02, .42), p = [[0, .24], [.05, .235], [.1, .25], [.135, .262], [.15, .235], [.152, -.24], [.13, -.26], [0, -.26]].map(q => new THREE.Vector2(...q)), f = [[0, .16], [.012, .1], [.036, .02], [.044, -.04], [.03, -.08], [0, -.095]].map(q => new THREE.Vector2(...q)), dish = [[0, -.02], [.2, -.02], [.25, .03], [.262, .025], [.21, -.05], [.05, -.06], [.03, -.12], [0, -.13]].map(q => new THREE.Vector2(...q));
    return [part(new THREE.LatheGeometry(p, 32), wax, 0, -.6, 0), part(new THREE.CylinderGeometry(.008, .008, .07, 6), COAL, 0, -.335, 0), part(new THREE.LatheGeometry(new THREE.SplineCurve(f).getPoints(18), 16), spec(0xffb347, 0, 10, .5), 0, -.225, 0), part(new THREE.LatheGeometry(dish, 32), GOLD, 0, -.86, 0), ...both(q => [part(ball(.04, 12, 10), WOOL, q * .07, -.83, .2)])]; },
);

// ── 트리를 감는 줄
const strand = k => { const h = .75 + 11.4 * k, a = (1 - (1 - k) ** 1.35) * TAU * 7.6, r = girth(h) + .7 + .1 * Math.sin(a * 5); return V(Math.sin(a) * r, BASE + h - .16 * Math.abs(Math.sin(a * 2.5)), TZ + Math.cos(a) * r); };
const evenly = gap => { const out = [], N = 5200; let was = strand(0), d = 0; out.push(was); for (let i = 1; i <= N; i++) { const p = strand(i / N); d += p.distanceTo(was); was = p; if (d >= gap) { out.push(p); d = 0; } } return out; };
function rope(kind, mat, geos) {
  const r = rng(kind * 31), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const many = (g, n, at) => { const m = new THREE.InstancedMesh(g, mat, n), tint = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const [p, q, s, c, glow = 0] = at(i); m.setMatrixAt(i, M.compose(p, q, s)); tint.set([c.r, c.g, c.b, glow], i * 4); } g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 4)); m.frustumCulled = false; return m; }, turn = () => Q.setFromEuler(E.set(r() * 6, r() * 6, r() * 6)), C = h => new THREE.Color(h), one = V(1, 1, 1);
  if (kind === 1) { const at = evenly(.2), c = C(0xf3c260); return [many(part(ball(1, 12, 9), spec(0xffffff, 1, .95, .2)), at.length, i => [at[i], turn(), V(1, 1, 1).multiplyScalar(i % 7 ? .076 : .12), c])]; }
  if (kind === 4) { const at = evenly(.21), puff = new THREE.IcosahedronGeometry(1, 2), p = puff.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), k = 1 + .28 * Math.sin(v.x * 5 + 1) * Math.sin(v.y * 6) * Math.sin(v.z * 5 + 2) + .14 * Math.sin(v.x * 9 + v.y * 7); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } puff.computeVertexNormals(); const a = C(0xfff0cf), b = C(0xb50f1e); return [many(part(puff, spec(0xffffff, 1, 0, .55)), at.length, i => [at[i], turn(), V(1, 1, 1).multiplyScalar(i % 4 === 3 ? .082 : .105 + r() * .03), i % 4 === 3 ? b : a])]; }
  if (kind === 5) { const at = evenly(.66), dots = evenly(.13), g = geos[5].clone(), c = C(0xffcf73); return [many(g, at.length, i => [at[i].clone().add(V(0, .2, 0)), Q.setFromAxisAngle(Y, Math.atan2(at[i].x, at[i].z - TZ)), V(1, 1, 1).multiplyScalar(i % 2 ? .34 : .5), c, .12]), many(part(ball(1, 6, 5), GOLD), dots.length, i => [dots[i], Q.identity(), V(.022, .022, .022), c])]; }
  if (kind === 3) { const at = evenly(.032), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.014, 0, 0, .014, 0, 0, 0, .3, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, .3, 1], 3)); const a = C(0xe9f0fa), b = C(0xb9cbe6); return [many(part(g, spec(0xffffff, 1, .95, .24)), at.length, i => [at[i], turn(), V(1, .65 + r() * .6, 1), r() < .7 ? a : b])]; }
  // 리본: 물결치며 비틀리는 띠. 가장자리에 금실을 둔다
  const N = 1500, W = [-.17, -.145, .145, .17], pos = [], idx = []; for (let i = 0; i <= N; i++) { const k = i / N, p = strand(k), a = Math.atan2(p.x, p.z - TZ), tw = .55 * Math.sin(k * 150), up = V(Math.sin(a) * Math.sin(tw), Math.cos(tw), Math.cos(a) * Math.sin(tw)); for (const w of W) { const v = p.clone().addScaledVector(up, w); pos.push(v.x, v.y, v.z); } if (i < N) for (let j = 0; j < 3; j++) { const q = i * 4 + j; idx.push(q, q + 4, q + 1, q + 1, q + 4, q + 5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); let n = 0; return [many(part(g, () => (n++ >> 1) % 3 === 1 ? SATIN : GOLD), 1, () => [V(0, 0, 0), Q.identity(), one, C(0xb4101f)])];
}

/** 글자 방울을 가리지 않도록 살짝 비켜 준다 → [높이, 각도] 칸 */
export function settle(h, a) {
  for (let n = 0; n < 3; n++) for (const b of BALLS) { const r = girth(h) + OUT, need = .72 + .4 * sizeAt(h); let da = ((a - b.a + Math.PI) % TAU + TAU) % TAU - Math.PI, x = da * r, y = h - b.h; const d = Math.hypot(x, y); if (d >= need) continue; const k = need / Math.max(d, .01); if (d < .05) x = .05; a = b.a + x * k / r; h = b.h + y * k; }
  return near(clamp(h, .7, 12.2), a);
}
/** 알아서 꾸미기. 어울리는 색끼리 묶어 나무 둘레에 고르게 흩는다 */
export function auto(seed, n = 44) {
  const r = rng(seed), pick = a => a[r() * a.length | 0], [tints, kinds, rope, lamp, top] = [[[0, 0, 1, 0, 1], [0, 0, 1, 2, 4, 5, 15, 0], 1, 0, 0], [[2, 5, 4, 2], [0, 1, 5, 6, 10, 2], 3, 3, 1], [[6, 2, 1, 6], [0, 1, 4, 11, 5, 6], 1, 4, 3], [[0, 3, 1, 4, 6], [0, 1, 3, 7, 8, 9, 10, 2], 4, 2, 0], [[0, 3, 1], [0, 1, 2, 3, 7, 9, 5], 2, 0, 2]][seed % 5], items = [], off = r() * TAU;
  for (let i = 0; i < n; i++) { const k = (i + .5) / n, h = clamp(TALL * (1 - Math.sqrt(1 - k * .97)) * .97 + .8, .9, 11.9); items.push([i % 5 === 2 ? DOLLS[(i / 5 | 0) % 3] : i % 9 === 4 ? 15 : i % 3 ? pick(kinds) : r() < .7 ? 0 : 1, pick(tints), ...settle(h, off + i * 2.39996 + (r() - .5) * .25)]); } return { lamp, rope, top, items };
}

export function makeDress(env, world) {
  const G = new THREE.Group(), mat = paint(env), geos = MAKE.map(f => mergeGeometries(f())), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = V(), S = V(), Z = V(0, 0, 1), colour = TINTS.map(t => new THREE.Color(t[1]));
  const sets = geos.map(g => { g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)); const m = new THREE.InstancedMesh(g, mat, MAX); m.count = 0; m.frustumCulled = false; G.add(m); return m; }); world.spin.add(G);
  // 색만 다른 한 벌짜리 도형. 꼭대기 장식과 고르는 그림에 쓴다
  const single = (k, c, glow = 0) => { const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'aCol', 'aMat']) g.setAttribute(n, geos[k].attributes[n]); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array([c.r, c.g, c.b, glow]), 4)); const m = new THREE.InstancedMesh(g, mat, 1); m.setMatrixAt(0, M.identity()); m.frustumCulled = false; return m; };
  const tops = [world.star.body, ...[[6, 0xe6f1ff, .5], [4, 0xc01224, .25], [11, 0xe0203c, .4]].map(([k, c, g]) => { const m = single(k, new THREE.Color(c), g); m.scale.setScalar(2.1); m.position.y = 1.02; m.visible = false; world.star.G.add(m); return m; })];
  let tree = null, age = new Map(), ropes = [], kind = -1, mark = null, t = 0;
  const lamps = i => { const h = LAMPS[i][1], m = [0, 0, 0]; U.uHue.value.forEach((v, k) => { v.set(...h[k % h.length]); v.toArray().forEach((x, j) => { m[j] += x / 4; }); }); const top = Math.max(...m); U.uPool.value.set(...m.map(x => x / top)); world.warm.color.setRGB(...m.map(x => lerp(x / top, 1, .22))); };
  const posOf = (i, out = P) => { const h = height(i[2]), a = angle(i[3]), r = girth(h) + OUT; return out.set(Math.sin(a) * r, BASE + h, TZ + Math.cos(a) * r); };
  return {
    get tree() { return tree; }, posOf, mark(i) { mark = i; },
    /** how: pop 하나씩 달랑, drop 옮겨 놓고 흔들, rain 아래에서 위로 차례차례, 없으면 바로 */
    set(next, how) {
      const old = age; age = new Map(); tree = next; mark = null; const T = next ?? { lamp: 0, rope: 0, top: 0, items: [] };
      T.items.forEach((i, n) => age.set(i, old.get(i) ?? (how === 'pop' ? 0 : how === 'drop' ? .28 : how === 'rain' ? -n * .045 : 99))); lamps(T.lamp); tops.forEach((m, i) => { m.visible = i === T.top; });
      if (kind !== T.rope) { kind = T.rope; ropes.forEach(m => { G.remove(m); m.geometry.dispose(); m.dispose(); }); ropes = kind ? rope(kind, mat, geos) : []; ropes.forEach(m => G.add(m)); }
    },
    step(dt) {
      t += dt; const n = sets.map(() => 0); if (tree) for (const i of tree.items) {
        const g = age.get(i) + dt, [k, c, h8, a8] = i, h = height(h8), m = sets[k], j = n[k]++; age.set(i, g); const pop = g < 0 ? 0 : g > 3 ? 1 : 1 - Math.exp(-6 * g) * Math.cos(11 * g), w = sizeAt(h) * BIG(k), s = w * Math.max(pop, .0001), swing = g > 0 && g < 4 ? .5 * Math.exp(-g * 1.7) * Math.sin(g * 8) : 0;
        posOf(i).y += .52 * w; Q.setFromAxisAngle(Y, angle(a8) + .12 * Math.sin(t * .5 + a8)); Q.multiply(Q2.setFromAxisAngle(Z, swing + .035 * Math.sin(t * .9 + h8))); m.setMatrixAt(j, M.compose(P, Q, S.set(s, s, s)));
        const q = colour[c]; m.geometry.attributes.aTint.setXYZW(j, q.r, q.g, q.b, i === mark ? .5 + .3 * Math.sin(t * 6) : g > 0 && g < 2 ? .7 * Math.exp(-g * 2.4) : .015);
      }
      sets.forEach((m, k) => { if (m.count || n[k]) { m.count = n[k]; m.instanceMatrix.needsUpdate = m.geometry.attributes.aTint.needsUpdate = true; } });
    },
    /** 고르는 단추에 넣을 작은 그림들. 같은 3D 장식을 한 장에 모아 그린 뒤 나눈다 */
    thumbs(renderer, scene, lamps, tint) {
      const N = 132, X = 4, R = 4, cam = new THREE.OrthographicCamera(-X / 2, X / 2, R / 2, -R / 2, .1, 20), at = V(0, -400, 0), hold = scene.background, list = KINDS.map((_, k) => { const m = single(k, colour[tint], .02); m.position.set(k % X - (X - 1) / 2, (R - 1) / 2 - (k / X | 0) + (DOLLS.includes(k) ? .28 : .43), 0).add(at); m.scale.setScalar(DOLLS.includes(k) ? .7 : .9); m.rotation.set(.12, DOLLS.includes(k) ? -.2 : -.42, 0); m.layers.set(3); scene.add(m); return m; });
      cam.position.copy(at).setZ(8); cam.layers.set(3); lamps.forEach(l => l.layers.enable(3)); const rt = new THREE.WebGLRenderTarget(N * X, N * R, { type: THREE.HalfFloatType, samples: 4 }), keep = renderer.shadowMap.autoUpdate, clear = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
      renderer.shadowMap.autoUpdate = false; scene.background = null; renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); const d = new Uint16Array(N * X * N * R * 4); renderer.readRenderTargetPixels(rt, 0, 0, N * X, N * R, d); renderer.setRenderTarget(null); renderer.setClearColor(clear, ca); scene.background = hold; renderer.shadowMap.autoUpdate = keep; rt.dispose(); list.forEach(m => { scene.remove(m); m.geometry.dispose(); });
      const f = THREE.DataUtils.fromHalfFloat, film = x => Math.pow(clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14)), 1 / 2.2) * 255;
      return KINDS.map((_, k) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), x0 = k % X * N, y0 = (R - 1 - (k / X | 0)) * N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = ((y0 + N - 1 - y) * N * X + x0 + x) * 4, o = (y * N + x) * 4, a = f(d[s + 3]); if (a < .01) continue; for (let j = 0; j < 3; j++) im.data[o + j] = film(f(d[s + j]) / a * 1.25); im.data[o + 3] = Math.min(1, a) * 255; } g.putImageData(im, 0, 0); return c; });
    },
  };
}
