// @vitest-environment node
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import { openPage } from './open.js';
import { TERM, general, generalBoxes } from './vat-calc.js';
import { page } from './vat.mjs';

let html;
beforeAll(async () => {
  html = await page();
});

const IN = '2027-01-10'; // 신고하는 때
const open = (day = IN, options) => openPage(html, '/calc/vat', day, options);

// 쪽을 열고 한쪽을 고른 다음 칸을 채운다
function fill(kind, cells, day, options) {
  const p = open(day, options);
  p.check(kind);
  for (const [id, value] of Object.entries(cells)) {
    p.$(id).tagName === 'SELECT' ? p.choose(id, value) : p.write(id, value);
    p.$(id).blur();
  }
  return p;
}
const top = p => `${p.say('l-top')} ${p.say('o-top')}`;
const words = p => [...p.$('why').children].map(x => x.textContent);
const lines = p => [...p.$('lines').children].map(x => x.textContent);
// 신고서에 적을 칸. '(3) 이름: 금액 40,000,000원, 세액 4,000,000원'
const boxes = p => [...p.$('boxes').querySelectorAll('.box')].map(x => `${x.querySelector('dt').textContent}: ${[...x.querySelectorAll('button')].map(b => [...b.children].map(y => y.textContent).join(' ')).join(', ')}`);

describe('처음 열었을 때', () => {
  it('고르는 단추와 예시만 보이고, 고르면 그쪽의 칸이 나온다', () => {
    const p = open();
    expect(['kind-help', 'wait', 'example', 'general-ask', 'simple-ask', 'out', 'mine', 'late'].map(p.seen)).toEqual([true, true, true, false, false, false, false, false]);
    expect(p.say('wait')).toBe('위에서 어느 쪽인지 고르면 적을 칸이 나옵니다.');
    p.check('general');
    expect(['kind-help', 'general-ask', 'simple-ask'].map(p.seen)).toEqual([false, true, false]);
    expect(p.say('wait')).toBe('매출을 적으면 낼 돈이 여기에 나옵니다.');
    p.check('simple');
    expect(['general-ask', 'simple-ask'].map(p.seen)).toEqual([false, true]);
    expect(p.say('wait')).toBe('하시는 일을 골라 주세요.');
    p.choose('s-job', '15');
    expect([p.say('wait'), p.say('s-job-say')]).toEqual(['매출을 적으면 낼 돈이 여기에 나옵니다.', '음식점업, 소매업, 고물 수집과 판매업. 비율은 15%입니다.']);
    expect(p.noise).toEqual([]);
  });

  it('뒤로 가기로 다시 열 때 브라우저가 되살린 것은 지우고 처음부터 시작한다', () => {
    const restored = 'document.getElementById("simple").checked = true; document.getElementById("s-job").value = "30"; document.getElementById("s-opened").value = "7";';
    const p = open(IN, { restored });
    p.window.dispatchEvent(new p.window.Event('pageshow'));
    expect([p.$('simple').checked, p.$('s-job').value, p.$('s-opened').value, p.seen('kind-help')]).toEqual([false, '', '', true]);
  });
});

