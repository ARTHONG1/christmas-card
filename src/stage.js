import * as THREE from 'three';
import { U, FOV, TAN, TZ, BASE, TALL, clamp, lerp, smooth, ease, girth, road } from './util.js';
import { makePost } from './post.js';
import { makeCard } from './card.js';
import { makeVista } from './vista.js';
import { makeDress, span } from './dress.js';
import { angle } from './tree.js';
import { makeEnv, makeWorld, makeBurst, realEnv, BALLS, HOME } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), wait = () => new Promise(r => setTimeout(r, 0)), TAU = Math.PI * 2;
const pose = (p, tgt, sx, sy, f, ap) => ({ p, tgt, sx, sy, f, ap });
const mix = (a, b, k) => pose(a.p.clone().lerp(b.p, k), a.tgt.clone().lerp(b.tgt, k), lerp(a.sx, b.sx, k), lerp(a.sy, b.sy, k), lerp(a.f, b.f, k), lerp(a.ap, b.ap, k));
const ENTER = 8.4, FLY = 2.3, OUT = 4.2, DRONE = 12.2, LAND = 11.3;
/** 시간표가 붙은 점들을 부드럽게 잇는다. K: [시각, ...값] */
function glide(K, t) {
  let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], k = clamp((t - a[0]) / h), k2 = k * k, k3 = k2 * k;
  const slope = (j, c) => { if (j === K.length - 1) return 0; const p = K[Math.max(0, j - 1)], n = K[j + 1]; return (n[c] - p[c]) / (n[0] - p[0]); };
  return a.map((_, c) => c ? (2 * k3 - 3 * k2 + 1) * a[c] + (k3 - 2 * k2 + k) * h * slope(i, c) + (3 * k2 - 2 * k3) * b[c] + (k3 - k2) * h * slope(i + 1, c) : t);
}

/**
 * 카드 한 장의 무대. 드론 → 트리 앞에 카드가 뜸 → 표지가 열림 → 안으로 들어감 → 방울을 따라 메시지 → 전경. 따로 트리 꾸미기
 * hooks: land(), open(), inside(), glow(), line(i), leave(i), end()
 */
