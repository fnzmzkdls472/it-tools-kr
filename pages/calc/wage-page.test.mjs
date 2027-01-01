// @vitest-environment node
// 알바 급여 계산기의 화면. 손님이 여는 쪽 그대로를 열고 사람처럼 누르고 적어서, 화면의 금액이 셈(pages/wage)과 같은지 본다
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fakeCanvas } from '../phone/core/fake-canvas.mjs';
import { put, read } from '../phone/payroll/hand.js';
import { empty, reckon } from '../phone/payroll/model.js';
import { average, count, earn } from '../wage/month.js';
import { cuts } from '../wage/rates.js';
import { openPage } from './open.js';
import { page } from './wage.mjs';

vi.setConfig({ testTimeout: 20000 });
const PATH = '/calc/part-time-pay';
const won = n => `${n < 0 ? '-' : ''}${String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, ',')}원`;
const settle = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
async function until(test) {
  for (let i = 0; i < 100 && !test(); i++) {
    await settle(50);
  }
  expect(test()).toBe(true);
}

let html;
beforeAll(async () => {
  html = await page();
});

function open(day = '2026-12-30', options) {
  const p = openPage(html, PATH, day, options);
  const all = (sel, node = p.window.document) => [...node.querySelectorAll(sel)];
  const cell = name => all('.cal td>button').find(x => x.getAttribute('aria-label').startsWith(name));
  const pane = () => p.window.document.querySelector('.pane');
  return {
    ...p,
    all,
    cell,
    pane,
    tap: name => cell(name).click(),
    // 열린 자리에서 단추나 고르는 것을 누른다
    choose_(text) {
      const button = all('button', pane()).find(x => x.textContent === text);
      const label = all('label', pane()).find(x => x.textContent === text);
      (button ?? label.querySelector('input')).click();
    },
    paneSays: () => all('p', pane()).map(x => x.textContent).filter(Boolean).join(' '),
    options: () => all('.kind label', pane()).map(x => x.textContent),
    picked: () => all('input:checked', pane()).map(x => x.parentNode.textContent),
    top: () => [p.say('l-net'), p.say('o-net'), p.say('o-gross'), p.say('o-rest')],
    rows: () => Object.fromEntries(all('#rows tr').map(x => [x.cells[0].firstChild.textContent, x.cells[1].textContent])),
    how: name => all('#rows tr').find(x => x.cells[0].firstChild.textContent === name)?.querySelector('small')?.textContent,
  };
}

describe('한 주와 한 달 평균', () => {
  it('영상에서 말한 금액이 적는 칸 바로 아래에 나온다', () => {
    const p = open();
    expect(p.say('week-say')).toBe('떼기 전 한 주 192,600원(주휴수당 32,100원 포함), 한 달 평균 836,893원입니다.');
    p.check('vary');
    p.write('h5', '4');
    expect(p.say('week-say')).toMatch(/^떼기 전 한 주 149,800원, 한 달 평균 /);
    const full = open();
    full.check('on5', false);
    ['on0', 'on2', 'on4'].forEach(id => full.check(id));
    full.write('hours', '8');
    expect(full.say('week-say')).toBe('떼기 전 한 주 513,600원(주휴수당 85,600원 포함), 한 달 평균 2,236,300원입니다.');
    full.write('hours', '9');
    full.check('five');
    expect(full.say('week-say')).toBe(''); // 연장수당이 붙는 한 주는 여기서 말하지 않는다
  });
});

describe('세기', () => {
  const counted = (came) => {
    const p = open('2027-01-06');
    const sent = [];
    p.window.navigator.sendBeacon = (to, text) => sent.push(`${to} ${text}`);
    if (came) {
      p.window.document.documentElement.dataset.came = came;
    }
    return { p, sent };
  };
  it('열기만 하면 세지 않고, 계산을 해 보면 한 번만 금액 없이 센다', () => {
    const { p, sent } = counted();
    p.write('name', '정바다');
    expect(sent).toEqual([]);
    p.write('hours', '6');
    p.write('wage', '12000');
    p.tap('1월 11일');
    expect(sent).toEqual(['/api/count part-time-pay calc']);
  });
  it('짧은 주소로 온 사람은 따로 세고, 급여 엑셀로 넘어간 것을 센다', () => {
    const { p, sent } = counted('pay');
    p.check('on0');
    const link = p.all('a[href="/excel/staff-pay"]');
    expect(link.length).toBeGreaterThan(1);
    link.forEach(a => a.dispatchEvent(new p.window.MouseEvent('click', { bubbles: true, cancelable: true })));
    expect(sent).toEqual(['/api/count pay calc', '/api/count pay excel']);
  });
});