describe('적는 칸', () => {
  it('적는 대로 쉼표를 찍고 얼마인지 말로 되뇌며, 글자로 적어도 읽는다', () => {
    const p = open();
    p.check('general');
    p.write('g-sales', '66000000');
    expect([p.$('g-sales').value, p.say('g-sales-say'), top(p)]).toEqual(['66,000,000', '6,600만 원', '이번에 낼 부가세 약 600만 원']);
    p.write('g-cost', '3300만');
    p.enter('g-cost');
    expect([p.$('g-cost').value, p.say('g-cost-say'), top(p)]).toEqual(['33,000,000', '3,300만 원', '이번에 낼 부가세 약 300만 원']);
    p.write('g-cost', '');
    p.$('g-cost').blur();
    expect([p.$('g-cost').value, top(p)]).toEqual(['', '이번에 낼 부가세 약 600만 원']);
  });

  it('숫자가 아니거나 너무 큰 금액이면 답을 감추고 그 칸 아래에 알린다', () => {
    const p = fill('general', { 'g-sales': '66000000', 'g-card': '모름' });
    expect([p.seen('out'), p.say('wait'), p.say('g-card-say')]).toEqual([false, '금액을 다시 적어 주세요.', '금액만 적어 주세요. 예: 500,000']);
    p.write('g-card', '10000000000');
    expect([p.seen('out'), p.say('g-card-say')]).toEqual([false, '100억 원보다 적은 금액을 적어 주세요.']);
    p.write('g-card', '0');
    expect(p.seen('out')).toBe(true);
  });

  it('카드로 받은 것이 매출보다 많으면 계산하지 않는다', () => {
    const p = fill('general', { 'g-sales': '10000000', 'g-card': '11000000' });
    expect([p.seen('out'), p.say('wait')]).toEqual([false, '카드와 현금영수증이 매출보다 많습니다. 두 칸을 다시 보세요.']);
  });

  it('일반과세자로 적은 6개월 매출이 간이과세자의 1년 매출로 넘어가지 않는다', () => {
    const p = fill('general', { 'g-sales': '66000000' });
    p.check('simple');
    expect(p.$('s-sales').value).toBe('');
  });

  it('식재료 칸과 7월 칸도 글자가 보이는 너비다', () => { // 접어 둔 물음의 네모(24px) 모양이 금액 칸에 묻으면 안 된다
    expect(html).not.toMatch(/\.calc \.faq input\{/);
  });
});

describe('일반과세자의 답', () => {
  it('옷가게: 빼는 차례대로 보여 주고, 적어 둘 글이 나온다', () => {
    const p = fill('general', { 'g-sales': '66000000', 'g-card': '55000000', 'g-cost': '33000000', 'g-notice': '800000' });
    expect(top(p)).toBe('이번에 낼 부가세 약 149만 원');
    expect(words(p)).toEqual(['매출 100만 원마다 약 3만 5,000원꼴입니다.']);
    expect(lines(p)).toEqual(['매출에 든 부가세', '6,000,000원', '산 것에 든 부가세', '-3,000,000원', '카드와 현금영수증 몫', '-715,000원', '10월에 온 예정고지서', '-800,000원', '어림한 금액', '1,485,000원']);
    expect(['example', 'wait', 'mine', 'when'].map(p.seen)).toEqual([false, false, true, true]);
    expect(p.say('letter')).toBe([
      '이번에 낼 부가세 (어림): 약 149만 원',
      '2027년 1월 25일 (월)까지 신고하고 냅니다.',
      '',
      '일반과세자, 2026년 7월부터 12월까지',
      '매출: 66,000,000원',
      '카드와 현금영수증: 55,000,000원',
      '부가세를 내고 산 것: 33,000,000원',
      '10월에 온 예정고지서: 800,000원',
      '',
      '신고서에 적을 칸 (직접 신고할 때)',
      '(3) 과세 신용카드·현금영수증 발행분: 금액 50,000,000원, 세액 5,000,000원',
      '(4) 과세 기타(정규영수증 외 매출분): 금액 10,000,000원, 세액 1,000,000원',
      '(9) 매출 합계: 금액 60,000,000원, 세액 6,000,000원',
      '(10) 세금계산서 수취분 일반매입: 금액 30,000,000원, 세액 3,000,000원',
      '(19) 그 밖의 경감·공제세액: 세액 5,000원',
      '(57) 전자신고 세액공제: 세액 5,000원',
      '(20) 신용카드매출전표등 발행공제 등: 금액 55,000,000원, 세액 715,000원',
      '(24) 예정고지세액: 세액 800,000원',
      '(30) 납부할 세액: 세액 1,480,000원',
      '',
      '실제 신고 금액과 다를 수 있습니다.',
      'https://too-liz.com/calc/vat',
    ].join('\n'));
  });

  it('식당은 식재료 몫을 빼고, 한도를 넘으면 알려 준다', () => {
    const p = fill('general', { 'g-sales': '66000000', 'g-card': '60500000', 'g-cost': '22000000', 'g-notice': '500000', 'g-food': '12000000' });
    expect([top(p), lines(p).slice(4, 6)]).toEqual(['이번에 낼 부가세 약 172만 원', ['식재료 몫', '-990,825원']]);
    expect(lines(p).at(-1)).toBe('1,722,670원');
    p.write('g-food', '60000000');
    expect(words(p)).toContain('식재료가 매출에 견주어 많아 한도까지만 넣었습니다.');
  });

  it('산 것이 더 많으면 돌려받을 수 있는 돈을 보이고 낼 날은 글에 적지 않는다', () => {
    const p = fill('general', { 'g-sales': '22000000', 'g-card': '22000000', 'g-cost': '55000000' });
    expect(top(p)).toBe('돌려받을 수 있는 돈 약 300만 원');
    expect(words(p)).toEqual(['산 것에 든 부가세가 더 많습니다. 금액은 신고한 뒤에 정해집니다.', '산 것이 매출보다 많습니다. 0을 빠뜨리지 않았는지 한 번 더 보세요.', '7월 뒤에 부가세를 이미 돌려받으셨으면 이 금액은 맞지 않습니다.']);
    expect(p.say('letter')).not.toContain('까지 신고하고');
  });

  it('고지서가 더 많으면 더 낼 돈이 없다고만 하고 돌려받는다고 하지 않는다', () => {
    const p = fill('general', { 'g-sales': '88000000', 'g-card': '88000000', 'g-cost': '77000000', 'g-notice': '600000' });
    expect(top(p)).toBe('이번에 낼 부가세 0원');
    expect(words(p)[0]).toBe('더 낼 돈이 없습니다. 예정고지서 금액이 이번 세금보다 약 60만 원 많습니다. 돌려받을 돈이 있는지는 신고할 때 나옵니다. 그래도 신고는 하셔야 합니다.');
    expect(words(p)[1]).toBe('카드 몫은 이번 세금까지만 뺍니다.');
    expect(lines(p).slice(-2)).toEqual(['남는 돈', '600,000원']);
  });

  it('판 것이 없으면 0을 적을 수 있고, 그래도 신고하라고 한다', () => {
    const p = fill('general', { 'g-sales': '0' });
    expect([p.$('g-sales').value, top(p), words(p)]).toEqual(['0', '이번에 낼 부가세 0원', ['낼 돈이 없습니다. 그래도 신고는 하셔야 합니다.']]);
  });

  it('카드 매출이 아주 많으면 한 해 한도를 알려 준다', () => {
    const p = fill('general', { 'g-sales': '880000000', 'g-card': '800000000', 'g-cost': '550000000' });
    expect(top(p)).toBe('이번에 낼 부가세 약 2,000만 원');
    expect(words(p).slice(1)).toEqual(['카드 몫은 한 해 1,000만 원까지만 뺍니다.', '상반기까지 더한 카드 매출이 약 7억 6,900만 원을 넘으면 낼 돈이 이보다 많습니다.']);
  });
});

describe('간이과세자의 답', () => {
  it('미용실: 7월에 나온 부가세까지 뺀다', () => {
    const p = fill('simple', { 's-job': '30', 's-sales': '90000000', 's-card': '60000000', 's-cost': '20000000', 's-paid': '600000' });
    expect(top(p)).toBe('이번에 낼 부가세 약 122만 원');
    expect(lines(p)).toEqual(['매출의 3%', '2,700,000원', '산 것의 0.5%', '-100,000원', '카드와 현금영수증 몫', '-780,000원', '7월에 나온 부가세', '-600,000원', '어림한 금액', '1,220,000원']);
    expect(p.$('s-more').open).toBe(false);
    expect(p.say('letter')).toContain('간이과세자, 미용실, 수리점, 공사, 운수\n매출: 90,000,000원');
  });

  it('4,800만 원보다 적으면 0원이고, 문을 연 달을 고르는 칸을 펼쳐 준다', () => {
    const p = fill('simple', { 's-job': '15', 's-sales': '30000000', 's-card': '20000000', 's-cost': '5000000' });
    expect(top(p)).toBe('이번에 낼 부가세 0원');
    expect(words(p)).toEqual([
      '낼 돈이 없습니다. 1년 매출이 4,800만 원보다 적기 때문입니다. 그래도 신고는 하셔야 합니다.',
      '2026년에 문을 여셨거나 7월에 간이과세자로 바뀌셨으면 바로 위에서 그 달을 골라 주세요. 낼 돈이 나올 수 있습니다.',
    ]);
    expect([p.$('s-more').open, p.seen('lines')]).toEqual([true, false]);
    p.choose('s-opened', '7');
    expect([top(p), lines(p).at(-1)]).toEqual(['이번에 낼 부가세 약 17만 원', '165,000원']);
    expect(words(p)).toContain('7월에 일반과세자에서 바뀌셨으면 그때 가지고 있던 물건 때문에 낼 돈이 더 있을 수 있습니다.');
  });

  it('적는 동안에는 칸을 펼치지 않는다', () => {
    const p = open();
    p.check('simple');
    p.choose('s-job', '15');
    p.write('s-sales', '6');
    expect(p.$('s-more').open).toBe(false);
  });

  it('1년 치로 늘려 모자라면 늘린 금액을 보여 준다', () => {
    const p = fill('simple', { 's-job': '15', 's-sales': '23999999', 's-opened': '7' });
    expect(words(p)[0]).toBe('낼 돈이 없습니다. 1년 치로 늘린 매출 47,999,998원이 4,800만 원보다 적기 때문입니다. 그래도 신고는 하셔야 합니다.');
  });

  it('부동산을 빌려주는 분에게는 보증금을 알려 준다', () => {
    const p = fill('simple', { 's-job': '40', 's-sales': '60000000' });
    expect(words(p)).toContain('보증금을 받고 부동산을 빌려주시면 낼 돈이 이보다 많습니다.');
  });
});

describe('글 보내기', () => {
  it('복사하면 글이 그대로 담기고, 금액을 바꾸면 앞에 한 말을 치운다', async () => {
    const p = fill('general', { 'g-sales': '66000000' });
    await p.press('copy');
    expect([p.clipboard, p.say('said')]).toEqual([[p.say('letter')], '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.']);
    p.write('g-sales', '77000000');
    expect(p.say('said')).toBe('');
  });
});

describe('기한과 글', () => {
  it('기한이 지난 다음 날부터는 지났다고 알리고 언제까지는 보이지 않는다', () => {
    for (const [day, late] of [[TERM.due, false], ['2027-01-26', true]]) {
      const p = fill('general', { 'g-sales': '66000000' }, day);
      expect([p.seen('late'), p.seen('when'), p.seen('file'), p.say('letter').includes('까지 신고하고')]).toEqual([late, !late, !late, !late]);
    }
  });

  it('쪽에 적힌 예시의 금액은 계산과 같다', () => {
    const sum = general({ sales: 66e6, card: 55e6, cost: 33e6, notice: 800e3 });
    const { document } = new JSDOM(html).window;
    const shown = [...document.querySelectorAll('#example dd')].map(x => Number(x.textContent.replace(/[원,]/g, '')));
    expect(shown).toEqual([sum.out, -sum.paid, -sum.card, -sum.notice, sum.due]);
  });

  it('물음마다 답이 있고, 확인하지 못한 말은 적지 않는다', () => {
    const { document } = new JSDOM(html).window;
    const asked = [...document.querySelectorAll('.text details')];
    expect(asked.length).toBeGreaterThan(8);
    expect(asked.every(d => d.textContent.length > d.querySelector('summary').textContent.length + 20)).toBe(true);
  });

  it('제목은 40자, 설명은 80자를 넘지 않고, 쓰지 않기로 한 글자와 말이 없다', () => {
    const { document } = new JSDOM(html).window;
    expect(document.title.length).toBeLessThanOrEqual(40);
    expect(document.querySelector('meta[name=description]').content.length).toBeLessThanOrEqual(80);
    for (const node of document.querySelectorAll('script:not([type]), style')) {
      node.remove();
    }
    expect(document.documentElement.innerHTML).not.toMatch(/[\u2018\u2019\u201C\u201D\u2013\u2014\u2026]|셈|최고|완벽|법적 효력|절세|빼 줍니다|1544|손택스|모의|undefined|NaN/);
    expect(document.querySelectorAll('h1')).toHaveLength(1);
    expect(document.querySelector('.calc a[href^="#"]').getAttribute('href')).toBe(`#${document.querySelector('.text h2').id}`);
  });

  it('적은 것은 이 창의 저장소에만 두고 주소, 쪽 제목, 콘솔, 바깥 어디에도 남기지 않는다', async () => {
    const p = fill('simple', { 's-job': '30', 's-sales': '87654321' });
    await p.press('copy');
    const { document, localStorage, sessionStorage, location } = p.window;
    expect([location.href, document.cookie, localStorage.length, Object.keys(sessionStorage)]).toEqual(['https://too-liz.com/calc/vat', '', 0, ['too-liz.vat']]);
    expect(p.noise).toEqual([]);
    expect(html.slice(html.lastIndexOf('<script>'))).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|indexedDB|new Image|console\./);
  });
});

