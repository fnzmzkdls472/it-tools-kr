// @vitest-environment node
// 금액은 settle-calc.js 를 보지 않고 법의 글만 보고 따로 만든 계산에서 얻어 적었다
import { beforeAll, describe, expect, it } from 'vitest';
import { SHELF } from '../config.mjs';
import { CALCS } from '../calcs.mjs';
import { openPage } from './open.js';
import { page } from './settlement.mjs';

let html;
beforeAll(async () => {
  html = await page();
});

function open(cells = {}, picks = [], { today = '2027-02-03', ...options } = {}) {
  const p = openPage(html, '/calc/year-end-settlement', today, options);
  picks.forEach(id => p.check(id));
  Object.entries(cells).forEach(([id, value]) => put(p, id, value));
  return p;
}
function put(p, id, value) {
  p.write(id, value);
  p.$(id).blur();
}
const plain = node => node.textContent.replaceAll('\u00A0', ' ');
const why = p => [...p.$('why').children].map(plain);
const answer = p => [...p.window.document.querySelectorAll('.answer div')].map(plain);
// 줄마다 이름, 풀이, 값
function split(name, value) {
  const small = name.querySelector('small');
  const more = small ? plain(small) : '';
  return [plain(name).slice(0, plain(name).length - more.length), more, plain(value)];
}
const lines = p => [...p.$('lines').querySelectorAll('dt')].map(dt => split(dt, dt.nextElementSibling));
const rows = (p, id) => [...p.$(id).rows].map(row => split(...row.cells));
const step = (p, name) => rows(p, 'steps').find(x => x[0] === name)?.slice(1);

const HALF = { last: '2027-06-30', month: '2500000' }; // 월급 250만 원을 여섯 달 받고 그만둔 분
const GUESS = '그동안 뗀 세금은 간이세액표대로 가족 1명으로 계산했습니다. 다르면 위에서 \'마지막 달 급여나 뗀 세금이 다르면\'을 눌러 적어 주세요.';
const HALF_YEAR = '원천세를 반년마다 신고하는 가게는 언제 적는지 126에 물어보세요.';

