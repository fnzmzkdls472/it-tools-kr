// 교육비납입증명서의 자료와 셈. 화면과 그림은 여기서 나온 것만 쓴다
import { date, isDay, parts } from '../core/day.js';
import { newId } from '../core/id.js';

export { newId };

export const MAX = { name: 40, number: 20, owner: 20, phone: 20, address: 60, kid: 20, parent: 20, relation: 10 };
export const SHOP = ['name', 'number', 'owner', 'phone', 'address']; // 증명서 위쪽에 적는 것
const BIG = 1e8; // 한 칸의 돈은 1억 원보다 작아야 한다
export const TUITION = '수업료'; // 서식의 '구분'에 적는 말. 작성방법에 수강료라는 말은 없고 수업료가 있다
export const EXTRAS = ['급식비', '특별활동비', TUITION]; // 달을 나누지 않고 한 해에 낸 돈으로 적는 것

// 하는 일에 따라 공제되는 아이가 다르다. says: 서식의 '종류'에 적는 말
export const KINDS = {
  sport: { name: '체육시설', says: '체육시설', hint: '태권도장, 수영장, 줄넘기 교실처럼 체육시설로 신고한 곳입니다.' },
  art: { name: '예능 학원', says: '학원', hint: '음악, 미술, 무용을 가르치는 학원입니다.' },
  study: { name: '그 밖의 학원', says: '학원', hint: '영어, 수학, 코딩처럼 예능이 아닌 학원입니다.' },
};

// shop: { name 상호, number 사업자등록번호, owner 대표자, phone 전화번호, address 주소 }, kind: KINDS 의 이름(고르기 전에는 빈 글)
// seal: '' 인쇄해서 찍음, 'photo' 도장 사진, 'ink' 손가락 서명. photo: 종이를 지운 도장 그림, ink: 서명(ink.js 의 pack. 없으면 null), foot: 맨 아래의 작은 글씨
// kids: { id, name 아이(대상자), parent 신청인(모르면 빈 글), relation 신청인과의 관계, fee 한 달 수강료,
//         years: { 2026: { won: 1월부터 12월까지 낸 돈, extra: [{ what 구분, won }], look: 명단에서 읽을 때 헷갈린 것을 적은 글들,
//                          sent: 보낸 날(안 보냈으면 빈 글), saved: 저장만 했는지 } } }
export function empty() {
  return { shop: Object.fromEntries(SHOP.map(key => [key, ''])), kind: '', seal: '', photo: '', ink: null, foot: true, kids: [] };
}
export const CHILD = '자녀';
export const newKid = values => ({ id: newId(), name: '', parent: '', relation: CHILD, fee: 0, years: {}, ...values });
const months = () => Array.from({ length: 12 }, () => 0);
export const blankYear = () => ({ won: months(), extra: [], look: [], sent: '', saved: false });

// ---- 어느 해 것인지
// 연말정산은 이듬해 1월과 2월에 한다. 6월까지는 지난해 것을, 그 뒤에는 올해 것을 먼저 보인다
export function yearFor(day) {
  const [y, m] = parts(day);
  return m <= 6 ? y - 1 : y;
}
// 이날부터 태어난 아이는 그해 말일에 아홉 살이 안 된다
export const bornFrom = year => date(year - 8, 1, 1);
export const FIRST = 2026; // 초등학교 저학년이 들어간 첫 해(소득세법 법률 제21221호 부칙: 2026년 1월 1일 뒤에 낸 것부터)

// ---- 아이 하나의 한 해
export const yearOf = (kid, year) => kid.years[year] ?? blankYear();
export function sumOf(kid, year) {
  const { won, extra } = yearOf(kid, year);
  return [...won, ...extra.map(x => x.won)].reduce((a, b) => a + b, 0);
}
export const paidMonths = won => won.flatMap((n, i) => (n > 0 ? [i + 1] : []));

// [1, 2, 3, 8] 을 '1월~3월, 8월' 로
export function monthsText(list) {
  const runs = [];
  list.forEach((m) => {
    const last = runs[runs.length - 1];
    last && last[1] === m - 1 ? (last[1] = m) : runs.push([m, m]);
  });
  return runs.map(([a, b]) => (a === b ? `${a}월` : `${a}월~${b}월`)).join(', ');
}

// 목록에 보일 말: '1월~12월', '3월, 5월~8월, 급식비'
export function whenText(kid, year) {
  const { won, extra } = yearOf(kid, year);
  return [monthsText(paidMonths(won)), ...extra.map(({ what }) => (what === TUITION ? '한 해 합계' : what))].filter(Boolean).join(', ');
}

