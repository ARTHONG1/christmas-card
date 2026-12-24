import { makeStage } from './stage.js';
import { makeAudio } from './audio.js';
import { WORD, MAX, encode, decode, tidy, fit, chars } from './link.js';
import { KINDS, TINTS, ROPES, LAMPS, TOPS, MAX as FULL, blank } from './tree.js';
import { auto, settle } from './dress.js';

const $ = id => document.getElementById(id), root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HINT = ['크게 웃을 일이 많았던 올해,', '리본처럼 예쁘게 이어진 우리.', '스쳐 가는 추운 날에도', '마음만은 늘 따뜻하길.', '스물네 시간 행복한 성탄절 보내!'];
const SAMPLE = { to: '', from: '', lines: HINT, tree: auto(10, 48) };
const received = decode(location.hash), broken = location.hash.length > 1 && !received;
let card = received ?? SAMPLE, view = '', stage = null, mine = false, link = ''; // mine: 내가 쓰는 카드를 미리 보는 중
const sound = makeAudio(), safe = f => (...a) => { try { return f(...a); } catch (e) { console.warn('소리 없이 이어 간다', e); } }; // 소리가 막혀도 카드는 열린다
const audio = Object.fromEntries(['warm', 'unlock', 'open', 'inside', 'music', 'chime', 'pop', 'strew', 'stop', 'mute', 'sleep'].map(k => [k, safe(sound[k])])), layers = ['home', 'closed', 'show', 'dress', 'form', 'done'];

const cover = c => c.to ? c.to + '에게' : c === SAMPLE ? '크리스마스 오행시' : '소중한 당신에게';
async function letters(text) { // 카드에 새길 글자의 글꼴을 먼저 받는다. 늦으면 기본 글꼴로 간다
  const f = document.fonts; if (f) await Promise.race([Promise.allSettled([f.load('700 50px "Pretendard Variable"', text), f.load('400 90px "Bagel Fat One"', 'Merry Christmas' + WORD.join(''))]), new Promise(r => setTimeout(r, 5000))]);
}
const still = v => v === 'form' || v === 'done';
function show(v) {
  view = v; for (const l of layers) $(l).classList.toggle('on', l === v); $('mute').hidden = !(v === 'show' && !root.classList.contains('flat'));
  if (v !== 'show') { $('line').classList.remove('on'); $('poem').classList.remove('on'); $('after').classList.remove('on'); }
  if (stage) still(v) ? stage.pause() : document.hidden || stage.run();
}
// 휴대폰의 뒤로 가기로 앞 단계에 돌아간다. 쓰던 내용은 이 화면에만 있고 어디에도 저장하지 않는다
const forward = v => { if (history.state?.v !== v) history.pushState({ v }, '', location.pathname); };
const back = () => history.state?.v ? history.back() : openHome();
addEventListener('popstate', e => { const v = e.state?.v; audio.stop(); v === 'dress' ? openDress(true) : v === 'form' || v === 'preview' || v === 'done' ? openForm(true) : location.hash.length > 1 ? 0 : openHome(); });
function openHome() { mine = false; audio.stop(); stage?.tree(SAMPLE.tree); if (stage && view !== 'home') { stage.run(); stage.card(true); } show('home'); }

// ── 시를 화면에 올린다. 사용자가 쓴 글은 언제나 글자로만 넣는다
function writeLine(i) {
  const p = $('line').querySelector('p'), text = card.lines[i]; $('line').querySelector('b').textContent = WORD[i]; $('line').dataset.i = i; p.textContent = ''; p.setAttribute('aria-label', text); let n = 0;
  text.split(' ').forEach((w, k) => { if (k) p.append(' '); const cs = chars(w), box = document.createElement('span'); box.className = cs.length > 11 ? 'w long' : 'w'; box.ariaHidden = 'true'; for (const c of cs) { const s = document.createElement('span'); s.className = 'c'; s.style.setProperty('--i', n++); s.textContent = c; box.append(s); } p.append(box); });
  $('line').classList.add('on');
}
function writePoem() {
  const ol = $('poem').querySelector('ol'); ol.textContent = '';
  card.lines.forEach((t, i) => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = WORD[i]; s.textContent = t.slice(WORD[i].length).trimStart(); li.ariaLabel = t; li.style.setProperty('--n', i); li.append(b, s); ol.append(li); });
  if (card.from) { const li = document.createElement('li'); li.className = 'by'; li.style.setProperty('--n', 5); li.textContent = card.from + ' 드림'; ol.append(li); }
  $('mine').textContent = mine ? '링크 만들기' : '나도 만들기';
}
function ending() { writePoem(); $('line').classList.remove('on'); $('poem').scrollTop = 0; $('poem').classList.add('on'); $('after').classList.add('on'); }

