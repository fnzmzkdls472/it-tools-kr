// 급여대장의 칸 하나하나가 항목인지 합계인지, 이름이 무엇인지 알아보기
import { describe, expect, it } from 'vitest';
import { itemsOf, slipOf } from './desk.js';
import { packsOf } from './pay.js';

const TITLE = ['별빛상사 2026년 12월 급여대장'];
const sheet = (rows, more = {}) => ({ name: '12월', state: 'visible', hidden: [], merges: [], rows, ...more });
const packs = (sheets, more = {}) => packsOf(sheets, { today: '2026-12-28', ...more });
const read = (rows, { kinds, ...more } = {}) => packs([sheet([TITLE, ...rows], more)], kinds ? { kinds } : {})[0];
const items = list => list.map(x => `${x.label} ${x.won}`).join(' + ');
const say = x => `${x.name}: ${items(x.earn)} - ${items(x.cut)} = ${x.made.net} ${x.state}`;
const asked = pack => pack.asks.map(x => [x.text, x.what]);

describe('금액이 같은 급여 칸', () => {
  it('같은 이름의 급여를 두 번에 나누어 똑같이 주었으면 둘 다 적는다', () => {
    const half = read([['성명', '1~15일', '16~31일', '소득세', '실지급액'], ['', '급여', '급여', '', ''], ['김보기', 1300000, 1300000, 35000, 2565000], ['이하늘', 1150000, 1150000, 30000, 2270000]]);
    expect(half.people.map(say)).toEqual(['김보기: 1~15일 급여 1300000 + 16~31일 급여 1300000 - 소득세 35000 = 2565000 ok', '이하늘: 1~15일 급여 1150000 + 16~31일 급여 1150000 - 소득세 30000 = 2270000 ok']);
    const weeks = read([['성명', '1주 주급', '2주 주급', '3주 주급', '합계'], ['김보기', 300000, 300000, 300000, 900000], ['이하늘', 250000, 250000, 250000, 750000]]);
    expect([weeks.people.map(x => [x.made.gross, x.state]), asked(weeks)]).toEqual([[[900000, 'ok'], [750000, 'ok']], []]);
  });
  it('합계 칸이 없어도 다른 과목의 강의료와 상여금을 합계로 보고 빼지 않는다', () => {
    const lessons = read([['성명', '중등 강의료', '고등 강의료', '소득세', '지방소득세'], ['김보기', 800000, 800000, 48000, 4800], ['이하늘', 600000, 600000, 36000, 3600]]);
    expect(lessons.people.map(x => x.made)).toEqual([{ gross: 1600000, cuts: 52800, net: 1547200 }, { gross: 1200000, cuts: 39600, net: 1160400 }]);
    const bonus = read([['성명', '상여금', '급여', '소득세'], ['김보기', 2000000, 2000000, 35000], ['이하늘', 1800000, 1800000, 30000]]);
    expect(bonus.people.map(x => x.made.gross)).toEqual([4000000, 3600000]);
    const one = read([['성명', '급여', '강의료', '소득세'], ['김보기', 1500000, '', 20000], ['이하늘', 1000000, 1000000, 36000], ['박구름', 1200000, '', 30000]]);
    expect(one.people.map(x => x.made.gross)).toEqual([1500000, 2000000, 1200000]);
  });
  it('하나를 통틀어 부르는 이름으로 한 번 더 적은 것은 더하지 않는다', () => {
    [['기본급', '급여'], ['급여', '월급여'], ['강의료', '급여'], ['본봉', '월급']].forEach(([a, b]) => {
      const pack = read([['성명', a, b, '국민연금'], ['김보기', 2000000, 2000000, 95000], ['이하늘', 1800000, 1800000, 85500]]);
      expect(pack.people.map(say)).toEqual([`김보기: ${a} 2000000 - 국민연금 95000 = 1905000 ok`, `이하늘: ${a} 1800000 - 국민연금 85500 = 1714500 ok`]);
      const net = read([['성명', a, b, '국민연금', '실지급액'], ['김보기', 2000000, 2000000, 95000, 1905000], ['이하늘', 1800000, 1800000, 85500, 1714500]]);
      expect([net.people.map(x => [x.made.net, x.state]), asked(net)]).toEqual([[[1905000, 'ok'], [1714500, 'ok']], []]);
    });
  });
  it('대장의 합계가 그렇다고 하면 이름이 무엇이든 거기에 맞춘다', () => {
    const both = read([['성명', '기본급', '급여', '국민연금', '실지급액'], ['김보기', 1000000, 1000000, 95000, 1905000], ['이하늘', 900000, 900000, 85500, 1714500]]);
    expect(both.people.map(x => [x.earn.length, x.made.net, x.state])).toEqual([[2, 1905000, 'ok'], [2, 1714500, 'ok']]);
  });
});

describe('급여라는 이름의 합계 칸', () => {
  const HEAD = ['성명', '기본급', '식대', '월급여', '국민연금'];
  it('한 분의 줄만 틀려도 모두에게 두 번 더하지 않고, 그분만 맞지 않는다고 한다', () => {
    const pack = read([HEAD, ['김보기', 2000000, 200000, 2200000, 95000], ['이하늘', 1800000, 200000, 2000000, 85500], ['박구름', 1700000, 200000, 1950000, 80750]]);
    expect(pack.people.map(x => [x.made.gross, x.state])).toEqual([[2200000, 'ok'], [2000000, 'ok'], [1900000, 'off']]);
  });
  it('이름을 모르는 항목까지 더한 것이면 그 항목도 적는다', () => {
    const pack = read([HEAD.map(x => (x === '식대' ? '당직' : x)), ['김보기', 2000000, 150000, 2150000, 95000], ['이하늘', 1800000, 100000, 1900000, 85500]]);
    expect(pack.people.map(say)).toEqual(['김보기: 기본급 2000000 + 당직 150000 - 국민연금 95000 = 2055000 ok', '이하늘: 기본급 1800000 + 당직 100000 - 국민연금 85500 = 1814500 ok']);
  });
  it('기본급 앞에 참고로 적은 연봉월액이나 월급은 더하지도 묻지도 않는다', () => {
    const rows = [[2800000, 2600000, 200000, 80000, 117000], [2500000, 2300000, 200000, 60000, 103500], [2400000, 2200000, 200000, '', 99000]];
    const names = ['김보기', '이하늘', '박구름'];
    ['연봉월액', '월급여', '포괄임금'].forEach((text) => {
      const plain = read([['성명', text, '기본급', '식대', '연장수당', '국민연금'], ...rows.map((x, i) => [names[i], ...x])]);
      expect([plain.people.map(x => x.made.gross), asked(plain)]).toEqual([[2880000, 2560000, 2400000], []]);
      const full = read([['성명', text, '기본급', '식대', '연장수당', '국민연금', '지급합계', '실지급액'], ...rows.map((x, i) => [names[i], ...x, [2880000, 2560000, 2400000][i], [2763000, 2456500, 2301000][i]])]);
      expect([full.people.map(x => [x.made.net, x.state]), asked(full)]).toEqual([[[2763000, 'ok'], [2456500, 'ok'], [2301000, 'ok']], []]);
    });
  });
});

