// 납품확인서, 인수증, 물품수령증. 제목만 다르고 종이는 하나다. 첫 장은 물건과 받은 상태, 받은 사람의 서명이다.
// 물건이 많으면 이어지는 장이, 사진이 있으면 사진 장이 붙는다. 값은 적지 않는다. 값이 든 서류는 견적서(거래명세서)와 월말 거래명세서가 맡는다.
import { signed } from './example-sign.js';

const [INK, SUB, LINE, PALE, DARK] = ['#1F2933', '#52606D', '#9AA5B1', '#EEF1F4', '#1F3F66'];
const [LEFT, WIDTH] = [14, 182];
const items = [[10, '번호', '{#}', 'middle'], [62, '품명', '{품명}'], [32, '규격', '{규격}'], [20, '수량', '{수량}', 'right'], [14, '단위', '{단위}', 'middle'], [44, '비고', '{비고}']];

// 받는 사람이 있을 때와 없을 때. 아직 고르지 않았으면 있는 것으로 본다. 빈 종이에도 서명할 자리가 있어야 한다
const ALONE = { '받은 상태': '받는 분 없이 두고 옴' };
const HANDED = [{ '받은 상태': false }, { '받은 상태': ['모두 맞음', '모자라거나 흠 있음', '겉만 보고 받음'] }];

// 둘째 장부터 맨 위에 적는 것
function top(title, when) {
  return [
    { text: title, at: [LEFT, 13, 80, 8], look: 'title', size: 14, when },
    { text: '{받는 곳}  {날짜}    {쪽}', at: [LEFT + 80, 13, 102, 8], look: 'small', align: 'right', pad: 0.5, when },
  ];
}

