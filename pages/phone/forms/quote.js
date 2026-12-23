// 견적서와 거래명세서. '서류' 를 고르는 대로 제목과 적는 칸이 바뀌고, 적은 품목은 그대로 남는다.
// 종이의 위에는 받는 곳과 합계와 유효 기간을 크게, 가운데는 품목을, 아래 왼쪽에는 조건과 계좌를, 오른쪽에는 계산을 둔다.
const [INK, SUB, LINE, SOFT, PALE, DARK] = ['#1F2933', '#52606D', '#C5CDD5', '#DDE3E9', '#EEF1F4', '#1F3F66'];
const [LEFT, WIDTH] = [14, 182];

const QUOTE = { 서류: '견적서' };
const BILL = { 서류: '거래명세서' };
const FILLED = { 서류: true };
const EMPTY = { 서류: false }; // 빈 종이. 적는 화면에서는 서류가 늘 골라져 있다
const TAXED = { '부가세 방식': ['별도', '포함'] };
const NO_TAX = { '부가세 방식': '없음' };
const ONLY_FREE = { '품목.줄 부가세': false, '품목.면세 금액': true }; // 적은 품목이 모두 면세
const MIXED = { '품목.줄 부가세': true, '품목.면세 금액': true };
const OWED = [{ ...BILL, '이전 잔액': true }, { ...BILL, '이번 입금': true }];

// 두 조건이 모두 맞을 때. 조건은 { 칸: 값 } 이거나 그 목록이다. 같은 칸을 다르게 말하는 짝은 뺀다
function both(a, b) {
  return [a].flat().flatMap(x => [b].flat()
    .filter(y => Object.keys(y).every(key => !(key in x) || x[key] === y[key]))
    .map(y => ({ ...x, ...y })));
}

// ---- 계산. 엑셀 견적서처럼 줄마다 나누고 원 미만은 반올림해서 더한다. 화면에는 나온 것만 보인다
function split(from, prefix, more) {
  return Object.entries({ 공급가액: 'supply', 부가세: 'tax', 합계: 'total' })
    .map(([name, op]) => ({ name: prefix + name, [op]: from, vat: '부가세 방식', won: '반올림', quiet: true, ...more[name] }));
}

const FREE = { free: { 과세: '면세' } };
const items = [
  { name: '품명', type: 'text', max: 40, must: true, hint: '예: 벽지, 도배 인건비' },
  { name: '단가', type: 'money', must: true },
  { name: '수량', type: 'number', must: true, start: 1, minus: '반품', hint: '소수도 됩니다. 예: 1.5' },
  { name: '단위', type: 'text', max: 5, hint: '예: 롤, 명, 평, 식' },
  { name: '규격', type: 'text', max: 20, hint: '예: 실크, 20평' },
  { name: '과세', label: '부가세', type: 'pick', options: ['과세', '면세'], start: '과세', must: true, when: [{ ...TAXED, '면세 품목': true }, { ...TAXED, 과세: '면세' }] }, // 면세 품목을 꺼도, 전에 적은 서류의 금액은 그대로여야 한다
  { name: '금액', times: ['수량', '단가'] },
  { name: '면세 금액', add: ['금액'], quiet: true, when: { 과세: '면세' } },
  ...split('금액', '줄 ', { 공급가액: FREE, 부가세: { when: { ...TAXED, '면세 금액': false } }, 합계: FREE }),
];
const CUT_FREE = [{ '할인 과세': '면세' }, ONLY_FREE]; // 면세 품목을 깎아 주면 부가세는 그대로다
const cut = split('할인', '할인 ', { 공급가액: { free: CUT_FREE }, 부가세: { free: CUT_FREE }, 합계: { free: CUT_FREE } });

