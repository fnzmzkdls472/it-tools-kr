// 엑셀 파일을 골라서 쓰는 도구들. 첫 화면, 무료 엑셀 쪽, 서로의 아래쪽에 같은 이름으로 나온다
import { CUSTOMER, MENU, ONLINE, PROFIT, RENTS, SHELF, SITES, TRADE } from './config.mjs';

export const FIX_LINKS = [
  ['/excel/check', '틀린 칸과 느린 까닭 찾기'],
  ['/excel/compare', '두 엑셀 비교해서 달라진 곳 찾기'],
  ['/excel/repair', '안 열리는 엑셀 파일 살리기'],
  ['/excel/csv', 'CSV 한글 깨짐 고치기'],
  ['/excel/mask', '보내기 전에 이름과 번호 가리기'],
  ['/excel/numbers', '잘못 적힌 사업자·주민등록번호 찾기'],
];
export const SELL_LINKS = [
  ['/excel/orders', '주문 파일을 택배사 양식으로'],
  ['/excel/tracking', '송장번호를 주문 파일에 붙이기'],
  ['/phone/parcel-orders', '카톡 주문 글을 택배 엑셀로'],
];

export const DUES = [
  ['/excel/deposits', '통장 입금내역과 명단 맞춰 보기'],
  ['/phone/tuition-certificate', '명단으로 교육비납입증명서 만들기'],
];
export const PAY = [
  ['/excel/work-hours', '출퇴근 기록에서 일한 시간 세기'],
  ['/excel/payslips', '급여대장으로 임금명세서 만들기'],
  ['/excel/payroll', '명세서까지 나오는 급여대장 엑셀'],
  ['/excel/payslip-form', '한 명의 급여명세서를 바로 만드는 엑셀'],
  ['/guide/how-to-write-payslips', '임금명세서 쓰는 법과 빈 양식'],
];

export const WAGE = ['/calc/part-time-pay', '요일과 시간으로 알바 급여 계산하기'];
export const BOOK = ['/phone/payroll', '휴대폰에서 달마다 급여 계산하고 명세서 보내기'];

