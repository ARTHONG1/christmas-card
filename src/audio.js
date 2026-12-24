import { rng, lerp } from './util.js';

// 음원 파일 없이 전부 합성한다. 오르골과 현, 바람, 종이, 종소리.
// 곡은 '고요한 밤 거룩한 밤'(프란츠 그루버, 1818년). 저작권이 끝난 선율이다
const SR = 44100, hz = m => 440 * 2 ** ((m - 69) / 12), KEY = 2, BEAT = .64, BAR = BEAT * 3;
const buf = (ch, sec) => new AudioBuffer({ numberOfChannels: ch, length: Math.floor(SR * sec), sampleRate: SR });
function bellNote(m) { // 오르골 빗살. 맑은 배음 네 개와 짧은 튕김
  const f = hz(m), b = buf(1, 3), d = b.getChannelData(0), n = d.length, r = rng(m);
  for (const [k, a, q] of [[1, .7, 1.7], [2.003, .12, 3], [2.76, .17, 5], [5.4, .08, 10], [8.93, .03, 18]]) { if (f * k > 15000) continue; const w = 2 * Math.PI * f * k / SR; for (let i = 0; i < n; i++) d[i] += Math.sin(w * i) * a * Math.exp(-i / SR * q); }
  for (let i = 0; i < 500; i++) d[i] += (r() * 2 - 1) * .09 * Math.exp(-i / 70); for (let i = 0; i < 40; i++) d[i] *= i / 40; for (let i = 0; i < 6000; i++) d[n - 1 - i] *= i / 6000; return b;
}
const noise = sec => { const b = buf(1, sec), d = b.getChannelData(0), r = rng(3); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; return b; };
const hall = (sec, rate = SR) => { const b = new AudioBuffer({ numberOfChannels: 2, length: Math.floor(rate * sec), sampleRate: rate }); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), r = rng(90 + c); let lp = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; lp += ((r() * 2 - 1) - lp) * lerp(.65, .1, k); d[i] = lp * Math.exp(-k * 6) * Math.min(1, i / 900); } } return b; };

// [박 길이, 음]. 24마디
const TUNE = [[1.5, 67], [.5, 69], [1, 67], [3, 64], [1.5, 67], [.5, 69], [1, 67], [3, 64], [2, 74], [1, 74], [3, 71], [2, 72], [1, 72], [3, 67],
  [2, 69], [1, 69], [1.5, 72], [.5, 71], [1, 69], [1.5, 67], [.5, 69], [1, 67], [3, 64], [2, 69], [1, 69], [1.5, 72], [.5, 71], [1, 69], [1.5, 67], [.5, 69], [1, 67], [3, 64],
  [2, 74], [1, 74], [1.5, 77], [.5, 74], [1, 71], [3, 72], [3, 76], [1.5, 72], [.5, 67], [1, 64], [1.5, 67], [.5, 65], [1, 62], [3, 60], [3, 0]];
const CH = { C: [48, 55, 60, 64], G: [43, 55, 59, 62], F: [41, 53, 57, 60], G7: [43, 53, 59, 62] }, BARS = 'C C C C G G7 C C F F C C F F C C G G7 C C C G7 C C'.split(' '), LOOP = BARS.length * BAR;