// ---- 종이에 줄을 놓는 법
// 적은 줄만 위로 붙여 놓는다. 줄은 { need: 하나라도 적혀 있어야 하는 칸들, h: 높이, draw: 위에서부터의 자리를 받아 그릴 것을 주는 함수 }
// 틀은 빈 줄을 당겨 주지 않아서, 위의 줄이 빠지는 경우마다 하나씩 만들어 두고 when 으로 가른다
const blank = names => Object.fromEntries(names.map(name => [name, false]));
function stack(top, rows, when) {
  let spots = new Map([[top, [when]]]); // 다음 줄이 놓일 수 있는 자리마다, 거기에 놓이는 조건들
  return rows.flatMap(({ need = [], h, draw }) => {
    const written = need.length ? need.map((name, i) => ({ ...blank(need.slice(0, i)), [name]: true })) : {};
    const next = new Map();
    const move = (y, whens) => next.set(y, [...(next.get(y) ?? []), ...whens]);
    const out = [...spots].flatMap(([y, whens]) => {
      const here = both(whens, written);
      move(y + h, here);
      if (need.length) {
        move(y, both(whens, blank(need)));
      }
      return draw(y).map(el => ({ ...el, when: both(here, el.when ?? {}) })).filter(el => el.when.length);
    });
    spots = next;
    return out;
  });
}
// 빈 종이에는 손으로 적을 수 있게 모든 줄을 놓는다
const all = (top, rows, when = EMPTY) => stack(top, rows.map(({ h, draw }) => ({ h, draw })), when);

// 이름표와 값으로 된 한 줄짜리 표
const line = (x, y, h, cols, ...cells) => ({ table: [x, y], cols, rows: [[h, ...cells]] });

// ---- 받는 곳과 보내는 곳
const PARTIES = 34.5;
function note(name, value, look) {
  return {
    h: 7.5,
    draw: y => [
      { text: name, at: [LEFT, y, 18, 7.5], look: 'small', size: 9.5 },
      { text: value, at: [LEFT + 16, y, 72, 7.5], ...look },
    ],
  };
}

function about(day, words) {
  return [
    { need: ['건명'], ...note('건명', '{건명}', { size: 11.5, bold: true, lead: 1.15 }) },
    note(day, '{날짜:YYYY년 M월 D일 (W)|              년        월        일}'),
    { need: ['번호'], ...note('번호', '{번호}') },
    { h: 7, draw: y => [{ text: words, at: [LEFT, y, 88, 7], size: 10.5, pad: 0.5 }] },
  ];
}

const RIGHT = LEFT + 96;
const ours = (h, name) => ({ need: [name], h, draw: y => [line(RIGHT, y, h, [[18, 'label'], 68], name, [`{${name}}`, { lead: 1.15 }])] });
// 끝에 도장 자리를 비워 둔 줄
const sealed = (h, name, look = []) => ({ h, draw: y => [line(RIGHT, y, h, [[18, 'label'], 50, 18], name, [`{${name}}`, { sides: 'tbl' }, look].flat(), ['', { sides: 'tbr' }])] });
const us = [
  sealed(8, '상호', ['name', { lead: 1.1 }]),
  { need: ['대표자'], ...sealed(7, '대표자') },
  ours(7, '등록번호'),
  ours(7, '업태, 종목'),
  ours(8, '주소'),
  ours(7, '전화'),
];
function seal(y, when) {
  return [
    { text: '(인)', at: [RIGHT + 69, y, 16, 7], look: 'small', align: 'center', when: both(when, { 도장: false }) },
    { image: '도장', at: [RIGHT + 69, y - 4.5, 16, 16], when },
  ];
}

// ---- 합계와, 그 옆의 유효 기간(견적서)이나 내실 금액(거래명세서). 카카오톡의 작은 그림에서도 읽히게 크게 쓴다
const HERO = 82;
const TAX_IN = [{ 부가세: true }, { ...EMPTY, ...TAXED }];
const TAX_OUT = [{ ...FILLED, 부가세: false }, { ...EMPTY, ...NO_TAX }];
function total(w, when) {
  return [
    { at: [LEFT, HERO, 24, 24], fill: DARK, when },
    { text: '합계', at: [LEFT, HERO + 5, 24, 9], look: 'band', size: 15, when },
    { text: '부가세 포함', at: [LEFT, HERO + 13.5, 24, 5], look: 'band', size: 8.5, bold: false, when: both(when, TAX_IN) },
    { text: '부가세 없음', at: [LEFT, HERO + 13.5, 24, 5], look: 'band', size: 8.5, bold: false, when: both(when, TAX_OUT) },
    { at: [LEFT, HERO, w, 24], line: DARK, thick: 0.4, when },
    { text: '{합계:#원|원}', at: [LEFT + 24, HERO + 2, w - 24, 13], size: 28, bold: true, color: DARK, align: 'right', pad: 4, when },
    { text: '{합계:일금 한글원정|일금                                                  원정}', at: [LEFT + 24, HERO + 15, w - 24, 7], size: 11, align: 'right', pad: 4, when },
  ];
}

