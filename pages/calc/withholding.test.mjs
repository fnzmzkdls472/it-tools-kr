// @vitest-environment node
import { JSDOM, VirtualConsole } from 'jsdom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { won } from './shared.js';
import { pay } from './withholding-calc.js';
import { page } from './withholding.mjs';

let html;
beforeAll(async () => {
  html = await page();
});

// 손님이 여는 쪽 그대로를 연다. day 는 한국의 오늘. share 를 주면 공유창이 있는 휴대폰(touch 가 false 면 공유창이 있는 컴퓨터), copies 가 false 면 복사가 막힌 곳이다
// restored 에는 뒤로 가기로 다시 열 때 브라우저가 되살려 둔 것을 적는다. 쪽의 스크립트보다 먼저 돈다
function open(day, { share, touch = Boolean(share), copies = true, restored = '' } = {}) {
  const console = new VirtualConsole();
  const noise = [];
  for (const kind of ['log', 'info', 'warn', 'error', 'jsdomError']) {
    console.on(kind, message => noise.push(String(message)));
  }
  const clipboard = [];
  const at = html.lastIndexOf('<script>');
  const { window } = new JSDOM(`${html.slice(0, at)}<script>${restored}</script>${html.slice(at)}`, {
    url: 'https://too-liz.com/calc/withholding',
    runScripts: 'dangerously',
    pretendToBeVisual: true, // 이것이 없으면 늘 안 보이는 쪽(document.hidden)이 된다
    virtualConsole: console,
    beforeParse(w) {
      w.Date.now = () => Date.parse(`${day}T12:00:00+09:00`);
      w.matchMedia = query => ({ matches: query === `(pointer: ${touch ? 'coarse' : 'fine'})` });
      w.navigator.share = share;
      w.navigator.clipboard = { writeText: async text => (copies ? clipboard.push(text) : Promise.reject(new Error('막힘'))) };
      w.document.execCommand = () => copies;
    },
  });
  const $ = id => window.document.getElementById(id);
  const fire = (node, type) => node.dispatchEvent(new window.Event(type, { bubbles: true }));
  return {
    window,
    clipboard,
    noise,
    $,
    say: id => $(id).textContent,
    // 화면에 보이는지. 감춘 칸 안에 있어도 보이지 않는 것이다
    seen: id => !$(id).closest('[hidden]'),
    money(text) {
      $('amount').focus();
      $('amount').value = text;
      fire($('amount'), 'input');
    },
    leave: () => $('amount').blur(),
    enter(id) {
      $(id).focus();
      $(id).dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter' }));
    },
    pick(value) {
      $('day').value = value;
      fire($('day'), 'input');
    },
    check(id, on = true) {
      $(id).checked = on;
      fire($(id), 'change');
    },
    memo(text) {
      $('memo').value = text;
      fire($('memo'), 'input');
    },
    press: async (id) => {
      $(id).click();
      await new Promise(resolve => setTimeout(resolve));
    },
  };
}
const top = p => `${p.say('l-top')} ${p.say('o-top')}`;
const why = p => ['same', 'why-old', 'why-new', 'why-kept', 'why-small'].filter(p.seen).map(p.say).join('').trim();

