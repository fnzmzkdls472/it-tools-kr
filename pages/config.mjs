// 사이트 전체에서 쓰는 값. 글이나 가격을 바꿀 때는 여기부터 본다.
import process from 'node:process';
import { readShop } from '../scripts/forms.mjs';

export const SITE = 'https://too-liz.com';

// 문의 메일. 개인정보처리방침에 이미 공개돼 있던 주소다.
export const MAIL = 'fnzmzkdls472@gmail.com';

// 돈을 받고 맡는 일(맞춤 제작)을 열었는가. false 로 바꾸면 값과 주문 안내, 파는 사람 정보가 새 화면에서 모두 사라진다.
// 닫을 때는 도구 쪽 아래 메뉴(src/components/SiteFooter.vue)와 처리방침(src/pages/Privacy.vue)도 함께 고친다.
const OPEN = true;

// 휴대폰 서류 하나의 값(부가세 포함). 맞춤 제작, 본보기, 첫 화면, 안내 글이 이 값을 함께 쓴다.
export const PRICE = 55000;
// 엑셀 파일 하나의 값이 여기서부터다(부가세 포함). 틀린 엑셀을 고치는 값도 같다. 맞춤 제작, 엑셀 파일 검사, 엑셀 안내 글이 함께 쓴다.
export const EXCEL_PRICE = 30000;
// 한 번 적으면 다른 시트로 이어지는 엑셀의 값(여기서부터, 부가세 포함). 맞춤 제작과 CSV 쪽이 함께 쓴다.
export const LINKED_PRICE = 55000;
export const MERGED_PRICE = 99000;

// 따로 둔 가지. 커밋이 언제나 하나뿐이라서, 고치거나 지운 것이 이력에 남지 않는다.
// 파는 사람 정보(shop.txt)와 맞춤 제작해 준 잠긴 양식(번호.bin)이 들어 있다. 넣고 빼는 것은 scripts/forms-set.mjs 로 한다.
export const FORMS = 'forms';

// 파는 사람 정보. 하나라도 비어 있으면 custom.mjs 가 무엇이 비었는지 말하고 멈춘다.
// 이름(owner)과 전화(phone)는 쪽에 바로 적지 않는다. lib.mjs 의 who 로 적으면 화면에서 채워진다.
// {
//   name: 상호, owner: 대표자, number: 사업자등록번호, address: 주소, phone: 전화,
//   report: 신고했으면 신고번호와 신고받은 구청이나 시청 이름, 안 했으면 까닭까지. '신고 면제(지난해 판매 50회 미만)' 처럼 적는다,
//   from: 약관을 시작하는 날. '2027년 1월 4일' 처럼 적는다,
//   receipt: 세금계산서나 현금영수증을 받을 수 있는지 답하는 글,
// }
export const BUSINESS = OPEN ? readShop(FORMS) : null;