describe('엑셀에서 접어 둔 칸', () => {
  const HEAD = ['성명', '기본급', '식대', '직책수당', '지급합계', '국민연금', '건강보험', '장기요양', '고용보험', '소득세', '지방소득세', '공제합계', '실지급액'];
  const ROWS = [['김보기', 2600000, 200000, 100000, 2900000, 117000, 92040, 11900, 23400, 35000, 3500, 282840, 2617160], ['이하늘', 2300000, 200000, '', 2500000, 103500, 81420, 10530, 20700, 35000, 3500, 254650, 2245350], ['박구름', 2200000, 200000, '', 2400000, 99000, 77880, 10070, 19800, 35000, 3500, 245250, 2154750]];
  const at = (...names) => names.map(x => HEAD.indexOf(x));
  const INSURED = ['국민연금', '건강보험', '장기요양', '고용보험'];
  const cuts = pack => pack.people[0].cut.map(x => x.label);
  it('접어 둔 칸까지 넣어야 대장의 합계와 맞으면 몇 칸이든 넣고, 넣었다고 알린다', () => {
    [INSURED, HEAD.slice(5, 11), ['직책수당'], ['식대', '직책수당', ...HEAD.slice(5, 11)]].forEach((shut) => {
      const pack = read([HEAD, ...ROWS], { tucked: at(...shut) });
      expect([pack.people.map(x => [x.made.net, x.state]), cuts(pack), pack.veiled, pack.unveiled]).toEqual([[[2617160, 'ok'], [2245350, 'ok'], [2154750, 'ok']], HEAD.slice(5, 11), undefined, shut]);
    });
    const net = read([HEAD.filter(x => !/합계/.test(x)), ...ROWS.map(x => x.filter((_, i) => !/합계/.test(HEAD[i])))], { tucked: [4, 5, 6, 7] });
    expect([net.people.map(x => [x.made.net, x.state]), net.unveiled]).toEqual([[[2617160, 'ok'], [2245350, 'ok'], [2154750, 'ok']], INSURED]);
  });
  it('묶어서 적은 보험료가 보여도, 접어 둔 낱낱의 보험료가 맞으면 그것을 적는다', () => {
    const add = x => x.slice(5, 9).reduce((a, b) => a + b, 0);
    const pack = read([[...HEAD.slice(0, 9), '4대보험계', ...HEAD.slice(9)], ...ROWS.map(x => [...x.slice(0, 9), add(x), ...x.slice(9)])], { tucked: [5, 6, 7, 8] });
    expect([cuts(pack), pack.people.map(x => x.state)]).toEqual([HEAD.slice(5, 11), ['ok', 'ok', 'ok']]);
  });
  it('보이는 칸만으로 합계와 맞으면 접어 둔 지난달 금액은 넣지 않는다', () => {
    const pack = read([['성명', '기본급', '국민연금', ...HEAD.slice(1)], ...ROWS.map(([name, base, ...x]) => [name, base - 100000, 90000, base, ...x])], { tucked: [1, 2] });
    expect([pack.people.map(x => [x.made.gross, x.made.net, x.state]), pack.veiled, pack.unveiled]).toEqual([[[2900000, 2617160, 'ok'], [2500000, 2245350, 'ok'], [2400000, 2154750, 'ok']], ['기본급', '국민연금'], undefined]);
  });
  it('지난달 것과 이번 달 것을 따로 접어 두었으면 이번 달 것만 넣는다', () => {
    const pack = read([['성명', '전에 받던 기본급', '국민연금', ...HEAD.slice(1)], ...ROWS.map(([name, base, ...x]) => [name, base - 100000, 90000, base, ...x])], { tucked: [1, 2, 7, 8, 9, 10] });
    expect([pack.people.map(x => [x.made.net, x.state]), pack.unveiled]).toEqual([[[2617160, 'ok'], [2245350, 'ok'], [2154750, 'ok']], INSURED]);
  });
  it('맞춰 볼 합계가 없으면 넣지 않고 이름을 알린다', () => {
    const pack = read([HEAD.slice(0, 11), ...ROWS.map(x => x.slice(0, 11))].map(x => x.filter((_, i) => i !== 4)), { tucked: [4, 5, 6, 7, 8, 9] });
    expect([pack.people.map(x => [x.made.cuts, x.state])[0], pack.veiled]).toEqual([[0, 'bare'], HEAD.slice(5, 11)]);
  });
});