describe('그만둘 때', () => {
  it('처음에는 월급을 물어보고 예시를 보인다', () => {
    const p = open();
    expect(p.say('wait')).toBe('월급을 적어 주세요.');
    expect(p.say('last-text')).toBe('2027년 2월 3일 (수)');
    expect(p.say('many-help')).toBe('적지 않으면 1월부터 2월까지 2달입니다.');
    expect(p.$('many').placeholder).toBe('2');
    expect(['example', 'last-field', 'same-fields', 'out', 'mine', 'about', 'varied-fields', 'filed-fields'].map(p.seen)).toEqual([true, true, true, false, false, false, false, false]);
    expect([p.$('real').open, p.$('other').open]).toEqual([false, false]);
    expect(p.noise).toEqual([]);
  });

  it('마지막 날과 월급만으로 돌려줄 세금, 신고에 적을 것, 보낼 글이 나온다', async () => {
    const p = open(HALF);
    expect(['example', 'wait', 'out', 'mine'].map(p.seen)).toEqual([false, false, true, true]);
    expect(answer(p)).toEqual(['돌려줄 세금199,760원', '소득세181,600원', '지방소득세18,160원']);
    expect(why(p)).toEqual([
      '마지막 급여에 더해서 보내고, 가게가 낼 원천세에서 그만큼 뺍니다.',
      GUESS,
      '공제신고서를 받아 4대보험료만 넣어도 돌려줄 세금이 222,030원으로 늘어납니다. 위에서 \'직원이 공제신고서를 냈어요\'를 눌러 보세요.',
    ]);
    expect(lines(p)).toEqual([
      ['2027년 급여', '월급 2,500,000원 × 6달', '15,000,000원'],
      ['2027년 소득세', '결정세액', '32,000원'],
      ['그동안 뗀 소득세', '35,600원 × 6달', '213,600원'],
    ]);
    expect(rows(p, 'report')).toEqual([
      ['중도퇴사 (A02)', '원천세 신고, 사람 수', '1명'],
      ['총지급액', '식대처럼 세금이 안 붙는 돈도 주었으면 더해서 적으세요', '15,000,000원'],
      ['소득세', '돌려준 돈은 빼기로 적습니다. 종이 신고서에는 앞에 △를 붙입니다', '-181,600원'],
      ['지방소득세', '위택스에서 신고합니다. 가감세액(조정액) 칸에 적어서 뺍니다', '-18,160원'],
    ]);
    expect(p.say('until')).toBe(`마지막 급여를 준 달의 다음 달 10일까지 신고합니다. 근로소득 원천징수영수증은 그달 말일까지 직원에게 줍니다. ${HALF_YEAR}`);
    expect(rows(p, 'steps')).toEqual([
      ['2027년 급여', '월급 2,500,000원 × 6달. 식대처럼 세금이 안 붙는 돈은 뺐습니다', '15,000,000원'],
      ['근로소득공제', '소득세법 제47조', '-7,500,000원'],
      ['본인 공제', '몇 달만 다녔어도 그대로 뺍니다', '-1,500,000원'],
      ['세금을 매길 돈', '과세표준', '6,000,000원'],
      ['세율을 곱한 세금', '과세표준의 6%', '360,000원'],
      ['근로소득세액공제', '소득세법 제59조', '-198,000원'],
      ['표준세액공제', '13만 원까지', '-130,000원'],
      ['2027년 소득세', '결정세액', '32,000원'],
      ['그동안 뗀 소득세', '35,600원 × 6달', '-213,600원'],
      ['돌려줄 소득세', '', '181,600원'],
      ['2027년 지방소득세', '소득세의 10%', '3,200원'],
      ['그동안 뗀 지방소득세', '', '-21,360원'],
      ['돌려줄 지방소득세', '', '18,160원'],
    ]);
    expect(p.say('letter')).toBe(`2027년 세금을 다시 계산했습니다(그만두는 달의 연말정산).

2027년 급여: 15,000,000원 (식대처럼 세금이 안 붙는 돈은 뺌)
2027년 소득세: 32,000원
그동안 뗀 소득세: 213,600원
돌려드리는 세금: 199,760원 (소득세 181,600원, 지방소득세 18,160원)

마지막 급여에 더해 드립니다.
본인 공제와 표준세액공제만 넣은 금액입니다. 가족, 보험료, 의료비, 카드값 같은 공제는 2028년 5월에 종합소득세를 신고하면서 받으실 수 있습니다.
2027년에 다른 곳에 취직하시면 근로소득 원천징수영수증을 그곳에 내세요.

https://too-liz.com/calc/year-end-settlement`);
    await p.press('copy');
    expect(p.clipboard).toEqual([p.say('letter')]);
  });

  it('한 해를 거의 채웠으면 더 뗄 세금이 나온다. 공제신고서가 무엇을 바꾸는지 알려 준다', () => {
    const p = open({ last: '2027-11-30', month: '3000000' });
    expect(answer(p)).toEqual(['더 뗄 세금271,920원', '소득세247,150원', '지방소득세24,770원']);
    expect(why(p)[0]).toBe('마지막 급여에서 빼고, 원천세를 낼 때 함께 냅니다.');
    expect(why(p)[2]).toBe('공제신고서를 받아 4대보험료만 넣어도 더 떼지 않고 134,720원을 돌려줍니다. 위에서 \'직원이 공제신고서를 냈어요\'를 눌러 보세요.');
    expect(rows(p, 'report').slice(2)).toEqual([['소득세', '', '247,150원'], ['지방소득세', '위택스에서 신고합니다', '24,770원']]);
    expect(step(p, '세율을 곱한 세금')).toEqual(['1,400만 원까지 840,000원, 넘은 돈의 15%', '1,935,000원']);
    expect(p.say('letter')).toContain('더 떼는 세금: 271,920원 (소득세 247,150원, 지방소득세 24,770원)\n\n마지막 급여에서 뺍니다.\n');
  });

  it('낼 소득세가 없으면 뗀 것을 모두 돌려준다. 그때는 공제신고서를 받으라고 하지 않는다', () => {
    const p = open({ last: '2027-01-31', month: '2500000' });
    expect(answer(p)).toEqual(['돌려줄 세금39,160원', '소득세35,600원', '지방소득세3,560원']);
    expect(p.say('many-help')).toBe('적지 않으면 1월부터 1월까지 한 달입니다.');
    expect(why(p)).toEqual([
      '마지막 급여에 더해서 보내고, 가게가 낼 원천세에서 그만큼 뺍니다.',
      '한 해 급여가 적어서 낼 소득세가 없습니다. 뗀 세금을 모두 돌려줍니다.',
      GUESS,
      '지난해에도 일했으면 지난해 급여의 연말정산은 따로 합니다. 맨 위에서 \'2월에, 지난해 것\'을 고르세요.',
    ]);
    expect(p.say('letter')).not.toContain('종합소득세');
  });

  it('달의 가운데에서 그만두면 마지막 달 급여를 적으라고 한다. 적으면 그달만 바뀐다', () => {
    const p = open({ last: '2027-03-15', month: '3500000' });
    expect(why(p)[2]).toBe('그동안 뗀 세금은 간이세액표대로 가족 1명으로 계산했습니다. 3월 급여도 한 달 치를 모두 준 것으로 보았습니다. 다르면 위에서 \'마지막 달 급여나 뗀 세금이 다르면\'을 눌러 적어 주세요.');
    put(p, 'end', '1693548');
    expect(answer(p)[0]).toBe('돌려줄 세금294,000원');
    expect(lines(p)[0]).toEqual(['2027년 급여', '월급 3,500,000원 × 2달, 마지막 달 1,693,548원', '8,693,548원']);
    expect(lines(p)[2]).toEqual(['그동안 뗀 소득세', '간이세액표, 가족 1명', '267,280원']);
    expect(why(p)[2]).toBe(GUESS);
    put(p, 'many', '1');
    expect(lines(p)[0]).toEqual(['2027년 급여', '마지막 달 1,693,548원', '1,693,548원']);
  });

  it('뗀 세금을 적으면 그것으로 계산한다. 떼지 않았으면 0을 적는다', () => {
    const p = open(HALF);
    expect([p.$('tax').placeholder, p.$('local').placeholder]).toEqual(['월급대로면 213,600원', '월급대로면 21,360원']);
    put(p, 'tax', '100000');
    expect(answer(p)).toEqual(['돌려줄 세금74,800원', '소득세68,000원', '지방소득세6,800원']);
    expect(p.$('local').placeholder).toBe('월급대로면 10,000원');
    expect(lines(p)[2]).toEqual(['그동안 뗀 소득세', '적은 금액', '100,000원']);
    expect(why(p).join()).not.toContain('간이세액표');
    put(p, 'tax', '0');
    expect(answer(p)).toEqual(['더 뗄 세금35,200원', '소득세32,000원', '지방소득세3,200원']);
    put(p, 'local', '3200');
    expect(answer(p)).toEqual(['더 뗄 세금32,000원', '소득세32,000원', '지방소득세0원']);
  });

  it('소득세와 지방소득세의 방향이 다르면 이름에 적는다', () => {
    const p = open({ ...HALF, tax: '0', local: '20000' });
    expect(answer(p)).toEqual(['더 뗄 세금15,200원', '더 뗄 소득세32,000원', '돌려줄 지방소득세16,800원']);
  });

  it('딱 맞으면 돌려주거나 더 뗄 것이 없고, 그래도 신고에 적는다고 한다', () => {
    const p = open({ ...HALF, tax: '32000', local: '3200' });
    expect(answer(p)).toEqual(['돌려줄 세금0원', '소득세0원', '지방소득세0원']);
    expect(why(p)[0]).toBe('돌려주거나 더 뗄 세금이 없습니다. 연말정산을 한 것은 그래도 원천세 신고에 적습니다.');
    expect(p.say('letter')).toContain('마지막 급여는 달라지지 않습니다.');
  });

  it('달력보다 많은 달을 적으면 다시 보라고 한다', () => {
    const p = open({ ...HALF, many: '7' });
    expect(why(p)).toContain('1월부터 6월까지면 6달입니다. 몇 달치인지 다시 보세요.');
    put(p, 'many', '5');
    expect(why(p).join()).not.toContain('몇 달치인지');
    expect(lines(p)[0][1]).toBe('월급 2,500,000원 × 5달');
  });
});

