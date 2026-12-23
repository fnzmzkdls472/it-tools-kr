// 필라테스 회원가입서. 직원이 회원권을 고르고, 나머지는 손님이 받아서 적고 서명한다. 가게와 이름, 전화, 금액은 모두 지어냈다.
import { signed } from './example-sign.js';

const [MAIN, WASH, LINE, SUB] = ['#5F4B66', '#F3EFF5', '#A99DB0', '#6B6470'];
const [LEFT, WIDTH] = [14, 182];
const CHILD = { 나이: '만 19세 미만' };
const YES = ['동의합니다', '동의하지 않습니다'];
const AGREED = { '몸 상태 동의': '동의합니다' };

// 이용 약속. 손님 화면과 종이에 같은 글이 나온다. 석 달 이상, 10만원 이상인 회원권의 계약서에 적을 것(방문판매 등에 관한 법률 제30조)이 들어 있다
// 보증보험에 들었는지는 필라테스, 요가, 헬스장이 가입 신청서에 꼭 적어야 한다(중요한 표시·광고사항 고시 제2025-9호 Ⅳ. 8. 나)
const RULES = [
  '예약한 수업은 시작하기 3시간 전까지 바꾸실 수 있습니다.',
  '다치거나 여행을 가실 때는 한 번, 30일까지 쉬실 수 있습니다. 쉰 날만큼 기간을 늘려 드립니다.',
  '전화나 메일로 알려 주시면 언제든지 그만두실 수 있습니다.',
  '그만두시면 실제로 내신 돈에서 이용하신 횟수만큼과 위약금 10%를 빼고, 3영업일 안에 돌려 드립니다.',
  '저희가 한 달 이상 쉬거나 문을 닫게 되면 14일 전까지 알려 드리고, 남은 만큼에 10%를 더해 돌려 드립니다.',
  '보증보험에 들었습니다. 보기보증보험, 2027년 12월 31일까지, 한 분에 300만원까지 보장합니다.',
  '불편한 것은 전화나 메일로 말씀해 주세요. 풀리지 않으면 1372 소비자상담센터에 물어보실 수 있습니다.',
];
// 개인정보: 받는 것, 쓰는 까닭, 가지고 있는 기간. 이름과 전화번호는 가입에 꼭 필요해서 동의를 묻지 않고 알리기만 한다
const INFOS = {
  '회원 관리': ['이름, 전화번호, 미성년자는 보호자의 이름과 전화번호', '수업 예약과 안내, 급할 때 연락', '회원권이 끝나고 1년까지'],
  '몸 상태': ['아프거나 조심할 곳', '몸에 맞게 가르치기', '회원권이 끝나고 1년까지'],
  '소식 문자': ['이름, 전화번호', '새 수업과 할인을 알리는 광고 문자 보내기', '그만 받겠다고 하실 때까지'],
};
function told(name, last) {
  const [what, why, until] = INFOS[name];
  return [`받는 것: ${what}`, `쓰는 까닭: ${why}`, `가지고 있는 기간: ${until}`, last];
}
function info(name, agree) {
  const [what, why, until] = INFOS[name];
  return [13.5, name, what, `${why}\n${until}`, agree];
}
function boxes(name) {
  return `{${name}=${YES[0]}:■□} 동의함\n{${name}=${YES[1]}:■□} 동의하지 않음`;
}
function title(text, top) {
  return { text, at: [LEFT, top, 80, 6], look: 'part' };
}