describe('처음 열었을 때', () => {
  it('오늘 날짜와 예시로 계산해 두고, 보낼 글은 아직 보이지 않는다', () => {
    const p = open('2026-12-23');
    expect(p.say('day-text')).toBe('2026년 12월 23일 (수)');
    expect(p.$('amount').value).toBe('1,000,000');
    expect(top(p)).toBe('보낼 돈 967,000원');
    expect([p.say('l-sum'), p.say('o-sum')]).toEqual(['뗄 세금 (3.3%)', '33,000원']);
    expect(why(p)).toBe('2026년 12월 31일까지 주면 3.3%, 2027년 1월 1일부터 주면 2.2%를 뗍니다. 3.3% 그대로인 일도 있습니다.');
    expect(['example', 'wait', 'mine', 'kept-pick'].map(p.seen)).toEqual([true, true, false, false]);
    expect(p.say('kept-ask')).toBe('3.3% 그대로인 일은 무엇인가요?');
    expect(p.noise).toEqual([]);
  });

  it('해가 바뀌면 저절로 2.2%로 계산하고, 3.3% 그대로인 일인지 고를 수 있다', () => {
    const p = open('2027-01-01');
    expect(top(p)).toBe('보낼 돈 978,000원');
    expect([p.say('l-sum'), p.say('l-income')]).toEqual(['뗄 세금 (2.2%)', '소득세 2%']);
    expect(why(p)).toBe('2027년 1월 1일부터 주는 돈은 2.2%를 뗍니다. 일은 2026년에 했어도 같습니다.');
    expect([p.say('kept-ask'), p.seen('kept-pick')]).toEqual(['3.3% 그대로인 일인가요?', true]);
  });

  it('뒤로 가기로 다시 열면, 브라우저가 전에 고른 것과 날짜를 되살려 두었어도 처음부터 시작한다', () => {
    const restored = 'for (const id of ["after", "kept"]) { document.getElementById(id).checked = true; } document.getElementById("day").value = "2026-12-30";';
    const p = open('2027-01-05', { restored });
    const now = () => [p.$('after').checked, p.$('kept').checked, p.say('day-text'), top(p)];
    expect(now()).toEqual([false, false, '2027년 1월 5일 (화)', '보낼 돈 978,000원']);
    p.window.eval(restored); // 크롬은 쪽을 다 연 뒤에 되살린다. 사파리는 위처럼 스크립트보다 먼저다
    p.window.dispatchEvent(new p.window.Event('pageshow'));
    expect(now()).toEqual([false, false, '2027년 1월 5일 (화)', '보낼 돈 978,000원']);
  });

  it('쪽이 다 열리기 전에 손님이 고른 것은 지우지 않는다', () => {
    const p = open('2027-01-05');
    p.check('after');
    p.pick('2026-12-30');
    p.window.dispatchEvent(new p.window.Event('pageshow'));
    expect([p.$('after').checked, p.say('day-text'), top(p)]).toEqual([true, '2026년 12월 30일 (수)', '세금 떼기 전 1,034,120원']);
  });
});

