// @vitest-environment node
// 받는 엑셀. 숫자는 숫자로 적고, 다음 달에 명단으로 다시 넣을 수 있다
import { describe, expect, it } from 'vitest';
import { read } from '../mask/try.mjs';
import { bank, file, list, of } from './crowd.mjs';
import { reckon } from './desk.js';
import { book, pages } from './out.js';
import { session } from './session.js';

const run = (files, more = {}) => reckon({ files, today: '2026-12-24', ...more });
const RANGE = { from: '2026-12-01', until: '2026-12-24' };
const CLUB = list([
  ['이름', '반', '회비', '전화', '비고'],
  ['김보기', '초등부', 50000, '010-0000-0001', ''],
  ['이하늘', '초등부', 50000, '010-0000-0002', '카드'],
  ['박구름', '성인부', 70000, '010-0000-0003', '형제할인'],
  ['정바다', '성인부', 70000, '010-0000-0004', '완납'],
  ['최나무', '성인부', 70000, '010-0000-0005', ''],
]);
const DEC = bank([['2026-12-01', '김형보', 50000], ['2026-12-03', '박구름', 60000], ['2026-12-04', '남모름', 33000, '문의']], RANGE);
const answers = now => ({ 김형보: { who: [now.people[0].key] } });
const bytesOf = async now => new Uint8Array(await new Blob(await book(now)).arrayBuffer());

describe('시트에 적는 것', () => {
  const now = run([DEC, CLUB]);
  const done = run([DEC, CLUB], { answers: answers(now) });
  const sheets = Object.fromEntries(pages(done));
  const line = (name, sheet = '입금 확인') => Object.fromEntries(sheets[sheet][0].map((title, i) => [title, sheets[sheet].find(x => x.includes(name))[i]]));
  it('첫 시트: 한 분에 한 줄', () => {
    expect(line('김보기')).toEqual({ '번호': 1, '이름': '김보기', '반': '초등부', '한 달 받을 금액': 50000, '들어온 돈': 50000, '차이': 0, '확인(12월 24일까지)': '맞음', '들어온 날': '2026-12-01', '입금자 이름(명단에 있던 이름 포함)': '김형보', '전화': '010-0000-0001', '비고': '' });
    expect(line('박구름')).toMatchObject({ '차이': -10000, '확인(12월 24일까지)': '덜 들어옴', '비고': '형제할인' });
    expect(line('최나무')).toMatchObject({ '들어온 돈': 0, '차이': -70000, '확인(12월 24일까지)': '찾지 못함' });
  });
  it('카드로 내시는 분은 차이를 비우고 그 말을 남긴다. 완납은 다음 달로 넘기지 않는다', () => {
    expect(line('이하늘')).toMatchObject({ '차이': '', '확인(12월 24일까지)': '통장에 없음(명단에 ‘카드’)', '비고': '카드' });
    expect(line('정바다')).toMatchObject({ '차이': '', '확인(12월 24일까지)': '통장에 없음(명단에 ‘완납’)', '비고': '' });
  });
  it('모르는 입금과, 들어온 돈 모두', () => {
    expect(Object.keys(sheets)).toEqual(['입금 확인', '모르는 입금', '들어온 돈 모두']);
    expect(line('남모름', '모르는 입금')).toEqual({ '날짜': '2026-12-04', '시각': expect.any(String), '통장에 찍힌 이름': '남모름', '들어온 돈': 33000, '함께 적힌 글': '문의', '까닭': '명단에서 이름도 금액도 맞는 분을 찾지 못했습니다', '혹시 이분': '' });
    expect(line('김형보', '들어온 돈 모두')).toMatchObject({ '누구의 것': '김보기', '어떻게 알았는지': '직접 고름' });
  });
  it('여러 달이면 달마다 시트와 받을 합계가 있다', () => {
    const three = bank([['2026-10-02', '김보기', 50000], ['2026-11-02', '김보기', 50000], ['2026-12-02', '최나무', 70000]], { from: '2026-10-01', until: '2026-12-24' });
    const all = Object.fromEntries(pages(run([three, CLUB], { span: ['2026-10', '2026-11', '2026-12'], monthly: true })));
    expect(all['입금 확인'][0]).toContain('받을 합계(3달)');
    expect(all.달마다.slice(0, 2)).toEqual([['이름', '2026년 10월', '2026년 11월', '2026년 12월', '모두'], ['김보기', 50000, 50000, '', 100000]]);
  });
});

describe('엑셀 파일', () => {
  it('금액은 숫자로 적히고, 등호로 시작하는 이름도 글자다', async () => {
    const odd = list([['이름', '회비'], ['=1+1', 50000], ['김보기', 50000], ['<b>이하늘</b> & "님"', 50000]]);
    const { value, formula, book: made } = await read(await bytesOf(run([DEC, odd])));
    expect(made.sheets.map(x => x.name)).toEqual(['입금 확인', '모르는 입금', '들어온 돈 모두']);
    expect([value('B2'), value('C3'), value('B4')]).toEqual(['=1+1', 50000, '<b>이하늘</b> & "님"']);
    expect(formula('B2')).toBeFalsy();
  });
  it('받은 파일을 다음 달에 명단으로 넣으면 입금자 이름을 안다', async () => {
    const first = run([DEC, CLUB]);
    const { info } = await session(await bytesOf(run([DEC, CLUB], { answers: answers(first) })), { name: '입금 확인 2026년 12월.xlsx' });
    expect(info.sheets[0].name).toBe('입금 확인');
    const jan = bank([['2027-01-02', '김형보', 50000], ['2027-01-03', '정바다', 70000]], { from: '2027-01-01', until: '2027-01-10' });
    const now = reckon({ files: [jan, file(2, '입금 확인 2026년 12월.xlsx', ...info.sheets)], today: '2027-01-10' });
    expect(now.people.map(x => [x.name, x.due, x.group, x.phone, x.told])).toEqual([
      ['김보기', 50000, '초등부', '010-0000-0001', ''],
      ['이하늘', 50000, '초등부', '010-0000-0002', '카드'],
      ['박구름', 70000, '성인부', '010-0000-0003', ''],
      ['정바다', 70000, '성인부', '010-0000-0004', ''],
      ['최나무', 70000, '성인부', '010-0000-0005', ''],
    ]);
    expect(['김보기', '이하늘', '박구름', '정바다'].map(x => of(now, x).state)).toEqual(['ok', 'told', 'none', 'ok']);
    expect([now.regular, now.shown]).toEqual([true, { from: '2027-01-01', until: '2027-01-10' }]);
  });
});
