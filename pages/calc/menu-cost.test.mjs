// @vitest-environment node
// 메뉴 원가 계산기의 화면. 손님이 여는 쪽 그대로를 열고 사람처럼 누르고 적어서, 화면의 금액이 손으로 셈한 값과 같은지 본다
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from './menu-cost.mjs';
import { openPage } from './open.js';

vi.setConfig({ testTimeout: 20000 });
const PATH = '/calc/menu-cost';
const KEY = 'too-liz.menu';

let html;
beforeAll(async () => {
  html = await page();
});

function open(options, kept) {
  const p = openPage(html, PATH, '2026-12-30', { ...options, restored: kept ? `localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(kept)})` : '' });
  const all = sel => [...p.window.document.querySelectorAll(sel)];
  const goods = () => all('#goods > li > button');
  return {
    ...p,
    all,
    kept: () => p.window.localStorage.getItem(KEY),
    // 재료 줄마다 [이름, 설명, 금액]
    goods: () => goods().map(x => ['b', 'small', 'em'].map(tag => x.querySelector(tag).textContent)),
    top: () => ['l-cost', 'o-cost', 'o-share', 'o-left'].map(p.say),
    rows: () => Object.fromEntries(all('#rows tr').map(x => [x.cells[0].textContent, [...x.cells].slice(1).map(y => y.textContent)])),
    notes: () => all('#notes p').map(x => x.textContent),
    asks: () => all('#asks dt').map(x => [x.querySelector('span').firstChild.textContent, x.querySelector('small')?.textContent, x.nextElementSibling.textContent]),
    tap: name => goods().find(x => x.querySelector('b').textContent === name).click(),
    // 재료 하나를 새 줄에 적는다: 이름, 산 값, 산 양, 단위, 쓰는 양
    async put(name, paid, amount, unit, use) {
      await p.press('add');
      p.write('g-name', name);
      p.write('g-paid', paid);
      p.write('g-amount', amount);
      p.choose('g-unit', unit);
      p.write('g-use', use);
    },
  };
}

// 예시를 지우고 아메리카노 4,500원: 원두 1kg 25,000원에서 20g(500원), 우유 1L 2,800원에서 200ml(560원)
async function latte(options, kept) {
  const p = open(options, kept);
  await p.press('bar-go');
  p.write('name', '라테');
  p.write('price', '4500');
  await p.put('원두', '25000', '1', 'kg', '20');
  await p.put('우유', '2800', '1', 'L', '200');
  return p;
}

