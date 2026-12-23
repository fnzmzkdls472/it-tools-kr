// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { page as academyPage } from './academy.mjs';
import { openPage } from './open.js';
import { page } from './refund.mjs';

const TODAY = '2026-12-23'; // 수요일. 성탄절과 주말이 이어져 3영업일이 29일이다
const html = {};
beforeAll(async () => {
  [html.pass, html.academy] = await Promise.all([page(), academyPage()]);
});

function put(p, cells) {
  for (const [id, value] of Object.entries(cells)) {
    p.write(id, value);
    p.$(id).blur();
  }
  return p;
}
function pass(kind, cells = {}, day = TODAY, options) {
  const p = openPage(html.pass, '/calc/refund', day, options);
  p.check(kind);
  return put(p, cells);
}
const academy = (cells = {}, day = TODAY, options) => put(openPage(html.academy, '/calc/academy-refund', day, options), cells);
const lines = p => [...p.$('lines').children].map(x => x.textContent);
const why = p => [...p.$('why').children].map(x => x.textContent);
const GYM = { paid: '360000', start: '2026-10-25', end: '2027-04-22' }; // 180일. 오늘까지 60일
const PT = { paid: '660000', all: '30', used: '8' };

describe('회원권', () => {
  it('처음에는 고르는 단추와 예시만 보이고, 고른 쪽의 칸만 나온다', () => {
    const p = openPage(html.pass, '/calc/refund', TODAY);
    const seen = () => ['kind-help', 'paid', 'start', 'all', 'rest', 'wait', 'example', 'out', 'mine'].map(p.seen);
    expect(seen()).toEqual([true, false, false, false, false, true, true, false, false]);
    expect(p.say('wait')).toBe('위에서 하나를 고르면 적을 칸이 나옵니다.');
    p.check('days');
    expect(seen()).toEqual([false, true, true, false, true, true, true, false, false]);
    expect([p.say('wait'), p.say('start-text'), p.say('end-text'), p.say('quit-text')]).toEqual(['실제로 낸 돈을 적어 주세요.', '날짜 고르기', '날짜 고르기', '2026년 12월 23일 (수)']);
    p.check('times');
    expect(seen()).toEqual([false, true, false, true, false, true, true, false, false]);
    expect(p.noise).toEqual([]);
  });

  it('기간제: 지난 날만큼과 위약금을 빼고, 언제까지인지와 보낼 글을 준다', () => {
    const p = pass('days', GYM);
    expect([p.say('o-top'), p.say('when-name'), p.say('o-when'), p.seen('example'), p.seen('why')]).toEqual(['204,000원', '언제까지', '12월 29일(화)까지', false, false]);
    expect(lines(p)).toEqual(['실제로 낸 돈', '360,000원', '이용한 만큼360,000원 ÷ 180일 × 60일', '-120,000원', '위약금 10%', '-36,000원']);
    expect(p.say('letter')).toBe([
      '회원권 환불금 계산입니다.',
      '',
      '기간: 2026년 10월 25일부터 2027년 4월 22일까지',
      '그만두는 날: 2026년 12월 23일',
      '실제로 낸 돈: 360,000원',
      '이용한 만큼: 360,000원 ÷ 180일 × 60일 = 120,000원',
      '위약금 10%: 36,000원',
      '환불금: 204,000원',
      '',
      '3영업일 안에 돌려줍니다. 12월 29일(화)까지입니다.',
      '기준: 방문판매 등에 관한 법률 제32조, 공정거래위원회 고시 제2019-9호, 체육시설법 시행령 별표 3의2',
      'https://too-liz.com/calc/refund',
    ].join('\n'));
    expect(p.noise).toEqual([]);
  });

  it('쉰 날은 지난 날에서 빼고, 사은품과 보증금은 적었을 때만 나온다', () => {
    const p = pass('days', { ...GYM, rest: '10', gift: '30000', deposit: '1만' });
    expect(p.say('o-top')).toBe('204,000원'); // 360,000 - 100,000 - 36,000 - 30,000 + 10,000
    expect(lines(p).slice(2)).toEqual(['이용한 만큼360,000원 ÷ 180일 × 50일', '-100,000원', '위약금 10%', '-36,000원', '돌려주지 않은 사은품', '-30,000원', '보증금', '10,000원']);
    for (const line of ['쉰 날: 10일', '돌려주지 않은 사은품: 30,000원', '보증금: 10,000원']) {
      expect(p.say('letter').split('\n')).toContain(line);
    }
    put(p, { rest: '61' });
    expect([p.seen('out'), p.say('wait')]).toEqual([false, '쉰 날이 지난 날보다 많습니다. 쉰 날을 다시 적어 주세요.']);
  });

  it('가게 사정이면 10%를 더하고 사은품 칸을 치운다. 요가와 필라테스는 계약서를 보라고 한다', () => {
    const p = pass('days', { ...GYM, gift: '30000' });
    p.check('ours');
    expect([p.say('o-top'), p.seen('gift'), p.seen('ours-help')]).toEqual(['276,000원', false, true]);
    expect(lines(p).slice(4)).toEqual(['가게 사정이라 더하는 10%', '36,000원']);
    expect(why(p)).toEqual(['헬스장과 태권도장의 기준입니다. 요가와 필라테스는 계약서에 적힌 것을 먼저 보세요.']);
    expect(p.say('letter')).not.toContain('사은품');
    p.check('theirs');
    expect([p.say('o-top'), p.seen('ours-help')]).toEqual(['174,000원', false]);
  });

  it('개월 단추는 시작한 날부터 센 끝나는 날을 적고, 시작한 날이 없으면 그것부터 고르게 한다', () => {
    const p = pass('days', { paid: '360000' });
    const button = n => p.window.document.querySelector(`[data-months="${n}"]`);
    const on = () => [1, 3, 6, 12].filter(n => button(n).getAttribute('aria-pressed') === 'true');
    button(6).click();
    expect([p.say('start-say'), p.$('end').value]).toEqual(['시작한 날을 먼저 골라 주세요.', '']);
    p.write('start', '2026-10-01');
    expect(p.say('start-say')).toBe('');
    button(6).click();
    expect([p.$('end').value, p.say('end-text'), on()]).toEqual(['2027-03-31', '2027년 3월 31일 (수)', [6]]);
    button(3).click();
    expect([p.$('end').value, on()]).toEqual(['2026-12-31', [3]]);
    p.write('end', '2026-12-30');
    expect(on()).toEqual([]);
  });

  it('날짜가 맞지 않으면 어디를 볼지 알린다', () => {
    const p = pass('days', { paid: '360000' });
    expect(p.say('wait')).toBe('시작한 날을 골라 주세요.');
    p.write('start', '2027-01-10');
    expect(p.say('wait')).toBe('끝나는 날을 골라 주세요.');
    p.write('end', '2027-01-09');
    expect(p.say('wait')).toBe('끝나는 날이 시작한 날보다 앞섭니다. 두 날을 다시 보세요.');
    p.write('end', '2027-07-09');
    expect([p.say('o-top'), why(p)]).toEqual(['324,000원', ['아직 쓰지 않았으면 위약금만 뺍니다. 인터넷으로 산 지 7일이 지나지 않았으면 위약금 없이 모두 돌려줍니다.']]); // 시작하기 전이다
  });

  it('한 달보다 짧으면 요가와 필라테스는 계약서를 먼저 보라고 한다', () => {
    const p = pass('days', { paid: '100000', start: '2026-12-10', end: '2027-01-09' });
    expect(why(p)).toEqual([]);
    p.write('end', '2027-01-08');
    expect(why(p)).toEqual(['한 달보다 짧은 회원권입니다. 요가와 필라테스는 계약서에 적힌 것을 먼저 보세요.']);
  });

  it('끝난 뒤이거나 이용한 만큼이 더 많으면 0원이고 까닭을 적는다', () => {
    const p = pass('days', { ...GYM, quit: '2027-05-10' });
    expect([p.say('o-top'), p.seen('when'), why(p)]).toEqual(['0원', false, ['모두 쓴 회원권이라 돌려줄 것이 없습니다.']]);
    expect(p.say('letter')).not.toContain('3영업일');
    p.write('quit', '2027-04-20');
    expect([p.say('o-top'), why(p)]).toEqual(['0원', ['이용한 만큼과 위약금을 더하면 낸 돈보다 많아서 돌려줄 회원권 값이 없습니다.']]);
    put(p, { rest: '40' }); // 쉰 날이 있으면 끝나는 날이 지나도 남는다
    p.write('quit', '2027-05-10');
    expect(lines(p)[2]).toBe('이용한 만큼360,000원 ÷ 180일 × 158일');
    expect(p.say('o-top')).toBe('8,000원');
  });

  it('그만둔 지 오래되었으면 돌려줄 날이 지났다고 알리고, 쉬는 날을 모르는 때는 날짜를 적지 않는다', () => {
    const p = pass('days', { ...GYM, quit: '2026-12-10' });
    expect([p.say('o-when'), why(p)]).toEqual(['12월 15일(화)까지', ['돌려줄 날이 지났습니다. 늦은 날만큼 이자를 더해야 합니다.']]);
    p.write('quit', '2026-11-20');
    expect([p.say('o-when'), why(p)]).toEqual(['3영업일 안', []]);
    expect(p.say('letter')).toContain('3영업일 안에 돌려줍니다.\n기준');
  });

  it('횟수제: 0번도 적은 것이고, 단위를 붙여 적어도 읽는다', () => {
    const p = pass('times', PT);
    expect([p.say('o-top'), p.say('when-name'), p.say('o-when')]).toEqual(['418,000원', '오늘 그만두면', '12월 29일(화)까지']);
    expect(p.say('letter')).toContain('이용한 만큼: 660,000원 ÷ 30회 × 8회 = 176,000원');
    expect(p.say('letter')).toContain('3영업일 안에 돌려줍니다. 오늘 그만두면 12월 29일(화)까지입니다.');
    expect(p.say('letter')).not.toContain('기간:');
    put(p, { used: '10 회' });
    expect([p.$('used').value, p.say('o-top')]).toEqual(['10', '374,000원']);
    put(p, { used: '' });
    expect([p.seen('out'), p.say('wait')]).toEqual([false, '지금까지 쓴 횟수를 적어 주세요. 안 썼으면 0을 적으세요.']);
    put(p, { used: '0' });
    expect([p.say('o-top'), why(p)]).toEqual(['594,000원', ['아직 쓰지 않았으면 위약금만 뺍니다. 인터넷으로 산 지 7일이 지나지 않았으면 위약금 없이 모두 돌려줍니다.']]);
    put(p, { used: '31' });
    expect(p.say('wait')).toBe('쓴 횟수가 모두 합친 횟수보다 많습니다. 두 칸을 다시 보세요.');
    put(p, { used: '여덟' });
    expect([p.say('used-say'), p.say('wait')]).toEqual(['숫자만 적어 주세요. 예: 30', '숫자를 다시 적어 주세요.']);
    put(p, { used: '20000' });
    expect(p.say('used-say')).toBe('10,000보다 작은 수를 적어 주세요.');
  });

  it('감춘 칸에 잘못 적은 것은 막지 않는다', () => {
    const p = pass('days', { ...GYM, gift: '모름' });
    expect(p.say('wait')).toBe('숫자를 다시 적어 주세요.');
    p.check('ours');
    expect([p.seen('out'), p.say('o-top')]).toEqual([true, '276,000원']);
    p.check('theirs');
    put(p, { gift: '', rest: '모름' });
    expect(p.seen('out')).toBe(false);
    p.check('times');
    put(p, { all: '30', used: '10' });
    expect([p.seen('out'), p.say('o-top')]).toEqual([true, '204,000원']);
  });

  it('글을 복사하고, 금액이 바뀌면 복사했다는 말을 치운다', async () => {
    const p = pass('times', PT);
    await p.press('copy');
    expect([p.clipboard, p.say('said')]).toEqual([[p.say('letter')], '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.']);
    put(p, { used: '9' });
    expect(p.say('said')).toBe('');
  });

  it('뒤로 가기로 돌아오면 브라우저가 되살린 것으로 다시 계산하고, 접어 둔 칸에 든 것이 있으면 편다', () => {
    const restored = 'document.getElementById("days").checked = true; for (const [id, value] of [["paid", "360,000"], ["start", "2026-10-25"], ["end", "2027-04-22"], ["quit", "2026-12-22"], ["rest", "9"]]) document.getElementById(id).value = value;';
    const p = openPage(html.pass, '/calc/refund', TODAY, { restored });
    p.window.dispatchEvent(new p.window.Event('pageshow'));
    expect([p.seen('out'), lines(p)[2], p.say('quit-text'), p.$('more').open]).toEqual([true, '이용한 만큼360,000원 ÷ 180일 × 50일', '2026년 12월 22일 (화)', true]);
    expect(p.noise).toEqual([]);
    const q = openPage(html.pass, '/calc/refund', TODAY);
    q.window.dispatchEvent(new q.window.Event('pageshow'));
    expect(q.$('more').open).toBe(false);
  });
});