describe('한 시트에 같은 분들을 두 번 적은 대장', () => {
  const PAID = [['성명', '기본급', '연장수당', '지급합계', '국민연금', '실지급액'], ['김보기', 2600000, 90000, 2690000, 117000, 2573000], ['이하늘', 2300000, 60000, 2360000, 103500, 2256500], ['박구름', 2200000, 45000, 2245000, 99000, 2146000]];
  const OVER = [['이름', '연장시간', '시급', '연장수당'], ['김보기', 5, 12000, 90000], ['이하늘', 4, 10000, 60000], ['박구름', 3, 10000, 45000]];
  // 두 표를 옆으로 나란히(gap 칸 띄고 오른쪽 표를 down 줄 내려) 놓는다
  const aside = (left, right, gap = 1, down = 0) => Array.from({ length: Math.max(left.length, right.length + down) }, (_, r) => [...left[r] ?? left[0].map(() => ''), ...Array.from({ length: gap }, () => ''), ...right[r - down] ?? right[0].map(() => '')]);
  const works = pack => pack.people.map(x => [x.name, x.made.net, x.state, x.work.map(y => `${y.label} ${y.n}`).join(), x.rate.map(y => y.won).join()]);
  const DONE = [['김보기', 2573000, 'ok', '연장시간 5', '12000'], ['이하늘', 2256500, 'ok', '연장시간 4', '10000'], ['박구름', 2146000, 'ok', '연장시간 3', '10000']];
  it('옆이나 아래에 붙인 연장수당 계산표는 두 번 읽지 않고, 시간과 시급만 그분의 줄에 붙인다', () => {
    const mixed = [OVER[0], OVER[3], OVER[1], OVER[2]];
    [aside(PAID, OVER), aside(PAID, OVER, 0), aside(PAID, mixed), aside(PAID, OVER, 2, 1), aside(OVER, PAID), [...PAID, [], ['연장수당 계산'], ...mixed]].forEach((rows) => {
      const pack = read(rows);
      expect([works(pack), pack.people[0].earn.map(x => x.label), asked(pack)]).toEqual([DONE, ['기본급', '연장수당'], []]);
    });
  });
  it('계산표에 시간과 금액이라고만 적혀 있으면, 금액이 같은 항목의 시간이다', () => {
    const [pack] = [read(aside(PAID, [['성명', '시간', '금액'], ...OVER.slice(1).map(x => [x[0], x[1], x[3]])]))];
    expect(pack.people.map(x => x.work.map(y => [y.label, y.key, y.n]))).toEqual([[['연장', 'over', 5]], [['연장', 'over', 4]], [['연장', 'over', 3]]]);
  });
  it('옆 표의 금액이 대장에 없는 것이면 더 준 돈인지 묻는다', () => {
    const bonus = [['성명', '상여금'], ['김보기', 500000], ['이하늘', 400000], ['박구름', 300000]];
    const pack = read(aside(PAID, bonus));
    expect([pack.people.map(x => [x.made.net, x.state])[0], asked(pack)]).toEqual([[2573000, 'ok'], [['상여금', 'gone']]]);
    const bare = read(aside(PAID.map(x => x.filter((_, i) => i !== 3 && i !== 5)), bonus));
    expect(asked(bare)).toEqual([['상여금', 'side']]);
  });
  it('다른 분들의 대장이나 다른 달의 대장을 나란히 적은 것은 합치지 않는다', () => {
    const others = read(aside(PAID, [['성명', '시급', '시간', '급여'], ['최나무', 11000, 60, 660000], ['정바다', 11000, 50, 550000]]));
    expect(others.people.map(x => x.name)).toEqual(['김보기', '이하늘', '박구름', '최나무', '정바다']);
    const month = [['성명', '기본급', '식대', '지급합계'], ['김보기', 2600000, 200000, 2800000], ['이하늘', 2300000, 200000, 2500000]];
    const months = packs([sheet([['2026년 11월 급여'], ...month, [], ['2026년 12월 급여'], ...month])]);
    expect(months.map(x => [x.month, x.people.length])).toEqual([['2026-12', 2], ['2026-11', 2]]);
  });

  const PAY = [['성명', '기본급', '식대', '지급합계'], ['김보기', 2600000, 200000, 2800000], ['이하늘', 2300000, 200000, 2500000], ['최나무', 500000, '', 500000]];
  const CUT = [['성명', '국민연금', '소득세', '공제합계', '실지급액'], ['이하늘', 103500, 30000, 133500, 2366500], ['김보기', 117000, 40000, 157000, 2643000]];
  it('지급과 공제를 두 표로 나누어 적었으면, 차례가 다르거나 공제가 없는 분이 있어도 이어서 읽는다', () => {
    [aside(PAY, CUT), aside(PAY, CUT, 0), [...PAY, [], ['공제내역'], ...CUT]].forEach((rows) => {
      expect(read(rows).people.map(say)).toEqual(['김보기: 기본급 2600000 + 식대 200000 - 국민연금 117000 + 소득세 40000 = 2643000 ok', '이하늘: 기본급 2300000 + 식대 200000 - 국민연금 103500 + 소득세 30000 = 2366500 ok', '최나무: 기본급 500000 -  = 500000 ok']);
    });
  });
  it('공제 표에만 있는 이름은 버리지 않고 맞지 않는 분으로 보이고, 사업주 부담금 표는 떼지 않는다', () => {
    const typo = read([...PAY, [], CUT[0], CUT[1], ['김보거', ...CUT[2].slice(1)]]);
    expect(typo.people.map(x => [x.name, x.made.cuts, x.state])).toEqual([['김보기', 0, 'ok'], ['이하늘', 133500, 'ok'], ['최나무', 0, 'ok'], ['김보거', 157000, 'off']]);
    const masked = read([...PAY.slice(0, 3), [], CUT[0], ['이*늘', ...CUT[1].slice(1)], ['김*기', ...CUT[2].slice(1)]]);
    expect(masked.people.map(x => [x.name, x.state])).toEqual([['김보기', 'ok'], ['이하늘', 'ok'], ['이*늘', 'off'], ['김*기', 'off']]);
    const firm = read([...PAY, [], ['사업주 부담금'], ['성명', '국민연금', '고용보험'], ['김보기', 117000, 30000], ['이하늘', 103500, 27000]]);
    expect(firm.people.map(x => x.made.cuts)).toEqual([0, 0, 0]);
  });
  it('옆으로 긴 대장의 가운데에 이름을 한 번 더 적었어도 한 표로 읽는다', () => {
    const wide = read([['성명', '기본급', '식대', '국민연금', '성명', '상여금', '소득세', '실지급액'], ['김보기', 2600000, 200000, 117000, '김보기', 300000, 40000, 2943000], ['이하늘', 2300000, 200000, 103500, '이하늘', 200000, 30000, 2566500]]);
    expect(wide.people.map(say)).toEqual(['김보기: 기본급 2600000 + 식대 200000 + 상여금 300000 - 국민연금 117000 + 소득세 40000 = 2943000 ok', '이하늘: 기본급 2300000 + 식대 200000 + 상여금 200000 - 국민연금 103500 + 소득세 30000 = 2566500 ok']);
  });
  it('근태표를 옆에 다른 차례로 붙였으면 남의 시간을 적지 않고, 아래에 붙였으면 직원으로 읽지 않는다', () => {
    const DAYS = [['성명', '근무일수', '근무시간'], ['김보기', 21, 168], ['이하늘', 20, 160], ['박구름', 19, 152]];
    const days = rows => read(rows).people.map(x => [x.name, x.made.net, x.work.map(y => y.n).join()]);
    expect(days(aside(PAID, DAYS))).toEqual([['김보기', 2573000, '21,168'], ['이하늘', 2256500, '20,160'], ['박구름', 2146000, '19,152']]);
    expect(days(aside(PAID, [DAYS[0], DAYS[2], DAYS[1], DAYS[3]]))).toEqual([['김보기', 2573000, ''], ['이하늘', 2256500, ''], ['박구름', 2146000, '19,152']]);
    expect(days([...PAID, [], ...DAYS, ['최나무', 12, 60]]).map(x => x.slice(0, 2))).toEqual([['김보기', 2573000], ['이하늘', 2256500], ['박구름', 2146000]]);
  });
});

describe('급여 칸이 따로 없는 알바 표', () => {
  const HEAD = ['이름', '시급', '근무시간', '주휴수당', '지급액'];
  const ROWS = [['최나무', 10320, 64, 165120, 825600], ['정바다', 10320, 48, 99072, 594432], ['강새봄', 10320, 72, 185760, 928800]];
  it('지급액에서 다른 항목을 뺀 금액이 시급 × 시간과 같으면 기본급으로 적고, 그렇게 알았다고 알린다', () => {
    const pack = read([HEAD, ...ROWS]);
    expect(pack.people.map(say)).toEqual(['최나무: 기본급 660480 + 주휴수당 165120 -  = 825600 ok', '정바다: 기본급 495360 + 주휴수당 99072 -  = 594432 ok', '강새봄: 기본급 743040 + 주휴수당 185760 -  = 928800 ok']);
    expect([pack.implied, pack.people[0].earn.map(x => Boolean(x.implied))]).toEqual([[{ label: '기본급', total: '지급액', rate: '시급', count: '근무시간' }], [true, false]]);
    const net = read([['이름', '일당', '근무일수', '식대', '3.3%', '실지급액'], ['박구름', 200000, 14, 140000, 97020, 2842980], ['한이슬', 180000, 11, 110000, 68970, 2021030]]);
    expect(net.people.map(say)).toEqual(['박구름: 기본급 2800000 + 식대 140000 - 3.3% 97020 = 2842980 ok', '한이슬: 기본급 1980000 + 식대 110000 - 3.3% 68970 = 2021030 ok']);
  });
  it('시급 × 시간과 같지 않은 분은 채우지 않고, 모두 다르면 아무것도 채우지 않는다', () => {
    const one = read([HEAD, ...ROWS, ['조여름', 10320, 50, 100000, 700000]]);
    expect(one.people.map(x => [x.made.net, x.state])).toEqual([[825600, 'ok'], [594432, 'ok'], [928800, 'ok'], [100000, 'off']]);
    const all = read([HEAD, ...ROWS.map(x => [...x.slice(0, 4), x[4] + 30000])]);
    expect([all.people.map(x => x.state), all.implied]).toEqual([['off', 'off', 'off'], undefined]);
  });
  it('그 금액이 적힌 칸이 있으면 대장에 적힌 이름을 그대로 쓴다', () => {
    const pack = read([['이름', '시급', '근무시간', '기본시간분', '주휴수당', '지급액'], ...ROWS.map(([name, rate, n, week, all]) => [name, rate, n, rate * n, week, all])]);
    expect([items(pack.people[0].earn), pack.implied]).toEqual(['기본시간분 660480 + 주휴수당 165120', undefined]);
  });
});

