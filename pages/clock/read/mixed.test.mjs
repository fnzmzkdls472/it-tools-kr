// 칸 이름, 날짜와 시각을 적는 법, 놓인 모양을 마구 섞은 표를 지어 읽히고 정답과 맞춰 본다. 씨앗이 같으면 늘 같은 표다
import { describe, expect, it } from 'vitest';
import { readAll } from './read.js';

const NAMES = ['김보기', '이하늘', '박구름', '최나무', '정바다', '강새봄'];
const WEEK = '일월화수목금토';
const two = n => String(n).padStart(2, '0');
const DATES = {
  iso: d => `2026-12-${two(d)}`,
  dot: d => `2026.12.${two(d)}`,
  week: d => `2026-12-${two(d)}(${WEEK[(d + 1) % 7]})`,
  slash: d => `12/${d}`,
  said: d => `12월 ${d}일(${WEEK[(d + 1) % 7]})`,
  day: d => `${d}일`,
  pack: d => `202612${two(d)}`,
  short: d => `26.12.${two(d)}`,
  sheet: d => `2026-12-${two(d)} 00:00:00`,
};
const [hour, min] = [t => Math.floor(t / 60) % 24, t => t % 60];
const TIMES = {
  plain: t => `${two(hour(t))}:${two(min(t))}`,
  sec: t => `${hour(t)}:${two(min(t))}:${two(t * 7 % 60)}`,
  packed: t => `${two(hour(t))}${two(min(t))}`,
  over: t => `${Math.floor(t / 60)}:${two(min(t))}`,
  noon: t => `${hour(t) < 12 ? '오전' : '오후'} ${hour(t) % 12 || 12}:${two(min(t))}`,
  said: t => `${hour(t)}시 ${min(t)}분`,
  next: t => `${t > 1439 ? '익일 ' : ''}${two(hour(t))}:${two(min(t))}`,
  cell: t => `${t > 1439 ? '1899-12-31' : '1899-12-30'} ${two(hour(t))}:${two(min(t))}`,
};
const PAIRS = [['출근', '퇴근'], ['출근시간', '퇴근시간'], ['시작', '종료'], ['업무시작', '업무종료'], ['IN', 'OUT'], ['Clock In', 'Clock Out'], ['오픈', '마감'], ['몇시 출근', '몇시 퇴근'], ['출근 시각', '퇴근 시각']];
const [WHO, WHEN, OFF] = [['이름', '성명', '직원명', '근무자', '사원명', 'Name'], ['날짜', '일자', '근무일자', '일시', '근무일', 'Date'], ['휴무', '연차', 'OFF', '비번', '-', '']];