describe('급여가 달마다 다를 때', () => {
  it('모두 더한 급여와 뗀 소득세를 물어본다', () => {
    const p = open({ last: '2027-05-14' }, ['varied']);
    expect(['same-fields', 'varied-fields'].map(p.seen)).toEqual([false, true]);
    expect(p.say('wait')).toBe('모두 더한 급여를 적어 주세요.');
    put(p, 'sum', '15750000');
    expect(p.say('wait')).toBe('그동안 뗀 소득세를 적어 주세요. 떼지 않았으면 0을 적으세요.');
    expect(p.$('sum-local').placeholder).toBe('예: 21,360');
    put(p, 'sum-tax', '148350');
    expect(p.$('sum-local').placeholder).toBe('14,830원');
    expect(answer(p)).toEqual(['돌려줄 세금109,030원', '소득세99,130원', '지방소득세9,900원']);
    expect(why(p)).toEqual(['마지막 급여에 더해서 보내고, 가게가 낼 원천세에서 그만큼 뺍니다.']);
    expect(lines(p)).toEqual([
      ['2027년 급여', '모두 더한 금액', '15,750,000원'],
      ['2027년 소득세', '결정세액', '49,213원'],
      ['그동안 뗀 소득세', '적은 금액', '148,350원'],
    ]);
    expect(step(p, '돌려줄 소득세')).toEqual(['10원이 안 되는 돈은 버렸습니다', '99,130원']);
    put(p, 'sum-local', '0');
    expect(answer(p)[2]).toBe('더 뗄 지방소득세4,920원');
  });

  it('바꿔도 적어 둔 것이 남고, 보이지 않는 칸은 계산에 넣지 않는다', () => {
    const p = open({ ...HALF, end: '1000000', tax: '5000' });
    p.check('varied');
    put(p, 'sum', '15000000');
    put(p, 'sum-tax', '213600');
    expect(answer(p)[0]).toBe('돌려줄 세금199,760원');
    p.check('same');
    expect([p.$('month').value, p.$('end').value]).toEqual(['2,500,000', '1,000,000']);
    expect(lines(p)[0][1]).toBe('월급 2,500,000원 × 5달, 마지막 달 1,000,000원');
  });
});