export function makeAudio() {
  let ac = null, out, mus, sfx, rev, start = 0, timer = 0, ni = 0, bi = 0, at = 0, lap = 0, muted = false, wind, N; const bells = {};
  const bank = m => bells[m] ??= bellNote(m), queue = [...new Set([...TUNE.filter(n => n[1]).flatMap(n => [n[1] + 12 + KEY]), ...Object.values(CH).flat().map(n => n + 12 + KEY)])];
  let ir = null; const warm = () => { if (!ir) ir = hall(2.6); else if (!N) N = noise(3); else if (queue.length) bank(queue.pop()); else return; setTimeout(warm, 30); };
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  const play = (b, t, v, to, { pan = 0, rate = 1, off = 0, dur } = {}) => { const s = ac.createBufferSource(), p = ac.createStereoPanner?.(); s.buffer = b; s.playbackRate.value = rate; const g = gain(v, to); if (p) { p.pan.value = pan; s.connect(p).connect(g); } else s.connect(g); dur ? s.start(t, off, dur) : s.start(t, off); };
  const bell = (t, m, v, to = mus) => play(bank(m), t, v, to, { pan: ((m * 5) % 9 - 4) / 10 });
  function swish(t, d, f0, f1, v, q = .7, peak = .35) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = gain(0, sfx); s.buffer = N; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * peak); g.gain.linearRampToValueAtTime(0, t + d); s.connect(f).connect(g); s.start(t, (t * .7) % 2); s.stop(t + d); }
  function pad(t, chord) { // 숨 쉬듯 부풀었다 꺼지는 현
    const f = ac.createBiquadFilter(), g = gain(0, mus); f.type = 'lowpass'; f.frequency.value = 760; f.Q.value = .3; f.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.052, t + BAR * .45); g.gain.linearRampToValueAtTime(0, t + BAR * 1.35);
    for (const m of chord) for (const d of [-6, 6]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m + KEY); o.detune.value = d; o.connect(gain(m < 50 ? .5 : .3, f)); o.start(t); o.stop(t + BAR * 1.4); } }
  function tick() { // 조금 앞서 예약한다
    const until = ac.currentTime + .6;
    for (;;) { const t = start + lap * LOOP + at * BEAT; if (t > until) break; const [n, m] = TUNE[ni]; if (m) { bell(t, m + 12 + KEY, .27); if (n > 1.4) bell(t + .012, m + KEY, .07); } at += n; if (++ni === TUNE.length) { ni = 0; at = 0; lap++; } }
    for (;;) { const t = start + bi * BAR; if (t > until) break; const c = CH[BARS[bi % BARS.length]]; pad(t, c); [[0, 0], [1, 2], [1.5, 3], [2, 1], [2.5, 2]].forEach(([b, k]) => bell(t + b * BEAT, c[k] + 12 + KEY, .062)); bi++; }
  }
  return {
    warm,
    /** 누른 순간에만 부른다. 브라우저가 소리를 허락하는 때다 */
    unlock() {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return; if (!ac) {
        try { ac = new A({ sampleRate: SR }); } catch { ac = new A(); } if (ac.sampleRate !== SR) ir = hall(2.6, ac.sampleRate); // 울림만은 기기와 샘플레이트가 같아야 한다
        const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; out = gain(muted ? 0 : .95, ac.destination); comp.connect(out); mus = gain(1, comp); sfx = gain(1, comp);
        rev = ac.createConvolver(); rev.buffer = ir ??= hall(2.6); N ??= noise(3); rev.connect(gain(.55, comp)); mus.connect(gain(.5, rev)); sfx.connect(gain(.35, rev));
      } ac.resume?.().catch?.(() => {});
    },
    open() { if (!ac) return; const t = ac.currentTime + .02; swish(t, .16, 2600, 900, .16, .8, .1); swish(t + .2, 1.5, 700, 2600, .1, .5, .5); swish(t + .5, 1.1, 3800, 5200, .035, .8, .4); [74, 78, 81, 86, 90, 93].forEach((m, i) => bell(t + .75 + i * .13, m, .1, sfx)); },
    inside() { if (!ac) return; const t = ac.currentTime; swish(t, 2.6, 220, 720, .2, .6, .42); if (!wind) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), l = ac.createOscillator(), lg = gain(150, f.frequency); s.buffer = N; s.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .9; wind = gain(0, sfx); s.connect(f).connect(wind); l.frequency.value = .11; l.connect(lg); s.start(); l.start(); } wind.gain.cancelScheduledValues(t); wind.gain.setValueAtTime(wind.gain.value, t); wind.gain.linearRampToValueAtTime(.028, t + 3); },
    music() { if (!ac || timer) return; mus.gain.cancelScheduledValues(ac.currentTime); mus.gain.setValueAtTime(1, ac.currentTime); start = ac.currentTime + .25; ni = bi = at = lap = 0; tick(); timer = setInterval(tick, 200); },
    /** 글자에 불이 켜지는 소리. 그때 흐르는 화음에서 음을 고른다 */
    chime(i) { if (!ac) return; const t = ac.currentTime + .01, bar = timer ? Math.max(0, Math.floor((t - start) / BAR)) % BARS.length : 0, c = CH[BARS[bar]].map(m => m + KEY); [c[1] + 24, c[2] + 24, c[3] + 24, c[1] + 36].forEach((m, k) => bell(t + k * .07, m, .1 - k * .014, sfx)); swish(t, .9, 5200, 8200, .03, 1.2, .08); },
    /** 장식을 다는 소리. 달수록 음이 올라간다 */
    pop(n) { if (!ac) return; const t = ac.currentTime + .005, k = [0, 2, 4, 7, 9][n % 5] + 12 * ((n / 5 | 0) % 2); bell(t, 74 + k, .15, sfx); bell(t + .05, 86 + k, .06, sfx); },
    strew() { if (!ac) return; const t = ac.currentTime + .02; for (let i = 0; i < 16; i++) bell(t + i * .115, 62 + KEY + [0, 4, 7, 11, 12, 16, 19, 23][i % 8] + 12 * (i >> 3), .1, sfx); swish(t, 2, 1800, 6400, .035, .8, .6); },
    stop() { if (!ac) return; clearInterval(timer); timer = 0; const t = ac.currentTime; for (const g of [mus, wind]) if (g) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + .5); } },
    mute(v) { muted = v; if (ac) out.gain.setTargetAtTime(v ? 0 : .95, ac.currentTime, .05); }, get muted() { return muted; },
    sleep(v) { if (ac) (v ? ac.suspend() : ac.resume()).catch(() => {}); }, get playing() { return !!timer && ac.state === 'running'; },
  };
}