describe('처음 열었을 때', () => {
  it('2027년 1월의 예시를 셈해 두었다', () => {
    const p = open();
    expect(p.say('month')).toBe('2027년 1월');
    expect(p.top()).toEqual(['1월 실수령액', '771,380원', '떼기 전 856,000원', '주휴수당 160,500원 포함']);
    expect([p.seen('example'), p.seen('sheet'), p.seen('again'), p.seen('emptied'), p.seen('not-slip'), p.seen('six-field'), p.seen('night-field'), p.seen('each')]).toEqual([true, false, false, false, false, false, false, false]);
    expect(p.say('hours-say')).toBe('한 주 15시간이라 주휴수당이 붙습니다.');
    expect([p.say('wage-say'), p.say('cut-say')]).toEqual(['', '']);
    expect(p.rows()).toEqual({ '일한 몫': '695,500원', '주휴수당': '160,500원', '1월 급여': '856,000원', '국민연금': '-41,800원', '건강보험': '-30,080원', '장기요양보험': '-4,180원', '고용보험': '-8,560원', '소득세': '0원', '1월 실수령액': '771,380원' });
    expect(p.say('boss')).toBe('급여와 따로 사장님이 내실 보험료가 86,760원이라 모두 942,760원이 듭니다. 산재보험료는 업종마다 달라서 넣지 않았습니다.');
    expect(p.say('payday-text')).toBe('2027년 2월 10일 (수)');
    expect(p.noise).toEqual([]);
  });

  it('달력의 칸마다 날짜와 시간이 있고, 화면을 읽어 주는 말도 있다', () => {
    const p = open();
    expect(p.all('.cal tbody tr').map(x => x.cells.length)).toEqual([8, 8, 8, 8, 8]);
    expect([p.cell('1월 12일').textContent, p.cell('1월 12일').getAttribute('aria-label')]).toEqual(['125', '1월 12일 (화), 5시간']);
    expect(p.cell('1월 1일').getAttribute('aria-label')).toBe('1월 1일 (금) 새해 첫날, 안 나옴');
    expect(p.cell('12월 29일').className).toBe('far');
    expect(p.cell('1월 11일부터').getAttribute('aria-label')).toBe('1월 11일부터 한 주의 주휴수당, 3시간');
  });

  it('1월까지는 1월, 그다음부터는 15일까지 지난달을 연다. 요율을 모르는 해로는 넘어가지 않는다', () => {
    const at = day => open(day).say('month');
    expect(['2027-01-31', '2027-02-01', '2027-02-15', '2027-02-16', '2027-12-31', '2028-01-05', '2028-03-20'].map(at)).toEqual(['2027년 1월', '2027년 1월', '2027년 1월', '2027년 2월', '2027년 12월', '2027년 12월', '2027년 12월']);
    const p = open('2028-01-05');
    expect([p.$('after').disabled, p.say('before')]).toEqual([true, '‹ 11월']);
  });
});

describe('달을 넘기기', () => {
  it('12월로 가면 시급과 요율이 2026년 것이 되고, 돌아오면 2027년 것이 된다', async () => {
    const p = open();
    await p.press('before');
    expect([p.say('month'), p.$('wage').value, p.$('before').disabled]).toEqual(['2026년 12월', '10,320', true]);
    // 화 5번(1, 8, 15, 22, 29), 목 5번, 토 4번 = 70시간. 일요일 4번 × 3시간
    expect(p.rows()).toMatchObject({ '일한 몫': won(70 * 10320), '주휴수당': won(12 * 10320) });
    expect([p.how('국민연금'), p.how('고용보험'), p.how('장기요양보험')]).toEqual(['신고한 급여 807,172원의 4.75%', '이달 급여의 0.9%', '건강보험료의 13.14%']);
    expect(p.say('payday-text')).toBe('2027년 1월 10일 (일)');
    await p.press('after');
    expect([p.$('wage').value, p.top()[1]]).toEqual(['10,700', '771,380원']);
  });

  it('손님이 적은 시급은 그대로 두고, 그해의 최저시급보다 적으면 알린다', async () => {
    const p = open();
    p.write('wage', '10500');
    expect(p.say('wage-say')).toBe('2027년 최저시급은 10,700원입니다. 1년 이상 계약한 분의 수습 석 달만 9,630원까지 됩니다(단순노무는 안 됩니다).');
    expect(p.rows()['일한 몫']).toBe(won(65 * 10500));
    await p.press('before');
    expect([p.$('wage').value, p.say('wage-say')]).toEqual(['10,500', '']);
  });

  it('그달에만 있던 돈은 비우고, 고른 급여 주는 날은 같은 만큼 옮긴다', async () => {
    const p = open();
    p.write('minus', '100000');
    p.write('meal', '50000');
    p.$('payday').value = '2027-01-31';
    p.fire(p.$('payday'), 'input');
    expect(p.rows()).toMatchObject({ '미리 준 돈': '-100,000원', '식대': '50,000원' });
    await p.press('after');
    expect([p.$('minus').value, p.$('meal').value, p.say('payday-text')]).toEqual(['', '50,000', '2027년 2월 28일 (일)']);
    expect(p.rows()['미리 준 돈']).toBeUndefined();
  });
});

