// @vitest-environment node
// 금액은 severance-calc.js 를 보지 않고 따로 만든 계산(분수로 셈한 것)에서 얻어 적었다
import { beforeAll, describe, expect, it } from 'vitest';
import { page } from './severance.mjs';
import { openPage } from './open.js';

const TODAY = '2027-02-03';
let html;
beforeAll(async () => {
  html = await page();
});

function open(cells = {}, picks = [], options) {
  const p = openPage(html, '/calc/severance-pay', TODAY, options);
  picks.forEach(id => p.check(id));
  for (const [id, value] of Object.entries(cells)) {
    put(p, id, value);
  }
  return p;
}
function put(p, id, value) {
  p.write(id, value);
  p.$(id).blur();
}
const plain = node => node.textContent.replaceAll('\u00A0', ' ');
const why = p => [...p.$('why').children].map(plain);
// 줄마다 이름, 풀이, 값
function lines(p) {
  return [...p.$('lines').querySelectorAll('dt')].map((dt) => {
    const small = dt.querySelector('small');
    const more = small ? plain(small) : '';
    return [plain(dt).slice(0, plain(dt).length - more.length), more, plain(dt.nextElementSibling)];
  });
}
const line = (p, name) => lines(p).find(x => x[0] === name)?.slice(1);
const sums = p => [...p.$('sums').rows].map(row => [...row.cells].map(plain).join('|'));
const names = p => [0, 1, 2, 3].filter(i => p.seen(`p${i}-field`)).map(i => p.say(`p${i}-name`));

const MONTHLY = { first: '2024-03-04', last: '2027-01-31', month: '2500000' };
const PART = { first: '2025-12-01', last: '2027-01-31', hour: '10700', week: '20' };

