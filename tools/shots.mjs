// node tools/shots.mjs [tall|wide] [장면…] → .shots/에 장면마다 한 장씩 찍는다
import { mkdirSync } from 'fs'; import { launch, URL0, PHONE, DESK } from './pw.mjs'; import { encode } from '../src/link.js';
const kind = process.argv[2] ?? 'tall', want = process.argv.slice(3); mkdirSync('.shots', { recursive: true });
const hash = '#' + encode({ to: '민지', from: '지은', text: '올 한 해 정말 고마웠어.\n힘든 날에도 웃을 수 있었던 건 네가 곁에 있어 준 덕분이야.\n\n추운 겨울, 따뜻한 것만 먹고 좋은 꿈만 꾸길 바라.\n메리 크리스마스!' });
const b = await launch(), p = await b.newPage(kind === 'tall' ? PHONE : DESK), log = []; p.on('console', m => log.push(m.type() + ' ' + m.text())); p.on('pageerror', e => log.push('오류 ' + e.stack));
const shot = async n => { if (want.length && !want.includes(n)) return; await p.waitForTimeout(150); await p.screenshot({ path: `.shots/${kind}-${n}.png` }); };
const t0 = Date.now(); await p.goto(URL0 + hash); await p.waitForFunction(() => window.card?.view, null, { timeout: 60000 }); console.log('준비', Date.now() - t0, 'ms');
if (await p.evaluate(() => !card.stage)) { console.log(log.join('\n').slice(0, 6000)); await b.close(); process.exit(1); }
await p.evaluate(() => { card.stage.pause(); card.stage.skip(14); card.stage.run(); }); await p.waitForTimeout(1500); await shot('closed'); console.log(await p.evaluate(() => { const s = card.stage.state; return JSON.stringify({ ...s, info: s.info.triangles }); }));
await p.click('#hit'); const go = sec => p.evaluate(x => { card.stage.pause(); card.stage.skip(x); }, sec);
let at = 0; const to = async (sec, n) => { await go(sec - at); at = sec; await shot(n); };
for (const [s, n] of [[1.4, 'open1'], [2.4, 'open2'], [3.4, 'open3'], [4.2, 'through'], [5.4, 'inside'], [7, 'glow'], [8.9, 'star']]) await to(s, n);
await p.evaluate(() => { while (card.stage.state.mode === 'enter') card.stage.skip(.1); });
const count = await p.evaluate(() => card.stage.state.count); for (let i = 0; i < count; i++) { await p.evaluate(n => { let g = 0; while (card.stage.state.idx === n && card.stage.state.s < 3.4 && g++ < 200) card.stage.skip(.1); }, i); await p.waitForTimeout(1900); await shot('line' + (i + 1)); await p.evaluate(n => { let g = 0; while (card.stage.state.mode === 'line' && card.stage.state.idx === n && g++ < 300) card.stage.skip(.1); }, i); }
await go(5.2); await p.waitForTimeout(2800); await shot('end'); console.log(await p.evaluate(() => { const s = card.stage.state; return JSON.stringify({ ...s, info: s.info.triangles }); }));
console.log(log.length ? log.join('\n').slice(0, 5000) : '콘솔 깨끗함'); await b.close();