describe('이름을 모르는 합계 칸', () => {
  const EARN = ['성명', '기본급', '식대', '연장수당'];
  const CUT = ['국민연금', '건강보험', '소득세'];
  const A = [['노다지', 2600000, 200000, 186600], [132330, 100170, 57810]];
  const B = [['홍마루', 2540000, 200000, 0], [131430, 99500, 56350]];
  const add = list => list.reduce((sum, n) => sum + (typeof n === 'number' ? n : 0), 0);
  it('실지급액 칸이 없어도, 앞의 항목을 더한 금액과 같으면 항목으로 다시 넣지 않는다', () => {
    const cuts = read([[...EARN, ...CUT, '원천징수계'], ...[A, B].map(([x, y]) => [...x, ...y, add(y)])]);
    expect(cuts.people.map(say)).toEqual(['노다지: 기본급 2600000 + 식대 200000 + 연장수당 186600 - 국민연금 132330 + 건강보험 100170 + 소득세 57810 = 2696290 ok', '홍마루: 기본급 2540000 + 식대 200000 - 국민연금 131430 + 건강보험 99500 + 소득세 56350 = 2452720 ok']);
    ['급상여계', '월급여액', '월총액'].forEach((name) => {
      const pack = read([[...EARN, name, ...CUT], ...[A, B].map(([x, y]) => [...x, add(x), ...y])]);
      expect([name, pack.people.map(x => [x.made.gross, x.state]), pack.asks]).toEqual([name, [[2986600, 'ok'], [2740000, 'ok']], []]);
    });
  });
  it('뒤에 항목이 더 있으면 소계로 보고, 한 분의 합계만 틀리면 그분만 맞지 않다고 한다', () => {
    const part = read([[...EARN, ...CUT, '원천징수계', '가불금', '실지급액'], ...[A, B].map(([x, y]) => [...x, ...y, add(y), 100000, add(x) - add(y) - 100000])]);
    expect(part.people.map(x => [items(x.cut.slice(2)), x.made.net, x.state])).toEqual([['소득세 57810 + 가불금 100000', 2596290, 'ok'], ['소득세 56350 + 가불금 100000', 2352720, 'ok']]);
    const C = [['박구름', 2450000, 0, 98100], [20000, 30000, 0]];
    const one = read([[...EARN, ...CUT, '원천징수계'], ...[A, B, C].map(([x, y], i) => [...x, ...y, add(y) + (i === 2 ? 1000 : 0)])]);
    expect([one.people.map(x => x.state), one.asks]).toEqual([['ok', 'ok', 'off'], []]);
  });
  it('금액이 우연히 같을 수 있으면 합계로 보지 않고 묻는다', () => {
    const alone = read([['성명', '기본급', '식대', '국민연금', '숙소비', '정리분'], ['노다지', 2000000, 200000, 90000, 60000, 150000]]);
    expect([alone.people[0].made.net, asked(alone)]).toEqual([1900000, [['숙소비', 'side'], ['정리분', 'side']]]);
  });
});

describe('명세서에 넣지 않은 돈 칸을 알려 주는 값', () => {
  const passed = pack => (pack.passed ?? []).map(x => [x.text, x.why, x.count]);
  it('처음 보는 이름의 칸이 대장의 합계에 들어 있지 않으면, 막지 않고 무엇을 넣지 않았는지 내준다', () => {
    const rows = [['성명', '기본급', '당직', '지급합계', '고용보험', '차용금', '공제합계', '실지급액'], ['김보기', 2299000, 300000, 2299000, 20000, 0, 20000, 2279000], ['이하늘', 2508000, 200000, 2508000, 20000, 100000, 20000, 2488000]];
    const pack = read(rows);
    expect([pack.people.map(x => x.state), pack.asks, passed(pack)]).toEqual([['ok', 'ok'], [], [['당직', 'apart', 2], ['차용금', 'apart', 1]]]);
    expect(pack.passed[0]).toEqual({ name: '|당직', text: '당직', why: 'apart', some: [{ won: 300000, name: '김보기' }, { won: 200000, name: '이하늘' }], count: 2 });
    const told = read(rows, { kinds: { '|당직': { kind: 'earn', key: 'other' }, '|차용금': { kind: 'skip', key: '' } } }); // 손님이 정한 칸은 다시 알리지 않는다
    expect([items(told.people[0].earn), told.passed]).toEqual(['기본급 2299000 + 당직 300000', undefined]);
    const alike = read([['성명', '기본급', '식대', '하늘지원', '지급합계', '소득세', '실지급액'], ['김보기', 2299000, 200000, 200000, 2499000, 20000, 2479000], ['이하늘', 2508000, 200000, 200000, 2708000, 30000, 2678000]]); // 식대와 금액이 같아도 다른 돈일 수 있다
    expect(passed(alike)).toEqual([['하늘지원', 'apart', 2]]);
    const sub = read([['성명', '급여', '세금', '4대보험', '4대보험', '실지급액'], ['', '기본급', '소득세', '국민연금', '공제액', ''], ['김보기', 2299000, 20000, 103450, 103450, 2175550], ['이하늘', 2508000, 30000, 112860, 112860, 2365140]]); // 항목 하나뿐인 묶음의 합계는 알릴 것이 없다
    expect([sub.people.map(x => x.state), passed(sub)]).toEqual([['ok', 'ok'], []]);
  });
  it('실지급액 뒤에 적은 칸은 알리고, 다른 칸을 더한 것과 참고로 적은 것은 알리지 않는다', () => {
    const after = read([['성명', '판매금액', '기본급', '고용보험', '실지급액', '경비정산', '모두 더한 돈'], ['김보기', 32000000, 2000000, 20000, 1980000, 100000, 2080000], ['이하늘', 21000000, 2100000, 21000, 2079000, 0, 2079000]]);
    expect(passed(after)).toEqual([['경비정산', 'apart', 1]]);
    const split = read([['성명', '기본급', '고용보험', '실지급액', '15일에', '말일에'], ['김보기', 2000000, 20000, 1980000, 1000000, 980000], ['이하늘', 2100000, 21000, 2079000, 1000000, 1079000]]);
    expect(split.passed).toBeUndefined();
  });
  it('기본급 옆에 적은 약정 월급은 넣지 않고, 정해 둔 한 달 금액으로 보았다고 알린다', () => {
    ['월급', '약정월급'].forEach((name) => {
      const pack = read([['성명', name, '근무일수', '기본급', '식대', '지급합계'], ['김보기', 2600000, 15, 1300000, 100000, 1400000], ['이하늘', 2300000, 31, 2300000, 200000, 2500000]]);
      expect([items(pack.people[0].earn), pack.asks, passed(pack)]).toEqual(['기본급 1300000 + 식대 100000', [], [[name, 'agreed', 2]]]);
    });
  });
  it('오른쪽에 셈해 둔 연장수당은 한 번만 넣고 묻지 않는다', () => {
    const rows = sums => [['성명', '기본급', '연장수당', ...(sums ? ['지급합계'] : []), '고용보험', '', '연장시간', '통상시급', '연장수당'], ...[['김보기', 2000000, 90000, 5, 12000], ['이하늘', 2100000, 0, 0, 12600], ['박구름', 2200000, 198000, 10, 13200]].map(([name, base, over, n, rate]) => [name, base, over, ...(sums ? [base + over] : []), 20000, '', n, rate, over])];
    [true, false].forEach((sums) => {
      const pack = read(rows(sums));
      expect([pack.people.map(x => [x.made.gross, x.work.map(y => y.n)]), pack.asks]).toEqual([[[2090000, [5]], [2100000, []], [2398000, [10]]], []]);
    });
  });
});

