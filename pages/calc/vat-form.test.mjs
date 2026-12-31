// @vitest-environment node
// 매출을 받은 곳마다 나누어 적기, 신고서에 적을 칸, 함께 내는 서류, 이 창에 남겨 두기
import { beforeAll, describe, expect, it } from 'vitest';
import { openPage } from './open.js';
import { SELF, TERM, filed, gather, general, generalBoxes, simple, simpleBoxes } from './vat-calc.js';
import { APPS, boxes as formBoxes, papers, soldLines } from './vat-form.js';
import { page } from './vat.mjs';

let html;
beforeAll(async () => {
  html = await page();
});

const KEY = 'too-liz.vat';
const open = (day = '2027-01-10', options) => openPage(html, '/calc/vat', day, options);
function fill(p, cells) {
  for (const [id, value] of Object.entries(cells)) {
    p.$(id).tagName === 'SELECT' ? p.choose(id, value) : p.write(id, String(value));
    p.$(id).blur();
  }
  return p;
}
function start(kind, cells = {}, byPlace = true, day, options) {
  const p = open(day, options);
  p.check(kind);
  byPlace && p.check('way-parts');
  return fill(p, cells);
}
const top = p => `${p.say('l-top')} ${p.say('o-top')}`;
const boxes = p => [...p.$('boxes').querySelectorAll('.box')].map(x => `${x.querySelector('dt').textContent}: ${[...x.querySelectorAll('button')].map(b => [...b.children].map(y => y.textContent).join(' ')).join(', ')}`);
const box = (p, no) => boxes(p).find(x => x.startsWith(`(${no})`));
const files = p => [...p.$('papers').children].map(x => `${x.querySelector('b').textContent}: ${x.textContent.slice(x.querySelector('b').textContent.length)}`);

// 지어낸 분식집. 홈택스에 나온 것과 앱에 나온 것
const SHOP = { 'p-till': 22000000, 'p-slip': 3300000, 'p-baemin-card': 16500000, 'p-baemin-etc': 1100000, 'p-coupang-card': 8800000, 'p-yogiyo-card': 2200000, 'p-yogiyo-etc': 220000, 'p-left': 880000 };

