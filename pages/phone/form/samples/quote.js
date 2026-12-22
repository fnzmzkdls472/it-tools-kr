// 견적서(지어낸 가게). 번호가 저절로 커지고, 줄마다 세액을 셈하고, 줄이 많으면 다음 장으로 이어진다.
const [INK, LINE, PALE] = ['#1F2933', '#5B6775', '#EEF1F4'];
const [LEFT, WIDTH] = [15, 180];
const items = [[10, '번호', '{#}', 'middle'], [58, '품명', '{품명}'], [28, '규격', '{규격}'], [16, '수량', '{수량}', 'right'], [22, '단가', '{단가}', 'right'], [26, '공급가액', '{공급가액}', 'right'], [20, '세액', '{세액}', 'right']];

export default {
  name: '견적서',
  v: 1,
  size: 'A4',
  file: '{견적한 날:YYYY-MM-DD} 견적서 {받는 곳}',
  list: ['{견적한 날:M월 D일}', '{받는 곳}', '{합계:#원}'],

  me: [
    { name: '상호', type: 'text', max: 30, must: true },
    { name: '대표자', type: 'text', max: 20 },
    { name: '등록번호', type: 'bizno' },
    { name: '주소', type: 'text', max: 60 },
    { name: '전화', type: 'phone' },
    { name: '도장', type: 'seal' },
  ],

  ask: [
    {
      title: '받는 곳',
      fields: [
        { name: '견적 번호', type: 'serial', start: '2026-001' },
        { name: '견적한 날', type: 'date', start: 'today' },
        { name: '받는 곳', type: 'text', max: 30, must: true },
      ],
    },
    {
      title: '품목',
      fields: [
        {
          name: '품목',
          type: 'rows',
          must: true,
          cols: [
            { name: '품명', type: 'text', must: true },
            { name: '규격', type: 'text', max: 20 },
            { name: '수량', type: 'number', start: 1 },
            { name: '단가', type: 'money', must: true },
            { name: '공급가액', times: ['수량', '단가'] },
            { name: '세액', tax: '공급가액', vat: '별도' },
          ],
        },
        { name: '합계', add: ['품목.공급가액', '품목.세액'] },
      ],
    },
    {
      title: '조건',
      fields: [
        { name: '납기', type: 'text', start: 'last' },
        { name: '유효 기간', type: 'text', start: '견적한 날부터 30일' },
        { name: '비고', type: 'long', max: 200 },
      ],
    },
  ],

  styles: {
    text: { color: INK },
    cell: { line: LINE },
    head: { fill: PALE },
    label: { fill: PALE, align: 'center', size: 9.5 },
    middle: { align: 'center' },
    right: { align: 'right' },
    sum: { bold: true, fill: PALE },
  },

  pages: [
    {
      draw: [
        { text: '견적서', at: [60, 14, 90, 14], size: 26, bold: true, align: 'spread', pad: 12 },
        { at: [66, 29, 78, 0], line: INK, thick: 0.6 },
        { at: [66, 30, 78, 0], line: INK },
        { text: '번호 {견적 번호}', at: [LEFT, 34, 60, 6], pad: 0.5 },
        { text: '{견적한 날|          년      월      일}', at: [LEFT, 40, 60, 6], pad: 0.5 },
        { text: '{받는 곳}', at: [LEFT, 50, 62, 10], size: 15, bold: true, align: 'center', line: INK, sides: 'b' },
        { text: '귀하', at: [LEFT + 62, 50, 14, 10], size: 12, align: 'center' },
        { text: '아래와 같이 견적합니다.', at: [LEFT, 63, 80, 6], pad: 0.5 },
        {
          table: [LEFT + 88, 35],
          cols: [[8, 'label'], [18, 'label'], 66],
          rows: [
            [7, ['공\n급\n자', { down: 5, lead: 1.7 }], '등록번호', '{등록번호}'],
            [7, '상호', '{상호}'],
            [7, '대표자', '{대표자}'],
            [7, '주소', '{주소}'],
            [7, '전화', '{전화}'],
          ],
        },
        { text: '(인)', at: [LEFT + 162, 49, 16, 7], size: 8.5, align: 'center', when: { 도장: false } },
        { image: '도장', at: [LEFT + 162, 44.5, 16, 16] },
        { table: [LEFT, 75], cols: [[34, 'label'], 146], rows: [[11, ['합계 금액', { bold: true, size: 11 }], ['{합계:일금 한글원정  (₩#)|일금                                                  원정}', { bold: true, size: 13 }]]], look: { thick: 0.4 } },
        { lines: '품목', at: [LEFT, 90], cols: items, head: 8, row: 8, count: 16, end: '이하 여백' },
        { table: [LEFT, 226], cols: [[134, 'sum'], [26, 'sum', 'right'], [20, 'sum', 'right']], rows: [[8, ['합계 (세액 포함) {합계:#원}', 'middle'], '{품목.공급가액}', '{품목.세액}']] },
        { table: [LEFT, 239], cols: [[24, 'label'], 66, [24, 'label'], 66], rows: [[9, '납기', '{납기}', '유효 기간', '{유효 기간}'], [24, '비고', ['{비고}', { span: 3, valign: 'top' }]]] },
        { text: '{쪽}', at: [LEFT, 280, WIDTH, 6], size: 9, align: 'center' },
      ],
    },
    {
      again: '품목',
      draw: [
        { text: '견적서 {견적 번호} (이어서)', at: [LEFT, 14, 120, 8], size: 13, bold: true, pad: 0.5 },
        { lines: '품목', at: [LEFT, 26], cols: items, head: 8, row: 8, count: 30, end: '이하 여백' },
        { text: '{쪽}', at: [LEFT, 280, WIDTH, 6], size: 9, align: 'center' },
      ],
    },
  ],

  example: {
    '상호': '예시인테리어',
    '대표자': '김예시',
    '등록번호': '000-00-00000',
    '주소': '예시시 보기동 1-2',
    '전화': '010-0000-0000',
    '도장': '김예시',
    '견적 번호': '2026-012',
    '견적한 날': '2026-12-22',
    '받는 곳': '보기카페',
    '품목': [
      ['품명', '규격', '수량', '단가'],
      ['바닥 철거', '20평', 1, 600000],
      ['강마루 깔기', '7.5T', 66.5, 32000],
      ['걸레받이', 'MDF 80', 48, 4500],
      ['벽 칠하기', '친환경 수성', 1, 850000],
    ],
    '납기': '계약하고 10일 안',
    '유효 기간': '견적한 날부터 30일',
    '비고': '가구를 옮기는 값은 따로입니다.\n주차할 자리를 하나 마련해 주세요.',
  },
};