describe('시간으로 셈하는 항목의 이름', () => {
  it('처음 보는 이름 아래에 그 이름의 시간 칸이 있으면 묶음이 아니라 항목으로 읽는다', () => {
    ['시간제 급여', '파트타임 급여', '수업 급여'].forEach((name) => {
      const rows = [['성명', '기본급', '휴일근로수당', '지급합계', '실지급액'], ['사번', name, '식대', '', ''], ['', `${name} 시간`, '휴일근로수당 시간', '', '']];
      const pack = read([...rows, ['최나무', 0, 132000, 968000, 968000], ['A-01', 836000, 0, '', ''], ['', 76, 8, '', ''], ['정바다', 0, 0, 736000, 736000], ['A-02', 736000, 0, '', ''], ['', 64, '', '', '']]);
      expect([name, pack.people.map(x => [items(x.earn), x.state])]).toEqual([name, [[`휴일근로수당 132000 + ${name} 836000`, 'ok'], [`${name} 736000`, 'ok']]]);
    });
  });
});

describe('성과 이름을 나누어 적은 대장', () => {
  const PAY = ['기본급', '식대', '국민연금', '실지급액'];
  const pay = [2000000, 200000, 90000, 2110000];
  const names = (head, ...people) => read([[...head, ...PAY], ...people.map(x => [...x, ...pay]), ['합계', '', ...pay.map(n => n * people.length)]]).people.map(x => x.name);
  it('성과 이름이 다른 칸이면 이어 붙이고, 성이 계씨인 분을 합계 줄로 보지 않는다', () => {
    expect(names(['성', '이름'], ['서', '노을'], ['계', '명희'], ['남궁', '별'], ['이', '이슬'])).toEqual(['서노을', '계명희', '남궁별', '이이슬']);
    expect(names(['이름', '성'], ['노을', '서'], ['새봄', '강'])).toEqual(['서노을', '강새봄']);
    expect(names(['성명', ''], ['서', '노을'], ['강', '새봄'])).toEqual(['서노을', '강새봄']); // 제목은 하나인데 두 칸에 나누어 적은 것
  });
  it('영문 이름은 적힌 차례대로 띄어 쓴다', () => {
    expect(names(['Last Name', 'First Name'], ['NGUYEN', 'VAN A'], ['KIM', 'BOGI'])).toEqual(['NGUYEN VAN A', 'KIM BOGI']);
  });
  it('이름 칸에 성까지 적혀 있거나 성 칸이 아니면 붙이지 않는다', () => {
    expect(names(['성', '이름'], ['서', '서노을'], ['강', '강별'], ['이', '이하늘'])).toEqual(['서노을', '강별', '이하늘']);
    expect(names(['성명', '성별'], ['서노을', '여'], ['강새봄', '남'])).toEqual(['서노을', '강새봄']);
    expect(names(['성명', ''], ['서노을', '대리'], ['강새봄', '사원'])).toEqual(['서노을', '강새봄']);
  });
  it('다른 시트의 근태표에 나누어 적은 이름도 찾는다', () => {
    const [pack] = packs([sheet([TITLE, ['성명', ...PAY], ['서노을', ...pay], ['강새봄', ...pay]]), sheet([['성', '이름', '근무일수', '연장시간'], ['강', '새봄', 21, 4], ['서', '노을', 20, 3]], { name: '근태' })]);
    expect(pack.people.map(x => [x.name, x.work.map(y => y.n)])).toEqual([['서노을', [20, 3]], ['강새봄', [21, 4]]]);
  });
});

describe('이름이 같은 항목', () => {
  const slip = (pack, i = 0) => slipOf(pack.people[i], {}, itemsOf(pack.people));
  it('윗제목으로 가르고, 저마다 제 시간으로 셈한다', () => {
    const pay = [['김보기', 12000, 16, 288000, 4, 96000, 2800000, 3184000], ['이하늘', 11000, 10, 165000, '', '', 2500000, 2665000], ['박구름', 11500, 8, 138000, 2, 46000, 2600000, 2784000]];
    const one = slip(read([['성명', '통상시급', '평일', '평일', '휴일', '휴일', '기본급', '실지급액'], ['', '', '연장시간', '연장수당', '연장시간', '연장수당', '', ''], ...pay]));
    expect(one.earn).toEqual([['평일 연장수당', 288000], ['휴일 연장수당', 96000], ['기본급', 2800000]]);
    expect(one.work).toEqual(['평일 연장 16시간', '휴일 연장 4시간', '통상시급 12,000원']);
    expect(one.ways).toEqual([['평일 연장수당', '16시간 × 12,000원 × 1.5', 288000], ['휴일 연장수당', '4시간 × 12,000원 × 2', 96000]]);
    // 시간이 다른 시트의 근태표에 있을 때
    const [two] = packs([sheet([TITLE, ['성명', '통상시급', '평일', '휴일', '기본급', '실지급액'], ['', '', '연장수당', '연장수당', '', ''], ...pay.map(x => [0, 1, 3, 5, 6, 7].map(i => x[i]))]), sheet([['성명', '평일', '휴일'], ['', '연장시간', '연장시간'], ...pay.map(x => [0, 2, 4].map(i => x[i]))], { name: '근태' })]);
    expect(slip(two).ways).toEqual(one.ways);
  });
  it('윗제목도 같으면 번호를 붙이고, 지급과 공제는 따로 센다', () => {
    const pack = read([['성명', '지급내역', '지급내역', '지급내역', '공제내역', '공제내역', '실지급액'], ['', '기본급', '기타', '기타', '기타', '소득세', ''], ['김보기', 2000000, 50000, 30000, 10000, 35000, 2035000], ['이하늘', 1900000, 40000, 20000, 10000, 30000, 1920000]]);
    expect(pack.people.map(say)).toEqual(['김보기: 기본급 2000000 + 기타 50000 + 기타(2) 30000 - 기타 10000 + 소득세 35000 = 2035000 ok', '이하늘: 기본급 1900000 + 기타 40000 + 기타(2) 20000 - 기타 10000 + 소득세 30000 = 1920000 ok']);
    const care = read([['성명', '지급', '4대보험', '4대보험', '보험료 정산', '실지급액'], ['', '기본급', '국민연금', '건강보험', '건강보험', ''], ['김보기', 2000000, 95000, 71900, -12000, 1845100], ['이하늘', 1900000, 90250, 68300, 9500, 1731950]]);
    expect(items(care.people[0].cut)).toBe('국민연금 95000 + 건강보험 71900 + 보험료 정산 건강보험 -12000');
  });
});

