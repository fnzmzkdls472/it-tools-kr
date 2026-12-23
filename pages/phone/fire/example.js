// 처음 온 사람에게 보여 줄 예시. 가게와 사람, 적은 것은 모두 지어낸 것이고, 서명은 그린 것이다
import { pack } from '../core/ink.js';
import { POINTS } from './model.js';

// 물결을 겹쳐 흘려 쓴 서명
function scribble(turns, lean) {
  const one = Array.from({ length: 64 }, (_, i) => {
    const t = i / 63;
    return [30 + 130 * t + 13 * Math.sin(t * turns), 52 - lean * t * 18 + (25 - 13 * t) * Math.sin(t * turns + 1.4) + 4 * Math.sin(t * 7)];
  });
  const two = Array.from({ length: 12 }, (_, i) => [44 + i * 9, 80 - i * 1.4 + 3 * Math.sin(i / 2)]);
  return pack({ w: 200, h: 106, strokes: [one, two].map(line => line.flat().map(n => Math.round(n))) });
}
// '없는 것' 과 '불량' 만 적는다. 나머지는 양호다
const marked = (none, bad = []) => Object.fromEntries(POINTS.map(({ id }) => [id, none.includes(id) ? 'n' : bad.includes(id) ? 'x' : 'o']));

const one = (shop, sheet) => ({ shop, foot: true, sheet: { id: 'example', shop, until: '', fixes: {}, ...sheet } });
export const examples = {
  food: ['2층 식당', one(
    { name: '보기식당', tel: '02-123-4567', addr: '서울시 보기구 보기로 12, 2층', use: '일반음식점', build: '철근콘크리트구조', owner: '김보기', guard: '이하늘' },
    {
      day: '2026-12-24',
      who: '김보기',
      marks: marked(['2a', '2b', '3b', '4d', '5b', '7', '8', '11', '12a', '13'], ['1b', '6']),
      fixes: { '1b': '2번 방 것의 바늘이 노란 칸에 있어 새것으로 바꿈', '6': '통로에 쌓인 상자를 창고로 치움' },
      until: '2027-08-31',
      ink: scribble(31, 1),
    },
  )],
  sing: ['지하 노래연습장', one(
    { name: '보기노래연습장', tel: '02-123-4567', addr: '서울시 보기구 보기로 34, 지하 1층', use: '노래연습장', build: '철근콘크리트구조', owner: '박바다', guard: '최나무' },
    {
      day: '2026-12-22',
      who: '박바다',
      marks: marked(['3a', '3c', '4d', '5b', '7'], ['4b']),
      fixes: { '4b': '5번 방 것이 켜지지 않아 건전지를 갈았음' },
      until: '2027-03-15',
      ink: scribble(24, -0.4),
    },
  )],
};
