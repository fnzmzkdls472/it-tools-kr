// 작업확인서. 첫 장은 내용과 서명이다. 줄이 많으면 이어지는 장이, 사진이 있으면 사진 장이 붙는다.
import { example } from './work-report-example.js';

const [INK, SUB, LINE, PALE, DARK] = ['#1F2933', '#52606D', '#9AA5B1', '#EEF1F4', '#1F3F66'];
const [LEFT, WIDTH] = [14, 182];
const MONEY = { '금액 칸': '있음' };
const NO_MONEY = { '금액 칸': '없음' };
const TAX = { ...MONEY, '부가세 방식': ['별도', '포함'] };
const NO_TAX = { ...MONEY, '부가세 방식': '없음' };
const BOTH = { '작업 전 사진': true, '작업 후 사진': true };

const priced = [[92, '작업 내용', '{내용}'], [18, '수량', '{수량}', 'right'], [32, '단가', '{단가}', 'right'], [40, '금액', '{금액}', 'right']];
const plain = [[156, '작업 내용', '{내용}'], [26, '수량', '{수량}', 'right']];

// 둘째 장부터 맨 위에 적는 것
function top(title) {
  return [
    { text: title, at: [LEFT, 13, 80, 8], look: 'title', size: 14 },
    { text: '{고객 이름}  {작업한 날}    {쪽}', at: [LEFT + 80, 13, 102, 8], look: 'small', align: 'right', pad: 0.5 },
  ];
}

// 전과 후가 다 있으면 같은 곳의 전과 후를 나란히 놓는다. 한쪽만 있으면 넓게 놓는다
const pairs = [
  { table: [LEFT, 24], cols: [[91, 'label'], [91, 'label']], rows: [[7.5, '작업 전', '작업 후']], look: 'band', when: BOTH },
  ...[1, 2].flatMap(nth => ['작업 전 사진', '작업 후 사진'].flatMap((image, i) => {
    const [x, y] = [LEFT + i * 91, 31.5 + (nth - 1) * 118];
    return [{ at: [x, y, 91, 118], line: LINE, when: BOTH }, { image, nth, at: [x + 3, y + 3, 85, 112], when: BOTH }];
  })),
];
function alone(name, when) {
  return [
    { text: name, at: [LEFT, 24, WIDTH, 7.5], look: 'band', when },
    { at: [LEFT, 31.5, WIDTH, 236], line: LINE, when },
    { image: `${name} 사진`, at: [LEFT + 3, 34.5, WIDTH - 6, 230], when },
  ];
}