const landed = () => { $('closed').classList.add('ready'); };
const hooks = {
  land: landed, open: () => audio.open(), inside: () => audio.inside(), glow: () => audio.music(),
  line: i => { writeLine(i); audio.chime(i); }, leave: () => $('line').classList.remove('on'), end: ending,
  lost: () => { root.classList.add('flat'); if (view === 'show') ending(); else if (view === 'dress') openForm(); },
};
function play() {
  if (stage && !root.classList.contains('flat') && stage.state.mode === 'drone' && !$('closed').classList.contains('ready')) { stage.hurry(); return; } // 날아오는 중이면 카드 앞으로 건너뛴다. 내려앉은 뒤에는 바로 연다
  $('poem').classList.remove('on'); $('after').classList.remove('on'); show('show');
  if (!stage || root.classList.contains('flat')) return ending(); audio.unlock(); stage.play(card.lines.map(l => chars(l).length));
}
function closeCard() { audio.stop(); $('closed').querySelector('b').textContent = card.to ? `${card.to}에게 온 카드` : '카드가 도착했어요'; stage?.tree(card.tree ?? null); $('closed').classList.remove('ready'); stage?.run(); stage?.card(false); show('closed'); if (!stage || calm) landed(); }

// ── 트리 꾸미기. 장식은 바꿀 때마다 새 배열로 두어 되돌리기가 쉽다
let tree = blank(), kind = 12, tint = 0, sel = null, past = [], seed = Math.random() * 1e6 | 0, thumbed = -1, touched = 0;
const ORDER = [12, 13, 14, 15, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const picks = ORDER.map(k => { const b = el('button', 'pick'); b.append(el('i'), el('span', '', KINDS[k])); b.onclick = () => { kind = k; if (sel) choose(null); paint(); tell(`트리를 눌러 ${KINDS[k]}${josa(KINDS[k])} 달아 보세요.`); }; $('kinds').append(b); return b; });
const dots = TINTS.map(([n, c], i) => { const b = el('button', 'dot'); b.ariaLabel = n; b.style.setProperty('--c', '#' + c.toString(16).padStart(6, '0')); b.onclick = () => { tint = i; if (sel) { const next = [sel[0], i, sel[2], sel[3]]; swap(sel, next, 'drop'); choose(next); } paint(); }; $('tints').append(b); return b; });
const josa = w => (w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '을' : '를';
const chips = (id, names, key, dot) => names.map((n, i) => { const b = el('button', 'chip'); if (dot) { const d = el('i'); d.style.background = dot(i); b.append(d); } b.append(n); b.onclick = () => { change({ ...tree, [key]: i }); audio.pop(i); }; $(id).append(b); return b; });
const css = ([r, g, b]) => `rgb(${[r, g, b].map(x => Math.round(Math.min(1, x) ** .45 * 255)).join()})`;
const sets = { rope: chips('ropes', ROPES, 'rope'), lamp: chips('lamps', LAMPS.map(l => l[0]), 'lamp', i => { const c = LAMPS[i][1].map(css); return c.length > 1 ? `conic-gradient(${c.map((x, k) => `${x} ${k / c.length * 100}% ${(k + 1) / c.length * 100}%`).join()})` : c[0]; }), top: chips('tops', TOPS, 'top') };
const tabs = [...document.querySelectorAll('#tabs button')]; tabs.forEach(b => b.onclick = () => { tabs.forEach(x => x.setAttribute('aria-selected', x === b)); for (const p of document.querySelectorAll('.pane')) p.hidden = p.id !== b.dataset.p; choose(null); });
let telling = 0; function tell(text, ms = 2600) { $('tip').textContent = text; $('tip').classList.add('on'); clearTimeout(telling); telling = setTimeout(() => $('tip').classList.remove('on'), ms); }
function change(next, how) { past.push(tree); if (past.length > 60) past.shift(); tree = next; stage?.tree(tree, how); paint(); }
function swap(a, b, how) { change({ ...tree, items: tree.items.map(i => i === a ? b : i) }, how); }
function choose(i) { sel = i; stage?.mark(i); if (i) tint = i[1]; paint(); follow(); }
function follow() { // 고른 장식 옆에 빼기 단추를 붙여 둔다
  const p = $('pop'); if (!sel || !stage || view !== 'dress' || drag) { p.hidden = true; return; } const w = stage.where(sel); p.hidden = !w.front; const top = (w.y - w.r) * innerHeight; p.style.transform = `translate(${Math.max(56, Math.min(innerWidth - 56, w.x * innerWidth))}px,${top > 120 ? top - 8 : (w.y + w.r) * innerHeight + 60}px) translate(-50%,-100%)`; requestAnimationFrame(follow);
}
function paint() {
  picks.forEach((b, i) => b.setAttribute('aria-pressed', ORDER[i] === (sel ? sel[0] : kind))); dots.forEach((b, i) => b.setAttribute('aria-pressed', i === tint));
  for (const k in sets) sets[k].forEach((b, i) => b.setAttribute('aria-pressed', tree[k] === i)); $('count').textContent = `${tree.items.length} / ${FULL}`; $('undo').disabled = !past.length; $('wipe').disabled = !tree.items.length;
  if (stage && view === 'dress' && thumbed !== tint) { thumbed = tint; const c = stage.thumbs(tint); picks.forEach((b, i) => { const e = c[ORDER[i]]; e.ariaHidden = 'true'; b.firstChild.replaceChildren(e); }); }
}
/** 패널이 가린 만큼 트리를 비켜 세운다 */
function fitDeck() { const r = $('panel').getBoundingClientRect(), beside = r.left > innerWidth * .3; stage?.dress(beside ? 0 : r.height / innerHeight, beside ? r.width / innerWidth : 0); }
function openDress(quiet) {
  audio.stop(); audio.unlock(); mine = false; if (!stage || root.classList.contains('flat')) return openForm(quiet); if (!quiet) forward('dress'); stage.tree(tree); show('dress'); sel = null; drag = null; fitDeck(); paint(); follow(); $('near').setAttribute('aria-pressed', false);
  if (!touched) tell('장식을 고르고 트리를 눌러 달아 보세요.', 6000);
}
let drag = null; const fingers = new Map(), pad = $('pad'), at = e => [e.clientX / innerWidth, e.clientY / innerHeight];
function carry() { // 장식을 든 채로 가장자리에 가면 트리가 따라 돈다
  if (!drag?.item) return; const [x, y] = drag.at, r = $('panel').getBoundingClientRect(), w = r.left > innerWidth * .3 ? r.left / innerWidth : 1, k = x / w; if (k < .14) stage.turn(.005); else if (k > .86) stage.turn(-.005);
  const f = stage.find(x + drag.dx, y + drag.dy); if (f) { const next = [drag.item[0], drag.item[1], ...settle(...f)]; if (next[2] !== drag.item[2] || next[3] !== drag.item[3]) { tree = { ...tree, items: tree.items.map(i => i === drag.item ? next : i) }; drag.item = next; stage.tree(tree); stage.mark(next); } } drag.raf = requestAnimationFrame(carry);
}
pad.addEventListener('pointerdown', e => {
  try { pad.setPointerCapture(e.pointerId); } catch { /* 이미 뗀 손가락 */ } fingers.set(e.pointerId, at(e)); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; if (drag?.item) drop(); drag = { pinch: Math.hypot((a[0] - b[0]) * innerWidth, (a[1] - b[1]) * innerHeight), zoom: stage.zoom }; return; }
  const p = at(e), hit = stage.pick(...p); drag = { from: p, at: p, hit, touch: e.pointerType !== 'mouse', moved: false };
});
pad.addEventListener('pointermove', e => {
  if (!fingers.has(e.pointerId) || !drag) return; const p = at(e), was = fingers.get(e.pointerId); fingers.set(e.pointerId, p);
  if (drag.pinch) { if (fingers.size > 1) { const [a, b] = [...fingers.values()]; stage.zoom = drag.zoom * Math.hypot((a[0] - b[0]) * innerWidth, (a[1] - b[1]) * innerHeight) / drag.pinch; $('near').setAttribute('aria-pressed', stage.zoom > 1.3); } return; }
  if (!drag.moved) { if (Math.hypot((p[0] - drag.from[0]) * innerWidth, (p[1] - drag.from[1]) * innerHeight) < 8) return; drag.moved = true; if (drag.hit) { const w = stage.where(drag.hit); drag.dx = w.x - drag.from[0]; drag.dy = w.y - drag.from[1] - (drag.touch ? 34 / innerHeight : 0); drag.item = drag.hit; drag.before = tree; choose(null); carry(); } }
  drag.at = p; if (!drag.item) { stage.turn(p[0] - was[0]); stage.pan(p[1] - was[1]); }
});
function drop() { cancelAnimationFrame(drag.raf); const it = drag.item, next = [...it]; past.push(drag.before); tree = { ...tree, items: tree.items.map(i => i === it ? next : i) }; stage.tree(tree, 'drop'); audio.pop(tree.items.length); touched++; drag = null; choose(next); }
const lift = e => {
  if (!fingers.delete(e.pointerId) || !drag) return; if (drag.pinch) { if (!fingers.size) drag = null; return; } if (drag.item) return drop(); const d = drag; drag = null; if (d.moved || e.type === 'pointercancel') return;
  if (d.hit) return choose(d.hit === sel ? null : d.hit); const f = stage.find(...d.from); if (!f) return choose(null); if (tree.items.length >= FULL) return tell(`장식은 ${FULL}개까지 달 수 있어요.`);
  choose(null); change({ ...tree, items: [...tree.items, [kind, tint, ...settle(...f)]] }, 'pop'); audio.pop(tree.items.length); if (++touched === 2) tell('장식을 끌면 옮겨지고, 빈 곳을 밀면 트리가 돌아요.', 5000);
};
pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift); pad.addEventListener('wheel', e => { e.preventDefault(); stage.zoom *= Math.exp(-e.deltaY * .0015); $('near').setAttribute('aria-pressed', stage.zoom > 1.3); }, { passive: false });
const pull = () => { if (!sel) return; const i = sel; choose(null); change({ ...tree, items: tree.items.filter(x => x !== i) }); };
$('off').onclick = pull; $('undo').onclick = () => { if (!past.length) return; tree = past.pop(); choose(null); stage.tree(tree); paint(); };
$('wipe').onclick = () => { choose(null); change({ ...tree, items: [] }); tell('모두 뺐어요. 되돌리기로 다시 가져올 수 있어요.'); };
$('auto').onclick = () => { choose(null); change(auto(++seed), 'rain'); audio.strew(); touched++; };
$('near').onclick = () => { const v = stage.zoom < 1.3; stage.zoom = v ? 2.1 : 1; $('near').setAttribute('aria-pressed', v); if (v) tell('밀어서 위아래로 움직여 보세요.'); };
$('dressBack').onclick = () => back(); $('dressNext').onclick = () => { choose(null); openForm(); };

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
  return { to: tidy($('to').value, MAX.name), from: tidy($('from').value, MAX.name), lines: field.map((t, i) => fit(t.value, i)), tree };
}
function openForm(quiet) { audio.stop(); if (quiet !== true) forward('form'); mine = false; $('msg').textContent = ''; if (stage) { stage.tree(tree); fitDeckStill(); } show('form'); field.forEach(grow); $('form').scrollTop = 0; }
function fitDeckStill() { if (view === 'dress') return; stage.dress(.4, 0); stage.skip(2); } // 글 쓰는 화면 뒤에도 내 트리가 비친다
async function preview() { mine = true; forward('preview'); await letters(cover(card)); stage?.name(cover(card)); closeCard(); }
function finish() { forward('done'); link = location.origin + location.pathname + '#' + encode(card); $('url').value = link; $('toast').textContent = ''; $('share').hidden = !navigator.share; audio.stop(); show('done'); }

