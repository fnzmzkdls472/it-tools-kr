// @vitest-environment node
// 급여대장의 줄이 누구의 것이고, 나란히 적힌 칸이 어느 달의 것인지 알아보기
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { packsOf } from './pay.js';
import { after, before, book, load } from './stage.mjs';

const TITLE = ['별빛상사 2026년 12월 급여대장'];
const sheet = (rows, more = {}) => ({ name: '12월', state: 'visible', hidden: [], merges: [], rows, ...more });
const packs = (rows, more) => packsOf([sheet(rows, more)], { today: '2026-12-28' });
const read = (rows, more) => packs([TITLE, ...rows], more)[0];
const nets = pack => pack.people.map(x => [x.name, x.made.net, x.state]);
const asked = pack => pack.asks.map(x => [x.text, x.what]);

describe('더한 줄처럼 보이는 사람', () => {
  const HEAD = ['성명', '강사료', '소득세', '지방소득세', '공제합계', '실지급액'];
  const line = (name, won) => [name, won, won * 0.03, won * 0.003, won * 0.033, won * 0.967];
  const lessons = (name, more = []) => read([HEAD, line('김보기', 800000), line('이하늘', 1200000), line(name, 2000000), ...more]);
  it('금액이 위의 분들을 더한 것과 같아도, 부서처럼 끝나는 사람 이름은 말없이 빼지 않고 묻는다', () => {
    ['박은실', '홍길동', '김은조', '이상직', '남궁은실'].forEach((name) => {
      const pack = lessons(name);
      expect([nets(pack).pop(), asked(pack), pack.total]).toEqual([[name, 1934000, 'ok'], [[name, 'line']], undefined]);
    });
  });
  it('하는 일이나 동네를 적은 줄은 묻지 않고 더한 줄로 본다', () => {
    ['전산실', '조리조', '정규직', '방배동', '종로점', '조리부'].forEach((name) => {
      const pack = lessons(name);
      expect([nets(pack).map(x => x[0]), asked(pack), pack.total.text]).toEqual([['김보기', '이하늘'], [], name]);
    });
  });
  it('쉬어서 금액이 없는 분은 더한 것으로 세지 않는다. 그 아래에 금액이 같은 두 분이 있어도 묻지 않는다', () => {
    const pack = read([HEAD, ['최나무', '', '', '', '', ''], line('김보기', 2300000), line('이하늘', 2300000), line('박구름', 2500000)]);
    expect([pack.people.map(x => x.name), asked(pack)]).toEqual([['김보기', '이하늘', '박구름'], []]);
  });
  it('대장에 합계 줄이 있으면 묻지 않고 그것으로 가린다', () => {
    const [person, sum] = [lessons('박은실', [line('합계', 4000000)]), lessons('박은실', [line('최나무', 900000), line('합계', 2900000)])];
    expect([person, sum].map(x => [x.people.map(y => y.name), asked(x), x.total.ok])).toEqual([[['김보기', '이하늘', '박은실'], [], true], [['김보기', '이하늘', '최나무'], [], true]]);
  });
});