describe('공제신고서를 낸 직원', () => {
  it('국민연금과 보험료는 월급대로 넣고, 가족과 자녀를 적으면 뺀다', () => {
    const p = open({ last: '2027-10-31', month: '3000000' }, ['filed']);
    expect(['filed-fields', 'kids-box'].map(p.seen)).toEqual([true, false]);
    expect([p.$('pension').placeholder, p.$('dues').placeholder]).toEqual(['월급대로면 1,500,000원', '월급대로면 1,528,400원']);
    put(p, 'family', '2');
    expect(p.seen('kids-box')).toBe(true);
    put(p, 'kids', '1');
    expect(answer(p)).toEqual(['돌려줄 세금801,430원', '소득세728,620원', '지방소득세72,810원']);
    expect(why(p)).toEqual([
      '마지막 급여에 더해서 보내고, 가게가 낼 원천세에서 그만큼 뺍니다.',
      GUESS,
      '4대보험료는 월급대로 모두 뗀 것으로 계산했습니다. 들지 않은 보험이 있거나 금액이 다르면 위에서 적어 주세요.',
      '건강·장기요양·고용보험료를 넣는 것보다 표준세액공제가 나아서 표준세액공제로 계산했습니다.',
    ]);
    expect([step(p, '가족 공제'), step(p, '낸 국민연금'), step(p, '자녀세액공제'), step(p, '표준세액공제')]).toEqual([['2명, 한 명에 150만 원', '-3,000,000원'], ['소득세법 제51조의3', '-1,500,000원'], ['소득세법 제59조의2', '-250,000원'], ['13만 원까지', '-130,000원']]);
    expect(p.say('letter')).toContain('\n본인 공제에 더해 넣은 것: 가족 2명, 국민연금. 의료비나 카드값 같은 공제는 2028년 5월에 종합소득세를 신고하면서 받으실 수 있습니다.\n');
  });

  it('보험료를 넣는 것이 나으면 표준세액공제를 빼고 그렇게 한다', () => {
    const p = open({ last: '2027-11-30', month: '3000000' }, ['filed']);
    expect(answer(p)[0]).toBe('돌려줄 세금134,720원');
    expect(step(p, '낸 건강·장기요양·고용보험료')).toEqual(['소득세법 제52조', '-1,681,240원']);
    expect(step(p, '표준세액공제')).toBeUndefined();
    expect(p.say('letter')).toContain('본인 공제에 더해 넣은 것: 국민연금, 건강·장기요양·고용보험료.');
  });

  it('적은 국민연금은 그대로 쓰고, 적지 않은 보험료만 월급대로 넣는다', () => {
    const p = open({ last: '2026-12-31', month: '3000000', pension: '1000000' }, ['filed'], { today: '2026-12-31' });
    expect(answer(p)).toEqual(['더 뗄 세금320,220원', '소득세291,060원', '지방소득세29,160원']);
    expect(why(p).join()).not.toContain('4대보험료는 월급대로');
  });

  it('급여가 달마다 다르면 보험료를 적으라고 한다', () => {
    const p = open({ 'last': '2027-11-30', 'sum': '33000000', 'sum-tax': '817850' }, ['varied', 'filed']);
    expect(p.$('pension').placeholder).toBe('예: 712,500');
    expect(why(p)[1]).toBe('그동안 뗀 국민연금과 보험료를 적지 않아서 넣지 않았습니다. 적으면 낼 세금이 줄어듭니다.');
    put(p, 'pension', '1650000');
    put(p, 'dues', '1681240');
    expect(answer(p)).toEqual(['돌려줄 세금134,770원', '소득세122,530원', '지방소득세12,240원']);
  });

  it('가족보다 자녀가 많으면 다시 적으라고 한다. 가족을 지우면 자녀도 세지 않는다', () => {
    const p = open({ last: '2027-10-31', month: '3000000', family: '1' }, ['filed']);
    put(p, 'kids', '2');
    expect([p.say('kids-say'), p.say('wait')]).toEqual(['공제받을 가족 수보다 많습니다.', '숫자를 다시 적어 주세요.']);
    put(p, 'family', '');
    expect([p.seen('kids-box'), p.seen('out')]).toEqual([false, true]);
    expect(step(p, '자녀세액공제')).toBeUndefined();
  });

  it('가족의 소득과 자녀의 나이는 그해의 것을 알려 준다', () => {
    const p = open({ last: '2026-12-31', month: '3000000', family: '1' }, ['filed'], { today: '2026-12-31' });
    expect(p.say('family-help')).toBe('2026년에 번 돈이 100만 원(급여만 있으면 500만 원)까지인 배우자, 20세까지의 자녀, 60세 이상인 부모님입니다. 본인은 빼세요.');
    expect(p.say('kids-help')).toBe('2006년부터 2016년까지 태어난 자녀입니다.');
    put(p, 'last', '2027-06-30');
    expect(p.say('family-help')).toContain('300만 원(급여만 있으면 750만 원)까지인');
    expect(p.say('kids-help')).toBe('2007년부터 2016년까지 태어난 자녀입니다.');
    put(p, 'last', '2030-06-30');
    expect(p.say('kids-help')).toBe('2010년부터 2017년까지 태어난 자녀입니다.');
  });
});