$('start').onclick = () => openDress(); $('sample').onclick = () => { mine = false; card = SAMPLE; if (stage?.state.mode === 'drone') stage.card(false); play(); };
$('hit').onclick = play; $('close').onclick = back; $('closeDone').onclick = $('edit').onclick = () => openForm(); $('again').onclick = e => { e.stopPropagation(); closeCard(); };
$('preview').onclick = () => { const d = draft(); if (d) { card = d; preview(); } };
$('form').querySelector('form').onsubmit = e => { e.preventDefault(); const d = draft(); if (d) { card = d; finish(); } };
$('see').onclick = preview; $('mine').onclick = e => { e.stopPropagation(); mine ? finish() : openDress(); };
$('home').addEventListener('click', e => { if (!e.target.closest('button')) stage?.hurry(); });
$('show').onclick = () => { if (!$('after').classList.contains('on')) stage?.next(); };
let hold = null; $('show').addEventListener('pointerdown', e => { if ($('after').classList.contains('on') && !e.target.closest('button')) hold = e.clientX; }); addEventListener('pointermove', e => { if (hold === null) return; stage?.turn((e.clientX - hold) / innerWidth); hold = e.clientX; }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { hold = null; }); // 다 읽은 뒤에는 트리를 돌려 볼 수 있다
$('mute').onclick = () => { audio.mute(!sound.muted); $('mute').setAttribute('aria-pressed', sound.muted); $('mute').ariaLabel = sound.muted ? '소리 켜기' : '소리 끄기'; };
$('share').onclick = async () => { try { await navigator.share({ title: '크리스마스 카드', text: card.to ? `${card.to}에게 보내는 크리스마스 카드` : '크리스마스 카드가 도착했어요', url: link }); } catch (e) { if (e.name !== 'AbortError') $('toast').textContent = '보내기 창을 열지 못했어요. 링크를 복사해 주세요.'; } };
$('copy').onclick = async () => {
  let ok = false; try { await navigator.clipboard.writeText(link); ok = true; } catch { const u = $('url'); u.focus(); u.setSelectionRange(0, link.length); try { ok = document.execCommand('copy'); } catch { /* 아래 안내로 간다 */ } }
  $('toast').textContent = ok ? '복사했어요. 채팅방에 붙여 넣으세요.' : '위 링크를 길게 눌러 복사해 주세요.';
};
addEventListener('keydown', e => { if (view === 'show' && (e.key === ' ' || e.key === 'ArrowRight') && e.target === document.body) $('show').click(); if (view === 'dress') { if (e.key === 'Delete' || e.key === 'Backspace') pull(); if (e.key === 'Escape') choose(null); if (e.key === 'ArrowLeft') stage.turn(-.06); if (e.key === 'ArrowRight') stage.turn(.06); if ((e.metaKey || e.ctrlKey) && e.key === 'z') $('undo').click(); } });
addEventListener('hashchange', () => { if (location.hash.length > 1) location.reload(); });
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') stage?.point(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
document.addEventListener('visibilitychange', () => { audio.sleep(document.hidden); if (!stage) return; document.hidden || still(view) ? stage.pause() : stage.run(); });
let wide = innerWidth; const refit = () => { stage?.resize(); if (view === 'dress') fitDeck(); }; addEventListener('resize', () => { if (still(view) && wide === innerWidth) return; wide = innerWidth; refit(); }); // 글자판이 올라올 때는 다시 그리지 않는다

const start = () => { $('load').classList.remove('on'); if (broken) { show('home'); $('home').querySelector('p').textContent = '링크가 잘렸거나 잘못됐어요. 받은 링크를 다시 확인해 주세요.'; } else if (received) { $('closed').querySelector('b').textContent = card.to ? `${card.to}에게 온 카드` : '카드가 도착했어요'; show('closed'); if (!stage || calm) landed(); } else show('home'); };
if (history.state) history.replaceState(null, '', location.href); // 새로 고치면 처음부터
(async () => {
  try { await letters(cover(card)); stage = await makeStage($('gl'), { name: cover(card), tree: card.tree, hooks, calm, progress: p => $('load').style.setProperty('--p', p) }); stage.intro(!received); addEventListener('orientationchange', () => setTimeout(refit, 250)); }
  catch (e) { console.warn('3D를 쓸 수 없어 글로 보여 준다', e); root.classList.add('flat'); stage = null; }
  start(); setTimeout(audio.warm, 400); const f = document.fonts; f?.load('700 27px "Pretendard Variable"', card.lines.join('')).catch(() => {});
})();
window.card = { get stage() { return stage; }, get view() { return view; }, get tree() { return tree; }, get data() { return card; }, sound };