describe('날짜를 눌러 고치기', () => {
  it('결근한 날은 그날 몫과 그 주의 주휴수당이 빠진다', () => {
    const p = open();
    p.tap('1월 12일');
    expect(p.options()).toEqual(['정한 대로 5시간', '다른 시간', '결근', '가게가 쉼', '돈 주고 쉼']);
    expect(p.picked()).toEqual(['정한 대로 5시간']);
    p.choose_('결근');
    expect([p.picked()[0], p.paneSays()]).toEqual(['결근', '1월 급여가 85,600원 줄었습니다.']); // 5시간과 주휴 3시간
    expect(p.cell('1월 12일').className).toBe('word miss fixed');
    expect(p.top().slice(2)).toEqual(['떼기 전 770,400원', '주휴수당 128,400원 포함']);
    expect(p.seen('example')).toBe(false);
    p.tap('1월 11일부터');
    expect(p.paneSays()).toBe('결근한 주에는 안 주어도 됩니다. 지각이나 조퇴는 결근이 아닙니다.');
    p.choose_('주기');
    expect(p.paneSays()).toBe('직접 고르셔서 3시간치를 더합니다. 1월 급여가 32,100원 늘었습니다.');
    p.choose_('규칙대로');
    p.tap('1월 12일');
    p.choose_('정한 대로 5시간');
    expect(p.top()[1]).toBe('771,380원');
    p.choose_('닫기');
    expect(p.pane()).toBeNull();
  });

  it('다른 시간은 30분씩 늘리고 줄이거나 바로 적는다', () => {
    const p = open();
    p.tap('1월 14일');
    p.choose_('다른 시간');
    const input = p.pane().querySelector('.step input');
    expect([input.value, p.paneSays()]).toEqual(['5', '']);
    p.choose_('+30분');
    p.choose_('+30분');
    expect([input.value, p.cell('1월 14일').textContent, p.paneSays()]).toEqual(['6', '146', '1월 급여가 10,700원 늘었습니다.']);
    input.value = '2:20';
    p.fire(input, 'input');
    expect([p.cell('1월 14일').textContent, p.how('일한 몫')]).toEqual(['142:20', '13일, 62시간 20분 × 10,700원']);
    expect(p.pane().querySelector('.step input')).toBe(input); // 적는 동안 칸을 다시 만들면 자판이 닫힌다
    for (let i = 0; i < 8; i++) {
      p.choose_('-30분');
    }
    expect(input.value).toBe('0.5');
  });

  it('안 나오던 날에 나오면 마지막에 적은 시간부터 묻는다', () => {
    const p = open();
    p.tap('1월 13일');
    expect(p.options()).toEqual(['안 나옴', '일함']);
    p.choose_('일함');
    expect(p.cell('1월 13일').textContent).toBe('135');
    const input = p.pane().querySelector('.step input');
    input.value = '3';
    p.fire(input, 'input');
    p.tap('1월 20일');
    p.choose_('일함');
    expect([p.cell('1월 20일').textContent, p.how('일한 몫')]).toEqual(['203', '15일, 71시간 × 10,700원']);
  });

  it('처음 나온 날과 마지막 날', () => {
    const p = open();
    p.tap('1월 14일');
    p.choose_('처음 나온 날');
    expect(p.paneSays()).toBe('1월 급여가 363,800원 줄었습니다.'); // 앞의 닷새(2, 5, 7, 9, 12일) 25시간과 주휴 세 번 9시간
    expect(p.how('일한 몫')).toBe('8일, 40시간 × 10,700원');
    expect(p.how('주휴수당')).toBe('2주 × 3시간 × 10,700원');
    expect(p.how('국민연금, 건강보험')).toBe('1일이 지나서 처음 나온 달에는 떼지 않습니다');
    expect(p.cell('1월 12일').className).toContain('far');
    p.tap('1월 11일부터');
    expect(p.paneSays()).toBe('주 중간에 처음 나온 주에는 안 주어도 됩니다.');
    p.tap('1월 5일');
    expect(p.options()).toEqual([]); // 다니기 전 날에는 고를 것이 없다. 처음 나온 날만 옮길 수 있다
    p.tap('1월 23일');
    p.choose_('마지막 날');
    expect(p.how('일한 몫')).toBe('5일, 25시간 × 10,700원');
    p.tap('1월 5일');
    p.choose_('마지막 날'); // 처음 나온 날보다 앞이면 처음 나온 날을 지운다
    expect(p.how('일한 몫')).toBe('2일, 10시간 × 10,700원');
  });

  it('5명 이상이면 쉰 공휴일도 돈을 준다', async () => {
    const p = open('2027-02-20');
    p.check('five');
    expect(p.cell('2월 9일').getAttribute('aria-label')).toMatch(/^2월 9일 \(화\) .+, 유급$/);
    p.tap('2월 9일');
    expect(p.options()).toEqual(['쉬고 돈을 줌', '일함']);
    p.choose_('일함');
    expect(p.how('휴일수당')).toBe('5시간 × 10,700원 × 1.5');
    p.check('few');
    expect([p.how('휴일수당'), p.cell('2월 9일').textContent]).toEqual([undefined, '95']);
    expect(p.options()).toEqual(['정한 대로 5시간', '다른 시간', '결근', '가게가 쉼', '돈 주고 쉼']); // 열어 둔 자리도 함께 바뀐다
  });
});