describe('그해에 다른 곳에서도 일했을 때', () => {
  it('앞 직장의 급여와 결정세액을 더해 계산하고, 글에도 적는다', () => {
    const p = open({ 'last': '2027-05-14', 'sum': '11250000', 'sum-tax': '148350', 'old': '20000000' }, ['varied']);
    expect(why(p)).toContain('앞 직장의 결정세액을 적지 않아서 0원으로 계산했습니다. 원천징수영수증을 보고 적어 주세요.');
    put(p, 'old-tax', '150000');
    expect(answer(p)).toEqual(['더 뗄 세금597,870원', '소득세543,520원', '지방소득세54,350원']);
    expect(why(p).join()).not.toContain('앞 직장');
    expect(lines(p)).toEqual([
      ['2027년 급여', '모두 더한 금액, 앞 직장 20,000,000원', '31,250,000원'],
      ['2027년 소득세', '결정세액', '841,875원'],
      ['그동안 뗀 소득세', '적은 금액, 앞 직장의 결정세액 150,000원', '298,350원'],
    ]);
    expect(rows(p, 'report')[1][2]).toBe('31,250,000원');
    expect(p.say('letter')).toContain('2027년 급여: 31,250,000원 (앞 직장에서 받은 20,000,000원을 더함, 식대처럼 세금이 안 붙는 돈은 뺌)\n');
  });

  it('세금만 적고 급여를 빠뜨리면 기다린다. 신고서를 냈으면 앞 직장의 보험료도 넣으라고 한다', () => {
    const p = open({ ...HALF, 'old-tax': '150000' });
    expect([p.say('wait'), p.seen('out')]).toEqual(['앞 직장의 급여도 적어 주세요.', false]);
    put(p, 'old', '20000000');
    expect(p.seen('out')).toBe(true);
    p.check('filed');
    expect(why(p)).toContain('앞 직장에서 뗀 국민연금과 보험료도 공제받습니다. 있으면 두 곳을 더해서 적어 주세요.');
  });
});

