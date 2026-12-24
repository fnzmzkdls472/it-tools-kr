// 받는 분의 이름, 전화, 주소, 우편번호를 고르게 다듬고 서로 견준다
import { digits, phoneText } from '../phone/core/phone.js';

export const tidy = value => String(value ?? '').replace(/[\u00A0\u200B\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim();

// ---- 전화. 엑셀이 앞의 0을 지운 번호와 +82 로 적은 번호를 바로잡는다
const REAL = /^(?:010\d{8}|01[16-9]\d{7,8}|02\d{7,8}|0[3-6][1-5]\d{7,8}|0[78]0\d{7,8}|050\d{8,9}|1[5-9]\d{6})$/;
export function phoneOf(value) {
  const text = tidy(value);
  const only = digits(text.replace(/^\+82[\s)-]*\(?0?\)?/, '0'));
  const whole = REAL.test(only) ? only : REAL.test(`0${only}`) ? `0${only}` : '';
  if (whole.startsWith('050')) { // 안심번호 0502-1234-5678
    return `${whole.slice(0, 4)}-${whole.slice(4, -4)}-${whole.slice(-4)}`;
  }
  return whole ? phoneText(whole) : text;
}
// '010-1234-5678 / 02-123-4567' 처럼 한 칸에 둘을 적기도 한다
export function phonesOf(...values) {
  const list = values.flatMap((value) => {
    const text = tidy(value);
    const parts = text.split(/\s*[,/;|]\s*|\s{2,}|\s(?=0\d)/).filter(x => digits(x).length > 6);
    return parts.length > 1 ? parts : [text];
  }).filter(Boolean).map(phoneOf);
  return Array.from(new Set(list));
}
export const isPhone = text => REAL.test(digits(text));
export const isMobileish = text => /^0(?:1|50)/.test(digits(text)); // 안심번호도 휴대폰으로 이어진다
export const isMasked = text => /[*＊○●]/.test(text);

// ---- 우편번호. 05510 이 5510 이 된 것을 되돌린다
export function zipOf(value) {
  const text = tidy(value).replace(/^\(|\)$/g, '');
  return /^\d{4}$/.test(text) ? `0${text}` : text;
}
export const isZip = text => /^\d{5}$/.test(text);

// ---- 주소
const PROVINCES = [['서울특별시', '서울'], ['서울시', '서울'], ['부산광역시', '부산'], ['대구광역시', '대구'], ['인천광역시', '인천'], ['광주광역시', '광주'], ['대전광역시', '대전'], ['울산광역시', '울산'], ['세종특별자치시', '세종'], ['세종시', '세종'], ['경기도', '경기'], ['강원특별자치도', '강원'], ['강원도', '강원'], ['충청북도', '충북'], ['충청남도', '충남'], ['전북특별자치도', '전북'], ['전라북도', '전북'], ['전라남도', '전남'], ['경상북도', '경북'], ['경상남도', '경남'], ['제주특별자치도', '제주'], ['제주도', '제주']];
const HEAD = /^\(?(\d{5})\)?\s+(?=[가-힣])/; // 주소 앞에 적은 우편번호
export function addressOf(value) {
  const text = tidy(value);
  const zip = HEAD.exec(text)?.[1] ?? '';
  return { text: text.replace(HEAD, ''), zip };
}
function shorten(text) {
  const bare = tidy(text).replace(HEAD, '');
  const [long, short] = PROVINCES.find(([name]) => bare.startsWith(name)) ?? ['', ''];
  return short + bare.slice(long.length);
}
export function addressKey(text) {
  return shorten(text).normalize('NFKC').toLowerCase().replace(/(\d)[^\p{L}\p{N}]+(?=\d)/gu, '$1-').replace(/[^\p{L}\p{N}-]|\D-|-\D/gu, '');
}
// 전체 주소를 도로명(또는 지번)까지와 나머지로 나눈다. 못 나누면 나머지가 빈 글이다
const ROAD = /^(.*?[가-힣\d](?:대로|로|길)\s?(?:지하\s?)?\d+(?:-\d+)?(?:번?(?:길|안길)\s?(?:지하\s?)?\d+(?:-\d+)?)?)(?=[\s,(]|$)[\s,]*(.*)$/;
const LAND = /^(.*?[가-힣\d](?:동|리|가)\s?(?:산\s?)?\d+(?:-\d+)?)(?:\s?번지)?(?=[\s,(]|$)[\s,]*(.*)$/;
const door = text => ROAD.exec(text) ?? LAND.exec(text);
export const toDoor = text => door(text) !== null; // 건물번호나 번지까지 적혔는지
export function splitAddress(text) {
  const found = door(text);
  return found ? [found[1], found[2]] : [text, ''];
}
export const isAddress = text => /[가-힣]{2}/.test(text) && text.length > 7 && /[가-힣](?:시|도|군|구|읍|면|동|로|길|리)(?=[\s\d,(]|$)/.test(text);
export const hasNumber = text => /\d/.test(text);
export const farAway = (address, zip) => address.startsWith('제주') || /^(?:63\d{3}|402[0-4]\d)$/.test(zip) || /^경(?:상)?북도? 울릉/.test(address); // 제주와 울릉. 다른 섬은 이것만으로는 모른다

// ---- 이름
export const nameKey = text => tidy(text).normalize('NFKC').toLowerCase().replace(/\s/g, '').replace(/(?:고객)?님$/, '');

// 가린 글(홍*동, 010-****-5678)과 견준다. 길이가 같고 가리지 않은 글자가 모두 같아야 한다
export function alike(a, b) {
  if (a === b) {
    return true;
  }
  const [x, y] = [Array.from(a), Array.from(b)];
  return (isMasked(a) || isMasked(b)) && x.length === y.length && x.every((c, i) => c === y[i] || isMasked(c) || isMasked(y[i])) && x.some((c, i) => c === y[i] && !isMasked(c));
}
export const phoneKey = text => isMasked(text) ? text.replace(/[^\d*＊○●]/g, '') : digits(text);
// 이름은 뒤가 잘리기도 하고 괄호가 붙기도 한다. x, y 는 nameKey 가 준 것. 같다고 하려면 가리지 않은 첫 글자는 늘 같다
const bare = text => text.replace(/[([].*$/, '');
export function sameKey(x, y) {
  return Boolean(x && y) && (alike(x, y) || (Math.min(x.length, y.length) > 3 && (x.startsWith(y) || y.startsWith(x))) || (bare(x).length > 1 && bare(x) === bare(y)));
}
export const sameName = (a, b) => sameKey(nameKey(a), nameKey(b));
// 주소는 택배사에서 '서울 강남구 역삼동'까지만 돌려주기도 한다. 도로명 주소에는 그 동이 괄호 안에 있다.
// 시군구까지만 적힌 것은 같은 곳이라고 하지 않는다
const wordsOf = text => shorten(text).split(/[\s,()]+/).filter(x => x.length > 1);
export function sameAddress(a, b) {
  const [x, y] = [addressKey(a), addressKey(b)].sort((p, q) => p.length - q.length);
  const [short, long] = [wordsOf(a), wordsOf(b)].sort((p, q) => p.length - q.length);
  const near = short.slice(1).some(word => /[가-힣\d](?:읍|면|동|로|길|리|가)$|\d/.test(word));
  return x.length > 4 && near && (y.startsWith(x) || ((short.length > 2 || short[0] === '세종') && short.every(word => long.includes(word))));
}
// 시도와 시군구까지만 같은지
export function sameTown(a, b) {
  const [x, y] = [wordsOf(a), wordsOf(b)];
  return x.length > 1 && y.length > 1 && x[0] === y[0] && x[1] === y[1];
}