function rng(seed) {
  let a = seed * 2654435761 % 4294967296;
  return () => {
    a = (a + 0x6D2B79F5) % 4294967296;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 놓인 모양마다 시트들을 만든다. ctx: { who, when, pair, off, people, days, line, list, D, T }
const LAYOUTS = {
  rows: ({ who, when, pair, list, line, D }) => [[['2026년 12월 출근부'], [], [who, when, ...pair, '비고'], ...list.map(x => [x.name, D(x.d), ...line(x), ''])]],
  once: ({ who, when, pair, people, days, find, line, D }) => [[[who, when, ...pair], ...people.flatMap(name => days.map((d, i) => [i ? '' : name, D(d), ...line(find(name, d))]))]],
  cards: ({ when, pair, people, days, find, line, D }) => [people.flatMap(name => [[`성명 : ${name}`], [when, ...pair, '비고'], ...days.map(d => [D(d), ...line(find(name, d)), '']), []])],
  cross: ({ who, people, days, find, span, D }) => [[['2026년 12월'], [who, ...days.map(D)], ...people.map(name => [name, ...days.map(d => span(find(name, d)))])]],
  wide: ({ who, pair, people, days, find, line, D }) => [[['', ...days.flatMap(d => [D(d), ''])], [who, ...days.flatMap(() => pair)], ...people.map(name => [name, ...days.flatMap(d => line(find(name, d)))])]],
  names: ({ when, pair, people, days, find, line, D }) => [[[when, ...people.flatMap(name => [name, ''])], ['', ...people.flatMap(() => pair)], ...days.map(d => [D(d), ...people.flatMap(name => line(find(name, d)))])]],
  lines: ({ who, pair, people, days, find, line, D }) => [[[who, '구분', ...days.map(D)], ...people.flatMap(name => pair.map((x, k) => [k ? '' : name, x, ...days.map(d => line(find(name, d))[k])]))]],
  daily: ({ who, pair, people, days, find, line }) => [days.flatMap(d => [[`2026년 12월 ${d}일`], [who, ...pair, '비고'], ...people.map(name => [name, ...line(find(name, d)), '']), []])],
  sheets: ({ when, pair, people, days, find, line, D }) => people.map(name => [[when, ...pair], ...days.map(d => [D(d), ...line(find(name, d))])]),
};
function build(seed) {
  const r = rng(seed);
  const pick = list => list[Math.floor(r() * list.length)];
  const layout = pick(Object.keys(LAYOUTS));
  const inText = ['cross'].includes(layout); // 한 칸에 둘을 적는 글이라 엑셀의 시각은 올 수 없다
  const [dateKey, timeKey] = [pick(Object.keys(DATES).filter(k => k !== 'sheet' || layout === 'rows')), pick(Object.keys(TIMES).filter(k => k !== 'cell' || !inText))];
  const [people, days] = [[...NAMES].sort(() => r() - 0.5).slice(0, 2 + Math.floor(r() * 3)), Array.from({ length: pick([7, 15, 31]) }, (_, i) => i + 1)];
  const kinds = people.map(() => pick([[540, 1080], [840, 1380], [1320, 1860], [1020, 1320]]));
  const jit = () => Math.floor(r() * 16) - 8;
  const truth = people.flatMap((name, i) => days.map(d => ({ name, d, shift: r() < 0.25 ? null : [kinds[i][0] + jit(), r() < 0.03 ? null : kinds[i][1] + jit()] })));
  const off = pick(OFF);
  const T = t => (t === null ? '' : TIMES[timeKey](t));
  const ctx = {
    who: pick(WHO),
    when: pick(WHEN),
    pair: pick(PAIRS),
    people,
    days,
    D: DATES[dateKey],
    list: r() < 0.5 ? truth : [...truth].sort((a, b) => a.d - b.d),
    find: (name, d) => truth.find(x => x.name === name && x.d === d),
    line: ({ shift }) => (shift ? shift.map(T) : [off, '']),
    span: ({ shift }) => (shift ? shift.map(T).join('~') : off),
  };
  const sheets = LAYOUTS[layout](ctx).map((rows, i) => ({ name: layout === 'sheets' ? people[i] : 'Sheet1', state: 'visible', rows, hidden: [], tucked: [], merges: [] }));
  return { about: `${seed} ${layout} ${dateKey} ${timeKey} '${off}' ${ctx.who}|${ctx.when}|${ctx.pair}`, sheets, truth };
}
function wrong({ about, sheets, truth }) {
  const { people } = readAll([{ name: '기록.xlsx', sheets }], { today: '2027-01-04' });
  const miss = truth.filter(({ name, d, shift }) => {
    const day = people.find(x => x.name === name)?.days.find(x => x.date === `2026-12-${two(d)}`);
    return JSON.stringify(day?.shifts.map(x => [x.in, x.out]) ?? []) !== JSON.stringify(shift ? [shift] : []);
  });
  return miss.length || people.length > new Set(truth.map(x => x.name)).size ? `${about} → ${miss.length}일` : '';
}

describe('마구 섞은 표', () => {
  it.each([[1], [41], [81], [121], [161]])('%i번부터 마흔 개', (from) => {
    expect(Array.from({ length: 40 }, (_, i) => wrong(build(from + i))).filter(Boolean)).toEqual([]);
  }, 20000);
});