describe('2월에 하는 지난해 연말정산', () => {
  it('지난해 열두 달로 계산하고 A04 에 적는다. 많이 더 떼면 석 달에 나누어 뗄 수 있다고 한다', () => {
    const p = open({ month: '3000000', end: '1000000' }, ['february']);
    expect(['last-field', 'about', 'end-field'].map(p.seen)).toEqual([false, true, false]);
    expect([p.say('about'), p.say('many-help'), p.$('many').placeholder]).toEqual(['2026년에 준 급여를 2027년 2월에 계산합니다.', '적지 않으면 열두 달입니다.', '12']);
    expect(answer(p)).toEqual(['더 뗄 세금637,290원', '소득세579,300원', '지방소득세57,990원']);
    expect(why(p)).toEqual([
      '2월분 급여에서 빼고, 원천세를 낼 때 함께 냅니다.',
      '더 뗄 소득세가 10만 원을 넘어서 2월분부터 4월분 급여까지 나누어 뗄 수 있습니다(소득세법 제137조).',
      GUESS,
      '공제신고서를 받아 4대보험료만 넣어도 더 뗄 세금이 203,070원으로 줄어듭니다. 위에서 \'직원이 공제신고서를 냈어요\'를 눌러 보세요.',
    ]);
    expect(rows(p, 'report').map(x => [x[0], x[2]])).toEqual([['연말정산 (A04)', '1명'], ['총지급액', '36,000,000원'], ['소득세', '579,300원'], ['지방소득세', '57,990원']]);
    expect(p.say('until')).toBe(`3월 10일까지 신고합니다. 직원이 여럿이면 모두 더해서 적습니다. 지급명세서도 3월 10일까지 냅니다. 나누어 떼면 신고서에 적는 칸이 달라집니다. ${HALF_YEAR}`);
    expect(step(p, '본인 공제')).toEqual(['150만 원', '-1,500,000원']);
    expect(p.say('letter')).toContain('2026년 세금을 다시 계산했습니다(연말정산).');
    expect(p.say('letter')).toContain('2월분 급여에서 뺍니다.');
    expect(p.say('letter')).toContain('2027년 5월에 종합소득세를');
    expect(p.say('letter')).not.toContain('취직하시면');
  });

  it('10월부터는 다가오는 2월의 것으로 본다', () => {
    const about = today => open({}, ['february'], { today }).say('about');
    expect(['2026-12-31', '2027-01-04', '2027-09-30', '2027-10-01'].map(about)).toEqual(['2026년에 준 급여를 2027년 2월에 계산합니다.', '2026년에 준 급여를 2027년 2월에 계산합니다.', '2026년에 준 급여를 2027년 2월에 계산합니다.', '2027년에 준 급여를 2028년 2월에 계산합니다.']);
  });
});

