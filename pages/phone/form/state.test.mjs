import { beforeEach, describe, expect, it, vi } from 'vitest';
import { today } from '../core/day.js';
import { curve } from '../core/ink.js';
import { h, start } from '../core/ui.js';
import { read } from './check.js';
import { inOrder } from './home.js';
import { openKeep } from './keep.js';
import { askFor, withJosa } from './parts.js';
import { sign } from './sign.js';
import { addSign, allOf, asks, begin, change, dropSign, formOf, held, hold, isSigned, lacks, nameOf, now, rowOf, setSent, setUs, snapshot, unsigned, whole } from './state.js';
import { tiny } from './tiny.mjs';

const first = tiny([
  { name: '날', type: 'date', start: 'today' },
  { name: '고객', type: 'text', must: true },
  { name: '값', type: 'money' },
  { name: '합계', total: '값', vat: '부가세' },
  { name: '서명', type: 'sign' },
], [{ text: '{고객} {합계:#원}', at: [10, 10, 100, 10] }], {
  me: [{ name: '상호', type: 'text', must: true }, { name: '부가세', type: 'pick', options: ['별도', '포함'], start: '포함', must: true }],
  list: ['{날}', '{고객}', '{합계:#원}'],
  example: { 고객: '김예시', 상호: '예시상회', 부가세: '포함' },
});
const second = {
  ...first,
  v: 2,
  list: ['{날}', '{고객} 님', '{합계:#원}'],
  ask: [{ title: '묶음', fields: [...first.ask[0].fields, { name: '현장', type: 'text', must: true }] }],
  example: { ...first.example, 현장: '보기빌딩' },
};
const DRAWING = { w: 300, h: 100, strokes: [[1, 2, 3, 4]] };

function publish(def) {
  Object.assign(now, { def, form: read(def) });
}
const put = (id, values) => change(id, old => ({ ...old, ...values }));
const said = () => document.querySelector('.toast p')?.textContent;

beforeEach(async () => {
  vi.stubGlobal('scrollTo', () => {});
  document.body.innerHTML = '<main id="app"></main>';
  start({ root: document.getElementById('app'), first: 'home', screens: { home: () => h('section') } });
  publish(first);
  Object.assign(now, { closed: false, keep: await openKeep('test', { hold: true }) });
});

describe('적기', () => {
  it('무엇이든 적어야 저장된다', () => {
    begin('a');
    expect([whole('a')['고객'], now.keep.docs.size]).toEqual(['', 0]);
    put('a', { 고객: '박보기' });
    expect(now.keep.docs.get('a')).toMatchObject({ v: 1, values: { 고객: '박보기' } });
    expect(whole('b')).toBe(null);
  });

  it('비어 있는 칸을 우리 정보와 서류로 나누어 알려 준다. 서명은 서류를 보고 받으므로 뺀다', () => {
    begin('a');
    expect([lacks('a', false), lacks('a', true)].map(list => list.map(({ name }) => name))).toEqual([['고객'], ['상호']]);
  });

  it('지운 것을 되돌린다', () => {
    begin('a');
    put('a', { 고객: '박보기' });
    const undo = snapshot('a');
    now.keep.remove('a');
    expect(whole('a')).toMatchObject({ 고객: '' }); // 시작할 때의 빈 서류
    undo();
    expect(whole('a')).toMatchObject({ 고객: '박보기' });
  });
});

describe('손님이 적는 묶음', () => {
  const 나이 = { name: '나이', type: 'pick', options: ['어른', '아이'] };
  const 서명 = [{ name: '회원 서명', type: 'sign' }, { name: '보호자 서명', type: 'sign', when: { 나이: '아이' } }];

  it('본떠 써도 앞 손님이 적은 것은 따라가지 않는다. once: false 인 칸만 따라간다', () => {
    publish({ ...first, ask: [...first.ask, { title: '손님', guest: true, fields: [나이, { name: '사는 곳', type: 'text', once: false }] }] });
    begin('a');
    put('a', { '고객': '박보기', '값': 10000, '나이': '아이', '사는 곳': '보기동' });
    begin('b', 'a');
    expect(whole('b')).toMatchObject({ '고객': '박보기', '값': 10000, '나이': '', '사는 곳': '보기동' });
  });

  it('보이는 서명 칸 가운데 비어 있는 것만 받는다. 직원이 받을 서명은 묻지 않는다', () => {
    publish({ ...first, ask: [...first.ask, { title: '손님', guest: true, fields: [나이, ...서명] }] });
    begin('a');
    const names = () => unsigned('a').map(({ name }) => name);
    put('a', { 고객: '박보기', 나이: '어른' });
    expect(names()).toEqual(['회원 서명']);
    put('a', { 나이: '아이' });
    expect(names()).toEqual(['회원 서명', '보호자 서명']);
    addSign('a', '회원 서명', DRAWING);
    expect(names()).toEqual(['보호자 서명']);
  });

  it('건넨 서류를 적어 두었다가, 받으면 지운다', () => {
    hold({ id: 'a', depth: 1, done: false });
    hold({ done: true });
    expect(held()).toEqual({ id: 'a', depth: 1, done: true });
    hold();
    expect(held()).toBe(undefined);
  });
});

