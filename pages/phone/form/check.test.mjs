import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import receipt from '../forms/delivery-receipt.js';
import expense from '../forms/expense-report.js';
import membership from '../forms/membership.js';
import quote from '../forms/quote.js';
import rice from '../forms/rice-cake.js';
import work from '../forms/work-report.js';
import { unprinted } from './check-paper.js';
import { check, read } from './check.js';
import { CALC, CELL, COPIES, DRAW, GROUP, PAGE, TOP, TYPES } from './rules.js';
import { tiny } from './tiny.mjs';

const samples = await Promise.all(readdirSync(new URL('./samples/', import.meta.url)).map(async file => (await import(`./samples/${file}`)).default));
const copy = def => JSON.parse(JSON.stringify(def));

describe('맞는 정의', () => {
  it('여섯 양식과 본보기 여섯은 고칠 곳이 없고, 종이에 빠진 칸도 없다', () => {
    expect(samples).toHaveLength(6);
    for (const def of [expense, membership, quote, receipt, rice, work, ...samples]) {
      expect(check(def), def.name).toEqual([]);
      expect(unprinted(read(def)), def.name).toEqual([]);
      expect(check(copy(def)), def.name).toEqual([]); // 잠갔다가 열어도 같다
    }
  });
});

const ROWS = { name: '떡', type: 'rows', max: 3, cols: [{ name: '이름', type: 'text' }, { name: '값', type: 'money' }] };
const LINES = { lines: '떡', at: [10, 10], cols: [[50, '이름', '{이름}'], [30, '값', '{값}']], row: 8, count: 3 };
const ALBUM = { image: '사진', at: [10, 10, 100, 100], each: 4 };
const KIND = { name: '꼴', type: 'pick', options: ['가', '나'] };
const EXAMPLE = { example: { 꼴: '가' } };
const text = (str, more) => ({ text: str, at: [10, 100, 50, 10], ...more });

describe('definition.md', () => {
  const guide = readFileSync(new URL('./definition.md', import.meta.url), 'utf8');

  it('작은 보기가 맞는 정의다', async () => {
    const [, code] = guide.match(/```js\n(const LEFT[\s\S]*?)```/);
    const { default: def } = await import(`data:text/javascript,${encodeURIComponent(code)}`);
    expect(check(def)).toEqual([]);
    expect(unprinted(read(def))).toEqual([]);
  });

  it('몇 달 뒤의 날짜, 목록의 차례, 빼는 단추, 확인하는 글', () => {
    const fields = [{ name: '날', type: 'date', start: '12달 뒤' }, { name: '때', type: 'time' }, { name: '값', type: 'money', minus: '빼기' }, { name: '서명', type: 'sign', say: '{값:#원} 을 확인했습니다.' }];
    expect(check(tiny(fields, [text('{날} {때} {값}'), { image: '서명', at: [10, 10, 50, 20] }], { sort: ['날', '때'] }))).toEqual([]);
  });

  it('쓸 수 있는 말이 모두 적혀 있다', () => {
    const words = [...Object.keys({ ...TOP, ...COPIES, ...GROUP, ...PAGE, ...TYPES, ...CELL }), ...[...Object.values(TYPES), ...Object.values(CALC), ...Object.values(DRAW)].flatMap(Object.keys)];
    expect([...new Set(words)].filter(word => !new RegExp(`\\b${word}\\b`).test(guide))).toEqual([]);
  });
});

