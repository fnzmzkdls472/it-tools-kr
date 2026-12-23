// 처음 온 사람에게 보여 줄 예시. 사업장과 사람은 모두 지어낸 것이고, 서명과 사진은 그린 것이다
import { pack } from '../core/ink.js';
import { CHECKS, empty, fromSample, newItem, newMeet, newSheet, samplesOf } from './model.js';

// 물결을 겹쳐 흘려 쓴 서명
function scribble(turns, lean, tail) {
  const one = Array.from({ length: 64 }, (_, i) => {
    const t = i / 63;
    return [50 + 210 * t + 20 * Math.sin(t * turns), 84 - lean * t * 30 + (40 - 22 * t) * Math.sin(t * turns + 1.4) + 6 * Math.sin(t * 7)];
  });
  const two = Array.from({ length: 12 }, (_, i) => [70 + i * tail, 128 - i * 2.2 + 5 * Math.sin(i / 2)]);
  return { w: 320, h: 170, strokes: [one, two].map(line => line.flat().map(n => Math.round(n))) };
}
const INKS = [[31, 1, 15], [24, -0.4, 12], [38, 0.6, 17], [20, 1.4, 10], [27, 0.2, 14]].map(one => pack(scribble(...one)));
const people = (names, away = []) => names.map((name, i) => ({ name, here: !away.includes(name), ink: away.includes(name) ? null : INKS[i % INKS.length] }));
const TEAM = ['김보기', '이하늘', '박바다', '최나무', '정구름'];

// 사다리를 잡아 주는 사진 하나
const PHOTO = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560" viewBox="0 0 800 560"><rect width="800" height="560" fill="#dfe3e6"/><path d="M0 0h800v90H0z" fill="#c9cfd4"/><path d="M0 430h800v130H0z" fill="#b9ab97"/>
<path d="M60 90h260v90H60zM340 90h260v90H340z" fill="#f4f2ec" stroke="#a9aeb3" stroke-width="4"/><path d="M620 90v340" stroke="#aab0b5" stroke-width="10"/>
<g stroke="#d98a1f" stroke-width="13" fill="none"><path d="M330 500L410 170M530 500L450 170"/><path d="M344 440h172M358 380h144M372 320h116M388 260h84M402 205h56"/></g>
<g><path d="M412 150c0-20 34-20 34 0v64h-34z" fill="#2f5b92"/><circle cx="429" cy="122" r="18" fill="#e9bd93"/><path d="M406 118a23 21 0 0 1 46 0z" fill="#f2c62b"/><path d="M412 166l-46-58M446 166l40-60" stroke="#2f5b92" stroke-width="13" stroke-linecap="round"/><path d="M416 214l-10 50M442 214l8 50" stroke="#39424d" stroke-width="15" stroke-linecap="round"/></g>
<g><path d="M596 330c0-24 44-24 44 0v90h-44z" fill="#d95f2a"/><circle cx="618" cy="296" r="21" fill="#e9bd93"/><path d="M592 291a26 24 0 0 1 52 0z" fill="#f2c62b"/><path d="M600 352l-86 6M636 352l-118 40" stroke="#d95f2a" stroke-width="15" stroke-linecap="round"/><path d="M606 420l-8 92M632 420l10 92" stroke="#39424d" stroke-width="18" stroke-linecap="round"/></g></svg>`)}`;
export const photos = { ladder: PHOTO };

const site = { ...empty().site, name: '보기인테리어', lead: '김보기 반장' };
const works = samplesOf('works');
const day = (at, from, to, work, risks, more) => ({ ...newMeet(), id: at, day: at, from, to, place: '2층 201호', lead: site.lead, work, risks: risks.map(i => fromSample(works[i])), checks: ['body', 'gear', 'tool', 'exit'], people: people(TEAM), wrote: at, ...more });

// 안전회의 예시: 인테리어 현장의 며칠
export const crew = {
  site,
  meets: [
    day('2027-01-04', '07:30', '07:41', '안방 벽체 철거, 폐자재 1층으로 내리기', [3, 5, 6], { checks: Object.keys(CHECKS) }),
    day('2027-01-05', '07:30', '07:43', '거실 천장에 석고보드 붙이기, 전등선 옮기기', [0, 2, 3], { talk: '사다리 하나가 흔들려 새것으로 바꿨습니다.', people: people(TEAM, ['정구름']), photos: ['ladder'] }),
    day('2027-01-06', '07:32', '07:42', '주방 배관 옮기기, 바닥 타일 자르기', [1, 5]),
    day('2027-01-07', '07:30', '07:44', '천장과 벽 칠하기', [0, 5], { people: people(TEAM, ['박바다']) }),
    day('2027-01-08', '07:31', '07:40', '싱크대 들이기, 뒷정리', [6, 3]),
  ],
  sheets: [],
};
export const [, meet] = crew.meets;

// 위험성평가 예시: 작은 식당의 주방
const kitchen = samplesOf('kitchen');
const item = (i, now, grade, plan, more) => ({ ...newItem(), id: `k${i}`, work: kitchen[i].work, risk: kitchen[i].risk, now, grade, plan, ...more });
export const diner = { ...empty().site, name: '보기식당' };
export const sheet = {
  ...newSheet(),
  id: 'kitchen',
  title: '주방',
  day: '2027-01-05',
  lead: '김보기 (대표)',
  with: '이하늘 (주방장), 박바다 (홀)',
  told: '2027-01-06',
  ways: ['wall', 'chat'],
  items: [
    item(0, '물과 기름이 떨어지면 바로 닦기', 'mid', '튀김기와 개수대 앞에 미끄럼 방지 매트 깔기', { who: '이하늘', due: '2027-01-08', done: '2027-01-07', after: 'low' }),
    item(1, '칼은 쓰고 나면 정해진 자리에 두기', 'mid', '베임 방지 장갑 사고, 슬라이서는 전원을 뽑고 닦기', { who: '김보기', due: '2027-01-08', done: '2027-01-08', after: 'low' }),
    item(3, '기름은 식은 다음에 갈기', 'high', '큰 국솥은 들지 않고 수레로 옮기기', { who: '김보기', due: '2027-01-12' }),
    item(4, '문 닫을 때 가스 밸브 잠그기, 후드는 달마다 청소', 'mid', '주방용(K급) 소화기를 튀김기 옆에 두기', { who: '김보기', due: '2027-01-08', done: '2027-01-08', after: 'low' }),
    item(5, '쌀과 식용유는 둘이 들기', 'low', ''),
  ],
  wrote: '2027-01-08',
};
