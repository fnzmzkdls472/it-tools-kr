import { describe, expect, it } from 'vitest';
import { examples } from './example.js';
import { MANY, TRADES, canWarn, clean, empty, flawText, graceEnd, groups, isLong, knownItems, knownPeople, lastText, newTicket, nextNo, readyText, receiptText, rulesOf, sameNo, search, slipName, stateOf, sumsOf, usualGaps, worthOf } from './model.js';

const item = (name, work = '', qty = 1, price = null) => ({ name, work, qty, price });
const ticket = (no, day, more = {}) => ({ ...newTicket(), id: `t${no}`, no: String(no), day, items: [item('코트', '드라이', 1, 18000)], ...more });
const all = (...tickets) => ({ ...empty(), tickets });
const wash = { ...empty().shop, name: '보기세탁소', phone: '031-000-0000', trade: 'wash' };
const nos = tickets => tickets.map(({ no }) => no);

describe('접수 번호', () => {
  it('마지막 번호보다 하나 큰 수를 주고, 앞의 글자와 자릿수를 지킨다', () => {
    expect([nextNo(all()), nextNo(all(ticket(1, '2027-01-04'), ticket(2, '2027-01-04'))), nextNo(all(ticket('A-009', '2027-01-04'))), nextNo(all(ticket('A-99', '2027-01-04')))]).toEqual(['1', '3', 'A-010', 'A-100']);
  });

  it('숫자가 없는 번호는 건너뛰고, 길어지면 뒤쪽을 남긴다', () => {
    expect(nextNo(all(ticket('41', '2027-01-04'), ticket('급한것', '2027-01-04')))).toBe('42');
    expect(nextNo(all(ticket('A9999999', '2027-01-04')))).toBe('10000000');
  });

  it('아직 맡고 있는 것 가운데 번호가 같은 것을 찾는다', () => {
    const data = all(ticket(7, '2027-01-04', { out: '2027-01-08' }), ticket(8, '2027-01-04'));
    expect([sameNo(data, '7'), sameNo(data, '8')?.id, sameNo(data, '8', 't8')]).toEqual([undefined, 't8', undefined]);
  });
});

describe('산 값과 2주 안내', () => {
  it('적은 글에서 가장 큰 금액을 읽는다. 산 해와 달은 금액이 아니다', () => {
    const given = ['코트 35만 원, 2025년 11월', '350,000 2025.11', '2025년 11월', '1만5천원', '19만 8천 원', '15만', '200000원', '코트 25만, 치마 8만', '모름', ''];
    expect(given.map(worthOf)).toEqual([350000, 350000, 0, 15000, 198000, 150000, 200000, 250000, 0, 0]);
  });

  it('20만 원보다 싸거나 산 값을 적지 않은 것만 2주 안내를 한다', () => {
    const can = worth => canWarn(ticket(1, '2027-01-04', { worth }), wash);
    expect(['', '15만 원', '19만 9천원', '20만 원', '35만 원', '비싸게 샀음'].map(can)).toEqual([true, true, true, false, false, false]);
  });

  it('세탁소가 아니거나, 접수증에서 표준약관을 따른다는 말을 뺐으면 하지 않는다', () => {
    const one = ticket(1, '2027-01-04');
    expect([canWarn(one, { ...wash, trade: 'mend' }), canWarn(one, { ...wash, rules: '한 달 안에 찾아가 주세요.' }), canWarn(one, { ...wash, rules: '세탁업 표준약관을 따릅니다.' })]).toEqual([false, false, true]);
  });

  it('알린 지 30일이 지난 다음 날부터 오래된 것이다', () => {
    const told = { told: '2027-01-08' };
    expect([isLong(told, '2027-02-07'), isLong(told, '2027-02-08'), isLong({ ...told, out: '2027-02-08' }, '2027-03-08'), isLong({ told: '' }, '2027-03-08')]).toEqual([false, true, false, false]);
  });

  it('마지막으로 알리는 글에 2주 뒤의 날과 돌려 드릴 책임을 적는다', () => {
    const one = ticket(101, '2027-01-04', { told: '2027-01-08', warned: '2027-02-16' });
    expect(lastText(one, wash, '2027-02-16')).toBe('[보기세탁소] 1월 8일에 다 됐다고 알려 드린 코트, 아직 맡고 있습니다.\n3월 2일 화요일까지 찾아가지 않으시면 돌려 드릴 책임을 지지 않으며, 처분할 수 있습니다(세탁업 표준약관 제11조).\n접수 번호 101\n문의 031-000-0000');
    expect(graceEnd(one)).toBe('2027-03-02');
  });
});