// 증명서의 '교육비 부담 명세'에 적을 줄: { when 납부연월, what 구분, won }
export function linesOf(kid, year) {
  const { won, extra } = yearOf(kid, year);
  return [
    ...won.map((n, i) => ({ when: `${year}. ${i + 1}.`, what: TUITION, won: n })),
    ...extra.map(({ what, won: n }) => ({ when: `${year}. 1.~12.`, what, won: n })),
  ].filter(x => x.won > 0);
}

export const isReady = (kid, year) => Boolean(kid.name) && sumOf(kid, year) > 0;
export const byName = (a, b) => a.name.localeCompare(b.name, 'ko') || a.parent.localeCompare(b.parent, 'ko');
export function split(kids, year) { // 그해에 낸 돈이 있는 아이와 없는 아이. 이름 순서로
  const all = [...kids].sort(byName);
  return [all.filter(kid => isReady(kid, year)), all.filter(kid => !isReady(kid, year))];
}
// 이름이 같은 아이가 또 있으면 보호자를 함께 적어야 누구인지 안다
export const twins = kids => new Set(kids.map(x => x.name).filter((name, i, all) => all.indexOf(name) !== i));

// ---- 한 달 수강료를 고치면, 전에 그 값으로 적어 둔 달도 따라 바뀐다. 달마다 따로 고친 것은 그대로 둔다
export const refee = (won, old, fee) => won.map(n => (n > 0 && n === old ? fee : n));

export const hasShop = ({ name, number }) => Boolean(name && number);
export const numberText = text => text.replace(/^\s*(\d{3})-?(\d{2})-?(\d{5})\s*$/, '$1-$2-$3');

// 사업자등록번호의 마지막 숫자가 맞는지. 숫자 열 개가 아니면 물어볼 것이 없다(undefined)
export function goodNumber(text) {
  const digits = text.replace(/\D/g, '');
  if (digits.length !== 10) {
    return undefined;
  }
  const n = [...digits].map(Number);
  const sum = [1, 3, 7, 1, 3, 7, 1, 3, 5].reduce((all, k, i) => all + n[i] * k, 0) + Math.floor(n[8] * 5 / 10);
  return (10 - sum % 10) % 10 === n[9];
}

// ---- 저장된 것이나 파일에서 읽은 것을 맞는 꼴로 고친다. 빠진 것은 처음 값으로 채우고, 못 읽는 것은 뺀다
export function clean(raw) {
  const text = (x, most) => (typeof x === 'string' ? x.slice(0, most) : '');
  const won = x => (Number.isFinite(x) && x > 0 && x < BIG ? Math.round(x) : 0);
  const list = x => (Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : []);
  const ink = Object(raw.ink);
  const yearly = x => ({
    won: months().map((_, i) => won(Object(x.won)[i])),
    extra: list(x.extra).filter(y => EXTRAS.includes(y.what) && won(y.won)).map(y => ({ what: y.what, won: won(y.won) })),
    look: (Array.isArray(x.look) ? x.look : []).map(y => text(y, 120)).filter(Boolean).slice(0, 6),
    sent: isDay(x.sent) ? x.sent : '',
    saved: x.saved === true,
  });
  return {
    shop: Object.fromEntries(SHOP.map(key => [key, text(Object(raw.shop)[key], MAX[key])])),
    kind: Object.keys(KINDS).includes(raw.kind) ? raw.kind : '',
    seal: ['photo', 'ink'].includes(raw.seal) ? raw.seal : '',
    photo: /^data:image\/png;base64,/.test(raw.photo) ? raw.photo : '',
    ink: ink.w > 0 && ink.h > 0 && typeof ink.ink === 'string' ? { w: ink.w, h: ink.h, ink: ink.ink } : null,
    foot: raw.foot !== false,
    kids: list(raw.kids).map(x => ({
      id: typeof x.id === 'string' && x.id ? x.id : newId(),
      name: text(x.name, MAX.kid),
      parent: text(x.parent, MAX.parent),
      relation: text(x.relation, MAX.relation),
      fee: won(x.fee),
      years: Object.fromEntries(Object.entries(Object(x.years)).filter(([y, v]) => /^2\d{3}$/.test(y) && v && typeof v === 'object').map(([y, v]) => [y, yearly(v)])),
    })),
  };
}
