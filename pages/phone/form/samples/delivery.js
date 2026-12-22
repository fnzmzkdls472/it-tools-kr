// 납품 확인서(지어낸 회사). A4 를 가로로 쓰고, 같은 줄 표를 왼쪽과 오른쪽에 나눠 그린다.
const [LEFT, WIDTH] = [14, 269];
const cols = [[10, '번호', '{#}', 'middle'], [60, '품명', '{품명}'], [32, '규격', '{규격}'], [20, '수량', '{수량}', 'right'], [10, '단위', '{단위}', 'middle']];

export default {
  name: '납품 확인서',
  v: 1,
  size: 'A4 가로',
  file: '{납품한 날:YYYY-MM-DD} 납품 확인서 {납품처}',
  list: ['{납품한 날:M월 D일}', '{납품처}', ''],

  me: [
    { name: '상호', type: 'text', max: 30, must: true },
    { name: '전화', type: 'phone' },
    { name: '도장', type: 'seal' },
  ],

  ask: [
    {
      title: '납품',
      fields: [
        { name: '납품처', type: 'text', max: 30, must: true },
        { name: '현장', type: 'text', max: 60 },
        { name: '납품한 날', type: 'date', start: 'today' },
        { name: '차량 번호', type: 'text', max: 12, start: 'last' },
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
            { name: '품명', type: 'text', max: 30, must: true },
            { name: '규격', type: 'text', max: 16 },
            { name: '수량', type: 'number', must: true },
            { name: '단위', type: 'text', max: 4, start: '개' },
          ],
        },
      ],
    },
    {
      title: '확인',
      fields: [
        { name: '내려 준 사람', type: 'text', max: 20 },
        { name: '받은 사람', type: 'text', max: 20 },
        { name: '받은 사람 서명', type: 'sign', say: '위 물건을 이상 없이 납품하고 받았음을 확인합니다.' },
      ],
    },
  ],

  styles: {
    label: { fill: '#EEF1F4', align: 'center', size: 9.5 },
    head: { fill: '#EEF1F4' },
    middle: { align: 'center' },
    right: { align: 'right' },
  },

  pages: [{
    draw: [
      { text: '납품 확인서', at: [LEFT, 12, WIDTH, 14], size: 24, bold: true, align: 'center' },
      {
        table: [LEFT, 31],
        cols: [[24, 'label'], 110.5, [24, 'label'], 110.5],
        rows: [
          [9, '납품처', '{납품처}', '상호', '{상호}  {전화}'],
          [9, '현장', '{현장}', '납품한 날', '{납품한 날:YYYY년 M월 D일 (W)}  {차량 번호}'],
        ],
      },
      { image: '도장', at: [LEFT + 249, 28, 15, 15] },
      { lines: '품목', at: [LEFT, 54], cols, head: 8, row: 8, count: 12 },
      { lines: '품목', at: [LEFT + 137, 54], cols, head: 8, row: 8, count: 12, from: 13 },
      { text: '위 물건을 이상 없이 납품하고 받았음을 확인합니다.', at: [LEFT, 164, WIDTH, 9], size: 12, bold: true, align: 'center' },
      {
        table: [LEFT, 176],
        cols: [[30, 'label'], 104.5, [30, 'label'], 104.5],
        rows: [[18, '내려 준 사람', '{내려 준 사람}', '받은 사람', '{받은 사람}']],
      },
      { text: '(서명)', at: [LEFT + 240, 176, 24, 18], color: '#8A94A0', align: 'center', when: { '받은 사람 서명': false } },
      { image: '받은 사람 서명', at: [LEFT + 210, 177.5, 50, 15] },
    ],
  }],

  example: {
    '상호': '예시건재',
    '전화': '010-0000-0000',
    '도장': '김예시',
    '납품처': '보기건설',
    '현장': '예시시 보기동 7-8 신축 현장',
    '납품한 날': '2026-12-22',
    '차량 번호': '00가 0000',
    '품목': [
      ['품명', '규격', '수량', '단위'],
      ['시멘트', '40kg', 50, '포'], ['모래', '25kg', 80, '포'], ['적벽돌', '190x90x57', 1200, '장'], ['단열재', '50T', 40, '장'],
      ['석고보드', '9.5T', 60, '장'], ['각재', '30x30', 24, '단'], ['합판', '12T', 30, '장'], ['타카핀', 'F30', 10, '갑'],
      ['실리콘', '회색', 24, '개'], ['방수포', '1.8m', 3, '롤'], ['앙카', 'M10', 100, '개'], ['철망', '#8', 20, '장'],
      ['몰탈', '20kg', 30, '포'], ['코너비드', '2.4m', 40, '개'],
    ],
    '내려 준 사람': '김예시',
    '받은 사람': '이보기',
    '받은 사람 서명': { w: 300, strokes: [[30, 80, 60, 30, 80, 90, 110, 40, 140, 95, 190, 50, 270, 70]], at: '2026-12-22T14:05' },
  },
};
