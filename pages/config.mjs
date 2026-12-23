// 사이트 전체에서 쓰는 값. 글이나 가격을 바꿀 때는 여기부터 본다.
export const SITE = 'https://too-liz.com';

// 문의 메일. 개인정보처리방침에 이미 공개돼 있던 주소다.
export const MAIL = 'fnzmzkdls472@gmail.com';

// 돈을 받고 맡는 일(맞춤 제작)은 아래 정보를 모두 적어야 열린다. null 이면 가격과 주문 안내가 어디에도 나오지 않는다.
// { name: 상호, owner: 대표자, number: 사업자등록번호, address: 주소, phone: 전화, report: 통신판매업 신고번호 또는 '신고 면제 대상' }
export const BUSINESS = null;

// 맞춤 제작해 준 양식(잠긴 파일)을 둔 가지. 하나라도 있으면 'forms' 로 적는다. 넣고 빼는 것은 scripts/forms-set.mjs 로 한다.
export const FORMS = null;

// 네이버와 빙에 새 쪽을 알릴 때 쓰는 열쇠(IndexNow). 비밀번호가 아니라 공개하는 값이다.
export const INDEXNOW_KEY = '7d0c2b9e4f1a4c6db83f5a90e2c71b46';

// 쪽마다 내용을 바꾼 날. 사이트맵에 들어간다. 글을 고치면 그 쪽의 날만 바꾼다.
// 여기에 없는 도구는 날짜 없이 나가고, 안내 글은 guides.mjs 에 적은 날로 나간다.
export const CHANGED = {
  '/': '2026-12-23',
  '/phone/monthly-statement': '2026-12-23',
  '/phone/work-report': '2026-12-23',
  '/excel/monthly-statement': '2026-12-23',
  '/excel/quote': '2026-12-23',
  '/excel/ledger': '2026-12-23',
  '/excel/stock': '2026-12-23',
  '/calc/vat': '2026-12-23',
  '/calc/withholding': '2026-12-23',
  '/phone/quote': '2026-12-23',
  '/phone/delivery-receipt': '2026-12-23',
  '/tools': '2026-12-23',
  '/about': '2026-12-23',
  '/privacy': '2026-12-23',
  '/korean-vat-calculator': '2026-12-23',
  '/korean-business-number': '2026-12-23',
  '/korean-salary-calculator': '2026-12-23',
  '/percentage-calculator': '2026-12-23',
  '/qrcode-generator': '2026-12-23',
  '/wifi-qrcode-generator': '2026-12-23',
  '/image-to-pdf': '2026-12-23',
  '/korean-dday-calculator': '2026-12-23',
};