describe('달이 옆으로 나란한 대장', () => {
  const PEOPLE = ['김보기', '이하늘', '박구름'];
  const ITEMS = ['급여', '공제', '실지급액'];
  const cells = (p, k) => [2000000 + p * 10000 + k * 100000, 200000 + k * 1000, 1800000 + p * 10000 + k * 99000]; // 사람 p 의 k 째 달
  const add = lists => lists[0].map((_, i) => lists.reduce((sum, x) => sum + x[i], 0));
  const spread = x => [x, '', ''];
  // 달마다 급여, 공제, 실지급액. tail: 끝에 붙인 '합계' 묶음의 이름
  const rowsOf = (months, tail) => {
    const own = p => [...months.map((_, k) => cells(p, k)), ...(tail ? [add(months.map((_, k) => cells(p, k)))] : [])].flat();
    const people = PEOPLE.map((name, p) => [name, ...own(p)]);
    return [['별빛상사 급여대장'], ['성명', ...[...months, ...(tail ? [tail] : [])].flatMap(spread)], ['', ...[...months, ...(tail ? [tail] : [])].flatMap(() => ITEMS)], ...people, ['합계', ...add(people.map(x => x.slice(1)))]];
  };
  const all = (rows, more, today = '2026-12-28') => packsOf([sheet(rows, { name: '급여', ...more })], { today }).map(x => [x.month, x.people.map(y => y.made.net), x.asks.length, x.passed?.length ?? 0]);
  const truth = months => months.map((month, k) => [month, PEOPLE.map((_, p) => cells(p, k)[2]), 0, 0]).reverse();
  const MONTHS = ['2026-10', '2026-11', '2026-12'];

  it('달을 어떻게 적었든 달마다 한 벌씩 나눈다', () => {
    [
      ['10월', '11월', '12월'], ['10월 지급내역', '11월 지급내역', '12월 지급내역'], ['10월분 급여', '11월분 급여', '12월분 급여'], ['10월 귀속분', '11월 귀속분', '12월 귀속분'],
      ['2026-10-01', '2026-11-01', '2026-12-01'], ['2026-10-31', '2026-11-30', '2026-12-31'], ['2026.10', '2026.11', '2026.12'], [2026.1, 2026.11, 2026.12], ['2026-10', '2026-11', '2026-12'], [202610, 202611, 202612], ['\'26.10월', '\'26.11월', '\'26.12월'], [10, 11, 12],
    ].forEach(months => expect([months, all(rowsOf(months))]).toEqual([months, truth(MONTHS)]));
  });
  it('성명만 위아래로 합치고 달은 첫 칸에만 적은 대장도 나눈다', () => {
    expect(all(rowsOf(['10월', '11월', '12월']), { merges: [[1, 0, 2, 0]] })).toEqual(truth(MONTHS));
  });
  it('끝에 더하거나 고르게 나눈 묶음이 있으면 그 묶음은 넣지 않는다', () => {
    ['합계', '총계', '평균', '4분기 계', '3개월 합계', '누계', '연간 누계'].forEach(tail => expect([tail, all(rowsOf(['10월', '11월', '12월'], tail))]).toEqual([tail, truth(MONTHS)]));
  });
  it('항목 아래에 달을 적거나 한 칸에 달과 항목을 함께 적어도 나눈다', () => {
    const [title, , , ...lines] = rowsOf(['10월', '11월', '12월']);
    const turned = lines.map(([name, ...x]) => [name, ...ITEMS.flatMap((_, i) => MONTHS.map((__, k) => x[k * 3 + i]))]);
    [['10월', '11월', '12월'], ['2026-10-01', '2026-11-01', '2026-12-01']].forEach(months => expect(all([title, ['성명', ...ITEMS.flatMap(spread)], ['', ...ITEMS.flatMap(() => months)], ...turned])).toEqual(truth(MONTHS)));
    expect(all([title, ['성명', ...['10월', '11월', '12월'].flatMap(x => ITEMS.map(y => `${x} ${y}`))], ...lines])).toEqual(truth(MONTHS));
  });
  it('해가 바뀌는 달은 앞뒤의 달을 보고 해를 정한다', () => {
    const over = ['2026-11', '2026-12', '2027-01'];
    const named = title => [[title], ...rowsOf(['11월', '12월', '1월']).slice(1)];
    ['별빛상사 급여대장', '별빛상사 2027년 1월 급여대장', '2026년 11월 ~ 2027년 1월 급여', '2027년 급여대장', '2026년 급여대장'].forEach(title => expect([title, all(named(title), {}, '2027-01-28')]).toEqual([title, truth(over)]));
    expect(all(rowsOf(['2026년 11월', '12월', '1월']), {}, '2028-05-10')).toEqual(truth(over));
    expect(all(rowsOf(['2025년 12월', '2026년 12월']))).toEqual(truth(['2025-12', '2026-12']));
  });
  it('합계 줄은 그달의 것하고만 견준다', () => {
    const rows = rowsOf(['11월', '12월']);
    rows[rows.length - 1][3] += 50000; // 11월의 실지급액 합계만 틀리게 적은 대장
    expect(packsOf([sheet(rows, { name: '급여' })], { today: '2026-12-28' }).map(x => [x.month, x.total.ok, x.total.count])).toEqual([['2026-12', true, 1], ['2026-11', false, undefined]]);
  });
  it('실지급액이 있는 달과 없는 달이 섞여 있으면 있는 달만 읽는다', () => {
    const rows = [['별빛상사 급여대장'], ['성명', '11월', '12월', '', ''], ['', '급여', '급여', '공제', '실지급액'], ['김보기', 2100000, 2200000, 120000, 2080000], ['이하늘', 1600000, 1700000, 70000, 1630000]];
    expect(all(rows)).toEqual([['2026-12', [2080000, 1630000], 0, 0]]);
  });
  it('달마다의 실지급액 없이 끝에 모두를 더한 합계만 있어도 여러 달을 한 달로 합치지 않는다', () => {
    const rows = [['별빛상사 급여대장'], ['성명', '11월', '', '12월', '', '합계', '', ''], ['', '급여', '공제', '급여', '공제', '지급총액', '공제총액', '실수령액'], ['김보기', 2100000, 100000, 2200000, 120000, 4300000, 220000, 4080000], ['이하늘', 1600000, 50000, 1700000, 70000, 3300000, 120000, 3180000]];
    expect(all(rows)).toEqual([['2026-12', [2080000, 1630000], 0, 0], ['2026-11', [2000000, 1550000], 0, 0]]);
  });
  it('그달에 받은 분이 한 분뿐이어도 달 묶음 아래의 지급액을 실지급액으로 읽는다', () => {
    const rows = [['별빛학원 강사료'], ['번호', '성명', '11월분 급여', '', '', '12월분 급여', '', ''], ['', '', '강사료', '3.3%', '지급액', '강사료', '3.3%', '지급액'], [1, '김보기', 1000000, 33000, 967000, '', '', ''], [2, '이하늘', 1200000, 39600, 1160400, 1500000, 49500, 1450500]];
    expect(packsOf([sheet(rows, { name: '급여' })], { today: '2026-12-28' }).map(x => [x.month, nets(x)])).toEqual([['2026-12', [['이하늘', 1450500, 'ok']]], ['2026-11', [['김보기', 967000, 'ok'], ['이하늘', 1160400, 'ok']]]]);
  });
  it('이름 옆에 달마다의 금액 하나씩만 적은 모음은 급여대장이 아니다', () => {
    [['11월', '12월'], ['10월', '11월', '12월']].forEach(months => expect(all([['별빛상사'], ['성명', ...months, '합계'], ...PEOPLE.map((x, p) => [x, ...months.map((_, k) => cells(p, k)[0]), months.reduce((sum, _, k) => sum + cells(p, k)[0], 0)])])).toEqual([]));
  });
});

