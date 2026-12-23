// 휴대폰에서 바로 쓰는 서류. 다 만들고 확인한 것만 적는다.
// 여기에 적으면 첫 화면, 메뉴, 엑셀 쪽의 안내, 없는 쪽 안내, 사이트맵에 함께 나온다.
// { path, name, line, input, output, excel: 같은 일을 하는 엑셀의 key(없으면 뺀다), page: 쪽을 만드는 함수 }
// page 는 () => import('./phone/이름.mjs').then(m => m.page()) 처럼 그때 불러온다. 위에서 import 하면 lib.mjs 와 서로 물려 멈춘다.
export const PHONES = [
  {
    path: '/phone/monthly-statement',
    name: '월말 거래명세서',
    line: '납품할 때마다 적어 두면, 월말에 거래처별로 모아 그림이나 PDF로 보냅니다.',
    input: '거래처, 품목, 수량, 단가',
    output: '거래처별 명세서, 받을 돈',
    excel: 'statement',
    page: () => import('./phone/build.mjs').then(m => m.statementPage()),
  },
  {
    path: '/phone/quote',
    name: '견적서',
    line: '품목과 단가만 적어 견적서를 보내고, 일이 정해지면 거래명세서로 바꿉니다.',
    input: '받는 곳, 품목, 수량, 단가',
    output: '견적서, 거래명세서',
    excel: 'quote',
    page: () => import('./phone/build.mjs').then(m => m.quotePage()),
  },
  {
    path: '/phone/work-report',
    name: '작업확인서',
    line: '작업 내용과 전후 사진을 넣고 고객 서명을 받아 바로 보냅니다.',
    input: '한 일, 사진, 고객 서명',
    output: '작업확인서 그림과 PDF',
    page: () => import('./phone/build.mjs').then(m => m.reportPage()),
  },
  {
    path: '/phone/delivery-receipt',
    name: '납품확인서와 인수증',
    line: '내려놓은 물건과 받은 상태를 적고, 받은 분의 서명을 받아 바로 보냅니다.',
    input: '받는 곳, 물건, 사진, 서명',
    output: '납품확인서 그림과 PDF',
    page: () => import('./phone/build.mjs').then(m => m.receiptPage()),
  },
  {
    path: '/phone/expense-report',
    name: '지출결의서',
    line: '영수증을 찍고 금액을 적으면 지출결의서와 영수증이 PDF 한 벌로 나옵니다.',
    input: '영수증 사진, 쓴 곳, 금액',
    output: '지출결의서, 영수증 모음',
    page: () => import('./phone/build.mjs').then(m => m.expensePage()),
  },
  {
    path: '/phone/staff-schedule',
    name: '근무표',
    line: '이름과 시간만 정하고 칸을 눌러 채웁니다. 이번 주 알바 근무표를 단체방에 보냅니다.',
    input: '이름, 근무 시간',
    output: '주간 근무표, 사람마다 시간',
    excel: 'schedule',
    page: () => import('./phone/build.mjs').then(m => m.schedulePage()),
  },
  {
    path: '/phone/order-form',
    name: '예약 주문서',
    line: '떡집, 케이크, 꽃집 주문을 찾는 날 순서로 모으고, 손님에게 확인 그림을 보냅니다.',
    input: '찾는 날, 품목, 손님, 받은 돈',
    output: '주문 확인, 그날 만들 것',
    page: () => import('./phone/build.mjs').then(m => m.orderPage()),
  },
  {
    path: '/phone/closing-report',
    name: '마감 정산표',
    line: '가게를 닫을 때 금고의 돈을 세고, 매출과 맞는지 맞춰 그림으로 보냅니다.',
    input: '지폐와 동전 수, 매출',
    output: '모자란 돈, 하루와 한 달 매출',
    excel: 'daily',
    page: () => import('./phone/build.mjs').then(m => m.closingPage()),
  },
];
