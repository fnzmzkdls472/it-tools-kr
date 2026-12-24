// 가리는 쪽(/excel/mask)에 적은 말이 참인지 본다: 이렇게 바뀐다는 표와, 직접 지울 때 빠뜨리기 쉬운 곳들
import { describe, expect, it } from 'vitest';
import { make } from '../check/make.mjs';
import { openZip } from '../check/zip.js';
import { PLACES, SWAPS } from '../excel-mask.mjs';
import { changer } from './fake.js';
import { cover, inside } from './try.mjs';

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const DRAW = 'http://schemas.openxmlformats.org/drawingml/2006';
const rels = list => `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([type, target], i) => `<Relationship Id="rId${i + 1}" Type="${REL}/${type}" Target="${target}"/>`).join('')}</Relationships>`;

const PEOPLE = ['홍길동', '김예시', '이견본', '박보기', '최샘플', '정연습', '강가상', '조모형', '윤보통', '장임시'];
const LIST = [['고객명', '연락처', '횟수', '금액'], ...PEOPLE.map((name, i) => [name, `010-1234-567${i}`, i + 1, 10000 * (i + 1)])];
// 이름 하나를 숨은 곳에 적어 둔 파일. 고객 명단은 함께 들어 있다
const hide = (name, { sheet = {}, sheets = {}, more = [], near = [] }) => make({ 고객: { rows: LIST, ...sheet }, ...sheets }, { more, near });

