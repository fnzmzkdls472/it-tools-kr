// 지출결의서, 경비 청구서, 출장비 정산서. 제목과 맺음말만 다르고 종이는 하나다. 지출 한 줄마다 영수증 사진을 붙인다.
// 첫 장은 지출과 합계, 줄이 많으면 이어지는 장, 그 뒤는 영수증을 네 장씩 놓은 장이다. 영수증마다 몇째 줄의 것인지 위에 적힌다.
import { slips } from './expense-report-example.js';

const [INK, SUB, LINE, PALE, DARK] = ['#1F2933', '#52606D', '#9AA5B1', '#EEF1F4', '#1F3F66'];
const [LEFT, WIDTH] = [14, 182];

const TITLES = ['지출결의서', '경비 청구서', '출장비 정산서'];
const on = title => ({ '서류 종류': title });
const OFFICE = [on(false), on(TITLES.slice(0, 2))]; // 출장이 아닌 것. 빈 종이는 지출결의서로 나온다

const MINE = ['개인카드', '개인현금'];
const OURS = ['회사카드', '회사현금'];

// 맨 위 오른쪽의 결재 칸. 고르는 말에 칸의 이름들이 가운뎃점으로 이어져 있다
const SIGNERS = ['담당·팀장·대표', '담당·부장·대표', '작성·검토·승인', '담당·대표'];
const approvals = SIGNERS.map((who, i) => {
  const names = who.split('·');
  return {
    when: [...(i ? [] : [{ '결재 칸': false }]), { '결재 칸': who }],
    table: [LEFT + WIDTH - 8 - names.length * 23, 12],
    cols: [[8, 'label'], ...names.map(() => 23)],
    rows: [[6.5, ['결\n재', { down: 2, lead: 1.8 }], ...names.map(name => [name, 'label'])], [17, ...names.map(() => '')]],
  };
});

const lines = [
  [9, '번호', '{#}', 'middle'],
  [16, '쓴 날', '{쓴 날:M. D.}', 'middle'],
  [44, '쓴 곳', '{쓴 곳}'],
  [48, '내용', '{내용}'],
  [21, '결제', '{결제}', 'middle'],
  [28, '금액', '{금액}', 'right'],
  [16, '영수증', '{영수증}', 'middle'],
];

// 둘째 장부터 맨 위에 적는 것
function top(title) {
  return [
    { text: title, at: [LEFT, 13, 80, 8], look: 'title', size: 14 },
    { text: '{이름}  {날짜}    {쪽}', at: [LEFT + 80, 13, 102, 8], look: 'small', align: 'right', pad: 0.5 },
  ];
}
function say(text, when) {
  return { text, at: [LEFT, 241, WIDTH, 9], look: 'say', when };
}
const WHO = [20, 86, 20, 56]; // 날짜와 이름을 적는 표의 너비
function who(rows, when) {
  return { when, table: [LEFT, 42], cols: WHO.map((w, i) => (i % 2 ? w : [w, 'label'])), rows };
}
const [DAY, PART] = ['{날짜:YYYY년 M월 D일 (W)|               년          월          일}', '{부서}'];

