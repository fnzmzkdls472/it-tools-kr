// 맞춘 것을 엑셀로 적는다. 첫 시트는 다음 달에 명단으로 다시 넣을 수 있다
import { inBatches, write } from '../rescue/grid.js';
import { widths } from '../ship/out.js';
import { OURS, payersOf } from './desk.js';
import { keeps, lasts } from './list.js';
import { HOWS, REASONS, STATES, comma, dayWord } from './words.js';

const WON = '#,##0';
const some = (list, key) => list.some(x => x[key]);
const unique = list => Array.from(new Set(list));

// [제목들, 줄들]. 숫자는 숫자로 적어 엑셀에서 더할 수 있게 한다
export function pages(now) {
  const { people, sums, deposits, links, asks, span, monthly, regular, shown, heads } = now;
  const has = { unit: some(people, 'unit'), group: some(people, 'group'), phone: some(people, 'phone'), since: some(people, 'joined'), more: people.some(x => x.phones?.length > 1) };
  const asked = new Map(asks.flatMap(x => x.list.map(d => [d, x])));
  // 이분의 것일 수 있는 모르는 입금이 있는지. 보기를 몇 분만 추린 물음은 빼고 본다
  const maybes = new Set(asks.filter(x => x.all <= x.who.length && x.why !== 'left').flatMap(x => [...x.who, ...x.sets.flat()]));
  // 비고는 다음 달 명단에서도 읽는 말이라 명단에 있던 것만 적고, 이번에 볼 것은 다른 칸에 적는다
  const isNote = x => y => y && (keeps(y) || (y === x.note && /[([]/.test(y))); // '완납(12월까지)' 처럼 덧붙인 말이 있으면 적어 둔다
  const isWay = x => x.told && x.told !== x.note && lasts(x.told); // 비고가 아닌 칸에 적힌 '카드'
  const split = people.some(x => isWay(x) && x.note); // 한 칸에 '카드, 형제할인' 으로 섞으면 다음 달에 '카드' 를 읽지 못한다
  const notes = people.map(x => unique([(split && isWay(x)) || x.told === x.ahead ? '' : x.told, x.note].filter(isNote(x))).join(', '));
  const hints = people.map((_, p) => [
    ...(sums[p].near ?? []).map(x => `${dayWord(x.day)}에 ${comma(x.won)}원 들어옴`),
    ...['none', 'short'].includes(sums[p].state) && maybes.has(p) ? ['‘모르는 입금’ 시트에 이분 것 같은 돈이 있음'] : [],
  ].join(', '));
  const [noted, hinted] = [notes, hints].map(x => x.some(Boolean));
  const main = [
    ['번호', '이름', ...has.unit ? ['호수'] : [], ...has.group ? [heads?.group || '반'] : [], regular ? '한 달 받을 금액' : '받을 금액', ...monthly ? [`받을 합계(${span.length}달)`] : [], '들어온 돈', '차이', `확인${shown?.until ? `(${dayWord(shown.until)}까지)` : ''}`, '들어온 날', '입금자 이름(명단에 있던 이름 포함)', ...has.phone ? ['전화'] : [], ...has.more ? ['전화2'] : [], ...has.since ? [heads?.since || '등록일'] : [], ...split ? ['결제방법'] : [], ...noted ? ['비고'] : [], ...hinted ? ['더 볼 것'] : []],
    ...people.map((one, p) => {
      const { got, want, state, payers, days } = sums[p];
      const word = state === 'told' ? `${STATES.told}(명단에 ‘${one.told}’)` : STATES[state];
      return [p + 1, one.name, ...has.unit ? [one.unit] : [], ...has.group ? [one.group] : [], one.due || (one.free ? 0 : ''), ...monthly ? [want || ''] : [], got, want && state !== 'told' ? got - want : '', word, days.join(', '), payersOf(one, payers).join(', '), ...has.phone ? [one.phone] : [], ...has.more ? [one.phones?.[1] ?? ''] : [], ...has.since ? [one.joined] : [], ...split ? [isWay(one) ? one.told : ''] : [], ...noted ? [notes[p]] : [], ...hinted ? [hints[p]] : []];
    }),
  ];
  const months = span.length > 1 && [
    ['이름', ...span.map(x => `${x.slice(0, 4)}년 ${Number(x.slice(5))}월`), '모두'],
    ...people.map((one, p) => [one.name, ...span.map(x => sums[p].months.get(x) ?? ''), sums[p].got]),
  ];
  const whose = d => links[d].who.map(({ p, won }) => links[d].who.length > 1 ? `${people[p].name} ${comma(won)}` : people[p].name).join(', ');
  // 모르는 입금. 누구의 것일 수 있는지도 함께 적는다
  const nameOf = p => people[p].label;
  const guess = ({ who, sets, all }) => [...sets.map(x => x.map(nameOf).join('+')), ...who.map(nameOf)].join(', ') + (all > who.length ? ` 외 ${all - who.length}` : '');
  const reasonOf = ({ name }, why) => (name || !['won', 'sets', ''].includes(why) ? REASONS[why] : ['보낸 분의 이름이 찍히지 않았습니다', REASONS[why].split('. ')[1]].filter(Boolean).join('. '));
  const lost = deposits.flatMap((x, d) => {
    const ask = asked.get(d);
    return links[d].who.length ? [] : [[x.day, x.time, x.name, x.won, x.more.join(', '), links[d].how ? HOWS[links[d].how] : reasonOf(x, ask?.why ?? ''), ask ? guess(ask) : '']];
  });
  const every = deposits.map((x, d) => [x.day, x.time, x.name, x.won, x.more.join(', '), whose(d), HOWS[links[d].how]]);
  return [
    [OURS, main],
    ...months ? [['달마다', months]] : [],
    ...lost.length ? [['모르는 입금', [['날짜', '시각', '통장에 찍힌 이름', '들어온 돈', '함께 적힌 글', '까닭', '혹시 이분'], ...lost]]] : [],
    ['들어온 돈 모두', [['날짜', '시각', '통장에 찍힌 이름', '들어온 돈', '함께 적힌 글', '누구의 것', '어떻게 알았는지'], ...every]],
  ];
}

// 조각들을 준다. 화면이 파일로 만든다
export async function book(now) {
  return write(pages(now).map(([name, rows]) => {
    const wides = widths(rows);
    return {
      name,
      head: 0,
      count: rows.length,
      paper: true,
      columns: rows[0].map((_, i) => {
        const number = rows.slice(1).some(x => typeof x[i] === 'number') && rows.slice(1).every(x => typeof x[i] !== 'string' || x[i] === '');
        return { type: number ? 'number' : 'text', form: number && i ? WON : '', wide: number ? rows.slice(1).reduce((most, x) => Math.max(most, typeof x[i] === 'number' ? comma(x[i]).length : 0), wides[i]) : wides[i] };
      }),
      batches: inBatches(rows),
    };
  }));
}
