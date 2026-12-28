// 이 브라우저에 남기는 것은 세는 규칙뿐이다
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RULES } from './count.js';
import { clean, forget, load, save } from './store.js';

const KEY = 'too-liz.clock';
beforeEach(() => localStorage.clear());

describe('남겨 두는 것', () => {
  it('고른 규칙을 그대로 돌려주고, 지우면 처음으로 돌아간다', () => {
    const rules = { ...RULES, rest: 'stay', steps: [[240, 30], [480, 60]], off: [0, 6], red: true, dates: { '2026-12-24': true }, from: 540, start: 0 };
    save(rules);
    expect(load()).toEqual({ rules, kept: true });
    forget();
    expect([localStorage.length, load()]).toEqual([0, { rules: RULES, kept: false }]);
  });
  it('정한 것 말고는 버린다. 이름과 시각이 섞여 와도 남지 않는다', () => {
    save({ ...RULES, people: ['김보기'], edits: { 김보기: { '2026-12-01': { break: 0 } } }, rest: 'other', steps: [[1, 'a']], at: [], day: 0, start: 7, off: [9], dates: { 김보기: true }, from: 1440 });
    expect(JSON.parse(localStorage.getItem(KEY))).toEqual(RULES);
  });
  it('하루씩 고른 휴일은 새것부터 예순 날만 남긴다', () => {
    const dates = Object.fromEntries(Array.from({ length: 90 }, (_, i) => [new Date(Date.UTC(2026, 0, 1) + i * 864e5).toISOString().slice(0, 10), true]));
    const kept = Object.keys(clean({ dates }).dates);
    expect([kept.length, kept[0], kept[59]]).toEqual([60, '2026-01-31', '2026-03-31']);
  });
  it.each([undefined, null, 1, 'x', [], { steps: null }, { dates: [] }])('깨진 것이 들어 있어도 처음 규칙으로 시작한다: %j', data => expect(clean(data)).toEqual(RULES));
  it('글이 깨졌거나 저장이 막혀도 멈추지 않는다', () => {
    localStorage.setItem(KEY, '{"rest":');
    expect(load()).toEqual({ rules: RULES, kept: false });
    const stop = () => {
      throw new Error('막힘');
    };
    vi.stubGlobal('localStorage', { getItem: stop, setItem: stop, removeItem: stop });
    expect(load()).toEqual({ rules: RULES, kept: false });
    expect(() => [save(RULES), forget()]).not.toThrow();
    vi.unstubAllGlobals();
  });
});