describe('급여와 상여라는 큰 제목', () => {
  // [큰 제목, 제목, 사람마다의 금액]
  const pay = [2400000, 2500000, 2600000];
  const bonus = [500000, 0, 700000];
  const [tax, more] = [[32000, 35000, 43000], [35000, 0, 49000]];
  const four = [226000, 235000, 245000];
  const off = pay.map((_, i) => tax[i] + four[i]);
  const minus = (a, ...b) => a.map((x, i) => b.reduce((n, y) => n - y[i], x));
  const net = minus(pay, off, more, bonus.map(x => -x));
  const NET = ['', '실지급액', net];
  const table = (...cols) => read([['성명', ...cols.map(x => x[0])], ['', ...cols.map(x => x[1])], ...['김보기', '이하늘', '박구름'].map((name, i) => [name, ...cols.map(x => x[2][i])]), ['합계', ...cols.map(x => x[2].reduce((a, b) => a + b))]]);
  const items1 = [['급여', '지급액', pay], ['급여', '4대보험', four], ['급여', '소득세', tax]];
  const items2 = [['상여', '지급액', bonus], ['상여', '소득세', more]];
  const own1 = [['급여', '지급액', pay], ['급여', '공제액', off], ['급여', '실지급액', minus(pay, off)]];
  const own2 = [['상여', '지급액', bonus], ['상여', '공제액', more], ['상여', '실지급액', minus(bonus, more)]];
  const rename = (cols, name) => cols.map(x => [name, x[1], x[2]]);
  it('둘의 지급액을 급여와 상여라는 항목으로 적고, 세금은 저마다 적는다', () => {
    const all = '김보기: 급여 2400000 + 상여 500000 - 4대보험 226000 + 급여 소득세 32000 + 상여 소득세 35000 = 2607000';
    expect(say(table(...items1, ...items2, NET).people[0])).toBe(`${all} ok`);
    expect(table(...items1, ...items2, NET).people.map(x => x.name)).toEqual(['김보기', '이하늘', '박구름']);
    expect(say(table(...items1, ...items2, ['합계', '지급합계', minus(pay, bonus.map(x => -x))], ['합계', '공제합계', minus(off, more.map(x => -x))], ['합계', '실지급액', net]).people[0])).toBe(`${all} ok`);
    expect(say(table(...items1, ...items2).people[0])).toBe(`${all} bare`); // 둘을 더한 합계가 대장에 없다
    expect(say(table(...items1, ['급여', '공제계', off], ['급여', '실지급액', minus(pay, off)], ...items2, ['상여', '공제계', more], ['상여', '실지급액', minus(bonus, more)], ['', '총 실지급액', net]).people[0])).toBe(`${all} ok`);
  });
  it('묶음마다 합계만 적었으면 공제액에도 큰 제목을 붙인다', () => {
    const pack = table(...own1, ...own2, NET);
    expect(pack.people.map(say)).toEqual(['김보기: 급여 2400000 + 상여 500000 - 급여 공제액 258000 + 상여 공제액 35000 = 2607000 ok', '이하늘: 급여 2500000 - 급여 공제액 270000 = 2230000 ok', '박구름: 급여 2600000 + 상여 700000 - 급여 공제액 288000 + 상여 공제액 49000 = 2963000 ok']);
    expect(pack.passed).toBeUndefined();
  });
  it('무엇을 나눈 것인지 모르면 하나만 적고, 넣지 않은 묶음을 알린다', () => {
    const pack = table(...rename(own1, '변경 전'), ...rename(own2, '변경 후'));
    expect(pack.people[0].made.net).toBe(2142000);
    expect(pack.passed.map(x => [x.why, x.some[0].won, x.count])).toEqual([['second', 500000, 2], ['second', 35000, 2]]);
  });
  it('상여가 빈 분이 앞에 있어도, 아래 분의 금액을 이어 붙이지 않는다', () => {
    [['월급여', '상여금'], ['12월 급여', '12월 상여'], ['급여', '연차수당']].forEach(([a, b]) => {
      const pack = read([['성명', a, a, a, b, b, b], ['', '지급액', '공제액', '실지급액', '지급액', '공제액', '실지급액'], ['김보기', 2400000, 261930, 2138070, '', '', ''], ['이하늘', 2500000, 274910, 2225090, '', '', ''], ['박구름', 2600000, 292860, 2307140, 700000, 53900, 646100]]);
      expect(pack.people.map(x => [x.name, x.made.net])).toEqual([['김보기', 2138070], ['이하늘', 2225090], ['박구름', 2953240]]);
    });
  });
  it('상여에서 뗀 4대보험은 상여의 공제로 적고, 실지급액 뒤에 따로 적은 회사 부담금은 떼지 않는다', () => {
    const [first, second] = [[108000, 112500, 117000], [22500, 0, 31500]];
    const mine = [['급여', '지급합계', pay], ['급여', '국민연금', first], ['급여', '공제액', first], ['급여', '실지급액', minus(pay, first)]];
    const both = table(...mine, ['상여', '지급합계', bonus], ['상여', '국민연금', second], ['상여', '공제액', second], ['상여', '실지급액', minus(bonus, second)], ['', '차인지급액', minus(pay, first, second, bonus.map(x => -x))]);
    expect(both.people.map(say)).toEqual(['김보기: 급여 2400000 + 상여 500000 - 급여 국민연금 108000 + 상여 국민연금 22500 = 2769500 ok', '이하늘: 급여 2500000 - 급여 국민연금 112500 = 2387500 ok', '박구름: 급여 2600000 + 상여 700000 - 급여 국민연금 117000 + 상여 국민연금 31500 = 3151500 ok']);
    const firm = table(['', '기본급', pay], ['', '국민연금', first], ['', '실지급액', minus(pay, first)], ['회사 부담', '국민연금', first], ['회사 부담', '퇴직금', [200000, 208330, 216670]]);
    expect(say(firm.people[0])).toBe('김보기: 기본급 2400000 - 국민연금 108000 = 2292000 ok');
  });
  it('급여 아래에는 항목만, 상여 아래에는 지급액만 적었어도 둘 다 적는다', () => {
    const food = [200000, 200000, 200000];
    expect(say(table(['급여', '기본급', pay], ['급여', '식대', food], ['급여', '소득세', tax], ['상여', '지급합계', bonus], ['상여', '소득세', more]).people[0])).toBe('김보기: 기본급 2400000 + 식대 200000 + 상여 500000 - 급여 소득세 32000 + 상여 소득세 35000 = 3033000 bare');
    // 상여금 아래에 상여금과 지급액을 함께 적은 것은 하나다
    expect(say(table(['급여', '기본급', pay], ['급여', '식대', food], ['급여', '지급액', pay.map(x => x + 200000)], ['상여금', '상여금', bonus], ['상여금', '지급액', bonus], ['공제', '소득세', tax]).people[0])).toBe('김보기: 기본급 2400000 + 식대 200000 + 상여금 500000 - 소득세 32000 = 3068000 bare');
    const three = [['임금', '급여', '기본급', pay], ['임금', '급여', '식대', food], ['임금', '급여', '지급액', pay.map(x => x + 200000)], ['임금', '상여금', '상여금', bonus], ['임금', '상여금', '지급액', bonus], ['공제', '공제내역', '3.3%', tax]];
    const deep = read([0, 1, 2].map(k => [k ? '' : '성명', ...three.map(x => x[k])]).concat(['김보기', '이하늘', '박구름'].map((name, i) => [name, ...three.map(x => x[3][i])])));
    expect(say(deep.people[0])).toBe('김보기: 기본급 2400000 + 식대 200000 + 상여금 500000 - 3.3% 32000 = 3068000 bare');
  });
  it('위아래 두 줄로 적은 대장에서는 야간수당 아래에 공제 합계가 있어도 묶음이 아니라 항목이다', () => {
    const pack = read([['번호', '성명', '급여', '야간수당', ''], ['', '', '국민연금', '공제계', '실지급액'], [1, '김보기', 1650000, '', ''], ['', '', 74250, 74250, 1575750], [2, '이하늘', 2210000, 145000, ''], ['', '', 99450, 99450, 2255550]]);
    expect(pack.people.map(say)).toEqual(['김보기: 급여 1650000 - 국민연금 74250 = 1575750 ok', '이하늘: 급여 2210000 + 야간수당 145000 - 국민연금 99450 = 2255550 ok']);
  });
  it('세 벌의 급여를 가르지 못했을 때, 다른 벌의 실지급액을 떼는 돈으로 넣어서 숫자를 맞추지 않는다', () => {
    const all = [[304540, 225880, 217850], [309840, 230040, 211200], [302580, 224760, 211260]].flatMap(cut => [['급여', pay], ['공제', cut], ['실지급액', minus(pay, cut)]]);
    const pack = read([['성명', ...'가가가나나나다다다'], ['', ...all.map(x => x[0])], ...['김보기', '이하늘', '박구름'].map((name, i) => [name, ...all.map(x => x[1][i])])]);
    expect(pack.people.map(x => x.state)).toEqual(['off', 'off', 'off']);
    expect(pack.people.flatMap(x => x.cut.map(y => y.label)).filter(x => !x.startsWith('공제'))).toEqual([]);
  });
});