describe('처음 열었을 때', () => {
  it('지어낸 예시를 셈해 두었다', () => {
    const p = open();
    expect(p.top()).toEqual(['매장 원가', '2,370원', '원가율 27.4%', '매장에서 남는 돈 6,266원']);
    expect(p.goods()[0]).toEqual(['돼지 앞다리살', '1kg에 9,800원, 150g 씀', '1,470원']);
    expect(p.goods()[2]).toEqual(['양파', '3kg에 5,400원, 60g 씀, 10% 버림', '120원']);
    expect(p.all('#heads th').map(x => x.textContent)).toEqual(['매장', '포장']);
    expect(p.rows()).toEqual({ '판매가': ['9,500', '9,500'], '부가세': ['-864', '-864'], '원가': ['-2,370', '-2,570'], '수수료': ['0', '0'], '남는 돈': ['6,266', '6,066'], '원가율': ['27.4%', '29.8%'] });
    expect([p.seen('example'), p.seen('bar'), p.seen('gone'), p.seen('edit'), p.seen('ride-ask'), p.seen('wait'), p.seen('aim')]).toEqual([true, true, false, false, false, false, true]);
    expect([p.say('bar-text'), p.say('bar-go')]).toEqual(['지어낸 예시입니다.', '지우고 내 메뉴 적기']);
    expect(p.noise).toEqual([]);
  });

  it('손대지 않았으면 아무것도 남기지 않는다', async () => {
    const p = open();
    p.tap('쌀');
    p.tap('쌀');
    expect(p.kept()).toBeNull();
  });

  it('글에 나오는 금액이 손으로 셈한 것과 같다', () => {
    const p = open();
    const tables = p.all('.text table').map(t => [...t.rows].map(r => [...r.cells].map(c => c.textContent)));
    // 3,000 ÷ 0.3 × 1.1 = 11,000. 3,000 ÷ 0.35 × 1.1 = 9,428.6
    expect(tables[0].find(x => x[0] === '3,000원')).toEqual(['3,000원', '13,200', '11,000', '9,500', '8,300']);
    expect(tables[1]).toEqual([['빠지는 것', '금액'], ['중개 이용료 7.8%', '1,560원'], ['결제 수수료 3%', '600원'], ['배달비', '3,400원'], ['여기에 붙는 부가세 10%', '556원'], ['모두', '6,116원']]);
    expect(p.window.document.querySelector('.text').textContent).toContain('주문 금액의 30.6%입니다.');
  });

  it('파는 엑셀로 가는 자리는 하나뿐이고, 저희가 파는 것과 값을 함께 적는다', () => {
    const p = open();
    const links = p.all('a[href^="/excel/menu-cost"]');
    expect(links.map(a => [a.textContent, a.getAttribute('href')])).toEqual([['메뉴 원가 엑셀 보기', '/excel/menu-cost']]);
    const box = links[0].closest('.probe').textContent;
    ['이 계산기는 메뉴를 하나씩 봅니다', '재료 300개와 메뉴 100개까지', '저희가 파는 파일이고 15,000원입니다', '재료 30개, 메뉴 5개까지', '메뉴와 값은 지어낸 것입니다'].forEach(line => expect(box).toContain(line));
    expect(html).not.toMatch(/그로블|groble|크몽|staff-pay|순이익|\/get\//i);
    expect(links[0].closest('.text')).not.toBeNull(); // 계산하는 칸과 답 사이에는 끼어들지 않는다
  });
});

describe('내 메뉴를 적을 때', () => {
  it('예시를 지우면 비고, 적은 만큼 나온다', async () => {
    const p = open();
    await p.press('bar-go');
    expect([p.$('name').value, p.$('price').value, p.goods(), p.$('take').checked, p.$('hall').checked]).toEqual(['', '', [], false, true]);
    expect(p.top()).toEqual(['원가', '재료를 적어 주세요', '판매가를 적으면 원가율이 나옵니다', '']);
    expect([p.seen('bar'), p.seen('example'), p.seen('made'), p.seen('aim'), p.seen('wait'), p.seen('after')]).toEqual([false, false, false, false, true, false]);
    expect(p.window.document.activeElement.id).toBe('name');

    p.write('price', '4500');
    await p.put('원두', '25000', '1', 'kg', '20');
    expect(p.say('g-got')).toBe('1g에 25원이라 메뉴 하나에 500원이 듭니다.');
    expect(p.top()).toEqual(['원가', '500원', '원가율 12.2%', '매장에서 남는 돈 3,591원']); // 4,500 - 409 - 500
    await p.put('우유', '2800', '1', 'L', '200');
    expect(p.goods()).toEqual([['원두', '1kg에 25,000원, 20g 씀', '500원'], ['우유', '1L에 2,800원, 200ml 씀', '560원']]);
    expect(p.top()[1]).toBe('1,060원');
    expect(p.noise).toEqual([]);
  });

  it('양에 단위를 함께 적으면 단위를 골라 준다', async () => {
    const p = open();
    await p.press('bar-go');
    await p.press('add');
    p.write('g-name', '간장');
    p.write('g-paid', '9000');
    p.write('g-amount', '1.8L');
    expect(p.say('g-base')).toBe('ml');
    p.fire(p.$('g-amount'), 'blur');
    expect([p.$('g-unit').value, p.$('g-amount').value]).toEqual(['L', '1.8']);
    p.write('g-use', '0.03L');
    p.fire(p.$('g-use'), 'blur');
    expect([p.$('g-use').value, p.say('g-got')]).toEqual(['30', '1ml에 5원이라 메뉴 하나에 150원이 듭니다.']);
  });

  it('덜 적은 재료는 붉게 알리고, 빼고 셈했다고 적는다', async () => {
    const p = await latte();
    await p.press('add');
    p.write('g-name', '시럽');
    p.write('g-paid', '12000');
    expect(p.goods()[2]).toEqual(['시럽', '산 양을 적어 주세요', '']);
    expect(p.all('#goods small.bad')).toHaveLength(1);
    expect(p.top()[1]).toBe('1,060원');
    expect(p.notes()[0]).toBe('다 적지 않은 재료 1개는 빼고 계산했습니다.');
  });

  it('못 읽는 글은 0 으로 셈하지 않는다', async () => {
    const p = await latte();
    p.write('price', '사천오백'); // 이렇게 적어도 읽는다
    expect(p.top()[3]).toBe('매장에서 남는 돈 3,031원');
    p.write('price', '싯가');
    expect(p.top().slice(2)).toEqual(['붉은 글이 나온 칸을 고쳐 주세요', '']);
    expect([p.seen('made'), p.seen('aim'), p.$('price-say').classList.contains('bad')]).toEqual([false, false, true]);
    p.write('price', '4500');
    p.write('g-use', '한 컵'); // 마지막에 적은 우유가 아직 열려 있다
    expect(p.goods()[1]).toEqual(['우유', '쓰는 양을 적어 주세요', '']);
    expect(p.top()[1]).toBe('500원');
  });

  it('버리는 몫과 부가세, 포장할 때만 쓰는 것', async () => {
    const p = await latte();
    await p.put('컵', '11000', '100', '개', '1');
    expect(p.goods()[2][2]).toBe('110원');
    p.check('g-taxed');
    expect(p.goods()[2][2]).toBe('100원');
    p.check('g-out');
    expect(p.goods()[2][1]).toBe('포장·배달만, 100개에 11,000원, 1개 씀');
    expect(p.top()[1]).toBe('1,060원'); // 매장에서는 쓰지 않는다
    p.check('take');
    expect(p.rows().원가).toEqual(['-1,060', '-1,160']);
    p.check('hall', false);
    expect(p.top().slice(0, 2)).toEqual(['원가', '1,160원']);
    p.check('hall');
    p.check('easy');
    expect(p.rows().원가).toEqual(['-1,060', '-1,170']); // 간이과세자는 산 값의 부가세를 돌려받지 않는다
    expect(p.seen('g-taxed')).toBe(false);
    expect(p.rows().부가세).toEqual(['-68', '-68']); // 4,500 × 1.5% = 67.5
    p.tap('원두');
    p.write('g-waste', '50');
    expect(p.goods()[0].slice(1)).toEqual(['1kg에 25,000원, 20g 씀, 50% 버림', '1,000원']);
  });

  it('드는 돈을 바로 적을 수 있다', async () => {
    const p = await latte();
    await p.press('add');
    p.write('g-name', '시럽');
    p.check('g-known');
    expect([p.say('g-paid-name'), p.seen('g-amount'), p.seen('g-waste')]).toEqual(['드는 돈', false, false]);
    p.write('g-paid', '90');
    expect(p.goods()[2]).toEqual(['시럽', '드는 돈을 바로 적음', '90원']);
    expect(p.top()[1]).toBe('1,150원');
  });

  it('재료를 지우면 되돌릴 수 있다', async () => {
    const p = await latte();
    p.tap('원두');
    await p.press('g-drop');
    expect([p.goods().length, p.top()[1], p.say('gone-text')]).toEqual([1, '560원', '원두: 지웠습니다.']);
    await p.press('undo');
    expect([p.goods().map(x => x[0]), p.top()[1], p.seen('gone')]).toEqual([['원두', '우유'], '1,060원', false]);
  });

  it('열기만 한 빈 줄은 남지 않는다', async () => {
    const p = await latte();
    await p.press('add');
    expect(p.goods()).toHaveLength(3);
    p.tap('새 재료');
    expect(p.goods()).toHaveLength(2);
    await p.press('add');
    p.tap('우유');
    expect([p.goods().length, p.$('g-name').value]).toEqual([2, '우유']);
    await p.press('g-next');
    await p.press('g-next'); // 빈 줄이 열려 있으면 또 만들지 않는다
    expect(p.goods()).toHaveLength(3);
  });

  it('예시와 섞여 있으면 예시만 지울 수 있다', async () => {
    const p = open();
    p.tap('쌀');
    p.write('g-use', '200');
    expect([p.say('bar-text'), p.say('bar-go')]).toEqual(['예시가 섞여 있습니다.', '예시만 지우기']);
    await p.press('bar-go');
    expect(p.goods()).toEqual([['쌀', '20kg에 56,000원, 200g 씀', '560원']]);
    expect([p.$('name').value, p.$('price').value, p.seen('bar'), p.seen('example')]).toEqual(['', '', false, false]);
  });
});

describe('배달', () => {
  it('배달에 드는 돈을 적지 않았으면 남는 돈을 지어내지 않는다', async () => {
    const p = await latte();
    p.check('ride');
    expect(p.top()).toEqual(['배달 원가', '1,060원', '원가율 25.9%', '배달 수수료를 적어 주세요']);
    expect(p.rows()).toMatchObject({ '수수료': ['0', '–'], '배달비': ['', '–'], '남는 돈': ['3,031', '–'] });
    expect(p.notes()[0]).toBe('중개 이용료와 배달비를 적으면 배달에서 남는 돈이 나옵니다.');
    p.check('by-left');
    p.write('left', '3000');
    expect(p.asks()).toEqual([['매장', '지금 값과 같습니다', '4,500원'], ['배달', undefined, '수수료를 적어 주세요']]);
  });

  it('적으면 앱에 드는 돈을 빼고, 빠진 칸은 적지 않았다고 알린다', async () => {
    const p = await latte();
    p.check('ride');
    p.write('cut', '7');
    p.write('fee', '3000');
    p.write('mean', '15000');
    // 4,500 - 409 - 1,060 - 315 - 900 = 1,816
    expect(p.rows()).toMatchObject({ '수수료': ['0', '-315'], '배달비': ['', '-900'], '남는 돈': ['3,031', '1,816'] });
    expect(p.top()).toEqual(['배달 원가', '1,060원', '원가율 25.9%', '배달로 남는 돈 1,816원']);
    expect(p.notes()).toContain('카드 수수료와 결제 수수료를 적지 않아서 빼지 않았습니다.');
    p.write('pay', '0');
    p.write('card', '1.5');
    expect(p.notes().join()).not.toContain('적지 않아서');
    p.check('none');
    // 4,500 × 7% × 1.1 = 346.5, 3,000 × 1.1 × 4,500 ÷ 15,000 = 990
    expect(p.rows()).toMatchObject({ 부가세: ['0', '0'], 수수료: ['-68', '-347'], 배달비: ['', '-990'] });
  });

  it('배달 판매가가 다르면 따로 적고, 한 곳에서만 팔면 판매가는 하나다', async () => {
    const p = await latte();
    expect([p.say('more-name'), p.seen('price-ride')]).toEqual(['카드 수수료를 빼려면', false]);
    p.check('ride');
    expect([p.say('more-name'), p.seen('price-ride'), p.seen('price-take')]).toEqual(['배달 값이 다르거나 카드 수수료를 빼려면', true, false]);
    p.write('price-ride', '5500');
    expect(p.rows().판매가).toEqual(['4,500', '5,500']);
    p.check('hall', false);
    expect([p.rows().판매가, p.seen('more')]).toEqual([['4,500'], false]);
    p.check('ride', false);
    expect(p.top().slice(2)).toEqual(['어디서 파는지 골라 주세요', '']);
    expect([p.seen('made'), p.seen('aim')]).toEqual([false, false]);
  });
});

describe('받아야 할 판매가', () => {
  it('원가율과 남길 돈으로 정한다', async () => {
    const p = await latte();
    expect([p.seen('asks'), p.say('ask-say')]).toEqual([false, '바라는 원가율을 적으면 받아야 할 판매가가 나옵니다.']);
    p.write('share', '20'); // 1,060 ÷ 0.2 × 1.1 = 5,830
    expect(p.asks()).toEqual([['매장', '지금 값보다 1,400원 높습니다', '5,900원']]);
    p.check('by-left');
    expect([p.seen('share'), p.seen('left'), p.seen('asks')]).toEqual([false, true, false]);
    p.write('left', '2000'); // 3,060 × 1.1 = 3,366
    expect(p.asks()).toEqual([['매장', '지금 값보다 1,100원 낮습니다', '3,400원']]);
  });

  it('판매가를 적지 않아도 받아야 할 값은 나온다', async () => {
    const p = open();
    await p.press('bar-go');
    await p.put('원두', '25000', '1', 'kg', '20');
    p.write('share', '10');
    expect([p.seen('made'), p.asks()]).toEqual([false, [['매장', undefined, '5,500원']]]);
  });
});

describe('다음 메뉴와 남기기', () => {
  it('재료는 남고, 이름을 누르면 산 값이 채워진다', async () => {
    const p = await latte();
    p.check('easy');
    await p.press('anew');
    expect([p.goods(), p.$('name').value, p.$('price').value, p.$('easy').checked, p.say('bar-text')]).toEqual([[], '', '', true, '앞 메뉴를 비웠습니다.']);
    await p.press('add');
    expect(p.all('#knew button').map(x => x.textContent)).toEqual(['원두', '우유']);
    p.write('g-name', '우');
    expect(p.all('#knew button').map(x => x.textContent)).toEqual(['우유']);
    p.all('#knew button')[0].click();
    expect(['g-name', 'g-paid', 'g-amount', 'g-unit', 'g-use'].map(id => p.$(id).value)).toEqual(['우유', '2,800', '1', 'L', '']);
    expect([p.window.document.activeElement.id, p.seen('knew'), p.seen('bar')]).toEqual(['g-use', false, false]);
    p.write('g-use', '100');
    expect(p.top()[1]).toBe('280원');
    await p.press('add');
    expect(p.all('#knew button').map(x => x.textContent)).toEqual(['원두']); // 이미 넣은 것은 빼고 보인다
  });

  it('비운 메뉴를 되돌릴 수 있다', async () => {
    const p = await latte();
    const [top, goods] = [p.top(), p.goods()];
    await p.press('anew');
    await p.press('bar-go');
    expect([p.top(), p.goods(), p.$('name').value, p.$('price').value, p.seen('bar')]).toEqual([top, goods, '라테', '4,500', false]);
  });

  it('다시 열면 이어서 쓴다', async () => {
    const first = await latte();
    first.check('ride');
    first.write('cut', '7');
    first.write('fee', '3000');
    const p = open({}, first.kept());
    expect([p.rows(), p.goods(), p.$('name').value, p.$('cut').value]).toEqual([first.rows(), first.goods(), '라테', '7']);
    expect([p.seen('bar'), p.seen('example'), p.seen('ride-ask')]).toEqual([false, false, true]);
    expect(p.noise).toEqual([]);
  });

  it('예시를 고치다 다시 열어도 예시인 것은 예시다', async () => {
    const first = open();
    first.tap('쌀');
    first.write('g-use', '200');
    const p = open({}, first.kept());
    expect([p.say('bar-text'), p.seen('example'), p.$('price').value, p.top()]).toEqual(['예시가 섞여 있습니다.', true, '9,500', first.top()]);
  });

  it('알아볼 수 없는 것이 남아 있으면 예시로 연다', () => {
    for (const kept of ['{', '{}', '{"texts":[],"choices":[]}', 'null']) {
      expect([kept, open({}, kept).top()[1]]).toEqual([kept, '2,370원']);
    }
  });

  it('모두 지우면 남긴 것도 사라지고, 잘못 눌렀으면 되돌린다', async () => {
    const p = await latte();
    p.check('ride');
    p.write('cut', '7');
    await p.press('anew');
    await p.press('add');
    await p.press('wipe');
    expect([p.kept(), p.$('cut').value, p.goods(), p.say('bar-text')]).toEqual([null, '', [], '모두 지웠습니다.']);
    await p.press('add');
    expect(p.seen('knew')).toBe(false);
    await p.press('bar-go');
    expect([p.$('cut').value, Boolean(p.kept())]).toEqual(['7', true]);
  });

  it('글로 보낸다', async () => {
    const p = await latte();
    p.check('take');
    await p.press('copy');
    expect(p.clipboard).toEqual([['라테 원가 계산', '', '매장: 판매가 4,500원, 원가 1,060원 (25.9%), 남는 돈 3,031원', '포장: 판매가 4,500원, 원가 1,060원 (25.9%), 남는 돈 3,031원', '', '재료', '원두 20g: 500원', '우유 200ml: 560원', '', 'https://too-liz.com/calc/menu-cost'].join('\n')]);
  });
});