export default {
  name: '작업확인서',
  v: 1,
  size: 'A4',
  title: '{서류 제목|작업확인서}',
  file: '{작업한 날:YYYY-MM-DD} {서류 제목|작업확인서} {고객 이름}',
  list: ['{작업한 날:M월 D일 (W)}', '{고객 이름}', '{합계:#원}'],

  me: [
    { name: '상호', type: 'text', max: 30, must: true },
    { name: '대표자', type: 'text', max: 20 },
    { name: '등록번호', type: 'bizno', hint: '사업자등록번호' },
    { name: '전화', type: 'phone' },
    { name: '입금 계좌', type: 'text', max: 60, hint: '은행, 계좌번호, 예금주' },
    { name: '로고', type: 'image' },
    { name: '도장', type: 'seal' },
    { name: '금액 칸', type: 'pick', options: ['있음', '없음'], start: '있음', must: true },
    { name: '부가세 방식', type: 'pick', options: ['없음', '포함', '별도'], start: '없음', when: MONEY, hint: '별도는 적은 금액에 10%를 더하고, 포함은 적은 금액에 이미 들어 있습니다' },
    { name: '서류 제목', type: 'text', max: 12, start: '작업확인서', hint: '예: 공사완료확인서, 시공확인서, AS 확인서' },
    { name: '확인 문구', type: 'text', max: 60, start: '위 작업이 끝난 것을 확인했습니다.' },
    { name: '맨 아랫줄', type: 'pick', options: ['보이기', '숨기기'], start: '보이기', hint: 'too-liz.com에서 만들었다는 작은 글. PDF에서 누르면 too-liz.com이 열립니다' },
  ],

  ask: [
    {
      title: '고객과 현장',
      fields: [
        { name: '작업한 날', type: 'date', start: 'today', must: true },
        { name: '고객 이름', type: 'text', max: 30, must: true },
        { name: '고객 전화', type: 'phone' },
        { name: '현장 주소', type: 'text', max: 60 },
      ],
    },
    {
      title: '작업 내용',
      fields: [
        {
          name: '작업',
          type: 'rows',
          must: true,
          cols: [
            { name: '내용', type: 'text', max: 40, must: true, hint: '예: 벽걸이 에어컨 설치' },
            { name: '수량', type: 'number', start: 1 },
            { name: '단가', type: 'money', when: MONEY, minus: '빼기', hint: '깎아 준 금액은 줄을 하나 더해 빼기로 적습니다' },
            { name: '금액', times: ['수량', '단가'], when: MONEY },
          ],
        },
      ],
    },
    {
      title: '금액',
      fields: [
        { name: '공급가액', supply: '작업.금액', vat: '부가세 방식', when: TAX },
        { name: '부가세', tax: '작업.금액', vat: '부가세 방식', when: TAX },
        { name: '합계', total: '작업.금액', vat: '부가세 방식', when: MONEY },
        { name: '받은 돈', type: 'money', when: MONEY, once: true },
        { name: '남은 돈', less: ['합계', '받은 돈'], when: MONEY },
      ],
    },
    {
      title: '사진',
      fields: [
        { name: '작업 전 사진', type: 'photo', max: 2 },
        { name: '작업 후 사진', type: 'photo', max: 2 },
      ],
    },
    {
      title: '남길 말',
      fields: [{ name: '특이사항', type: 'long', max: 240, once: true, hint: '예: 리모컨과 설명서를 드렸습니다' }],
    },
    {
      title: '고객 확인',
      fields: [{ name: '고객 서명', type: 'sign', say: '{확인 문구}', hint: '누가 서명했는지는 확인해 주지 않습니다. 큰 계약에는 본인 확인이 되는 전자서명을 쓰세요.' }],
    },
  ],

  styles: {
    text: { color: INK },
    cell: { line: LINE },
    head: { fill: PALE, color: SUB, size: 9.5 },
    label: { fill: PALE, color: SUB, size: 9, bold: true, align: 'center' },
    title: { bold: true, color: DARK, pad: 0.5 },
    band: { fill: PALE, line: LINE, color: SUB, size: 10, bold: true, align: 'center' },
    right: { align: 'right' },
    name: { size: 12.5, bold: true },
    small: { size: 8.5, color: SUB },
  },

  pages: [
    {
      draw: [
        { image: '로고', at: [LEFT, 12, 40, 14], align: 'left' },
        { text: '{서류 제목|작업확인서}', at: [LEFT + 46, 12, 90, 14], look: 'title', size: 26, align: 'spread', pad: 8 },
        { at: [LEFT, 29, WIDTH, 0], line: DARK, thick: 0.7 },
        { text: '작업한 날  {작업한 날:YYYY년 M월 D일 (W)|                   년            월            일}', at: [LEFT, 30.5, 110, 8], size: 11, bold: true, pad: 0.5 },
        { text: '{쪽}', at: [LEFT + 142, 30.5, 40, 8], look: 'small', align: 'right', pad: 0.5 },

        // 고객과 업체
        {
          table: [LEFT, 40],
          cols: [[8, 'label'], [18, 'label'], 63],
          rows: [
            [8, ['고\n객', { down: 3, lead: 1.8 }], '이름', ['{고객 이름}', 'name']],
            [8, '전화', '{고객 전화}'],
            [16, '현장 주소', '{현장 주소}'],
          ],
        },
        {
          table: [LEFT + 93, 40],
          cols: [[8, 'label'], [18, 'label'], 63],
          rows: [
            [8, ['업\n체', { down: 4, lead: 1.8 }], '상호', ['{상호}', 'name']],
            [8, '대표자', '{대표자}'],
            [8, '등록번호', '{등록번호}'],
            [8, '전화', '{전화}'],
          ],
        },
        { text: '(인)', at: [LEFT + 164, 48, 16, 8], look: 'small', align: 'center', when: { 도장: false } },
        { image: '도장', at: [LEFT + 164, 44, 16, 16] },

        // 작업 내용과 금액
        { lines: '작업', at: [LEFT, 76], cols: priced, head: 8, row: 8.5, count: 10, end: '이하 여백', when: MONEY },
        { lines: '작업', at: [LEFT, 76], cols: plain, head: 8, row: 8.5, count: 13, end: '이하 여백', when: NO_MONEY },
        { table: [LEFT, 169], cols: [[20, 'label'], [40, 'right'], [20, 'label'], [40, 'right']], rows: [[8.5, '공급가액', '{공급가액}', '부가세', '{부가세}']], when: TAX },
        { table: [LEFT, 169], cols: [[20, 'label'], 100], rows: [[8.5, '금액', '{합계:일금 한글원정|일금                                                                      원정}']], when: NO_TAX },
        { table: [LEFT, 177.5], cols: [[20, 'label'], 100], rows: [[17, '입금 계좌', '{입금 계좌}']], when: MONEY },
        {
          table: [LEFT + 120, 169],
          cols: [[22, 'label'], [40, 'right']],
          when: MONEY,
          rows: [
            [8.5, '합계', ['{합계:#원}', 'name']],
            [8.5, '받은 돈', '{받은 돈:#원}'],
            [8.5, '남은 돈', ['{남은 돈:#원;더 받은 돈 #원}', 'name']],
          ],
        },
        { text: '작업 내용이 다음 장에 이어집니다', at: [LEFT, 194.5, WIDTH, 5], look: 'small', align: 'right', pad: 0.5, when: { 이어짐: true } },

        // 남길 말과 고객 확인
        { table: [LEFT, 200], cols: [[20, 'label'], 162], rows: [[25, '특이사항', '{특이사항}']] },
        { at: [LEFT, 230, WIDTH, 22], line: LINE },
        { text: '{확인 문구}', at: [LEFT, 231.5, WIDTH, 11], size: 13, bold: true, align: 'center' },
        { text: '{고객 서명|                    년            월            일}', at: [LEFT, 242, WIDTH, 7], align: 'center' },
        { table: [LEFT, 252], cols: [[20, 'label'], [54, 'name', { align: 'center' }], [20, 'label'], 88], rows: [[24, '고객 이름', '{고객 이름}', '서명', '']] },
        { image: '고객 서명', at: [LEFT + 98, 254, 80, 20] },
        { text: 'too-liz.com에서 만든 작업확인서입니다', at: [LEFT, 283, WIDTH, 5], size: 7, color: LINE, align: 'center', link: 'https://too-liz.com/phone/work-report', when: { '맨 아랫줄': '보이기' } },
      ],
    },
    {
      again: '작업',
      draw: [
        ...top('작업 내용 (이어서)'),
        { lines: '작업', at: [LEFT, 23], cols: priced, head: 8, row: 8.5, count: 29, end: '이하 여백', when: MONEY },
        { lines: '작업', at: [LEFT, 23], cols: plain, head: 8, row: 8.5, count: 29, end: '이하 여백', when: NO_MONEY },
      ],
    },
    {
      when: [{ '작업 전 사진': true }, { '작업 후 사진': true }],
      draw: [
        ...top('작업 사진'),
        ...pairs,
        ...alone('작업 전', { '작업 전 사진': true, '작업 후 사진': false }),
        ...alone('작업 후', { '작업 전 사진': false, '작업 후 사진': true }),
      ],
    },
  ],

  example,
};
