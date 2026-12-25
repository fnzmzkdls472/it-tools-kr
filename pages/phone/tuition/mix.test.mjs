// 읽은 명단을 목록에 넣기 전에 나누기: 새 아이, 고칠 아이, 넣지 않을 아이. 사람에게 알리는 말도 함께 본다
import { describe, expect, it } from 'vitest';
import { declining, handingOver, inviting } from './letters.js';
import { mix } from './mix.js';
import { empty, newKid, sumOf } from './model.js';
import { roster, sheetsFrom } from './roster.js';
import { doubtText, howText, whoText } from './why.js';

const M = Array.from({ length: 12 }, (_, i) => `${i + 1}월`);
const all = n => M.map(() => n);
const from = (n, a, b = 12) => M.map((_, i) => (i + 1 >= a && i + 1 <= b ? n : ''));
const go = (rows, options = {}, name = '') => roster([{ name, rows }], { year: 2026, kind: 'sport', ...options });
const have = (name, won, more = {}, year = {}) => newKid({ name, fee: 150000, years: { 2026: { won: won.map(n => n || 0), extra: [], look: [], sent: '', saved: false, ...year } }, ...more });
const brief = ({ list }, y = 2026) => list.map(x => [x.who.name, sumOf({ years: { [y]: x.year } }, y), x.id ? '고침' : '새로']);
const HEAD = ['이름', '학년', '보호자', ...M];

describe('목록에 넣을 것 나누기', () => {
  it('처음 넣으면 모두 새 아이이고, 나이가 넘은 아이와 낸 돈이 없는 아이는 따로 알려 준다', () => {
    const got = go([HEAD, ['김보기', '초1', '김어른', ...all(150000)], ['이하늘', '초5', '', ...all(150000)], ['박구름', '초2', '', ...all('')]]);
    const out = mix(got, [], 2026);
    expect(brief(out)).toEqual([['김보기', 1800000, '새로']]);
    expect([out.old, out.none, out.cut, out.kept]).toEqual([['이하늘'], ['박구름'], [], 0]);
    expect(out.list[0].who).toEqual({ name: '김보기', parent: '김어른', relation: '자녀', fee: 150000 });
    expect(brief(mix(got, [], 2026, { old: true }))).toEqual([['김보기', 1800000, '새로'], ['이하늘', 1800000, '새로']]);
  });

  it('같은 명단을 또 넣으면 아무것도 늘지 않는다', () => {
    const got = go([HEAD, ['김보기', '초1', '김어른', ...all(150000)]]);
    const [one] = mix(got, [], 2026).list;
    const kids = [newKid({ ...one.who, years: { 2026: one.year } })];
    const out = mix(got, kids, 2026);
    expect([out.list, out.kept]).toEqual([[], 1]);
  });

  it('한 달치 명단은 그 달만 바꾼다. 열두 번 나누어 넣어도 한 해가 된다', () => {
    let kids = [];
    M.forEach((name) => {
      const got = go([['이름', '납부액'], ['김보기', 150000], ['이하늘', name === '8월' ? '' : 130000]], {}, name);
      expect(got.covers).toEqual([Number.parseInt(name, 10)]);
      const { list } = mix(got, kids, 2026);
      const next = new Map(list.filter(x => x.id).map(x => [x.id, x]));
      kids = [...kids.map(kid => (next.has(kid.id) ? { ...kid, years: { 2026: next.get(kid.id).year } } : kid)), ...list.filter(x => !x.id).map(x => newKid({ ...x.who, years: { 2026: x.year } }))];
    });
    expect(kids.map(kid => [kid.name, sumOf(kid, 2026)])).toEqual([['김보기', 1800000], ['이하늘', 1430000]]);
  });

  it('고칠 아이에게는 고치기 전의 것이 함께 온다', () => {
    const kid = have('김보기', all(150000));
    const got = go([['이름', ...M], ['김보기', ...from(150000, 1, 11).slice(0, 11), '미납']]);
    const { list: [one] } = mix(got, [kid], 2026);
    expect([one.id, one.was.won[11], one.year.won[11]]).toEqual([kid.id, 150000, 0]);
  });

  it('보호자가 다르면 다른 아이로, 한쪽의 보호자를 모르면 같은 아이로 본다', () => {
    const got = go([HEAD, ['김보기', '초1', '김어른', ...all(150000)]]);
    expect(brief(mix(got, [have('김보기', all(100000), { parent: '김보호' })], 2026))).toEqual([['김보기', 1800000, '새로']]);
    const [one] = mix(got, [have('김보기', all(100000))], 2026).list;
    expect([one.id !== '', one.who.parent]).toEqual([true, '김어른']);
    const [two] = mix(go([['이름', ...M], ['김보기', ...all(150000)]]), [have('김보기', all(100000), { parent: '김보호', relation: '손자녀' })], 2026).list;
    expect(two.who).toEqual({ name: '김보기', parent: '김보호', relation: '손자녀', fee: 150000 });
  });

  it('손으로 적은 급식비는 남기고, 한 해 합계는 달마다 적은 것으로 바꾼다', () => {
    const kid = have('김보기', all(0), {}, { extra: [{ what: '급식비', won: 300000 }, { what: '수업료', won: 1700000 }] });
    const { list: [one] } = mix(go([['이름', ...M], ['김보기', ...all(150000)]]), [kid], 2026);
    expect(one.year.extra).toEqual([{ what: '급식비', won: 300000 }]);
    expect(sumOf({ years: { 2026: one.year } }, 2026)).toBe(2100000);
  });

  it('이름이 같은 두 줄은 물어보고, 합치라고 하면 더한다', () => {
    const got = go([['이름', '수강료'], ['김보기', 150000], ['김보기', 80000]], { from: 3, to: 12 });
    const two = mix(got, [], 2026);
    expect(two.list).toHaveLength(2);
    expect(two.list.every(x => x.doubts.some(({ kind }) => kind === 'same'))).toBe(true);
    const one = mix(got, [], 2026, { join: ['김보기'] });
    expect(brief(one)).toEqual([['김보기', 2300000, '새로']]);
    expect(one.list[0].doubts).toEqual([]);
  });

  it('보호자가 서로 다르면 이름이 같아도 묻지 않는다', () => {
    const got = go([HEAD, ['김보기', '초1', '김어른', ...all(150000)], ['김보기', '초2', '김보호', ...all(120000)]]);
    expect(got.kids.map(x => x.doubts)).toEqual([[], []]);
  });

  it('그해에 입학한 아이는 1월과 2월에 낸 것만 넣고, 고르면 모두 넣는다', () => {
    const got = go([HEAD, ['김보기', '초1', '', ...all(200000)], ['이하늘', '7세', '', ...all(200000)]], { kind: 'study' });
    const out = mix(got, [], 2026);
    expect([brief(out), out.cut]).toEqual([[['김보기', 400000, '새로'], ['이하늘', 2400000, '새로']], ['김보기']]);
    expect(brief(mix(got, [], 2026, { all: true }))[0]).toEqual(['김보기', 2400000, '새로']);
  });

  it('헷갈린 까닭은 글로 적혀 함께 저장된다', () => {
    const { list: [one] } = mix(go([['이름', ...M], ['김보기', ...from(150000, 1, 11).slice(0, 11), '확인요']]), [], 2026);
    expect(one.year.look).toEqual(['읽지 못한 칸이 있습니다: 12월의 \'확인요\'. 낸 돈이면 적어 주세요.']);
  });
});

