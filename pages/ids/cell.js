// 칸에 적힌 것에서 번호를 꺼낸다. 하이픈과 띄어쓰기, 전각 숫자는 여러 사람이 여러 모양으로 적는다
const EMPTY = /[\u00AD\u200B-\u200F\u2060\uFEFF]/g;
const DASH = /[\u2010-\u2015\u2043\u2212\u223C\u30FC\u3161\u1173\u2500\u2501\u02D7~]/g; // 한글 모음 ㅡ(3161)는 NFKC 를 지나면 1173 이 된다
const clean = value => String(value ?? '').normalize('NFKC').replace(EMPTY, '').replace(DASH, '-').trim();
const LETTERS = { 'o': '0', 'q': '0', 'i': '1', 'l': '1', '|': '1', 's': '5', 'b': '8', 'z': '2' }; // 숫자로 잘못 적기 쉬운 글자
const bare = text => text.replace(/[\s\-._/'"`]/g, '');

// → { digits: 숫자만 남긴 번호, state?: blank mask lost letter many text, letters?: 섞인 글자들 }
export function numberIn(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 && value < 1e15 ? { digits: String(value) } : { digits: '', state: value === 0 ? 'blank' : 'text' };
  }
  const text = clean(value);
  if (!text || /^[-\s.]+$/.test(text)) {
    return { digits: '', state: 'blank' };
  }
  if (/^\d(?:[.,]\d+)?\s?E\s?\+?\d{1,2}$/i.test(text)) {
    return { digits: '', state: 'lost' }; // '8.00E+12' 라는 글로 저장되었다
  }
  if (/^(?:19|20)\d\d\s?[-./]\s?(?:0?[1-9]|1[0-2])\s?[-./]\s?(?:0?[1-9]|[12]\d|3[01])\.?(?:\s+\d{1,2}:\d\d(?::\d\d)?)?$/.test(text)) {
    return { digits: '', state: 'text' }; // 날짜
  }
  // 한 칸에 여럿 적은 것. 번호가 하나뿐이면 나머지는 전화번호 같은 다른 글이다
  const parts = text.split(/[\n,;/·]+|\s{2,}/);
  const whole = Array.from(new Set(parts.map(bare).filter(x => /^(?:\d{10}|\d{13})$/.test(x))));
  if (parts.length > 1 && whole.length) {
    // '000-12-34560 / 지점 000-12-34561' 처럼 글이 붙은 조각에도 번호가 또 있을 수 있다
    parts.forEach(x => Array.from(` ${x} `.matchAll(/[^\d-](\d{3}-\d\d-\d{5}|\d{6}-\d{7})(?=[^\d-])/g)).forEach(([, y]) => whole.includes(bare(y)) || whole.push(bare(y))));
    return whole.length > 1 ? { digits: '', state: 'many' } : { digits: whole[0] };
  }
  const all = bare(text);
  if (/^\d+$/.test(all)) {
    return { digits: all };
  }
  if (/\d/.test(all) && /[*●○◦•□■#]{2,}|[xX]{3,}/.test(all)) {
    return { digits: '', state: 'mask' };
  }
  const swapped = all.toLowerCase().replace(/[oqil|sbz]/g, x => LETTERS[x]);
  if (/^\d+$/.test(swapped) && (all.match(/\d/g) ?? []).length * 3 > swapped.length * 2) {
    return { digits: swapped, state: 'letter', letters: Array.from(new Set(all.match(/\D/g))) };
  }
  // 글 속에 번호가 든 칸: '123-45-67890 (본점)', '사업자번호: 123-45-67890'
  const found = Array.from(new Set((text.match(/\d[\d\s\-.]*\d/g) ?? []).flatMap(x => (/\n/.test(x) ? x.split(/\s*\n\s*/) : [x])).map(bare).filter(x => x.length === 10 || x.length === 13)));
  return found.length === 1 ? { digits: found[0] } : { digits: '', state: found.length ? 'many' : 'text' };
}

// '30405-3234567' 처럼 앞자리가 숫자로 저장되어 맨 앞의 0 이 빠진 것. 하이픈이 있어 0 을 넣을 자리를 안다 → 0 을 넣은 열세 자리
export function frontless(value) {
  const [, front, back] = /^(\d{3,5})-(\d{7})$/.exec(clean(value).replace(/\s/g, '')) ?? [];
  return front ? front.padStart(6, '0') + back : '';
}

// 화면과 결과에 적을 모양. 주민등록번호의 뒷자리는 화면에 다 보이지 않게 한다
export function shape(kind, digits, hide = false) {
  if (kind === 'biz') {
    return digits.length === 10 ? `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}` : digits;
  }
  const back = digits.slice(6);
  return digits.length > 6 ? `${digits.slice(0, 6)}-${hide && kind === 'person' ? back[0] + '*'.repeat(back.length - 1) : back}` : digits;
}