export default {
  name: '납품확인서',
  v: 1,
  size: 'A4',
  title: [['납품확인서', ALONE], ['{서류 제목|납품확인서}']], // 받은 사람이 없으면 무엇을 골랐든 인수증이라고 찍지 않는다
  file: [['{날짜:YYYY-MM-DD} 납품확인서 {받는 곳}', ALONE], ['{날짜:YYYY-MM-DD} {서류 제목|납품확인서} {받는 곳}']],
  list: ['{날짜:M월 D일 (W)}', '{받는 곳}', ''],

  me: [
    { name: '서류 제목', type: 'pick', options: ['납품확인서', '인수증', '물품수령증'], start: '납품확인서', must: true, hint: '받는 분 없이 두고 왔을 때는 납품확인서라고 적힙니다' },
    { name: '상호', type: 'text', max: 30, must: true },
    { name: '대표자', type: 'text', max: 20 },
    { name: '등록번호', type: 'bizno', hint: '사업자등록번호' },
    { name: '전화', type: 'phone' },
    { name: '로고', type: 'image' },
    { name: '도장', type: 'seal' },
    { name: '맨 아랫줄', type: 'pick', options: ['보이기', '숨기기'], start: '보이기', hint: 'too-liz.com에서 만들었다는 작은 글. PDF에서 누르면 too-liz.com이 열립니다' },
  ],

  ask: [
    {
      title: '받는 곳과 날짜',
      fields: [
        { name: '받는 곳', type: 'text', max: 30, must: true, hint: '거래처나 손님 이름' },
        { name: '장소', type: 'text', max: 60, hint: '물건을 내려놓은 곳. 예: 3층 창고' },
        { name: '날짜', type: 'date', start: 'today', must: true },
        { name: '번호', type: 'serial', start: '0001' },
      ],
    },
    {
      title: '물건',
      fields: [
        {
          name: '물건',
          type: 'rows',
          must: true,
          cols: [
            { name: '품명', type: 'text', max: 30, must: true },
            { name: '규격', type: 'text', max: 16, hint: '예: 20kg, 18L' },
            { name: '수량', type: 'number', start: 1, must: true },
            { name: '단위', type: 'text', max: 4, start: '개' },
            { name: '비고', type: 'text', max: 20, once: true, hint: '예: 냉장, 교환분' },
          ],
        },
      ],
    },
    {
      title: '받은 상태',
      fields: [
        { name: '받은 상태', type: 'pick', options: [...HANDED[1]['받은 상태'], ALONE['받은 상태']], must: true, once: true, hint: '받는 분과 함께 보고 고르세요' },
        { name: '상태 설명', type: 'long', max: 120, must: true, once: true, when: { '받은 상태': '모자라거나 흠 있음' }, hint: '무엇이 몇 개 모자라거나 부서졌는지, 어떻게 하기로 했는지' },
        { name: '시각', type: 'time', when: HANDED, hint: '비워 두어도 됩니다. 서명을 받으면 서명한 시각이 따로 찍힙니다' },
        { name: '두고 온 시각', type: 'time', must: true, when: ALONE },
        { name: '물건 사진', type: 'photo', max: 4, when: HANDED, hint: '중요한 사진은 휴대폰 카메라로 먼저 찍고 앨범에서 고르세요' },
        { name: '두고 온 사진', type: 'photo', max: 4, must: true, when: ALONE, hint: '물건과 놓은 자리가 함께 보이게 찍으세요. 두고 온 것을 남길 뿐, 받은 것을 밝혀 주지는 않습니다' },
      ],
    },
    {
      title: '확인',
      fields: [
        { name: '건넨 사람', type: 'text', max: 20, start: 'last' },
        { name: '차량 번호', type: 'text', max: 12, start: 'last' },
        { name: '받은 사람', type: 'text', max: 30, must: true, once: true, when: HANDED, hint: '이름과 직책. 예: 이보기 주방장' },
        { name: '받은 사람 전화', type: 'phone', once: true, when: HANDED },
        { name: '받은 사람 서명', type: 'sign', when: HANDED, say: '위 물건을 아래 상태로 받았습니다.\n{받은 상태}\n{상태 설명}', hint: '누가 서명했는지는 확인해 주지 않습니다. 이름과 직책을 함께 적어 두세요.' },
      ],
    },
  ],

  styles: {
    text: { color: INK },
    cell: { line: LINE },
    head: { fill: PALE, color: SUB, size: 9.5 },
    label: { fill: PALE, color: SUB, size: 9, bold: true, align: 'center' },
    title: { bold: true, color: DARK, pad: 0.5 },
    middle: { align: 'center' },
    right: { align: 'right' },
    name: { size: 12.5, bold: true },
    small: { size: 8.5, color: SUB },
    say: { size: 12.5, bold: true, align: 'center' },
  },

  pages: [
    {
      draw: [
        { image: '로고', at: [LEFT, 12, 40, 14], align: 'left' },
        { text: '{서류 제목|납품확인서}', at: [LEFT + 46, 12, 90, 14], look: 'title', size: 26, align: 'spread', pad: 10, when: HANDED },
        { text: '납품확인서', at: [LEFT + 46, 12, 90, 14], look: 'title', size: 26, align: 'spread', pad: 10, when: ALONE },
        { at: [LEFT, 29, WIDTH, 0], line: DARK, thick: 0.7 },
        { text: '날짜  {날짜:YYYY년 M월 D일 (W)|                   년            월            일}   {시각}', at: [LEFT, 30.5, 130, 8], size: 11, bold: true, pad: 0.5 },
        { text: '번호 {번호}    {쪽}', at: [LEFT + 130, 30.5, 52, 8], look: 'small', align: 'right', pad: 0.5 },

        // 받는 곳과 보낸 곳
        { table: [LEFT, 40], cols: [[20, 'label'], 69], rows: [[12, '받는 곳', ['{받는 곳}', 'name']], [20, '장소', '{장소}']] },
        {
          table: [LEFT + 93, 40],
          cols: [[8, 'label'], [18, 'label'], 63],
          rows: [
            [8, ['보\n낸\n곳', { down: 4, lead: 1.5 }], '상호', ['{상호}', 'name']],
            [8, '대표자', '{대표자}'],
            [8, '등록번호', '{등록번호}'],
            [8, '전화', '{전화}'],
          ],
        },
        { text: '(인)', at: [LEFT + 164, 48, 16, 8], look: 'small', align: 'center', when: { 도장: false } },
        { image: '도장', at: [LEFT + 164, 44, 16, 16] },

        // 물건
        { lines: '물건', at: [LEFT, 76], cols: items, head: 8, row: 8.5, count: 14, end: '이하 여백' },
        { text: '물건이 다음 장에 이어집니다', at: [LEFT, 203, WIDTH, 5], look: 'small', align: 'right', pad: 0.5, when: { 이어짐: true } },

        // 받은 상태와 확인
        { table: [LEFT, 209], cols: [[20, 'label'], 162], rows: [[9, '받은 상태', '{받은 상태:□}'], [15, '설명', '{상태 설명}']] },
        { at: [LEFT, 237, WIDTH, 16], line: LINE },
        { text: '위 물건을 위에 적은 상태로 받았습니다.', at: [LEFT, 238, WIDTH, 8.5], look: 'say', when: HANDED },
        { text: '{받은 사람 서명|                    년            월            일}', at: [LEFT, 246, WIDTH, 6], align: 'center', when: HANDED },
        { text: '받는 분이 없어 위 장소에 물건을 두고 왔습니다.', at: [LEFT, 238, WIDTH, 8.5], look: 'say', when: { ...ALONE, 장소: true } },
        { text: '받는 분이 없어 물건을 두고 왔습니다.', at: [LEFT, 238, WIDTH, 8.5], look: 'say', when: { ...ALONE, 장소: false } },
        { text: '{날짜:YYYY년 M월 D일} {두고 온 시각}', at: [LEFT, 246, WIDTH, 6], align: 'center', when: ALONE },
        { table: [LEFT, 253], cols: [[24, 'label'], 67, [24, 'label'], 67], rows: [[13, '납품한 사람', '{건넨 사람}', '차량 번호', '{차량 번호}']], when: ALONE },
        {
          when: HANDED,
          table: [LEFT, 253],
          cols: [[20, 'label'], 44, [20, 'label'], 52, 46],
          rows: [[13, '건넨 사람', '{건넨 사람}', '받은 사람', ['{받은 사람}', 'name'], ['', { down: 2 }]], [13, '차량 번호', '{차량 번호}', '전화', '{받은 사람 전화}']],
        },
        { text: '(서명)', at: [LEFT + 136, 253, 46, 26], look: 'small', align: 'center', when: HANDED.map(one => ({ ...one, '받은 사람 서명': false })) },
        { image: '받은 사람 서명', at: [LEFT + 138, 255, 42, 22] },
        { text: 'too-liz.com에서 만든 서류입니다', at: [LEFT, 283, WIDTH, 5], size: 7, color: LINE, align: 'center', link: 'https://too-liz.com/phone/delivery-receipt', when: { '맨 아랫줄': '보이기' } },
      ],
    },
    {
      again: '물건',
      draw: [...top('물건 (이어서)'), { lines: '물건', at: [LEFT, 23], cols: items, head: 8, row: 8.5, count: 29, end: '이하 여백' }],
    },
    {
      when: [{ '물건 사진': true }, { '두고 온 사진': true }],
      draw: [...top('물건 사진', HANDED), ...top('두고 온 사진', ALONE), { at: [LEFT, 24, WIDTH, 244], line: LINE }, { image: '물건 사진', at: [LEFT + 3, 27, WIDTH - 6, 238] }, { image: '두고 온 사진', at: [LEFT + 3, 27, WIDTH - 6, 238] }],
    },
  ],

  // 가게와 사람, 번호는 모두 지어냈다
  example: {
    '서류 제목': '납품확인서',
    '상호': '예시식자재',
    '대표자': '김예시',
    '등록번호': '000-00-00000',
    '전화': '010-0000-0000',
    '도장': '김예시',
    '맨 아랫줄': '보이기',
    '번호': '0012',
    '날짜': '2026-12-22',
    '시각': '14:05',
    '받는 곳': '보기식당',
    '장소': '예시시 보기동 12-3 주방 뒷문',
    '물건': [
      ['품명', '규격', '수량', '단위', '비고'],
      ['양파', '15kg', 4, '망'],
      ['쌀', '20kg', 3, '포'],
      ['식용유', '18L', 2, '통'],
      ['두부', '1kg', 12, '모', '냉장'],
      ['종이컵', '1,000개', 1, '상자', '흰색'],
      ['물티슈', '100매', 9, '상자', '1상자 모자람'],
    ],
    '받은 상태': '모자라거나 흠 있음',
    '상태 설명': '물티슈 10상자 가운데 9상자만 받았습니다. 1상자는 12월 23일에 따로 보냅니다.',
    '건넨 사람': '김예시',
    '차량 번호': '00가 0000',
    '받은 사람': '이보기 주방장',
    '받은 사람 전화': '010-0000-0021',
    '받은 사람 서명': signed('2026-12-22T14:08'),
  },
};
