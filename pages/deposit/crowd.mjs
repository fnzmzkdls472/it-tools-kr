// 시험에 쓰는 지어낸 통장과 명단
export const sheet = (name, rows, more = {}) => ({ name, state: 'visible', rows, ...more });
export const file = (id, name, ...sheets) => ({ id, name, picks: {}, sheets });

const HEAD = ['거래일시', '적요', '보낸분/받는분', '송금메모', '출금액', '입금액', '잔액', '거래점'];
// lines: [날, 보낸 이름, 금액, 메모]. 금액이 음수면 나간 돈이다. 날은 오래된 것부터
export function bankRows(lines, { from = lines[0][0], until = lines[lines.length - 1][0] } = {}) {
  let left = 1000000;
  const dot = day => day.replaceAll('-', '.');
  return [
    ['계좌별 거래내역'],
    ['조회기간', `${dot(from)} ~ ${dot(until)}`],
    [],
    HEAD,
    ...lines.map(([day, name, won, memo = ''], i) => {
      left += won;
      return [`${dot(day)} ${String(9 + (i % 9)).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}:00`, '타행이체', name, memo, won < 0 ? -won : '', won > 0 ? won : '', left, '보기지점'];
    }),
  ];
}
export const bank = (lines, { id = 1, name = '거래내역.xlsx', ...range } = {}) => file(id, name, sheet('거래내역', bankRows(lines, range)));
export const list = (rows, { id = 2, name = '명단.xlsx' } = {}) => file(id, name, sheet('명단', rows));

// 결과에서 한 분의 것: { state, got, want, days, near }
export function of(now, name, n = 0) {
  const p = now.people.map((x, i) => [x, i]).filter(([x]) => x.name === name)[n]?.[1];
  return now.sums[p];
}
export const states = now => Object.fromEntries(now.people.map((x, p) => [x.name, now.sums[p].state]));
// 물음마다 { 보낸 이름: [까닭, 보인 이름들] }
export const asked = now => Object.fromEntries(now.asks.map(x => [now.deposits[x.list[0]].name, [x.why, [...x.sets.map(y => y.map(p => now.people[p].name).join('+')), ...x.who.map(p => now.people[p].name)].join()]]));
export const hows = now => Object.fromEntries(now.deposits.map((x, d) => [x.name, [now.links[d].how, now.links[d].who.map(y => now.people[y.p].name).join()].join(' ')]));