describe('적는 칸', () => {
  it('요일마다 다른 시간', () => {
    const p = open();
    p.check('vary');
    expect(['h0', 'h1', 'h3', 'h5'].map(id => p.$(id).value)).toEqual(['', '5', '5', '5']);
    expect([p.seen('each'), p.seen('same')]).toEqual([true, false]);
    p.write('h0', '4:30'); // 고르지 않은 요일에 적으면 고른 것이 된다
    expect(p.$('on0').checked).toBe(true);
    expect(p.say('hours-say')).toBe('한 주 19시간 30분이라 주휴수당이 붙습니다.');
    p.write('h1', '');
    expect(p.$('on1').checked).toBe(false);
    p.check('on2');
    expect(p.$('h2').value).toBe('5');
    p.write('h2', '두 시간');
    expect([p.say('hours-say'), p.seen('out'), p.seen('made'), p.seen('slip')]).toEqual(['시간만 적어 주세요. 예: 4.5 또는 4:30', false, false, false]);
    p.write('h2', '2');
    expect([p.seen('out'), p.say('hours-say')]).toEqual([true, '한 주 16시간 30분이라 주휴수당이 붙습니다.']);
  });

  it('한 달 60시간이 안 되면 고용보험과 세금으로 바꾸어 두고, 직접 고르면 그대로 둔다', () => {
    const p = open();
    p.write('hours', '4');
    expect(p.$('job').checked).toBe(true);
    expect(p.say('hours-say')).toBe('한 주 12시간이라 주휴수당이 붙지 않습니다. 15시간부터 붙습니다.');
    expect([p.say('cut-say'), p.say('o-rest')]).toEqual(['한 달에 60시간이 안 되면 보통 국민연금과 건강보험에는 들지 않습니다.', '주휴수당 0원']);
    expect(Object.keys(p.rows())).toEqual(['일한 몫', '1월 급여', '고용보험', '소득세', '1월 실수령액']);
    p.write('hours', '5');
    expect(p.$('all').checked).toBe(true);
    p.check('none');
    p.write('hours', '4');
    expect([p.$('none').checked, p.rows()['1월 실수령액']]).toEqual([true, won(52 * 10700)]);
  });

  it('프리랜서는 돈을 보내는 날로 세율이 갈리고, 급여명세서 대신 갈 곳을 알려 준다', async () => {
    const p = open();
    p.check('free');
    const name = () => p.$('free').parentNode.textContent;
    expect([name(), p.top()[1], p.seen('early'), p.seen('slip'), p.seen('not-slip')]).toEqual(['프리랜서 2.2%', '837,170원', false, false, true]);
    await p.press('before');
    expect(p.seen('early')).toBe(true);
    p.check('early');
    expect([name(), p.how('소득세')]).toEqual(['프리랜서 3.3%', '급여의 3%']);
    await p.press('after');
    expect([name(), p.how('소득세')]).toEqual(['프리랜서 2.2%', '급여의 2%']);
  });

  it('가족 수와 자녀 수는 서로 맞춘다', () => {
    const p = open();
    p.write('wage', '100000');
    p.choose('kids', '2');
    expect(p.$('family').value).toBe('3');
    expect(p.how('소득세')).toBe('간이세액표, 가족 3명');
    p.choose('family', '2');
    expect(p.$('kids').value).toBe('1');
    p.choose('family', '');
    expect([p.$('kids').value, p.how('소득세')]).toEqual(['', '간이세액표, 가족 1명']);
  });

  it('5명 이상이면 밤에 일한 시간을 묻고, 일한 시간보다 많으면 알린다', () => {
    const p = open();
    p.check('five');
    expect(p.seen('night')).toBe(true);
    p.write('night', '12');
    expect(p.rows().야간수당).toBe(won(12 * 5350));
    p.write('night', '100');
    expect([p.say('night-say'), p.rows().야간수당]).toEqual(['이달에 일한 65시간보다 많아서 그만큼만 셉니다.', won(65 * 5350)]);
    p.write('night', '많이');
    expect([p.say('night-say'), p.rows().야간수당]).toEqual(['시간만 적어 주세요. 예: 12', undefined]);
    p.check('few');
    expect(p.rows().야간수당).toBeUndefined();
  });

  it('시급에 주휴수당이 들어 있으면 따로 더하지 않고, 모자라면 알린다', () => {
    const p = open();
    p.check('packed');
    expect(p.say('wage-say')).toBe('주휴수당을 넣은 시급이면 2027년에는 12,840원 이상이어야 합니다.');
    expect([p.say('o-rest'), p.cell('1월 11일부터').textContent, p.say('hours-say')]).toEqual(['주휴수당은 시급에 포함', '포함', '한 주 15시간입니다. 주휴수당은 시급에 들어 있습니다.']);
    p.write('wage', '12840');
    expect([p.say('wage-say'), p.rows()['1월 급여']]).toEqual(['', won(65 * 12840)]);
  });

  it('공단에 신고한 급여를 적으면 그 금액으로 국민연금과 건강보험을 셈한다', () => {
    const p = open();
    expect(p.say('usual')).toBe('한 달 평균인 836,893원');
    p.write('told', '1000000');
    expect([p.rows().국민연금, p.rows().건강보험, p.how('국민연금')]).toEqual(['-50,000원', '-35,950원', '신고한 급여 1,000,000원의 5%']);
    p.check('no-pension');
    expect([p.rows().국민연금, p.how('건강보험')]).toEqual([undefined, '신고한 급여의 3.595%']);
  });

  it('만 60세가 넘은 분은 국민연금을, 65세가 넘어서 새로 온 분은 고용보험료까지 빼고 계산한다', () => {
    const p = open();
    expect([p.seen('over60'), p.seen('over65'), p.say('old-say')]).toEqual([true, false, '']);
    p.check('over60');
    expect([p.rows().국민연금, p.how('국민연금'), p.top()[1], p.seen('over65'), p.$('no-pension').parentNode.hidden]).toEqual(['0원', '만 60세가 넘은 분에게서는 떼지 않습니다', '813,180원', true, true]);
    expect(p.say('old-say')).toBe('국민연금을 떼지 않습니다. 60세가 되는 달까지는 떼고, 그다음 달부터입니다.');
    expect(p.say('boss')).toContain('사장님이 내실 보험료가 44,960원이라');
    p.check('over65');
    expect([p.rows().고용보험, p.top()[1]]).toEqual(['0원', '821,740원']);
    expect(p.say('boss')).toContain('사장님이 내실 보험료가 36,400원이라');
    p.check('job');
    expect([p.say('old-say'), Object.keys(p.rows())]).toEqual(['고용보험료를 떼지 않습니다. 고용보험료는 사장님만 0.25%를 냅니다. 65세 전부터 고용보험에 든 채 이어서 다니는 분은 고르지 마세요.', ['일한 몫', '주휴수당', '1월 급여', '고용보험', '소득세', '1월 실수령액']]);
    p.check('free');
    expect([p.seen('over60'), p.seen('over65'), p.seen('old-say'), p.top()[1]]).toEqual([false, false, false, '837,170원']);
    p.check('all');
    p.check('over60', false);
    expect([p.top()[1], p.seen('over65'), p.$('over65').checked, p.$('no-pension').parentNode.hidden]).toEqual(['771,380원', false, false, false]);
    p.check('over60');
    expect(p.top()[1]).toBe('813,180원'); // 65세는 다시 골라야 한다
  });

  it('요일을 정하지 않은 분은 달력에서 일한 날만 센다', () => {
    const p = open();
    [1, 3, 5].forEach(k => p.check(`on${k}`, false));
    expect([p.say('hours-say'), p.top()[1]]).toEqual(['요일과 시간을 정하지 않았으면 달력에서 일한 날을 눌러 적으세요.', '0원']);
    ['1월 5일', '1월 6일', '1월 7일'].forEach((day) => {
      p.tap(day);
      p.choose_('일함');
    });
    expect([p.how('일한 몫'), p.how('주휴수당')]).toEqual(['3일, 15시간 × 10,700원', '3시간 × 10,700원']);
  });
});

