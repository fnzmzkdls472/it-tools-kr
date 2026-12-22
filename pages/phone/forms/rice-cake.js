// 떡집 주문서. 가게에서 쓰던 종이와 같은 모양이다. 가게와 이름, 전화, 주소는 모두 지어냈다.
// 자리는 쓰던 종이에서 잰 값(mm)이다.
import { mark, name, title } from './rice-cake-images.js';

const GREEN = '#4F6B46';
const [LEFT, WIDTH] = [12.16, 185.61];

export default {
  name: '떡집 주문서',
  v: 1,
  size: 'A4',
  file: '{찾는 날:YYYY-MM-DD} 주문서 {받는 분}',
  list: ['{찾는 날:M월 D일 (W)} {시간}', '{받는 분}', '{합계:#원}'],
  sort: ['찾는 날', '시간'],

  ask: [
    {
      title: '누가 언제',
      fields: [
        { name: '주문한 날', type: 'date', start: 'today' },
        { name: '찾는 날', type: 'date', must: true },
        { name: '시간', type: 'time', must: true },
        { name: '받는 분', type: 'text', max: 20, must: true },
        { name: '전화', type: 'phone' },
        { name: '찾는 방법', type: 'pick', options: ['찾아가심', '배달'], start: '찾아가심' },
        { name: '배달 주소', type: 'text', max: 60, must: true, when: { '찾는 방법': '배달' } },
      ],
    },
    {
      title: '떡',
      fields: [
        {
          name: '떡',
          type: 'rows',
          must: true,
          cols: [
            { name: '품목', type: 'text', max: 20, must: true },
            { name: '단위', type: 'text', max: 6 },
            { name: '수량', type: 'number', must: true, hint: '반은 0.5로 적습니다' },
            { name: '값', type: 'money', must: true },
            { name: '금액', times: ['수량', '값'] },
            { name: '비고', type: 'text', max: 30, hint: '예: 얇게 썰어서' },
          ],
          known: [
            ['품목', '단위', '값'],
            ['떡국떡', '되', 18000], ['가래떡', '말', 90000], ['팥시루떡', '말', 110000], ['백설기', '말', 100000],
            ['절편', '되', 20000], ['콩인절미', '상자', 25000], ['꿀떡', '상자', 28000], ['바람떡', '상자', 28000],
            ['송편', '상자', 30000], ['수수팥떡', '상자', 24000], ['찹쌀떡', '개', 1500], ['약밥', '개', 2500],
            ['영양찰떡', '개', 2000], ['호박설기', '개', 2000], ['떡케이크', '개', 45000], ['식혜', '개', 4500],
          ],
        },
      ],
    },
    {
      title: '돈',
      fields: [
        { name: '합계', add: ['떡.금액'] },
        { name: '계약금', type: 'money', once: true },
        { name: '남은 돈', less: ['합계', '계약금'] },
        { name: '받은 방법', type: 'pick', options: ['현금', '카드', '이체'], once: true },
        { name: '메모', type: 'long', max: 90, once: true },
      ],
    },
  ],

  images: { mark, name, title },
  styles: {
    text: { drop: 0.26, pad: 2.83, color: '#000000' },
    cell: { line: GREEN, thick: 0.25, size: 12.5 },
    head: { fill: GREEN, color: '#FFFFFF', size: 11.5 },
    label: { fill: '#E8EEE2', color: GREEN, size: 11, bold: true, align: 'center' },
    big: { size: 16.3, bold: true },
    middle: { align: 'center' },
    won: { align: 'right', pad: 2.3 },
    sum: { size: 14.4, bold: true, pad: 2.6 },
    green: { color: GREEN },
  },

  pages: [{
    draw: [
      // 가게 이름과 제목
      { image: 'mark', at: [12.68, 14.97, 18.53, 18.53] },
      { text: '쌀은 날마다 새로 빻습니다', at: [35.47, 14, 90, 5.9], look: 'green', size: 10.6 },
      { image: 'name', at: [38.52, 22.52, 45.47, 12.02] },
      { at: [148.76, 12.65, 48.99, 22.86], fill: GREEN },
      { image: 'title', at: [158.41, 20.24, 28.7, 8.64] },
      { at: [LEFT, 35.53, WIDTH, 0], line: GREEN, thick: 0.85 },

      // 누가 언제
      {
        table: [LEFT, 38.57],
        cols: [[23.31, 'label'], 56.36, [25.39, 'label'], 80.55],
        rows: [
          [9.39, '주문한 날', ['{주문한 날:YYYY년 M월 D일 (W)}', { size: 11.5 }], '받는 분', '{받는 분}'],
          [11.18, '찾 는 날', ['{찾는 날:M월 D일 (W)}', 'big'], '전   화', '{전화}'],
          [11.17, '시   간', ['{시간}', 'big'], '찾는 방법', '{찾는 방법=찾아가심:■□} 찾아가심    {찾는 방법=배달:■□} 배달'],
          [10.67, '배달 주소', ['{배달 주소}', { span: 3 }]],
        ],
      },
      { at: [LEFT, 47.96, 79.67, 22.35], line: GREEN, thick: 0.6 },

      // 떡
      {
        lines: '떡',
        at: [LEFT, 84.02],
        head: 8.38,
        row: 9.898,
        count: 10,
        cols: [
          [47.5, '품   목', '{품목}'],
          [15.06, '단위', '{단위}', 'middle'],
          [17.11, '수량', '{수량}', 'middle'],
          [25.39, '값', '{값}', 'won'],
          [31.57, '금   액', '{금액}', 'won'],
          [48.98, '비   고', '{비고}', { size: 10.1 }],
        ],
      },

      // 돈과 메모
      {
        table: [LEFT, 191.38],
        cols: [[23.31, 'label'], 56.36, [25.39, 'label'], [31.57, 'won'], 48.98],
        rows: [
          [10.15, ['받은 방법', { down: 3 }], ['{받은 방법:□}', { down: 3, size: 12 }], ['합   계', { size: 12.5 }], ['{합계:#원}', 'sum'], ['', { down: 3 }]],
          [10.16, '계 약 금', '{계약금:#원}'],
          [10.16, ['남은 돈', { size: 12.5 }], ['{남은 돈:#원;돌려드릴 돈 #원}', 'sum']],
          [16.76, '메   모', ['{메모}', { span: 4, size: 11.5 }]],
        ],
      },
      { text: '찾으신 분 서명', at: [148.79, 191.38, 48.98, 10.15], look: 'green', size: 10.1 },
      { at: [LEFT, 191.38, WIDTH, 0], line: GREEN, thick: 0.6 },

      // 맨 아래
      { at: [LEFT, 241.65, WIDTH, 0], line: GREEN, thick: 0.6 },
      { text: '전화 010-0000-0001', at: [LEFT, 241.65, 90, 9.14], look: 'green', size: 15.3, bold: true, pad: 0.35 },
      { text: '아침 7시부터 저녁 7시까지 엽니다. 일요일은 쉽니다.', at: [LEFT, 241.65, WIDTH, 9.14], look: 'green', size: 10.6, align: 'right', pad: 0.31 },
      {
        text: '※ 떡은 찾으시는 날 새벽에 만듭니다.\n※ 배달은 5만 원부터 해 드립니다.\n※ 바꾸거나 그만두실 때는 이틀 전까지 전화해 주세요.\n※ 받은 날 드시고, 남으면 바로 얼려 두세요.',
        at: [LEFT, 250.79, WIDTH, 23.35],
        size: 10.1,
        lead: 1.638,
        pad: 0.35,
      },
      { text: '예시 종이입니다. 가게와 이름, 전화, 주소는 지어냈습니다.', at: [LEFT, 274.14, WIDTH, 5.1], look: 'green', size: 8.2, align: 'right', pad: 0.31 },
    ],
  }],

  example: {
    '주문한 날': '2026-12-21',
    '찾는 날': '2026-12-31',
    '시간': '10:30',
    '받는 분': '김예시',
    '전화': '010-0000-0012',
    '찾는 방법': '배달',
    '배달 주소': '예시시 보기동 12-3 보기마을회관 1층',
    '떡': [
      ['품목', '단위', '수량', '값', '비고'],
      ['떡국떡', '되', 3, 18000, '얇게 썰어서'],
      ['팥시루떡', '말', 0.5, 110000, '썰지 말고 통째로'],
      ['절편', '되', 2, 20000],
      ['콩인절미', '상자', 2, 25000, '콩가루 따로'],
      ['약밥', '개', 30, 2500, '낱개 포장'],
      ['식혜', '개', 6, 4500],
    ],
    '계약금': 100000,
    '받은 방법': '이체',
    '메모': '마을회관 새해 떡국 잔치입니다. 도착하면 전화 주세요.',
  },
};
