import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openStore } from './store.js';

function open(version = 1) {
  return openStore({
    key: 'test',
    version,
    guide: '지우지 마세요',
    empty: () => ({ list: [] }),
    clean: raw => ({ list: Array.isArray(raw.list) ? raw.list : [] }),
  });
}
const add = (store, x) => store.change(data => data.list.push(x));

// 저장이 실패하는 브라우저를 흉내 낸다
function failing(run, test = () => true) {
  const real = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    if (test(key, value)) {
      throw new DOMException('자리가 없음', 'QuotaExceededError');
    }
    real.call(this, key, value);
  };
  try {
    run();
  }
  finally {
    Storage.prototype.setItem = real;
  }
}

beforeEach(() => localStorage.clear());

describe('저장', () => {
  it('고칠 때마다 저장하고, 다시 열면 그대로 있다', () => {
    const store = open();
    add(store, 1);
    add(store, 2);
    expect(open().data).toEqual({ list: [1, 2] });
    expect(open().changes).toBe(2);
  });

  it('다른 창에서 고친 것을 덮어쓰지 않는다', () => {
    const [a, b] = [open(), open()];
    add(a, 'a');
    add(b, 'b');
    add(a, 'c');
    expect(open().data.list).toEqual(['a', 'b', 'c']);
  });

  it('다른 창에서 고치면 알려 준다', () => {
    const [a, b] = [open(), open()];
    const run = vi.fn();
    b.watch(run, () => {});
    dispatchEvent(new StorageEvent('storage', { key: 'test' }));
    expect(run).not.toHaveBeenCalled();
    add(a, 'a');
    dispatchEvent(new StorageEvent('storage', { key: 'test' }));
    expect(run).toHaveBeenCalledTimes(1);
    expect(b.data.list).toEqual(['a']);
  });

  it('처음 저장할 때 한 번만 지우지 말아 달라고 부탁한다', () => {
    const persist = vi.fn(() => Promise.resolve(false));
    vi.stubGlobal('navigator', { storage: { persist } });
    const store = open();
    add(store, 1);
    add(store, 2);
    vi.unstubAllGlobals();
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('저장이 막혀 있으면 처음부터 알리고, 이 창에서는 계속 쓸 수 있다', () => {
    failing(() => {
      const store = open();
      expect(store.trouble).toBe('blocked');
      add(store, 1);
      store.setDraft('a', { x: 1 });
      expect([store.data.list, store.trouble, store.drafts.a]).toEqual([[1], 'blocked', { x: 1 }]);
    });
  });

  it('자리가 없으면 알리고, 자리가 나면 못 저장한 것까지 저장한다', () => {
    const store = open();
    add(store, 1);
    failing(() => {
      add(store, 2);
      expect([store.trouble, store.data.list]).toEqual(['full', [1, 2]]);
    });
    add(store, 3);
    expect([store.trouble, open().data.list]).toEqual(['', [1, 2, 3]]);
  });

  it('저장이 되다가 안 되거나 안 되다가 되면 그때그때 알려 준다', () => {
    const store = open();
    const heard = [];
    store.watch(() => {}, () => heard.push(store.trouble));
    add(store, 1);
    failing(() => {
      add(store, 2);
      add(store, 3);
    });
    add(store, 4);
    expect(heard).toEqual(['full', '']);
  });

  it('저장된 것이 망가졌으면 치워 두고 새로 시작한다. 치워 둔 글은 꺼낼 수 있다', () => {
    localStorage.setItem('test', '{"v":1,"data":{"li');
    const store = open();
    expect(store.broken.text).toBe('{"v":1,"data":{"li');
    add(store, 1);
    expect([open().data.list, open().broken.text]).toEqual([[1], '{"v":1,"data":{"li']);
  });

  it('더 새 판의 자료는 건드리지 않는다', () => {
    add(open(2), 1);
    const saved = localStorage.getItem('test');
    const old = open(1);
    add(old, 2);
    expect(old.trouble).toBe('newer');
    expect(localStorage.getItem('test')).toBe(saved);
  });
});

describe('자료 파일', () => {
  it('내보내고 다시 불러온다. 첫 줄은 사람이 읽는 말이다', () => {
    const store = open();
    add(store, { name: '{괄호}와 "따옴표"' });
    const text = store.text();
    expect(text.split('\n')[0]).toBe('지우지 마세요');
    store.setFiled('2026-12-22');
    expect([open().changes, open().filed]).toEqual([0, '2026-12-22']);

    localStorage.clear();
    const other = open();
    add(other, 'x');
    const { saved, old } = other.load(`\uFEFF${text}`);
    expect(saved).toMatch(/^2\d{3}-\d\d-\d\d \d+시 \d\d분$/); // 언제 저장한 것인지
    expect(open().data.list).toEqual([{ name: '{괄호}와 "따옴표"' }]);
    expect(other.restore(old) > old).toBe(true);
    expect(open().data.list).toEqual(['x']);
  });

  it('잘못된 파일은 까닭을 말하고 지금 자료를 지킨다', () => {
    const store = open();
    add(store, 1);
    const saved = localStorage.getItem('test');
    const text = store.text();
    expect(() => store.load(text.slice(0, -5))).toThrow('망가져서');
    expect(() => store.load('')).toThrow('아닙니다');
    expect(() => store.load('{"app":"other","v":1,"data":{}}')).toThrow('아닙니다');
    expect(() => store.load('<html>{}</html>')).toThrow('아닙니다');
    expect(() => store.load(text.replace('"v":1', '"v":2'))).toThrow('더 새 판');
    expect([localStorage.getItem('test'), store.data.list, store.olds]).toEqual([saved, [1], []]);
  });

  it('자리가 모자라면 바꾸지 않는다', () => {
    const store = open();
    add(store, 1);
    const text = store.text().replace('[1]', '[2]');
    for (const key of ['test', 'test.old']) {
      failing(() => expect(() => store.load(text)).toThrow('자리가 모자라'), name => name === key);
      expect([store.data.list, open().data.list, store.trouble]).toEqual([[1], [1], '']);
    }
    store.load(text);
    expect(open().data.list).toEqual([2]);
  });

  it('저장하지 못한 것이 있을 때 불러오기에 실패해도, 저장하지 못했다는 것을 잊지 않는다', () => {
    const store = open();
    add(store, 1);
    const text = store.text().replace('[1]', '[9]');
    failing(() => {
      add(store, 2);
      expect(() => store.load(text)).toThrow('자리가 모자라');
    });
    expect([store.trouble, store.data.list]).toEqual(['full', [1, 2]]);
  });

  it('더 새 판의 자료가 있으면 불러오지 않는다', () => {
    const text = open().text();
    add(open(2), 1);
    const old = open(1);
    expect(() => old.load(text)).toThrow('옛 판');
    expect([old.olds, open(2).data.list]).toEqual([[], [1]]);
  });
});

describe('치워 둔 것', () => {
  const lists = store => store.olds.map(old => old.box?.data.list ?? old.value);
  const file = (...list) => `{"app":"test","v":1,"data":${JSON.stringify({ list })}}`;

  it('두 번 불러와도 처음 자료로 돌아갈 수 있고, 바꾸기 전의 것은 늘 남는다', () => {
    const store = open();
    add(store, '진짜');
    store.load(file('옛 파일 1'));
    store.load(file('옛 파일 2'));
    expect(lists(store)).toEqual([['옛 파일 1'], ['진짜']]);
    store.restore(store.olds[1].at);
    expect([open().data.list, lists(open())]).toEqual([['진짜'], [['옛 파일 2'], ['옛 파일 1']]]);
  });

  it('불러온 뒤에 적은 것은, 되돌리고 같은 파일을 다시 불러와도 남아 있다', () => {
    const store = open();
    add(store, '새 휴대폰');
    store.load(file(1));
    add(store, 2);
    store.restore(store.olds[0].at);
    store.load(file(1));
    expect([store.data.list, lists(store)]).toEqual([[1], [['새 휴대폰'], [1, 2]]]);
  });

  it('빈 자료와 똑같은 자료는 남기지 않는다', () => {
    const store = open();
    expect([store.load(file(1)).old, store.load(file(1)).old]).toEqual([undefined, undefined]);
    expect([store.data.list, store.olds]).toEqual([[1], []]);
  });

  it('도구가 지우면서 맡긴 것을 다시 꺼낸다', () => {
    const store = open();
    const [a, b] = [store.stash('가'), store.stash('나')];
    expect([lists(open()), a < b]).toEqual([['나', '가'], true]);
    expect([store.unstash(a), lists(open()), store.unstash(a)]).toEqual(['가', ['나'], undefined]);
  });

  it('자리가 모자라면 옛것부터 버리고 지금 것을 저장한다', () => {
    const store = open();
    add(store, 0);
    for (let i = 0; i < 12; i++) {
      store.stash(`${i}`);
    }
    expect(lists(store)).toEqual(['11', '10', '9', '8', '7', '6', '5', '4', '3', '2']);
    const size = () => Object.values(localStorage).join('').length;
    const room = size();
    failing(() => add(store, 'x'.repeat(60)), (key, value) => size() - (localStorage.getItem(key) ?? '').length + value.length > room);
    expect(store.trouble).toBe('');
    expect(open().data.list).toEqual([0, 'x'.repeat(60)]);
    expect([lists(store)[0], lists(store).length < 10]).toEqual(['11', true]);
  });

  it('다른 도구와 나눠 쓰는 자리라서, 큰 것은 적게 둔다. 마지막 것은 아무리 커도 둔다', () => {
    const store = open();
    ['a', 'b', 'c'].forEach(name => store.stash(name.repeat(4e5)));
    expect(lists(store).map(text => text[0])).toEqual(['c', 'b']);
    store.stash('d'.repeat(2e6));
    expect(lists(store).map(text => text[0])).toEqual(['d']);
  });

  it('저장이 막혀 있어도 이 창에서는 남는다', () => {
    failing(() => {
      const store = open();
      add(store, 1);
      store.stash('가');
      store.load(file(2));
      expect([store.data.list, lists(store), store.trouble]).toEqual([[2], [[1], '가'], 'blocked']);
    });
  });
});

describe('적다 만 것', () => {
  it('창을 닫아도 남고, 이름마다 따로다', () => {
    open().setDraft('a', { x: '1' });
    open().setDraft('b', { x: '2' });
    expect([open().drafts.a, open().drafts.b]).toEqual([{ x: '1' }, { x: '2' }]);
    open().setDraft('a', null);
    expect([open().drafts.a, open().drafts.b]).toEqual([undefined, { x: '2' }]);
  });

  it('저장할 자리가 없으면 이 창에 있는 것이 먼저다', () => {
    const store = open();
    store.setDraft('a', { x: '옛것' });
    failing(() => store.setDraft('a', { x: '새것' }));
    expect(store.drafts.a).toEqual({ x: '새것' });
    store.setDraft('b', { x: '2' });
    expect([open().drafts.a, open().drafts.b]).toEqual([{ x: '새것' }, { x: '2' }]);
  });
});
