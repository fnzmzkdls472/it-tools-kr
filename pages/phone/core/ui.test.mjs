import { beforeAll, describe, expect, it, vi } from 'vitest';
import { today } from './day.js';
import { back, bar, button, choice, dayField, field, finish, forget, form, go, growing, h, hush, jump, numberInput, replace, setShared, shared, start, toast } from './ui.js';

const root = document.createElement('div');
const now = () => root.textContent;
const wentBack = () => new Promise(resolve => addEventListener('popstate', () => resolve(), { once: true }));

describe('h', () => {
  it('적은 글은 HTML 로 읽지 않는다', () => {
    const el = h('p.a.b', { title: '<i>' }, '<img src=x onerror=alert(1)>', null, false, 0);
    expect(el.children).toHaveLength(0);
    expect(el.outerHTML).toBe('<p class="a b" title="<i>">&lt;img src=x onerror=alert(1)&gt;0</p>');
  });
});

describe('화면 옮기기', () => {
  let left = 0;
  beforeAll(() => {
    globalThis.scrollTo = () => {};
    document.body.append(root);
    history.replaceState(null, '', '/tool/sheet'); // 명세서 주소로 바로 들어온 때
    start({
      root,
      first: 'home',
      screens: {
        home: () => h('section', h('h1', { tabIndex: -1 }, '목록')),
        one: ({ who }) => Object.assign(h('section', h('h1', { tabIndex: -1 }, `곳 ${who}`)), { leave: () => left++ }),
        sheet: () => h('section', '명세서'),
        barred: () => h('section', bar('제목')),
        docked: () => h('section', h('div.dock', '보내기')),
      },
      paths: { sheet: '/sheet' },
    });
  });

  it('따로 주소가 있는 화면을 바로 열면 첫 화면이 나온다', () => {
    expect([now(), location.pathname]).toEqual(['목록', '/tool']);
  });

  it('한 화면씩 앞으로 가고 뒤로 온다. 주소는 정한 화면만 바뀐다', async () => {
    go('one', { who: 3 });
    expect([now(), location.pathname]).toEqual(['곳 3', '/tool']);
    go('sheet');
    expect([now(), location.pathname, left]).toEqual(['명세서', '/tool/sheet', 1]);
    back();
    await wentBack();
    expect([now(), location.pathname]).toEqual(['곳 3', '/tool']);
    back(Number.POSITIVE_INFINITY);
    await wentBack();
    expect([now(), left]).toEqual(['목록', 2]);
  });

  it('맨 위 줄의 높이를 화면마다 재고, 휴대폰을 돌리면 다시 잰다', async () => {
    const high = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(86);
    const told = () => document.documentElement.style.getPropertyValue('--bar');
    go('barred');
    expect(told()).toBe('86px');
    high.mockReturnValue(57);
    dispatchEvent(new Event('resize'));
    expect(told()).toBe('57px');
    back();
    await wentBack();
    expect(told()).toBe('0px'); // 첫 화면에는 그 줄이 없다
    high.mockRestore();
  });

  it('바꾼 화면은 뒤로 가기에 남지 않고, 함께 쓰는 값은 남는다', async () => {
    go('one', { who: 1 });
    setShared({ month: '2026-11' });
    replace('one', { who: 2 });
    expect([now(), shared.month, history.state.shared.month]).toEqual(['곳 2', '2026-11', '2026-11']);
    back();
    await wentBack();
    expect(now()).toBe('목록');
  });

  it('다 적은 화면을 접고 결과를 열면, 주소가 바뀌고 뒤로 가기는 적기 전의 화면으로 간다', async () => {
    const after = vi.fn();
    go('one', { who: 7 });
    finish('sheet', {}, after);
    expect(after).not.toHaveBeenCalled();
    await wentBack();
    expect([now(), location.pathname, history.state.depth, after.mock.calls.length]).toEqual(['명세서', '/tool/sheet', 1, 1]);
    back();
    await wentBack();
    expect([now(), location.pathname]).toEqual(['목록', '/tool']);
  });

  it('쪽 안의 다른 곳으로 내려갔다가 뒤로 가면 화면이 그대로다', async () => {
    const about = h('section', '설명');
    about.scrollIntoView = vi.fn();
    document.body.append(about);
    go('one', { who: 5 });
    jump(about);
    expect([about.scrollIntoView.mock.calls.length, document.activeElement, now()]).toEqual([1, about, '곳 5']);
    back();
    await wentBack();
    expect(now()).toBe('곳 5');
    back();
    await wentBack();
    expect(now()).toBe('목록');
  });

  it('뒤로 가면 보던 자리가 나오고, 자료가 통째로 바뀌었으면 맨 위가 나온다', async () => {
    const seen = [];
    vi.stubGlobal('scrollTo', (_, y) => seen.push(y));
    vi.stubGlobal('scrollY', 700);
    for (const change of [() => {}, forget]) {
      go('one', { who: 6 });
      change();
      back();
      await wentBack();
    }
    vi.unstubAllGlobals();
    expect(seen).toEqual([0, 700, 0, 0]);
  });

  it('화면이 바뀌자마자 같은 자리를 또 누르면 없던 일로 한다', () => {
    let pressed = 0;
    const press = (x, detail = 1) => {
      const event = new MouseEvent('click', { bubbles: true, cancelable: true, detail, clientX: x, clientY: 100 });
      root.querySelector('button').dispatchEvent(event);
      return event.defaultPrevented;
    };
    const put = () => root.append(button('button', '단추', () => pressed++));
    put();
    expect([press(50), press(50), pressed]).toEqual([false, false, 2]); // 화면이 그대로면 얼른 눌러도 된다
    replace('one', { who: 1 });
    put();
    expect([press(60), pressed]).toEqual([true, 2]);
    expect([press(200), pressed]).toEqual([false, 3]); // 다른 자리는 된다
    replace('one', { who: 2 });
    put();
    expect([press(200, 0), pressed]).toEqual([false, 4]); // 자판으로 누른 것도 된다
    replace('home');
  });
});