// 자리마다 [자리 이름, 파일, 그 자리만 잘라 보는 법, 거기에 든 이름]
const SPOTS = {
  '숨긴 시트, 숨긴 줄과 열': [
    ['숨긴 시트', hide('박보기', { sheets: { 지난해: { rows: [['이름'], ['박보기']], state: 'hidden' } } }), x => /sheet2\.xml\n[\s\S]*?<\/worksheet>/.exec(x)[0], '박보기'],
    ['아주 숨긴 시트', hide('박보기', { sheets: { 지난해: { rows: [['이름'], ['박보기']], state: 'veryHidden' } } }), x => /sheet2\.xml\n[\s\S]*?<\/worksheet>/.exec(x)[0], '박보기'],
    ['숨긴 줄', hide('이견본', { sheet: { hidden: [4] } }), x => /<row r="4" hidden="1">[\s\S]*?<\/row>/.exec(x)[0], '이견본'],
    ['숨긴 열', hide('이견본', { sheet: { head: '<cols><col min="1" max="1" width="9" hidden="1"/></cols>' } }), x => /<row r="4">[\s\S]*?<\/row>/.exec(x)[0], '이견본'],
  ],
  '계산식에 적은 이름': [
    ['식 안의 이름', hide('홍길동', { sheets: { 합계: { rows: [[{ f: 'SUMIF(고객!A:A,"홍길동",고객!D:D)', v: 10000 }]] } } }), x => /SUMIF\([^<]*/.exec(x)[0], '홍길동'],
    ['식이 가져온 이름', hide('김예시', { sheets: { 찾기: { rows: [[{ f: '고객!A3', v: '김예시' }]] } } }), x => /<f>고객!A3<\/f><v>[^<]*/.exec(x)[0], '김예시'],
    ['정해 둔 이름의 식', make({ 고객: { rows: LIST } }, { names: { 단골: '"홍길동"' } }), x => /<definedName [^>]*>[^<]*/.exec(x)[0], '홍길동'],
    ['조건부 서식의 식', hide('홍길동', { sheet: { foot: '<conditionalFormatting sqref="A2:A11"><cfRule type="expression" priority="1"><formula>$A2="홍길동"</formula></cfRule></conditionalFormatting>' } }), x => /<formula>[^<]*/.exec(x)[0], '홍길동'],
  ],
  '필터와 드롭다운 목록': [
    ['필터', hide('최샘플', { sheet: { foot: '<autoFilter ref="A1:D11"><filterColumn colId="0"><filters><filter val="최샘플"/></filters></filterColumn></autoFilter>' } }), x => /<filter val="[^"]*/.exec(x)[0], '최샘플'],
    ['드롭다운 목록', hide('정연습', { sheet: { foot: '<dataValidations count="1"><dataValidation type="list" sqref="F2"><formula1>"정연습,강가상"</formula1></dataValidation></dataValidations>' } }), x => /<formula1>[^<]*/.exec(x)[0], '정연습'],
  ],
  '피벗 표': [
    ['피벗의 항목', hide('강가상', {
      near: [['pivotCacheDefinition', 'pivotCache/pivotCacheDefinition1.xml']],
      more: [
        ['xl/pivotCache/pivotCacheDefinition1.xml', `<pivotCacheDefinition xmlns="${MAIN}" xmlns:r="${REL}" r:id="rId1" refreshedBy="강가상" recordCount="1"><cacheSource type="worksheet"><worksheetSource ref="A1:D11" sheet="고객"/></cacheSource><cacheFields count="1"><cacheField name="고객명"><sharedItems count="1"><s v="강가상"/></sharedItems></cacheField></cacheFields></pivotCacheDefinition>`],
        ['xl/pivotCache/_rels/pivotCacheDefinition1.xml.rels', rels([['pivotCacheRecords', 'pivotCacheRecords1.xml']])],
        ['xl/pivotCache/pivotCacheRecords1.xml', `<pivotCacheRecords xmlns="${MAIN}" count="1"><r><s v="강가상"/></r></pivotCacheRecords>`],
      ],
    }), x => /<pivotCacheDefinition [\s\S]*?<\/pivotCacheDefinition>/.exec(x)[0], '강가상'],
  ],
  '메모, 머리글과 바닥글, 차트 제목': [
    ['메모', hide('조모형', {
      more: [['xl/worksheets/_rels/sheet1.xml.rels', rels([['comments', '../comments1.xml']])], ['xl/comments1.xml', `<comments xmlns="${MAIN}"><authors><author>조모형</author></authors><commentList><comment ref="A2" authorId="0"><text><r><rPr><b/></rPr><t>조모</t></r><r><t>형:\n늦게 옴</t></r></text></comment></commentList></comments>`]],
    }), x => /<comments [\s\S]*?<\/comments>/.exec(x)[0].replace(/<[^>]*>/g, ''), '조모형'],
    ['머리글과 바닥글', hide('윤보통', { sheet: { foot: '<headerFooter><oddHeader>&amp;C작성 윤보통</oddHeader><oddFooter>&amp;R윤보통 확인</oddFooter></headerFooter>' } }), x => /<headerFooter>[\s\S]*?<\/headerFooter>/.exec(x)[0], '윤보통'],
    ['차트 제목', hide('장임시', {
      more: [
        ['xl/worksheets/_rels/sheet1.xml.rels', rels([['drawing', '../drawings/drawing1.xml']])],
        ['xl/drawings/drawing1.xml', `<xdr:wsDr xmlns:xdr="${DRAW}/spreadsheetDrawing" xmlns:a="${DRAW}/main"/>`],
        ['xl/drawings/_rels/drawing1.xml.rels', rels([['chart', '../charts/chart1.xml']])],
        ['xl/charts/chart1.xml', `<c:chartSpace xmlns:c="${DRAW}/chart" xmlns:a="${DRAW}/main"><c:chart><c:title><c:tx><c:rich><a:p><a:r><a:t>장임시</a:t></a:r><a:r><a:t> 고객 구매</a:t></a:r></a:p></c:rich></c:tx></c:title><c:ser><c:tx><c:strRef><c:f>고객!$A$11</c:f><c:strCache><c:pt idx="0"><c:v>장임시</c:v></c:pt></c:strCache></c:strRef></c:tx></c:ser></c:chart></c:chartSpace>`],
      ],
    }), x => /<c:chartSpace [\s\S]*?<\/c:chartSpace>/.exec(x)[0].replace(/<[^>]*>/g, ''), '장임시'],
  ],
  '시트 이름과 파일 정보': [
    ['시트 이름', make({ 고객: { rows: LIST }, 홍길동: { rows: [['날짜', '내용'], ['12/1', '방문']] }, 합계: { rows: [[{ f: '홍길동!A1', v: '날짜' }]] } }), x => `${/<sheets>[\s\S]*?<\/sheets>/.exec(x)[0]}${/<f>[^<]*!A1/.exec(x)[0]}`, '홍길동'],
    ['만든 사람과 저장한 사람', hide('김예시', {
      more: [['docProps/core.xml', '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>김예시</dc:creator><cp:lastModifiedBy>김예시</cp:lastModifiedBy><dc:title>김예시 고객 장부</dc:title></cp:coreProperties>'], ['docProps/app.xml', '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Company>예시미용실</Company><Manager>김예시</Manager></Properties>']],
    }), x => /<cp:coreProperties[\s\S]*?<\/cp:coreProperties>/.exec(x)[0] + /<Properties[\s\S]*?<\/Properties>/.exec(x)[0], '김예시'],
  ],
};

