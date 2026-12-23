import { Blob } from 'node:buffer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memory } from './box.js';
import { openKeep } from './keep.js';

const boxes = new Map(); // 휴대폰마다 하나. 시험하는 곳에는 IndexedDB 가 없어서 메모리로 대신한다
let phone, full;
vi.mock('./box.js', async (original) => {
  const real = await original();
  return {
    ...real,
    async disk() {
      const box = boxes.get(phone) ?? boxes.set(phone, real.memory()).get(phone);
      return {
        ...box,
        write: list => (full && list.some(([,, value]) => value !== undefined) // 꽉 차도 지울 수는 있다
          ? Promise.reject(new DOMException('', 'QuotaExceededError'))
          : box.write(structuredClone(list))),
      };
    },
  };
});

const NAME = 'too-liz.form.test';
const PHOTO = 'data:image/jpeg;base64,AAAA';
const doc = (id, at, values) => ({ id, v: 1, made: at, at, values });
function opened(on = '내 휴대폰', options) {
  phone = on;
  return openKeep(NAME, options);
}
const file = async (keep, more = {}) => new Blob(await keep.pack({ guide: '고치지 마세요', title: '시험 양식', us: keep.rest.us, forms: keep.rest.forms, ...more }));
const edited = async (blob, edit) => new Blob([edit(await blob.text())]);

beforeEach(() => {
  vi.stubGlobal('Blob', Blob); // jsdom 의 것은 조각을 읽지 못한다
  boxes.clear();
  localStorage.clear();
  full = false;
});