describe('손님에게 보내는 글', () => {
  it('접수증 글에 맡은 것과 돈, 흠과 넣을 말이 모두 들어간다', () => {
    const { ticket: one, shop } = examples.wash;
    expect(receiptText(one, { ...shop, place: '보기시 보기로 12' })).toBe(['[보기세탁소] 세탁물 인수증 128번', '김민지 님', '맡은 날: 1월 11일 월요일', '찾으실 날: 1월 15일 금요일', '코트 (드라이) 18,000원', '와이셔츠 3개 (물세탁) 7,500원', '합계 25,500원', '내신 돈 10,000원', '찾으실 때 내실 돈 15,500원', '맡기실 때 살펴본 것: 코트 왼쪽 소매에 커피 얼룩. 지워지지 않을 수 있다고 알려 드림', '산 값과 산 때: 코트 35만 원, 2025년 11월', TRADES.wash.rules, '보기시 보기로 12', '평일 8시~20시, 일요일은 쉽니다', '문의 031-000-0000'].join('\n'));
  });

  it('값을 모르고 찾는 날을 정하지 않은 것도 말이 된다', () => {
    const words = receiptText(examples.fix.ticket, { ...empty().shop, trade: 'fix' });
    expect(words).toMatch(/^수리 접수증 A-07번\n이하늘 님\n/);
    expect(words).toContain('찾으실 날: 다 되면 연락드리겠습니다\n노트북 (화면 교체)\n값은 살펴보고 알려 드리겠습니다');
  });

  it('다 됐다는 글에는 내실 돈이 있을 때만 돈을 적는다', () => {
    const one = ticket(3, '2027-01-04', { items: [item('코트', '', 1, 18000), item('바지', '', 2, 5000)], got: 10000 });
    expect(readyText(one, { ...wash, hours: '평일 8시~20시' })).toBe('[보기세탁소] 맡기신 코트, 바지 2개, 다 됐습니다. 찾으러 오세요.\n접수 번호 3\n내실 돈 18,000원\n평일 8시~20시\n문의 031-000-0000');
    expect(readyText({ ...one, got: 28000 }, wash)).not.toContain('내실 돈');
    expect(readyText({ ...one, items: [item('코트')] }, wash)).not.toContain('내실 돈');
  });

  it('돈은 다 적었을 때만 합계를 말한다', () => {
    const sums = (items, got = 0) => sumsOf({ items, got });
    expect(sums([item('코트', '', 1, 18000)])).toEqual([['합계', 18000]]);
    expect(sums([item('코트', '', 1, 18000)], 18000)).toEqual([['합계', 18000], ['내신 돈', 18000], ['모두 내셨습니다']]);
    expect(sums([item('코트', '', 1, 18000), item('치마')], 5000)).toEqual([['내신 돈', 5000], ['값은 살펴보고 알려 드리겠습니다']]);
  });

  it('흠은 적은 글이 먼저이고, 살펴보지 않았으면 아무 말도 하지 않는다', () => {
    expect([flawText({ flaw: '얼룩', clear: false }), flawText({ flaw: '', clear: true }), flawText({ flaw: '', clear: false })]).toEqual(['얼룩', '흠이 없는 것을 확인했습니다', '']);
  });

  it('가게마다 이름과 넣을 말이 다르고, 고친 말이 먼저다', () => {
    expect(Object.keys(TRADES).map(trade => slipName({ trade }))).toEqual(['인수증', '접수증', '접수증', '접수증']);
    expect([rulesOf({ trade: 'mend', rules: null }), rulesOf({ trade: 'mend', rules: '' }), rulesOf({ trade: '', rules: null })]).toEqual([TRADES.mend.rules, '', TRADES.other.rules]);
  });
});