export async function makeStage(canvas, { name, tree, hooks = {}, calm = false, progress = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.setPixelRatio(1);
  const small = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700, budget = small ? 1.25e6 : 2.3e6;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, .1, 420); scene.background = new THREE.Color(0x02040a);
  progress(.1); await wait(); const env = makeEnv(renderer);
  progress(.2); await wait(); const card = makeCard(env); card.name(name);
  progress(.4); await wait(); const world = makeWorld(env, !small), burst = makeBurst(small ? 200 : 320); world.group.add(burst.m);
  progress(.6); await wait(); const vista = makeVista(!small);
  progress(.7); await wait(); const dress = makeDress(env, world); dress.set(tree ?? null);
  scene.add(card.group, world.group, vista.group);
  // 조명은 늘 켜 둔다. 켜고 끌 때마다 재질을 다시 컴파일하느라 화면이 멈추는 것을 막는다
  const lamps = []; for (const g of [card.group, world.group]) g.traverse(o => { if (o.isLight) lamps.push(o); }); lamps.forEach(l => { scene.add(l); if (l.target) scene.add(l.target); });
  await wait(); const night = realEnv(renderer, scene, [card.group, vista.halo.m, world.snow, world.band, burst.m, world.shoot]); for (const g of [world.group, vista.group]) g.traverse(o => { if (o.material?.envMap === env) o.material.envMap = night; });
  const post = makePost(renderer, scene, camera), glowAt = [V(0, BASE + 5.2, TZ), V(HOME.x + 1.2, BASE + 1.6, HOME.z + 3)];

  // ── 화질. 느린 기기에서는 해상도와 잎 수를 단계적으로 줄인다
  let level = 0, W = 1, H = 1, aspect = 1, tall = true; const STEPS = [1, .72, .5, .34];
  function size() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, r = Math.min(devicePixelRatio || 1, Math.sqrt(budget * STEPS[level] / (w * h)));
    W = Math.max(2, Math.round(w * r)); H = Math.max(2, Math.round(h * r)); aspect = w / h; tall = aspect < .9;
    renderer.setSize(W, H, false); post.size(W, H); camera.aspect = aspect; U.uMaxC.value = H * .021;
    world.tree.count = Math.round(world.all * [small ? .82 : 1, .8, .66, .52][level]); post.taps.value = [small ? 20 : 28, 18, 14, 10][level]; post.ao.value = [small ? 8 : 12, 8, 6, 0][level];
  }
  const meter = { sum: 0, n: 0, was: 0, lock: false };
  function measure(dt) {
    if (meter.lock || dt > .25) return; meter.sum += dt; if (++meter.n < 45) return; const avg = meter.sum / meter.n; meter.sum = meter.n = 0;
    if (meter.was && avg > meter.was * .93) { level--; meter.lock = true; size(); return; } // 줄여도 빨라지지 않으면 기기가 정한 속도이므로 되돌린다
    meter.was = 0; if (avg > .0255 && level < STEPS.length - 1) { meter.was = avg; level++; size(); }
  }

  // ── 카메라가 머무는 자리
  const wide = d => 2 * TAN * d, deck = { b: .4, r: 0, zoom: 1, y: 6.2 }, spot = {
    /** 카드는 앞, 트리는 뒤. 세로 화면에서는 트리 아래로, 가로 화면에서는 트리 오른쪽으로 카드를 비켜 세워 둘 다 보이게 한다 */
    card(ui) { const side = clamp((aspect - .9) / .7), D = tall ? Math.max(ui ? 19.4 : 13.6, 3 / .66 / wide(aspect)) : 10.2, y = tall ? 3 : lerp(2.6, 1.7, side), x = -3.3 * side, top = (11.5 - y) / (D - TZ), c = top + (tall ? .055 : .05) * wide(1) - TAN; return pose(V(x, y, D), V(x, y + c * (D - TZ), TZ), 0, 0, D, .1); },
    hover() { const D = Math.max(17.4 / wide(1), 9.9 / wide(aspect)), z = Math.min(-1.5, TZ + D); return pose(V(0, .7, z), V(0, 3.75, TZ), 0, 0, z - TZ - 3, .32); },
    ball(i) { const b = BALLS[i], D = tall ? 1.24 / Math.max(.5, .62 - aspect * .2) / wide(aspect) : 1.24 / .43 / wide(1), a = b.a * 1.15 + (i % 2 ? -.1 : .1); return pose(b.p.clone().add(V(Math.sin(a) * D, (i < 2 ? -.02 : .1) * D, Math.cos(a) * D)), b.p.clone(), tall ? 0 : .2, tall ? .125 : 0, D - .55, 1.7); },
    end() { const D = tall ? Math.max(14.8 / .5 / wide(1), 10.6 / .94 / wide(aspect)) : 14.8 / .8 / wide(1); return pose(V(tall ? -1.2 : -2, 2.1, TZ + D), V(0, 4.0, TZ), tall ? 0 : .2, tall ? .2 : 0, D - 3, .22); },
    dress() { const D = Math.max(14.9 / (1 - deck.b - .09) / wide(1), 10.8 / (.96 - deck.r) / wide(aspect)) / deck.zoom, y = BASE + lerp(6.6, deck.y, clamp((deck.zoom - 1) * 2)); return pose(V(0, y + 1.1 / deck.zoom, TZ + D), V(0, y, TZ), deck.r / 2, deck.b / 2 - .025, D - 4, .1); },
  };
  // 마을 위 높은 하늘에서 내려와 등불 길을 스치고, 트리를 한 바퀴 감아 오른 뒤 물러난다
  const orbit = (a, R, y) => [Math.sin(a) * R, y, TZ + Math.cos(a) * R];
  const path = E => [
    [0, -13, 44, 128, 2, 2, 20, 50, 0], [1.9, road(84) - 2, 19, 84, 1, 3, -10, 54, .05], [3.1, road(52), 5.2, 52, 0, 3.4, TZ, 60, -.05], [4.0, road(24) - .5, 1.6, 24, 0, 3.6, TZ, 64, -.04],
    [4.9, ...orbit(.42, 16, .6), 0, 3.6, TZ, 62, .1], [5.8, ...orbit(1.45, 12.5, 2), 0, 3.4, TZ, 58, .16], [6.7, ...orbit(2.55, 12.5, 6.5), 0, 5, TZ, 56, .16], [7.6, ...orbit(3.7, 12.5, 11.5), 0, 6.2, TZ, 55, .13], [8.5, ...orbit(4.8, 12.5, 12.6), 0, 7, TZ, 54, .1], [9.4, ...orbit(5.75, 14, 10.5), 0, 7.4, TZ, 52, .05],
    [10.6, E.p.x * .8 - 1, 6, -1, E.tgt.x * .5, 5.4, TZ, 46, 0], [DRONE, ...E.p.toArray(), ...E.tgt.toArray(), FOV, 0]];

  let mode = 'card', s = 0, rate = 1, idx = 0, from = null, now = spot.card(true), t = 0, holds = [], told = {}, ui = true, fadeTo = 1, cut = null, fade = 0, route = null;
  let land = 99, fly = 1, yaw = 0, yawTo = 0; // land: 카드가 내려앉은 뒤 지난 시간, fly: 카드가 별에서 날아온 정도
  const seat = i => holds.length < 2 ? 2 : Math.round(i * 4 / (holds.length - 1)); // i번째 장면이 머무는 방울
  const lit = BALLS.map(() => 99), glow = BALLS.map(() => .1), ptr = { x: 0, y: 0, X: 0, Y: 0 };
  const once = (k, f) => { if (!told[k]) { told[k] = 1; f(); } };
  const enter = m => { from = now; mode = m; s = 0; rate = 1; told = {}; };
  const jump = f => { if (!calm) return f(false); fadeTo = 0; cut = () => { f(true); fadeTo = 1; }; }; // 움직임을 줄인 화면에서는 날아가지 않고 장면을 갈아 끼운다
  const unwind = () => { yaw = ((yaw + Math.PI) % TAU + TAU) % TAU - Math.PI; yawTo = 0; };
  const dim = () => { glow.fill(.1); lit.fill(99); burst.age.value = 99; world.band.material.uniforms.uShow.value = 0; world.shoot.visible = false; };
  const settled = () => { U.uWave.value = 16; U.uLit.value = .42; U.uAir.value = 1; };

  function toCard() { const back = mode === 'card' ? null : mode; enter('card'); dim(); settled(); unwind(); card.open(0); if (back) { fly = 0; land = 99; } if (calm) { from = null; now = spot.card(ui); fly = 1; land = 5; } }
  function start() { enter('drone'); from = null; now = spot.card(ui); route = null; dim(); fly = 0; land = 99; yaw = yawTo = 0; U.uLit.value = .3; U.uWave.value = -2; card.open(0); }

  const D3 = V();

  function step(dt) {
    t += dt; s += dt * rate; U.uTime.value = t; let q = now, sway = .1, fov = FOV, roll = 0, wantSpin = false;
    if (mode === 'drone') {
      const E = spot.card(ui), g = glide(route ??= path(E), Math.min(s, DRONE)), k = smooth(9.4, DRONE, s); q = pose(V(g[1], g[2], g[3]), V(g[4], g[5], g[6]), 0, 0, lerp(30, E.f, k), lerp(.14, E.ap, k)); fov = g[7]; roll = g[8]; q.f = lerp(Math.max(4, q.p.distanceTo(V(0, q.p.y, TZ)) - 4), E.f, k);
      U.uAir.value = lerp(.34, 1, smooth(1.5, 5.5, s)); U.uWave.value = lerp(-2, 16, smooth(4.3, 9.1, s)); U.uLit.value = lerp(.3, .42, k); sway = k;
      if (s > 9) once('star', () => burst.fire(world.star.G.position, 3.2)); fly = clamp((s - 8.8) / (LAND - 8.8)); if (s >= LAND) once('land', () => { land = 0; burst.fire(V(0, -.2, .3), 2.4); hooks.land?.(); });
      if (s >= DRONE) { mode = 'card'; s = 60; from = null; }
    } else if (mode === 'card') {
      q = spot.card(ui); if (from) q = mix(from, q, ease(clamp(s / 1.9))); sway = 1; if (fly < 1) { fly = clamp((s - .5) / 2); if (fly === 1) { land = 0; hooks.land?.(); } }
    } else if (mode === 'dress') { q = spot.dress(); if (from) q = mix(from, q, 1 - Math.pow(1 - clamp(s / 1.6), 3)); if (s > 1.6) { q.p.lerpVectors(now.p, q.p, 1 - Math.exp(-dt * 9)); q.tgt.lerpVectors(now.tgt, q.tgt, 1 - Math.exp(-dt * 9)); q.sx = lerp(now.sx, q.sx, .2); q.sy = lerp(now.sy, q.sy, .2); } sway = 0;
    } else if (mode === 'enter') {
      const T = from, h = spot.hover(), k = ease(clamp((s - .15) / 2.7)); fly = 1; card.open(k); once('open', () => hooks.open?.());
      const line = new THREE.CatmullRomCurve3([T.p, V(T.p.x * .2, .25, 5.4), V(0, 0, .2), h.p]), u = smooth(.9, 5.3, s), aim = T.tgt.clone().lerp(V(0, .3, TZ), smooth(.5, 2.4, s)); q = mix(T, h, smooth(1.6, 4.6, s)); q.tgt = aim.lerp(h.tgt, smooth(2.6, 5, s)); q.p = line.getPointAt(u); q.p.z -= smooth(5.1, 9.2, s) * (tall ? 1 : 1.6);
      q.f = lerp(T.f, q.p.z - TZ - 3, smooth(1.2, 3.4, s)); sway = lerp(1, .5, u); if (s > 3.3) once('inside', () => hooks.inside?.());
      // 표지가 열리는 동안 숨죽였다가, 안으로 들어서면 아래부터 다시 켜진다
      U.uWave.value = s < 4.1 ? lerp(16, -2, smooth(.3, 2.6, s)) : lerp(-2, 16, smooth(4.2, 8, s)); U.uLit.value = lerp(.42, .2, smooth(.5, 2.6, s)); if (s > 4.4) once('glow', () => hooks.glow?.());
      if (s >= ENTER) go(0);
    } else if (mode === 'line') {
      const k = ease(clamp(s / FLY)), b = spot.ball(seat(idx)); q = mix(from, b, k); q.p.z += Math.sin(Math.PI * k) * (idx ? .7 : 0); q.p.z -= smooth(FLY, FLY + 8, s) * .35; sway = .32;
      if (s > FLY * .66) once('line', () => { lit[seat(idx)] = 0; burst.fire(BALLS[seat(idx)].p, 1.15); hooks.line?.(idx); }); if (s > FLY + holds[idx] - .55) once('leave', () => hooks.leave?.(idx));
      if (s >= FLY + holds[idx]) idx < holds.length - 1 ? go(idx + 1) : finale();
    } else if (mode === 'end') {
      const k = ease(clamp(s / OUT)); q = mix(from, spot.end(), k); q.p.x += Math.sin((s - OUT) * .06) * smooth(OUT, OUT + 6, s) * 2.2; sway = .7; world.band.material.uniforms.uShow.value = smooth(1.2, 5, s); wantSpin = s > OUT + 2.5;
      if (s > OUT * .72) once('end', () => hooks.end?.()); const c = (s - 4.6) % 13, x = c / 1.15, sh = world.shoot; sh.visible = s > 4.6 && x < 1; if (sh.visible) { const A = tall ? [16, 58] : [58, 52], B = tall ? [-13, 44] : [14, 33]; sh.position.set(lerp(A[0], B[0], x), lerp(A[1], B[1], x), -115); sh.rotation.z = Math.atan2(B[1] - A[1], B[0] - A[0]); sh.material.uniforms.k.value = Math.sin(Math.PI * x); }
    }
    now = q;
    // 트리 돌리기. 마지막 장면에서는 천천히 돌며 꾸민 장식을 모두 보여 준다
    if (wantSpin && !calm) yawTo += dt * .13; yaw += (yawTo - yaw) * (1 - Math.exp(-dt * (mode === 'dress' ? 11 : 3))); world.turn.rotation.y = yaw; dress.step(dt); world.props.step(calm ? 0 : t);
    // 카드: 별에서 튀어나와 돌며 내려앉고, 그 자리에서 둥실거린다
    const flat = mode === 'enter' ? 1 - smooth(.2, 1.7, s) : 1, out = 1 - Math.pow(1 - fly, 3), G = card.group, side = tall ? 0 : clamp((aspect - .9) / .7); land += dt; G.visible = mode !== 'dress' && mode !== 'line' && mode !== 'end' && fly > .01 && q.p.z > -.5;
    if (G.visible) { G.position.set(Math.sin(out * Math.PI) * 2.2, lerp(BASE + TALL, 0, out) + Math.sin(out * Math.PI) * 1.6 + (calm ? 0 : .09 * Math.sin(t * 1.1) * flat * fly), lerp(TZ + 2, 0, out)); G.scale.setScalar(lerp(.06, 1, smooth(0, .85, out))); G.rotation.set(-.13 * flat + (1 - out) * .7, (-.3 * side + (tall ? .1 * Math.sin(t * .55) : .05 * Math.sin(t * .55))) * flat - (1 - out) * 11, (1 - out) * .8 + .015 * Math.sin(t * .8) * flat); }
    const on = G.visible ? smooth(.75, 1, out) * flat : 0; U.uCard.value = on; vista.halo.m.visible = on > .01; vista.halo.show.value = on; vista.halo.at.copy(G.position); U.uRing.value.set(land * 17, land < 4 && G.visible ? 1.5 * Math.exp(-land * 1.5) : 0); renderer.shadowMap.autoUpdate = G.visible;
    // 무늬 방울: 불이 들어오면 환해졌다가 은은하게 남고, 살짝 흔들린다
    world.letters.forEach((l, i) => { lit[i] += dt; const a = lit[i], on = a < 98; glow[i] += ((on ? .62 + 2.1 * Math.exp(-a * 1.5) : .1) - glow[i]) * (1 - Math.exp(-dt * 9)); l.skin.material.emissiveIntensity = glow[i]; const w = on ? Math.exp(-a * .75) : 0; l.hang.rotation.z = .16 * w * Math.sin(a * 3.3) + .012 * Math.sin(t * .9 + i); l.hang.rotation.y = .2 * w * Math.sin(a * 2.1) + .05 * Math.sin(t * .5 + i * 2); });
    burst.age.value += dt; const st = world.star, fk = mode === 'end' ? lerp(.55, 1.25, smooth(.5, 4, s)) : mode === 'line' ? .5 : mode === 'enter' ? .12 + .95 * smooth(7.2, 7.7, s) - .4 * smooth(7.8, 8.4, s) : mode === 'drone' ? .12 + 1.3 * smooth(8.6, 9.1, s) - .8 * smooth(9.6, 11, s) : mode === 'dress' ? .3 : .6; st.flare.material.uniforms.k.value += (fk - st.flare.material.uniforms.k.value) * (1 - Math.exp(-dt * 5)); st.G.rotation.y = Math.sin(t * .4) * .35 - yaw; st.m.emissiveIntensity = .3 + st.flare.material.uniforms.k.value * .9;
    world.warm.intensity = 22 + 62 * smooth(0, 5, U.uWave.value);
    ptr.X += (ptr.x - ptr.X) * (1 - Math.exp(-dt * 3)); ptr.Y += (ptr.y - ptr.Y) * (1 - Math.exp(-dt * 3)); const m = calm ? 0 : sway;
    camera.position.copy(q.p).add(V((Math.sin(t * .31) * .55 + ptr.X * .9) * m, (Math.sin(t * .23 + 1) * .3 - ptr.Y * .5) * m, 0)); camera.lookAt(q.tgt); if (roll) camera.rotateZ(roll); camera.fov = fov; U.uPx.value = H / (2 * Math.tan(fov * Math.PI / 360)); camera.setViewOffset(W, H, q.sx * W, q.sy * H, W, H); camera.updateMatrixWorld();
    post.glow(glowAt, smooth(-2, 14, U.uWave.value) * (.55 + U.uLit.value)); U.uFocus.value = Math.max(.5, q.f); U.uAp.value = q.ap; camera.getWorldDirection(D3); world.snow.material.uniforms.uMid.value.copy(camera.position).addScaledVector(D3, 14);
    fade += clamp(fadeTo - fade, -dt * 3.2, dt * (t < 2 ? .9 : 3.2)); post.fade.value = fade * fade * (3 - 2 * fade); if (cut && fade <= 0) { const f = cut; cut = null; f(); }
  }
  function go(i) { jump(c => { enter('line'); idx = i; settled(); U.uLit.value = .2; if (c) { from = spot.ball(seat(i)); s = FLY * .6; } }); if (calm) { mode = 'rest'; } }
  function finale() { jump(c => { enter('end'); U.uWave.value = 16; if (c) { from = spot.end(); s = OUT * .6; } }); if (calm) mode = 'rest'; }

  // ── 트리 위의 자리 찾기. 화면 좌표는 0~1
  const ray = new THREE.Raycaster(), P = V(), M2 = new THREE.Vector2();
  function find(x, y) { // 원뿔 겉면과 만나는 곳 → [높이, 각도]
    ray.setFromCamera(M2.set(x * 2 - 1, 1 - y * 2), camera); const { origin: o, direction: d } = ray.ray, far = o.distanceTo(P.set(0, o.y, TZ));
    for (let k = Math.max(.5, far - 8); k < far + 5; k += .06) { const X = o.x + d.x * k, h = o.y + d.y * k - BASE, Z = o.z + d.z * k - TZ; if (h > .3 && h < 12.6 && Math.hypot(X, Z) < girth(h) + .74) return [h, Math.atan2(X, Z) - yaw]; } return null;
  }
  function where(i) { const w = dress.posOf(i, V()); world.spin.localToWorld(w); const d = w.distanceTo(camera.position), a = Math.cos(angle(i[3]) + yaw); w.project(camera); return { x: (w.x + 1) / 2, y: (1 - w.y) / 2, r: span(i) * .5 / wide(d), front: a > .12 }; }
  function pick(x, y) { let best = null, near = 1; for (const i of dress.tree?.items ?? []) { const w = where(i); if (!w.front) continue; const d = Math.hypot((x - w.x) * aspect, y - w.y) / Math.max(w.r, small ? .026 : .014); if (d < near) { near = d; best = i; } } return best; }

  progress(.78); await wait(); size(); world.shoot.visible = true;
  // 셰이더를 미리 준비해 카드가 열릴 때 멈칫하지 않게 한다
  camera.position.set(0, 0, 12); camera.updateMatrixWorld(); await renderer.compileAsync(scene, camera).catch(() => {}); progress(.92); await wait();
  post.render(); toCard(); fly = 1; now = spot.card(ui); from = null; step(0); post.render(); progress(1); fade = 0;

  let raf = 0, last = 0, on = false;
  const loop = ms => { raf = requestAnimationFrame(loop); const dt = last ? (ms - last) / 1000 : 0; last = ms; measure(dt); step(Math.min(dt, .1)); post.render(); };
  const api = {
    run() { if (on) return; on = true; last = 0; meter.sum = meter.n = 0; raf = requestAnimationFrame(loop); }, pause() { on = false; cancelAnimationFrame(raf); },
    resize() { size(); route = null; if (!on) { step(0); post.render(); } }, name: x => card.name(x), point(x, y) { ptr.x = x; ptr.y = y; },
    /** 처음 화면. 드론으로 날아와 카드가 내려앉는다 */
    intro(withUi) { ui = withUi; calm ? toCard() : start(); }, card(withUi) { ui = withUi; toCard(); },
    /** 드론을 건너뛴다 */
    hurry() { if (mode === 'drone' && s < 8.7) { fadeTo = 0; cut = () => { fadeTo = 1; s = 9.2; U.uWave.value = 16; }; } },
    play(lengths) { holds = lengths.map(n => 3 + n * .095); ui = false; unwind(); fly = 1; if (calm) { mode = 'rest'; hooks.open?.(); fadeTo = 0; cut = () => { fadeTo = 1; hooks.inside?.(); hooks.glow?.(); enter('line'); idx = 0; from = spot.ball(seat(0)); s = FLY * .6; U.uWave.value = 16; }; } else enter('enter'); },
    /** 화면을 누르면 다음으로. 들어가는 동안에는 빨리 넘긴다 */
    next() { if (mode === 'enter' && s > 1) rate = 3.2; else if (mode === 'line') { if (s < FLY * .66) rate = 2.5; else if (s < FLY + holds[idx] - .55) { rate = 1; s = FLY + holds[idx] - .55; } } },
    // 꾸미기
    dress(b, r) { const was = mode === 'dress'; deck.b = b; deck.r = r; if (was) return; enter('dress'); dim(); settled(); deck.zoom = 1; deck.y = 6.2; card.open(0); if (calm) { from = null; now = spot.dress(); s = 2; } },
    tree(next, how) { dress.set(next, calm && how ? undefined : how); }, mark: i => dress.mark(i), find, pick, where, thumbs: tint => dress.thumbs(renderer, scene, lamps, tint),
    turn(dx) { yawTo += dx * (mode === 'dress' ? 4.4 / deck.zoom : 3) * Math.min(aspect, 1.3) * 1.2; }, pan(dy) { if (deck.zoom > 1.05) deck.y = clamp(deck.y + dy * 18 / deck.zoom, 1.2, 12); }, get zoom() { return deck.zoom; }, set zoom(z) { deck.zoom = clamp(z, 1, 3); },
    skip(sec) { for (let a = 0; a < sec; a += 1 / 30) step(1 / 30); step(0); post.render(); }, get state() { return { mode, s, idx, count: holds.length, level, W, H, land, yaw, fly, twigs: world.tree.count, info: renderer.info.render }; },
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); api.pause(); hooks.lost?.(); });
  return api;
}
export { BASE };