describe('매출을 받은 곳마다 나누어 적기', () => {
  it('어느 쪽인지 고르면 적는 방법을 묻고, 따로 적기를 고르면 한 금액으로 적는 칸을 감춘다', () => {
    const p = open();
    expect(['way-ask', 'parts'].map(p.seen)).toEqual([false, false]);
    p.check('general');
    expect(['way-ask', 'parts', 'g-sales', 'g-card'].map(p.seen)).toEqual([true, false, true, true]);
    p.check('way-parts');
    expect(['parts', 'g-sales', 'g-card', 'g-cost'].map(p.seen)).toEqual([true, false, false, true]);
    expect(p.say('parts-when')).toBe('2026년 7월부터 12월까지');
    p.check('simple');
    expect(['parts', 's-sales', 's-card', 's-cost', 'job-ask'].map(p.seen)).toEqual([true, false, false, true, true]);
    expect(p.say('parts-when')).toBe('2026년 1월부터 12월까지');
  });

  it('분식집: 앱의 카드는 (3)에, 기타와 현금은 (4)에 더해지고 낼 돈까지 나온다', () => {
    const p = start('general', { ...SHOP, 'g-cost': 25300000, 'g-food': 8720000, 'g-paper': 3300000 });
    expect(p.say('parts-sum')).toBe('더한 매출 55,000,000원, 그중 카드와 현금영수증 52,800,000원');
    expect(top(p)).toBe('이번에 낼 부가세 약 129만 원');
    expect(boxes(p)).toEqual([
      '(3) 과세 신용카드·현금영수증 발행분: 금액 48,000,000원, 세액 4,800,000원',
      '(4) 과세 기타(정규영수증 외 매출분): 금액 2,000,000원, 세액 200,000원',
      '(9) 매출 합계: 금액 50,000,000원, 세액 5,000,000원',
      '(10) 세금계산서 수취분 일반매입: 금액 20,000,000원, 세액 2,000,000원',
      '(15) 그 밖의 공제매입세액: 금액 11,720,000원, 세액 1,020,000원',
      '(44) 신용카드매출전표등 수령명세서 제출분 일반매입: 금액 3,000,000원, 세액 300,000원',
      '(46) 의제매입세액: 금액 8,720,000원, 세액 720,000원',
      '(19) 그 밖의 경감·공제세액: 세액 5,000원',
      '(57) 전자신고 세액공제: 세액 5,000원',
      '(20) 신용카드매출전표등 발행공제 등: 금액 52,800,000원, 세액 686,400원',
      '(30) 납부할 세액: 세액 1,288,600원',
    ]);
    expect([...p.$('boxes').querySelectorAll('h3')].map(x => x.textContent)).toEqual(['과세표준 및 매출세액', '매입세액', '경감·공제세액']);
    expect([...p.$('boxes').querySelectorAll('.box.in dt b')].map(x => x.textContent)).toEqual(['(44)', '(46)', '(57)']); // 4쪽에 적는 칸은 들여서 보여 준다
    expect(p.say('letter')).toContain([
      '매출: 55,000,000원',
      '- 홈택스에 나온 신용카드: 22,000,000원',
      '- 홈택스에 나온 현금영수증: 3,300,000원',
      '- 배달의민족 카드: 16,500,000원',
      '- 배달의민족 기타: 1,100,000원',
      '- 쿠팡이츠 카드: 8,800,000원',
      '- 요기요 카드: 2,200,000원',
      '- 요기요 기타: 220,000원',
      '- 영수증 없이 받은 것: 880,000원',
      '카드와 현금영수증: 52,800,000원',
    ].join('\n'));
    expect(p.noise).toEqual([]);
  });

  it('한 금액으로 적은 것과 따로 적은 것의 낼 돈이 같다', () => {
    const one = start('general', { 'g-sales': 55000000, 'g-card': 52800000, 'g-cost': 25300000 }, false);
    const many = start('general', { ...SHOP, 'g-cost': 25300000 });
    expect([many.say('o-top'), many.say('lines')]).toEqual([one.say('o-top'), one.say('lines')]);
    many.check('way-whole'); // 되돌리면 따로 적은 매출은 쓰지 않는다. 적은 것은 남아 있다
    expect(many.say('wait')).toBe('매출을 적으면 낼 돈이 여기에 나옵니다.');
    many.check('way-parts');
    expect(many.say('o-top')).toBe(one.say('o-top'));
  });

  it('세금계산서를 끊은 것은 (1)로 가고, 매출 가운데 세금계산서를 묻는 칸은 또 나오지 않는다', () => {
    const p = start('general', { 'p-till': 11000000, 'p-bill': 5500000 });
    expect([box(p, 1), p.seen('ask-invoice'), p.seen('ask-paper')]).toEqual(['(1) 과세 세금계산서 발급분: 금액 5,000,000원, 세액 500,000원', false, true]);
  });

  it('간이과세자는 모두 더해 한 칸에 적고 3쪽에 나누어 적는다', () => {
    const p = start('simple', { 's-job': '15', ...SHOP, 'p-bill': 1100000, 's-cost': 20000000 });
    // 56,100,000 의 1.5% 841,500 에서 100,000, 5,000, 686,400 을 뺀다
    expect(boxes(p)).toEqual([
      '(5) 매출 (부가가치율 15%): 금액 56,100,000원, 세액 841,500원',
      '(15) 매입세금계산서등 수취세액공제: 금액 20,000,000원, 세액 100,000원',
      '(19) 전자신고 세액공제: 세액 5,000원',
      '(22) 신용카드매출전표등 발행세액공제: 금액 52,800,000원, 세액 686,400원',
      '(29) 차감 납부할 세액: 세액 50,100원',
      '세금계산서를 끊은 것: 금액 1,100,000원',
      '신용카드와 현금영수증: 금액 52,800,000원',
      '그 밖: 금액 2,200,000원',
    ]);
    expect(p.seen('split')).toBe(false);
  });

  it('카드 몫을 못 빼는 가게는 (3)에는 적고 1.3%는 빼지 않는다', () => {
    const p = start('general', { 'p-till': 11000000 });
    expect([top(p), box(p, 20)]).toEqual(['이번에 낼 부가세 약 86만 원', '(20) 신용카드매출전표등 발행공제 등: 금액 11,000,000원, 세액 143,000원']);
    p.check('no-credit');
    expect([top(p), box(p, 20), box(p, 3)]).toEqual(['이번에 낼 부가세 약 100만 원', undefined, '(3) 과세 신용카드·현금영수증 발행분: 금액 10,000,000원, 세액 1,000,000원']);
  });

  it('못 읽는 금액이 하나라도 있으면 답을 감추고, 더한 금액이 100억 원을 넘으면 알린다', () => {
    const p = start('general', { 'p-till': 11000000, 'p-other-etc': '모름' });
    expect([p.seen('out'), p.say('wait'), p.say('p-other-etc-say'), p.seen('parts-sum')]).toEqual([false, '금액을 다시 적어 주세요.', '금액만 적어 주세요. 예: 500,000', false]);
    fill(p, { 'p-other-etc': '', 'p-slip': 9999999999, 'p-left': 1 });
    expect([p.seen('out'), p.say('wait')]).toEqual([false, '더한 매출이 100억 원을 넘습니다. 금액을 다시 보세요.']);
  });

  it('적은 금액을 말로 되뇐다. 나란한 두 칸은 어느 칸인지도 적는다', () => {
    const p = start('general', { 'p-till': '2200만', 'p-baemin-card': '1650만', 'p-baemin-etc': 1100000 });
    expect(['p-till', 'p-baemin-card', 'p-baemin-etc', 'p-coupang-card'].map(id => p.say(`${id}-say`))).toEqual(['2,200만 원', '카드 1,650만 원', '기타 110만 원', '']);
    expect(p.$('p-baemin-card').getAttribute('aria-label')).toBe('배달의민족, 카드');
  });

  it('4,800만 원보다 적은 간이과세자에게는 따로 적었을 때도 문을 연 달을 펼쳐 준다', () => {
    const p = start('simple', { 's-job': '15', 'p-till': 30000000 });
    expect([p.say('o-top'), p.$('s-more').open]).toEqual(['0원', true]);
  });
});