describe('큰 제목마다 칸이 하나뿐인 작은 대장', () => {
  const who = [['김보기', 2400000, 32000, 2368000], ['이하늘', 2500000, 35000, 2465000], ['박구름', 2600000, 43000, 2557000]];
  const all = ['김보기: 기본급 2400000 - 소득세 32000 = 2368000', '이하늘: 기본급 2500000 - 소득세 35000 = 2465000', '박구름: 기본급 2600000 - 소득세 43000 = 2557000'];
  it('두 줄짜리 대장으로 보아 아래 분의 금액을 위 분에게 적지 않는다', () => {
    expect(read([['성명', '급여', '공제'], ['', '기본급', '소득세'], ...who.map(x => x.slice(0, 3))]).people.map(say)).toEqual(all.map(x => `${x} bare`));
    expect(read([['성명', '급여', '공제', '실지급액'], ['성명', '기본급', '소득세', '실지급액'], ...who]).people.map(say)).toEqual(all.map(x => `${x} ok`));
    expect(read([['성명', '급여', '공제', '실지급액'], ['', '기본급', '소득세', ''], ...who.slice(0, 2)]).people.map(say)).toEqual(all.slice(0, 2).map(x => `${x} ok`));
  });
  it('이름 아래가 비었거나 직급이 적혀 있으면 두 줄짜리로 읽는다', () => {
    ['', '대리'].forEach((under) => {
      const pack = read([['성명', '기본급', '소득세'], ['', '식대', '지방소득세'], ...who.flatMap(([name, won, tax]) => [[name, won, tax], [under, 200000, tax / 10]])]);
      expect(pack.people.map(say)).toEqual(who.map(([name, won, tax]) => `${name}: 기본급 ${won} + 식대 200000 - 소득세 ${tax} + 지방소득세 ${tax / 10} = ${won + 200000 - tax * 1.1} bare`));
    });
  });
});