describe('퇴직금', () => {
  it('처음에는 처음 나온 날을 물어보고 예시를 보인다', () => {
    const p = open();
    expect(p.say('wait')).toBe('처음 나온 날을 골라 주세요.');
    expect([p.say('first-text'), p.say('last-text')]).toEqual(['날짜 고르기', '2027년 2월 3일 (수)']);
    expect(['example', 'out', 'mine', 'month-field', 'hour-field', 'size', 'old'].map(p.seen)).toEqual([true, false, false, true, false, false, false]);
    expect(p.$('more').open).toBe(false);
    expect(p.say('week-help')).toBe('쉬는 시간은 빼세요. 적지 않으면 40시간입니다.');
    expect(p.noise).toEqual([]);
  });

  it('월급이면 두 날과 월급만으로 나온다. 견준 두 가지와 셈한 식이 모두 보인다', async () => {
    const p = open(MONTHLY);
    expect(['example', 'wait', 'out', 'mine'].map(p.seen)).toEqual([false, false, true, true]);
    expect([p.say('o-pay'), p.say('o-when')]).toEqual(['8,368,618원', '2027년 2월 14일까지']);
    expect(why(p)).toEqual(['하루치는 통상임금이 평균임금보다 많아서 통상임금으로 계산했습니다.']);
    expect(lines(p)).toEqual([
      ['다닌 날', '2024년 3월 4일부터 2027년 1월 31일까지', '1,064일'],
      ['하루치 통상임금', '2,500,000원 ÷ 209시간 × 8시간', '95,693.78원'],
      ['하루치 평균임금', '석 달 급여 7,500,000원 ÷ 92일', '81,521.74원'],
      ['퇴직금', '95,693.78원 × 30일 × 1,064일 ÷ 365일', '8,368,618원'],
      ['보낼 곳', '300만 원이 넘어서 그렇습니다. 55세가 지나서 그만두면 보통 통장으로 보내도 됩니다.', 'IRP 계좌'],
      ['통장으로 보낼 때 뗄 세금', '퇴직소득세 80,840원, 지방소득세 8,080원. IRP 계좌로 보내면 떼지 않습니다.', '88,920원'],
    ]);
    expect(sums(p)).toEqual(['11월정한 대로|2,500,000원', '12월정한 대로|2,500,000원', '1월정한 대로|2,500,000원', '모두|7,500,000원']);
    await p.press('copy');
    expect(p.clipboard).toEqual([[
      '퇴직금 계산입니다.',
      '',
      '다닌 날: 2024년 3월 4일부터 2027년 1월 31일까지 1,064일',
      '하루치: 95,693.78원 (통상임금, 2,500,000원 ÷ 209시간 × 8시간)',
      '퇴직금: 95,693.78원 × 30일 × 1,064일 ÷ 365일 = 8,368,618원',
      '보내는 날: 2027년 2월 14일까지',
      '',
      '300만 원이 넘는 퇴직금은 IRP(개인형 퇴직연금) 계좌로 보내야 합니다. 은행이나 증권사에서 본인 이름으로 만들고 계좌번호를 알려 주세요. 55세가 지났으면 보통 통장으로도 보낼 수 있습니다.',
      '',
      'https://too-liz.com/calc/severance-pay',
    ].join('\n')]);
    expect(p.noise).toEqual([]);
  });

  it('마지막으로 일한 날을 고르지 않으면 오늘까지로 계산한다', () => {
    const p = open({ first: '2024-03-04', month: '2500000' });
    expect([p.say('o-pay'), p.say('o-when')]).toEqual(['8,392,214원', '2027년 2월 17일까지']);
    expect(sums(p)).toEqual(['11월 4일부터 30일까지정한 대로|2,250,000원', '12월정한 대로|2,500,000원', '1월정한 대로|2,500,000원', '2월 1일부터 3일까지정한 대로|267,858원', '모두|7,517,858원']);
  });

  it('시급이면 한 주 시간을 닷새로 나눈 것을 하루로 본다. 300만 원까지는 통장으로 보내도 된다', () => {
    const p = open(PART, ['by-hour']);
    expect([p.seen('month-field'), p.seen('hour-field'), p.say('week-help')]).toEqual([false, true, '쉬는 시간은 빼세요.']);
    expect([p.say('o-pay'), p.say('o-when')]).toEqual(['1,502,105원', '2027년 2월 14일까지']);
    expect(lines(p)).toEqual([
      ['다닌 날', '2025년 12월 1일부터 2027년 1월 31일까지', '427일'],
      ['하루치 통상임금', '10,700원 × 4시간', '42,800원'],
      ['하루치 평균임금', '석 달 급여 3,375,088원 ÷ 92일', '36,685.74원'],
      ['퇴직금', '42,800원 × 30일 × 427일 ÷ 365일', '1,502,105원'],
      ['보낼 곳', '300만 원까지는 보통 통장으로 보내도 됩니다.', '통장이나 IRP 계좌'],
      ['통장으로 보낼 때 뗄 세금', '', '0원'],
    ]);
    expect(p.say('letter')).toContain('\n퇴직금을 받을 통장의 계좌번호를 알려 주세요.\n\nhttps://');
  });

  it('시급에 주휴수당이 들어 있으면 그 몫을 뺀 시급으로 계산한다', () => {
    const p = open({ ...PART, hour: '12840' }, ['by-hour', 'packed']);
    expect(p.say('o-pay')).toBe('1,502,105원');
    expect(line(p, '하루치 통상임금')).toEqual(['12,840원 × 20시간 ÷ 24시간 × 4시간', '42,800원']);
  });

  it('통장으로 받아도 되는데 세금이 있으면 얼마를 떼는지 글에 적는다', () => {
    const p = open({ first: '2026-06-01', last: '2027-05-31', month: '2500000' });
    expect([p.say('o-pay'), line(p, '통장으로 보낼 때 뗄 세금')[1]]).toEqual(['2,870,814원', '31,770원']);
    expect(p.say('letter')).toContain('퇴직금을 받을 통장의 계좌번호를 알려 주세요. 세금 31,770원을 떼고 보냅니다. IRP(개인형 퇴직연금) 계좌로 받으면 떼지 않습니다.');
  });
});

