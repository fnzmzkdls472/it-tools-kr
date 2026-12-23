// 처음 온 사람에게 보여 줄 예시. 가게와 사람, 적은 것은 모두 지어낸 것이다
import { daysOf, newList } from './model.js';

const MONTH = '2027-01';
const list = (key, more) => ({ ...newList(key), id: key, ...more });
const day = d => `${MONTH}-${String(d).padStart(2, '0')}`;
// marks: 'ooxo' 처럼 적거나 숫자를 늘어놓는다. '-' 는 보지 않은 것
function run(key, d, at, who, marks, more) {
  return {
    id: `${key}-${d}-${at}`,
    list: key,
    day: day(d),
    at,
    who,
    marks: Object.fromEntries([...marks].map((mark, i) => [String(i + 1), mark]).filter(([, mark]) => mark !== '-')),
    says: {},
    memo: '',
    wrote: day(d),
    ...more,
  };
}
const minutes = (hour, d) => `${hour}:${String((d * 7) % 24 + 2).padStart(2, '0')}`; // 날마다 조금씩 다른 시각
const all = (key, last, rest, make) => daysOf(MONTH).slice(0, last).map((_, i) => i + 1).filter(d => !rest.includes(d)).map(make);

// 하루 세 번 보는 화장실
const toilet = [4, 5, 6, 7, 8, 11, 12, 13].flatMap(d => [
  run('toilet', d, minutes('10', d), '이하늘', 'ooooooo'),
  run('toilet', d, minutes('14', d), '박바다', d === 5 ? 'ooxoooo' : 'ooooooo', d === 5 ? { says: { 3: '세면대 아래에서 물이 새어 닦고 수리를 불렀습니다' } } : {}),
  run('toilet', d, minutes('18', d), '이하늘', d === 6 ? 'ooooxoo' : 'ooooooo', d === 6 ? { says: { 5: '다 떨어져서 바로 채웠습니다' } } : {}),
]);

const COLD = [[3.5, 4, -19.5], [4, 4.5, -20], [3, 4, -19], [3.5, 5, -18.5], [4, 4, -20], [3.5, 4.5, -19], [3, 4, -19.5]];
const fridge = all('fridge', 20, [3, 10, 17], d => (d === 13
  ? run('fridge', d, '09:06', '박바다', [4, 12.5, -19], { says: { 2: '문이 덜 닫혀 있었습니다. 닫고 한 시간 뒤 5℃. 안의 재료는 버렸습니다' } })
  : run('fridge', d, minutes('09', d), d % 3 ? '김보기' : '박바다', COLD[d % 7])));

const vending = all('vending', 31, [], (d) => {
  const more = { 9: ['ox', { says: { 2: '컵이 걸려 나오지 않음. 빼고 다시 켰습니다' } }], 21: ['oo', { memo: '우유 거품기 부품을 새것으로 바꿨습니다' }] }[d] ?? ['oo'];
  return run('vending', d, minutes('08', d), d % 7 ? '김보기' : '이하늘', ...more);
});

const forklift = all('forklift', 22, [1, 2, 3, 9, 10, 16, 17], d => (d === 14
  ? run('forklift', d, '07:41', '박바다', 'ooxoooox', { says: { 3: '왼쪽 뒷바퀴가 닳음. 쓰지 않고 정비소를 불러 갈았습니다', 8: '호스 이음새에서 기름이 비침. 같은 날 조였습니다' } })
  : run('forklift', d, minutes('07', d), d % 5 ? '박바다' : '최나무', 'oooooooo')));

const sheet = (shop, one, runs) => ({ shop, foot: true, list: one, runs, span: MONTH });
export const examples = {
  toilet: ['화장실 청소', sheet('보기식당', list('toilet', { place: '1층 손님 화장실', lead: '이하늘' }), toilet)],
  fridge: ['냉장고 온도', sheet('보기식당', list('fridge', { lead: '김보기' }), fridge)],
  vending: ['커피 자판기', sheet('보기무인카페', list('vending', { place: '1번 기계, 입구 왼쪽', lead: '김보기' }), vending)],
  forklift: ['지게차', sheet('보기물류', list('forklift', { place: '1호기, 2.5톤', lead: '박바다' }), forklift)],
};