// 파는 급여 엑셀(config.mjs 의 SHELF). 파는 동안만 급여 도구 곁에 나온다. 무료인 것들 사이에 있으니 값을 함께 적는다
export const SOLD = SHELF ? [[SHELF.path, `출퇴근만 적으면 되는 급여 엑셀 (${SHELF.price.toLocaleString('ko-KR')}원)`]] : [];
// 파는 거래처 장부. 거래처에 서류를 보내는 휴대폰 도구 곁에 나온다
export const TRADES = TRADE ? [[TRADE.path, `거래처마다 못 받은 돈과 재고까지 보는 장부 엑셀 (${TRADE.price.toLocaleString('ko-KR')}원)`]] : [];
// 파는 메뉴 원가 엑셀. 음식점이 날마다 여는 휴대폰 도구 곁에 나온다
export const MENUS = MENU ? [[MENU.path, `메뉴마다 얼마 남는지 보는 원가 엑셀 (${MENU.price.toLocaleString('ko-KR')}원)`]] : [];
// 파는 손익 장부(config.mjs 의 PROFIT)를 알리는 한 줄. 매출을 적는 무료 엑셀과 손익분기점, 배달앱·카드 수수료 계산기 곁에 나온다
export function profitNote() {
  return PROFIT
    ? `<p class="tip">배달앱이 뗀 돈, 재료비, 월세, 낼 부가세까지 빼고 남는 돈을 보시려면 <a href="${PROFIT.path}">${PROFIT.name}</a>(${PROFIT.price.toLocaleString('ko-KR')}원)도 있습니다. 맛보기 파일을 먼저 받아 보실 수 있습니다.</p>\n`
    : '';
}
// 파는 온라인 판매 장부(config.mjs 의 ONLINE)를 알리는 한 줄. 마진 계산기와 쇼핑몰 주문을 다루는 도구, 글 곁에 나온다
export function onlineNote() {
  return ONLINE
    ? `<p class="tip">스마트스토어나 쿠팡에서 여러 상품을 파신다면 수수료, 택배비, 광고비까지 빼고 상품마다 남는 돈과 재고를 보는 <a href="${ONLINE.path}">${ONLINE.name}</a>(${ONLINE.price.toLocaleString('ko-KR')}원)도 있습니다. 맛보기 파일을 먼저 받아 보실 수 있습니다.</p>\n`
    : '';
}
// 파는 1인샵 고객 장부(config.mjs 의 CUSTOMER)를 알리는 한 줄. 회원권 환불금 계산기와 가입서, 시술 동의서 글 곁에 나온다
export function customerNote() {
  return CUSTOMER
    ? `<p class="tip">네일, 미용, 피부관리처럼 혼자 손님을 받으신다면 손님마다 남은 금액권과 횟수권, 다시 올 때를 보는 <a href="${CUSTOMER.path}">${CUSTOMER.name}</a>(${CUSTOMER.price.toLocaleString('ko-KR')}원)도 있습니다. 맛보기 파일을 먼저 받아 보실 수 있습니다.</p>\n`
    : '';
}
// 파는 월세·관리비 장부(config.mjs 의 RENTS)를 알리는 한 줄. 무료 월세 관리대장과 상가 관리비 글 곁에 나온다
export function rentNote() {
  return RENTS
    ? `<p class="tip">상가 건물이라 전기료, 수도료, 청소비를 세입자마다 나누고 14개 항목이 적힌 고지서까지 보내야 한다면 <a href="${RENTS.path}">${RENTS.name}</a>(${RENTS.price.toLocaleString('ko-KR')}원)도 있습니다. 맛보기 파일을 먼저 받아 보실 수 있습니다.</p>\n`
    : '';
}
// 파는 현장 장부(config.mjs 의 SITES)를 알리는 한 줄. 무료 견적서 엑셀 곁에 나온다
export function siteNote() {
  return SITES
    ? `<p class="tip">인테리어나 시공 일이라면 견적서에 현장마다 쓴 돈, 받을 돈, 남는 돈까지 이어서 보는 <a href="${SITES.path}">${SITES.name}</a>(${SITES.price.toLocaleString('ko-KR')}원)도 있습니다. 맛보기 파일을 먼저 받아 보실 수 있습니다.</p>\n`
    : '';
}
// 같은 일을 손으로 하는 무료 엑셀(files.mjs 의 key)을 보는 분께 드리는 한 줄
export function soldNote(keys) {
  if (TRADE && keys.some(key => ['statement', 'stock', 'receivables', 'sales-purchase', 'purchase-order', 'quote'].includes(key))) {
    return `<p class="tip">거래명세서, 못 받은 돈, 재고, 이익을 한 파일에서 보시려면 <a href="${TRADE.path}">${TRADE.name}</a>(${TRADE.price.toLocaleString('ko-KR')}원)도 있습니다. 맛보기 파일을 먼저 받아 보실 수 있습니다.</p>\n`;
  }
  if (SHELF && keys.some(key => ['payroll', 'payslip-form', 'freelancer-payslip', 'attendance', 'schedule', 'daily-workers', 'staff-list', 'leave'].includes(key))) {
    return `<p class="tip">주휴수당, 4대보험, 세금까지 저절로 계산하는 <a href="${SHELF.path}">${SHELF.name}</a>(${SHELF.price.toLocaleString('ko-KR')}원)도 있습니다. 맛보기 파일을 먼저 받아 보실 수 있습니다.</p>\n`;
  }
  if (PROFIT && ['ledger', 'daily', 'cash-book', 'simple-ledger', 'profit-sheet', 'stocktake', 'delivery-settlement'].includes(keys[0])) { // 매출을 적는 일이 먼저인 쪽에만
    return profitNote();
  }
  if (['member-list', 'customer-list'].includes(keys[0])) {
    return customerNote();
  }
  if (keys[0] === 'rent-ledger') {
    return rentNote();
  }
  if (keys[0] === 'margin-calculator') {
    return onlineNote();
  }
  return '';
}

// 음식점과 카페가 많이 보는 쪽에 드리는 한 줄. 파는 메뉴 원가 엑셀(config.mjs 의 MENU)과, 그 앞에 무료 계산기를 함께 알린다
export function menuNote() {
  return MENU
    ? `<p class="tip">음식점이나 카페라면 <a href="/calc/menu-cost">메뉴 원가 계산기</a>로 메뉴 하나가 얼마 남는지 무료로 볼 수 있습니다. 메뉴가 많으면 <a href="${MENU.path}">${MENU.name}</a>(${MENU.price.toLocaleString('ko-KR')}원)도 있습니다. 맛보기 파일은 무료입니다.</p>\n`
    : '';
}

const links = (list, wide) => `<div class="links"${wide ? '' : ' style="grid-template-columns:1fr"'}>${list.map(([path, name]) => `<a href="${path}">${name}</a>`).join('')}</div>`;

// 쓰던 엑셀에 탈이 났을 때. wide: 컴퓨터에서 두 줄로 늘어놓는다
export const fixTools = wide => links(FIX_LINKS, wide);
// 온라인에서 파는 가게가 날마다 쓰는 것
export const sellTools = wide => links(SELL_LINKS, wide);
// 회비나 수강료를 받는 곳이 달마다 쓰는 것
export const dueTools = wide => links(DUES, wide);
// 직원에게 월급을 주는 곳이 달마다 쓰는 것
export const payTools = wide => links([WAGE, BOOK, PAY[0], PAY[1], ...SOLD], wide); // 급여대장 엑셀은 첫 화면의 엑셀 목록에, 안내 글은 그 아래의 '서류 쓰는 법' 에 있다
// own: 지금 보고 있는 쪽의 주소(저를 가리키지 않는다)
export const excelTools = own => links([...FIX_LINKS, DUES[0], PAY[0], PAY[1], ...SELL_LINKS].filter(([path]) => path !== own));