describe('묶음마다 적은 소계', () => {
  const [pay, food] = [[2400000, 2500000, 2600000], [200000, 200000, 200000]];
  const [pension, health, tax, local] = [[108000, 112500, 117000], [85080, 88620, 92170], [32000, 35000, 43000], [3200, 3500, 4300]];
  const add = (...lists) => lists[0].map((_, i) => lists.reduce((n, x) => n + x[i], 0));
  const table = (...cols) => read([['성명', ...cols.map(x => x[0])], ['', ...cols.map(x => x[1])], ...['김보기', '이하늘', '박구름'].map((name, i) => [name, ...cols.map(x => x[2][i])])]);
  const four = [['4대보험', '국민연금', pension], ['4대보험', '건강보험', health], ['4대보험', '합계', add(pension, health)]];
  const taxes = [['세금', '소득세', tax], ['세금', '지방소득세', local], ['세금', '합계', add(tax, local)]];
  it('4대보험과 세금의 합계를 대장의 합계로 보거나 돌려준 돈으로 넣지 않는다', () => {
    const all = '김보기: 기본급 2400000 + 식대 200000 - 국민연금 108000 + 건강보험 85080 + 소득세 32000 + 지방소득세 3200 = 2371720';
    const [earn, cuts] = [[['급여', '기본급', pay], ['급여', '식대', food]], add(pension, health, tax, local)];
    [[], [['', '지급합계', add(pay, food)], ['', '공제합계', cuts]], [['', '실지급액', add(pay, food, cuts.map(x => -x))]]].forEach((ends) => {
      const pack = table(...earn, ...four, ...taxes, ...ends);
      expect([say(pack.people[0]), asked(pack)]).toEqual([`${all} ${ends.length ? 'ok' : 'bare'}`, []]);
    });
  });
  it('실지급액 칸이 없는 대장에서 두 번 적은 지급합계를 실지급액으로 보아 공제를 지우지 않는다', () => {
    const pack = table(['급여내역', '기본급', pay], ['급여내역', '식대', food], ['급여내역', '지급액', add(pay, food)], ['', '합계', add(pay, food)], ['공제', '국민연금', pension], ['공제', '소득세', tax], ['공제', '공제계', add(pension, tax)], ['', '공제합계', add(pension, tax)]);
    expect(pack.people.map(x => [x.made.net, x.cut.length, x.state])).toEqual([[2460000, 2, 'ok'], [2552500, 2, 'ok'], [2640000, 2, 'ok']]);
  });
  it('큰 제목 없이 소계를 여러 번 적었어도, 앞의 몇 항목만 더한 것이면 대장의 합계로 보지 않는다', () => {
    const flat = (...cols) => read([['성명', ...cols.map(x => x[0])], ...['김보기', '이하늘', '박구름'].map((name, i) => [name, ...cols.map(x => x[1][i])])]);
    const [over, club] = [[120000, 0, 60000], [10000, 0, 10000]];
    const earn = [['기본급', pay], ['식대', food], ['소계', add(pay, food)], ['연장수당', over], ['소계', over]];
    const cut = [['국민연금', pension], ['건강보험', health], ['소계', add(pension, health)], ['소득세', tax], ['소계', tax]];
    const all = '김보기: 기본급 2400000 + 식대 200000 + 연장수당 120000 - 국민연금 108000 + 건강보험 85080 + 소득세 32000 = 2494920';
    const bare = flat(...earn, ...cut);
    expect([say(bare.people[0]), asked(bare)]).toEqual([`${all} bare`, []]);
    // 공제합계를 두 번 적거나, 몇 항목만 더한 '계' 가 그 앞에 있다
    const [gross, off] = [['지급합계', add(pay, food)], add(pension, tax)];
    const twice = flat(['기본급', pay], ['식대', food], gross, ['국민연금', pension], ['소득세', tax], ['계', off], ['공제합계', off]);
    expect(twice.people.map(x => [x.made.net, x.state])).toEqual([[2460000, 'ok'], [2552500, 'ok'], [2640000, 'ok']]);
    const some = flat(['기본급', pay], ['식대', food], gross, ['국민연금', pension], ['소득세', tax], ['계', off], ['상조회비', club], ['공제합계', add(off, club)]);
    expect([some.people.map(x => [x.made.net, x.state]), asked(some)]).toEqual([[[2450000, 'ok'], [2552500, 'ok'], [2630000, 'ok']], []]);
  });
  it('제목이 세 줄이고 가운데 줄이 모르는 말뿐이어도, 맨 윗줄에 적은 합계로 맞춰 본다', () => {
    const club = [10000, 0, 10000];
    const rows = [['성명', '지급합계', '공제합계', '실지급액', '지급', '', '공제', '', ''], ['', '', '', '', '고정급', '변동급', '법정', '', '기타'], ['', '', '', '', '기본급', '연장수당', '소득세', '공제액', '상조회비']];
    const pack = read([...rows, ...['김보기', '이하늘', '박구름'].map((name, i) => [name, pay[i] + 120000, tax[i] + club[i], pay[i] + 120000 - tax[i] - club[i], pay[i], 120000, tax[i], tax[i], club[i]])]);
    expect(pack.people.map(say)).toEqual(['김보기: 기본급 2400000 + 연장수당 120000 - 소득세 32000 + 상조회비 10000 = 2478000 ok', '이하늘: 기본급 2500000 + 연장수당 120000 - 소득세 35000 = 2585000 ok', '박구름: 기본급 2600000 + 연장수당 120000 - 소득세 43000 + 상조회비 10000 = 2667000 ok']);
    expect(asked(pack)).toEqual([]);
  });
  it('모두를 더한 것일 수 있는 합계면, 거기에 들지 않은 항목을 넣을지 묻는다', () => {
    const pack = table(['급여', '기본급', pay], ['급여', '식대', food], ['급여', '합계', add(pay, food)], ['상여금', '상여금', [500000, 0, 0]], ['공제', '소득세', tax]);
    expect([pack.people[0].made.gross, asked(pack)]).toEqual([2600000, [['상여금', 'gone']]]);
  });
  it('기본급을 빼고 더한 금액은 지급합계가 아니다. 정해 둔 월급을 옆에 적은 것이면 더하지 않는다', () => {
    const part = table(['급여', '기본급', pay], ['비과세', '식대', food], ['비과세', '지급액', food], ['공제', '소득세', tax]);
    expect([say(part.people[0]), asked(part)]).toEqual(['김보기: 기본급 2400000 + 식대 200000 - 소득세 32000 = 2568000 bare', []]);
    const agreed = table(['계약', '월급여', add(pay, food)], ['지급', '기본급', pay], ['지급', '식대', food], ['지급', '지급합계', add(pay, food)], ['공제', '소득세', tax]);
    expect(say(agreed.people[0])).toBe('김보기: 기본급 2400000 + 식대 200000 - 소득세 32000 = 2568000 ok');
  });
});

describe('제목이 빈 칸에 손님이 지어 준 이름', () => {
  const rows = [['성명', '기본급', '연장수당', '', '지급합계', '국민연금', '', '공제합계', '실지급액'], ['김보기', 2800000, 288000, 72000, 3160000, 133000, 42000, 175000, 2985000], ['이하늘', 2500000, 90000, 36000, 2626000, 118000, 36000, 154000, 2472000]];
  const [earn, cut] = ['|', '|#2'];
  const got = (kinds) => {
    const pack = read(rows, { kinds });
    return { asks: pack.asks.map(x => [x.name, x.what]), sides: ['earn', 'cut'].map(side => pack.people[0][side].map(x => [x.label, x.key])), varies: itemsOf(pack.people).filter(x => x.varies).map(x => x.label) };
  };
  it('이름을 물은 다음, 지어 준 이름의 뜻을 쓴다', () => {
    expect(got({}).asks).toEqual([[earn, 'name'], [cut, 'name']]);
    const named = got({ [earn]: { called: '야간수당' }, [cut]: { called: '소득세' } });
    expect(named.asks).toEqual([]);
    expect(named.sides).toEqual([[['기본급', 'base'], ['연장수당', 'over'], ['야간수당', 'night']], [['국민연금', 'pension'], ['소득세', 'tax']]]);
    expect(named.varies).toEqual(['연장수당', '야간수당']); // 일한 만큼 달라지는 수당이니 계산방법도 적어야 한다
  });
  it('더 준 돈이라고 먼저 알려 준 칸도 같고, 있는 이름과 같으면 번호를 붙인다', () => {
    const { sides, varies } = got({ [earn]: { kind: 'earn', key: 'other', called: '연장수당' }, [cut]: { called: '상조회비' } });
    expect(sides).toEqual([[['기본급', 'base'], ['연장수당', 'over'], ['연장수당(2)', 'over']], [['국민연금', 'pension'], ['상조회비', 'other']]]);
    expect(varies).toEqual(['연장수당', '연장수당(2)']);
  });
  it('이름이 지급이나 공제와 어긋나면 뜻은 쓰지 않고 이름만 적는다', () => {
    expect(got({ [earn]: { called: '소득세' }, [cut]: { called: '연장수당' } }).sides).toEqual([[['기본급', 'base'], ['연장수당', 'over'], ['소득세', 'other']], [['국민연금', 'pension'], ['연장수당', 'other']]]);
  });
});