describe('셈을 바꾸는 우리 정보', () => {
  it('바꾸어도 전에 쓴 서류의 금액은 그대로고, 새 서류부터 바뀐다', () => {
    begin('a');
    put('a', { 고객: '박보기', 값: 10000 });
    setUs('부가세', '별도');
    begin('b');
    put('b', { 고객: '최예시', 값: 10000 });
    expect(['a', 'b'].map(id => allOf(id)['합계'])).toEqual([10000, 11000]);
  });

  it('본뜬 서류는 앞 서류의 방법을 따른다', () => {
    begin('a');
    put('a', { 고객: '박보기', 값: 10000 });
    setUs('부가세', '별도');
    begin('b', 'a');
    put('b', { 고객: '최예시' });
    expect(allOf('b')).toMatchObject({ 값: 10000, 합계: 10000 });
  });
});

describe('한 양식으로 쓰는 두 서류', () => {
  it('고른 말이 서류의 이름이고, 다른 서류로 바꿔 본떠 써도 앞 서류는 그대로다', () => {
    publish({ ...first, kind: '서류', ask: [{ title: '묶음', fields: [{ name: '서류', type: 'pick', options: ['견적서', '거래명세서'], start: '견적서', must: true }, ...first.ask[0].fields] }], example: { ...first.example, 서류: '견적서' } });
    begin('a');
    put('a', { 고객: '박보기', 값: 10000 });
    begin('b', 'a', '거래명세서');
    expect(['a', 'b'].map(nameOf)).toEqual(['견적서', '거래명세서']);
    expect(whole('b')).toMatchObject({ 서류: '거래명세서', 고객: '박보기', 값: 10000 });
  });

  it('우리 정보에서 고르는 제목은 서류마다 남고, 그 서류의 이름이 된다', () => {
    const 제목 = { name: '제목', type: 'pick', options: ['납품확인서', '인수증'], start: '납품확인서', must: true };
    publish({ ...first, title: '{제목}', me: [...first.me, 제목], example: { ...first.example, 제목: '인수증' } });
    expect(now.form.ask[0].rules.map(({ name }) => name)).toContain('제목');
    begin('a');
    put('a', { 고객: '박보기', 값: 10000 });
    setUs('제목', '인수증');
    begin('b');
    put('b', { 고객: '박보기', 값: 10000 });
    expect(['a', 'b'].map(nameOf)).toEqual(['납품확인서', '인수증']);
  });
});

describe('서명한 뒤', () => {
  function signedOne() {
    setUs('상호', '예시냉난방');
    begin('a');
    put('a', { 고객: '박보기', 값: 10000 });
    addSign('a', '서명', DRAWING);
  }

  it('우리 정보가 바뀌어도 서명할 때의 것으로 남는다', () => {
    signedOne();
    setUs('상호', '바꾼 이름');
    expect([isSigned(now.keep.docs.get('a')), allOf('a')['상호']]).toEqual([true, '예시냉난방']);
  });

  it('서명하는 화면에는 양식의 이름이 아니라 종이에 찍히는 제목이 나온다', () => {
    const titleShown = () => {
      begin('a');
      put('a', { 고객: '박보기', 값: 10000 });
      return sign({ id: 'a', name: '서명' }).querySelector('.what b').textContent;
    };
    expect(titleShown()).toBe(first.name);
    publish({ ...first, title: '{제목|납품확인서}', me: [...first.me, { name: '제목', type: 'text' }] });
    expect(titleShown()).toBe('납품확인서');
    setUs('제목', '인수증');
    expect(titleShown()).toBe('인수증');
    publish({ ...first, title: [['영수증', { 고객: true }], ['{제목}']], me: [...first.me, { name: '제목', type: 'text' }] });
    expect(titleShown()).toBe('영수증');
  });

  it('양식이 새 판이 되어도 서명한 판으로 보이고, 서명을 지우면 새 판을 따른다', () => {
    signedOne();
    publish(second);
    expect(formOf(now.keep.docs.get('a')).v).toBe(1);
    expect([rowOf('a')[1], lacks('a', false)]).toEqual(['박보기', []]);
    dropSign('a');
    expect(now.keep.docs.get('a').v).toBe(2);
    expect([rowOf('a')[1], lacks('a', false).map(({ name }) => name), allOf('a')['상호']]).toEqual(['박보기 님', ['현장'], '예시냉난방']);
  });

  it('새 판에서 서명 칸의 이름을 바꾸거나 빼도 서명한 서류로 본다', () => {
    signedOne();
    const fields = first.ask[0].fields.filter(({ type }) => type !== 'sign');
    publish({ ...first, v: 2, ask: [{ title: '묶음', fields }] });
    const doc = now.keep.docs.get('a');
    expect([isSigned(doc), formOf(doc).v]).toEqual([true, 1]);
    dropSign('a');
    expect(isSigned(now.keep.docs.get('a'))).toBe(false);
  });

  it('다른 창에서 서명했거나 지운 서류에는 적은 것을 넣지 않고 알린다', () => {
    signedOne();
    expect(put('a', { 고객: '최예시' })).toBe(undefined);
    expect([whole('a')['고객'], said()]).toEqual(['박보기', '이미 지워졌거나 서명을 받은 서류라, 방금 적은 것을 넣지 않았습니다.']);
    now.keep.remove('a');
    begin('b');
    expect(put('a', { 고객: '최예시' })).toBe(undefined);
    expect(now.keep.docs.size).toBe(0);
  });

  it('서명하지 않은 서류는 바로 새 판을 따른다', () => {
    begin('a');
    put('a', { 고객: '박보기' });
    publish(second);
    expect(rowOf('a')[1]).toBe('박보기 님');
  });
});