function beside(name, value, when, size = 16.5) {
  return [
    { at: [LEFT + 122, HERO, 60, 24], fill: PALE, when },
    { text: name, at: [LEFT + 122, HERO + 2.5, 60, 6], size: 10, bold: true, color: SUB, align: 'center', when },
    { text: value, at: [LEFT + 122, HERO + 8.5, 60, 12], size, bold: true, align: 'center', when },
  ];
}

// ---- 품목. 견적서에는 금액 하나만, 거래명세서에는 줄마다 부가세까지 적는다
const free = [...' (면세)'].map(letter => `{과세=면세:${letter}}`).join(''); // 고른 말의 표시는 한 글자씩만 적을 수 있다
const columns = (w, ...money) => [[w, '품목', `{품명}${free}`, 'item'], [28, '규격', '{규격}', { lead: 1.15 }], [20, '수량', '{수량}{단위}', 'right'], [24, '단가', '{단가}', 'right'], ...money];
const simple = name => columns(74, [36, name, '{금액}', 'right']);
function table(top, count) {
  return [
    [simple('금액 (부가세 {부가세 방식})'), { ...QUOTE, 부가세: true }],
    [simple('금액'), { ...FILLED, 부가세: false }],
    [columns(58, [28, '공급가액', '{줄 공급가액}', 'right'], [24, '부가세', '{줄 부가세}', 'right']), { ...BILL, '부가세 방식': '별도', '부가세': true }],
    [columns(52, [34, '금액 (부가세 포함)', '{줄 합계}', 'right'], [24, '그중 부가세', '{줄 부가세}', 'right']), { ...BILL, '부가세 방식': '포함', '부가세': true }],
    [simple('금액'), EMPTY],
  ].flatMap(([cols, when]) => [
    { at: [LEFT, top, WIDTH, 8], fill: DARK, when },
    { table: [LEFT, top], cols: cols.map(([w]) => w), rows: [[8, ...cols.map(([, name,, side]) => [name, side, 'head'])]], when }, // 틀의 머리글은 모두 가운데로 가서 따로 그린다
    { lines: '품목', at: [LEFT, top + 8], cols, row: 8, count, end: '이하 여백', look: when === EMPTY ? 'cell' : 'light', when },
  ]);
}

// ---- 아래 왼쪽: 조건과 계좌와 메모. 거래명세서에는 받은 사람의 서명
const FOOT = 219;
const words = (h, name, look) => ({ need: [name], h, draw: y => [line(LEFT, y, h, [[24, 'label'], 90], name, [`{${name}}`, look ?? {}])] });
const terms = [
  {
    need: ['계약금', '돈을 받는 날'],
    h: 10,
    draw: y => [
      ['계약할 때 {계약금:#원}, {돈을 받는 날|나머지} {잔금:#원}', { 계약금: true }],
      ['{돈을 받는 날|계약할 때                       원,  끝난 날                       원}', { 계약금: false }],
    ].map(([value, when]) => ({ ...line(LEFT, y, 10, [[24, 'label'], 90], '돈을 받는 날', [value, { bold: true }]), when })),
  },
  words(10, '따로 받는 비용'),
];
const account = [words(10, '입금 계좌', { bold: true, size: 11 }), words(22, '메모')];
const receipt = {
  h: 29,
  draw: y => [
    line(LEFT, y, 23, [[24, 'label'], 90], '받은 사람', ''),
    { text: '위와 같이 받았습니다.', at: [LEFT + 24, y + 1, 50, 6] },
    { text: '{받은 사람 서명:YYYY년 M월 D일|            년        월        일}', at: [LEFT + 64, y + 1, 50, 6], look: 'small', align: 'right', pad: 2 },
    { text: '{받은 사람}', at: [LEFT + 24, y + 8, 38, 13], look: 'name' },
    { text: '(서명)', at: [LEFT + 62, y + 8, 52, 13], look: 'small', align: 'right', pad: 2, when: { '받은 사람 서명': false } },
    { image: '받은 사람 서명', at: [LEFT + 62, y + 7, 50, 15] },
    { text: '이 거래명세서는 세금계산서를 대신하지 않습니다.', at: [LEFT, y + 24, 114, 5], look: 'small' },
  ],
};