describe('새로 고치기와 다음 사람', () => {
  it('새로 고쳐도 적은 것이 남아 있다. 손대지 않았으면 아무것도 남기지 않는다', async () => {
    const p = open();
    expect(p.window.sessionStorage.length).toBe(0);
    p.write('wage', '12000');
    p.check('vary');
    p.write('h0', '3');
    p.write('name', '정바다');
    p.tap('1월 12일');
    p.choose_('결근');
    p.check('five');
    p.write('night', '5');
    p.choose('kids', '1');
    await p.press('after');
    await p.press('before');
    const kept = p.window.sessionStorage.getItem('too-liz.wage');
    const again = open('2026-12-31', { restored: `sessionStorage.setItem('too-liz.wage', ${JSON.stringify(kept)});` });
    expect([again.top(), again.rows(), again.$('name').value, again.cell('1월 12일').className, again.$('kids').value]).toEqual([p.top(), p.rows(), '정바다', 'word miss fixed', '1']);
    again.fire(again.window, 'pageshow');
    expect(again.rows()).toEqual(p.rows());
    expect(again.noise).toEqual([]);
  });

  it('이름만 적어도 예시가 아니다. 남겨 두고, 다음 분을 셈할 수 있다', () => {
    const p = open();
    p.write('name', '정바다');
    expect([p.seen('example'), p.seen('again'), p.window.sessionStorage.length]).toEqual([false, true, 1]);
  });

  it('남겨 둔 것이 깨졌으면 처음부터 시작한다', () => {
    for (const kept of ['{', '{"texts":[]}', 'null', '{"texts":[],"choices":[],"state":{"month":"2030-01"}}']) {
      const p = open('2026-12-30', { restored: `sessionStorage.setItem('too-liz.wage', ${JSON.stringify(kept)});` });
      expect(p.top()[1], kept).toBe('771,380원');
      expect(p.noise).toEqual([]);
    }
  });

  it('다른 분 셈하기는 그분에게만 있던 것을 비우고, 되돌릴 수 있다', async () => {
    const p = open();
    p.write('wage', '11000');
    p.write('shop', '별빛국밥');
    p.write('name', '정바다');
    p.write('minus', '30000');
    p.check('over60');
    p.check('no-health');
    p.tap('1월 12일');
    p.choose_('결근');
    p.check('none');
    const [top, rows] = [p.top(), p.rows()];
    await p.press('anew');
    expect([p.$('name').value, p.$('shop').value, p.$('wage').value, p.$('minus').value, p.$('no-health').checked, p.$('over60').checked, p.$('all').checked]).toEqual(['', '별빛국밥', '11,000', '', false, false, true]);
    expect([p.cell('1월 12일').className, p.pane(), p.seen('emptied')]).toEqual(['', null, true]);
    expect(p.how('일한 몫')).toBe('13일, 65시간 × 11,000원');
    await p.press('undo');
    expect([p.top(), p.rows(), p.$('name').value, p.$('none').checked, p.seen('emptied')]).toEqual([top, rows, '정바다', true, false]);
  });
});