describe('저장', () => {
  it('사진은 따로 두고, 꺼낸 다음에 함께 보인다', async () => {
    const keep = await opened();
    await keep.put(doc('a', 1, { 이름: '박보기', 사진: [PHOTO] }));
    const again = await opened();
    expect(again.docs.get('a').values).toEqual({ 이름: '박보기' });
    expect(again.isOpen('a')).toBe(false);
    await again.open('a');
    expect(again.whole('a')).toEqual({ 이름: '박보기', 사진: [PHOTO] });
    await again.remove('a');
    expect((await opened()).docs.size).toBe(0);
  });

  it('줄마다 든 사진도 따로 두고, 제 줄에 합쳐진다', async () => {
    const line = (곳, ...영수증) => ({ 곳, 영수증 });
    const keep = await opened();
    await keep.put(doc('a', 1, { 지출: [line('가'), line('나', PHOTO), line('다')], 사진: [PHOTO] }));
    const again = await opened();
    expect(JSON.stringify([...again.docs.values()])).not.toContain('data:');
    expect(again.docs.get('a').values['지출'].map(({ 곳 }) => 곳)).toEqual(['가', '나', '다']);
    await again.open('a');
    expect(again.whole('a')).toEqual({ 지출: [line('가'), line('나', PHOTO), line('다')], 사진: [PHOTO] });
    await again.put(doc('a', 2, { 지출: [line('나', PHOTO), line('다')], 사진: [] })); // 앞줄과 사진을 지웠다
    const third = await opened();
    await third.open('a');
    expect(third.whole('a')).toEqual({ 지출: [line('나', PHOTO), line('다')], 사진: [] });
  });

  it('사진이 그대로면 글자를 고칠 때마다 사진을 다시 저장하지 않는다', async () => {
    const keep = await opened();
    const values = (곳, 영수증) => ({ 지출: [{ 곳, 영수증 }], 사진: [PHOTO] });
    await keep.put(doc('a', 1, values('가', [PHOTO])));
    const box = boxes.get(phone);
    const { write } = box;
    const stores = [];
    box.write = (list) => {
      stores.push(list.map(([store]) => store));
      return write(list);
    };
    await keep.put(doc('a', 2, values('가나', [PHOTO])));
    await keep.put(doc('a', 3, values('가나', [PHOTO, PHOTO])));
    expect(stores).toEqual([['docs'], ['docs', 'pictures']]);
  });

  it('자리가 없으면 알리고 들고 있다가, 자리가 생기면 함께 저장한다', async () => {
    const tell = vi.fn();
    const keep = await opened(undefined, { tell });
    full = true;
    await keep.put(doc('a', 1, { 이름: '박보기' }));
    expect(keep.trouble).toBe('full');
    expect(keep.whole('a')).toEqual({ 이름: '박보기' });
    full = false;
    await keep.set('us', { 상호: '예시냉난방' });
    expect(keep.trouble).toBe('');
    expect(tell).toHaveBeenCalledTimes(2);
    const again = await opened();
    expect([again.docs.get('a').values, again.rest.us]).toEqual([{ 이름: '박보기' }, { 상호: '예시냉난방' }]);
  });

  it('꽉 찼을 때 다 쓴 서류를 지우면 바로 지워진다. 넣지 못한 것은 들고 있는다', async () => {
    const keep = await opened();
    await keep.put(doc('a', 1, { 이름: '다 쓴 것' }));
    full = true;
    await keep.put(doc('b', 2, { 이름: '방금 적은 것' }));
    await keep.remove('a');
    expect([keep.trouble, (await opened()).docs.size]).toEqual(['full', 0]);
    full = false;
    await keep.remove('c');
    expect([keep.trouble, [...(await opened()).docs.keys()]]).toEqual(['', ['b']]);
  });

  const back = keep => new Promise((resolve) => {
    keep.watch(resolve);
    dispatchEvent(new Event('focus'));
  });

  it('다른 창에서 고친 것을 돌아왔을 때 다시 읽는다', async () => {
    const [here, there] = [await opened(), await opened()];
    await there.put(doc('a', 1, { 이름: '박보기' }));
    await back(here);
    expect(here.docs.get('a').values).toEqual({ 이름: '박보기' });
  });

  it('가려진 창에서 서류를 꺼낼 때도, 그 사이에 다른 창에서 받은 서명을 먼저 읽는다', async () => {
    const [here, there] = [await opened(), await opened()];
    const run = vi.fn();
    here.watch(run);
    await here.put(doc('a', 1, { 이름: '박보기' }));
    await here.open('a');
    expect(run).not.toHaveBeenCalled(); // 제가 저장한 것에는 다시 그리지 않는다
    await new Promise(resolve => setTimeout(resolve, 5)); // 같은 순간에 고치면 다른 창이 고친 줄 모른다
    await there.put(doc('a', 2, { 이름: '박보기', 서명: { w: 1, strokes: [] }, 사진: [PHOTO] }));
    await here.open('a');
    expect(here.whole('a')).toEqual({ 이름: '박보기', 서명: { w: 1, strokes: [] }, 사진: [PHOTO] });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('다시 읽을 때, 아직 저장하지 못한 것과 지우지 못한 것은 지금 것을 지킨다', async () => {
    const [here, there] = [await opened(), await opened()];
    await here.put(doc('a', 1, { 이름: '지울 것' }));
    const box = boxes.get(phone);
    const { write } = box;
    box.write = () => Promise.reject(new DOMException('', 'QuotaExceededError'));
    await here.set('us', { 상호: '예시냉난방' });
    await here.remove('a');
    box.write = write;
    await new Promise(resolve => setTimeout(resolve, 5)); // 같은 순간에 고치면 다른 창이 고친 줄 모른다
    await there.put(doc('b', 2, { 이름: '박보기' }));
    await back(here);
    expect([[...here.docs.keys()], here.rest.us]).toEqual([['b'], { 상호: '예시냉난방' }]);
  });

  it('본보기는 아무것도 저장하지 않는다', async () => {
    const keep = await opened(undefined, { hold: true });
    await keep.put(doc('a', 1, { 이름: '박보기' }));
    expect(localStorage).toHaveLength(0);
    expect((await opened()).docs.size).toBe(0);
  });
});

describe('자료 파일', () => {
  async function old() {
    const keep = await opened('쓰던 휴대폰');
    await keep.set('us', { 상호: '예시냉난방', 로고: PHOTO });
    await keep.set('forms', { 1: { name: '시험 양식' } });
    await keep.put(doc('a', 10, { 이름: '박보기', 사진: [PHOTO, PHOTO] }));
    await keep.put(doc('b', 20, { 이름: '최예시' }));
    return keep;
  }

  it('새 휴대폰에서 사진까지 그대로 불러온다', async () => {
    const saved = await file(await old());
    const keep = await opened('새 휴대폰');
    expect(await keep.load(saved)).toBe(2);
    const again = await opened('새 휴대폰');
    await again.open('a');
    expect(again.whole('a')).toEqual({ 이름: '박보기', 사진: [PHOTO, PHOTO] });
    expect(again.rest).toMatchObject({ us: { 상호: '예시냉난방', 로고: PHOTO }, forms: { 1: { name: '시험 양식' } } });
  });

  it('같은 서류는 나중에 고친 것을 남기고, 우리 정보는 비어 있던 칸만 채운다', async () => {
    const saved = await file(await old());
    const keep = await opened('새 휴대폰');
    await keep.set('us', { 상호: '바꾼 이름', 로고: '' });
    await keep.put(doc('a', 11, { 이름: '나중에 고침' }));
    await keep.put(doc('b', 19, { 이름: '전에 고침' }));
    expect(await keep.load(saved)).toBe(1);
    expect(['a', 'b'].map(id => keep.docs.get(id).values['이름'])).toEqual(['나중에 고침', '최예시']);
    expect(keep.rest.us).toEqual({ 상호: '바꾼 이름', 로고: PHOTO });
  });

  it('불러온 것을 빼면 전으로 돌아가고, 그 뒤에 고치거나 쓴 것은 남는다', async () => {
    const saved = await file(await old());
    const keep = await opened('새 휴대폰');
    await keep.put(doc('b', 19, { 이름: '전에 고침', 사진: [PHOTO] }));
    await keep.load(saved);
    await keep.put(doc('c', 30, { 이름: '새로 씀' }));
    expect(await keep.load(saved)).toBe(0); // 같은 파일을 또 골라도 뺄 수 있다
    await keep.restore();
    await keep.open('b');
    expect([...keep.docs.keys()].sort()).toEqual(['b', 'c']);
    expect(keep.whole('b')).toEqual({ 이름: '전에 고침', 사진: [PHOTO] });
    expect(keep.rest).toMatchObject({ us: {}, loaded: undefined });

    await keep.load(saved);
    await keep.put(doc('a', 40, { 이름: '불러온 뒤에 고침' }));
    await keep.restore();
    expect([...keep.docs.keys()].sort()).toEqual(['a', 'b', 'c']);
  });

  it('못 쓰는 파일이면 까닭을 말하고 지금 것을 건드리지 않는다', async () => {
    const saved = await file(await old());
    const keep = await opened('새 휴대폰');
    const wrong = [
      [new Blob(['사진이나 다른 글']), '여기서 보관한 파일이 아닙니다'],
      [new Blob(['\uFEFF월말 거래명세서\n{"app":"too-liz.statement","v":1}\n']), '여기서 보관한 파일이 아닙니다'],
      [await edited(saved, text => text.slice(0, -30)), '파일이 망가져서'],
      [await edited(saved, text => `${text.trim().split('\n').slice(0, -1).join('\n')}\n`), '파일이 망가져서'],
      [await edited(saved, text => text.replace('form.test', 'form.other')), '다른 양식(시험 양식)'],
      [await edited(saved, text => text.replace('"file":1', '"file":2')), '더 새 판'],
      [await edited(saved, text => text.replace('"at":10', '"sent":{},"at":10')), '파일이 망가져서'],
      [new Blob([new Uint8Array([0xB0, 0xED]), (await saved.text()).replace(/[^\n -~]/g, '')]), '파일이 망가져서'], // cp949 로 다시 저장한 것
      [new Blob([new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0])]), '여기서 보관한 파일이 아닙니다'], // 사진
      [{ size: 9, slice: () => ({ arrayBuffer: () => Promise.reject(new DOMException('못 읽음', 'NotReadableError')) }) }, '파일을 읽지 못했습니다'],
    ];
    for (const [blob, words] of wrong) {
      await expect(keep.load(blob)).rejects.toThrow(words);
    }
    expect([keep.docs.size, keep.rest]).toEqual([0, {}]);
  });

  it('불러오다가 자리가 모자라면 넣던 것을 모두 뺀다', async () => {
    const saved = await file(await old());
    const keep = await opened('새 휴대폰');
    const box = boxes.get('새 휴대폰');
    const { write } = box;
    box.write = list => (list.some(([, key]) => key === 'b') && list.length > 1 ? Promise.reject(new Error('자리가 없음')) : write(list));
    await expect(keep.load(saved)).rejects.toThrow('자리가 모자라');
    expect(keep.docs.size).toBe(0);
  });

  it('고친 서류를 되돌릴 때 더해진 것부터 지워 자리를 내고, 다 되돌리면 남긴 것을 비운다', async () => {
    const saved = await file(await old());
    const keep = await opened('새 휴대폰');
    await keep.put(doc('a', 5, { 이름: '전에 고침' }));
    await keep.load(saved);
    const box = boxes.get('새 휴대폰');
    const { write } = box;
    const seen = [];
    box.write = (list) => {
      seen.push(...list.filter(([store]) => store === 'docs').map(([, key, value]) => [key, Boolean(value)]));
      return write(list);
    };
    await keep.restore();
    expect(seen).toEqual([['b', false], ['a', true]]);
    expect([keep.docs.get('a').values, await box.all('before')]).toEqual([{ 이름: '전에 고침' }, []]);
  });

  it('처음부터 자리가 없으면 말하고 아무것도 바꾸지 않는다', async () => {
    const saved = await file(await old());
    const keep = await opened('새 휴대폰');
    await keep.put(doc('b', 1, { 이름: '있던 것' }));
    full = true;
    await expect(keep.load(saved)).rejects.toThrow('자리가 모자라');
    expect([keep.trouble, [...keep.docs.keys()], keep.docs.get('b').values]).toEqual(['', ['b'], { 이름: '있던 것' }]);
  });
});

describe('메모리에 두기', () => {
  it('휴대폰에 두는 것과 쓰는 법이 같다', async () => {
    const box = memory();
    await box.write([['docs', 'a', 1], ['docs', 'b', 2]]);
    await box.write([['docs', 'a', undefined]]);
    expect([await box.all('docs'), await box.get('docs', 'b')]).toEqual([[['b', 2]], 2]);
  });
});
