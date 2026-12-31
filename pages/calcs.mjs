// 계산 쪽. 여기에 적으면 첫 화면의 계산기 목록, 없는 쪽 안내, 사이트맵에 함께 나온다.
// { path, name: 목록에 보일 이름, page: 쪽을 만드는 함수 }
// page 는 () => import('./calc/이름.mjs').then(m => m.page()) 처럼 그때 불러온다. 까닭은 phones.mjs 에 있다.
export const CALCS = [
  { path: '/calc/vat', name: '이번에 낼 부가세 어림하기', page: () => import('./calc/vat.mjs').then(m => m.page()) },
  { path: '/calc/late-tax', name: '가산세 계산기 (늦은 부가세, 소득세, 원천세)', page: () => import('./calc/late.mjs').then(m => m.page()) },
  { path: '/calc/withholding', name: '프리랜서 3.3%, 2.2% 계산기', page: () => import('./calc/withholding.mjs').then(m => m.page()) },
  { path: '/calc/part-time-pay', name: '알바 급여 계산기 (주휴수당, 4대보험)', page: () => import('./calc/wage.mjs').then(m => m.page()) },
  { path: '/calc/staff-cost', name: '직원 인건비 계산기 (사장님 몫 4대보험)', page: () => import('./calc/hire.mjs').then(m => m.page()) },
  { path: '/calc/overtime-pay', name: '연장·야간·휴일수당 계산기', page: () => import('./calc/over.mjs').then(m => m.page()) },
  { path: '/calc/daily-wage', name: '일용직 일당 세금 계산기', page: () => import('./calc/daily.mjs').then(m => m.page()) },
  { path: '/calc/prorated-pay', name: '중간 입사·퇴사 월급 계산기 (일할계산)', page: () => import('./calc/prorate.mjs').then(m => m.page()) },
  { path: '/calc/car-tax', name: '자동차세 연납 계산기', page: () => import('./calc/car.mjs').then(m => m.page()) },
  { path: '/calc/menu-cost', name: '메뉴 원가 계산기 (원가율, 남는 돈)', page: () => import('./calc/menu-cost.mjs').then(m => m.page()) },
  { path: '/calc/break-even', name: '손익분기점 계산기 (한 달에 남는 돈)', page: () => import('./calc/even.mjs').then(m => m.page()) },
  { path: '/calc/margin', name: '마진 계산기 (마진율, 판매가)', page: () => import('./calc/margin.mjs').then(m => m.page()) },
  { path: '/calc/card-fee', name: '카드 수수료 계산기 (영세·중소 가맹점)', page: () => import('./calc/card.mjs').then(m => m.page()) },
  { path: '/calc/delivery-app-fee', name: '배달앱 수수료 계산기 (배민, 쿠팡이츠)', page: () => import('./calc/app.mjs').then(m => m.page()) },
  { path: '/calc/severance-pay', name: '퇴직금 계산기', page: () => import('./calc/severance.mjs').then(m => m.page()) },
  { path: '/calc/year-end-settlement', name: '중도퇴사 연말정산 계산기', page: () => import('./calc/settlement.mjs').then(m => m.page()) },
  { path: '/calc/young-worker-tax', name: '중소기업 취업자 소득세 감면 계산기', page: () => import('./calc/young.mjs').then(m => m.page()) },
  { path: '/calc/annual-leave', name: '연차 계산기', page: () => import('./calc/leave.mjs').then(m => m.page()) },
  { path: '/calc/refund', name: '회원권 환불금 계산기', page: () => import('./calc/refund.mjs').then(m => m.page()) },
  { path: '/calc/academy-refund', name: '학원비 환불금 계산기', page: () => import('./calc/academy.mjs').then(m => m.page()) },
];
