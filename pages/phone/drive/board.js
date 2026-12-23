// 적은 운행들. 차마다, 달마다 모아 새것부터 보인다
import { korean, moveMonth, parts, today, weekday } from '../core/day.js';
import { isRed } from '../core/holidays.js';
import { comma } from '../core/money.js';
import { button, choice, go, h, jump, refresh } from '../core/ui.js';
import { USES, carText, dayText, distance, holes, kmText, newId, partsText, people, rowsOf, sumOf, tripsOf, useOf } from './model.js';
import { alarm, comeBack, link, mine, moveOut, tell, totals } from './parts.js';
import { carOf, putTrip, store } from './state.js';

let month = ''; // 보고 있는 달. 비어 있으면 이번 달
let seen = ''; // 보고 있는 차
export const thisMonth = () => (month = '');
// 방금 적은 운행이 있는 달과 차를 보인다
export function look({ day, car }) {
  month = day.slice(0, 7) === today().slice(0, 7) ? '' : day.slice(0, 7);
  seen = car;
}
// 고르지 않았으면 마지막에 운행을 적은 차
export function carNow() {
  const { cars, trips } = store.data;
  const last = trips.reduce((a, b) => (b.wrote > (a?.wrote ?? -1) ? b : a), null);
  return carOf(seen) ?? carOf(last?.car) ?? cars[0];
}

// 목록의 한 줄: 날짜, 다닌 곳과 사람, 거리와 쓴 일
function line(trip) {
  const { id, day, who, from, to, memo } = trip;
  const use = useOf(trip);
  const tone = isRed(day) ? '.sun' : weekday(day) === '토' ? '.sat' : '';
  const km = kmText(distance(trip));
  return button(`button.trip${use === 'own' ? '.own' : ''}`, [
    h(`span.at${tone}`, h('b', parts(day)[2]), h('small', weekday(day))),
    h('span.what', h('b', memo ? mine(memo) : USES[use] ?? '나눠 적은 운행'), h('small', who && mine(who, ' '), h('span.ran', `${comma(from)} ~ ${comma(to)}`)), use === 'mix' && h('small', partsText(trip, comma))),
    h('span.far', h('b', km), h('small', USES[use] ?? '나눔')),
  ], () => go('write', { id }), { 'aria-label': [dayText(day), memo, who, km, partsText(trip)].filter(Boolean).join(', ') });
}

// 앞 운행과 이어지지 않는 곳
function hole({ prev, next, km }) {
  if (km < 0) {
    return h('div.hole', h('p', h('b', `앞 운행과 계기판이 ${kmText(-km)} 겹칩니다. `), '거리로 적은 운행이 실제보다 길지 않은지 보세요.'));
  }
  return h('div.hole', h('p', h('b', `여기에 적지 않은 ${kmText(km)}가 있습니다.`)), button('button', '개인 용무로 넣기', () => {
    const names = people(store.data.trips);
    const { undo } = putTrip({ id: newId(), car: next.car, day: next.day, wrote: Date.now(), who: names.length === 1 ? names[0] : '', from: prev.to, to: next.from, go: 0, work: 0, by: 'odo', memo: '개인 용무' });
    refresh();
    tell(`${kmText(km)}를 개인 용무로 넣었습니다.`, undo);
  }));
}

export function board() {
  const { data, changes, filed } = store;
  const car = carNow();
  const now = month || today().slice(0, 7);
  const [y, m] = parts(now);
  const rows = rowsOf(data, car.id, now);
  const year = rowsOf(data, car.id, `${y}`);
  const all = tripsOf(data.trips, car.id);
  const breaks = new Map(holes(all).map(one => [one.next.id, one]));
  const move = n => () => {
    const next = moveMonth(now, n);
    month = next === today().slice(0, 7) ? '' : next;
    refresh();
  };
  const offer = document.querySelector('.about a[href="/custom"]'); // 맞춤 제작을 받을 때만 쪽에 있다
  return h('section.screen', h('h1.sr', { tabIndex: -1 }, '운행 목록'), moveOut(), alarm(),
    data.cars.length > 1
      ? h('div.block.example', choice('차를 고르세요', data.cars.map(({ id, plate }) => [id, plate || '차 번호 없음']), car.id, (id) => {
        seen = id;
        refresh();
      }))
      : h('p.whose', h('b', mine(carText(car)))),
    h('p.small.meter', all.length || car.start !== null ? `지금 계기판 ${kmText(all[all.length - 1]?.to ?? car.start)}` : '계기판을 아직 적지 않았습니다.'),
    h('div.block',
      h('div.month',
        button('button', '‹', move(-1), { 'aria-label': '한 달 전' }),
        h('p', h('b', `${y}년 ${m}월`), h('small', rows.length ? `운행 ${rows.length}개` : '운행 없음')),
        button('button', '›', move(1), { 'aria-label': '한 달 뒤' })),
      rows.length > 0 && totals(sumOf(rows)),
      rows.length ? [...rows].reverse().flatMap(row => [line(row), breaks.has(row.id) && hole(breaks.get(row.id))]) : h('p.none', all.length ? '이달에 적은 운행이 없습니다.' : '아직 적은 운행이 없습니다. 차에서 내릴 때 계기판만 적으세요.')),
    rows.length > 0 && button('button.btn.line', `${m}월 서류 만들기`, () => go('sheet', { car: car.id, range: now })),
    year.length > rows.length && [h('h2', `${y}년에 달린 거리`), h('div.block', totals(sumOf(year))), button('button.btn.line', `${y}년 서류 만들기`, () => go('sheet', { car: car.id, range: `${y}` }))],
    changes >= 30 && h('div.notice.tip', h('p', filed
      ? `${korean(filed)}에 보관한 뒤 ${changes}번 더 적었습니다. 새로 보관해 두세요.`
      : '적은 것은 이 휴대폰에만 있습니다. 잃어버리지 않게 보관해 두세요.'), button('button.btn.line', '적은 것 보관하기', () => go('keep'))),
    h('div.more',
      link('회사와 차', data.name ? '' : '회사 이름과 사업자등록번호를 적으면 서류에 나옵니다', () => go('shop')),
      link('적은 것 보관하기', '파일로 저장하기, 다시 불러오기, 되돌리기', () => go('keep')),
      link('쓰는 순서와 자주 묻는 것', '', () => jump(document.querySelector('.about'))),
      offer && link('쓰던 양식 그대로 만들기', '맞춤 제작입니다. 값은 무료로 알려 드립니다', () => offer.click()),
      comeBack()),
    h('div.dock', button('button.btn', '＋ 운행 적기', () => go('write', { car: car.id }))));
}
