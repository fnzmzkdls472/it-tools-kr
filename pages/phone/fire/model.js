// 다중이용업소 세부점검표의 자료와 셈. 화면과 그림은 여기서 나온 것만 쓴다
import { date, full, isDay, korean, parts, weekday } from '../core/day.js';
import { newId } from '../core/id.js';
import { kept } from '../core/stack.js';
import { GROUPS, INSURED, WAYS } from './form.js';

export { GROUPS, INSURED, WAYS, newId };

export const MAX = { name: 30, tel: 20, addr: 70, use: 30, build: 30, owner: 20, guard: 20, who: 20, fix: 80 };
export const SHOP = ['name', 'tel', 'addr', 'use', 'build', 'owner', 'guard']; // 점검대상에 적는 것
export const MARKS = { o: '양호', x: '불량', n: '해당 없음' };
const SOON = 60; // 보험이 끝나기 며칠 전부터 알릴지
export const POINTS = GROUPS.flatMap(({ points, text }) => points.map(point => ({ title: text, ...point })));

// shop: { name 대상명, tel, addr 소재지, use 주용도, build 건물구조, owner 대표자, guard 소방안전관리자 }, until: 화재배상책임보험이 끝나는 날(모르면 빈 글), foot: 맨 아래의 작은 글씨
// sheets: { id, day 점검일자, who 점검자, marks: { 점검할 것의 id: MARKS 의 이름 }, fixes: { id: 조치사항 },
//           until 과 shop 은 점검한 때의 것, ink 서명(ink.js 의 pack. 없으면 null) }
const bare = () => Object.fromEntries(SHOP.map(key => [key, '']));
export const empty = () => ({ shop: bare(), until: '', foot: true, sheets: [] });
export const hasShop = shop => SHOP.some(key => shop[key]);
export const sameShop = (a, b) => SHOP.every(key => a[key] === b[key]);

// ---- 분기. '2026-4' 처럼 적는다
export function quarterOf(day) {
  const [y, m] = parts(day);
  return `${y}-${Math.ceil(m / 3)}`;
}
export function quarterText(quarter) {
  const [y, n] = parts(quarter);
  return `${y}년 ${n}분기`;
}
export const monthsText = quarter => `${parts(quarter)[1] * 3 - 2}월~${parts(quarter)[1] * 3}월`;
export const lastDay = quarter => date(parts(quarter)[0], parts(quarter)[1] * 3 + 1, 0);
export function moveQuarter(quarter, n) {
  const [y, now] = parts(quarter);
  const at = y * 4 + now - 1 + n;
  return `${Math.floor(at / 4)}-${at % 4 + 1}`;
}
const daysTo = (day, now) => Math.round((Date.parse(day) - Date.parse(now)) / 864e5);
export function leftText(quarter, now) { // '12월 31일까지 8일 남았습니다'
  const end = lastDay(quarter);
  const left = daysTo(end, now);
  return left ? `${korean(end)}까지 ${left}일 남았습니다` : `오늘(${korean(end)})까지입니다`;
}
// 점검한 날부터 1년 동안 보관한다
export function keepUntil(day) {
  const [y, m, d] = parts(day);
  return date(y + 1, m, d);
}
export const dayText = day => `${korean(day)} ${weekday(day)}요일`;
export const dots = day => (day ? parts(day).join('. ').concat('.') : ''); // '2026. 12. 24.'

// ---- 점검표 하나
export const problems = ({ marks }) => POINTS.filter(({ id }) => marks[id] === 'x');
export const unseen = ({ marks }) => POINTS.filter(({ id }) => !marks[id]);
export function stateText(sheet) {
  const [bad, left] = [problems(sheet).length, unseen(sheet).length];
  return [bad ? `불량 ${bad}개` : left ? '' : '모두 양호', left && `안 본 것 ${left}개`, !left && !sheet.ink && '서명 안 함'].filter(Boolean).join(', ');
}
// 조치사항 칸에 적을 것
export const fixText = ({ marks, fixes, until }, id) => (marks[id] === 'x' ? fixes[id] ?? '' : id === INSURED && marks[id] === 'o' && until ? kept(`${dots(until)} 까지`) : '');

const byDay = (a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0);
export const sheetsOf = ({ sheets }, quarter) => sheets.filter(({ day }) => !quarter || quarterOf(day) === quarter).sort(byDay); // 새것부터
// 새 점검의 첫 값. 지난번에 해당 없던 것만 그대로 두고, 나머지는 모두 새로 본다
export function startOf(data) {
  const [last] = sheetsOf(data);
  const none = POINTS.filter(({ id }) => last?.marks[id] === 'n').map(({ id }) => [id, 'n']);
  return { marks: Object.fromEntries(none), fixes: {}, until: data.until };
}
// 보험이 끝났거나 두 달 안에 끝나면 알릴 말
export function insuranceText({ until }, now) {
  const left = until ? daysTo(until, now) : SOON + 1;
  return left > SOON ? '' : left < 0 ? `${full(until)}에 끝났습니다` : left ? `${full(until)}에 끝납니다` : '오늘 끝납니다';
}
// 지난 1년 동안(이번 분기 앞의 네 분기) 이 휴대폰에 점검표가 있는 분기
export function lately(data, quarter) {
  return [-4, -3, -2, -1].map(n => moveQuarter(quarter, n)).filter(one => sheetsOf(data, one).length);
}
export const isOver = (day, now) => keepUntil(day) < now; // 보관할 때가 지났다
// 점검한 적이 있는 사람. 이름을 적는 칸 아래에 놓는다
export const knownNames = data => [...new Set([...sheetsOf(data).map(({ who }) => who), data.shop.owner, data.shop.guard])].filter(Boolean);

// ---- 저장된 것이나 파일에서 읽은 것을 맞는 꼴로 고친다. 빠진 것은 처음 값으로 채우고, 날을 모르는 것은 뺀다
export function clean(raw) {
  const text = (x, most) => (typeof x === 'string' ? x.slice(0, most) : '');
  const shopOf = x => Object.fromEntries(SHOP.map(key => [key, text(Object(x)[key], MAX[key])]));
  return {
    shop: shopOf(raw.shop),
    until: isDay(raw.until) ? raw.until : '',
    foot: raw.foot !== false,
    sheets: (Array.isArray(raw.sheets) ? raw.sheets : []).filter(sheet => isDay(sheet?.day)).map((sheet) => {
      const [marks, fixes, ink] = [Object(sheet.marks), Object(sheet.fixes), Object(sheet.ink)];
      return {
        id: typeof sheet.id === 'string' && sheet.id ? sheet.id : newId(),
        day: sheet.day,
        who: text(sheet.who, MAX.who),
        marks: Object.fromEntries(POINTS.filter(({ id }) => Object.keys(MARKS).includes(marks[id])).map(({ id }) => [id, marks[id]])),
        fixes: Object.fromEntries(POINTS.map(({ id }) => [id, text(fixes[id], MAX.fix)]).filter(([, fix]) => fix)),
        until: isDay(sheet.until) ? sheet.until : '',
        shop: shopOf(sheet.shop),
        ink: ink.w > 0 && ink.h > 0 && typeof ink.ink === 'string' ? { w: ink.w, h: ink.h, ink: ink.ink } : null,
      };
    }),
  };
}
