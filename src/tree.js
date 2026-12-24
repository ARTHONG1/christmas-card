// 꾸민 트리의 기록. 장식 하나는 [종류, 색, 높이 0~255, 각도 0~255]이고 링크에는 3바이트로 담긴다
export const KINDS = ['구슬', '줄무늬 구슬', '종', '지팡이 사탕', '리본', '별', '눈꽃', '진저브레드', '선물', '양말', '눈사람', '하트', '순록', '토끼', '곰', '촛불'];
export const DOLLS = [12, 13, 14]; // 종류는 4비트라 열여섯 가지까지다
export const TINTS = [['빨강', 0xb30d1c], ['금색', 0xe7b04e], ['은색', 0xdfe6ee], ['초록', 0x0e6b3c], ['파랑', 0x1f55c8], ['하늘', 0x6fc3e8], ['분홍', 0xf07fa5], ['보라', 0x6e35b5]];
export const ROPES = ['없음', '금구슬', '빨간 리본', '은빛 술', '팝콘 열매', '별 줄'];
export const LAMPS = [['따뜻한 빛', [[1, .53, .18]]], ['하얀빛', [[1, .9, .74]]], ['알록달록', [[1, .13, .06], [.12, .85, .2], [.14, .36, 1], [1, .58, .12]]], ['푸른빛', [[.16, .42, 1], [.42, .78, 1]]], ['분홍빛', [[1, .2, .42], [1, .5, .62]]], ['빨강 초록', [[1, .1, .06], [.1, .8, .2]]]];
export const TOPS = ['별', '눈꽃', '리본', '하트'], TOPKIND = [5, 6, 4, 11], MAX = 60;

export const blank = () => ({ lamp: 0, rope: 0, top: 0, items: [] });
export const copy = t => ({ ...t, items: t.items.map(i => [...i]) });
export const height = b => .7 + b / 255 * 11.5, angle = b => b / 256 * Math.PI * 2;
export const near = (h, a) => [Math.round(Math.min(1, Math.max(0, (h - .7) / 11.5)) * 255), ((Math.round(a / (Math.PI * 2) * 256) % 256) + 256) % 256];

const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const pack = t => b64(Uint8Array.from([1, t.lamp, t.rope, t.top, ...t.items.slice(0, MAX).flatMap(([k, c, h, a]) => [k << 4 | c, h, a])]));
/** 모르는 값이 섞였으면 null. 그때는 기본 트리를 보여 준다 */
export function unpack(s) {
  if (!/^[\w-]{6,250}$/.test(s)) return null; const u = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), [ver, lamp, rope, top] = u, items = [];
  if (ver !== 1 || lamp >= LAMPS.length || rope >= ROPES.length || top >= TOPS.length || (u.length - 4) % 3 || u.length > 4 + MAX * 3) return null;
  for (let i = 4; i < u.length; i += 3) { const k = u[i] >> 4, c = u[i] & 15; if (k >= KINDS.length || c >= TINTS.length) return null; items.push([k, c, u[i + 1], u[i + 2]]); } return { lamp, rope, top, items };
}