describe('신고서에 적을 칸', () => {
  it('오래 쓰는 것은 세금계산서면 (12), 카드면 (45)로 나뉘고 낼 돈은 그대로다', () => {
    const p = start('general', { 'g-sales': 66000000, 'g-cost': 33000000, 'g-paper': 5500000 }, false);
    const before = top(p);
    fill(p, { 'g-asset': 11000000, 'g-asset-paper': 2200000 });
    expect([10, 12, 15, 44, 45].map(no => box(p, no))).toEqual([
      '(10) 세금계산서 수취분 일반매입: 금액 15,000,000원, 세액 1,500,000원',
      '(12) 세금계산서 수취분 고정자산 매입: 금액 10,000,000원, 세액 1,000,000원',
      '(15) 그 밖의 공제매입세액: 금액 5,000,000원, 세액 500,000원',
      '(44) 신용카드매출전표등 수령명세서 제출분 일반매입: 금액 3,000,000원, 세액 300,000원',
      '(45) 신용카드매출전표등 수령명세서 제출분 고정자산매입: 금액 2,000,000원, 세액 200,000원',
    ]);
    expect(top(p)).toBe(before);
    fill(p, { 'g-asset': 33000000 });
    expect([p.seen('boxes'), p.say('boxes-wrong')]).toEqual([false, '세금계산서를 받고 산 오래 쓰는 것이 산 것보다 많습니다. 위의 부가세를 내고 산 것에도 넣어 주세요.']);
    fill(p, { 'g-asset': '', 'g-asset-paper': 6600000 });
    expect(p.say('boxes-wrong')).toBe('카드로 산 오래 쓰는 것이 카드로 산 것 모두보다 많습니다. 카드로 산 것에도 넣어 주세요.');
    expect([p.seen('papers-box'), p.say('letter').includes('신고서에 적을 칸')]).toEqual([false, false]);
  });

  it('직접 신고할 때 빼는 5,000원은 칸에만 넣고, 기한이 지나면 넣지 않는다', () => {
    const cells = { 'g-sales': 66000000 };
    const p = start('general', cells, false, TERM.due);
    expect([p.say('lines').includes('5,000원'), box(p, 19), box(p, 30)]).toEqual([false, '(19) 그 밖의 경감·공제세액: 세액 5,000원', '(30) 납부할 세액: 세액 5,995,000원']);
    expect(p.say('boxes-help')).toContain('(19)는 사장님이 직접 전자신고할 때 빼는 5,000원입니다.');
    const late = start('general', cells, false, '2027-01-26');
    expect([box(late, 19), box(late, 30)]).toEqual([undefined, '(30) 납부할 세액: 세액 6,000,000원']);
    expect(late.say('boxes-help')).toContain('기한이 지나서 더 붙는 돈은 (29)에 적습니다.');
  });

  it('금액을 누르면 쉼표 없는 숫자만 복사하고 누른 자리에 표시가 남는다', async () => {
    const p = start('general', SHOP);
    const [amount, tax] = p.$('boxes').querySelectorAll('button');
    tax.querySelector('b').click(); // 단추 안의 글자를 눌러도 된다
    await new Promise(resolve => setTimeout(resolve));
    expect([p.clipboard, p.say('copied'), tax.classList.contains('done'), amount.classList.contains('done')]).toEqual([['4800000'], '복사했습니다. 4,800,000', true, false]);
    expect([p.seen('hand-say'), p.seen('hand-text')]).toEqual([false, false]);
    p.window.document.dispatchEvent(new p.window.Event('visibilitychange')); // 홈택스에 붙여 넣고 돌아와도 어디까지 했는지 남아 있다
    expect(p.$('boxes').querySelectorAll('.done')).toHaveLength(1);
    p.write('g-cost', '1100000'); // 숫자가 달라지면 처음부터 다시 옮겨 적어야 한다
    expect(p.$('boxes').querySelectorAll('.done')).toHaveLength(0);
  });

  it('저절로 복사되지 않는 앱에서는 누른 칸 아래에 숫자를 보여 주고, 금액을 고치면 치운다', async () => {
    const p = start('general', SHOP, true, undefined, { copies: false });
    const first = p.$('boxes').querySelector('button');
    first.click();
    await new Promise(resolve => setTimeout(resolve));
    expect([p.seen('hand-say'), p.seen('hand-text'), p.$('hand-text').value, p.$('hand').parentNode === first.closest('.box'), first.classList.contains('done')]).toEqual([true, true, '48000000', true, false]);
    p.write('p-till', '33000000');
    expect([p.seen('hand-say'), p.seen('hand-text'), p.$('hand').parentNode.contains(p.$('boxes'))]).toEqual([false, false, true]);
    expect(p.noise).toEqual([]);
  });
});

