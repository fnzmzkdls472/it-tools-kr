import schedule from './guide/how-to-make-staff-schedule.mjs';
import cctv from './guide/cctv-notice-for-shops.mjs';
import closing from './guide/closing-notice-for-shops.mjs';
import rise from './guide/price-change-notice-for-shops.mjs';
import gyms from './guide/price-notice-for-gyms.mjs';
import pets from './guide/pet-shop-consent-forms.mjs';
import shops from './guide/consent-forms-for-shops.mjs';
import tablet from './guide/paper-consent-to-tablet.mjs';
import photo from './guide/photo-and-privacy-consent-forms.mjs';
import join from './guide/membership-contract-forms.mjs';
import enroll from './guide/enrollment-forms-for-academies.mjs';
import order from './guide/how-to-write-order-form.mjs';
import claim from './guide/laundry-and-repair-receipt-forms.mjs';
import unclaimed from './guide/unclaimed-laundry-notice.mjs';
import till from './guide/how-to-balance-the-till.mjs';
import delivery from './guide/how-to-write-delivery-statement.mjs';
import ncr from './guide/ncr-forms-or-phone.mjs';
import receipt from './guide/how-to-write-delivery-receipt.mjs';
import expense from './guide/how-to-write-expense-report.mjs';
import car from './guide/how-to-write-vehicle-log.mjs';
import carry from './guide/carry-over-unpaid-balance.mjs';
import leave from './guide/annual-leave-for-small-companies.mjs';
import vat from './guide/vat-one-won-difference.mjs';
import apps from './guide/delivery-app-vat.mjs';
import simple from './guide/simple-vat-return.mjs';
import contract from './guide/part-time-contract.mjs';
import daily from './guide/daily-worker-report.mjs';
import status from './guide/business-status-report.mjs';
import input from './guide/vat-input-tax.mjs';
import bonus from './guide/seollal-bonus-tax.mjs';
import owed from './guide/collect-unpaid-invoice.mjs';
import invoice from './guide/tax-invoice-deadline.mjs';
import trial from './guide/probation-pay.mjs';
import fake from './guide/part-time-freelancer-tax.mjs';
import kin from './guide/family-on-payroll.mjs';
import coffee from './guide/americano-cost.mjs';
import last from './guide/pay-after-quitting.mjs';
import fire30 from './guide/dismissal-notice-pay.mjs';
import leaving from './guide/part-time-severance.mjs';
import fee from './guide/shop-maintenance-fee.mjs';
import books from './guide/simple-ledger-rules.mjs';
import which from './guide/ledger-or-payslip.mjs';
import differ from './guide/statement-or-tax-invoice.mjs';
import uninsured from './guide/part-time-no-insurance.mjs';
import unwritten from './guide/no-contract-fine.mjs';
import idle from './guide/temporary-closing-pay.mjs';
import labor from './guide/labor-cost-ratio.mjs';
import profit from './guide/monthly-sales-profit.mjs';
import rent from './guide/rent-to-sales-ratio.mjs';
import dishes from './guide/popular-menu-cost.mjs';
import plate from './guide/restaurant-food-cost.mjs';
import amend from './guide/corrected-tax-invoice.mjs';
import meal from './guide/meal-allowance-tax-free.mjs';
import support from './guide/shop-support-2027.mjs';
import yearend from './guide/year-end-settlement-for-shops.mjs';
import young from './guide/young-worker-tax-cut.mjs';
import left from './guide/insurance-when-staff-leaves.mjs';
import hired from './guide/insurance-for-new-staff.mjs';
import quote from './guide/how-to-write-quote.mjs';
import work from './guide/work-completion-report.mjs';
import stock from './guide/minimum-stock-level.mjs';
import january from './guide/january-2027-changes.mjs';
import weekly from './guide/weekly-holiday-pay.mjs';
import filing from './guide/withholding-tax-return.mjs';
import statement from './guide/monthly-wage-statement.mjs';
import monthly from './guide/part-time-monthly-pay.mjs';
import over from './guide/insurance-over-60.mjs';
import under from './guide/under-five-employees.mjs';
import seollal from './guide/holiday-pay-seollal.mjs';
import risk from './guide/risk-assessment-for-small-business.mjs';
import tbm from './guide/tbm-log-for-small-sites.mjs';
import greetings from './guide/new-year-greetings-for-shops.mjs';
import opening from './guide/shop-opening-closing-checklists.mjs';
import food from './guide/food-shop-checklists.mjs';
import toilet from './guide/toilet-cleaning-checklist.mjs';
import vending from './guide/vending-machine-checklist.mjs';
import facility from './guide/quarterly-fire-safety-checklist.mjs';
import fire from './guide/fire-extinguisher-checklist.mjs';
import forklift from './guide/forklift-checklist.mjs';
import total from './guide/excel-total-is-wrong.mjs';
import errors from './guide/excel-error-meanings.mjs';
import lookup from './guide/vlookup-na-error.mjs';
import loops from './guide/excel-circular-reference.mjs';
import slow from './guide/excel-file-slow-or-large.mjs';
import links from './guide/excel-break-links.mjs';
import mask from './guide/mask-names-in-excel.mjs';
import broken from './guide/excel-file-does-not-open.mjs';
import unsaved from './guide/recover-unsaved-excel-file.mjs';
import garbled from './guide/csv-korean-garbled.mjs';
import tracking from './guide/match-tracking-numbers-in-excel.mjs';
import parcels from './guide/order-file-to-courier-form.mjs';
import asking from './guide/order-text-for-parcels.mjs';
import proof from './guide/tuition-payment-certificate.mjs';
import deposits from './guide/match-bank-deposits-in-excel.mjs';
import dues from './guide/unpaid-fee-message.mjs';
import payslip from './guide/how-to-write-payslips.mjs';
import payslips from './guide/payslips-from-payroll-excel.mjs';
import hours from './guide/work-hours-in-excel.mjs';
import punches from './guide/fingerprint-attendance-excel.mjs';
import resident from './guide/resident-number-looks-wrong.mjs';
import numbers from './guide/check-id-numbers-in-excel.mjs';
import cost from './guide/excel-file-cost.mjs';
import paper from './guide/paper-form-to-excel.mjs';