export default {
  name: '지출결의서',
  v: 1,
  size: 'A4',
  title: '{서류 종류|지출결의서}',
  file: '{날짜:YYYY-MM-DD} {서류 종류|지출결의서} {이름}',
  list: ['{날짜:M월 D일 (W)}', '{제목|제목 없음}', '{합계:#원}'],
  send: 'PDF',

  me: [
    { name: '서류 종류', type: 'pick', options: TITLES, start: TITLES[0], must: true },
    { name: '회사 이름', type: 'text', max: 30 },
    { name: '부서', type: 'text', max: 20, hint: '예: 영업팀, 현장 2팀' },
    { name: '이름', type: 'text', max: 20, must: true, hint: '이 서류를 쓰는 사람. 직책까지 적어도 됩니다' },
    { name: '받을 계좌', type: 'text', max: 60, hint: '내 돈으로 낸 것을 돌려받을 계좌' },
    { name: '도장', type: 'seal' },
    { name: '결재 칸', type: 'pick', options: [...SIGNERS, '없음'], start: SIGNERS[0], hint: '맨 위에 도장이나 서명을 받는 칸' },
    { name: '맨 아랫줄', type: 'pick', options: ['보이기', '숨기기'], start: '보이기', hint: 'too-liz.com에서 만들었다는 작은 글. PDF에서 누르면 too-liz.com이 열립니다' },
  ],

  ask: [
    {
      title: '날짜와 제목',
      fields: [
        { name: '날짜', type: 'date', start: 'today', must: true, hint: '이 서류를 내는 날' },
        { name: '제목', type: 'text', max: 36, once: true, hint: '무엇에 썼는지 한 줄로. 예: 12월 현장 경비' },
        { name: '간 곳', type: 'text', max: 36, when: on(TITLES[2]) },
        { name: '떠난 날', type: 'date', when: on(TITLES[2]) },
        { name: '돌아온 날', type: 'date', when: on(TITLES[2]) },
      ],
    },
    {
      title: '지출',
      fields: [
        {
          name: '지출',
          type: 'rows',
          max: 30,
          must: true,
          cols: [
            { name: '영수증', type: 'photo', max: 1, hint: '금액과 날짜가 보이게 찍으세요. 영수증이 없으면 비워 두세요' },
            { name: '쓴 곳', type: 'text', max: 24, must: true, hint: '예: 보기주유소' },
            { name: '금액', type: 'money', must: true, once: true, minus: '취소·환불', hint: '부가세까지 낸 돈 그대로' },
            { name: '쓴 날', type: 'date', start: 'today', must: true, once: true },
            { name: '내용', type: 'text', max: 30, hint: '예: 현장 자재, 거래처 점심' },
            { name: '결제', type: 'pick', options: [...MINE, ...OURS], start: 'last', must: true, hint: '누구 돈으로 냈는지' },
            { name: '내 돈', times: ['금액'], when: { 결제: MINE }, quiet: true },
            { name: '회사 돈', times: ['금액'], when: { 결제: OURS }, quiet: true },
            { name: '회사 현금', times: ['금액'], when: { 결제: OURS[1] }, quiet: true },
          ],
        },
      ],
    },
    {
      title: '정산',
      fields: [
        { name: '합계', add: ['지출.금액'] },
        { name: '회사 돈으로 낸 것', add: ['지출.회사 돈'], when: { '지출.회사 돈': true } },
        { name: '미리 받은 돈', type: 'money', once: true, hint: '쓰기 전에 회사에서 받아 둔 돈이 있으면 적으세요' },
        // 미리 받은 돈으로 낸 것을 '개인현금' 으로 고르는 사람도 있고 '회사현금' 으로 고르는 사람도 있다. 어느 쪽이든 셈이 맞게 한다
        { name: '받은 돈으로 낸 것', add: ['지출.회사 현금'], when: { '미리 받은 돈': true }, quiet: true },
        { name: '내가 낸 돈', add: ['지출.내 돈', '받은 돈으로 낸 것'], quiet: true },
        { name: '돌려받을 돈', less: ['내가 낸 돈', '미리 받은 돈'] },
      ],
    },
    {
      title: '남길 말',
      fields: [{ name: '메모', type: 'long', max: 120, once: true, hint: '예: 4번 주차비는 영수증을 받지 못했습니다' }],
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
    say: { size: 13, bold: true, align: 'center' },
    slip: { size: 10, bold: true, pad: 0.5 },
  },

  pages: [
    {
      draw: [
        { text: '{회사 이름}', at: [LEFT, 11, 96, 6], look: 'small', size: 10, pad: 0.5 },
        { text: '{서류 종류|지출결의서}', at: [LEFT, 17, 96, 13], look: 'title', size: 27 },
        { text: '{쪽}', at: [LEFT, 30.5, 96, 5], look: 'small', pad: 0.5 },
        ...approvals,
        { at: [LEFT, 38.5, WIDTH, 0], line: DARK, thick: 0.7 },

        // 언제 누가 무엇에
        who([[12, '날짜', DAY, '부서', PART], [12, '제목', ['{제목}', 'name'], '이름', ['{이름}', 'name']]], OFFICE),
        who([[8, '날짜', DAY, '부서', PART], [8, '제목', ['{제목}', { bold: true }], '이름', ['{이름}', { bold: true }]], [8, '간 곳', '{간 곳}', '기간', '{떠난 날:M월 D일}{돌아온 날: ~ M월 D일}']], on(TITLES[2])),
        { table: [LEFT, 69], cols: [[20, 'label'], 110, [52, 'right']], rows: [[11, '금액', ['{합계:일금 한글원정|일금                                                            원정}', { size: 11.5, bold: true }], ['{합계:#원}', 'name', { size: 14 }]]] },

        // 지출
        { lines: '지출', at: [LEFT, 83], cols: lines, head: 8, row: 8.5, count: 12, end: '이하 여백' },
        { text: '지출이 다음 장에 이어집니다', at: [LEFT, 193.5, WIDTH, 5], look: 'small', align: 'right', pad: 0.5, when: { 이어짐: true } },
        { text: '영수증 {지출.영수증:#장}을 뒤에 붙였습니다', at: [LEFT, 193.5, 120, 5], look: 'small', pad: 0.5, when: { '지출.영수증': true } },

        // 돌려받을 돈
        { table: [LEFT, 201], cols: [[20, 'label'], 80], rows: [[17, '받을 계좌', '{받을 계좌}'], [17, '메모', '{메모}']] },
        {
          table: [LEFT + 100, 201],
          cols: [[34, 'label'], [48, 'right']],
          rows: [
            [8.5, '합계', ['{합계:#원}', { bold: true }]],
            [8.5, '회사 돈으로 낸 것', '{회사 돈으로 낸 것:#원}'],
            [8.5, '미리 받은 돈', '{미리 받은 돈:#원}'],
            [8.5, '돌려받을 돈', ['{돌려받을 돈:#원;돌려줄 돈 #원}', 'name']],
          ],
        },

        // 맺음말
        say('위와 같이 지출했으니 확인해 주시기 바랍니다.', [on(false), on(TITLES[0])]),
        say('위와 같이 쓴 경비를 청구합니다.', on(TITLES[1])),
        say('위와 같이 출장비를 정산합니다.', on(TITLES[2])),
        { text: '{날짜|                    년            월            일}', at: [LEFT, 250, WIDTH, 7], size: 11, align: 'center' },
        { text: '이름', at: [LEFT + 52, 260, 14, 10], look: 'small', size: 10, align: 'right' },
        { text: '{이름}', at: [LEFT + 66, 260, 52, 10], look: 'name', align: 'center' },
        { text: '(인)', at: [LEFT + 118, 260, 14, 10], look: 'small', size: 10, align: 'center', when: { 도장: false } },
        { image: '도장', at: [LEFT + 116, 256, 18, 18] },
        { text: 'too-liz.com에서 만든 서류입니다', at: [LEFT, 283, WIDTH, 5], size: 7, color: LINE, align: 'center', link: 'https://too-liz.com/phone/expense-report', when: { '맨 아랫줄': '보이기' } },
      ],
    },
    {
      again: '지출',
      draw: [...top('지출 (이어서)'), { lines: '지출', at: [LEFT, 23], cols: lines, head: 8, row: 8.5, count: 29, end: '이하 여백' }],
    },
    {
      again: '지출.영수증',
      draw: [...top('영수증'), { image: '지출.영수증', at: [LEFT, 24, WIDTH, 256], each: 4, text: '{#}. {쓴 날:M월 D일}  {쓴 곳}  {금액:#원}', head: 7, look: 'slip' }],
    },
  ],

  // 회사와 사람, 가게는 모두 지어냈다
  example: {
    '서류 종류': '지출결의서',
    '회사 이름': '예시설비',
    '부서': '현장 2팀',
    '이름': '김예시 과장',
    '받을 계좌': '예시은행 000-0000-0000 김예시',
    '도장': '김예시',
    '결재 칸': '담당·팀장·대표',
    '맨 아랫줄': '보이기',
    '날짜': '2026-12-22',
    '제목': '보기빌딩 현장 경비',
    '지출': [
      ['영수증', '쓴 곳', '금액', '쓴 날', '내용', '결제'],
      [[slips.oil], '보기주유소', 52000, '2026-12-15', '현장 오가는 기름값', '개인카드'],
      [[slips.tool], '예시공구', 38500, '2026-12-16', '드릴 날, 실리콘 3개', '개인카드'],
      [[slips.lunch], '보기식당', 27000, '2026-12-16', '작업자 점심 3명', '개인현금'],
      [[], '예시주차장', 6000, '2026-12-17', '현장 주차', '개인현금'],
      [[slips.parcel], '보기택배', 12000, '2026-12-18', '남은 자재 보냄', '회사카드'],
    ],
    '미리 받은 돈': 50000,
    '메모': '4번 주차비는 기계가 고장 나 영수증을 받지 못했습니다.',
  },
};
