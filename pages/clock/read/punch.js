// 찍힌 것들을 사람마다 날마다로. 표마다 상태 칸이 있는지 보고, 없으면 그날의 처음과 끝으로 짝짓는다
import { datePunches } from './dating.js';
import { readModes } from './modes.js';
import { clock, habits, pairModes } from './pair.js';
import { pairEnds, turnsOf } from './turn.js';

const DAY = 1440;
const ASIDE = new Set(['door', 'lock', 'fail', 'again']);
// strange 는 표의 줄에서 짐작한 이름표들. 상태의 말과 함께 묻는다
export function readPunches(lists, span, { answers, ask, note, strange = [] }) {
  const made = new Map();
  const [pressed, loose, values] = [[], [], new Map(strange.map(x => [x.value, x]))];
  for (const list of lists.filter(x => x.length)) {
    list.forEach(x => (x.at = x.day.n * DAY + x.t));
    const { values: asked, modeless } = readModes(list, answers.modes);
    asked.forEach((x) => {
      const same = values.get(x.value);
      same ? Object.assign(same, { count: same.count + x.count, hours: same.hours.map((n, i) => n + x.hours[i]) }) : values.set(x.value, x);
    });
    modeless || datePunches(list, span);
    for (const x of list) {
      if (ASIDE.has(x.kind) && !(modeless && x.kind === 'door')) {
        note(x.kind === 'again' ? 'twice' : x.kind, x, `${clock(x.t)} ${x.mode ?? ''}`);
      }
      else {
        (modeless ? loose : pressed).push(x);
      }
    }
  }
  values.size && ask({ key: 'modes', values: [...values.values()].sort((a, b) => b.count - a.count) });
  const byPerson = (list) => {
    const map = new Map();
    list.sort((a, b) => a.at - b.at).forEach(x => map.has(x.who.person) ? map.get(x.who.person).push(x) : map.set(x.who.person, [x]));
    return map;
  };
  const daysFor = person => made.get(person) ?? made.set(person, new Map()).get(person);
  const [hands, doors] = [byPerson(pressed), byPerson(loose)];
  const habit = habits([...hands.values()], span.first, span.last);
  hands.forEach((list, person) => pairModes(list, daysFor(person), note, habit(list)));
  if (doors.size) {
    const turns = turnsOf([...doors.values()], answers.turn, span);
    let many = 0;
    doors.forEach((list, person) => (many += pairEnds(list, daysFor(person), note, { turn: turns.of(list), pairs: answers.ends === 'pairs', ...span })));
    ask({ key: 'ends', days: many, guess: 'ends' });
    ask({ key: 'turn', guess: turns.guess });
  }
  return made;
}