describe('급여대장에 넣기', () => {
  const stay = p => p.$('to-book').addEventListener('click', event => event.preventDefault()); // 다른 쪽으로 넘어가지 않는다
  // 누르고 나서, 급여대장이 읽어 들인 뒤의 셈과 자료를 준다
  function moved(p) {
    stay(p);
    p.$('to-book').click();
    const made = read(p.window.sessionStorage.getItem('too-liz.wage-hand'));
    const data = empty();
    const id = put(data, made);
    const now = reckon(data, data.people.find(x => x.id === id), made.month);
    return { data, now, top: [`${Number(made.month.slice(5))}월 실수령액`, won(now.net), `떼기 전 ${won(now.gross)}`], payday: now.payday };
  }
  const same = (p) => {
    const { top, data, payday } = moved(p);
    expect(top).toEqual(p.top().slice(0, 3));
    expect([p.$('payday').value, p.noise]).toEqual([payday, []]);
    return data;
  };

  it('옮긴 뒤에도 금액이 같다', async () => {
    const p = open();
    p.write('name', '정바다');
    p.write('shop', '별빛국밥');
    expect(same(p)).toMatchObject({ shop: '별빛국밥', payday: { next: true, day: 10 }, people: [{ name: '정바다', terms: [{ from: '2027-01', pay: 10700, told: 0 }] }] });
    p.tap('1월 12일');
    p.choose_('결근');
    p.write('meal', '250000');
    p.write('plus', '50000');
    p.write('minus', '100000');
    p.write('told', '900000');
    p.choose('kids', '1');
    p.check('no-pension');
    const data = same(p);
    expect(data.months['2027-01'].who[data.people[0].id]).toEqual({ more: [{ what: '', won: 50000 }], less: [{ what: '미리 준 돈', won: 100000 }] });
    p.check('five');
    p.write('night', '7');
    p.check('over60');
    expect(same(p).people[0].terms[0].age).toBe(60);
    p.check('over65');
    expect(same(p).people[0].terms[0].age).toBe(65);
    p.write('wage', '13000');
    p.check('packed');
    p.tap('1월 23일');
    p.choose_('다른 시간');
    same(p);
    const input = p.pane().querySelector('.step input');
    input.value = '9';
    p.fire(input, 'input');
    expect(same(p).rules).toEqual([{ from: '2026-12', five: true, split: 6 }]);
    p.write('payday', '2027-01-29');
    expect(same(p).payday).toEqual({ next: false, day: 29 });
    p.write('payday', '2027-03-05'); // 두 달 뒤는 그달만의 날로 적는다
    expect(same(p)).toMatchObject({ payday: { next: true, day: 10 }, months: { '2027-01': { payday: '2027-03-05' } } });
  });

  it('달 중간에 처음 나온 분, 요일마다 다른 시간, 엿새, 12월의 프리랜서', async () => {
    const p = open();
    p.check('vary');
    ['3', '5', '4:30', '', '6', '7'].forEach((x, k) => p.write(`h${k}`, x));
    p.check('on3');
    p.write('h3', '2');
    same(p);
    p.check('by5');
    expect(same(p).rules[0].split).toBe(5);
    p.tap('1월 11일');
    p.choose_('처음 나온 날');
    same(p);
    await p.press('before');
    same(p);
    p.check('free');
    same(p);
    p.check('early');
    expect(p.top()[1]).not.toBe('');
    const { top, payday } = moved(p);
    expect([top, payday]).toEqual([p.top().slice(0, 3), '2026-12-31']);
  });

  it('손대지 않은 예시에는 단추가 없고, 저장을 막아 둔 브라우저에서도 잘못되지 않는다', () => {
    const p = open();
    expect(p.seen('to-book')).toBe(false);
    p.write('name', '정바다');
    expect([p.seen('to-book'), p.$('to-book').getAttribute('href')]).toEqual([true, '/phone/payroll#calc']);
    stay(p);
    p.window.Storage.prototype.setItem = () => {
      throw new Error('막힘');
    };
    p.$('to-book').click();
    expect(p.noise).toEqual([]);
  });
});