describe('석 달치 급여와 상여금', () => {
  const MORE = { ...MONTHLY, p0: '3000000', p1: '3200000', p2: '3100000', bonus: '4000000', leave: '350000' };

  it('적은 급여로 평균임금을 낸다. 상여금과 연차수당은 12분의 3만 넣고, 정해 둔 상여금은 통상임금에도 넣는다', () => {
    const p = open(MORE);
    expect(names(p)).toEqual(['11월 급여', '12월 급여', '1월 급여']);
    expect(p.seen('part')).toBe(false);
    expect([p.say('o-pay'), p.$('p0').placeholder]).toEqual(['9,874,003원', '정한 대로면 2,500,000원']);
    expect(why(p)).toEqual(['하루치는 평균임금이 통상임금보다 많아서 평균임금으로 계산했습니다.', '상여금은 열두 달로 나눠 통상임금에도 넣었습니다.']);
    expect(line(p, '한 시간 통상임금')).toEqual(['2,500,000원 ÷ 209시간 + 상여금 4,000,000원 ÷ 12달 ÷ 한 달 시간', '13,556.62원']);
    expect(line(p, '하루치 통상임금')).toEqual(['13,556.62원 × 8시간', '108,452.95원']);
    expect(line(p, '하루치 평균임금')).toEqual(['석 달 급여 10,387,500원 ÷ 92일', '112,907.61원']);
    expect(sums(p)).toEqual(['11월적은 금액|3,000,000원', '12월적은 금액|3,200,000원', '1월적은 금액|3,100,000원', '상여금4,000,000원의 12분의 3|1,000,000원', '연차수당350,000원의 12분의 3|87,500원', '모두|10,387,500원']);
    expect(p.say('letter')).toContain('하루치: 112,907.61원 (평균임금, 석 달 급여 10,387,500원 ÷ 92일)');
  });

  it('실적에 따라 달라지는 상여금은 평균임금에만 넣는다. 상여금을 적어야 묻는다', () => {
    expect(open(MONTHLY).seen('loose-line')).toBe(false);
    const p = open(MORE);
    expect(p.seen('loose-line')).toBe(true);
    p.check('loose');
    expect([p.say('o-pay'), line(p, '한 시간 통상임금'), line(p, '하루치 통상임금')[1]]).toEqual(['9,874,003원', undefined, '95,693.78원']);
    expect(why(p)).toHaveLength(1);
  });

  it('달의 가운데에서 그만두면 칸이 넷이고, 적지 않은 칸은 정한 대로 계산한다', () => {
    const p = open({ ...MONTHLY, last: '2027-01-15', p0: '1000000' });
    expect(names(p)).toEqual(['10월 16일부터 31일까지 일한 몫', '11월 급여', '12월 급여', '1월 1일부터 15일까지 일한 몫']);
    expect(p.seen('part')).toBe(true);
    expect([p.$('p0').placeholder, p.$('p3').placeholder]).toEqual(['정한 대로면 1,290,323원', '정한 대로면 1,209,678원']);
    expect([p.say('o-pay'), line(p, '하루치 평균임금')]).toEqual(['8,242,774원', ['석 달 급여 7,209,678원 ÷ 92일', '78,366.07원']]);
  });

  it('마지막 날을 고치면 적어 둔 금액이 제 달을 따라간다. 되돌리면 다시 나온다', () => {
    const p = open({ ...MONTHLY, p0: '3000000', p1: '3200000', p2: '3100000' });
    put(p, 'last', '2027-02-28');
    expect(names(p)).toEqual(['12월 급여', '1월 급여', '2월 급여']);
    expect(['p0', 'p1', 'p2', 'p3'].map(id => p.$(id).value)).toEqual(['3,200,000', '3,100,000', '', '']);
    expect(sums(p).slice(0, 3)).toEqual(['12월적은 금액|3,200,000원', '1월적은 금액|3,100,000원', '2월정한 대로|2,500,000원']);
    put(p, 'last', '2027-01-31');
    expect(['p0', 'p1', 'p2', 'p3'].map(id => p.$(id).value)).toEqual(['3,000,000', '3,200,000', '3,100,000', '']);
  });

  it('뒤로 가기로 되살아난 금액은 그대로 계산에 들어가고, 접어 둔 칸이 펴진다', () => {
    const restored = `for (const [id, value] of ${JSON.stringify(Object.entries(MORE))}) document.getElementById(id).value = value;`;
    const p = open({}, [], { restored });
    p.window.dispatchEvent(new p.window.Event('pageshow'));
    expect([p.say('o-pay'), p.$('p1').value, p.$('more').open]).toEqual(['9,874,003원', '3200000', true]);
  });
});