describe('이렇게 바뀐다는 표', () => {
  it.each(SWAPS)('%s', (_, kind, old, fake, star) => {
    expect([changer().cell(kind, old), changer({ star: true }).cell(kind, old)]).toEqual([fake, star]);
  });
});

describe('빠뜨리기 쉬운 곳', () => {
  it('쪽에 적은 곳을 모두 본다', () => {
    expect(Object.keys(SPOTS)).toEqual(PLACES.map(([name]) => name));
  });

  describe.each(Object.entries(SPOTS))('%s', (_, list) => {
    it.each(list.flatMap(one => [[one[0], '지어낸 것', false, ...one.slice(1)], [one[0], '별표', true, ...one.slice(1)]]))('%s, %s', async (_, __, star, bytes, cut, name) => {
      expect(cut(inside(bytes))).toContain(name); // 가리기 전에는 있다
      const made = await cover(bytes, { star });
      expect(cut(made.inside)).not.toContain(name);
      expect(PEOPLE.filter(x => made.inside.includes(x))).toEqual([]);
      expect(made.made.left).toEqual([]);
    });
  });

  it('피벗이 통째로 베껴 둔 줄은 빼고, 열 때 새로 읽게 한다', async () => {
    const { bytes, inside: text } = await cover(SPOTS['피벗 표'][0][1]);
    expect(Array.from(openZip(bytes).keys()).filter(key => key.includes('pivot'))).toEqual(['xl/pivotcache/pivotcachedefinition1.xml', 'xl/pivotcache/_rels/pivotcachedefinition1.xml.rels']);
    expect(text).toMatch(/<pivotCacheDefinition saveData="0" refreshOnLoad="1"/);
  });

  it('이름이 바뀌어도 식과 시트가 서로 맞는다', async () => {
    const { book, formula } = await cover(SPOTS['시트 이름과 파일 정보'][0][1]);
    expect(book.sheets.map(s => s.name)).toEqual(['고객', '김가나', '합계']);
    expect(formula('A1', '합계')).toBe('=김가나!A1');
  });
});

describe('그림과 메모', () => {
  const PIXEL = '그림 대신 넣은 글';
  const pictured = () => hide('', {
    more: [
      ['xl/worksheets/_rels/sheet1.xml.rels', rels([['drawing', '../drawings/drawing1.xml'], ['comments', '../comments1.xml']])],
      ['xl/drawings/drawing1.xml', `<xdr:wsDr xmlns:xdr="${DRAW}/spreadsheetDrawing" xmlns:a="${DRAW}/main"/>`],
      ['xl/drawings/_rels/drawing1.xml.rels', rels([['image', '../media/image1.png']])],
      ['xl/media/image1.png', PIXEL],
      ['xl/comments1.xml', `<comments xmlns="${MAIN}"><authors><author>관리자</author></authors><commentList><comment ref="A2" authorId="0"><text><r><t>홍길동 허리가 아프다고 함</t></r></text></comment></commentList></comments>`],
    ],
  });

  it('그림은 회색 칸으로 바꾸거나 그대로 둔다', async () => {
    const [gone, kept] = [await cover(pictured()), await cover(pictured(), { pictures: false })];
    expect(gone.info.pictures.count).toBe(1);
    expect(Array.from(openZip(gone.bytes).keys()).filter(key => key.includes('media'))).toEqual(['xl/media/blank.png']);
    expect(new TextDecoder().decode(openZip(kept.bytes).get('xl/media/image1.png').read())).toBe(PIXEL);
  });

  it('메모는 이름만 바꾸거나 통째로 바꾼다', async () => {
    const [all, only] = [await cover(pictured()), await cover(pictured(), { notes: false })];
    expect(all.inside).not.toContain('허리가 아프다고');
    expect(only.inside).toMatch(/[가-힣]{3} 허리가 아프다고 함/);
    expect(only.inside).not.toContain('홍길동');
  });
});