describe('금액', () => {
  it('자판의 완료를 누르면 두 칸 모두 자판이 내려간다', () => {
    const p = open('2027-01-05');
    p.money('35만');
    p.enter('amount');
    expect([p.$('amount').value, p.window.document.activeElement.id]).toEqual(['350,000', '']);
    p.enter('memo');
    expect(p.window.document.activeElement.id).toBe('');
  });

  it('적는 대로 쉼표를 찍고 계산하며, 보낼 글과 할 일이 나온다', () => {
    const p = open('2027-01-05');
    p.money('400000');
    expect(p.$('amount').value).toBe('400,000');
    expect([top(p), p.say('o-income'), p.say('o-local'), p.say('o-low')]).toEqual(['보낼 돈 391,200원', '8,000원', '800원', '400,000원']);
    expect(['example', 'wait', 'mine'].map(p.seen)).toEqual([false, false, true]);
  });

  it('누르면 예시가 비워지고, 적지 않거나 0을 적고 나가면 예시로 돌아온다', () => {
    const p = open('2027-01-05');
    p.$('amount').focus();
    expect(p.$('amount').value).toBe('');
    for (const nothing of [undefined, '', '0']) {
      if (nothing !== undefined) {
        p.money(nothing);
      }
      p.leave();
      expect([p.$('amount').value, top(p), p.seen('example'), p.seen('mine')]).toEqual(['1,000,000', '보낼 돈 978,000원', true, false]);
      p.check('after'); // 예시인 채로 다른 것을 골라도 보낼 글이 나오지 않는다
      expect([p.seen('example'), p.seen('mine')]).toEqual([true, false]);
      p.check('after', false);
    }
  });

  it('뒤로 가기로 돌아왔을 때 브라우저가 되살린 금액은 손님이 적은 것으로 본다', () => {
    const p = open('2027-01-05');
    const back = () => p.window.dispatchEvent(new p.window.Event('pageshow'));
    back();
    expect([top(p), p.seen('example'), p.seen('mine')]).toEqual(['보낼 돈 978,000원', true, false]);
    p.$('amount').value = '400,000';
    back();
    expect([top(p), p.seen('example'), p.seen('mine')]).toEqual(['보낼 돈 391,200원', false, true]);
  });

  it('가운데를 고칠 때는 쉼표를 다시 찍지 않아 커서가 뒤로 밀리지 않는다', () => {
    const p = open('2027-01-05');
    p.money('400000');
    p.$('amount').value = '4500,000';
    p.$('amount').setSelectionRange(2, 2);
    p.$('amount').dispatchEvent(new p.window.Event('input', { bubbles: true }));
    expect([p.$('amount').value, p.$('amount').selectionStart, top(p)]).toEqual(['4500,000', 2, '보낼 돈 4,401,000원']);
    p.money('99999999999999999'); // 너무 길면 쉼표를 찍다가 숫자가 달라진다
    expect(p.$('amount').value).toBe('99999999999999999');
  });

  it('적은 금액을 다시 누르면 통째로 골라져, 바로 새 금액을 적을 수 있다', async () => {
    const p = open('2027-01-05');
    p.money('400000');
    p.leave();
    p.$('amount').focus();
    await new Promise(resolve => setTimeout(resolve, 5));
    expect([p.$('amount').selectionStart, p.$('amount').selectionEnd]).toEqual([0, 7]);
  });

  it('한글을 한 글자씩 만드는 동안에는 틀렸다고 하지 않고, 다 만든 뒤에 알린다', () => {
    const p = open('2027-01-05');
    p.money('');
    p.$('amount').value = 'ㅅ';
    p.$('amount').dispatchEvent(new p.window.InputEvent('input', { bubbles: true, isComposing: true }));
    expect(p.say('amount-say')).toBe('');
    p.$('amount').dispatchEvent(new p.window.Event('compositionend'));
    expect(p.say('amount-say')).toBe('금액만 적어 주세요. 예: 500,000');
  });

  it('한 줄에 안 들어가는 금액은 쉼표 뒤나 원 앞에서만 줄을 바꾸게 한다', () => {
    const p = open('2027-01-05');
    p.money('1500000');
    expect(p.$('o-top').innerHTML).toBe('1,467,000원');
    p.window.Range.prototype.getClientRects = () => ({ length: 2 }); // jsdom 은 줄을 재지 못한다. 두 줄이 된 것으로 친다
    p.money('1500000');
    expect(p.$('o-top').innerHTML).toBe('1,<wbr>467,<wbr>000<wbr>원');
    expect(p.say('letter')).toContain('받으실 돈: 1,467,000원\n');
    p.window.Range.prototype.getClientRects = () => ({ length: 1 });
    p.window.dispatchEvent(new p.window.Event('resize')); // 자판이 올라와 높이만 달라졌다
    expect(p.$('o-top').innerHTML).toContain('<wbr>');
    p.window.innerWidth += 400; // 옆으로 돌려 한 줄에 들어간다
    p.window.dispatchEvent(new p.window.Event('resize'));
    expect(p.$('o-top').innerHTML).toBe('1,467,000원');
  });

  it('글자로 적으면 얼마로 읽었는지 보여 준다', () => {
    const p = open('2027-01-08');
    p.money('150만');
    expect([p.say('amount-say'), top(p)]).toEqual(['1,500,000원으로 읽었습니다.', '보낼 돈 1,467,000원']);
    p.leave();
    expect(p.$('amount').value).toBe('1,500,000');
  });

  it.each([
    ['1월 50만원', '금액만 적어 주세요. 예: 500,000'],
    ['400.000', '금액만 적어 주세요. 예: 500,000'],
    ['1000000000', '10억 원보다 적은 금액을 적어 주세요.'],
  ])('%s 이면 옛 답과 보낼 글을 모두 감춘다', (text, say) => {
    const p = open('2027-01-05');
    p.money('400000');
    p.money(text);
    expect([p.say('amount-say'), p.$('amount-say').className]).toEqual([say, 'say bad']);
    expect(['out', 'mine'].map(p.seen)).toEqual([false, false]);
    p.leave();
    expect([p.say('amount-say'), p.seen('out')]).toEqual([say, false]);
    p.money('999999999');
    expect([p.say('amount-say'), p.$('amount-say').className, top(p), p.seen('mine')]).toEqual(['', 'say', '보낼 돈 978,000,019원', true]);
  });
});

