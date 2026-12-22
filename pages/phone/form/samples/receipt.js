// 인수증(지어낸 가게). A5 한 장에 물건 이름과 수량, 받은 분의 서명을 담는다.
const [LEFT, WIDTH] = [12, 124];

export default {
  name: '인수증',
  v: 1,
  size: 'A5',
  file: '{받은 날:YYYY-MM-DD} 인수증 {받은 분}',
  list: ['{받은 날:M월 D일}', '{받은 분}', '{물건.수량:#개}'],

  me: [
    { name: '상호', type: 'text', max: 30, must: true },
    { name: '전화', type: 'phone' },
  ],

  ask: [
    {
      title: '물건',
      fields: [
        {
          name: '물건',
          type: 'rows',
          must: true,
          cols: [
            { name: '이름', type: 'text', must: true },
            { name: '수량', type: 'number', start: 1 },
            { name: '비고', type: 'text', max: 24, once: true },
          ],
        },
      ],
    },
    {
      title: '받은 분',
      fields: [
        { name: '받은 날', type: 'date', start: 'today' },
        { name: '받은 곳', type: 'text', max: 60 },
        { name: '받은 분', type: 'text', max: 20, must: true },
        { name: '받은 분 전화', type: 'phone' },
        { name: '서명', type: 'sign', say: '위 물건을 틀림없이 받았습니다.' },
      ],
    },
  ],

  styles: {
    label: { fill: '#F1F3F5', align: 'center' },
    middle: { align: 'center' },
  },

  pages: [{
    draw: [
      { text: '인수증', at: [LEFT, 12, WIDTH, 14], size: 24, bold: true, align: 'spread', pad: 36 },
      { lines: '물건', at: [LEFT, 32], cols: [[12, '번호', '{#}', 'middle'], [56, '물건 이름', '{이름}'], [18, '수량', '{수량}', 'middle'], [38, '비고', '{비고}']], head: 8, row: 8, count: 9, end: '이하 여백' },
      { table: [LEFT, 112], cols: [[68, 'label'], [18, 'middle'], 38], rows: [[8, '모두', '{물건.수량}', '']] },
      { text: '위 물건을 틀림없이 받았습니다.', at: [LEFT, 126, WIDTH, 9], size: 12.5, bold: true, align: 'center' },
      { text: '{받은 날|                    년            월            일}', at: [LEFT, 136, WIDTH, 7], size: 11, align: 'center' },
      {
        table: [LEFT, 147],
        cols: [[24, 'label'], 100],
        rows: [[9, '받은 곳', '{받은 곳}'], [9, '받은 분', '{받은 분}'], [9, '전화', '{받은 분 전화}']],
      },
      { text: '(서명)', at: [LEFT + 100, 156, 22, 9], color: '#8A94A0', align: 'center', when: { 서명: false } },
      { image: '서명', at: [LEFT + 66, 153, 50, 14] },
      { text: '{상호} 귀중', at: [LEFT, 180, WIDTH, 9], size: 14, bold: true, align: 'center' },
      { text: '{전화}', at: [LEFT, 189, WIDTH, 6], align: 'center' },
    ],
  }],

  example: {
    '상호': '예시가구',
    '전화': '010-0000-0000',
    '물건': [
      ['이름', '수량', '비고'],
      ['4인 식탁(참나무)', 1, '다리 따로 포장'],
      ['식탁 의자', 4],
      ['펠트 받침', 20, '서비스'],
    ],
    '받은 날': '2026-12-22',
    '받은 곳': '예시시 보기동 45-6 보기빌라 201호',
    '받은 분': '이보기',
    '받은 분 전화': '010-0000-0021',
    '서명': { w: 300, strokes: [[30, 80, 60, 30, 80, 90, 110, 40, 140, 95, 190, 50, 270, 70]], at: '2026-12-22T14:05' },
  },
};