describe('목록', () => {
  const data = all(
    ticket(1, '2027-02-10', { due: '2027-02-16' }),
    ticket(2, '2027-02-11', { due: '2027-02-15' }),
    ticket(3, '2027-02-11', { due: '2027-02-17' }),
    ticket(4, '2027-02-12'),
    ticket(5, '2027-02-09', { due: '2027-02-12', ready: '2027-02-12' }),
    ticket(6, '2027-02-08', { due: '2027-02-12', ready: '2027-02-12', told: '2027-02-13' }),
    ticket(7, '2027-02-08', { due: '2027-02-12', told: '2027-02-12' }),
    ticket(8, '2027-02-01', { due: '2027-02-05', ready: '2027-02-05', told: '2027-02-05', out: '2027-02-06' }),
  );

  it('어디까지 왔는지에 따라 나누고, 급한 것부터 세운다', () => {
    const { now, tell, wait, later } = groups(data, '2027-02-16');
    expect([nos(now), nos(tell), nos(wait), nos(later)]).toEqual([['2', '1'], ['5'], ['7', '6'], ['3', '4']]);
    expect(data.tickets.map(stateOf)).toEqual(['doing', 'doing', 'doing', 'doing', 'ready', 'told', 'told', 'out']);
  });

  it('번호, 이름, 전화 뒷자리, 둔 자리, 맡은 것으로 찾는다', () => {
    const list = all(
      ticket(12, '2027-02-01', { name: '김민지', phone: '010-0000-0120', out: '2027-02-03' }),
      ticket('A-07', '2027-02-02', { name: '박서준', phone: '010-1111-2222', spot: '행거 끝' }),
      ticket(120, '2027-02-03', { name: '김민지', phone: '010-0000-0120' }),
      ticket(121, '2027-02-04', { items: [item('이불')], phone: '02-333-4444' }),
    );
    const found = words => nos(search(list, words));
    expect(found('120')).toEqual(['120', '12']); // 번호가 똑같은 것이 먼저, 그다음은 전화 뒷자리
    expect([found('민지'), found('a-07'), found('7'), found('2222'), found('행거'), found('이불'), found('333-44')]).toEqual([['120', '12'], ['A-07'], ['A-07'], ['A-07'], ['A-07'], ['121'], ['121']]);
    expect([found(''), found('  '), found('없음'), found('22')]).toEqual([[], [], [], []]);
  });
});

describe('다시 쓰기', () => {
  const data = all(
    ticket(1, '2027-01-04', { due: '2027-01-08', name: '김민지', phone: '010-0000-0001', items: [item('코트', '드라이', 1, 17000), item('바지', '다림질', 2, 3000)] }),
    ticket(2, '2027-01-05', { due: '2027-01-09', name: '박서준', phone: '', items: [item('코트', '드라이', 1, 18000)] }),
    ticket(3, '2027-01-06', { due: '2027-01-16', name: '김민지', phone: '010-0000-0001', items: [item('코트', '드라이')] }),
  );

  it('자주 맡은 것이 먼저이고, 값은 마지막에 적은 것이다', () => {
    expect(knownItems(data)).toEqual([{ name: '코트', work: '드라이', price: 18000, count: 3 }, { name: '바지', work: '다림질', price: 3000, count: 1 }]);
  });

  it('이름 한 글자나 번호 세 자리로 전에 온 손님을 찾는다. 같은 번호는 한 사람이다', () => {
    expect([nos(knownPeople(data, '민', '')), nos(knownPeople(data, '', '001')), nos(knownPeople(data, '', '01')), nos(knownPeople(data, '', ''))]).toEqual([['3'], ['3'], [], []]);
  });

  it('찾는 날까지 며칠을 두는지 자주 잡은 것부터 넷을 고른다', () => {
    expect([usualGaps(empty()), usualGaps(data)]).toEqual([[1, 2, 3, 7], [1, 2, 4, 10]]);
  });
});

describe('저장된 것 읽기', () => {
  it('빈 글을 읽어도 처음 값이 나온다', () => {
    expect(clean({})).toEqual(empty());
    expect(clean({ shop: { trade: 'toString', rules: 3 }, tickets: 'x' })).toEqual(empty());
  });

  it('적은 것은 그대로 돌아온다', () => {
    const data = { shop: { ...wash, rules: '' }, tickets: Object.values(examples).map(({ ticket: one }) => one) };
    expect(clean(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });

  it('망가진 것은 빼고 나머지는 살린다', () => {
    const [one] = clean({ tickets: [{ day: '2027-13-01' }, null, { day: '2027-01-04', no: 5, due: '내일', items: [{ name: ' ' }, { name: '코트', qty: 0 }, { name: '바지', qty: 2, price: '3000' }, { name: '치마', qty: 1, price: 5 }], got: -5, photos: ['a', 3, 'b', 'c', 'd', 'e'], clear: 'yes' }] }).tickets;
    expect(one).toMatchObject({ no: '', due: '', got: 0, clear: false, items: [{ name: '바지', work: '', qty: 2, price: 0 }, { name: '치마', work: '', qty: 1, price: 5 }] });
    expect(one.photos).toEqual(['a', 'b', 'c', 'd'].slice(0, MANY.photos));
  });
});
