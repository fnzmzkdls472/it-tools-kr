// AS 접수증(지어낸 가게). B5 한 장의 아래쪽을 잘라 손님에게 준다. 같은 칸을 두 곳에 그리면 두 곳에 나온다.
const [LEFT, WIDTH] = [14, 154];
const DARK = '#1F3F66';

export default {
  name: 'AS 접수증',
  v: 1,
  size: 'B5',
  file: 'AS 접수증 {접수 번호}',
  list: ['{맡긴 날:M월 D일}', '{고객 이름}', '{예상 비용:#원}'],

  me: [
    { name: '상호', type: 'text', max: 30, must: true },
    { name: '전화', type: 'phone' },
    { name: '여는 시간', type: 'text', start: '아침 10시부터 저녁 7시까지' },
  ],

  ask: [
    {
      title: '접수',
      fields: [
        { name: '접수 번호', type: 'serial', start: 'A-0001' },
        { name: '맡긴 날', type: 'date', start: 'today' },
        { name: '맡긴 시각', type: 'time', start: 'now' },
        { name: '고객 이름', type: 'text', max: 20, must: true },
        { name: '고객 전화', type: 'phone', must: true },
      ],
    },
    {
      title: '맡긴 물건',
      fields: [
        { name: '제품', type: 'text', must: true },
        { name: '모델', type: 'text' },
        { name: '함께 맡긴 것', type: 'many', options: ['충전기', '케이스', '설명서', '상자'] },
        { name: '보증', type: 'pick', options: ['기간 안', '기간 지남', '모름'], start: '모름' },
        { name: '증상', type: 'long', max: 200, must: true, once: true },
      ],
    },
    {
      title: '비용과 찾는 날',
      fields: [
        { name: '점검비', type: 'money' },
        { name: '수리비', type: 'money', once: true },
        { name: '예상 비용', add: ['점검비', '수리비'] },
        { name: '찾는 날', type: 'date' },
      ],
    },
  ],

  styles: {
    cell: { line: '#8A94A0' },
    label: { fill: '#EEF1F4', align: 'center', size: 9.5 },
    title: { size: 19, bold: true, color: DARK, pad: 0.5 },
    number: { size: 13, bold: true, color: '#B3261E', align: 'right', pad: 0.5 },
    small: { size: 8.5, color: '#5B6775' },
  },

  pages: [{
    draw: [
      { text: 'AS 접수증', at: [LEFT, 12, 90, 12], look: 'title' },
      { text: 'No. {접수 번호}', at: [LEFT + 84, 12, 70, 12], look: 'number' },
      {
        table: [LEFT, 27],
        cols: [[24, 'label'], 53, [24, 'label'], 53],
        rows: [
          [9, '고객 이름', '{고객 이름}', '맡긴 때', '{맡긴 날:M월 D일 (W)} {맡긴 시각}'],
          [9, '전화', '{고객 전화}', '찾는 날', '{찾는 날:M월 D일 (W)}'],
          [9, '제품', '{제품}', '모델', '{모델}'],
          [9, '함께 맡긴 것', ['{함께 맡긴 것:□}', { span: 3 }]],
          [9, '보증', ['{보증:□}', { span: 3 }]],
          [42, '증상', ['{증상}', { span: 3, valign: 'top' }]],
          [34, '처리한 내용', ['', { span: 3 }]],
          [9, '점검비', '{점검비:#원}', '수리비', '{수리비:#원}'],
          [10, ['예상 비용', { bold: true }], ['{예상 비용:#원}', { span: 3, bold: true, size: 13 }]],
        ],
      },
      { at: [0, 180, 182, 0], line: '#5B6775', dash: 2 },
      { text: '자르는 선', at: [LEFT, 175, WIDTH, 4], look: 'small', align: 'center' },
      { text: '접수증 (고객 보관용)', at: [LEFT, 185, 90, 9], look: 'title', size: 14 },
      { text: 'No. {접수 번호}', at: [LEFT + 84, 185, 70, 9], look: 'number' },
      {
        table: [LEFT, 197],
        cols: [[24, 'label'], 53, [24, 'label'], 53],
        rows: [
          [8, '고객 이름', '{고객 이름}', '맡긴 날', '{맡긴 날}'],
          [8, '제품', '{제품}', '찾는 날', '{찾는 날:M월 D일 (W)}'],
          [8, '예상 비용', '{예상 비용:#원}', '보증', '{보증}'],
        ],
      },
      { text: '{상호}  {전화}', at: [LEFT, 226, WIDTH, 8], size: 12, bold: true, align: 'center' },
      { text: '{여는 시간} 엽니다. 물건을 찾으실 때 이 종이를 가져와 주세요.', at: [LEFT, 234, WIDTH, 6], look: 'small', align: 'center' },
    ],
  }],

  example: {
    '상호': '예시전자수리',
    '전화': '010-0000-0000',
    '여는 시간': '아침 10시부터 저녁 7시까지',
    '접수 번호': 'A-0132',
    '맡긴 날': '2026-12-22',
    '맡긴 시각': '11:20',
    '고객 이름': '이보기',
    '고객 전화': '010-0000-0021',
    '제품': '무선 청소기',
    '모델': 'EX-100',
    '함께 맡긴 것': ['충전기', '케이스'],
    '보증': '기간 지남',
    '증상': '5분쯤 쓰면 저절로 꺼집니다.\n충전할 때 뒤쪽이 뜨겁습니다.',
    '점검비': 10000,
    '수리비': 45000,
    '찾는 날': '2026-12-24',
  },
};
