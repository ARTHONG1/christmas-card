// node tools/og.mjs → og.jpg (링크 미리보기 1200×630). 첫 화면·꾸미기·쓰기·완성 화면도 .shots/에 찍는다
import { mkdirSync } from 'fs'; import { launch, URL0, PHONE, DESK } from './pw.mjs';
mkdirSync('.shots', { recursive: true }); const b = await launch();
const open = async o => { const p = await b.newPage(o); await p.goto(URL0); await p.waitForFunction(() => window.card?.view, null, { timeout: 60000 }); await p.waitForTimeout(1500); return p; };
let p = await open({ viewport: { width: 1200, height: 630 } }); await p.evaluate(() => { card.stage.card(false); card.stage.pause(); card.stage.skip(9); }); await p.addStyleTag({ content: '.layer{display:none!important}' }); await p.waitForTimeout(300); await p.screenshot({ path: 'og.jpg', type: 'jpeg', quality: 86 }); await p.close();
for (const [k, o] of [['tall', PHONE], ['wide', DESK]]) {
  p = await open(o); await p.evaluate(() => { card.stage.pause(); card.stage.skip(16); card.stage.run(); }); await p.waitForTimeout(3000); await p.screenshot({ path: `.shots/${k}-home.png` }); await p.click('#start'); await p.waitForTimeout(2500); await p.click('#auto'); await p.waitForTimeout(4500); await p.screenshot({ path: `.shots/${k}-dress.png` }); await p.click('#dressNext'); await p.waitForTimeout(900); await p.screenshot({ path: `.shots/${k}-form.png` });
  const L = ['크게 웃을 일이 많았던 올해,', '리본처럼 예쁘게 이어진 우리.', '스쳐 가는 추운 날에도', '마음만은 늘 따뜻하길.', '스물네 시간 행복한 성탄절 보내!'];
  await p.fill('#to', '민지'); for (let i = 0; i < 5; i++) await p.locator('#verses textarea').nth(i).fill(L[i]); await p.fill('#from', '지은'); await p.click('#form button[type=submit]'); await p.waitForTimeout(900); await p.screenshot({ path: `.shots/${k}-done.png` });
  console.log(k, JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('#done button,#done input')].map(e => { const r = e.getBoundingClientRect(); return [e.id, r.left | 0, r.top | 0, r.width | 0, r.height | 0]; })))); await p.close();
}
await b.close();