describe('신고서에 적을 칸', () => {
  it('일반과세자: 부가세를 뺀 금액과 세액을 칸마다 보여 주고, 나누어 적으면 칸이 나뉜다', () => {
    const p = fill('general', { 'g-sales': '66000000', 'g-card': '44000000', 'g-cost': '33000000', 'g-notice': '800000', 'g-food': '10900000' });
    expect(boxes(p)).toEqual([
      '(3) 과세 신용카드·현금영수증 발행분: 금액 40,000,000원, 세액 4,000,000원',
      '(4) 과세 기타(정규영수증 외 매출분): 금액 20,000,000원, 세액 2,000,000원',
      '(9) 매출 합계: 금액 60,000,000원, 세액 6,000,000원',
      '(10) 세금계산서 수취분 일반매입: 금액 30,000,000원, 세액 3,000,000원',
      '(15) 그 밖의 공제매입세액: 금액 10,900,000원, 세액 900,000원',
      '(46) 의제매입세액: 금액 10,900,000원, 세액 900,000원',
      '(19) 그 밖의 경감·공제세액: 세액 5,000원',
      '(57) 전자신고 세액공제: 세액 5,000원',
      '(20) 신용카드매출전표등 발행공제 등: 금액 44,000,000원, 세액 572,000원',
      '(24) 예정고지세액: 세액 800,000원',
      '(30) 납부할 세액: 세액 723,000원',
    ]);
    const before = top(p);
    p.write('g-invoice', '22000000');
    p.write('g-paper', '11000000');
    expect(boxes(p).filter(x => /^\((1|4|10|15|44)\)/.test(x))).toEqual([
      '(1) 과세 세금계산서 발급분: 금액 20,000,000원, 세액 2,000,000원',
      '(10) 세금계산서 수취분 일반매입: 금액 20,000,000원, 세액 2,000,000원',
      '(15) 그 밖의 공제매입세액: 금액 20,900,000원, 세액 1,900,000원',
      '(44) 신용카드매출전표등 수령명세서 제출분 일반매입: 금액 10,000,000원, 세액 1,000,000원',
    ]);
    expect(top(p)).toBe(before);
  });

  it('나누어 적은 것이 모두보다 많으면 칸 대신 까닭을 보여 주고, 낼 돈은 그대로 둔다', () => {
    const p = fill('general', { 'g-sales': '66000000', 'g-card': '55000000', 'g-cost': '1100000', 'g-invoice': '22000000' });
    expect([p.seen('boxes'), p.seen('boxes-wrong'), p.seen('out')]).toEqual([false, true, true]);
    p.write('g-invoice', '0');
    p.write('g-paper', '2200000');
    expect(p.say('boxes-wrong')).toContain('산 것 모두보다 많습니다');
    p.write('g-paper', '');
    expect([p.seen('boxes'), p.seen('boxes-wrong')]).toEqual([true, false]);
  });

  it('끝수가 있어도 매출 칸을 더하면 합계와 맞고, 매입 칸을 더하면 빼는 세금과 맞는다', () => {
    const n = { sales: 12345679, card: 5000003, invoice: 3333331, cost: 7777777, paper: 1111113, food: 1234567 };
    const sum = general(n);
    const by = Object.fromEntries(generalBoxes(n, sum).map(([no, , amount, tax]) => [no, [amount, tax]]));
    for (const i of [0, 1]) {
      expect(by[1][i] + by[3][i] + by[4][i]).toBe(by[9][i]);
      expect(by[44][i] + by[46][i]).toBe(by[15][i]);
    }
    expect(by[9][1] - by[10][1] - by[15][1]).toBe(sum.tax);
  });

  it('산 것이 더 많으면 환급받을 세액이다', () => {
    const p = fill('general', { 'g-sales': '11000000', 'g-cost': '22000000' });
    expect(boxes(p).at(-1)).toBe('(30) 환급받을 세액: 세액 1,005,000원');
  });

  it('간이과세자: 하는 일마다 칸이 다르고, 부가세가 든 금액을 적는다', () => {
    const p = fill('simple', { 's-job': '15', 's-sales': '80000000', 's-card': '60000000', 's-cost': '40000000' });
    expect(['ask-invoice', 'ask-paper'].map(p.seen)).toEqual([true, false]);
    expect(boxes(p)).toEqual([
      '(5) 매출 (부가가치율 15%): 금액 80,000,000원, 세액 1,200,000원',
      '(15) 매입세금계산서등 수취세액공제: 금액 40,000,000원, 세액 200,000원',
      '(19) 전자신고 세액공제: 세액 5,000원',
      '(22) 신용카드매출전표등 발행세액공제: 금액 60,000,000원, 세액 780,000원',
      '(29) 차감 납부할 세액: 세액 215,000원',
      '신용카드와 현금영수증: 금액 60,000,000원',
      '그 밖: 금액 20,000,000원',
    ]);
    p.write('g-invoice', '11000000');
    expect(boxes(p).slice(-3)).toEqual(['세금계산서를 끊은 것: 금액 11,000,000원', '신용카드와 현금영수증: 금액 60,000,000원', '그 밖: 금액 9,000,000원']);
    p.choose('s-job', '40');
    expect(boxes(p)[0]).toMatch(/^\(9\) /);
  });

  it('매출이 적어 내지 않는 간이과세자에게는 금액만 보여 준다', () => {
    const p = fill('simple', { 's-job': '30', 's-sales': '30000000' });
    expect(boxes(p)).toEqual(['(8) 매출 (부가가치율 30%): 금액 30,000,000원', '그 밖: 금액 30,000,000원']);
    expect(p.say('boxes-help')).toContain('낼 돈이 없는 가게도 매출은 적어서 신고합니다.');
  });
});
