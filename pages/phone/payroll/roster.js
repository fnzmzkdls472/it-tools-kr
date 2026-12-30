// 휴대폰 근무표를 읽어 급여대장이 가져올 시간으로 바꾼다. 근무표의 자료는 schedule/model.js 의 모양이고, 돌려주는 모양은 take.js 에 적혀 있다. 화면은 모른다
// 근무표를 적은 주는 근무표에 있는 대로 나온 것으로 보고, 아무도 적지 않은 주는 가져오지 않는다
import { moveDay } from '../core/day.js';
import { clean, minutes, read, weekOf } from '../schedule/model.js';
import { FIRST, LAST, lastDay } from './model.js';
import { startOf } from './take.js';

export const KEY = 'too-liz.schedule'; // 근무표가 저장되는 이름

const DAY = 1440;
const add = list => list.reduce((a, b) => a + b, 0);
function works(plan, day, id) {
  const shift = read(plan, plan.days[day]?.[id]);
  return Boolean(shift && !shift.off);
}

// 이 휴대폰에 저장된 근무표나, 근무표에서 보관한 글을 읽는다. 근무표가 아니거나 적은 사람이 없으면 null
export function planOf(text) {
  try {
    const { app = KEY, data } = JSON.parse(text.slice(Math.max(0, text.indexOf('{'))));
    const plan = clean(Object(data));
    return app === KEY && plan.people.length ? plan : null;
  }
  catch {
    return null;
  }
}

// 근무를 적은 달들. 급여대장에 적을 수 있는 달만
export function monthsOf(plan) {
  return [...new Set(Object.keys(plan.days).filter(day => plan.people.some(({ id }) => works(plan, day, id))).map(day => day.slice(0, 7)))]
    .filter(month => month >= FIRST && month <= LAST)
    .sort();
}

// 밤 10시부터 다음 날 아침 6시까지에 걸친 분. 언제 쉬는지는 근무표에 없어서, 밤이 아닌 때에 먼저 쉰 것으로 본다
export function nightOf({ from, to, rest = 0 }) {
  const [start, stop] = [from, to].map((text) => {
    const [h, m] = text.split(':').map(Number);
    return h * 60 + m;
  });
  const end = stop > start ? stop : stop + DAY;
  const night = add([-1, 0, 1].map(k => Math.max(0, Math.min(end, k * DAY + 1800) - Math.max(start, k * DAY + 1320)))); // 22시는 1320분, 다음 날 6시는 1800분
  return Math.max(0, night - Math.max(0, rest - (end - start - night)));
}

// 그달에 근무가 있는 분들. 쉬는 날은 0분, 시간을 적지 않은 근무는 NaN 이다
// 달을 걸친 첫 주는 앞달의 날도 넣는다. 아무도 적지 않은 주의 날은 days 에 없고, 따로 gaps 로 준다. blank 는 그 주들의 첫날이다
// 근무표를 쓰기 시작하기 전의 앞달 날은 모르는 날이다. since 와 sure: 다른 분들의 근무만 있다가 이달 중간에 처음 나온 분인지(startOf). gone: 근무표에서 뺀 분
export function dutiesOf(plan, month) {
  const [first, last] = [`${month}-01`, lastDay(month)];
  const days = [];
  for (let day = weekOf(first, 1); day <= last; day = moveDay(day, 1)) {
    days.push(day);
  }
  const all = Object.keys(plan.days).sort();
  const written = new Set(all.map(day => weekOf(day, plan.first)));
  const isWritten = day => written.has(weekOf(day, plan.first)) && (day >= first || day >= all[0]);
  const busy = all.filter(day => plan.people.some(({ id }) => works(plan, day, id)));
  const duties = plan.people.map(({ id, name, gone }) => {
    const list = new Map(days.filter(isWritten).map((day) => {
      const shift = read(plan, plan.days[day]?.[id]);
      const timed = works(plan, day, id) && shift.from;
      return [day, { minutes: works(plan, day, id) ? (timed && minutes(shift)) || Number.NaN : 0, night: timed ? nightOf(shift) : 0 }];
    }));
    const some = [...list].filter(([day, x]) => day >= first && x.minutes !== 0).map(([, x]) => x.minutes);
    const start = all.find(day => works(plan, day, id)) ?? '';
    const before = [];
    for (let day = all[0]; day < start; day = moveDay(day, 1)) {
      isWritten(day) && before.push(day);
    }
    return { id, name, gone, days: list, count: some.length, sum: add(some.filter(Boolean)), ...(start > first && start <= last ? startOf(start, list, before, busy.filter(day => day < start).length, before.some(day => plan.days[day]?.[id])) : { since: '', sure: false }) };
  });
  const gaps = days.filter(day => !isWritten(day));
  return { duties: duties.filter(x => x.count), gaps, blank: [...new Set(gaps.filter(day => day >= first).map(day => weekOf(day, plan.first)))] };
}

export const sourceOf = plan => ({ link: 'plan', people: plan.people, months: monthsOf(plan), of: month => dutiesOf(plan, month) });