describe('적은 것이 모자라거나 틀릴 때', () => {
  it('빠진 것을 하나씩 말한다', () => {
    const p = open(HALF);
    put(p, 'month', '월급');
    expect([p.say('wait'), p.seen('example')]).toEqual(['숫자를 다시 적어 주세요.', true]);
    put(p, 'month', '2500000');
    put(p, 'many', '13');
    expect(p.say('wait')).toBe('숫자를 다시 적어 주세요.');
    put(p, 'many', '');
    put(p, 'last', '2025-12-31');
    expect(p.say('wait')).toBe('2026년부터 일한 것을 계산합니다. 그 앞의 것은 홈택스에서 계산하세요.');
  });

  it('뒤로 가기로 되살아난 금액은 그대로 계산에 들어가고, 접어 둔 칸이 펴진다', () => {
    const cells = { last: '2027-06-30', month: '2,500,000', tax: '100,000' };
    const p = open({}, [], { restored: `for (const [id, value] of ${JSON.stringify(Object.entries(cells))}) document.getElementById(id).value = value;` });
    p.window.dispatchEvent(new p.window.Event('pageshow'));
    expect(answer(p)[0]).toBe('돌려줄 세금74,800원');
    expect([p.$('real').open, p.$('other').open]).toEqual([true, false]);
  });
});

describe('쪽의 글', () => {
  const doc = () => openPage(html, '/calc/year-end-settlement', '2027-02-03').window.document;

  it('표와 예시의 금액이 따로 계산한 것과 같다', () => {
    const d = doc();
    const table = [...d.querySelectorAll('.text table')[0].querySelectorAll('tbody tr')].map(tr => [...tr.cells].map(plain));
    expect(table).toEqual([
      ['2,236,300원', '88,800원', '170,590원', '101,770원'],
      ['2,500,000원', '117,480원', '199,760원', '127,890원'],
      ['3,000,000원', '245,340원', '379,740원', '299,870원'],
      ['3,500,000원', '419,820원', '652,970원', '298,330원'],
      ['4,000,000원', '646,650원', '1,030,890원', '321,300원'],
    ]);
    expect([...d.querySelectorAll('#example dd')].map(plain)).toEqual(['15,000,000원', '32,000원', '213,600원', '199,760원']);
    const text = plain(d.body);
    expect(text).toContain('월급 3,000,000원으로 11월까지 일했으면 271,920원을 더 뗍니다.');
    expect(text).toContain('2026년에 월급 3,000,000원을 열두 달 받았으면 637,290원입니다. 국민연금과 건강·장기요양·고용보험료만 적어 내도 203,070원으로 줄어듭니다.');
    expect(text).toContain('월급 2,500,000원을 한 번 주었으면 뗀 소득세 35,600원과 지방소득세를 모두 돌려줍니다.');
  });

  it('계산이라는 말만 쓰고, 상담이 아니라고 적는다', () => {
    const d = doc();
    d.querySelectorAll('script, style, .links').forEach(x => x.remove()); // 아래의 다른 도구 이름은 보지 않는다(가산세 계산기)
    const text = plain(d.body);
    expect(text).not.toMatch(/셈|유일|하나뿐|완벽|100%|틀림없|신고 대행|대신 신고|세무사는 못|과태료|가산세|불법/);
    expect(text).toContain('세무 상담이 아닙니다');
    expect(text).toContain('홈택스에서 계산한 금액과 다르면 홈택스의 것이 맞습니다');
    expect(text).toContain('적은 것은 저장하지 않고, 이 사이트로 넘어오지도 않습니다');
  });

  it('가리키는 자리가 있고, 법 주소가 바르다', () => {
    const d = doc();
    [...d.querySelectorAll('a[href^="#"]')].forEach(a => expect(d.getElementById(a.getAttribute('href').slice(1)), a.getAttribute('href')).toBeTruthy());
    const laws = [...d.querySelectorAll('a[href*="law.go.kr"]')].map(a => decodeURI(a.getAttribute('href')).split('/법령/')[1]);
    expect(laws.length).toBeGreaterThan(12);
    laws.forEach(x => expect(x).toMatch(/^(소득세법|소득세법시행령|조세특례제한법)\/제\d+조(의\d+)?$/));
    expect([...d.querySelectorAll('.links a')].map(a => a.getAttribute('href'))).toEqual(['/phone/payroll', ...(SHELF ? [SHELF.path] : []), '/guide/withholding-tax-return', '/guide/monthly-wage-statement', '/guide/year-end-settlement-for-shops', '/guide/insurance-when-staff-leaves', ...CALCS.map(c => c.path).filter(x => x !== '/calc/year-end-settlement'), '/tools']);
  });
});