export default {
  name: '필라테스 회원가입서',
  v: 1,
  size: 'A4',
  title: '회원가입서',
  file: '{가입한 날:YYYY-MM-DD} 회원가입서 {이름}',
  list: ['{가입한 날:M월 D일}', '{이름}', '{금액:#원}'],
  send: 'PDF',

  me: [
    { name: '상호', type: 'text', max: 20, must: true, start: '보기 필라테스' },
    { name: '대표자', type: 'text', max: 12, start: '박보기' },
    { name: '가게 전화', type: 'phone', start: '02-123-4567' },
    { name: '가게 주소', type: 'text', max: 40, start: '서울시 보기구 보기로 12, 3층' },
    { name: '가게 메일', type: 'text', max: 40, start: 'hello@example.com' },
  ],

  ask: [
    {
      title: '회원권',
      fields: [
        { name: '회원권', type: 'pick', options: ['1:1 레슨', '소그룹 레슨'], start: '소그룹 레슨', must: true },
        { name: '1회 값', type: 'money', must: true },
        { name: '횟수', type: 'number', must: true },
        { name: '금액', times: ['1회 값', '횟수'] },
        { name: '결제', type: 'pick', options: ['카드', '현금', '이체'], once: true },
        { name: '시작하는 날', type: 'date', start: 'today', must: true },
        { name: '끝나는 날', type: 'date', start: '4달 뒤', must: true },
        { name: '가입한 날', type: 'date', start: 'today', must: true },
        { name: '담당', type: 'text', max: 10, start: 'last' },
      ],
    },
    {
      title: '회원',
      guest: true,
      say: told('회원 관리', '수업에 꼭 필요한 것이라 동의를 따로 묻지 않습니다.'),
      fields: [
        { name: '이름', type: 'text', max: 20, must: true },
        { name: '전화', type: 'phone', must: true },
        { name: '나이', type: 'pick', options: ['만 19세 이상', '만 19세 미만'], must: true },
        { name: '보호자 이름', type: 'text', max: 20, must: true, when: CHILD },
        { name: '보호자 전화', type: 'phone', must: true, when: CHILD },
        { name: '알고 오신 길', type: 'pick', options: ['검색', '인스타그램', '소개', '간판'] },
      ],
    },
    {
      title: '몸 상태',
      guest: true,
      say: told('몸 상태', '동의하지 않으셔도 됩니다. 그러면 적지 않고, 수업 때 강사에게 말로 알려 주시면 됩니다.'),
      fields: [
        { name: '몸 상태 동의', label: '몸 상태를 적는 데 동의하시나요?', type: 'pick', options: YES, must: true },
        { name: '조심할 곳', type: 'many', options: ['허리', '목', '어깨', '무릎', '손목', '없음'], must: true, when: AGREED },
        { name: '자세히', type: 'long', max: 80, hint: '예: 작년 봄에 허리를 다쳤습니다', when: AGREED },
      ],
    },
    {
      title: '이용 약속',
      guest: true,
      say: ['{회원권} {횟수:#회}, 모두 {금액:#원}입니다. {시작하는 날:YYYY년 M월 D일}부터 {끝나는 날:YYYY년 M월 D일}까지 쓰실 수 있습니다.', ...RULES],
      fields: [{ name: '약속 확인', label: '위의 약속을 읽으셨나요?', type: 'pick', options: ['네, 읽었습니다'], must: true }],
    },
    {
      title: '소식 문자',
      guest: true,
      say: told('소식 문자', '받지 않으셔도 수업을 들으시는 데 아무 차이가 없습니다.'),
      fields: [{ name: '문자 동의', label: '광고 문자를 받는 데 동의하시나요?', type: 'pick', options: YES, must: true }],
    },
    {
      title: '서명',
      guest: true,
      fields: [
        { name: '회원 서명', type: 'sign', must: true, say: '위 내용을 읽고 가입합니다.', when: { 나이: '만 19세 이상' } },
        { name: '보호자 서명', type: 'sign', must: true, say: '위 내용을 읽고, {이름} 님이 가입하는 데 동의합니다.', when: CHILD },
      ],
    },
  ],

  styles: {
    text: { pad: 2.4, color: '#1F1B22' },
    cell: { line: LINE, thick: 0.2, size: 10.5 },
    label: { fill: WASH, color: MAIN, size: 9.8, bold: true, align: 'center' },
    part: { size: 11.5, bold: true, color: MAIN, pad: 0.4 },
    small: { size: 9, lead: 1.45 },
    top: { fill: MAIN, color: '#FFFFFF', size: 9.5, bold: true, align: 'center' },
  },

  pages: [{
    draw: [
      // 가게와 제목
      { text: '{상호}', at: [LEFT, 12, 90, 8.5], size: 16, bold: true, color: MAIN, pad: 0.4 },
      { text: '대표 {대표자}   {가게 전화}   {가게 메일}', at: [LEFT, 19.4, 110, 4.2], size: 8.8, color: SUB, pad: 0.4 },
      { text: '{가게 주소}', at: [LEFT, 23.4, 110, 4.2], size: 8.8, color: SUB, pad: 0.4 },
      { text: '회원가입서', at: [LEFT + 80, 12, WIDTH - 80, 13.5], size: 25, bold: true, color: MAIN, align: 'right', pad: 0.4 },
      { at: [LEFT, 28, WIDTH, 0], line: MAIN, thick: 0.8 },

      title('회원', 31.5),
      {
        table: [LEFT, 38],
        cols: [[25, 'label'], 63, [25, 'label'], 69],
        rows: [
          [9.5, '이름', ['{이름}', { size: 12.5, bold: true }], '전화', ['{전화}', { size: 12 }]],
          [9, '나이', '{나이:□}', '알고 오신 길', ['{알고 오신 길:□}', { size: 9.6 }]],
          [9, '보호자', '{보호자 이름}', '보호자 전화', '{보호자 전화}'],
        ],
      },

      title('회원권', 69),
      {
        table: [LEFT, 75.5],
        cols: [[25, 'label'], 63, [25, 'label'], 69],
        rows: [
          [9, '종류', '{회원권:□}', '결제', '{결제:□}'],
          [9, '1회 값', '{1회 값:#원}', '횟수', '{횟수:#회}'],
          [11, '금액', ['{금액:#원}', { size: 14, bold: true }], '담당', '{담당}'],
          [9, '쓰는 기간', ['{시작하는 날:YYYY년 M월 D일|          년       월       일}부터   {끝나는 날:YYYY년 M월 D일|          년       월       일}까지', { span: 3 }]],
        ],
      },

      title('몸 상태', 117),
      {
        table: [LEFT, 123.5],
        cols: [[25, 'label'], 157],
        rows: [
          [9, '조심할 곳', '{조심할 곳:□}'],
          [12, '자세히', '{자세히}'],
        ],
      },

      title('이용 약속', 148),
      { text: RULES.map((line, i) => `${i + 1}. ${line}`).join('\n'), at: [LEFT, 154, WIDTH, 33], look: 'small', size: 9.6, lead: 1.36, pad: 0.4, valign: 'top' },
      { text: '{약속 확인=네, 읽었습니다:■□} 읽었습니다', at: [LEFT + 100, 148, WIDTH - 100, 6], size: 9.8, align: 'right', pad: 0.4 },

      title('개인정보', 189),
      {
        table: [LEFT, 195.5],
        cols: [[25, 'label'], [58, 'small'], [62, 'small'], [37, 'small']],
        rows: [
          [6.5, ['무엇에', 'top'], ['받는 것', 'top'], ['쓰는 까닭과 기간', 'top'], ['동의', 'top']],
          info('회원 관리', '수업에 꼭 필요해서\n동의 없이 받습니다'),
          info('몸 상태', boxes('몸 상태 동의')),
          info('소식 문자', boxes('문자 동의')),
        ],
      },
      { text: '몸 상태와 소식 문자는 동의하지 않으셔도 가입하실 수 있습니다.', at: [LEFT, 242.8, WIDTH, 5], size: 8.8, color: SUB, pad: 0.4 },

      { text: '위 내용을 읽고 가입합니다.   {가입한 날:YYYY년 M월 D일|            년        월        일}', at: [LEFT, 250.5, WIDTH, 8], size: 12, bold: true, align: 'center' },
      {
        table: [LEFT, 260.5],
        cols: [[25, 'label'], 66, [25, 'label'], 66],
        rows: [[18, '회원 서명', '', '보호자 서명', '']],
      },
      { text: '{이름}', at: [LEFT + 25, 260.5, 22, 18], size: 10.5 },
      { text: '{보호자 이름}', at: [LEFT + 116, 260.5, 22, 18], size: 10.5 },
      { image: '회원 서명', at: [LEFT + 47, 261.5, 42, 16] },
      { image: '보호자 서명', at: [LEFT + 138, 261.5, 42, 16] },

      { text: '예시 종이입니다. 가게와 이름, 전화, 금액은 지어냈습니다.', at: [LEFT, 282, WIDTH, 5], size: 8.2, color: SUB, align: 'right', pad: 0.4 },
    ],
  }],

  example: {
    '상호': '보기 필라테스',
    '대표자': '박보기',
    '가게 전화': '02-123-4567',
    '가게 주소': '서울시 보기구 보기로 12, 3층',
    '가게 메일': 'hello@example.com',
    '회원권': '소그룹 레슨',
    '1회 값': 22000,
    '횟수': 30,
    '결제': '카드',
    '시작하는 날': '2027-01-04',
    '끝나는 날': '2027-05-03',
    '가입한 날': '2027-01-02',
    '담당': '김보기',
    '이름': '이보기',
    '전화': '010-0000-0000',
    '나이': '만 19세 이상',
    '알고 오신 길': '소개',
    '몸 상태 동의': '동의합니다',
    '조심할 곳': ['허리', '무릎'],
    '자세히': '오래 앉아 있으면 허리가 아픕니다. 무릎은 계단을 내려갈 때 조금 아픕니다.',
    '약속 확인': '네, 읽었습니다',
    '문자 동의': '동의하지 않습니다',
    '회원 서명': signed('2027-01-02T10:40'),
  },
};