describe('고르는 것', () => {
  it('손에 쥐는 돈이면 세금 떼기 전 금액을 크게 보이고, 보낼 돈은 그대로라고 알린다', () => {
    const p = open('2027-01-05');
    p.money('1000000');
    p.check('after');
    expect([top(p), p.say('l-low'), p.say('o-low')]).toEqual(['세금 떼기 전 1,022,480원', '보낼 돈', '1,000,000원']);
    expect(why(p)).toMatch(/^손에 쥐는 돈으로 약속했으니 보낼 돈은 1,000,000원 그대로입니다\. /);
    expect(p.say('letter')).toContain('세금 떼기 전: 1,022,480원\n');
    expect(p.say('letter')).toContain('받으실 돈: 1,000,000원\n');
  });

  it('3.3% 그대로인 일을 고르면 3.3%를 떼고, 간이지급명세서를 1월 말일까지 내는 때를 알린다', () => {
    const p = open('2027-01-10');
    p.money('1000000');
    expect(p.seen('kept-do')).toBe(false);
    p.check('kept');
    expect([top(p), why(p), p.seen('kept-do')]).toEqual(['보낼 돈 967,000원', '3.3% 그대로인 일로 고르셔서 3.3%를 뗍니다.', true]);
    expect(p.say('letter')).not.toContain('2.2%');
    expect(p.say('letter')).toContain('\n이 일은 지금도 3.3%를 뗍니다.\n이 글은');

    p.pick('2026-12-30'); // 2026년이면 모두 3.3%라 고른 것과 상관없다
    expect([top(p), p.seen('kept-pick'), p.seen('kept-do')]).toEqual(['보낼 돈 967,000원', false, false]);
    expect(why(p)).toMatch(/^2026년 12월 31일까지 주면 3\.3%/);
  });

  it('3.3% 그대로인 일의 적은 금액이면 의료보건 일은 떼지 않는다고 알린다', () => {
    const p = open('2027-01-10');
    p.money('33333');
    expect(why(p)).not.toContain('의료보건');
    p.check('kept');
    expect(why(p)).toBe('3.3% 그대로인 일로 고르셔서 3.3%를 뗍니다. 의료보건 일이면 이 금액은 떼지 않습니다.');
    p.money('33334');
    expect(why(p)).not.toContain('의료보건');
  });

  it('2024년 7월 1일 전의 날은 계산하지 않는다. 날을 지우면 오늘로 돌아온다', () => {
    const p = open('2027-01-05');
    p.pick('2024-06-30');
    for (const text of ['', '400000']) {
      p.money(text);
      expect([p.say('day-say'), ...['out', 'mine', 'wait'].map(p.seen)]).toEqual(['2024년 7월 1일부터 준 돈만 계산합니다.', false, false, false]);
    }
    p.pick('2024-07-01');
    expect([p.say('day-say'), top(p)]).toEqual(['', '보낼 돈 386,800원']);
    p.pick('');
    expect([p.say('day-text'), top(p)]).toEqual(['2027년 1월 5일 (화)', '보낼 돈 391,200원']);
  });

  it('컴퓨터에서는 날짜 칸 어디를 눌러도 달력을 열고, 휴대폰에서는 브라우저에 맡긴다', () => {
    for (const touch of [false, true]) {
      const p = open('2027-01-05', { touch });
      p.$('day').showPicker = vi.fn();
      p.$('day').click();
      expect(p.$('day').showPicker).toHaveBeenCalledTimes(touch ? 0 : 1);
    }
  });

  it('자판으로 날을 고치다가 없는 날(2월 31일)이 되어도 오늘로 되돌리지 않고 마저 적게 둔다', () => {
    const p = open('2026-12-31');
    p.money('400000');
    Object.defineProperty(p.$('day'), 'validity', { value: { badInput: true } });
    p.pick('');
    expect([p.$('day').value, p.say('day-text'), p.say('day-say'), p.seen('out'), p.seen('mine')]).toEqual(['', '날짜 고르기', '', false, false]);
    p.pick('2027-02-15');
    expect([p.say('day-text'), top(p), p.say('tax-day')]).toEqual(['2027년 2월 15일 (월)', '보낼 돈 391,200원', '3월 10일(수)까지']);
  });

  it('자판으로 해를 두 자리(27)로 적고 나가면 2027년으로 읽는다', () => {
    const p = open('2026-12-31');
    p.money('400000');
    p.$('day').focus();
    p.pick('0027-01-05');
    expect([p.say('day-text'), p.seen('out')]).toEqual(['날짜 고르기', false]);
    p.$('day').blur();
    expect([p.$('day').value, p.say('day-text'), top(p)]).toEqual(['2027-01-05', '2027년 1월 5일 (화)', '보낼 돈 391,200원']);
  });

  it('밤 12시를 넘겨 다시 보면 새날로 맞추고, 손님이 고른 날은 그대로 둔다', () => {
    const p = open('2026-12-31');
    const look = (day) => {
      p.window.Date.now = () => Date.parse(`${day}T00:01:00+09:00`);
      p.window.document.dispatchEvent(new p.window.Event('visibilitychange'));
      return p.say('day-text');
    };
    expect(look('2027-01-01')).toBe('2027년 1월 1일 (금)');
    expect(top(p)).toBe('보낼 돈 978,000원');
    p.pick('2027-01-20');
    expect(look('2027-01-02')).toBe('2027년 1월 20일 (수)');
  });

  it('금액을 적어 둔 사이에 날이 바뀌면 알려 주고, 보낸 날을 고르거나 금액을 새로 적으면 그만둔다', () => {
    const p = open('2026-12-31');
    const look = (day) => {
      p.window.Date.now = () => Date.parse(`${day}T00:01:00+09:00`);
      p.window.document.dispatchEvent(new p.window.Event('visibilitychange'));
    };
    const told = '날이 바뀌어 오늘 날짜로 다시 계산했습니다. 이미 보낸 돈이면 보낸 날을 고르세요.';
    look('2026-12-31');
    p.money('1000000');
    look('2026-12-31');
    expect(p.say('day-say')).toBe('');
    look('2027-01-01');
    look('2027-01-01');
    expect([top(p), p.say('day-say')]).toEqual(['보낼 돈 978,000원', told]);
    p.pick('2026-12-31');
    expect([top(p), p.say('day-say')]).toEqual(['보낼 돈 967,000원', '']);
    p.pick('2027-01-01');
    look('2027-01-02');
    expect(p.say('day-say')).toBe(told);
    p.money('');
    p.money('1000000'); // 같은 금액이어도 새로 적은 것이다
    expect(p.say('day-say')).toBe('');
  });
});

