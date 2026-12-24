// 다음에 다시 묻지 않게 남겨 두는 것. 주문과 비밀번호는 남기지 않는다
import { beforeEach, describe, expect, it } from 'vitest';
import { basicForm, formKey, formOf } from './form.js';
import { empty, forget, load, recall, save, withForm } from './store.js';
import { tableOf } from './table.js';

const KEY = 'too-liz.ship';
const form = (names, file = '양식.xlsx') => formOf(tableOf([{ name: '접수', state: 'visible', rows: [names] }]), { file });
const NAMES = ['받는분성명', '받는분전화번호', '받는분주소', '품목명', '운임구분'];
beforeEach(() => localStorage.clear());

describe('남겨 두기', () => {
  it('적은 것을 그대로 다시 읽고, 지우면 처음으로 돌아간다', () => {
    const data = { ...withForm(empty(), form(NAMES)), shorts: { '제주 감귤 / 로얄과': '귤5' }, courier: 'CJ대한통운' };
    save(data);
    expect(load()).toEqual(data);
    forget();
    expect([load(), localStorage.length]).toEqual([empty(), 0]);
  });

  it('깨진 것과 모르는 것은 버린다', () => {
    const good = form(NAMES);
    [null, '{', '[]', '7', '{"forms":7,"shorts":7,"courier":7}'].forEach((text) => {
      text === null || localStorage.setItem(KEY, text);
      expect(load()).toEqual(empty());
    });
    localStorage.setItem(KEY, JSON.stringify({ forms: [null, { ...good, type: 'exe' }, { ...good, columns: [{ name: 1 }] }, good], shorts: { 가: '나', 다: 3, 라: '' }, courier: '한진택배' }));
    expect(load()).toEqual({ forms: [good], shorts: { 가: '나' }, courier: '한진택배' });
  });

  it('저장이 막힌 브라우저에서도 멈추지 않는다', () => {
    const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const get = () => {
      throw new Error('막힘');
    };
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get });
    try {
      expect(load()).toEqual(empty());
      expect(() => [save(empty()), forget()]).not.toThrow();
    }
    finally {
      Object.defineProperty(globalThis, 'localStorage', real);
    }
  });
});

describe('지난번에 쓴 양식', () => {
  it('방금 쓴 것을 맨 앞에 두고, 여덟 가지까지만 남긴다', () => {
    let data = empty();
    Array.from({ length: 10 }, (_, i) => form([...NAMES, `칸${i}`])).forEach(x => data = withForm(data, x));
    data = withForm(data, form([...NAMES, '칸5']));
    expect(data.forms.map(x => x.columns[5].name)).toEqual(['칸5', '칸9', '칸8', '칸7', '칸6', '칸4', '칸3', '칸2']);
  });

  it('같은 양식이면 그때 고른 것을 따르고, 파일에서 새로 배운 말을 앞세운다', () => {
    const old = form(NAMES, '지난달.xlsx');
    old.together = false;
    Object.assign(old.columns[3], { source: 'fixed', value: '농산물' });
    Object.assign(old.columns[4], { source: 'fixed', value: '신용' });
    const data = withForm(empty(), old);
    const now = recall(data, form(NAMES, '오늘.xlsx'));
    expect(now).toMatchObject({ file: '오늘.xlsx', together: false });
    expect(now.columns.slice(3).map(x => [x.source, x.value])).toEqual([['fixed', '농산물'], ['fixed', '신용']]);
    const fresh = form(NAMES);
    Object.assign(fresh.columns[4], { source: 'fixed', value: '착불' });
    expect(recall(data, fresh).columns[4].value).toBe('착불');
    expect(recall(data, basicForm())).toEqual(basicForm());
    expect(formKey(now)).toBe(formKey(old));
  });
});
