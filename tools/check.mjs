// npm run check → 쓰기부터 받는 화면까지 실제로 눌러 보며 확인한다. URL0=주소 를 앞에 붙이면 공개된 주소를 검사한다
import { deflateSync, strToU8 } from 'fflate';
import { launch, URL0, PHONE, DESK, NOGL } from './pw.mjs'; import { encode, decode, WORD, chars } from '../src/link.js';
let bad = 0; const ok = (name, v, more = '') => { if (!v) bad++; console.log(v ? '  통과' : '✗ 실패', name, more); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('링크 코덱');
const base = { to: '민지', from: '지은', lines: ['크게 웃자', '리본을 풀고', '스르륵', '마음을 담아', '스마일!'] };
ok('한글 왕복', same(decode('#' + encode(base)), base));
const emoji = { to: '👨‍👩‍👧‍👦가족', from: '🎄', lines: ['크🎅🏽', '리🇰🇷 <b>굵게</b>', '스"&\'', '마\\n', '스%23#?'] }; ok('이모지·특수문자 왕복', same(decode(encode(emoji)), emoji));
const r = () => String.fromCharCode(0xac00 + Math.floor(Math.random() * 11172)), long = { to: Array.from({ length: 12 }, r).join(''), from: Array.from({ length: 12 }, r).join(''), lines: WORD.map(c => c + Array.from({ length: 39 }, r).join('')) };
ok('가장 긴 글 왕복', same(decode(encode(long)), long), encode(long).length + '자'); ok('빈 이름', same(decode(encode({ ...base, to: '', from: '' })), { ...base, to: '', from: '' }));
const h = encode(base); console.log('  보통 링크', (URL0 + '#' + h).length, '자'); ok('잘린 링크는 모두 거른다', Array.from({ length: h.length - 1 }, (_, i) => decode(h.slice(0, i + 1))).every(x => x === null));
ok('엉뚱한 값', ['', '#', '#abc', '#z', '#%EA%B0%80', '#zAAAAAAAA', '#' + 'z'.repeat(9000)].every(x => decode(x) === null));
const sum = s => { let k = 7; for (let i = 0; i < s.length; i++) k = (k * 31 + s.charCodeAt(i)) % 1296; return k.toString(36).padStart(2, '0'); }, bomb = 'z' + Buffer.from(deflateSync(strToU8('가'.repeat(2e6)))).toString('base64url').slice(0, 5900); ok('부풀린 압축도 멈추지 않는다', (() => { const t = Date.now(); decode(bomb + sum(bomb)); return Date.now() - t < 500; })());

const b = await launch(), logs = []; const open = async (o, url) => { const c = await b.newContext({ ...o, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(); p.reqs = []; p.on('request', q => p.reqs.push(q.url())); p.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall|GL Driver/.test(m.text())) logs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => logs.push(String(e))); await p.goto(url); await p.waitForFunction(() => window.card?.view, null, { timeout: 60000 }); return p; };
const fill = async (p, c) => { await p.fill('#to', c.to); for (let i = 0; i < 5; i++) await p.locator('#verses textarea').nth(i).fill(c.lines[i]); await p.fill('#from', c.from); };
const watch = async p => { await p.click('#hit'); const seen = []; for (let i = 0; i < 5; i++) { await p.waitForFunction(n => document.querySelector('#line.on b')?.textContent && document.querySelector('#line p').ariaLabel && card.stage.state.idx === n && document.querySelector('#line').classList.contains('on'), i, { timeout: 60000 }); seen.push(await p.evaluate(() => document.querySelector('#line p').ariaLabel)); await p.evaluate(n => { let g = 0; card.stage.pause(); while (card.stage.state.idx === n && card.stage.state.mode === 'line' && g++ < 400) card.stage.skip(.1); card.stage.run(); }, i); } await p.waitForSelector('#after.on', { timeout: 30000 }); return seen; };

for (const [kind, o] of [['세로 휴대폰', PHONE], ['가로 화면', DESK]]) {
  console.log(kind); let p = await open(o, URL0); ok('첫 화면', await p.evaluate(() => card.view) === 'home');
  await p.click('#write'); await p.click('#form button[type=submit]'); ok('빈 줄을 알려 준다', /1번째 줄/.test(await p.textContent('#msg')));
  const c = { to: '민지', from: '지은', lines: ['게 웃을 일이 참 많았던 올해,', '리본처럼 예쁘게 이어진 우리.', '스쳐 가는 추운 날에도', '마음만은 늘 따뜻하길 바라며,', '스물네 시간 <i>행복</i>해! 🎄'] }; await fill(p, c);
  await p.click('#form button[type=submit]'); const link = await p.inputValue('#url'); ok('링크', link.startsWith(URL0 + '#'), link.length + '자'); await p.click('#copy'); await p.waitForTimeout(200); ok('복사', await p.evaluate(() => navigator.clipboard.readText()) === link, await p.textContent('#toast'));
  ok('고쳐 쓰기에 글이 남아 있다', await (async () => { await p.click('#edit'); return await p.locator('#verses textarea').nth(2).inputValue() === c.lines[2]; })()); await p.context().close();
  p = await open(o, link); ok('받는 화면', await p.evaluate(() => card.view) === 'closed'); ok('글이 서버 요청에 없다', p.reqs.every(u => !u.includes(link.split('#')[1].slice(0, 20))) && p.reqs.every(u => u.startsWith(URL0) || /^(data|blob):/.test(u)), p.reqs.length + '건');
  const want = [WORD[0] + c.lines[0], ...c.lines.slice(1)], seen = await watch(p); ok('다섯 줄이 차례로 나온다', same(seen, want), same(seen, want) ? '' : JSON.stringify(seen));
  ok('마지막에 전체 시와 이름', same(await p.evaluate(() => [...document.querySelectorAll('#poem li:not(.by)')].map(l => l.ariaLabel)), want) && await p.textContent('#poem .by') === '지은 드림'); ok('태그는 글자로만', await p.evaluate(() => !document.querySelector('#poem i, #line i'))); ok('음악이 흐른다', await p.evaluate(() => card.sound.playing));
  await p.waitForTimeout(3200); const box = await p.evaluate(() => { const a = document.querySelector('#poem ol').getBoundingClientRect(), n = document.querySelector('#after .row').getBoundingClientRect(); return { gap: Math.round(n.top - a.bottom), side: a.left >= 0 && a.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth }; }); ok('시와 버튼이 겹치지 않는다', box.gap >= 0 && box.side, box.gap + 'px');
  await p.click('#mute'); ok('소리 끄기', await p.evaluate(() => card.sound.muted)); await p.setViewportSize({ width: o.viewport.height, height: o.viewport.width }); await p.waitForTimeout(500); ok('화면을 돌려도 그려진다', await p.evaluate(() => { const s = card.stage.state; return Math.abs(s.W / s.H - innerWidth / innerHeight) < .02; })); await p.setViewportSize(o.viewport);
  await p.click('#again'); ok('다시 보기', await p.evaluate(() => card.view) === 'closed'); ok('다시 재생', same(await watch(p), want)); await p.click('#mine'); ok('나도 만들기', await p.evaluate(() => card.view === 'form' && !location.hash)); await p.context().close();
}
console.log('예외');
let p = await open(PHONE, URL0 + '#' + encode(long)); await watch(p); await p.waitForTimeout(3000); ok('가장 긴 글도 끝까지 읽을 수 있다', await p.evaluate(() => { const e = document.querySelector('#poem'); e.scrollTop = 1e5; return document.querySelector('#poem .by').getBoundingClientRect().bottom <= document.querySelector('#after .row').getBoundingClientRect().top + 1; })); await p.context().close();
p = await open(PHONE, URL0 + '#' + encode(base).slice(0, -5)); ok('잘린 링크 안내', /잘렸거나/.test(await p.textContent('#home p'))); await p.context().close();
p = await open({ ...PHONE, reducedMotion: 'reduce' }, URL0 + '#' + encode(base)); ok('움직임 줄이기에서도 끝까지', (await watch(p)).length === 5); await p.context().close();
ok('콘솔 오류 없음', !logs.length, [...new Set(logs)].slice(0, 5).join('\n')); await b.close();
const n = await launch(NOGL), q = await n.newPage(PHONE); await q.goto(URL0 + '#' + encode(base)); await q.waitForFunction(() => window.card?.view); await q.click('#hit'); await q.waitForSelector('#after.on'); ok('3D가 막혀도 글은 보인다', await q.evaluate(() => !card.stage && document.querySelectorAll('#poem li').length === 6)); await n.close();
console.log(bad ? `\n${bad}개 실패` : '\n모두 통과'); process.exit(bad ? 1 : 0);