describe('받는 사람에게 보낼 글', () => {
  it('무슨 돈인지 적으면 한 줄로 들어가고, 비우면 빠진다', () => {
    const p = open('2027-01-05');
    p.money('400000');
    const text = [
      '2027년 1월 5일 지급 내역입니다.',
      '내용: 12월 수업 8회',
      '세금 떼기 전: 400,000원',
      '소득세(2%): 8,000원',
      '지방소득세(소득세의 10%): 800원',
      '받으실 돈: 391,200원',
      '2027년 1월 1일부터 받는 돈은 3.3%가 아니라 2.2%를 뗍니다.',
      '이 글은 원천징수영수증이 아닙니다.',
    ];
    p.memo(' 12월 수업 8회 ');
    expect(p.say('letter').split('\n')).toEqual(text);
    p.memo('  ');
    expect(p.say('letter').split('\n')).toEqual(text.filter(line => !line.startsWith('내용')));
    p.memo('<b>수업</b> & "강의"');
    expect(p.say('letter')).toContain('내용: <b>수업</b> & "강의"\n');
  });

  it('공유창이 있는 휴대폰에서는 글만 보낸다. 닫으면 아무 말도 하지 않고, 안 열리면 복사한다', async () => {
    let answer = async () => {};
    const share = vi.fn(what => answer(what));
    const p = open('2026-12-31', { share });
    p.money('333333');
    expect([p.seen('send'), p.seen('copy'), p.$('copy').className]).toEqual([true, true, 'btn line']);
    expect(open('2026-12-31', { share, touch: false }).$('send').hidden).toBe(true); // 컴퓨터에서는 공유창이 있어도 복사만 둔다
    await p.press('send');
    expect(share.mock.calls).toEqual([[{ text: p.say('letter') }]]);
    expect(p.say('letter')).toContain('받으실 돈: 322,353원\n이 글은');

    answer = () => Promise.reject(Object.assign(new Error('닫음'), { name: 'AbortError' }));
    await p.press('send');
    expect([p.say('said'), p.clipboard]).toEqual(['', []]);

    answer = () => Promise.reject(Object.assign(new Error('막힘'), { name: 'NotAllowedError' }));
    await p.press('send');
    expect(p.say('said')).toBe('복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.');
    expect(p.clipboard).toEqual([p.say('letter')]);
  });

  it('보내기를 잇달아 두 번 눌러도 복사했다고 하지 않는다. 한참 뒤에도 안 열리면 공유창이 멈춘 것이라 복사한다', async () => {
    const share = vi.fn(() => (share.mock.calls.length === 1 ? new Promise(() => {}) : Promise.reject(Object.assign(new Error('열려 있음'), { name: 'InvalidStateError' }))));
    const p = open('2027-01-05', { share });
    p.money('400000');
    await p.press('send');
    await p.press('send');
    expect([share.mock.calls.length, p.say('said'), p.clipboard]).toEqual([2, '', []]);
    p.window.Date.now = () => Date.parse('2027-01-05T12:00:10+09:00');
    await p.press('send');
    expect(p.clipboard).toEqual([p.say('letter')]);
  });

  it('복사가 막힌 곳에서는 글을 꺼내 보이고, 글이 바뀌면 옛 글을 치운다', async () => {
    const p = open('2027-01-05', { copies: false });
    p.money('400000');
    expect(p.seen('send')).toBe(false);
    await p.press('copy');
    expect([p.seen('by-hand'), p.$('by-hand').value]).toEqual([true, p.say('letter')]);
    expect(p.say('said')).toContain('길게 눌러');
    p.money('500000');
    expect([p.seen('by-hand'), p.say('said')]).toEqual([false, '']);
  });
});

