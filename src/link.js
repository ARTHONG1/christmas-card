import { deflateSync, inflateSync, strToU8, strFromU8 } from 'fflate';
import { pack, unpack } from './tree.js';

export const WORD = [...'크리스마스'], MAX = { name: 12, line: 40 };
const chars = globalThis.Intl?.Segmenter ? (g => s => Array.from(g.segment(s), x => x.segment))(new Intl.Segmenter('ko', { granularity: 'grapheme' })) : s => Array.from(s);
export { chars };
/** 줄바꿈과 보이지 않는 제어 문자를 없애고 길이를 맞춘다 */
export const tidy = (s, max) => { const t = String(s ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim(); return chars(t).slice(0, max).join('').slice(0, max * 8); };
/** 첫 글자가 빠졌으면 채운다 */
export const fit = (s, i) => { const t = tidy(s, MAX.line); return t.startsWith(WORD[i]) ? t : tidy(WORD[i] + t, MAX.line); };

const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const sum = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1296; return h.toString(36).padStart(2, '0'); };

/** 카드 내용 → 주소의 # 뒤. # 뒤는 서버로 보내지지 않는다. 끝 두 글자로 주소가 잘렸는지 알아낸다 */
export function encode({ to, from, lines, tree }) {
  const raw = strToU8([tidy(to, MAX.name), tidy(from, MAX.name), ...WORD.map((_, i) => fit(lines[i], i).slice(1)), ...(tree ? [pack(tree)] : [])].join('\n')), z = deflateSync(raw, { level: 9 });
  const body = z.length < raw.length ? 'z' + b64(z) : 'r' + b64(raw); return body + sum(body);
}
/** 잘못된 주소면 null */
export function decode(hash) {
  try {
    const h = String(hash).replace(/^#/, ''), body = h.slice(0, -2); if (h.length < 6 || h.length > 6000 || !/^[zr][\w-]+$/.test(body) || sum(body) !== h.slice(-2)) return null;
    const bytes = un64(body.slice(1)), raw = body[0] === 'z' ? inflateSync(bytes, { out: new Uint8Array(8192) }) : bytes, a = strFromU8(raw).split('\n'); if (a.length !== 7 && a.length !== 8) return null; const tree = a[7] ? unpack(a[7]) : null; // 트리가 없는 예전 링크도 열린다
    return { to: tidy(a[0], MAX.name), from: tidy(a[1], MAX.name), lines: WORD.map((c, i) => fit(c + a[i + 2], i)), ...(tree && { tree }) };
  } catch { return null; }
}