describe('오래 다닌 분과 길게 일하는 분', () => {
  const OLD = { first: '2009-05-10', last: '2027-01-15', month: '3400000', week: '48' };

  it('40시간이 넘을 때만 직원 수를 묻고, 5명 이상이면 넘은 시간을 1.5배로 센다', () => {
    const p = open({ ...OLD, first: '2024-03-04' }, ['six']);
    expect([p.seen('size'), p.seen('old')]).toEqual([true, false]);
    expect([p.say('o-pay'), line(p, '하루치 통상임금')]).toEqual(['9,641,671원', ['3,400,000원 ÷ 243시간 × 8시간', '111,934.16원']]);
    expect(why(p)).toEqual(['하루치는 통상임금이 평균임금보다 많아서 통상임금으로 계산했습니다.', '월급에 한 주 48시간의 몫이 모두 들어 있다고 보았습니다.']);
    p.check('many');
    expect(line(p, '하루치 통상임금')).toEqual(['3,400,000원 ÷ 261시간 × 8시간', '104,214.56원']);
    put(p, 'week', '40');
    expect(p.seen('size')).toBe(false);
  });

  it('2012년이나 그보다 먼저 나온 분은 5명이 안 되던 가게인지 묻는다', () => {
    const p = open(OLD, ['six', 'many']);
    expect([p.seen('old'), p.say('o-pay'), line(p, '퇴직금으로 세는 날')]).toEqual([true, '58,867,189원', undefined]);
    p.check('small');
    expect([p.say('o-pay'), line(p, '퇴직금으로 세는 날')]).toEqual(['50,201,137원', ['', '5,509일']]);
    expect(line(p, '통장으로 보낼 때 뗄 세금')[1]).toBe('168,100원');
    expect(why(p)).toEqual([
      '하루치는 평균임금이 통상임금보다 많아서 평균임금으로 계산했습니다.',
      '석 달치 급여는 정한 대로 주었다고 보았습니다. 실제로 준 금액이 다르면 위에서 적어 주세요.',
      '월급에 한 주 48시간의 몫이 모두 들어 있다고 보았습니다.',
      '2010년 12월부터 2012년까지는 절반만 세고, 그 앞은 세지 않았습니다.',
    ]);
    expect(p.say('letter')).toContain('까지 6,460일\n퇴직금으로 세는 날: 5,509일\n');
    put(p, 'first', '2013-01-01'); // 묻지 않는 날로 고치면 골라 둔 것도 쓰지 않는다
    expect([p.seen('old'), line(p, '퇴직금으로 세는 날')]).toEqual([false, undefined]);
  });

  it('짧게 일하면서 엿새 나오면 6으로 나눴다고 알려 준다', () => {
    const p = open({ first: '2026-01-01', last: '2027-01-31', hour: '10700', week: '30' }, ['by-hour', 'six']);
    expect([p.say('o-pay'), line(p, '하루치 통상임금')]).toEqual(['1,741,316원', ['10,700원 × 5시간', '53,500원']]);
    expect(why(p)).toEqual(['하루치는 통상임금과 평균임금이 같습니다.', '하루에 일하는 시간은 한 주 시간을 6으로 나눈 것으로 보았습니다. 다른 직원들이 닷새 나오는 가게면 5일까지를 고르세요.']);
  });
});