describe('학원비', () => {
  const E = { fee: '240000', all: '24', passed: '6' };

  it('적을 것을 하나씩 알리고 예시를 보여 준다', () => {
    const p = academy();
    expect([p.say('wait'), p.seen('example'), p.seen('out')]).toEqual(['한 달 교습비와 수업 횟수를 적으면 환불금이 여기에 나옵니다.', true, false]);
    put(p, { fee: '24만' });
    expect(p.say('wait')).toBe('한 달에 수업이 모두 몇 번인지 적어 주세요.');
    put(p, { all: '24' });
    expect(p.say('wait')).toBe('지나간 수업을 적어 주세요. 아직 시작하지 않았으면 0을 적으세요.');
    put(p, { passed: '25' });
    expect(p.say('wait')).toBe('지나간 수업이 한 달 수업보다 많습니다. 두 칸을 다시 보세요.');
    put(p, { passed: '6' });
    expect([p.say('o-top'), p.seen('example')]).toEqual(['160,000원', false]);
    expect(p.noise).toEqual([]);
  });

  it.each([
    ['0', '240,000원', '아직 시작하지 않은 수업이라 모두 돌려줍니다.', '이번 달 교습비', '240,000원'],
    ['6', '160,000원', '아직 수업의 3분의 1이 지나지 않아서 이번 달 교습비의 3분의 2를 돌려줍니다.', '이번 달 교습비의 3분의 2', '240,000원의 3분의 2 = 160,000원'],
    ['8', '160,000원', '수업이 딱 3분의 1 지났습니다. 이때까지는 이번 달 교습비의 3분의 2를 돌려줍니다.', '이번 달 교습비의 3분의 2', '240,000원의 3분의 2 = 160,000원'],
    ['9', '120,000원', '수업의 3분의 1은 지났고 2분의 1은 지나지 않아서 이번 달 교습비의 2분의 1을 돌려줍니다.', '이번 달 교습비의 2분의 1', '240,000원의 2분의 1 = 120,000원'],
    ['12', '120,000원', '수업이 딱 2분의 1 지났습니다. 이때까지는 이번 달 교습비의 2분의 1을 돌려줍니다.', '이번 달 교습비의 2분의 1', '240,000원의 2분의 1 = 120,000원'],
    ['13', '0원', '수업의 2분의 1이 지나서 이번 달 교습비는 돌려주지 않습니다.', '이번 달 교습비', '없음'],
  ])('24번 가운데 %s번이 지났으면 %s', (passed, top, first, label, told) => {
    const p = academy({ ...E, passed });
    expect([p.say('o-top'), why(p)[0], lines(p)[0]]).toEqual([top, first, label]);
    expect(why(p)[1]).toBe('한 달 24번이면 8번까지 3분의 2, 12번까지 2분의 1입니다.');
    expect(p.say('letter')).toContain(`이번 달에서 돌려줄 돈: ${told}\n`);
    expect(p.seen('when')).toBe(top !== '0원');
  });

  it('미리 낸 달은 모두 돌려주고, 5일 안의 날짜를 알린다', () => {
    const p = academy({ ...E, passed: '10', ahead: '1' });
    expect([p.say('o-top'), p.say('o-when')]).toEqual(['360,000원', '12월 28일(월)까지']);
    expect(lines(p)).toEqual(['이번 달 교습비의 2분의 1', '120,000원', '시작하지 않은 1달 치', '240,000원']);
    expect(p.say('letter')).toBe([
      '학원비 환불금 계산입니다.',
      '',
      '한 달 교습비: 240,000원',
      '이번 달 수업: 24번 가운데 10번 지남',
      '이번 달에서 돌려줄 돈: 240,000원의 2분의 1 = 120,000원',
      '시작하지 않은 1달 치: 240,000원',
      '환불금: 360,000원',
      '',
      '그만둔 날부터 5일 안에 돌려줍니다. 오늘 그만두면 12월 28일(월)까지입니다.',
      '기준: 학원의 설립·운영 및 과외교습에 관한 법률 시행령 별표 4',
      'https://too-liz.com/calc/academy-refund',
    ].join('\n'));
  });

  it('수업이 적어 3분의 1을 셀 수 없으면 몇 번까지인지는 적지 않는다', () => {
    const p = academy({ fee: '100000', all: '2', passed: '1' });
    expect([p.say('o-top'), why(p)]).toEqual(['50,000원', ['수업이 딱 2분의 1 지났습니다. 이때까지는 이번 달 교습비의 2분의 1을 돌려줍니다.']]);
  });

  it('쉬는 날을 모르는 해에는 날짜 없이 5일 안이라고만 적는다', () => {
    const p = academy(E, '2028-03-02');
    expect([p.say('o-when'), p.say('letter').includes('5일 안에 돌려줍니다.\n기준')]).toEqual(['5일 안', true]);
  });
});

describe('두 쪽의 글', () => {
  it('주소의 퍼센트 글자가 깨지지 않고, 이름표가 가리키는 칸이 모두 있다', () => {
    for (const text of Object.values(html)) {
      expect(text).not.toMatch(/href="[^"]*<span/);
      const { window } = openPage(text, '/calc/refund', TODAY);
      const { document } = window;
      for (const label of document.querySelectorAll('label[for]')) {
        expect(document.getElementById(label.htmlFor), label.htmlFor).toBeTruthy();
      }
      for (const input of document.querySelectorAll('[aria-describedby]')) {
        for (const id of input.getAttribute('aria-describedby').split(' ')) {
          expect(document.getElementById(id), id).toBeTruthy();
        }
      }
    }
  });
});
