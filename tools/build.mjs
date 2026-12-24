// npm run build → index.html, fonts/, licenses.txt. 카드에 쓰는 글꼴만 파일이고 그림과 소리는 모두 코드다
import { build } from 'esbuild'; import { gzipSync } from 'zlib';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync, rmSync, existsSync } from 'fs';
const URL0 = 'https://arthong1.github.io/christmas-card/';
const { outputFiles, metafile } = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, metafile: true, legalComments: 'none' });
rmSync('fonts', { recursive: true, force: true }); mkdirSync('fonts');
let css = ''; for (const f of ['@fontsource/bagel-fat-one/400.css', 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css']) {
  const at = 'node_modules/' + f, dir = at.replace(/[^/]+$/, '');
  css += readFileSync(at, 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/url\(\.\/([^)]+\.woff2)\) format\('woff2(?:-variations)?'\)[^;]*/g, (_, n) => { const b = n.split('/').pop(); copyFileSync(dir + n, 'fonts/' + b); return `url(fonts/${b}) format("woff2")`; }).replace(/\s*\n\s*/g, '');
}
if (/\.woff\)|url\(\.|files\//.test(css)) throw new Error('글꼴 주소가 바뀌지 않았습니다');
const html = readFileSync('src/index.html', 'utf8').replaceAll('{{URL}}', URL0).replace('/*FONTS*/', () => css).replace('<!--SCRIPT-->', () => `<script>${outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
writeFileSync('index.html', html); writeFileSync('.nojekyll', '');
const used = [...new Set([...Object.keys(metafile.inputs).map(f => f.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]).filter(Boolean), '@fontsource/bagel-fat-one', 'pretendard'])].sort();
writeFileSync('licenses.txt', used.map(n => { const d = `node_modules/${n}/`, p = JSON.parse(readFileSync(d + 'package.json', 'utf8')), f = ['', 'dist/'].flatMap(q => existsSync(d + q) ? readdirSync(d + q).filter(x => /^licen[sc]e/i.test(x)).map(x => q + x) : [])[0]; return `${n} ${p.version} (${p.license})\nhttps://www.npmjs.com/package/${n}/v/${p.version}\n\n${readFileSync(d + f, 'utf8').trim()}\n`; }).join('\n' + '='.repeat(72) + '\n\n'));
console.log('index.html', (html.length / 1e6).toFixed(2) + 'MB · 전송', (gzipSync(html).length / 1e6).toFixed(2) + 'MB · 글꼴 조각', readdirSync('fonts').length, '·', used.join(', '));
