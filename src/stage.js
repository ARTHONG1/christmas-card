import * as THREE from 'three';
import { U, FOV, TAN, TZ, BASE, clamp, lerp, smooth, ease } from './util.js';
import { makePost } from './post.js';
import { makeTable } from './table.js';
import { makeEnv, makeWorld, makeBurst, BALLS, WORD } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), wait = () => new Promise(r => setTimeout(r, 0));
const pose = (p, tgt, sx, sy, f, ap) => ({ p, tgt, sx, sy, f, ap });
const mix = (a, b, k) => pose(a.p.clone().lerp(b.p, k), a.tgt.clone().lerp(b.tgt, k), lerp(a.sx, b.sx, k), lerp(a.sy, b.sy, k), lerp(a.f, b.f, k), lerp(a.ap, b.ap, k));
const ENTER = 9.2, FLY = 2.3, OUT = 4.2;

/**
 * 카드 한 장의 무대. 탁자 → 표지가 열림 → 안으로 들어감 → 다섯 방울 → 전경
 * hooks: open(), inside(), glow(), line(i), leave(i), end()
 */
export async function makeStage(canvas, { name, hooks = {}, calm = false, progress = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.setPixelRatio(1);
  const small = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700, budget = small ? 1.25e6 : 2.3e6;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, .1, 320); scene.background = new THREE.Color(0x02040a);
  progress(.1); await wait(); const env = makeEnv(renderer);
  progress(.25); await wait(); const table = makeTable(renderer, env); table.name(name);
  progress(.5); await wait(); const world = makeWorld(env, !small), burst = makeBurst(small ? 200 : 320); world.group.add(burst.m);
  scene.add(table.group, world.group);
  // 조명은 늘 켜 둔다. 켜고 끌 때마다 재질을 다시 컴파일하느라 화면이 멈추는 것을 막는다
  const lamps = []; for (const g of [table.group, world.group]) g.traverse(o => { if (o.isLight) lamps.push(o); }); lamps.forEach(l => { scene.add(l); if (l.target) scene.add(l.target); });
  const post = makePost(renderer, scene, camera); if (small) post.taps.value = 20;

  // ── 화질. 느린 기기에서는 해상도와 잎 수를 단계적으로 줄인다
  let level = 0, W = 1, H = 1, aspect = 1, tall = true; const STEPS = [1, .72, .5, .34];
  function size() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, r = Math.min(devicePixelRatio || 1, Math.sqrt(budget * STEPS[level] / (w * h)));
    W = Math.max(2, Math.round(w * r)); H = Math.max(2, Math.round(h * r)); aspect = w / h; tall = aspect < .9;
    renderer.setSize(W, H, false); post.size(W, H); camera.aspect = aspect; U.uPx.value = H / (2 * TAN); U.uMaxC.value = H * .021;
    world.tree.count = Math.round(world.all * [small ? .82 : 1, .8, .66, .52][level]); post.taps.value = [small ? 20 : 28, 18, 14, 10][level];
  }
  const meter = { sum: 0, n: 0, was: 0, lock: false };
  function measure(dt) {
    if (meter.lock || dt > .25) return; meter.sum += dt; if (++meter.n < 45) return; const avg = meter.sum / meter.n; meter.sum = meter.n = 0;
    if (meter.was && avg > meter.was * .93) { level--; meter.lock = true; size(); return; } // 줄여도 빨라지지 않으면 기기가 정한 속도이므로 되돌린다
    meter.was = 0; if (avg > .0255 && level < STEPS.length - 1) { meter.was = avg; level++; size(); }
  }

  // ── 카메라가 머무는 자리
  const wide = d => 2 * TAN * d, spot = {
    table(ui) { const D = Math.max(4.2 / (tall ? .56 : .66) / wide(1), 3 / .74 / wide(aspect)); return pose(V(0, -.2 - D * .2, D * .98), V(0, -.12, 0), 0, ui ? (tall ? .075 : .05) : .02, D, .5); },
    hover() { const D = Math.max(17.4 / wide(1), 9.9 / wide(aspect)), z = Math.min(-1.5, TZ + D); return pose(V(0, .7, z), V(0, 3.75, TZ), 0, 0, z - TZ - 3, .32); },
    ball(i) { const b = BALLS[i], D = tall ? 1.24 / Math.max(.5, .62 - aspect * .2) / wide(aspect) : 1.24 / .43 / wide(1), a = b.a * 1.15 + (i % 2 ? -.1 : .1); return pose(b.p.clone().add(V(Math.sin(a) * D, (i < 2 ? -.02 : .1) * D, Math.cos(a) * D)), b.p.clone(), tall ? 0 : .2, tall ? .125 : 0, D - .55, 1.7); },
    end() { const D = tall ? Math.max(14.8 / .5 / wide(1), 10.6 / .94 / wide(aspect)) : 14.8 / .8 / wide(1); return pose(V(tall ? -1.2 : -2, 2.1, TZ + D), V(0, 4.0, TZ), tall ? 0 : .2, tall ? .2 : 0, D - 3, .22); },
  };

  let mode = 'table', s = 0, rate = 1, idx = 0, from = null, now = spot.table(true), t = 0, holds = [], told = {}, ui = true, near = 0, fadeTo = 1, cut = null, fade = 0;
  const lit = BALLS.map(() => 99), glow = BALLS.map(() => .1), ptr = { x: 0, y: 0, X: 0, Y: 0 };
  const once = (k, f) => { if (!told[k]) { told[k] = 1; f(); } };
  const enter = m => { from = now; mode = m; s = 0; rate = 1; told = {}; };
  const jump = f => { if (!calm) return f(false); fadeTo = 0; cut = () => { f(true); fadeTo = 1; }; }; // 움직임을 줄인 화면에서는 날아가지 않고 장면을 갈아 끼운다

  function reset() { enter('table'); from = null; now = spot.table(ui); table.open(0); U.uWave.value = -2; U.uLit.value = .42; near = 0; glow.fill(.1); lit.fill(99); burst.age.value = 99; world.band.material.uniforms.uShow.value = 0; world.star.flare.material.uniforms.k.value = .12; world.shoot.visible = false; fade = 0; fadeTo = 1; }
  function step(dt) {
    t += dt; s += dt * rate; U.uTime.value = t; let q = now, sway = .1;
    if (mode === 'table') { q = spot.table(ui); near += ((ui ? 0 : 1) - near) * (1 - Math.exp(-dt * 2)); sway = 1; if (from) q = mix(from, q, ease(clamp(s / 1.6))); table.open(0); }
    if (mode === 'enter') {
      const T = from, h = spot.hover(), k = ease(clamp((s - .15) / 2.9)); table.open(k); once('open', () => hooks.open?.());
      const path = new THREE.CatmullRomCurve3([T.p, V(0, -1.2, 5), V(0, -.05, .2), h.p]), u = smooth(1.5, 5.9, s); q = mix(T, h, smooth(1.9, 5, s)); q.p = path.getPointAt(u); q.p.z -= smooth(5.6, 10, s) * (tall ? 1 : 1.6);
      q.f = lerp(T.f, q.p.z - TZ - 3, smooth(1.2, 3.4, s)); sway = lerp(1, .5, u); table.spill.intensity = 0; if (s > 3.6) once('inside', () => hooks.inside?.());
      U.uLit.value = lerp(.42, .2, smooth(3, 5, s)); if (s > 5) { once('glow', () => hooks.glow?.()); U.uWave.value = lerp(-2, 16, smooth(4.7, 8.8, s)); }
      if (s >= ENTER) go(0);
    } else if (mode === 'line') {
      const k = ease(clamp(s / FLY)), b = spot.ball(idx); q = mix(from, b, k); q.p.z += Math.sin(Math.PI * k) * (idx ? .7 : 0); q.p.z -= smooth(FLY, FLY + 8, s) * .35; sway = .32;
      if (s > FLY * .66) once('line', () => { lit[idx] = 0; burst.fire(BALLS[idx].p, 1.15); hooks.line?.(idx); }); if (s > FLY + holds[idx] - .55) once('leave', () => hooks.leave?.(idx));
      if (s >= FLY + holds[idx]) idx < 4 ? go(idx + 1) : finale();
    } else if (mode === 'end') {
      const k = ease(clamp(s / OUT)); q = mix(from, spot.end(), k); q.p.x += Math.sin((s - OUT) * .06) * smooth(OUT, OUT + 6, s) * 2.2; sway = .7; world.band.material.uniforms.uShow.value = smooth(1.2, 5, s);
      if (s > OUT * .72) once('end', () => hooks.end?.()); const c = (s - 4.6) % 13, x = c / 1.15, sh = world.shoot; sh.visible = s > 4.6 && x < 1; if (sh.visible) { const A = tall ? [16, 58] : [58, 52], B = tall ? [-13, 44] : [14, 33]; sh.position.set(lerp(A[0], B[0], x), lerp(A[1], B[1], x), -115); sh.rotation.z = Math.atan2(B[1] - A[1], B[0] - A[0]); sh.material.uniforms.k.value = Math.sin(Math.PI * x); }
    }
    now = q; const inside = q.p.z < -.5 || mode === 'line' || mode === 'end';
    table.group.visible = !inside; world.group.visible = mode !== 'table'; U.uClip.value = inside ? 0 : 1; renderer.shadowMap.autoUpdate = !inside;
    // 글자 방울: 불이 들어오면 환해졌다가 은은하게 남고, 살짝 흔들린다
    world.letters.forEach((l, i) => { lit[i] += dt; const a = lit[i], on = a < 98; glow[i] += ((on ? .62 + 2.1 * Math.exp(-a * 1.5) : .1) - glow[i]) * (1 - Math.exp(-dt * 9)); l.skin.material.emissiveIntensity = glow[i]; const w = on ? Math.exp(-a * .75) : 0; l.hang.rotation.z = .16 * w * Math.sin(a * 3.3) + .012 * Math.sin(t * .9 + i); l.hang.rotation.y = .2 * w * Math.sin(a * 2.1) + .05 * Math.sin(t * .5 + i * 2); });
    burst.age.value += dt; const st = world.star, fk = mode === 'end' ? lerp(.55, 1.25, smooth(.5, 4, s)) : mode === 'line' ? .5 : mode === 'enter' ? .12 + .95 * smooth(8, 8.5, s) - .4 * smooth(8.6, 9.2, s) : .12; st.flare.material.uniforms.k.value += (fk - st.flare.material.uniforms.k.value) * (1 - Math.exp(-dt * 5)); st.G.rotation.y = Math.sin(t * .4) * .35; st.m.emissiveIntensity = .3 + st.flare.material.uniforms.k.value * .9;
    world.warm.intensity = 22 + 62 * smooth(0, 5, U.uWave.value);
    ptr.X += (ptr.x - ptr.X) * (1 - Math.exp(-dt * 3)); ptr.Y += (ptr.y - ptr.Y) * (1 - Math.exp(-dt * 3)); const m = calm ? 0 : sway;
    camera.position.copy(q.p).add(V((Math.sin(t * .31) * .55 + ptr.X * .9) * m, (Math.sin(t * .23 + 1) * .3 - ptr.Y * .5) * m, 0)); camera.lookAt(q.tgt); camera.setViewOffset(W, H, q.sx * W, q.sy * H, W, H); camera.updateMatrixWorld();
    U.uFocus.value = Math.max(.5, q.f); U.uAp.value = q.ap; world.snow.material.uniforms.uMid.value.set(camera.position.x, camera.position.y, camera.position.z - 15);
    fade += clamp(fadeTo - fade, -dt * 3.2, dt * (t < 2 ? .9 : 3.2)); post.fade.value = fade * fade * (3 - 2 * fade); if (cut && fade <= 0) { const f = cut; cut = null; f(); }
  }
  function go(i) { jump(c => { enter('line'); idx = i; U.uWave.value = 16; if (c) { from = spot.ball(i); s = FLY * .6; } }); if (calm) { mode = 'rest'; } }
  function finale() { jump(c => { enter('end'); U.uWave.value = 16; if (c) { from = spot.end(); s = OUT * .6; } }); if (calm) mode = 'rest'; }

  progress(.75); await wait(); size(); table.group.visible = world.group.visible = true;
  // 두 장면의 셰이더를 미리 준비해 카드가 열릴 때 멈칫하지 않게 한다
  camera.position.set(0, 0, 12); camera.updateMatrixWorld(); await renderer.compileAsync(scene, camera).catch(() => {}); progress(.92); await wait();
  post.render(); reset(); step(0); post.render(); progress(1);

  let raf = 0, last = 0, on = false;
  const loop = ms => { raf = requestAnimationFrame(loop); const dt = last ? (ms - last) / 1000 : 0; last = ms; measure(dt); step(Math.min(dt, .1)); post.render(); };
  const api = {
    run() { if (on) return; on = true; last = 0; meter.sum = meter.n = 0; raf = requestAnimationFrame(loop); }, pause() { on = false; cancelAnimationFrame(raf); },
    resize() { size(); if (!on) { step(0); post.render(); } }, name: x => table.name(x), point(x, y) { ptr.x = x; ptr.y = y; },
    table(withUi) { ui = withUi; reset(); }, ui(v) { if (ui !== v) { from = now; s = 0; } ui = v; },
    play(lengths) { holds = lengths.map(n => 3.1 + n * .1); ui = false; if (calm) { jump(() => {}); mode = 'rest'; hooks.open?.(); cut = () => { fadeTo = 1; hooks.inside?.(); hooks.glow?.(); enter('line'); idx = 0; from = spot.ball(0); s = FLY * .6; U.uWave.value = 16; }; } else enter('enter'); },
    /** 화면을 누르면 다음으로. 들어가는 동안에는 빨리 넘긴다 */
    next() { if (mode === 'enter' && s > 1) rate = 3.2; else if (mode === 'line') { if (s < FLY * .66) rate = 2.5; else if (s < FLY + holds[idx] - .55) { rate = 1; s = FLY + holds[idx] - .55; } } },
    skip(sec) { for (let a = 0; a < sec; a += 1 / 30) step(1 / 30); step(0); post.render(); }, get state() { return { mode, s, idx, level, W, H, twigs: world.tree.count, info: renderer.info.render }; },
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); api.pause(); hooks.lost?.(); });
  return api;
}
export { WORD, BASE };