describe('알림', () => {
  const bar = () => document.querySelector('.toast');

  it('되돌리기는 한 번 누르면 사라진다', () => {
    let undone = 0;
    toast('지웠습니다.', () => undone++);
    bar().querySelector('button').click();
    expect([undone, bar()]).toEqual([1, null]);
  });

  it('화면을 옮겨도 시간이 다 될 때까지 남고, 커서가 들어 있으면 기다린다', () => {
    vi.useFakeTimers();
    toast('지웠습니다.', () => {});
    replace('one', { who: 1 });
    vi.advanceTimersByTime(7900);
    const undo = bar().querySelector('button');
    undo.focus();
    vi.advanceTimersByTime(60000);
    expect(bar().contains(undo)).toBe(true);
    undo.blur();
    vi.advanceTimersByTime(8000);
    expect(bar()).toBe(null);
    toast('거래처를 지웠습니다.', () => {}, true);
    vi.advanceTimersByTime(3600000);
    [...bar().querySelectorAll('button')].find(b => b.textContent === '닫기').click();
    expect(bar()).toBe(null);
    vi.useRealTimers();
    replace('home');
  });
});

describe('알림의 자리', () => {
  const { classList } = document.documentElement;

  it('읽기만 하는 알림은 다음 화면으로 가면 거두고, 되돌리기가 있으면 남긴다', async () => {
    for (const [undo, left] of [[undefined, 0], [() => {}, 1]]) {
      toast('저장했습니다.', undo);
      go('one', { who: 1 });
      expect(document.querySelectorAll('.toast')).toHaveLength(left);
      back();
      await wentBack();
    }
  });

  it('위로 올라가 새 화면의 첫 글을 가리게 되면 되돌리기가 있어도 거둔다. 닫을 때까지 두는 것은 남긴다', async () => {
    for (const [stay, left] of [[false, 0], [true, 1]]) {
      toast('적었습니다.', () => {}, stay);
      go('docked');
      expect(document.querySelectorAll('.toast')).toHaveLength(left);
      back();
      await wentBack();
    }
    hush();
  });

  it('글자를 적은 화면에서는 떠날 때까지 위에 둔다', () => {
    const input = numberInput('');
    root.append(input);
    expect(classList.contains('typing')).toBe(false);
    input.focus();
    input.blur(); // 저장 단추를 누르는 사이다. 여기서 내려오면 단추를 덮는다
    expect(classList.contains('typing')).toBe(true);
    replace('home');
    expect(classList.contains('typing')).toBe(false);
  });
});