describe('서류를 보이기 전에 우리 정보를 물을지', () => {
  it('꼭 있어야 하는 것이 비었거나 적다 말았으면 묻고, 서명했거나 보냈거나 닫힌 것에는 묻지 않는다', () => {
    begin('a');
    put('a', { 고객: '박보기' });
    const states = [asks('a')];
    setUs('상호', '예시냉');
    now.keep.set('asking', true); // 적다가 창이 닫혔다
    states.push(asks('a'));
    now.keep.set('asking', undefined);
    states.push(asks('a'));
    setUs('상호', '');
    now.closed = true;
    states.push(asks('a'));
    now.closed = false;
    setSent('a', false);
    states.push(asks('a'));
    put('a', { 고객: '최예시' });
    states.push(asks('a'));
    addSign('a', '서명', DRAWING);
    states.push(asks('a'));
    expect(states).toEqual([true, true, false, false, false, true, false]);
  });
});

describe('보낸 날', () => {
  it('저장한 것이 보낸 것을 덮지 않고, 고치면 사라진다', () => {
    begin('a');
    put('a', { 고객: '박보기' });
    const sent = () => now.keep.docs.get('a').sent;
    setSent('a', true);
    expect(sent()).toMatchObject({ saved: true });
    setSent('a', false);
    setSent('a', true);
    expect(sent()).toMatchObject({ saved: false });
    put('a', { 고객: '박보기님' });
    expect(sent()).toBe(undefined);
  });
});

describe('목록의 차례', () => {
  const doc = (id, made, 날, 때 = '') => ({ id, made, values: { 날, 때 } });
  const ids = (docs, sort) => inOrder(docs, sort).map(({ id }) => id).join('');

  it('정한 날이 없으면 나중에 쓴 것이 위다', () => {
    expect(ids([doc('a', 1, '2099-01-01'), doc('b', 3, '2020-01-01'), doc('c', 2, '')])).toBe('bca');
  });

  it('정한 날이 있으면 비어 있는 것, 오늘부터 가까운 것, 지난 것의 차례다', () => {
    const docs = [doc('a', 1, '2020-01-01'), doc('b', 2, '2099-01-02', '09:00'), doc('c', 3, today(), '14:00'), doc('d', 4, '2020-01-02'), doc('e', 5, ''), doc('f', 6, today(), '08:30'), doc('g', 7, '2099-01-01')];
    expect(ids(docs, ['날', '때'])).toBe('efcgbda');
    expect(ids(docs, ['날'])).toBe('efcgbda'); // 같은 날이면 나중에 쓴 것이 위
  });
});

describe('말과 선', () => {
  it('받침에 맞는 말을 붙인다', () => {
    expect(['이름', '전화', 'AS'].map(word => withJosa(word, '을', '를'))).toEqual(['이름을', '전화를', 'AS를']);
    expect(askFor({ label: '찾는 날', type: 'date' })).toBe('찾는 날을 고르세요.');
  });

  it('서명의 점 사이를 둥글게 잇고 끝점까지 긋는다', () => {
    expect(curve([1, 1, 5, 5])).toBe('M1,1L5,5');
    expect(curve([0, 0, 10, 10, 20, 0])).toBe('M0,0Q10,10 15,5L20,0');
  });
});
