// 시험에서 쓰는 지어낸 기록. '09:00-18:00' 처럼 적고, 24시를 넘으면 26:10
import { RULES } from './count.js';
import { reckon } from './desk.js';

const at = text => (text ? Number(text.split(':')[0]) * 60 + Number(text.split(':')[1]) : null);
export const day = (date, times = '', more = {}) => ({ date, shifts: times.split(' ').filter(Boolean).map(x => ({ in: at(x.split('-')[0]), out: at(x.split('-')[1]) })), one: false, break: null, rest: [], away: [], gone: 0, only: null, told: null, word: '', off: false, marks: [], more: [], raw: times.replaceAll('-', ' | '), at: [[0, 0, 1]], ...more });
export const person = (name, days, more = {}) => ({ key: name, name, id: '', dept: '', days, ...more });
export function book(people, more = {}) {
  const dates = people.flatMap(x => x.days.map(y => y.date)).sort();
  return { shape: 'record', people, empty: [], from: dates[0], until: dates[dates.length - 1], firm: '', tables: [{ id: 't', file: 0, sheet: '출퇴근', title: '', kind: 'day', used: true, why: '' }], columns: [], asks: [], notes: [], unread: [], ...more };
}
export const rules = more => ({ ...RULES, ...more });
export const count = (people, how, more = {}) => reckon({ book: book(people), rules: rules(how), ...more });