// ---- 아래 오른쪽: 계산
const number = (name, value, ...look) => ({ need: [name], h: 7, draw: y => [line(LEFT + 118, y, 7, [[24, 'label'], [40, 'right']], name, [value ?? `{${name}:#원}`, ...look])] });
const sums = [
  { ...number('품목 합계', '{품목.금액:#원}'), need: ['할인'] },
  number('할인', '{할인:-#원}'),
  number('공급가액'),
  number('그중 면세'),
  number('부가세'),
  { h: 9, draw: y => [line(LEFT + 118, y, 9, [[24, 'band'], [40, 'right', 'name']], '합계', '{합계:#원}')] },
  number('이전 잔액'),
  number('이번 입금', '{이번 입금:-#원}'),
  number('내실 금액', '{내실 금액:#원;더 내신 돈 #원}', { bold: true, size: 11.5 }),
];
const blankSums = sums.filter(({ need = [] }) => !need.length || ['공급가액', '부가세'].includes(need[0]));

export default {
  name: '견적서',
  v: 1,
  size: 'A4',
  kind: '서류',
  title: '{서류}',
  file: '{날짜:YYYY-MM-DD} {서류|견적서} {받는 곳}',
  list: ['{날짜:M월 D일} {서류} {건명}', '{받는 곳}', '{합계:#원}'],

  me: [
    { name: '상호', type: 'text', max: 30, must: true },
    { name: '대표자', type: 'text', max: 20 },
    { name: '등록번호', type: 'bizno', hint: '사업자등록번호' },
    { name: '업태, 종목', type: 'text', max: 40, hint: '예: 건설업, 실내 인테리어' },
    { name: '주소', type: 'text', max: 50 },
    { name: '전화', type: 'phone' },
    { name: '입금 계좌', type: 'text', max: 60, hint: '은행, 계좌번호, 예금주' },
    { name: '로고', type: 'image' },
    { name: '도장', type: 'seal' },
    { name: '부가세 방식', type: 'pick', options: ['별도', '포함', '없음'], start: '별도', must: true, hint: '별도는 적은 금액에 10%를 더하고, 포함은 적은 금액에서 나눕니다' },
    // 고르기(pick)로 하면 새 서류부터 바뀌어서, 이미 적던 서류에는 켤 길이 없다
    { name: '면세 품목', type: 'many', options: ['함께 팝니다'], hint: '식자재처럼 부가세 없는 물건도 팔 때 누르세요. 품목마다 과세와 면세를 고릅니다' },
    { name: '맨 아랫줄', type: 'pick', options: ['보이기', '숨기기'], start: '보이기', hint: 'too-liz.com에서 만들었다는 작은 글. PDF에서 누르면 too-liz.com이 열립니다' },
  ],

  ask: [
    {
      title: '서류와 받는 곳',
      fields: [
        { name: '서류', type: 'pick', options: ['견적서', '거래명세서'], start: '견적서', must: true },
        { name: '받는 곳', type: 'text', max: 30, must: true, hint: '이름 뒤에 \'귀하\'가 저절로 붙습니다' },
        { name: '건명', type: 'text', max: 30, hint: '무슨 일인지. 예: 사무실 도배' },
      ],
    },
    {
      title: '품목과 금액',
      fields: [
        { name: '품목', type: 'rows', must: true, cols: items },
        { name: '할인', type: 'money', when: { 품목: true }, hint: '깎아 줄 금액. 부가세도 맞춰집니다' },
        { name: '할인 과세', label: '깎는 품목', type: 'pick', options: ['과세', '면세'], start: '과세', must: true, when: { ...MIXED, 할인: true } },
        ...cut,
        { name: '면세 할인', add: ['할인'], quiet: true, when: CUT_FREE },
        { name: '그중 면세', less: ['품목.면세 금액', '면세 할인'], quiet: true, when: MIXED },
        { name: '공급가액', less: ['품목.줄 공급가액', '할인 공급가액'], when: { '품목.줄 부가세': true } },
        { name: '부가세', less: ['품목.줄 부가세', '할인 부가세'], when: { '품목.줄 부가세': true } },
        { name: '합계', less: ['품목.줄 합계', '할인 합계'], when: { 품목: true } },
      ],
    },
    {
      title: '조건',
      fields: [
        { name: '유효 기간', type: 'date', start: '14일 뒤', when: QUOTE, hint: '이 값으로 해 드리는 마지막 날' },
        { name: '계약금', type: 'money', when: QUOTE, hint: '계약할 때 먼저 받는 돈' },
        { name: '잔금', less: ['합계', '계약금'], when: { ...QUOTE, 계약금: true } },
        { name: '돈을 받는 날', type: 'text', max: 40, start: 'last', when: QUOTE, hint: '예: 일이 끝난 날' },
        { name: '따로 받는 비용', type: 'text', max: 60, start: 'last', when: QUOTE, hint: '예: 폐기물 처리비, 주차비' },
      ],
    },
    {
      title: '받을 돈',
      fields: [
        { name: '이전 잔액', type: 'money', once: true, when: BILL, hint: '전에 못 받은 돈이 있을 때만' },
        { name: '이번 입금', type: 'money', once: true, when: BILL, hint: '계약금처럼 벌써 받은 돈' },
        { name: '모두 더하면', add: ['이전 잔액', '합계'], quiet: true, when: OWED },
        { name: '내실 금액', less: ['모두 더하면', '이번 입금'], when: OWED },
      ],
    },
    {
      title: '날짜와 메모',
      fields: [
        { name: '날짜', type: 'date', start: 'today', must: true },
        { name: '번호', type: 'serial', max: 16, start: `${new Date().getFullYear()}-001`, hint: '다음 서류부터 1씩 커집니다. 해가 바뀌면 고쳐 적으세요' },
        { name: '메모', type: 'long', max: 200, once: true, hint: '예: 1월 20일에 일합니다' },
      ],
    },
    {
      title: '받은 사람',
      fields: [
        { name: '받은 사람', label: '이름', type: 'text', max: 20, once: true, when: BILL },
        { name: '받은 사람 서명', label: '서명', type: 'sign', when: BILL, say: '위와 같이 받았습니다.', hint: '누가 서명했는지는 확인해 주지 않습니다' },
      ],
    },
  ],

  styles: {
    text: { color: INK },
    cell: { line: LINE },
    light: { line: SOFT, sides: 'b' },
    head: { color: '#FFFFFF', size: 10, bold: true, line: '' },
    label: { fill: PALE, color: SUB, size: 9, bold: true, align: 'center' },
    band: { fill: DARK, color: '#FFFFFF', size: 10, bold: true, align: 'center' },
    title: { bold: true, color: DARK, pad: 0.5 },
    right: { align: 'right' },
    end: { align: 'left' },
    item: { size: 11, lead: 1.15 },
    name: { size: 12.5, bold: true },
    small: { size: 8.5, color: SUB, pad: 0.5 },
  },

  pages: [
    {
      draw: [
        { image: '로고', at: [LEFT, 12, 40, 14], align: 'left' },
        { text: '견적서', at: [LEFT + 46, 12, 90, 14], look: 'title', size: 26, align: 'spread', pad: 24, when: [QUOTE, EMPTY] },
        { text: '거래명세서', at: [LEFT + 46, 12, 90, 14], look: 'title', size: 26, align: 'spread', pad: 10, when: BILL },
        { text: '{쪽}', at: [LEFT + 142, 20, 40, 7], look: 'small', align: 'right' },
        { at: [LEFT, 29, WIDTH, 0], line: DARK, thick: 0.7 },

        { text: '{받는 곳|                                    } 귀하', at: [LEFT, 32.5, 88, 13], size: 18, bold: true, lead: 1.2, pad: 0.5 },
        { at: [LEFT, 46, 88, 0], line: DARK, thick: 0.4 },
        ...stack(47, about('견적한 날', '아래와 같이 견적합니다.'), QUOTE),
        ...stack(47, about('거래한 날', '아래와 같이 거래했습니다.'), BILL),
        ...all(47, about('견적한 날', '아래와 같이 견적합니다.')),

        ...stack(PARTIES, us, FILLED),
        ...all(PARTIES, us),
        ...seal(PARTIES + 8, [EMPTY, { ...FILLED, 대표자: true }]),
        ...seal(PARTIES + 0.5, { ...FILLED, 대표자: false }),

        ...total(118, [EMPTY, { '유효 기간': true }, { '내실 금액': true }]),
        ...total(WIDTH, { ...FILLED, '유효 기간': false, '내실 금액': false }),
        ...beside('유효 기간', '{유효 기간:YYYY년 M월 D일까지}', { '유효 기간': true }),
        ...beside('유효 기간', '              년         월         일까지', EMPTY, 12),
        ...beside('내실 금액', '{내실 금액:#원;더 내신 돈 #원}', { '내실 금액': true }),

        ...table(110, 12),
        { at: [LEFT, 214, WIDTH, 0], line: DARK, thick: 0.4 },
        { text: '품목이 다음 장에 이어집니다', at: [LEFT, 214.4, WIDTH, 4.4], look: 'small', align: 'right', when: { 이어짐: true } },

        ...stack(FOOT, [...terms, ...account], QUOTE),
        ...stack(FOOT, [...account, receipt], BILL),
        ...all(FOOT, [...terms, ...account]),
        ...stack(FOOT, sums, FILLED),
        ...all(FOOT, blankSums, { ...EMPTY, ...TAXED }),
        ...all(FOOT, blankSums.slice(2), { ...EMPTY, ...NO_TAX }),
        { text: 'too-liz.com에서 만든 {서류|견적서}입니다', at: [LEFT, 285, WIDTH, 5], size: 7, color: '#9AA5B1', align: 'center', link: 'https://too-liz.com/phone/quote', when: { '맨 아랫줄': '보이기' } },
      ],
    },
    {
      again: '품목',
      draw: [
        { text: '{서류|견적서} (이어서)', at: [LEFT, 13, 80, 8], look: 'title', size: 14 },
        { text: '{받는 곳}  {날짜}    {쪽}', at: [LEFT + 80, 13, 102, 8], look: 'small', align: 'right' },
        ...table(23, 31),
        { at: [LEFT, 279, WIDTH, 0], line: DARK, thick: 0.4 },
      ],
    },
  ],

  // 안내 글 '견적서 쓰는 법' 의 사무실 도배와 같은 내용
  example: {
    '상호': '예시인테리어',
    '대표자': '김예시',
    '등록번호': '000-00-00000',
    '업태, 종목': '건설업, 실내 인테리어',
    '주소': '예시시 보기동 1-2',
    '전화': '010-0000-0000',
    '입금 계좌': '예시은행 000-000000-00-000 김예시',
    '도장': '김예시',
    '부가세 방식': '별도',
    '맨 아랫줄': '보이기',
    '서류': '견적서',
    '받는 곳': '보기카페',
    '건명': '사무실 도배',
    '품목': [
      ['품명', '규격', '수량', '단위', '단가'],
      ['벽지', '실크', 10, '롤', 40000],
      ['도배 인건비', '', 2, '명', 225000],
      ['기존 벽지 제거', '', 1, '식', 150000],
    ],
    '유효 기간': '2027-01-15',
    '계약금': 300000,
    '돈을 받는 날': '일이 끝난 날',
    '따로 받는 비용': '폐기물 처리비',
    '날짜': '2026-12-22',
    '번호': '2026-012',
    '메모': '가구는 저희가 옮깁니다. 일하는 날 주차할 자리를 하나 마련해 주세요.',
  },
};
