// npm run build → index.html, fonts/, licenses.txt. 카드에 쓰는 글꼴만 파일이고 그림과 소리는 모두 코드다
import { build } from 'esbuild'; import { gzipSync } from 'zlib';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync, rmSync } from 'fs';
const URL0 = 'https://arthong1.github.io/christmas-card/';
const { outputFiles, metafile } = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, metafile: true, legalComments: 'none' });
rmSync('fonts', { recursive: true, force: true }); mkdirSync('fonts');
let css = ''; for (const f of ['gowun-batang/700.css', 'pinyon-script/latin-400.css']) {
  const dir = 'node_modules/@fontsource/' + f.split('/')[0] + '/';
  css += readFileSync('node_modules/@fontsource/' + f, 'utf8').replace(/\/\*.*?\*\//g, '').replace(/url\(\.\/files\/([^)]+\.woff2)\) format\('woff2'\)[^;]*/g, (_, n) => { copyFileSync(dir + 'files/' + n, 'fonts/' + n); return `url(fonts/${n}) format("woff2")`; }).replace(/\s*\n\s*/g, '');
}
if (/\.woff\)|files\//.test(css)) throw new Error('글꼴 주소가 바뀌지 않았습니다');
const html = readFileSync('src/index.html', 'utf8').replaceAll('{{URL}}', URL0).replace('/*FONTS*/', () => css).replace('<!--SCRIPT-->', () => `<script>${outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
writeFileSync('index.html', html); writeFileSync('.nojekyll', '');
const used = [...new Set([...Object.keys(metafile.inputs).map(f => f.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]).filter(Boolean), '@fontsource/gowun-batang', '@fontsource/pinyon-script'])].sort();
writeFileSync('licenses.txt', used.map(n => { const d = `node_modules/${n}/`, p = JSON.parse(readFileSync(d + 'package.json', 'utf8')), f = readdirSync(d).find(x => /^licen[sc]e/i.test(x)); return `${n} ${p.version} (${p.license})\nhttps://www.npmjs.com/package/${n}/v/${p.version}\n\n${readFileSync(d + f, 'utf8').trim()}\n`; }).join('\n' + '='.repeat(72) + '\n\n'));
console.log('index.html', (html.length / 1e6).toFixed(2) + 'MB · 전송', (gzipSync(html).length / 1e6).toFixed(2) + 'MB · 글꼴 조각', readdirSync('fonts').length, '·', used.join(', '));