describe('보낸 다음에 할 일', () => {
  it('준 달의 다음 달 10일과 말일을 요일과 함께 알린다. 쉬는 날이면 그다음 날이다', () => {
    const p = open('2026-12-31');
    p.money('1000000');
    expect(['tax-day', 'tax-do', 'report-day'].map(p.say)).toEqual([
      '1월 11일(월)까지',
      '이번에 뗀 소득세 30,000원은 홈택스, 지방소득세 3,000원은 위택스(서울은 이택스)에 신고하고 냅니다.',
      '2월 1일(월)까지',
    ]);
  });

  it('뗄 세금이 0원이어도 감추지 않는다', () => {
    const p = open('2027-01-08');
    p.money('499');
    expect([top(p), p.say('tax-do')]).toEqual(['보낼 돈 499원', '이번에 뗀 세금은 0원입니다. 그래도 홈택스 원천세 신고는 합니다.']);
  });
});

describe('약속과 글', () => {
  it('적은 것을 주소, 쪽 제목, 저장소, 콘솔, 바깥 어디에도 남기지 않는다', async () => {
    const p = open('2027-01-05');
    const address = p.window.location.href;
    const title = p.window.document.title;
    p.money('7654321');
    p.memo('홍길동 수업');
    await p.press('copy');
    const { document, localStorage, sessionStorage, location } = p.window;
    expect([location.href, document.title, document.cookie, localStorage.length, sessionStorage.length]).toEqual([address, title, '', 0, 0]);
    expect(p.noise).toEqual([]);
    const script = html.slice(html.lastIndexOf('<script>'));
    expect(script).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|new Image|console\./);
  });

  it('금액과 무슨 돈인지는 브라우저가 기억하지 않게 하고, 고르는 칸에는 그 표시를 달지 않는다', () => {
    const { document } = new JSDOM(html).window;
    expect([...document.querySelectorAll('[autocomplete=off]')].map(input => input.id)).toEqual(['amount', 'memo']); // 까닭은 shared.js 의 keepChoices 에 있다
  });

  it('제목은 40자, 설명은 80자를 넘지 않고, 쓰지 않기로 한 글자와 말이 없다', () => {
    const { document } = new JSDOM(html).window;
    expect(document.title.length).toBeLessThanOrEqual(40);
    expect(document.querySelector('meta[name=description]').content.length).toBeLessThanOrEqual(80);
    for (const node of document.querySelectorAll('script:not([type]), style')) {
      node.remove();
    }
    expect(document.documentElement.innerHTML).not.toMatch(/[\u2018\u2019\u201C\u201D\u2013\u2014\u2026]|셈|최고|완벽|법적 효력|절세|국회/);
    expect(document.querySelectorAll('h1')).toHaveLength(1);
    expect(document.querySelector('.calc a[href^="#"]').getAttribute('href')).toBe(`#${document.querySelector('.text h2').id}`);
  });
});