describe('퇴직금이 없거나 적은 것이 모자랄 때', () => {
  it('1년이 안 됐으면 언제부터 생기는지, 그때 얼마인지 알려 준다', () => {
    expect(open({ first: '2026-06-01' }).say('wait')).toBe('아직 1년이 안 됐습니다. 2027년 5월 31일까지 일하면 퇴직금이 생깁니다.');
    const p = open({ first: '2026-06-01', month: '2500000' });
    expect(p.say('wait')).toBe('아직 1년이 안 됐습니다. 2027년 5월 31일까지 일하면 퇴직금이 생깁니다. 지금 급여대로면 그때 2,870,814원입니다.');
    expect(['out', 'mine', 'example'].map(p.seen)).toEqual([false, false, true]);
  });

  it('꼭 1년이 되는 날까지 일했으면 나오고, 하루 모자라면 없다', () => {
    expect(open({ first: '2026-02-01', last: '2027-01-31', month: '2500000' }).seen('out')).toBe(true);
    expect(open({ first: '2026-02-01', last: '2027-01-30', month: '2500000' }).seen('out')).toBe(false);
  });

  it('한 주에 15시간이 안 되면 법으로 정한 퇴직금이 없다고 한다', () => {
    const p = open({ ...PART, week: '14.5' }, ['by-hour']);
    expect(p.say('wait')).toBe('한 주에 15시간보다 적게 일하기로 했으면 법으로 정한 퇴직금이 없습니다. 시간이 바뀐 적이 있으면 아래의 \'이 계산기가 안 맞는 때\'를 보세요.');
    put(p, 'week', '15');
    expect(p.seen('out')).toBe(true);
  });

  it('빠진 것이 있으면 무엇을 적을지 하나씩 말한다', () => {
    expect(open({ first: '2024-03-04' }).say('wait')).toBe('월급을 적어 주세요.');
    expect(open({ first: '2024-03-04' }, ['by-hour']).say('wait')).toBe('시급을 적어 주세요.');
    expect(open({ first: '2024-03-04', hour: '10700' }, ['by-hour']).say('wait')).toBe('한 주에 일하는 시간을 적어 주세요.');
    expect(open({ ...MONTHLY, last: '2024-03-03' }).say('wait')).toBe('마지막으로 일한 날이 처음 나온 날보다 앞섭니다. 두 날을 다시 보세요.');
    const p = open({ ...MONTHLY, month: '잘 모름' });
    expect([p.say('wait'), p.say('month-say')]).toEqual(['숫자를 다시 적어 주세요.', '금액만 적어 주세요. 예: 500,000']);
  });

  it('한 시간 값이 그해 최저시급보다 적으면 알려 준다', () => {
    const p = open({ ...MONTHLY, month: '2000000' });
    expect([p.say('o-pay'), why(p)[1]]).toEqual(['6,694,895원', '한 시간에 9,569원꼴이라 2027년 최저시급 10,700원보다 적습니다. 최저임금으로 다시 계산해 보세요.']);
    expect(why(open({ ...MONTHLY, month: '2236300' }))).toHaveLength(1); // 최저 월급은 걸리지 않는다
  });

  it('월급과 시급을 바꿔도 적어 둔 것이 남는다', () => {
    const p = open({ ...MONTHLY, week: '20' });
    p.check('by-hour');
    expect(p.say('wait')).toBe('시급을 적어 주세요.');
    p.check('by-month');
    expect([p.$('month').value, p.seen('out')]).toEqual(['2,500,000', true]);
  });
});

describe('쪽의 글', () => {
  const text = () => open().window.document;

  it('표와 예시의 금액이 따로 셈한 것과 같다', () => {
    const doc = text();
    expect([...doc.querySelectorAll('table.wons tbody tr')].map(row => [...row.cells].map(plain).join('|'))).toEqual([
      '15시간|32,100원|963,000원|1,926,000원',
      '20시간|42,800원|1,284,000원|2,568,000원',
      '25시간|53,500원|1,605,000원|3,210,000원',
      '30시간|64,200원|1,926,000원|3,852,000원',
      '35시간|74,900원|2,247,000원|4,494,000원',
      '40시간|85,600원|2,568,000원|5,136,000원',
    ]);
    expect(plain(doc.getElementById('example'))).toContain('하루치 통상임금10,700원 × 4시간42,800원퇴직금1,502,105원늦어도2027년 2월 14일까지');
  });

  it('계산이라는 말만 쓰고, 상담이 아니라고 적는다', () => {
    const all = plain(text().body);
    expect(all).not.toMatch(/셈|유일|틀림없|법적 효력|노무사 대신/);
    expect(all).toContain('법률 상담이 아닙니다');
    expect(all).toMatch(/1350/);
  });

  it('안 맞는 때로 가는 길이 이어진다', () => {
    const doc = text();
    expect(doc.querySelector('#out a.keep').getAttribute('href')).toBe('#not');
    expect(doc.getElementById('not').textContent).toBe('이 계산기가 안 맞는 때');
  });
});