describe('함께 내는 서류', () => {
  it('일반과세자: 적은 것에 맞는 서류만, 합계가 같은 칸과 함께 보여 준다', () => {
    const p = start('general', { ...SHOP, 'p-bill': 2200000, 'g-cost': 25300000, 'g-food': 8720000, 'g-paper': 3300000, 'g-asset': 5500000, 'g-asset-paper': 1100000 });
    expect(files(p)).toEqual([
      '신용카드매출전표등 발행금액 집계표: 신용카드 49,500,000원, 현금영수증 3,300,000원입니다. 부가세를 빼지 않은 금액입니다.',
      '매출처별 세금계산서합계표: 세금계산서를 끊은 곳마다 적습니다. 합계가 (1)과 같습니다.',
      '매입처별 세금계산서합계표: 세금계산서를 받은 곳마다 적습니다. 합계가 (10)과 (12)를 더한 것과 같습니다.',
      '신용카드매출전표등 수령명세서: 카드와 현금영수증으로 산 것입니다. 합계가 (44)와 (45)를 더한 것과 같습니다.',
      '의제매입세액 공제신고서: 부가세 없이 산 식재료입니다. (46)에 적을 금액이 여기서 나옵니다. 계산서나 카드로 산 명세도 함께 냅니다.',
      '건물 등 감가상각자산 취득명세서: 오래 쓰는 것입니다. 합계가 (12)와 (45)를 더한 것과 같습니다.',
      '사업장현황명세서: 음식점, 숙박업, 서비스업이면 냅니다.',
    ]);
  });

  it('한 금액으로 적었으면 카드와 현금영수증을 나누어 적으라고 한다', () => {
    const p = start('general', { 'g-sales': 11000000, 'g-card': 5500000 }, false);
    expect(files(p)[0]).toBe('신용카드매출전표등 발행금액 집계표: 모두 5,500,000원입니다. 신용카드와 현금영수증으로 나누어 적으세요. 부가세를 빼지 않은 금액입니다.');
  });

  it('간이과세자에게는 발행금액 집계표를 내라고 하지 않는다', () => { // 시행규칙 제74조 제2항에 없다
    const p = start('simple', { 's-job': '15', ...SHOP, 's-cost': 20000000 });
    expect(files(p).map(x => x.split(':')[0])).toEqual(['매입처별 세금계산서합계표', '신용카드매출전표등 수령명세서', '사업장현황명세서']);
  });

  it('판 것도 산 것도 없으면 서류를 적지 않는다', () => {
    const p = start('general', { 'g-sales': 0 }, false);
    expect([boxes(p), p.seen('papers-box')]).toEqual([['(9) 매출 합계: 금액 0원, 세액 0원', '(30) 납부할 세액: 세액 0원'], false]);
  });
});