// 돈을 받고 파는 엑셀. 돈을 받는 일은 결제를 맡는 곳(where)이 하고, url 은 그곳의 상품 쪽 주소다.
// url 이 비어 있으면 알리는 쪽(pages/shelf.mjs, pages/shelf/menu-cost.mjs)은 '아직 팔지 않습니다' 라고 적히고, 검색에 나오지 않으며, 어디에서도 잇지 않는다.
// 결제를 맡는 곳에서 상품을 살펴보는 동안에도 상품 글에 적은 맛보기 주소는 열려야 해서 쪽은 늘 만든다. SHELF_URL, SHELF_MENU_URL, SHELF_TRADE_URL, SHELF_SHOP_URL, SHELF_ONLINE_URL, SHELF_RENT_URL, SHELF_CUSTOMER_URL, SHELF_SITE_URL 은 열거나 닫았을 때의 모양을 시험할 때만 쓴다.
// 파는 파일은 저장소에 없다. 잠근 것만 따로 둔 가지(FORMS)에 있고, 사신 분께 드리는 주소(/get/열쇠)에서 열린다(pages/shelf/get.mjs).
// 그로블의 결제 화면에서 묻는 것과 낼 수 있는 방법(2026년 12월 31일에 결제 바로 앞까지 가서 봄). 그곳이 바뀌면 고친다
const PAY = '휴대폰 번호를 확인하고 카드, 네이버페이, 카카오페이로 냅니다';
const STAFF_PAY = {
  path: '/excel/staff-pay',
  name: '직원·알바 급여 엑셀 2027',
  price: 25000,
  where: '그로블',
  pay: PAY,
  url: process.env.SHELF_URL ?? 'https://groble.im/products/t7ruUh',
};
const MENU_COST = {
  path: '/excel/menu-cost',
  name: '음식점·카페 메뉴 원가 엑셀',
  price: 15000,
  where: '그로블',
  pay: PAY,
  url: process.env.SHELF_MENU_URL ?? 'https://groble.im/products/upGUdR',
};
const TRADE_BOOK = {
  path: '/excel/trade-book',
  name: '납품·도매 거래처 장부 엑셀',
  price: 19000,
  where: '그로블',
  pay: PAY,
  url: process.env.SHELF_TRADE_URL ?? 'https://groble.im/products/V6TVLk',
};
const SHOP_PROFIT = {
  path: '/excel/shop-profit',
  name: '음식점·카페 손익 장부 엑셀',
  price: 19000,
  where: '그로블',
  pay: PAY,
  url: process.env.SHELF_SHOP_URL ?? 'https://groble.im/products/t7dbUh',
};
const ONLINE_SHOP = {
  path: '/excel/online-shop',
  name: '온라인 판매 장부 엑셀',
  price: 19000,
  where: '그로블',
  pay: PAY,
  url: process.env.SHELF_ONLINE_URL ?? 'https://groble.im/products/V6rJLk',
};
const RENT_BOOK = {
  path: '/excel/rent-book',
  name: '상가 월세·관리비 장부 엑셀',
  price: 19000,
  where: '그로블',
  pay: PAY,
  url: process.env.SHELF_RENT_URL ?? 'https://groble.im/products/kHKHFx',
};
const CUSTOMER_BOOK = {
  path: '/excel/customer-book',
  name: '1인샵 고객 장부 엑셀',
  price: 15000,
  where: '그로블',
  pay: PAY,
  url: process.env.SHELF_CUSTOMER_URL ?? 'https://groble.im/products/qTwqSP',
};
const SITE_BOOK = {
  path: '/excel/site-book',
  name: '인테리어·시공 현장 장부 엑셀',
  price: 19000,
  where: '그로블',
  pay: PAY,
  url: process.env.SHELF_SITE_URL ?? 'https://groble.im/products/Z4NkhC',
};
export const SHELVES = BUSINESS ? [STAFF_PAY, MENU_COST, TRADE_BOOK, SHOP_PROFIT, ONLINE_SHOP, RENT_BOOK, CUSTOMER_BOOK, SITE_BOOK] : []; // 알리는 쪽을 만드는 것 모두
export const ON_SALE = SHELVES.filter(({ url }) => url); // 지금 파는 것
export const SHELF = ON_SALE.find(item => item === STAFF_PAY) ?? null; // 파는 급여 엑셀. 팔지 않는 동안에는 null
export const MENU = ON_SALE.find(item => item === MENU_COST) ?? null; // 파는 메뉴 원가 엑셀
export const TRADE = ON_SALE.find(item => item === TRADE_BOOK) ?? null; // 파는 거래처 장부
export const PROFIT = ON_SALE.find(item => item === SHOP_PROFIT) ?? null; // 파는 손익 장부
export const ONLINE = ON_SALE.find(item => item === ONLINE_SHOP) ?? null; // 파는 온라인 판매 장부
export const RENTS = ON_SALE.find(item => item === RENT_BOOK) ?? null; // 파는 월세·관리비 장부
export const CUSTOMER = ON_SALE.find(item => item === CUSTOMER_BOOK) ?? null; // 파는 1인샵 고객 장부
export const SITES = ON_SALE.find(item => item === SITE_BOOK) ?? null; // 파는 현장 장부
export const FILES_FROM = '2026년 12월 31일'; // 이용약관의 파는 파일 대목이 적용되는 날. 그 대목을 고치면 고친 날로 바꾼다

// 네이버와 빙에 새 쪽을 알릴 때 쓰는 열쇠(IndexNow). 비밀번호가 아니라 공개하는 값이다.
export const INDEXNOW_KEY = '7d0c2b9e4f1a4c6db83f5a90e2c71b46';