describe('틀린 정의', () => {
  // [틀린 곳, 적는 칸, 그릴 것, 정의에 더할 것, 알리는 말]
  const cases = [
    ['모르는 말', [{ name: '이름', type: 'text', mustt: true }], [], {}, '묶음 > 이름: 모르는 말 \'mustt\''],
    ['없는 종류', [{ name: '이름', type: 'string' }], [], {}, 'type \'string\' 은 없습니다'],
    ['종류도 셈도 없음', [{ name: '이름' }], [], {}, 'type 을 적거나 셈(times'],
    ['쓸 수 없는 이름', [{ name: '이름:새것', type: 'text' }], [], {}, 'name 은 { } : = | . 을 쓰지 않은'],
    ['같은 이름', [{ name: '이름', type: 'text' }, { name: '이름', type: 'text' }], [], {}, '이름이 같은 칸이 또 있습니다'],
    ['고를 말이 없음', [{ name: '방법', type: 'pick' }], [], {}, 'options 를 적지 않았습니다'],
    ['처음 값이 고를 말에 없음', [{ name: '방법', type: 'pick', options: ['현금'], start: '카드' }], [], {}, 'start 에 적은 말이 options 에 없습니다'],
    ['아래 칸으로 셈함', [{ name: '합', add: ['값'] }, { name: '값', type: 'money' }], [], {}, '\'값\' 라는 칸이 없습니다'],
    ['글로 셈함', [{ name: '이름', type: 'text' }, { name: '합', add: ['이름'] }], [], {}, '숫자 칸이 아니라서'],
    ['모르는 부가세', [{ name: '값', type: 'money' }, { name: '세액', tax: '값', vat: '10%' }], [], {}, 'vat 에는 별도, 포함, 없음'],
    ['조건의 말이 없음', [{ name: '방법', type: 'pick', options: ['현금'] }, { name: '값', type: 'money', when: { 방법: '카드' } }], [], {}, '\'방법\' 의 options 에 \'카드\' 가 없습니다'],
    ['글 칸을 말로 가름', [{ name: '이름', type: 'text' }, { name: '값', type: 'money', when: { 이름: '떡' } }], [], {}, 'true(적었을 때)나 false'],
    ['줄 표 안의 서명', [{ ...ROWS, cols: [{ name: '서명', type: 'sign' }] }], [], {}, 'cols 에는 rows, serial, sign'],
    ['손님이 적는 묶음의 줄 표', [], [LINES], { ask: [{ title: '손님', guest: true, fields: [ROWS] }] }, '손님 > 떡: 손님이 적는 묶음(guest) 에는 rows, serial, photo'],
    ['읽을 글의 없는 칸', [], [], { ask: [{ title: '약속', say: ['{이름} 님은'], fields: [{ name: '메모', type: 'text' }] }] }, '약속 의 say {이름}: \'이름\' 라는 칸이 없습니다'],
    ['사진으로 채우는 값 목록', [{ ...ROWS, cols: [{ name: '사진', type: 'photo' }, { name: '이름', type: 'text' }], known: [['사진'], ['가']] }], [LINES], {}, 'known 의 첫 줄에 적은 \'사진\' 는 cols 에서 글이나 숫자를 적는 칸이 아닙니다'],
    ['값 목록의 없는 칸', [{ ...ROWS, known: [['품목'], ['떡국떡']] }], [LINES], {}, 'known 의 첫 줄에 적은 \'품목\''],
    ['그리지 않은 줄 표', [ROWS], [], {}, '그리는 lines 가 없습니다'],
    ['고르면 표가 사라지는 말', [KIND, ROWS], [{ ...LINES, when: { 꼴: '가' } }], EXAMPLE, '이럴 때(꼴: 나) \'떡\' 에 적은 줄이 종이보다 3줄 많습니다'],
    ['고르지 않으면 표가 사라짐', [{ ...KIND, must: true }, ROWS], [{ ...LINES, when: { 꼴: ['가', '나'] } }], EXAMPLE, '이럴 때(꼴: 비어 있음) \'떡\' 에 적은 줄이'],
    ['고르는 칸이 둘일 때 빠뜨린 표', [KIND, { ...KIND, name: '크기', options: ['큰 것', '작은 것'] }, ROWS], ['가', '나'].flatMap(꼴 => ['큰 것', '작은 것'].map(크기 => ({ ...LINES, when: [{ 꼴, 크기 }, { 꼴: false }, { 크기: false }] }))).slice(0, 3), { example: { 꼴: '가', 크기: '큰 것' } }, '이럴 때(꼴: 나, 크기: 작은 것) \'떡\' 에'],
    ['끝을 알리는 글의 없는 칸', [ROWS], [{ ...LINES, end: '{이하}' }], {}, '\'이하\' 라는 칸이 없습니다'],
    ['둘째 표가 줄을 건너뜀', [ROWS], [{ ...LINES, count: 2 }, { ...LINES, at: [100, 10], from: 4 }], {}, 'from 이 4인데 3째 줄에서 끝나는 앞의 표가 없습니다'],
    ['이어짐으로 표를 가름', [ROWS], [{ ...LINES, when: { 이어짐: false } }], {}, 'when 에는 \'이어짐\' 을 쓸 수 없습니다'],
    ['쪽 번호로 장을 가름', [ROWS], [], { pages: [{ draw: [LINES] }, { when: { 쪽: true }, draw: [text('시험')] }] }, 'when 에는 \'쪽\' 을 쓸 수 없습니다'],
    ['종이보다 많은 줄', [{ ...ROWS, max: 9 }], [LINES], {}, 'max 는 9인데 종이에는 3줄까지'],
    ['없는 칸을 그림', [], [text('{이름}')], {}, '\'이름\' 라는 칸이 없습니다'],
    ['닫지 않은 괄호', [{ name: '이름', type: 'text' }], [text('{이름')], {}, '{ } 를 읽을 수 없습니다'],
    ['로고를 글로 적음', [], [text('{로고}')], { me: [{ name: '로고', type: 'image' }] }, '글로 적을 수 없는 칸입니다. image 로'],
    ['사진 장 수의 틀린 꼴', [{ name: '사진', type: 'photo' }], [text('{사진:장}')], {}, '쓸 수 있는 것: #(몇 장인지)'],
    ['사진이 아닌 것을 나눠 놓음', [{ name: '서명', type: 'sign' }], [{ ...ALBUM, image: '서명' }], {}, 'nth 와 each 는 photo 칸에만'],
    ['나눠 놓지 않는 사진의 글', [{ name: '사진', type: 'photo' }], [{ ...ALBUM, each: undefined, text: '사진' }], {}, '그림의 text 는 each 와 함께'],
    ['사진에 적은 글의 없는 칸', [{ name: '사진', type: 'photo' }], [{ ...ALBUM, text: '{쓴 곳}' }], {}, '\'쓴 곳\' 라는 칸이 없습니다'],
    ['쪽 번호로 사진을 가름', [{ name: '사진', type: 'photo' }], [{ ...ALBUM, when: { 쪽: true } }], {}, 'when 에는 \'쪽\' 을 쓸 수 없습니다'],
    ['나눠 놓을 자리보다 많은 사진', [{ name: '사진', type: 'photo', max: 9 }], [ALBUM], {}, '사진은 9장까지인데 종이에는 4장까지 들어갑니다. 되풀이하는 장에 again: \'사진\''],
    ['고르면 사진을 놓을 곳이 없는 말', [KIND, { name: '사진', type: 'photo', max: 4 }], [{ ...ALBUM, when: { 꼴: '가' } }, text('시험')], {}, '이럴 때(꼴: 나) \'사진\' 의 사진이 종이보다 4장 많습니다'],
    ['되풀이할 사진이 없는 장', [{ name: '사진', type: 'photo', max: 9 }], [ALBUM], { pages: [{ draw: [ALBUM] }, { again: '사진', draw: [text('시험')] }] }, 'again 에 적은 \'사진\' 표를'],
    ['줄마다 붙여 너무 많은 사진', [{ name: '줄', type: 'rows', max: 30, cols: [{ name: '사진', type: 'photo', max: 2 }] }], [text('시험')], {}, '한 서류에 60장까지 넣을 수 있습니다. 40장을 넘지 않게'],
    ['날짜에 시각의 꼴', [{ name: '날', type: 'date' }], [text('{날:h시}')], {}, '쓸 수 있는 것: YYYY'],
    ['그림 글자', [], [text('☑ 배달')], {}, '□ ■ ○ ● 를 쓰세요'],
    ['없는 모양', [], [text('가', { look: 'label' })], {}, 'styles 에 \'label\' 라는 모양이 없습니다'],
    ['틀린 색', [], [text('가', { color: 'red' })], {}, 'color 의 값이 틀렸습니다'],
    ['너무 많이 합친 모양', [], [{ table: [10, 10], cols: [10], rows: [[8, ['가', '넓게']]] }], { styles: { 넓게: { span: 1e9 } } }, 'styles 의 넓게: span 의 값이 틀렸습니다'],
    ['종이 밖', [], [{ text: '가', at: [180, 100, 50, 10] }], {}, '종이(210x297mm) 밖으로 나갑니다. 오른쪽 끝 230.0'],
    ['칸 수가 다른 줄', [], [{ table: [10, 10], cols: [10, 20], rows: [[8, '가', '나'], [8, ['다', { span: 3 }]]] }], {}, '2째 줄은 2칸이어야 하는데 3칸입니다'],
    ['무엇인지 모를 것', [], [{ box: [0, 0, 1, 1] }], {}, 'image, table, lines, at 가운데 하나를'],
    ['바깥 그림', [], [], { images: { 로고: 'https://example.com/a.png' } }, 'png 와 jpeg 만 됩니다'],
    ['바깥 그림을 부름', [], [{ image: '로고', at: [0, 0, 10, 10] }], {}, 'images 에도 없고'],
    ['없는 종이', [], [], { size: 'A3' }, 'size 의 값이 틀렸습니다'],
    ['종이 밖의 둘째 벌', [], [text('가')], { copies: { names: ['가', '나'], down: 200 } }, '종이(210x97mm) 밖으로'],
    ['되풀이할 표가 없는 장', [ROWS], [LINES], { pages: [{ draw: [LINES] }, { again: '떡', draw: [text('시험')] }] }, 'again 에 적은 \'떡\' 표를'],
    ['언제나 맞는 제목이 없음', [KIND], [], { title: [['가', { 꼴: '가' }], ['나', { 꼴: '나' }]] }, 'title 의 값이 틀렸습니다. 맞는 값: 글, 또는 [[글, when], …, [글]]'],
    ['제목에 없는 칸', [KIND], [], { title: [['가', { 꼴: '가' }], ['{제목}']] }, 'title {제목}: \'제목\' 라는 칸이 없습니다'],
    ['파일 이름을 가르는 말이 없음', [KIND], [], { file: [['가', { 꼴: '다' }], ['나']] }, 'file: \'꼴\' 의 options 에 \'다\' 가 없습니다'],
    ['서류를 고르는 칸이 아님', [{ name: '이름', type: 'text' }], [], { kind: '이름' }, 'kind: 서류마다 고르는 칸(ask 의 pick)'],
    ['날짜가 아닌 칸으로 줄 세움', [{ name: '이름', type: 'text' }], [], { sort: ['이름'] }, 'sort: 서류의 날짜(date) 칸 하나, 그다음에 시각(time) 칸의'],
    ['우리 정보의 날짜로 줄 세움', [], [], { me: [{ name: '연 날', type: 'date' }], sort: ['연 날'] }, 'sort: 서류의 날짜(date) 칸 하나'],
    ['확인하는 글의 없는 칸', [{ name: '서명', type: 'sign', say: '{손님} 확인' }], [{ image: '서명', at: [10, 10, 50, 20] }], {}, '서명 의 say {손님}: \'손님\' 라는 칸이 없습니다'],
    ['세지 못하는 날', [{ name: '날', type: 'date', start: '0달 뒤' }], [], {}, 'start 의 값이 틀렸습니다. 맞는 값: \'last\'(지난번에 적은 값), \'today\'(오늘), \'14일 뒤\' \'12달 뒤\'(오늘에서)'],
    ['정해진 줄의 지난 값', [{ name: '점검', type: 'rows', cols: [{ name: '항목', type: 'text' }, { name: '결과', type: 'text', start: 'last' }], fixed: [['항목'], ['문'], ['불']] }], [], {}, '줄이 정해진 표(fixed)의 칸에는 start: \'last\' 를 쓸 수 없습니다'],
    ['자릿수를 잘못 적은 글자', [], [text('가', { size: 1e9 })], {}, 'size 의 값이 틀렸습니다. 맞는 값: 0.05부터 2000까지의 수'],
    ['너무 촘촘한 점선', [], [text('가', { line: '#000000', dash: 1e-9 })], {}, 'dash 의 값이 틀렸습니다'],
    ['너무 긴 글', [], [text('가'.repeat(1001))], {}, 'text 의 값이 틀렸습니다. 맞는 값: 1000자까지의 글'],
    ['너무 많은 장', [], [], { pages: Array.from({ length: 31 }, () => ({ draw: [text('가')] })) }, 'pages 의 값이 틀렸습니다'],
    ['너무 많은 사진', [{ name: '사진', type: 'photo', max: 21 }], [{ image: '사진', at: [10, 10, 50, 20] }], {}, 'max 의 값이 틀렸습니다. 맞는 값: 1부터 20까지의 정수'],
    ['예시의 없는 칸', [], [], { example: { 이름: '김예시' } }, 'example: \'이름\' 라는 칸이 없습니다'],
    ['예시의 틀린 값', [{ name: '날', type: 'date' }], [], { example: { 날: '12월 22일' } }, '\'날\' 의 값이 칸에 맞지 않습니다'],
    ['예시의 없는 말', [{ name: '방법', type: 'pick', options: ['현금'] }], [], { example: { 방법: '카드' } }, '\'방법\' 의 값이 칸에 맞지'],
    ['예시에 빠진 칸', [{ name: '이름', type: 'text', must: true }], [], {}, '꼭 적어야 하는 \'이름\' 이 비어'],
  ];
  it.each(cases)('%s', (_, fields, draw, more, words) => {
    const def = tiny(fields.length ? fields : [{ name: '메모', type: 'text' }], draw.length ? draw : [text('시험')], more);
    expect(check(def).join('\n')).toContain(words);
  });

  it('고르는 대로 다른 표를 그리는 정의. 우리 정보로 가를 때는 must 로 충분하다', () => {
    const draw = [{ ...LINES, when: [{ 꼴: '가' }, { 꼴: false }] }, { ...LINES, when: { 꼴: '나' } }];
    expect(check(tiny([KIND, ROWS], draw, EXAMPLE))).toEqual([]);
    const pair = ['가', '나'].map(꼴 => ({ ...LINES, when: { 꼴 } }));
    expect(check(tiny([ROWS], pair, { ...EXAMPLE, me: [{ ...KIND, must: true }] }))).toEqual([]);
  });

  it('read 는 고칠 곳을 모두 적어 알린다', () => {
    expect(() => read({ name: '시험', color: 1 })).toThrow(/고칠 곳이 8군데[\s\S]*- 정의: v 를 적지 않았습니다[\s\S]*모르는 말 'color'/);
    for (const def of [undefined, null, [], 'abc', 3]) {
      expect(() => read(def), String(def)).toThrow('고칠 곳이');
    }
  });

  // 정의의 아무 곳이나 엉뚱한 값으로 바꿔 본다. 멈추지 않고 알리기만 해야 하고, 맞다고 한 것은 펴 볼 수 있어야 한다
  it('무엇이 들어와도 멈추지 않는다', () => {
    let seed = 7;
    const pick = list => list[(seed = seed * 48271 % 2147483647) % list.length];
    const spots = (node, path = []) => (node && typeof node === 'object' ? Object.keys(node).flatMap(key => [[...path, key], ...spots(node[key], [...path, key])]) : []);
    const junk = [undefined, null, '', '글', '{', '{없음}', 0, -1, 1.5, Number.NaN, true, [], {}, [null], [[]], [[1]], { 없음: true }];
    for (const def of [copy(work), ...samples.map(copy)]) {
      const all = spots(def).filter(path => path[0] !== 'images');
      for (let i = 0; i < 100; i++) {
        const broken = copy(def);
        const path = pick(all);
        const parent = path.slice(0, -1).reduce((node, key) => node[key], broken);
        parent[path[path.length - 1]] = pick(junk);
        const wrong = check(broken);
        if (!wrong.length) {
          expect(() => read(broken), path.join('.')).not.toThrow();
        }
      }
    }
  });
});