describe('이 창에 남겨 두기', () => {
  const kept = p => p.window.sessionStorage.getItem(KEY);
  const again = (value, day) => open(day, { restored: `sessionStorage.setItem('${KEY}', ${JSON.stringify(value)});` });

  it('다시 열면 고른 것과 적은 것이 그대로다', () => {
    const p = start('general', { ...SHOP, 'g-cost': 25300000, 'g-paper': 3300000 });
    p.check('no-credit');
    const q = again(kept(p));
    expect([top(q), boxes(q), q.$('way-parts').checked, q.$('no-credit').checked, q.$('p-baemin-card').value]).toEqual([top(p), boxes(p), true, true, '16,500,000']);
    q.window.dispatchEvent(new q.window.Event('pageshow'));
    expect([top(q), q.noise]).toEqual([top(p), []]);
    const r = again(kept(start('simple', { 's-job': '30', 's-sales': 90000000, 's-paid': 600000, 's-opened': '3' }, false)));
    r.window.dispatchEvent(new r.window.Event('pageshow'));
    expect([r.$('s-job').value, r.$('s-opened').value, r.$('s-sales').value, r.$('s-more').open, r.seen('out')]).toEqual(['30', '3', '90,000,000', true, true]);
  });

  it('아무것도 적지 않으면 남기지 않고, 지난 신고 때의 것과 망가진 것은 쓰지 않는다', () => {
    expect(kept(open())).toBe(null);
    const old = { ...JSON.parse(kept(start('general', { 'g-sales': 66000000 }, false))), due: '2026-07-27' };
    for (const text of [JSON.stringify(old), '{', 'null', '{"due":"2027-01-25","texts":[],"choices":[]}']) {
      const p = again(text);
      expect([p.seen('kind-help'), p.$('g-sales').value, p.noise]).toEqual([true, '', []]);
    }
  });

  it('모두 지우면 처음으로 돌아가고, 되돌리면 그대로 돌아온다', async () => {
    const p = start('general', { ...SHOP, 'g-cost': 25300000 });
    const [before, saved] = [top(p), kept(p)];
    await p.press('wipe');
    expect([p.seen('kind-help'), p.$('p-till').value, p.$('way-whole').checked, p.seen('emptied'), p.seen('mine'), kept(p)]).toEqual([true, '', true, true, false, null]);
    await p.press('undo');
    expect([top(p), p.seen('emptied'), kept(p)]).toEqual([before, false, saved]);
    const blank = open();
    await blank.press('wipe');
    expect([blank.seen('emptied'), blank.noise]).toEqual([false, []]); // 지운 것이 없으면 지웠다고 하지 않는다
  });
});

