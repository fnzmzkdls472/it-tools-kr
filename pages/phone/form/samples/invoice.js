// 거래명세표 두 벌(지어낸 가게). A4 한 장 위아래에 같은 것을 파랑과 빨강으로 두 번 그린다. 면세 품목을 섞어 쓸 수 있다.
const BLUE = '#1D4E9E';
const [LEFT, WIDTH] = [10, 190];

export default {
  name: '거래명세표',
  v: 1,
  size: 'A4',
  copies: { names: ['공급받는자 보관용', '공급자 보관용'], down: 148.5, swap: { '#1D4E9E': '#C0392B', '#EAF0FA': '#FBECEA' } },
  file: '{거래한 날:YYYY-MM-DD} 거래명세표 {거래처}',
  list: ['{거래한 날:M월 D일}', '{거래처}', '{합계:#원}'],

  me: [
    { name: '등록번호', type: 'bizno' },
    { name: '상호', type: 'text', max: 24, must: true },
    { name: '성명', type: 'text', max: 12 },
    { name: '주소', type: 'text', max: 50 },
    { name: '업태', type: 'text', max: 14 },
    { name: '종목', type: 'text', max: 14 },
    { name: '도장', type: 'seal' },
  ],

  ask: [
    {
      title: '거래처',
      fields: [
        { name: '거래한 날', type: 'date', start: 'today' },
        { name: '거래처', type: 'text', max: 24, must: true },
        { name: '거래처 등록번호', label: '등록번호', type: 'bizno' },
        { name: '거래처 성명', label: '성명', type: 'text', max: 12 },
        { name: '거래처 주소', label: '주소', type: 'text', max: 50 },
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
            { name: '품명', type: 'text', max: 24, must: true },
            { name: '규격', type: 'text', max: 12 },
            { name: '수량', type: 'number', must: true },
            { name: '단가', type: 'money', must: true },
            { name: '과세', type: 'pick', options: ['과세', '면세'], start: '과세' },
            { name: '공급가액', times: ['수량', '단가'] },
            { name: '세액', tax: '공급가액', vat: '별도', free: { 과세: '면세' } },
          ],
        },
        { name: '합계', add: ['품목.공급가액', '품목.세액'] },
        { name: '받았는지', type: 'pick', options: ['영수', '청구'], start: '청구', once: true },
      ],
    },
  ],

  styles: {
    text: { color: '#111111', size: 9, pad: 1.5 },
    cell: { line: BLUE },
    head: { color: BLUE },
    label: { color: BLUE, align: 'center', size: 8.5 },
    middle: { align: 'center' },
    right: { align: 'right' },
    print: { color: BLUE },
  },

  pages: [{
    draw: [
      { text: '거래명세표', at: [55, 7, 100, 11], look: 'print', size: 20, bold: true, align: 'spread', pad: 10 },
      { text: '({보관용})', at: [150, 9, 50, 8], look: 'print', size: 9, align: 'right', pad: 0.5 },
      { text: '{거래한 날|          년      월      일}', at: [LEFT, 10, 50, 7], pad: 0.5 },
      {
        table: [LEFT, 19],
        cols: [[7, 'label'], [15, 'label'], 30, [9, 'label'], 34, [7, 'label'], [15, 'label'], 30, [9, 'label'], 34],
        rows: [
          [7, ['공\n급\n자', { down: 4, lead: 1.7 }], '등록번호', ['{등록번호}', { span: 3 }], ['공\n급\n받\n는\n자', { down: 4 }], '등록번호', ['{거래처 등록번호}', { span: 3 }]],
          [7, '상호', '{상호}', '성명', '{성명}', '상호', '{거래처}', '성명', '{거래처 성명}'],
          [7, '주소', ['{주소}', { span: 3 }], ['주소', { down: 2 }], ['{거래처 주소}', { span: 3, down: 2 }]],
          [7, '업태', '{업태}', '종목', '{종목}'],
        ],
      },
      { text: '(인)', at: [LEFT + 84, 26, 10, 7], look: 'print', size: 8, align: 'center', when: { 도장: false } },
      { image: '도장', at: [LEFT + 81, 23, 13, 13] },
      {
        lines: '품목',
        at: [LEFT, 49],
        head: 6.4,
        row: 6.3,
        count: 10,
        end: '이하 여백',
        cols: [[62, '품명', '{품명}'], [26, '규격', '{규격}'], [16, '수량', '{수량}', 'right'], [24, '단가', '{단가}', 'right'], [32, '공급가액', '{공급가액}', 'right'], [30, '세액', '{세액}', 'right']],
      },
      {
        table: [LEFT, 118.4],
        cols: [[20, 'label'], 108, [32, 'right'], [30, 'right']],
        rows: [
          [7, ['계', { span: 2 }], '{품목.공급가액}', '{품목.세액}'],
          [9, '합계 금액', ['{합계:일금 한글원정}', { bold: true, size: 11 }], ['{합계:#원}', { span: 2, bold: true, size: 13 }]],
        ],
      },
      { text: '영수', at: [LEFT + 128, 135, 14, 6], look: 'print', align: 'center', ring: { 받았는지: '영수' } },
      { text: '청구', at: [LEFT + 144, 135, 14, 6], look: 'print', align: 'center', ring: { 받았는지: '청구' } },
      { text: '이 금액을', at: [LEFT + 106, 135, 22, 6], look: 'print', align: 'right' },
      { text: '합니다', at: [LEFT + 158, 135, 20, 6], look: 'print' },
      { at: [LEFT, 148.5, WIDTH, 0], line: '#9AA5B1', dash: 1.5, when: { 보관용: '공급받는자 보관용' } },
    ],
  }],

  example: {
    '등록번호': '000-00-00000',
    '상호': '예시농산',
    '성명': '김예시',
    '주소': '예시시 보기동 1-2',
    '업태': '도매',
    '종목': '농산물',
    '도장': '김예시',
    '거래한 날': '2026-12-22',
    '거래처': '보기분식',
    '거래처 등록번호': '000-00-00000',
    '거래처 성명': '이보기',
    '거래처 주소': '예시시 보기동 34-5 1층',
    '품목': [
      ['품명', '규격', '수량', '단가', '과세'],
      ['대파', '단', 10, 2500, '면세'],
      ['양파', '15kg', 2, 18000, '면세'],
      ['단무지', '3kg', 5, 4700, '과세'],
      ['튀김가루', '10kg', 1.5, 21900, '과세'],
    ],
    '받았는지': '청구',
  },
};
