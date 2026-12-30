// 센 시간을 휴대폰 급여대장에 넘길 글로 적는다. 읽는 쪽은 phone/payroll/record.js 이다. 화면은 모른다
// 넘기는 것은 이름과 날마다의 분뿐이다. 찍힌 시각과 사번은 넘기지 않는다
import { moveDay } from '../phone/core/day.js';
import { FIRST, LAST, MANY } from '../phone/payroll/range.js';

export const HAND = 'too-liz.hours'; // 이 창(sessionStorage)에 적어 두는 이름이자, 글에 붙이는 표시

// 쉬는 날의 말. x 결근, y 돈을 주고 쉰 날, o 쉬기로 한 날. 돈을 주는지 알 수 없는 말(휴가, 병가, 안 나옴)은 비워 두어서 급여대장에서 묻게 한다
const WHY = [
  ['x', /결근|결석|무단|노쇼|absent|^결$/i],
  ['y', /연차|연가|월차|유급|^연$/],
  ['', /휴가|병|공가|경조|휴직|예비군|민방위|산재|생휴|안|못|미|불참|퇴|입사|leave|vac|sick/i],
  ['o', /./],
];

// 하루. '483' 은 483분, '483n90' 은 그 가운데 밤이 90분, '240h' 는 반차라고 적힌 날, '?' 는 출근이나 퇴근이 비어 세지 못한 날, 빈칸은 기록이 없는 날이다
function code({ state, look, worked, night, read: { word } }) {
  return look
    ? '?'
    : worked > 0
      ? `${worked}${night ? `n${night}` : ''}${/반차|반일/.test(word) ? 'h' : ''}`
      : state === 'off' ? WHY.find(([, words]) => words.test(word))?.[0] ?? '' : '';
}

const cut = (text, most) => text.replace(/\s+/g, ' ').slice(0, most);

// now: desk.js 의 reckon 이 준 것. 더할 날로 고른 때만이 아니라 파일에 든 날을 모두 넘긴다. 달을 걸친 주를 세려면 앞달의 끝이 있어야 한다
// month 는 고른 때에 나온 날이 가장 많은 달이다. 넘길 수 없으면 까닭 why 만 준다: 'none' 센 날이 없다, 'old' 급여대장에 적을 수 있는 달이 아니다, 'many' 사람이 너무 많다
export function handOf({ people, span }) {
  const [first, last] = [moveDay(`${FIRST}-01`, -6), `${LAST}-31`];
  const some = people.map(x => ({ name: x.label, days: x.days.filter(({ date }) => date >= first && date <= last) }));
  const came = some.map(x => x.days.filter(y => y.look || y.worked > 0));
  const dates = some.flatMap(x => x.days.map(y => y.date)).sort();
  const many = new Map();
  came.flat().filter(({ date }) => date >= `${FIRST}-01`).forEach(({ date }) => {
    const [month, isPicked] = [date.slice(0, 7), date >= span.from && date <= span.until];
    many.set(month, (many.get(month) ?? 0) + (isPicked ? 1000 : 1)); // 고른 때의 날이 먼저다
  });
  const used = some.filter((_, i) => came[i].length);
  if (!many.size || used.length > MANY.people) {
    return { why: many.size ? 'many' : people.some(x => x.days.some(y => y.look || y.worked > 0)) ? 'old' : 'none' };
  }
  const [from, until] = [dates[0], dates[dates.length - 1]];
  const range = [];
  for (let day = from; day <= until; day = moveDay(day, 1)) {
    range.push(day);
  }
  const ids = new Set();
  const list = used.map(({ name, days }) => {
    const base = `c:${cut(name, 34)}`;
    let id = base;
    for (let n = 2; ids.has(id); n++) {
      id = `${base}#${n}`;
    }
    ids.add(id);
    const found = new Map(days.map(x => [x.date, code(x)]));
    return [id, cut(name, 40), range.map(day => found.get(day) ?? '').join()];
  });
  return {
    month: Array.from(many).sort(([a, n], [b, m]) => m - n || (a < b ? 1 : -1))[0][0],
    many: list.length,
    text: JSON.stringify({ app: HAND, v: 1, from, until, rest: used.some(x => x.days.some(y => y.rest > 0)), people: list }),
  };
}

// 다른 기기의 급여대장에 붙여 넣을 글
export const paperOf = ({ text }) => `출퇴근 기록에서 센 시간입니다. 휴대폰 급여대장(too-liz.com/phone/payroll)의 '출퇴근 기록에서 시간 가져오기'에 고치지 말고 그대로 붙여 넣으세요.\n${text}`;