describe('셈', () => {
  const apps = [{ card: 100, etc: 10 }, { card: 200, etc: 20 }, { card: 0, etc: 0 }, { card: 300, etc: 30 }];

  it('앱의 카드는 신용카드에, 기타는 매출에만 더한다', () => {
    expect(APPS).toHaveLength(4);
    expect(gather({ till: 1000, slip: 5000, invoice: 70000, left: 900000, apps })).toEqual({ credit: 1600, slip: 5000, invoice: 70000, card: 6600, sales: 976660 });
    expect(soldLines({ till: 0, slip: 0, invoice: 0, left: 0, apps }).map(([name]) => name)).toEqual(['배달의민족 카드', '배달의민족 기타', '쿠팡이츠 카드', '쿠팡이츠 기타', '그 밖의 앱, 온라인 장터 카드', '그 밖의 앱, 온라인 장터 기타']);
  });

  it('카드 몫은 5,000원을 뺀 나머지까지만 뺀다', () => { // 부가가치세법 제46조 제2항, 조세특례제한법 제104조의8 제2항
    const n = { rate: 15, sales: 49000000, card: 49000000, cost: 0 }; // 세금 735,000원, 1.3%는 637,000원
    expect(filed(n, simple(n))).toEqual({ off: 5000, card: 637000, due: 93000 });
    const less = { rate: 15, sales: 49000000, card: 49000000, cost: 20000000 }; // 세금 635,000원
    expect(filed(less, simple(less))).toEqual({ off: 5000, card: 630000, due: 0 });
    const none = { rate: 15, sales: 49000000, card: 49000000, cost: 146500000 }; // 세금 2,500원. 간이과세자는 남은 세금까지만 뺀다
    expect(filed(none, simple(none))).toEqual({ off: 2500, card: 0, due: 0 });
    const small = { sales: 11000000, card: 11000000, cost: 10980000 }; // 일반과세자는 모자란 만큼 돌려받는다. 세금 1,819원
    expect(filed(small, general(small))).toEqual({ off: 5000, card: 0, due: -3181 });
    expect(filed({ sales: 0 }, general({ sales: 0 }))).toEqual({ off: 0, card: 0, due: 0 }); // 판 것도 산 것도 없으면 없다
    expect(filed({ ...n, late: true }, simple(n))).toEqual({ off: 0, card: 637000, due: 98000 });
    expect(SELF).toBe(5000);
  });

  // 아무 금액이나 넣어도 신고서의 더하기가 맞는지. 씨를 정해 두어 늘 같은 금액이다
  it('칸을 더하면 합계와 맞고, 마지막 칸은 위의 칸들로 다시 셈한 것과 같다', () => {
    let seed = 20270125;
    const random = (most) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % 3 === 0 ? 0 : Math.floor(seed / 2147483648 * most);
    };
    for (let i = 0; i < 3000; i++) {
      const lines = { till: random(9e7), slip: random(2e7), invoice: random(5e7), left: random(1e7), apps: APPS.map(() => ({ card: random(4e7), etc: random(3e6) })) };
      const paper = random(3e7);
      const asset = random(2e7);
      const n = { ...gather(lines), paper, asset, assetPaper: Math.min(paper, random(4e7)), cost: paper + asset + random(9e7), food: random(6e7), notice: random(2e6), late: i % 5 === 0, noCredit: i % 7 === 0 };
      const sum = general({ ...n, card: n.noCredit ? 0 : n.card });
      const by = Object.fromEntries(generalBoxes(n, sum).map(([no, , amount, tax]) => [no, [amount ?? 0, tax]]));
      const add = (...list) => [0, 1].map(k => list.reduce((all, no) => all + (by[no]?.[k] ?? 0), 0));
      expect(add(1, 3, 4)).toEqual(by[9]);
      expect(add(44, 45, 46)).toEqual(add(15));
      expect(by[9][0] + by[9][1]).toBe(n.sales);
      expect(add(10, 12)[0] + add(10, 12)[1] + add(44, 45)[0] + add(44, 45)[1]).toBe(n.cost);
      const due = by[9][1] - add(10, 12, 15)[1] - add(19, 20, 24)[1];
      expect(by[30][1]).toBe(Math.abs(due));
      expect(generalBoxes(n, sum).at(-1)[1]).toBe(due < 0 ? '환급받을 세액' : '납부할 세액');
      for (const [amount, tax] of [by[1], by[3], by[4], by[10], by[12], by[44], by[45]].filter(Boolean)) {
        expect(Math.abs(amount - tax * 10)).toBeLessThan(45); // 금액의 10분의 1이 세액이다. 끝수만 다르다
      }

      const job = { ...n, rate: [15, 20, 25, 30, 40][i % 5] };
      const small = simple({ ...job, card: n.noCredit ? 0 : n.card });
      const rows = Object.fromEntries(simpleBoxes(job, small).map(([no, , amount, tax]) => [no, [amount, tax]]));
      if (small.free) {
        expect(rows[29]).toBe(undefined);
      }
      else {
        expect(rows[5 + i % 5][1] - (rows[15]?.[1] ?? 0) - (rows[19]?.[1] ?? 0) - (rows[22]?.[1] ?? 0) - (rows[26]?.[1] ?? 0)).toBe(rows[29][1]);
      }
      const third = formBoxes(job, small, filed(job, small)).at(-1).rows.reduce((all, x) => all + x.amount, 0);
      expect(n.sales ? third : 0).toBe(n.sales);
    }
  });

  it('서류의 이름은 겹치지 않는다', () => {
    const names = papers({ sales: 9, card: 1, cost: 5, food: 1, invoice: 1, paper: 2, asset: 1, assetPaper: 1 }).map(([name]) => name);
    expect(new Set(names).size).toBe(names.length);
  });
});