// 안내 글. 글 하나가 guide/<이름>.mjs 하나다. 사실을 확인한 것만 여기에 적는다.
// 여기에 적으면 /guide, 첫 화면, 엑셀 쪽의 함께 읽을 글, 아래 메뉴, 사이트맵에 함께 나온다.
// regulars: 회원권이나 시술을 파는 가게가 보는 글. 1인샵 고객 장부 엑셀을 알린다, online: 쇼핑몰에서 파는 분이 보는 글. 온라인 판매 장부 엑셀을 알린다, date: 처음 올린 날, changed: 크게 고친 날, files: 이 글을 함께 읽을 엑셀(files.mjs 의 key), near: 싣지는 않지만 파는 엑셀의 한 줄을 고를 key, paper: 손으로 적는 빈 양식(papers.mjs 의 key). 여럿이면 목록으로 적는다, cook: 음식점과 카페가 많이 보는 글(끝에 메뉴 원가 계산기와 엑셀을 알린다)
export const GUIDES = [
  { ...greetings, date: '2026-12-24', files: [], og: 'greeting' }, // 설날(2월 7일)이 지나면 맨 아래로 내린다. 해마다 11월에 notice/words.js 의 YEAR 를 고치고 양 그림(2027년)을 그 해의 띠로 바꾼다
  { ...january, date: '2026-12-23', changed: '2027-01-01', files: ['ledger', 'payroll'], og: 'january-2027' }, // 철이 지나면(3월) 맨 아래로 내린다
  { ...simple, date: '2026-12-31', changed: '2027-01-01', cook: true, files: ['ledger', 'daily'], og: 'simple-vat' }, // 간이과세자의 신고는 해마다 1월에 한 번이다. 금액과 날짜는 calc/vat-calc.js 에서 나온다. 12월에 홈택스의 메뉴 이름과 서식을 다시 보고, 2월에 급여 글 아래로 내린다
  { ...support, date: '2027-01-01', files: [], cook: true, og: 'shop-support' }, // 사업마다의 공고가 나오는 1~3월에 날짜와 조건을 고친다. 두루누리도 그때 더한다
  { ...fake, date: '2027-01-01', files: ['payroll'], og: 'part-time-tax' }, // 급여 엑셀로 이어지는 글. 고용노동부의 새 감독 결과(보통 3월, 7월)가 나오면 숫자를 바꾼다
  { ...kin, date: '2027-01-01', files: ['payroll'], og: 'family-staff' }, // 급여 엑셀로 이어지는 글. 해마다 1월에 배우자 공제의 급여 기준(750만 원)과 세율을 본다
  { ...last, date: '2027-01-01', files: ['payroll'], og: 'pay-after-quitting' }, // 급여 엑셀로 이어지는 글
  { ...fire30, date: '2027-01-01', files: ['payroll'], og: 'dismissal-notice' }, // 급여 엑셀로 이어지는 글. 해마다 1월에 금액이 저절로 바뀌고, 그림(og)의 금액만 새로 만든다
  { ...leaving, date: '2027-01-01', files: ['payroll'], og: 'part-time-severance' }, // 급여 엑셀로 이어지는 글. 위와 같다
  { ...uninsured, date: '2027-01-01', files: ['payroll'], og: 'no-insurance' }, // 급여 엑셀로 이어지는 글. 해마다 1월에 80만 원 기준을 본다. 보기의 금액은 저절로 바뀐다
  { ...books, date: '2027-01-01', files: ['simple-ledger', 'ledger'], og: 'simple-ledger-rules' }, // 5월 종합소득세 앞에 많이 찾는다. 4월에 위로 올리고, 해마다 1월에 시행령 제208조의 금액과 글의 해를 본다
  { ...fee, date: '2027-01-01', files: ['rent-ledger'], og: 'maintenance-fee' }, // 월세·관리비 장부로 이어지는 글. 시행령 제2조의 금액과 제8조의 항목이 바뀌었는지 해마다 1월에 본다
  { ...which, date: '2027-01-01', files: ['payroll', 'payslip-form'], og: 'ledger-or-payslip' }, // 급여 엑셀로 이어지는 글
  { ...differ, date: '2027-01-01', files: ['statement', 'sales-purchase'], og: 'statement-or-invoice' }, // 거래처 장부로 이어지는 글
  { ...unwritten, date: '2027-01-01', files: ['payroll'], og: 'no-contract-fine' }, // 급여 엑셀로 이어지는 글
  { ...idle, date: '2027-01-01', files: ['payroll'], og: 'temporary-closing' }, // 급여 엑셀로 이어지는 글. 표의 금액은 해마다 저절로 바뀐다
  { ...profit, date: '2027-01-01', files: ['profit-sheet', 'ledger'], cook: true, og: 'monthly-profit' }, // 손익을 보는 글. 손익 장부 엑셀을 팔기 시작하면 여기서 잇는다. 3월 말에 조사가 새로 나오면 8.7% 를 고친다
  { ...labor, date: '2027-01-01', files: ['payroll'], og: 'labor-ratio' }, // 급여 엑셀로 이어지는 글. 비율은 음식점 원가율 글에서 가져온다
  { ...rent, date: '2027-01-01', files: ['ledger'], cook: true, og: 'rent-ratio' }, // 비율은 음식점 원가율 글에서 가져온다
  { ...trial, date: '2027-01-01', files: ['payroll'], og: 'probation-pay' }, // 급여 엑셀로 이어지는 글. 제목의 금액은 해마다 1월에 바뀐다
  { ...coffee, date: '2027-01-01', files: ['recipe'], cook: true, og: 'americano-cost' }, // 메뉴 원가 엑셀로 이어지는 글. 산 값은 지어낸 보기다
  { ...dishes, date: '2027-01-01', files: ['recipe'], cook: true, og: 'popular-menu-cost' }, // 메뉴 원가 엑셀로 이어지는 글. 산 값은 지어낸 보기다
  { ...plate, date: '2027-01-01', files: ['recipe'], cook: true, og: 'food-cost' }, // 메뉴 원가 엑셀로 이어지는 글. 외식업체 경영실태조사가 3월 말쯤 새로 나오면 숫자를 바꾼다
  { ...invoice, date: '2027-01-01', files: ['sales-purchase', 'statement'], og: 'tax-invoice' }, // 달마다의 마감은 저절로 나온다. 해마다 12월에 8,000만 원과 200원 공제(2027년 말까지)가 바뀌었는지 본다
  { ...amend, date: '2027-01-01', files: ['statement'], og: 'tax-invoice-fix' },
  { ...owed, date: '2027-01-01', files: ['receivables', 'statement'], og: 'unpaid-invoice' }, // 거래처 장부 엑셀로 이어지는 글. 송달료(POST)와 우체국 요금을 1월과 7월에 본다
  { ...input, date: '2026-12-31', cook: true, files: ['ledger', 'sales-purchase'], og: 'vat-input' }, // 부가세 계산기(/calc/vat)로 이어지는 글. 신고 철(1월, 7월) 앞에 의제매입세액의 한도(2027년 말까지)를 다시 본다
  { ...status, date: '2026-12-31', changed: '2027-01-01', files: ['ledger', 'daily', 'simple-ledger'], og: 'status-report' }, // 해마다 12월에 글의 YEAR 를 고치고, 2월이 지나면 급여 글 아래로 내린다
  { ...apps, date: '2026-12-31', changed: '2027-01-01', cook: true, files: ['ledger', 'daily', 'delivery-settlement'], og: 'app-vat' }, // 부가세 계산기(/calc/vat)로 이어지는 글. 신고 철(1월, 7월) 앞에 앱의 메뉴 이름과 서식의 칸 번호를 다시 본다. 철이 지나면 급여 글 아래로 내린다
  { ...statement, date: '2026-12-30', changed: '2026-12-31', files: ['payroll'], og: 'report-slip' }, // 이 둘은 급여대장의 '신고할 때 적을 것'으로 이어진다. 내는 날은 wage/report.mjs 에서 나온다. 해마다 12월에 YEAR 를, 신고서 서식이 바뀌면 칸 이름과 FORM 을 고친다
  { ...filing, date: '2026-12-30', changed: '2026-12-31', files: ['payroll'], og: 'report-tax' },
  { ...contract, date: '2026-12-31', changed: '2027-01-01', files: ['payroll', 'schedule', 'staff-list'], paper: 'hire', og: 'contract' }, // 양식은 scripts/blank-hire.mjs. 고용노동부의 표준근로계약서가 바뀌었는지 해마다 12월에 본다
  { ...yearend, date: '2027-01-01', files: ['payroll'], og: 'year-end' }, // 해마다 12월에 국세청의 연말정산 안내를 보고 날짜와 달라지는 것을 고친다. 4월이 지나면 아래로 내린다
  { ...left, date: '2027-01-01', files: ['payroll'], og: 'insurance-leave' }, // 상실사유 코드와 과태료(고용보험법 시행규칙 별지 제6호서식, 시행령 별표 3)가 바뀌었는지 해마다 본다
  { ...young, date: '2027-01-01', files: ['payroll'], og: 'young-tax' }, // 조세특례제한법 시행령의 새 조문(권역)이 나오면 계산기(calc/young.mjs)와 함께 다시 본다
  { ...meal, date: '2027-01-01', files: ['payroll'], og: 'meal-tax' }, // 소득세법 제12조가 25만 원으로 바뀌면 글 맨 위에 적은 것들을 함께 고친다
  { ...hired, date: '2026-12-31', changed: '2027-01-01', files: ['payroll', 'staff-list'], og: 'insurance-new' }, // 급여대장의 '신고할 때 적을 것'으로 이어진다. 고용보험의 80만 원이 바뀌는지 해마다 12월에 본다
  { ...daily, date: '2026-12-31', changed: '2027-01-01', files: ['daily-workers', 'payroll'], og: 'daily-report' }, // 떼는 돈은 calc/daily-calc.js. 신고서의 칸이 바뀌었는지 해마다 12월에 본다
  { ...weekly, date: '2026-12-29', changed: '2026-12-31', files: ['payroll'], og: 'wage-weekly' }, // 여기부터 넷은 파는 급여 엑셀(/excel/staff-pay)로 이어지는 급여 글. 셈은 wage/pay.mjs 에 모아 두었다. 해마다 12월에 시급과 요율을 고친다
  { ...monthly, date: '2026-12-29', changed: '2027-01-01', files: ['payroll'], og: 'wage-month' },
  { ...over, date: '2026-12-31', files: ['payroll'], og: 'wage-age' }, // 요율은 wage/rates.js 에서 나온다. 국민연금 기여금이 오르는 해마다(1월) 다시 읽는다
  { ...under, date: '2026-12-29', changed: '2027-01-01', files: ['payroll'], og: 'wage-five' }, // 5명 미만까지 넓히는 법이 국회를 통과했는지 달마다 본다
  { ...bonus, date: '2027-01-01', files: ['payroll'], og: 'seollal-bonus' }, // 설날(2월 7일)이 지나면 맨 아래로 내린다. 8월에 추석 글로 고친다
  { ...seollal, date: '2026-12-29', changed: '2027-01-01', files: ['payroll'], og: 'wage-seollal' }, // 설날(2월 7일)이 지나면 맨 아래로 내린다
  { ...payslip, date: '2026-12-26', changed: '2027-01-01', files: ['payroll', 'payslip-form'], paper: ['payslip', 'payroll'], og: 'excel-payslips' }, // 급여대장으로 임금명세서 만들기(/excel/payslips)로 이어진다. 별표 1과 별표 7, 최저임금보다 높은 예의 시급을 해마다 본다
  { ...proof, date: '2026-12-25', files: [], paper: 'proof', og: 'tuition' }, // 연말정산 철이 지나면(3월) 학원 양식(enroll) 아래로 내린다. 해마다 12월에 글의 YEAR 와 보기 그림의 해를 고친다
  { ...risk, date: '2026-12-24', files: [], paper: ['risk', 'rule'], og: 'safety' }, // 과태료가 2027년 1월 1일(50명 이상)과 2028년 1월 1일(50명 미만)에 시작한다
  { ...tbm, date: '2026-12-24', files: [], paper: ['tbm', 'lesson'], og: 'safety' },
  { ...leave, date: '2026-12-24', changed: '2027-01-01', files: ['leave'], paper: ['dayoff', 'push', 'leave', 'leaves'], og: 'leave-forms' }, // 1월과 2027년 6월 10일 앞에 근로기준법 시행령의 '나눠 쓰는 연차'(반일, 한 해 5일)가 확정되었는지 보고 글과 휴가 신청서를 고친다
  { ...closing, date: '2026-12-23', files: [], paper: ['seol', 'closed', 'hours', 'away'], og: 'shop-notice' }, // 해마다 11월에 설날 양식의 해를 고친다. 글의 날짜는 holidays.js 에서 나온다
  { ...rise, date: '2026-12-24', changed: '2027-01-01', cook: true, files: [], paper: ['rise', 'prices', 'tuition'], og: 'shop-price' }, // 새해와 새 학기 앞에 많이 바꾼다
  { ...deposits, date: '2026-12-25', files: [], og: 'excel-deposits' }, // 회비와 수강료를 받는 곳을 위한 글 둘. 통장과 명단 맞춰 보기(/excel/deposits)로 이어진다
  { ...dues, date: '2026-12-25', files: [], og: 'fee-message' },
  { ...payslips, date: '2026-12-26', changed: '2026-12-29', files: ['payroll'], og: 'excel-payslips' },
  { ...hours, date: '2026-12-28', changed: '2026-12-29', files: ['attendance'], paper: 'clock', og: 'excel-hours' }, // 출퇴근 기록 세기(/excel/work-hours)로 이어지는 글 둘
  { ...punches, date: '2026-12-28', changed: '2027-01-01', files: [], near: ['attendance'], og: 'excel-hours' },
  { ...resident, date: '2026-12-28', files: [], og: 'excel-numbers' }, // 번호 한꺼번에 검사하기(/excel/numbers)로 이어지는 글 둘. 1월부터 3월까지 지급명세서를 낼 때 많이 찾는다
  { ...numbers, date: '2026-12-28', files: [], og: 'excel-numbers' },
  { ...paper, date: '2026-12-29', files: [], og: 'custom-excel' }, // 종이 양식을 스스로 옮기려는 분이 찾는 글. 엑셀의 메뉴 이름이 바뀌었는지 해마다 본다
  { ...cost, date: '2026-12-29', files: [], og: 'custom-excel' }, // 맡기려는 분이 찾는 글. 다른 곳의 값은 한 해에 한 번 다시 찾아본다
  { ...schedule, date: '2026-12-23', changed: '2026-12-30', files: ['schedule'], paper: 'schedule', og: 'staff-schedule' }, // 해마다 12월에 양식의 해(scripts/blank-forms.mjs 의 YEAR)와 글의 2027년을 고친다
  { ...asking, date: '2026-12-24', files: [], og: 'parcel-orders' }, // 설 선물 주문을 받을 때 쓰는 글. 해마다 11월에 season 과 closed 의 날짜를 그 해의 설날에 맞춘다
  { ...parcels, date: '2026-12-24', changed: '2027-01-01', files: [], online: true, og: 'excel-orders' }, // 온라인에서 파는 가게를 위한 글 둘. 주문 옮기기(/excel/orders)와 송장번호 붙이기(/excel/tracking)로 이어진다
  { ...tracking, date: '2026-12-24', changed: '2027-01-01', files: [], online: true, og: 'excel-tracking' },
  { ...broken, date: '2026-12-24', files: [], og: 'excel-repair' }, // 안 열리는 파일 살리기(/excel/repair)와 CSV 바꾸기(/excel/csv)로 이어지는 글 셋. 엑셀과 윈도우의 메뉴 이름이 바뀌었는지 해마다 본다
  { ...garbled, date: '2026-12-24', files: [], og: 'excel-csv' },
  { ...unsaved, date: '2026-12-24', files: [], og: 'excel-repair' },
  { ...total, date: '2026-12-24', files: [], og: 'excel-check' }, // 여기부터 여섯은 엑셀 파일 검사(/excel/check)로 이어지는 글. 엑셀의 메뉴 이름이 바뀌었는지 해마다 본다
  { ...errors, date: '2026-12-24', files: [], og: 'excel-check' },
  { ...lookup, date: '2026-12-24', files: [], og: 'excel-check' },
  { ...loops, date: '2026-12-24', files: [], og: 'excel-check' },
  { ...slow, date: '2026-12-24', files: [], og: 'excel-check' },
  { ...links, date: '2026-12-24', files: [], og: 'excel-check' },
  { ...mask, date: '2026-12-24', files: [], og: 'excel-mask' }, // 엑셀 속 이름·전화번호 가리기(/excel/mask)로 이어지는 글
  { ...gyms, date: '2026-12-24', files: ['member-list'], paper: ['rates', 'kids'], og: 'gym-price' },
  { ...join, date: '2026-12-23', changed: '2027-01-01', files: ['member-list'], paper: ['join', 'pt', 'refund', 'rates'], og: 'signup' }, // 새해에 등록이 몰리는 철이라 위에 둔다
  { ...tablet, date: '2026-12-29', files: [], og: 'custom-sign' }, // 종이로 받던 동의서와 가입서를 태블릿으로. 전자계약 서비스의 값은 한 해에 한 번 다시 찾아본다
  { ...enroll, date: '2026-12-23', changed: '2027-01-01', files: [], paper: ['dojang', 'academy'], og: 'signup' },
  { ...cctv, date: '2026-12-23', files: [], paper: ['sign', 'policy', 'log'], og: 'shop-notice' },
  { ...pets, date: '2026-12-23', files: [], paper: ['pet', 'hotel'], og: 'consent-form' },
  { ...shops, date: '2026-12-23', changed: '2027-01-01', files: ['customer-list'], paper: ['beauty', 'gym', 'class'], og: 'consent-form' },
  { ...photo, date: '2026-12-23', files: [], paper: ['photo', 'info'], og: 'consent-form' },
  { ...order, date: '2026-12-23', files: [], paper: ['rice', 'cake', 'flower', 'day'], og: 'order-form' },
  { ...claim, date: '2026-12-24', files: [], paper: ['laundry', 'mending', 'repair'], og: 'claim-ticket' },
  { ...unclaimed, date: '2026-12-24', files: [], paper: 'unclaimed', og: 'claim-ticket' },
  { ...till, date: '2026-12-23', changed: '2027-01-01', cook: true, files: ['daily', 'cash-book'], paper: ['shift', 'till', 'month'], og: 'closing-report' },
  { ...opening, date: '2026-12-24', changed: '2026-12-31', cook: true, files: [], paper: ['opening', 'unmanned', 'empty'], og: 'checklist' },
  { ...food, date: '2026-12-24', changed: '2026-12-31', cook: true, files: ['recipe'], paper: ['fridge', 'kitchen'], og: 'checklist' },
  { ...toilet, date: '2026-12-24', files: [], paper: 'toilet', og: 'checklist' },
  { ...vending, date: '2026-12-24', files: [], paper: 'vending', og: 'checklist' }, // 별표 17 과 23 이 바뀌었는지 해마다 본다
  { ...facility, date: '2026-12-24', files: [], paper: 'facility', og: 'fire-check' }, // 양식이 바뀌면 pages/phone/fire/form.js 를 고친다. 해마다 별지 제10호서식의 개정일을 본다
  { ...fire, date: '2026-12-24', files: [], paper: 'fire', og: 'checklist' },
  { ...forklift, date: '2026-12-24', files: [], paper: ['forklift', 'machines'], og: 'checklist' },
  { ...delivery, date: '2026-12-23', changed: '2027-01-01', files: ['quote', 'statement'], paper: 'delivery' },
  { ...ncr, date: '2026-12-24', changed: '2027-01-01', files: ['quote'], paper: ['delivery', 'quote', 'receipt', 'work'], og: 'forms' }, // 인쇄 값은 한 해에 한 번 다시 찾아본다
  { ...receipt, date: '2026-12-23', changed: '2027-01-01', files: [], near: ['statement'], paper: 'receipt', og: 'delivery-receipt' },
  { ...car, date: '2026-12-23', files: ['vehicle', 'ledger'], paper: ['car', 'diary'], og: 'vehicle-log' }, // 2027년 2월에 시행령이 바뀌었는지 보고 한도 글을 다시 읽는다
  { ...expense, date: '2026-12-23', files: ['ledger'], paper: 'expense', og: 'expense-report' },
  { ...carry, date: '2026-12-23', changed: '2027-01-01', files: ['statement', 'receivables'] },
  { ...vat, date: '2026-12-23', files: ['statement', 'quote'] },
  { ...quote, date: '2026-12-23', changed: '2027-01-01', files: ['quote'], paper: 'quote' },
  { ...work, date: '2026-12-23', files: [], paper: 'work' },
  { ...stock, date: '2026-12-23', files: ['stock', 'stocktake', 'purchase-order'] },
];