describe('알리는 말', () => {
  it('까닭마다 말이 있고, 값이 빠진 글이 없다', () => {
    const list = [{ kind: 'refund' }, { kind: 'fee', months: [3, 4] }, { kind: 'odd', list: [{ month: 3, text: '?' }] }, { kind: 'none' }, { kind: 'sum', told: 1500000 }, { kind: 'size', won: 1500 }, { kind: 'same' }, { kind: 'joined' }, { kind: 'two', text: '김보기, 이하늘' }, { kind: 'enter' }];
    list.forEach(x => expect(doubtText(x), x.kind).toMatch(/^[^_]+\.$/));
    list.forEach(x => expect(doubtText(x), x.kind).not.toMatch(/undefined|NaN|object/));
    ['months', 'log', 'sheet', 'fee', 'names'].forEach(how => expect(howText({ how }), how).toMatch(/\.$/));
    expect(howText({ how: 'sheet', month: 3 })).toBe('3월 한 달 명단으로 읽었습니다.');
  });

  it('공제되는 아이의 나이는 해마다 셈한다. 2025년까지와 예능이 아닌 학원은 입학하기 전 아이만이다', () => {
    expect(whoText(2026, 'sport')).toContain('2018년 1월 1일부터 태어난 아이');
    expect(whoText(2027, 'art')).toContain('2019년 1월 1일부터 태어난 아이');
    [whoText(2025, 'sport'), whoText(2026, 'study')].forEach(text => expect(text).toContain('초등학교에 들어가기 전인 아이만'));
  });

  it('학부모에게 보낼 글에 학원 이름과 해, 아이 이름이 들어가고 주민등록번호를 달라고 하지 않는다', () => {
    const data = { ...empty(), kind: 'art', shop: { ...empty().shop, name: '보기미술학원', phone: '02-123-4567' } };
    const texts = [inviting(data, 2026), handingOver(data, 2026, '김보기'), declining(data, 2026, '이하늘')];
    texts.forEach(text => expect(text).toMatch(/^\[보기미술학원\] /));
    expect(texts[0]).toContain('주민등록번호는 보내지 마세요.');
    expect(texts[0]).toContain('2018년 1월 1일부터 태어난 아이');
    expect(texts[0]).toContain('문의 02-123-4567');
    expect(texts[1]).toContain('김보기 어린이의 2026년 교육비납입증명서');
    expect(texts[2]).toContain('이하늘 어린이는');
    expect(inviting(empty(), 2026)).toMatch(/^2026년 연말정산/); // 학원 이름을 적기 전에도 읽히는 글이다
    expect(inviting({ ...data, kind: 'study' }, 2026)).toContain('초등학교에 들어가기 전인 아이');
  });
});

describe('붙여 넣은 글에서 목록까지', () => {
  it('한 줄에 한 명씩 적은 글도 그대로 들어간다', () => {
    const got = roster(sheetsFrom('김보기 15만원 3월~12월\n이하늘 12만원 1월~12월'), { year: 2026, kind: 'sport' });
    expect(brief(mix(got, [], 2026))).toEqual([['김보기', 1500000, '새로'], ['이하늘', 1440000, '새로']]);
  });
});