describe('급여명세서', () => {
  function stage(options) {
    const p = open('2027-02-05', options);
    const drawn = [];
    const saved = [];
    const w = p.window;
    w.HTMLCanvasElement.prototype.getContext = () => {
      const ctx = fakeCanvas();
      return new Proxy({ ...ctx, fillText: (str, ...x) => str && drawn.push(str) && ctx.fillText(str, ...x), getImageData: () => ({ data: new Uint8ClampedArray(4) }) }, { get: (all, key) => (key in all ? all[key] : () => {}), set: (all, key, value) => Reflect.set(all, key, value) });
    };
    w.HTMLCanvasElement.prototype.toDataURL = type => `data:${type};base64,AAAA`;
    w.URL.createObjectURL = file => saved.push(file.name) && '#file';
    w.URL.revokeObjectURL = () => {};
    return { ...p, drawn, saved, until };
  }

  it('이름을 적고 누르면 셈과 같은 명세서가 나온다', async () => {
    const p = stage();
    await p.press('make');
    expect([p.say('make-say'), p.window.document.activeElement.id, p.seen('sheet')]).toEqual(['이름을 먼저 적어 주세요.', 'name', false]);
    p.write('name', '정바다');
    p.write('shop', '별빛국밥');
    await p.press('make');
    await p.until(() => p.seen('sheet') && !p.$('save').disabled);
    expect([p.say('make-say'), p.seen('make'), p.seen('send')]).toEqual(['', false, false]);
    const text = p.drawn.join(' ').replaceAll('\u00A0', ' ');
    ['임 금 명 세 서', '정바다', '별빛국밥', '695,500', '160,500', '856,000', '84,620', '771,380', '65시간 × 10,700원', '5주 × 3시간 × 10,700원', '근무일수 13일'].forEach(x => expect(text, x).toContain(x));
    expect(p.all('#paper img').map(x => x.alt)).toEqual(['정바다 님의 2027년 1월 임금명세서. 지급액 계 856,000원, 공제액 계 84,620원, 실지급액 771,380원']);
    await p.press('save');
    expect(p.saved).toEqual(['2027년 1월 임금명세서 정바다.pdf']);
    await settle();
    expect(p.say('said')).toBe('내려받았습니다. 다운로드 폴더에 있습니다.');
    await p.press('picture');
    expect(p.saved[1]).toBe('2027년 1월 임금명세서 정바다.png');
    await p.press('copy');
    expect(p.clipboard[0]).toContain('실지급액 771,380원');
    expect(p.noise).toEqual([]);
  });

  it('만든 뒤에 고치면 옛 명세서를 보내지 못하게 막고 새로 그린다', async () => {
    const p = stage();
    p.write('name', '정바다');
    await p.press('make');
    await p.until(() => p.seen('sheet') && !p.$('save').disabled);
    p.tap('1월 12일');
    p.choose_('결근');
    expect([p.$('save').disabled, p.$('copy').disabled, p.$('sheet').className]).toEqual([true, true, 'old']);
    await p.press('save');
    expect(p.saved).toEqual([]);
    await p.until(() => !p.$('save').disabled);
    expect(p.$('sheet').className).toBe('');
    expect(p.all('#paper img')[0].alt).toContain('지급액 계 770,400원');
    p.write('name', '');
    expect([p.seen('sheet'), p.seen('make')]).toEqual([false, true]);
    p.write('name', '이하늘');
    expect(p.seen('sheet')).toBe(false); // 이름을 비웠으면 다시 눌러야 만든다
  });

  it('공유창이 있는 휴대폰에서는 보내기가 앞에 나온다', async () => {
    const shared = [];
    const p = stage({ share: async ({ files }) => shared.push(...files.map(x => x.name)) });
    p.window.navigator.canShare = () => true;
    p.write('name', '정바다');
    await p.press('make');
    await p.until(() => p.seen('sheet') && !p.$('send').disabled);
    expect([p.seen('send'), p.$('save').className]).toEqual([true, 'btn line']);
    await p.press('send');
    await settle();
    expect([shared, p.say('said')]).toEqual([['2027년 1월 임금명세서 정바다.pdf'], '보낸 곳에 명세서가 들어갔는지 보세요.']);
  });
});