describe('달 이름이 섞여 있지만 한 달 명세서인 대장', () => {
  const HEAD = ['성명', '기본급', '식대', '연장수당', '야간수당', '국민연금', '실지급액'];
  const LINES = [['김보기', 2600000, 200000, 80000, 30000, 117000, 2793000], ['이하늘', 2300000, 200000, 60000, 0, 103500, 2456500], ['박구름', 2200000, 200000, 0, 0, 99000, 2301000]];
  const items = x => x.earn.map(y => [y.label, y.won]);
  it('수당을 한 달 늦게 주는 대장은 다 더해 실지급액이 맞으니 나누지 않는다', () => {
    [['12월', '11월'], ['12월분', '11월분'], ['당월', '전월'], ['2026년 12월', '2026년 11월 근무분'], ['당월', '11월']].forEach(([now, past]) => {
      const list = packsOf([sheet([['별빛상사 급여대장'], ['', now, '', past, '', '', ''], HEAD, ...LINES], { name: '급여' })], { today: '2026-12-28' });
      expect([now, list.map(x => [x.month, nets(x), x.asks.length])]).toEqual([now, [[/\d/.test(now) ? '2026-12' : '', LINES.map(x => [x[0], x[6], 'ok']), 0]]]);
      expect(items(list[0].people[0])).toEqual([['기본급', 2600000], ['식대', 200000], ['연장수당', 80000], ['야간수당', 30000]]);
    });
  });
  it('두 달에 다 있는 수당은 어느 달의 것인지 붙여 적는다', () => {
    const [pack] = packs([TITLE, ['', '12월', '', '11월', '', ''], ['성명', '기본급', '연장수당', '연장수당', '국민연금', '실지급액'], ['김보기', 2600000, 80000, 30000, 117000, 2593000], ['이하늘', 2300000, 0, 60000, 103500, 2256500]]);
    expect([items(pack.people[0]), pack.people.map(x => x.state)]).toEqual([[['기본급', 2600000], ['12월 연장수당', 80000], ['11월 연장수당', 30000]], ['ok', 'ok']]);
  });
  it('두 달치 보험료를 정산한 칸이 있다고 나누지 않는다', () => {
    const rows = [TITLE, ['성명', '기본급', '3월 건강보험정산', '4월 건강보험정산', '국민연금', '실지급액'], ['김보기', 2600000, 12000, 8000, 117000, 2463000], ['이하늘', 2300000, 9000, 3000, 103500, 2184500]];
    const taken = list => list.map(x => [x.month, x.people[0].cut.map(y => [y.label, y.won])]);
    const cut = [['3월 건강보험정산', 12000], ['4월 건강보험정산', 8000], ['국민연금', 117000]];
    expect([rows, rows.map((x, i) => i ? x.slice(0, 5) : x)].map(x => taken(packs(x)))).toEqual([[['2026-12', cut]], [['2026-12', cut]]]); // 실지급액 칸이 없는 대장도 같다
  });
  it('견주려고 적은 지난달 금액은 넣지 않는다', () => {
    [['11월', '12월'], ['전월', '당월'], ['11월', '당월']].forEach(([past, now]) => {
      const list = packs([TITLE, ['', past, '', now, '', '', ''], ['성명', '기본급', '식대', '기본급', '식대', '국민연금', '실지급액'], ['김보기', 2500000, 200000, 2600000, 200000, 117000, 2683000], ['이하늘', 2300000, 150000, 2300000, 200000, 103500, 2396500]]);
      expect([past, list.map(x => [x.month, nets(x), x.asks.length])]).toEqual([past, [['2026-12', [['김보기', 2683000, 'ok'], ['이하늘', 2396500, 'ok']], 0]]]);
    });
  });
});

