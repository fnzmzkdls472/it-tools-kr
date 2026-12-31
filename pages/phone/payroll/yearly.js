// 지난해 연말정산을 누가 하는지. 여러 화면이 함께 본다. 화면은 yearend.js 이고, 셈은 model.js 의 lastYear 다
import { today } from '../core/day.js';
import { FIRST, LAST, lastYear, reckon, working } from './model.js';

const yearIn = month => Number(month.slice(0, 4));
// 연말정산을 하는 2월. 급여대장에 적을 수 있는 해 가운데 올해에 가까운 것
export const FEB = (day = today()) => `${Math.min(Math.max(yearIn(day), yearIn(FIRST) + 1), yearIn(LAST))}-02`;

// 지난해에도 다녔을 수 있고 세금을 떼는 분들. 처음 나온 날을 적지 않은 분도 넣는다
const isStaying = (data, person, month) => !['away', 'free', 'none'].includes(lastYear(data, person, month).why);
export const staying = (data, month) => working(data, month).filter(person => isStaying(data, person, month));
export const unyeared = (data, person, month) => isStaying(data, person, month) && !reckon(data, person, month).yearly;

export function yearWord(data, month = FEB()) {
  const all = staying(data, month);
  const left = all.filter(person => unyeared(data, person, month)).length;
  return !all.length ? '2월 급여를 줄 때 합니다' : left ? `${all.length}명 가운데 ${left}명을 아직 넣지 않았습니다` : `${all.length}명 모두 2월 급여에 넣었습니다`;
}
