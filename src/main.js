import { makeStage } from './stage.js';
import { makeAudio } from './audio.js';
import { WORD, MAX, encode, decode, tidy, fit, chars } from './link.js';

const $ = id => document.getElementById(id), root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HINT = ['크게 웃을 일이 많았던 올해,', '리본처럼 예쁘게 이어진 우리.', '스쳐 가는 추운 날에도', '마음만은 늘 따뜻하길.', '스물네 시간 행복한 성탄절 보내!'];
const SAMPLE = { to: '', from: '', lines: HINT };
const received = decode(location.hash), broken = location.hash.length > 1 && !received;
let card = received ?? SAMPLE, view = '', stage = null, mine = false, link = ''; // mine: 내가 쓰는 카드를 미리 보는 중
const sound = makeAudio(), safe = f => (...a) => { try { return f(...a); } catch (e) { console.warn('소리 없이 이어 간다', e); } }; // 소리가 막혀도 카드는 열린다
const audio = Object.fromEntries(['warm', 'unlock', 'open', 'inside', 'music', 'chime', 'stop', 'mute', 'sleep'].map(k => [k, safe(sound[k])])), layers = ['home', 'closed', 'show', 'form', 'done'];

const cover = c => c.to ? c.to + '에게' : c === SAMPLE ? '크리스마스 오행시' : '소중한 당신에게';
async function letters(text) { // 카드에 새길 글자의 글꼴을 먼저 받는다. 늦으면 기본 글꼴로 간다
  const f = document.fonts; if (f) await Promise.race([Promise.allSettled([f.load('700 54px "Gowun Batang"', text + WORD.join('')), f.load('132px "Pinyon Script"', 'Merry Christmas')]), new Promise(r => setTimeout(r, 5000))]);
}
function show(v) {
  view = v; for (const l of layers) $(l).classList.toggle('on', l === v); $('mute').hidden = !(v === 'show' && !root.classList.contains('flat'));
  if (v !== 'show') { $('line').classList.remove('on'); $('poem').classList.remove('on'); $('after').classList.remove('on'); }
  const still = v === 'form' || v === 'done'; if (stage) still ? stage.pause() : document.hidden || stage.run();
}

// ── 시를 화면에 올린다. 사용자가 쓴 글은 언제나 글자로만 넣는다
function writeLine(i) {
  const p = $('line').querySelector('p'), text = card.lines[i]; $('line').querySelector('b').textContent = WORD[i]; p.textContent = ''; p.setAttribute('aria-label', text); let n = 0;
  text.split(' ').forEach((w, k) => { if (k) p.append(' '); const cs = chars(w), box = document.createElement('span'); box.className = cs.length > 11 ? 'w long' : 'w'; box.ariaHidden = 'true'; for (const c of cs) { const s = document.createElement('span'); s.className = 'c'; s.style.setProperty('--i', n++); s.textContent = c; box.append(s); } p.append(box); });
  $('line').classList.add('on');
}
function writePoem() {
  const ol = $('poem').querySelector('ol'); ol.textContent = '';
  card.lines.forEach((t, i) => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = WORD[i]; s.textContent = t.slice(WORD[i].length).trimStart(); li.ariaLabel = t; li.style.setProperty('--n', i); li.append(b, s); ol.append(li); });
  if (card.from) { const li = document.createElement('li'); li.className = 'by'; li.style.setProperty('--n', 5); li.textContent = card.from + ' 드림'; ol.append(li); }
  $('again').textContent = '다시 보기'; $('mine').textContent = mine ? '링크 만들기' : '나도 카드 만들기';
}
function ending() { writePoem(); $('line').classList.remove('on'); $('poem').scrollTop = 0; $('poem').classList.add('on'); $('after').classList.add('on'); }

const hooks = {
  open: () => audio.open(), inside: () => audio.inside(), glow: () => audio.music(),
  line: i => { writeLine(i); audio.chime(i); }, leave: () => $('line').classList.remove('on'), end: ending,
  lost: () => { root.classList.add('flat'); if (view === 'show') ending(); },
};
function play() {
  $('poem').classList.remove('on'); $('after').classList.remove('on'); show('show');
  if (!stage || root.classList.contains('flat')) return ending(); audio.unlock(); stage.play(card.lines.map(l => chars(l).length));
}
function closeCard() { audio.stop(); stage?.table(false); show('closed'); }