describe('적는 칸', () => {
  it('늘어나는 칸의 높이에는 아래 여백으로 쓰는 테두리의 몫이 들어간다', () => {
    const input = h('textarea', { value: '한 줄' });
    let text = 60;
    for (const [name, value] of [['scrollHeight', () => text], ['offsetHeight', () => 74], ['clientHeight', () => 60]]) {
      Object.defineProperty(input, name, { get: value });
    }
    expect(growing(input)).toBe(input);
    input.fit();
    expect(input.style.height).toBe('74px');
    text = 86; // 두 줄이 되었다
    input.dispatchEvent(new Event('input'));
    expect(input.style.height).toBe('100px');
  });

  it('숫자 칸은 적는 동안 쉼표를 떼고 떠날 때 넣는다', () => {
    const input = numberInput('12,000');
    root.replaceChildren(field('단가', input));
    input.focus();
    expect(input.value).toBe('12000');
    input.value = '1234567.5';
    input.blur();
    expect(input.value).toBe('1,234,567.5');
    input.focus();
    input.value = '세 개쯤';
    input.blur();
    expect(input.value).toBe('세 개쯤'); // 못 읽는 것은 그대로 두고 저장할 때 알린다
  });

  it('잘못 적었다는 말은 고쳐 적으면 사라진다', () => {
    const row = field('수량', numberInput(''), { hint: '소수도 됩니다.' });
    row.say('수량을 적으세요.', true);
    expect([row.classList.contains('wrong'), row.input.getAttribute('aria-invalid')]).toEqual([true, 'true']);
    row.input.dispatchEvent(new Event('input'));
    expect([row.classList.contains('wrong'), row.querySelector('.hint').textContent]).toEqual([false, '소수도 됩니다.']);
  });

  it('고르지 않은 칸은 고르라고 알리고, 고르면 말이 사라진다', () => {
    let picked = null;
    const row = choice('부가세', [[false, '과세'], [true, '면세', '세액이 없습니다.']], null, value => (picked = value));
    root.replaceChildren(row);
    expect(row.querySelector(':checked')).toBe(null);
    row.say('고르세요.', true);
    const [, free] = row.querySelectorAll('input');
    expect([row.classList.contains('wrong'), document.activeElement === row.querySelector('input')]).toEqual([true, true]);
    free.click();
    expect([picked, row.classList.contains('wrong'), row.querySelector('.hint').textContent]).toEqual([true, false, '세액이 없습니다.']);
  });

  it('날짜가 오늘이 아니면 알리고, 단추 하나로 오늘로 바꾼다', () => {
    const row = dayField('날짜', '2026-01-31', { ask: true });
    const said = () => row.querySelector('.hint').textContent;
    expect([said(), row.querySelector('.day b').textContent]).toEqual(['오늘이 아닙니다. 오늘로 바꾸기', '1월 31일 (토)']);
    row.querySelector('[aria-label="하루 뒤"]').click();
    expect(row.input.value).toBe('2026-02-01');
    row.querySelector('.hint button').click();
    expect([row.input.value, said()]).toEqual([today(), '']);
    expect(dayField('날짜', '2026-01-31').querySelector('.hint').textContent).toBe('');
  });

  it('저장 단추를 누르면 쪽을 옮기지 않고 저장만 한다', () => {
    let saved = 0;
    const el = form(() => saved++, button('button', '딴것'), h('button', { type: 'submit' }, '저장'));
    root.replaceChildren(el);
    el.querySelectorAll('button').forEach(b => b.click());
    expect(saved).toBe(1);
  });

  it('저장하고 뒤로 가는 사이에 또 눌러도 한 번만 저장한다', async () => {
    let saved = 0;
    go('one', { who: 1 });
    const submit = h('button', { type: 'submit' }, '저장');
    root.replaceChildren(form(() => {
      saved++;
      back();
    }, submit));
    submit.click();
    submit.click();
    go('one', { who: 9 }); // 뒤로 가기가 먼저다
    await wentBack();
    expect([saved, now()]).toEqual([1, '목록']);
  });
});
