import * as THREE from 'three';
import { U, VS, NOISE, pass } from './util.js';

const mat = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;' + fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const v = value => ({ value });
const COC = `uniform float near, far, uFocus, uAp, uMaxC; uniform sampler2D tDepth;
float coc(vec2 u){ float z = texture2D(tDepth, u).x*2.-1., d = 2.*near*far/(far+near-z*(far-near)); return clamp(uAp*(d-uFocus)/d, -1., 1.)*uMaxC; }`;

// 깊이에서 카메라 기준 위치를 되살린다
const SPOT = `uniform mat4 uInv; vec3 spotAt(vec2 u){ vec4 p = uInv*vec4(vec3(u, texture2D(tDepth, u).x)*2.-1., 1.); return p.xyz/p.w; }`;

/** 장면 → 맞닿은 곳의 그늘 → 초점 흐림(절반 크기) → 빛 번짐 → 안개에 번진 빛, 색 보정 */
export function makePost(renderer, scene, camera) {
  const N = 6, half = { type: THREE.HalfFloatType, depthBuffer: false }, main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  main.depthTexture = new THREE.DepthTexture(4, 4);
  const pre = new THREE.WebGLRenderTarget(4, 4, half), dof = new THREE.WebGLRenderTarget(4, 4, half), chain = Array.from({ length: N }, () => new THREE.WebGLRenderTarget(4, 4, half));
  const shade = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), soft = shade.clone(), inv = v(new THREE.Matrix4());
  const lens = { near: v(camera.near), far: v(camera.far), uFocus: U.uFocus, uAp: U.uAp, uMaxC: U.uMaxC, tDepth: v(main.depthTexture) };
  const mPre = mat(`${COC} uniform sampler2D t; void main(){ gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(24.)), coc(vUv)); }`, { ...lens, t: v(main.texture) });
  // 조리개 모양으로 퍼뜨린다. 앞에 또렷이 있는 것의 색은 뒤로 번지지 않게 한다
  const mDof = mat(`${NOISE} uniform sampler2D t; uniform vec2 px; uniform float taps, uMaxC;
void main(){ vec4 c = texture2D(t, vUv); vec3 s = c.rgb; float tot = 1., big = abs(c.a), a0 = h21(gl_FragCoord.xy)*6.2831, R = uMaxC*.5;
  for(float i = 0.; i < 40.; i++){ if(i >= taps) break; float r = sqrt((i+.5)/taps)*R, a = a0+i*2.39996; vec4 q = texture2D(t, vUv+vec2(cos(a), sin(a))*r*px);
    float k = q.a > c.a ? min(abs(q.a), abs(c.a)*1.4+.01) : abs(q.a), w = smoothstep(r-1.2, r+1.2, k*.5); s += q.rgb*w; tot += w; big = max(big, w*abs(q.a)*step(q.a, 0.)); }
  gl_FragColor = vec4(s/tot, big); }`, { t: v(pre.texture), px: v(new THREE.Vector2()), taps: v(28), uMaxC: U.uMaxC });
  const mAo = mat(`${NOISE} uniform sampler2D tDepth; ${SPOT} uniform float taps, uScale, aspect; uniform vec2 px;
void main(){ vec3 P = spotAt(vUv); float d = -P.z; if(taps < 1. || d > 75.){ gl_FragColor = vec4(1.); return; }
  vec3 l = P-spotAt(vUv-vec2(px.x,0.)), r = spotAt(vUv+vec2(px.x,0.))-P, b = P-spotAt(vUv-vec2(0.,px.y)), t = spotAt(vUv+vec2(0.,px.y))-P; vec3 N = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
  float R = mix(.22, 1.1, smoothstep(4., 24., d)), q = min(R*uScale/d, .11), s = 0.; vec2 g = mod(floor(gl_FragCoord.xy), 4.); float a0 = (g.x*4.+g.y)*2.39996, j = h21(g+3.);
  for(float i = 0.; i < 16.; i++){ if(i >= taps) break; float k = (i+.35+.6*j)/taps, a = a0+i*2.39996; vec3 Q = spotAt(vUv+vec2(cos(a)/aspect, sin(a))*q*k)-P; float e = dot(Q,Q); s += max(0., dot(Q,N)-.0022*d-.01*R)*max(0., 1.-e/(R*R*2.))/(e+.02*R*R); }
  gl_FragColor = vec4(vec3(mix(max(0., 1.-1.15*R*s/taps), 1., smoothstep(45., 75., d))), 1.); }`, { tDepth: lens.tDepth, uInv: inv, taps: v(12), uScale: v(1), aspect: v(1), px: v(new THREE.Vector2()) });
  const mSoft = mat('uniform sampler2D t; uniform vec2 px; void main(){ gl_FragColor = (texture2D(t, vUv+px*vec2(-1.,-1.))+texture2D(t, vUv+px*vec2(1.,-1.))+texture2D(t, vUv+px*vec2(-1.,1.))+texture2D(t, vUv+px))*.25; }', { t: v(shade.texture), px: v(new THREE.Vector2()) });
  const mDown = mat(`uniform sampler2D t; uniform vec2 px; uniform float first; void main(){ vec3 c = texture2D(t, vUv).rgb*4.;
  c += texture2D(t, vUv+px).rgb + texture2D(t, vUv-px).rgb + texture2D(t, vUv+vec2(px.x,-px.y)).rgb + texture2D(t, vUv+vec2(-px.x,px.y)).rgb; c /= 8.;
  if(first > .5){ float m = max(c.r, max(c.g, c.b)); c *= smoothstep(.75, 1.9, m); c = min(c, vec3(12.)); } gl_FragColor = vec4(c, 1.); }`, { t: v(null), px: v(new THREE.Vector2()), first: v(0) });
  const mUp = mat(`uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c = vec3(0.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c += texture2D(t, vUv+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.); gl_FragColor = vec4(c/16.*k, 1.); }`, { t: v(null), px: v(new THREE.Vector2()), k: v(.8) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
  const mOut = mat(`${NOISE}${COC}${SPOT} uniform sampler2D t, tDof, tBloom, tAo; uniform float uTime, fade, aspect, uHaze; uniform vec3 uGlow[2], uPool;
// 빛에서 퍼진 안개. 눈앞의 물체까지만 쌓인다
float mist(vec3 D, float L, vec3 p){ float b = dot(p, D), h = sqrt(max(dot(p,p)-b*b, 0.)+5.); return (atan((L-b)/h)+atan(b/h))/h; }
vec3 film(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
void main(){ vec3 c = texture2D(t, vUv).rgb; vec4 b = texture2D(tDof, vUv); c = mix(c, b.rgb, smoothstep(1., 3., max(abs(coc(vUv)), b.a)));
  c *= mix(texture2D(tAo, vUv).r, 1., smoothstep(.5, 1.6, max(c.r, max(c.g, c.b)))); vec3 S = spotAt(vUv); float L = length(S); S /= L; c += (uPool*.03*mist(S, L, uGlow[0]) + vec3(1.,.5,.18)*.016*mist(S, L, uGlow[1]))*uHaze;
  c += texture2D(tBloom, vUv).rgb*vec3(.46,.40,.36); vec2 q = (vUv-.5)*vec2(min(aspect, 1.25), 1.); c *= 1.-smoothstep(.3, .95, length(q))*.56;
  c = film(c*.92); float l = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(l), c, 1.22); c *= mix(vec3(1.005,.972,1.045), vec3(1.045,1.,.925), smoothstep(.02,.55,l)); // 그늘은 자줏빛, 빛은 촛불빛
  c = pow(max(c, 0.), vec3(1./2.2)); c += (h21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.022; gl_FragColor = vec4(c*fade, 1.); }`,
    { ...lens, t: v(main.texture), tDof: v(dof.texture), tBloom: v(chain[0].texture), tAo: v(soft.texture), uInv: inv, uGlow: v([new THREE.Vector3(), new THREE.Vector3()]), uPool: U.uPool, uHaze: v(1), uTime: U.uTime, fade: v(1), aspect: v(1) });
  return {
    fade: mOut.uniforms.fade, taps: mDof.uniforms.taps, ao: mAo.uniforms.taps,
    glow(at, k) { at.forEach((p, i) => mOut.uniforms.uGlow.value[i].copy(p).applyMatrix4(camera.matrixWorldInverse)); mOut.uniforms.uHaze.value = k; },
    size(w, h) {
      main.setSize(w, h); const a = w >> 1, b = h >> 1; pre.setSize(a, b); dof.setSize(a, b); mDof.uniforms.px.value.set(1 / a, 1 / b); mOut.uniforms.aspect.value = mAo.uniforms.aspect.value = w / h; shade.setSize(a, b); soft.setSize(a, b); mAo.uniforms.px.value.set(1 / a, 1 / b); mSoft.uniforms.px.value.set(1 / a, 1 / b);
      chain.forEach((t, i) => t.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1)));
    },
    render() {
      renderer.setRenderTarget(main); renderer.render(scene, camera); inv.value.copy(camera.projectionMatrixInverse); mAo.uniforms.uScale.value = camera.projectionMatrix.elements[5] / 2; pass(renderer, mAo, shade); pass(renderer, mSoft, soft);
      pass(renderer, mPre, pre); pass(renderer, mDof, dof);
      for (let i = 0; i < N; i++) { const s = i ? chain[i - 1] : dof, u = mDown.uniforms; u.t.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); u.first.value = i ? 0 : 1; pass(renderer, mDown, chain[i]); }
      renderer.autoClear = false; for (let i = N - 1; i > 0; i--) { const u = mUp.uniforms; u.t.value = chain[i].texture; u.px.value.set(1 / chain[i].width, 1 / chain[i].height); pass(renderer, mUp, chain[i - 1]); } renderer.autoClear = true;
      pass(renderer, mOut, null);
    },
  };
}
