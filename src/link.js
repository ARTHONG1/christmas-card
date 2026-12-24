import { deflateSync, inflateSync, strToU8, strFromU8 } from 'fflate';
import { pack, unpack } from './tree.js';

export const MAX = { name: 12, text: 300, pages: 5 };
const OLD = [...'크리스마스'], LINE = 40; // 예전 오행시 링크를 읽을 때만 쓴다
const chars = globalThis.Intl?.Segmenter ? (g => s => Array.from(g.segment(s), x => x.segment))(new Intl.Segmenter('ko', { granularity: 'grapheme' })) : s => Array.from(s);
export { chars };
const clean = s => String(s ?? '').normalize('NFC').replace(/\r\n?|[\u2028\u2029]/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, ' ');
const cut = (s, max, units) => { let out = '', n = 0; for (const c of chars(s)) { if (++n > max || out.length + c.length > units) break; out += c; } return out; };
/** 이름처럼 한 줄인 글. 줄바꿈과 보이지 않는 제어 문자를 없애고 길이를 맞춘다 */
export const tidy = (s, max) => cut(clean(s).replace(/\s+/g, ' ').trim(), max, max * 8).trim();
/** 메시지. 줄바꿈은 살리고 빈 줄은 하나까지만 둔다 */
export const letter = s => cut(clean(s).replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), MAX.text, 1200).trim();

/** 메시지를 장면으로 나눈다. 문장이 끝나는 곳에서 끊고, 많아도 다섯 장면을 넘지 않는다 */
export function pages(text) {
  const size = s => chars(s).length, out = []; let fresh = true;
  const add = (s, gap) => { const last = out.at(-1); if (last && !fresh && size(last.s) + size(s) <= 44 && (!/[.!?…~♥♡]["'”’)]?$/.test(last.s) || size(last.s) <= 8)) last.s += gap + s; else out.push({ s, gap }); fresh = false; };
  for (const part of letter(text).split('\n\n')) { fresh = true; for (const row of part.split('\n')) row.replace(/([.!?…~♥♡]["'”’)]?) +/g, '$1\u0001').split('\u0001').forEach((s, i) => {
    let gap = i ? ' ' : '\n'; while (size(s) > 46) { const c = chars(s), k = c.lastIndexOf(' ', 44), n = k > 14 ? k : 44; add(c.slice(0, n).join(''), gap); s = c.slice(n).join('').trim(); gap = k > 14 ? ' ' : ''; } if (s) add(s, gap); }); }
  while (out.length > MAX.pages) { let k = 1, least = 1e9; for (let i = 1; i < out.length; i++) { const n = size(out[i - 1].s) + size(out[i].s); if (n < least) { least = n; k = i; } } out[k - 1].s += out[k].gap + out[k].s; out.splice(k, 1); }
  return out.map(p => p.s);
}

const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const sum = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1296; return h.toString(36).padStart(2, '0'); };

/** 카드 내용 → 주소의 # 뒤. # 뒤는 서버로 보내지지 않는다. 끝 두 글자로 주소가 잘렸는지 알아낸다 */
export function encode({ to, from, text, tree }) {
  const raw = strToU8([tidy(to, MAX.name), tidy(from, MAX.name), tree ? pack(tree) : '', letter(text)].join('\n')), z = deflateSync(raw, { level: 9 });
  const body = z.length < raw.length ? 'm' + b64(z) : 'n' + b64(raw); return body + sum(body);
}
/** 잘못된 주소면 null. m·n은 메시지 카드, z·r은 예전 오행시 카드다 */
export function decode(hash) {
  try {
    const h = String(hash).replace(/^#/, ''), body = h.slice(0, -2); if (h.length < 6 || h.length > 6000 || !/^[mnzr][\w-]+$/.test(body) || sum(body) !== h.slice(-2)) return null;
    const bytes = un64(body.slice(1)), raw = /[mz]/.test(body[0]) ? inflateSync(bytes, { out: new Uint8Array(8192) }) : bytes, a = strFromU8(raw).split('\n'), who = { to: tidy(a[0], MAX.name), from: tidy(a[1], MAX.name) };
    if (/[mn]/.test(body[0])) { const text = letter(a.slice(3).join('\n')), tree = a[2] ? unpack(a[2]) : null; return text ? { ...who, text, ...(tree && { tree }) } : null; }
    if (a.length !== 7 && a.length !== 8) return null; const tree = a[7] ? unpack(a[7]) : null, lines = OLD.map((c, i) => { const t = tidy(c + a[i + 2], LINE); return t.startsWith(c) ? t : c + t; });
    return { ...who, text: lines.join('\n'), lines, ...(tree && { tree }) };
  } catch { return null; }
}