describe('한 분이 여러 줄인 대장', () => {
  const HEAD = ['성명', '구분', '기본급', '연장수당', '지급합계', '국민연금', '공제합계', '실지급액'];
  const line = (name, kind, base, over = 0) => [name, kind, base, over, base + over, base * 0.045, base * 0.045, base * 0.955 + over];
  const sum = (name, kind, lines) => [name, kind, ...lines[0].slice(2).map((_, i) => lines.reduce((n, x) => n + x[i + 2], 0))];
  const three = make => ['김보기', '이하늘', '박구름'].flatMap((name, i) => make(name, 2400000 + i * 100000));
  const full = pack => pack.people.map(x => [x.name, x.state, x.earn.map(y => [y.label, y.won]), x.made.net]);

  it('전월과 당월과 증감을 적은 대장은 당월 줄만 읽고, 그렇게 읽었다고 알린다', () => {
    const rows = again => three((name, base) => [line(name, '전월', base, 90000), line(again ? name : '', '당월', base + 100000), sum(again ? name : '', '증감', [line('', '', 100000, -90000)])]);
    [false, true].forEach((again) => {
      const pack = read([HEAD, ...rows(again)]);
      expect([nets(pack), pack.oneLine, asked(pack), pack.loose]).toEqual([[['김보기', 2387500, 'ok'], ['이하늘', 2483000, 'ok'], ['박구름', 2578500, 'ok']], '당월', [], []]);
    });
  });
  it('달마다 한 줄씩 적은 대장은 달마다 한 벌이고, 이름은 첫 줄에만 있어도 된다', () => {
    const rows = again => three((name, base) => [line(name, '11월', base, 90000), line(again ? name : '', '12월', base + 100000)]);
    [false, true].forEach((again) => {
      const [now, past] = packsOf([sheet([['별빛상사 급여대장'], HEAD, ...rows(again)], { name: '급여' })], { today: '2026-12-28' });
      expect([now.month, nets(now).map(x => x[1]), past.month, nets(past).map(x => x[1])]).toEqual(['2026-12', [2387500, 2483000, 2578500], '2026-11', [2382000, 2477500, 2573000]]);
    });
  });
  it('급여와 상여와 계를 적은 대장은 더해서 한 장으로 하고, 상여를 기본급이라고 적지 않는다', () => {
    const pack = read([HEAD, ...three((name, base) => {
      const lines = [line(name, '급여', base, 50000), line('', '상여', 1000000)];
      return [...lines, sum('', '계', lines)];
    })]);
    expect([full(pack)[0], pack.people.length, asked(pack), pack.strip]).toEqual([['김보기', 'ok', [['기본급', 2400000], ['상여', 1000000], ['연장수당', 50000]], 3297000], 3, [], { labels: ['급여', '상여'], isSure: true, label: '' }]);
  });
  it('계가 없으면 한 번에 준 것인지 따로 준 것인지 묻고, 고른 줄만 읽는다', () => {
    const rows = [TITLE, HEAD, ...three((name, base) => [line(name, '급여', base, 50000), line('', '상여', 1000000)])];
    const pick = strip => packsOf([sheet(rows)], { today: '2026-12-28', lines: strip ? { strip } : {} })[0];
    const seen = pack => [asked(pack).map(x => x[1]), pack.bonus, pack.people.length, full(pack)[0][2], pack.people[0].made.net];
    const added = [['기본급', 2400000], ['상여', 1000000], ['연장수당', 50000]];
    expect([undefined, 'all', '?', '급여', '상여'].map(x => seen(pick(x)))).toEqual([
      [['strip'], false, 3, added, 3297000],
      [[], false, 3, added, 3297000],
      [['strip'], false, 3, added, 3297000],
      [[], false, 3, [['기본급', 2400000], ['연장수당', 50000]], 2342000],
      [[], true, 3, [['상여', 1000000]], 955000],
    ]);
  });
  it('두 번에 나누어 준 것도 더한다. 계와 맞지 않는 분은 빼 두고 까닭을 말한다', () => {
    const rows = three((name, base) => {
      const lines = [line(name, '1차(15일)', base / 2), line('', '2차(말일)', base / 2, 70000)];
      return [...lines, sum('', '소계', lines)];
    });
    expect(nets(read([HEAD, ...rows]))).toEqual([['김보기', 2362000, 'ok'], ['이하늘', 2457500, 'ok'], ['박구름', 2553000, 'ok']]);
    rows[5][2] += 10000;
    const [first, second] = read([HEAD, ...rows]).people;
    expect([first.state, second.state, second.off[0]]).toEqual(['ok', 'off', { what: 'split', label: '소계', text: '기본급', there: 2510000, here: 2500000 }]);
  });
  it('맨 아래의 합계를 마지막 분의 줄로 보지 않는다', () => {
    const lines = three((name, base) => [line(name, '급여', base), line('', '상여', 1000000)]);
    const pack = read([HEAD, ...lines, sum('', '합계', lines)]);
    expect([nets(pack), pack.total.ok, pack.total.won]).toEqual([[['김보기', 3247000, 'ok'], ['이하늘', 3342500, 'ok'], ['박구름', 3438000, 'ok']], true, 10027500]);
  });
  it('이름 칸을 비우고 급여 계, 상여 계, 총계로 적은 합계를 마지막 분의 줄로 보지 않는다', () => {
    const [pay, bonus] = [(name, base) => line(name, '급여', base), () => line('', '상여', 1000000)];
    const people = [['김보기', 2400000], ['이하늘', 2500000]].map(x => [pay(...x), bonus()]);
    const foot = name => [sum(name, '급여 계', people.map(x => x[0])), sum('', '상여 계', people.map(x => x[1])), sum('', '총계', people.flat())];
    ['', '합계'].forEach((name) => {
      const pack = read([HEAD, ...people.flat(), ...foot(name)]);
      expect([nets(pack), pack.total.ok, pack.total.won, pack.loose.length]).toEqual([[['김보기', 3247000, 'ok'], ['이하늘', 3342500, 'ok']], true, 6589500, 0]);
    });
  });
  it('이번 달 줄이 없는 분은 만들지 않는다', () => {
    const both = (name, base) => [line(name, '급여', base), line('', '상여', 1000000)];
    expect(nets(read([HEAD, ...both('김보기', 2400000), line('박구름', '전월', 2600000), ...both('이하늘', 2500000)])).map(x => x[0])).toEqual(['김보기', '이하늘']);
  });
  it('한 줄뿐인 분이 섞여 있어도, 한 분뿐인 대장이어도 읽는다', () => {
    const both = (name, base) => [line(name, '급여', base), line('', '상여', 1000000)];
    const mixed = read([HEAD, ...both('김보기', 2400000), line('이하늘', '급여', 2500000), ...both('박구름', 2600000)]);
    expect(nets(mixed).map(x => x[1])).toEqual([3247000, 2387500, 3438000]);
    const alone = read([HEAD, ...both('김보기', 2400000), sum('', '계', both('김보기', 2400000))]);
    expect([nets(alone), alone.people[0].earn.map(x => x.label)]).toEqual([[['김보기', 3247000, 'ok']], ['기본급', '상여']]);
  });
  it('이름이 같은 두 분이나 비고만 다른 분들을 한 분으로 합치지 않는다', () => {
    const rows = [['사번', ...HEAD], ['A01', ...line('김보기', '정규직', 2400000)], ['A02', ...line('김보기', '계약직', 2300000)], ['A03', ...line('이하늘', '정규직', 2500000)]];
    expect(nets(read(rows)).map(x => x[1])).toEqual([2292000, 2196500, 2387500]);
  });

  describe('화면', () => {
    beforeAll(before);
    afterEach(after);
    const rows = [TITLE, HEAD, ...three((name, base) => [line(name, '급여', base, 50000), line('', '상여', 1000000)])];
    it('묻고, 고른 줄로 만들고, 다시 고를 수 있다', async () => {
      const p = load();
      await p.pick('급여.xlsx', book(rows));
      expect(p.text()).toContain('한 분이 여러 줄로 적혀 있습니다대장에 ‘급여’, ‘상여’ 줄이 따로 있습니다.');
      await p.press('strip');
      expect(p.text()).toContain('한 분이 여러 줄로 적혀 있어서 ‘급여’, ‘상여’ 줄을 더해 한 장으로 만듭니다.');
      await p.show('김보기 님의 2026년 12월 임금명세서. 지급액 계 3,450,000원, 공제액 계 153,000원, 실지급액 3,297,000원');
      await p.press('tostrip');
      expect(p.text()).toContain('먼저 알려 주세요');
      await p.press('strip1');
      expect(p.text()).toContain('한 분이 여러 줄로 적혀 있어서 ‘상여’ 줄만 읽었습니다.');
      await p.show('김보기 님의 2026년 12월 상여 임금명세서. 지급액 계 1,000,000원, 공제액 계 45,000원, 실지급액 955,000원');
    });
  });
});

describe('한 분뿐인 대장', () => {
  const HEAD = ['부서', '성명', '직군', '기본급', '지급합계', '국민연금', '공제합계', '실지급액'];
  const PERSON = ['주방', '김보기', '조리', 2220000, 2220000, 99900, 99900, 2120100];
  it('이름 옆의 제목을 이름으로 읽지 않고, 합계 줄을 항목으로 읽지 않는다', () => {
    ['직군', '직함', '등급', '근속', '내역', '담당과목'].forEach((title) => {
      const pack = read([HEAD.map(x => (x === '직군' ? title : x)), PERSON, ['', '합계', '', ...PERSON.slice(3)]]);
      expect([title, nets(pack), pack.people[0].earn.map(x => x.label), asked(pack), pack.total?.ok]).toEqual([title, [['김보기', 2120100, 'ok']], ['기본급'], [], true]);
    });
  });
});