// 시험에 쓰는 jsdom 은 모양 규칙의 세기를 따지지 않아, 무엇이 화면에 보이는지 알지 못한다. 그래서 규칙이 그대로 있는지를 본다
it('감춘 칸은 다른 모양 규칙이 다시 보이게 하지 못하고, 단추 위의 물음은 화면에 보인다', () => {
  expect(html).toContain('.tool [hidden]{display:none!important}');
  expect(html).toContain('.tool .kind legend{position:static;'); // style.css 는 이 물음을 화면 밖으로 치워 둔다
});

it('설명 글에 적어 둔 금액이 계산한 값과 같다', () => {
  const { document } = new JSDOM(html).window;
  const told = question => [...document.querySelectorAll('.text details')].find(d => d.querySelector('summary').textContent === question).textContent;
  const [old, now] = ['2026-12-31', '2027-01-01'];
  const after = told('손에 쥐는 돈으로 약속했으면요?');
  expect(after).toContain(`2026년에 주면 ${won(pay({ day: old, amount: 1e6, after: true }).gross)}, 2027년에 주면 ${won(pay({ day: now, amount: 1e6, after: true }).gross)}입니다.`);
  expect(after).toContain(`${won(pay({ day: old, amount: 1e6 }).net)}에서 ${won(pay({ day: now, amount: 1e6 }).net)}으로`);
  expect(told('금액이 적어도 떼나요?')).toContain(`3만 원을 주면 ${won(pay({ day: now, amount: 30000 }).sum)}을`);
});
