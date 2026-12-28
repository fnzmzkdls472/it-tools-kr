// 결과를 어느 칸에 어떤 제목으로 적을지. 이름과 번호는 모두 지어낸 것이다
import { describe, expect, it } from 'vitest';
import { kindOf as maskKind } from '../mask/find.js';
import { reckon } from './desk.js';
import { columnsOf } from './find.js';
import { plansOf } from './plan.js';

const DAY = '2026-12-26';
const [A, B, C] = ['000-12-34560', '000-81-00009', '000-90-00001'];
const SHOPS = [['상호', '사업자등록번호'], ['별빛상사', A], ['하늘공방', B]];
// 시트 하나를 읽고 적을 자리를 정한다
function plan(rows, { how = 'mark', ...more } = {}) {
  const sheets = [{ name: '명단', state: 'visible', rows, hidden: [], ...more }];
  return plansOf(sheets, columnsOf(sheets).found.map(x => ({ ...x, ...reckon(x, DAY, x.kind) })), how);
}
const spots = (rows, more) => plan(rows, more)[0].spots;
const titles = (rows, more) => plan(rows, more)[0].cells.filter(x => x[0] === 0).sort((a, b) => a[1] - b[1]).map(x => x[2]);

describe('적을 자리', () => {
  it('표의 오른쪽 첫 빈 칸이다. 표 위의 제목 글과 표 아래의 글은 보지 않는다', () => {
    const far = ['', '', '', '', '', '', '12월에 만듦'];
    expect(spots([far, ...SHOPS, [], far].map(x => [...x, ...Array.from({ length: 7 - x.length }, () => '')]))).toEqual([[2, false]]);
    expect(spots([['상호', '사업자등록번호', '비고'], ['별빛상사', A, ''], ['하늘공방', B, '']])).toEqual([[3, false]]);
  });

  it('두 줄짜리 제목이면 윗줄의 끝까지 본다', () => {
    expect(spots([['거래처', '', '연락처', ''], ['상호', '사업자등록번호', '', ''], ['별빛상사', A, '', ''], ['하늘공방', B, '', '']])).toEqual([[3, false]]);
  });

  it('숨긴 열에는 적지 않는다. 오른쪽 끝까지 숨긴 파일이면 거기에 적고 알린다', () => {
    expect(spots(SHOPS, { shut: [[3, 5]] })).toEqual([[5, false]]);
    expect(spots(SHOPS, { shut: [[3, 16384]] })).toEqual([[2, true]]);
  });

  it('값이 빈 식이 든 칸과, 옆으로 합친 칸을 덮지 않는다', () => {
    expect(spots(SHOPS, { blind: [[1, 2]] })).toEqual([[3, false]]);
    expect(spots(SHOPS, { merges: [[2, 1, 2, 3]] })).toEqual([[4, false]]);
    expect(spots(SHOPS, { merges: [[0, 0, 0, 16383]] })).toEqual([[2, false]]); // 줄 끝까지 합친 제목
  });

  it('엑셀의 마지막 칸까지 찬 표이면 번호 칸 오른쪽의 빈 자리에 적는다', () => {
    const wide = ([a, b], end) => [a, b, ...Array.from({ length: 16381 }, () => ''), end];
    expect(spots([wide(SHOPS[0], '끝'), wide(SHOPS[1], 1), wide(SHOPS[2], 2)])).toEqual([[2, false]]);
  });

  it('번호 칸이 둘이면 차례로 옆에 적는다', () => {
    const rows = [['상호', '사업자등록번호', '성명', '주민등록번호'], ['별빛상사', A, '김보기', '900101-1234567']];
    expect([spots(rows), spots(rows, { how: 'dash' })]).toEqual([[[4, false], [5, false]], [[4, false], [6, false]]]);
  });
});

describe('적을 제목', () => {
  it('칸이 하나면 검사 결과라고만 적는다. 고친 번호가 아니라 모양만 맞춘 번호라고 적는다', () => {
    expect(titles(SHOPS)).toEqual(['검사 결과']);
    expect(titles(SHOPS, { how: 'dash' })).toEqual(['사업자등록번호(하이픈을 넣은 것)', '검사 결과']);
    expect(titles(SHOPS, { how: 'bare' })).toEqual(['사업자등록번호(숫자만 남긴 것)', '검사 결과']);
  });

  it('칸이 여럿이면 무슨 번호의 결과인지 적는다', () => {
    expect(titles([['상호', '사업자등록번호', '성명', '주민번호'], ['별빛상사', A, '김보기', '900101-1234567']], { how: 'bare' })).toEqual(['사업자등록번호(숫자만 남긴 것)', '검사 결과(사업자등록번호)', '주민등록번호(숫자만 남긴 것)', '검사 결과(주민등록번호)']);
    expect(titles([['공급자 사업자번호', '상호', '공급받는자 사업자번호', '상호'], [A, '별빛', B, '하늘'], [A, '별빛', C, '구름']])).toEqual(['검사 결과(공급자 사업자번호)', '검사 결과(공급받는자 사업자번호)']);
  });

  it('고친 파일을 다시 넣으면, 적어 준 칸을 번호 칸으로 보지 않고 제목에 2를 붙인다', () => {
    const rows = [['상호', '사업자등록번호', '사업자등록번호(하이픈을 넣은 것)', '검사 결과'], ['별빛상사', A, A, '맞음'], ['하늘공방', B, B, '맞음']];
    const again = plan(rows, { how: 'dash' });
    expect([again.length, again[0].spots, titles(rows, { how: 'dash' })]).toEqual([1, [[4, false]], ['사업자등록번호(하이픈을 넣은 것) 2', '검사 결과 2']]);
  });

  it('주민등록번호를 옮겨 적은 칸은 가리기 도구가 제목으로 알아본다', () => {
    ['dash', 'bare'].forEach((how) => {
      const [title] = titles([['성명', '주민등록번호'], ['김보기', '900101-1234567']], { how });
      expect(maskKind(title), title).toBe('rrn');
    });
  });
});