// 쪽마다 내용을 바꾼 날. 사이트맵에 들어간다. 글을 고치면 그 쪽의 날만 바꾼다.
// 여기에 없는 도구는 TOOLS_CHANGED 로 나가고, 안내 글은 guides.mjs 에 적은 날로 나간다.
export const TOOLS_CHANGED = '2026-12-25'; // 옛 도구 쪽이 함께 쓰는 틀을 바꾼 날
export const CHANGED = {
  '/': '2027-01-01',
  '/forms': '2026-12-28',
  '/custom': '2026-12-23',
  '/custom/phone': '2026-12-23',
  '/custom/sign': '2026-12-24',
  '/custom/excel': '2026-12-25',
<<<<<<< HEAD
  '/terms': '2026-12-31',
  '/privacy': '2027-01-01',
  '/phone/monthly-statement': '2026-12-23',
=======
  '/terms': '2027-01-01',
  '/privacy': '2027-01-01',
  '/phone/monthly-statement': '2027-01-01',
>>>>>>> origin/main
  '/phone/work-report': '2026-12-23',
  '/excel/monthly-statement': '2027-01-01',
  '/excel/quote': '2027-01-01',
  '/excel/ledger': '2027-01-01',
  '/excel/daily-sales': '2027-01-01',
  '/excel/vehicle-log': '2026-12-23',
  '/excel/annual-leave': '2027-01-01',
  '/excel/stock': '2027-01-01',
  '/excel/receivables': '2027-01-01',
  '/excel/sales-purchase': '2027-01-01',
  '/excel/purchase-order': '2027-01-01',
  '/excel/recipe': '2027-01-01',
  '/excel/cash-book': '2027-01-01',
  '/excel/delivery-settlement': '2027-01-01',
  '/excel/staff-list': '2027-01-01',
  '/excel/daily-workers': '2027-01-01',
  '/excel/payslip-form': '2027-01-01',
  '/excel/margin-calculator': '2027-01-01',
  '/excel/simple-ledger': '2027-01-01',
  '/excel/monthly-profit': '2027-01-01',
  '/excel/stocktake': '2027-01-01',
  '/excel/member-list': '2027-01-01',
  '/excel/customer-list': '2027-01-01',
  '/excel/rent-ledger': '2027-01-01',
  '/excel/freelancer-payslip': '2027-01-01',
  '/excel/check': '2026-12-26',
  '/excel/mask': '2026-12-24',
  '/excel/repair': '2026-12-24',
  '/excel/csv': '2026-12-24',
  '/excel/orders': '2027-01-01',
  '/excel/tracking': '2027-01-01',
  '/excel/compare': '2026-12-31',
  '/excel/deposits': '2026-12-25',
  '/excel/payslips': '2026-12-30',
  '/excel/numbers': '2026-12-28',
  '/excel/work-hours': '2026-12-30',
  '/excel/attendance': '2027-01-01',
  '/excel/payroll': '2027-01-01',
  '/excel/staff-pay': '2027-01-01',
  '/excel/menu-cost': '2027-01-01',
  '/excel/trade-book': '2027-01-01',
  '/excel/shop-profit': '2027-01-01',
  '/excel/online-shop': '2027-01-01',
  '/excel/rent-book': '2027-01-01',
  '/excel/customer-book': '2027-01-01',
  '/excel/site-book': '2027-01-01',
  '/excel/schedule': '2026-12-31',
  '/calc/vat': '2027-01-01',
  '/calc/daily-wage': '2027-01-01',
  '/calc/overtime-pay': '2027-01-01',
  '/calc/staff-cost': '2027-01-01',
  '/calc/delivery-app-fee': '2027-01-01',
  '/calc/margin': '2027-01-01',
  '/calc/card-fee': '2027-01-01',
  '/calc/break-even': '2027-01-01',
  '/calc/prorated-pay': '2027-01-01',
  '/calc/car-tax': '2026-12-31',
  '/calc/late-tax': '2027-01-01',
  '/calc/young-worker-tax': '2027-01-01',
  '/calc/withholding': '2027-01-01',
  '/calc/annual-leave': '2027-01-01',
  '/calc/part-time-pay': '2027-01-01',
  '/calc/menu-cost': '2027-01-01',
  '/calc/severance-pay': '2027-01-01',
  '/calc/year-end-settlement': '2027-01-01',
  '/calc/refund': '2027-01-01',
  '/calc/academy-refund': '2027-01-01',
  '/phone/quote': '2027-01-01',
  '/phone/delivery-receipt': '2027-01-01',
  '/phone/expense-report': '2026-12-23',
  '/phone/staff-schedule': '2027-01-01',
  '/phone/payroll': '2026-12-31',
  '/phone/order-form': '2026-12-24',
  '/phone/parcel-orders': '2026-12-24',
  '/phone/claim-ticket': '2026-12-24',
  '/phone/closing-report': '2027-01-01',
  '/phone/shop-notice': '2026-12-24',
  '/phone/tbm-log': '2026-12-24',
  '/phone/risk-assessment': '2026-12-24',
  '/phone/checklist': '2026-12-24',
  '/phone/fire-check': '2026-12-24',
  '/phone/vehicle-log': '2027-01-01',
  '/phone/consent-form': '2026-12-23',
  '/phone/tuition-certificate': '2027-01-01',
  '/tools': '2026-12-23',
  '/about': '2026-12-23',
  '/korean-vat-calculator': '2026-12-23',
  '/korean-business-number': '2026-12-28',
  '/korean-rrn-validator': '2026-12-28',
  '/korean-age-calculator': '2026-12-31',
  '/text-statistics': '2026-12-31',
  '/text-diff': '2026-12-31',
  '/korean-salary-calculator': '2026-12-31',
  '/percentage-calculator': '2027-01-01',
  '/qrcode-generator': '2026-12-23',
  '/wifi-qrcode-generator': '2026-12-23',
  '/image-to-pdf': '2026-12-23',
  '/korean-dday-calculator': '2026-12-31',
};
