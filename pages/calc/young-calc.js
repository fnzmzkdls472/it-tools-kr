// 중소기업 취업자 소득세 감면: 언제까지, 얼마를 덜 내는지. 화면은 모른다
// 근거: 조세특례제한법 제30조 제1항과 부칙(법률 제22152호, 2026-12-22) 제12조, 시행령 제27조 제8항(한 해 200만 원)과 제9항(근로소득세액공제도 감면 비율만큼 줄인다)
// 2027년부터 일하는 곳의 권역마다 기간과 비율이 다르다. 그 앞에 취업한 분도 2025년 12월 31일에 전의 기간이 남아 있었으면 2027년에 번 것부터 새 기간을 쓴다
import { YEARS } from '../wage/numbers.js';
import { monthly, tens, yearTax } from './settle-calc.js';

export const FROM = '2027-01'; // 새 규칙의 첫 달
export const LIMIT = 2000000;
export const NOW = Math.max(...Object.keys(YEARS).map(Number)); // 세금을 셈하는 해
const KEPT = '2025-12'; // 이 달의 마지막 날에 전의 기간이 남아 있어야 한다
export const LONG = { young: [5, 6, 7, 10], other: [3, 3, 3, 3] };
export const RATE = { young: [90, 90, 90, 90], other: [70, 75, 80, 90] };

// 취업한 날부터 몇 해가 되는 날이 든 달. 1일에 취업했으면 그 앞날(전달의 마지막 날)로 보아 짧은 쪽을 쓴다
export function lastMonth(start, years) {
  const [y, m, d] = start.split('-').map(Number);
  const count = (y + years) * 12 + m - 1 - (d === 1 ? 1 : 0);
  return `${Math.floor(count / 12)}-${String(count % 12 + 1).padStart(2, '0')}`;
}

// kind: 'young' 청년, 'other' 60세 이상·장애인·경력단절. start: 이 감면을 처음 받은(받을) 곳에 취업한 날, zone: 일하는 곳의 권역
// 돌려주는 것: before 전의 규칙으로 끝나는 달, end 이제 끝나는 달, revived 2026년에 끝났다가 다시 받는지, over 이제 받지 못하는지
export function period({ kind, start, zone }) {
  const old = lastMonth(start, LONG[kind][0]);
  const long = lastMonth(start, LONG[kind][zone - 1]);
  const fresh = start >= `${FROM}-01`;
  const alive = fresh || old >= KEPT;
  const end = alive ? long : old;
  return { before: fresh ? '' : old, end, rate: RATE[kind][zone - 1], over: end < FROM, revived: !fresh && alive && old < FROM && end >= FROM };
}

// 달마다 pay 를 열두 달 받은 분의 한 해 소득세. 4대보험료와 본인 공제만 넣는다. rate 는 감면하는 퍼센트
export function saving(pay, rate) {
  const paid = monthly({ pay, many: 12, year: NOW });
  const options = [yearTax(paid.won, { pension: paid.pension }), yearTax(paid.won, { pension: paid.pension, dues: paid.dues })];
  const cut = whole => Math.min(LIMIT, Math.floor(whole * rate / 100));
  const after = ({ whole, credit, plain }) => {
    const off = cut(whole);
    return Math.max(0, whole - off - (whole ? Math.floor(credit * (whole - off) / whole) : 0) - plain);
  };
  const full = Math.min(...options.map(x => x.due));
  const less = Math.min(...options.map(after));
  const both = n => n + Math.floor(n / 10); // 지방소득세까지
  const month = paid.tax / 12;
  const lighter = tens(month * (100 - rate) / 100);
  return { full: both(full), less: both(less), saved: both(full) - both(less), capped: options.every(x => Math.floor(x.whole * rate / 100) > LIMIT), month, lighter };
}