describe('마구 누르기', () => {
  // 여러 칸을 아무렇게나 고쳐도, 화면의 금액은 그때 적힌 것으로 바로 셈한 것과 같다
  it.each([1, 2, 3, 4])('화면의 금액이 셈과 같다 (%i)', async (seed) => {
    let n = seed * 7919;
    const dice = (k) => {
      n = (n * 48271) % 2147483647;
      return n % k;
    };
    const one = list => list[dice(list.length)];
    const p = open('2026-12-30');
    const who = { hours: [0, 300, 0, 300, 0, 300, 0], five: false, split: 6, first: '', last: '' };
    const has = { month: '2027-01', wage: 10700, own: false, packed: false, marks: {}, gives: {}, night: 0, meal: 0, plus: 0, minus: 0, told: 0, family: 1, off: [], age: 0, kind: 'all', chosen: false };
    p.check('vary');
    const did = []; // 어긋나면 무엇을 눌렀는지 보여 준다
    for (let turn = 0; turn < 60; turn++) {
      const what = dice(14);
      did.push(what);
      if (what === 0) {
        const [k, h] = [dice(7), one([0, 0, 180, 270, 300, 480, 540])];
        p.write(`h${k}`, h ? String(h / 60) : '');
        who.hours = who.hours.map((x, i) => (i === k ? h : x));
      }
      else if (what === 1) {
        has.wage = one([10700, 11000, 12840, 13333, 20000]);
        has.own = true;
        p.write('wage', String(has.wage));
      }
      else if (what === 2) {
        who.five = !who.five;
        p.check(who.five ? 'five' : 'few');
      }
      else if (what === 3) {
        has.packed = !has.packed;
        p.check('packed', has.packed);
      }
      else if (what === 4) {
        who.split = one([5, 6]);
        p.check(`by${who.split}`);
      }
      else if (what === 5) {
        const forward = (dice(2) && has.month !== '2027-12') || has.month === '2026-12';
        p.$(forward ? 'after' : 'before').click();
        has.month = p.say('month').replace(/^(\d+)년 (\d+)월$/, (_, y, m) => `${y}-${m.padStart(2, '0')}`);
        Object.assign(has, { night: 0, plus: 0, minus: 0 });
      }
      else if (what === 6) {
        const key = one(['meal', 'plus', 'minus', 'told']);
        has[key] = one([0, 50000, 200000, 300000, 1234560]);
        p.write(key, has[key] ? String(has[key]) : '');
      }
      else if (what === 7) {
        has.kind = one(['all', 'job', 'free', 'none']);
        has.chosen = true;
        p.check(has.kind);
      }
      else if (what === 8) {
        const key = one(['pension', 'health', 'job']);
        has.off = has.off.includes(key) ? has.off.filter(x => x !== key) : [...has.off, key];
        p.check(`no-${key}`, has.off.includes(key));
      }
      else if (what === 9) {
        has.family = 1 + dice(11);
        p.choose('family', has.family > 1 ? String(has.family) : '');
      }
      else if (what === 10) {
        has.age = one([0, 60, 65]);
        p.check('over60', has.age > 0);
        p.check('over65', has.age === 65);
      }
      else { // 달력에서 아무 날이나 눌러 아무것이나 고른다
        const days = p.all('.cal td>button:not(.sun)');
        const at = dice(days.length);
        const first = new Date(`${has.month}-01T00:00:00Z`);
        const day = new Date(first.getTime() + (at - (first.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
        days[at].click();
        if (p.pane()) {
          const here = (!who.first || who.first <= day) && (!who.last || day <= who.last);
          const choice = here && dice(4) ? one(p.options()) : one(['처음 나온 날', '마지막 날']);
          const was = has.marks[day]?.minutes;
          p.choose_(choice);
          did.push(`${day} ${choice}`);
          const kind = { '일함': 'work', '다른 시간': 'work', '결근': 'gone', '가게가 쉼': 'off', '연차': 'paid', '돈 주고 쉼': 'paid' }[choice];
          if (choice === '처음 나온 날') {
            who.first = who.first === day ? '' : day;
            who.last = who.last && who.last < who.first ? '' : who.last;
          }
          else if (choice === '마지막 날') {
            who.last = who.last === day ? '' : day;
            who.first = who.last && who.first > who.last ? '' : who.first;
          }
          else {
            delete has.marks[day];
            if (kind) {
              has.marks[day] = { kind };
              if (kind === 'work') {
                const input = p.pane().querySelector('.step input');
                const minutes = one([60, 210, 300, 500, was ?? 480]);
                input.value = `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
                p.fire(input, 'input');
                has.marks[day].minutes = minutes;
              }
            }
          }
        }
      }

      const year = Number(has.month.slice(0, 4));
      const wage = has.own ? has.wage : year === 2026 ? 10320 : 10700;
      const total = who.hours.reduce((a, b) => a + b);
      const kind = has.chosen ? has.kind : total && total * 365 / 84 < 3600 ? 'job' : 'all';
      const sums = count(has.month, who, has.marks, has.gives);
      const items = earn(sums, { wage, five: who.five, packed: has.packed, night: has.night });
      const gross = items.reduce((a, x) => a + x.won, 0) + has.meal + has.plus;
      const paid = gross - Math.min(has.meal, 200000);
      const late = who.first > `${has.month}-01`;
      const out = cuts({ year, month: has.month, kind, off: [...has.off, ...(late ? ['pension', 'health'] : [])], age: has.age, told: has.told || average(who, { wage, packed: has.packed }) || paid, paid, total: gross, family: has.family, kids: 0 });
      expect([p.rows()[`${Number(has.month.slice(5))}월 급여`], p.say('o-net')], `${did.join(', ')} ${JSON.stringify({ who, has })}`).toEqual([won(gross), won(gross - out.sum - has.minus)]);
      expect(p.all('#rows tr:not(.all)').reduce((a, x) => a + Number(x.cells[1].textContent.replace(/[^\d-]/g, '')), 0)).toBe(gross - out.sum - has.minus);
    }
    expect(p.noise).toEqual([]);
  });
});

describe('글', () => {
  it('묻고 답하기의 수가 달력과 같고, 표가 안내 글의 표와 같다', () => {
    const { document } = new JSDOM(html).window;
    const text = document.body.textContent;
    expect(text).toContain('화, 목, 토요일에 나오면 2027년 1월은 13일이고 2월은 12일입니다');
    const rows = [...document.querySelectorAll('.text table tbody tr')].map(tr => [...tr.cells].map(x => x.textContent));
    expect(rows).toEqual([
      ['15시간', '836,893원', '84,420원', '752,473원'],
      ['20시간', '1,115,858원', '114,570원', '1,001,288원'],
      ['25시간', '1,394,822원', '148,000원', '1,246,822원'],
      ['30시간', '1,673,786원', '182,580원', '1,491,206원'],
      ['35시간', '1,952,750원', '217,100원', '1,735,650원'],
      ['40시간', '2,236,300원', '255,320원', '1,980,980원'],
    ]);
    ['12,840원', '9,630원', '10,320원', '장기요양보험(건강보험료의 13.9%)'].forEach(x => expect(text, x).toContain(x));
  });

  it('하지 않을 말을 하지 않는다', () => {
    const text = new JSDOM(html).window.document.body.textContent;
    ['법에 맞는', '과태료', '정확한', '무조건', '100%'].forEach(x => expect(text, x).not.toContain(x));
  });
});