// ── 쓰기
const field = WORD.map((c, i) => {
  const l = document.createElement('label'), b = document.createElement('b'), t = document.createElement('textarea'); l.className = 'f v'; b.textContent = c; b.ariaHidden = 'true'; t.rows = 1; t.placeholder = HINT[i]; t.setAttribute('aria-label', `${i + 1}번째 줄, ‘${c}’로 시작`); t.enterKeyHint = 'next'; l.append(b, t); $('verses').append(l);
  t.addEventListener('blur', () => { t.value = t.value.trim() === c || !t.value.trim() ? '' : fit(t.value, i); grow(t); });
  t.addEventListener('input', e => { l.classList.remove('bad'); $('msg').textContent = ''; if (!e.isComposing && /\n/.test(t.value)) t.value = t.value.replace(/\s*\n\s*/g, ' '); const n = chars(t.value).length; if (!e.isComposing && n > MAX.line) t.value = chars(t.value).slice(0, MAX.line).join(''); if (n > MAX.line - 1) $('msg').textContent = `한 줄은 ${MAX.line}자까지 쓸 수 있어요.`; grow(t); });
  t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); (field[i + 1] ?? $('from')).focus(); } }); return t;
});
function grow(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }
for (const id of ['to', 'from']) $(id).addEventListener('input', e => { if (!e.isComposing) e.target.value = chars(e.target.value).slice(0, MAX.name).join(''); });
$('to').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); field[0].focus(); } });
function draft() {
  document.activeElement?.blur?.(); const bad = field.findIndex(t => !t.value.trim()); field.forEach((t, i) => t.parentNode.classList.toggle('bad', i === bad));
  if (bad >= 0) { $('msg').textContent = `${bad + 1}번째 줄 ‘${WORD[bad]}’를 채워 주세요.`; field[bad].focus(); return null; }
  return { to: tidy($('to').value, MAX.name), from: tidy($('from').value, MAX.name), lines: field.map((t, i) => fit(t.value, i)) };
}
function openForm() { audio.stop(); if (stage) { stage.table(true); stage.skip(1.2); } if (location.hash) history.replaceState(null, '', location.pathname); mine = false; $('msg').textContent = ''; show('form'); field.forEach(grow); $('form').scrollTop = 0; }
async function preview() { mine = true; await letters(cover(card)); stage?.name(cover(card)); closeCard(); }
function finish() { link = location.origin + location.pathname + '#' + encode(card); $('url').value = link; $('toast').textContent = ''; $('share').hidden = !navigator.share; audio.stop(); show('done'); }

$('write').onclick = openForm; $('sample').onclick = () => { mine = false; card = SAMPLE; closeCard(); play(); };
$('hit').onclick = play; $('close').onclick = () => { stage?.table(true); show('home'); }; $('closeDone').onclick = $('edit').onclick = openForm;
$('preview').onclick = () => { const d = draft(); if (d) { card = d; preview(); } };
$('form').querySelector('form').onsubmit = e => { e.preventDefault(); const d = draft(); if (d) { card = d; finish(); } };
$('see').onclick = preview; $('again').onclick = e => { e.stopPropagation(); closeCard(); }; $('mine').onclick = e => { e.stopPropagation(); mine ? finish() : openForm(); };
$('show').onclick = () => { if (!$('after').classList.contains('on')) stage?.next(); };
$('mute').onclick = () => { audio.mute(!sound.muted); $('mute').setAttribute('aria-pressed', sound.muted); $('mute').ariaLabel = sound.muted ? '소리 켜기' : '소리 끄기'; };
$('share').onclick = async () => { try { await navigator.share({ title: '크리스마스 카드', text: card.to ? `${card.to}에게 보내는 크리스마스 카드` : '크리스마스 카드가 도착했어요', url: link }); } catch (e) { if (e.name !== 'AbortError') $('toast').textContent = '보내기 창을 열지 못했어요. 링크를 복사해 주세요.'; } };
$('copy').onclick = async () => {
  let ok = false; try { await navigator.clipboard.writeText(link); ok = true; } catch { const u = $('url'); u.focus(); u.setSelectionRange(0, link.length); try { ok = document.execCommand('copy'); } catch { /* 아래 안내로 간다 */ } }
  $('toast').textContent = ok ? '복사했어요. 채팅방에 붙여 넣으세요.' : '위 링크를 길게 눌러 복사해 주세요.';
};
addEventListener('keydown', e => { if (view === 'show' && (e.key === ' ' || e.key === 'ArrowRight') && e.target === document.body) $('show').click(); });
addEventListener('hashchange', () => { if (location.hash.length > 1) location.reload(); });
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') stage?.point(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
document.addEventListener('visibilitychange', () => { audio.sleep(document.hidden); if (!stage) return; document.hidden || view === 'form' || view === 'done' ? stage.pause() : stage.run(); });
let wide = innerWidth; addEventListener('resize', () => { if ((view === 'form' || view === 'done') && wide === innerWidth) return; wide = innerWidth; stage?.resize(); }); // 글자판이 올라올 때는 다시 그리지 않는다

const start = () => { $('load').classList.remove('on'); if (broken) { show('home'); $('home').querySelector('p').textContent = '링크가 잘렸거나 잘못됐어요. 받은 링크를 다시 확인해 주세요.'; } else show(received ? 'closed' : 'home'); };
(async () => {
  try { await letters(cover(card)); stage = await makeStage($('gl'), { name: cover(card), hooks, calm, progress: p => $('load').style.setProperty('--p', p) }); stage.table(!received); addEventListener('orientationchange', () => setTimeout(() => stage.resize(), 250)); }
  catch (e) { console.warn('3D를 쓸 수 없어 글로 보여 준다', e); root.classList.add('flat'); stage = null; }
  start(); setTimeout(audio.warm, 400); document.fonts?.load('700 27px "Gowun Batang"', card.lines.join('')).catch(() => {});
})();
window.card = { get stage() { return stage; }, get view() { return view; }, sound };
