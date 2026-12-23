import { readFileSync } from 'node:fs';
import { labelOf, neededBy } from './phone/papers/model.js';

// 인쇄해서 손으로 적는 빈 양식(PDF). scripts/blank-forms.mjs 로 만든다. wide: 가로로 뽑는 양식.
// note 는 양식 모음(/forms)과, 양식이 하나뿐인 안내 글에 나온다. 한 글에 여러 양식을 둘 때는 글(guide)의 paperNote 에 함께 적는다
export const PAPERS = {
  schedule: { name: '근무표 빈 양식, 주간과 2027년 월간', note: 'A4 가로 열네 쪽입니다. 첫 쪽은 주간이고, 다음 열두 쪽은 요일과 공휴일을 찍은 2027년 1월부터 12월까지입니다. 마지막 쪽은 아무 달에나 쓰는 월간입니다. 필요한 쪽만 인쇄하세요.', file: 'staff-schedule-blank.pdf', img: 'staff-schedule-form.png', alt: '2027년 1월 근무표 빈 양식. 날짜와 요일이 찍혀 있고, 이름 열두 줄과 근무 시간을 적는 칸이 있다', wide: true },
  rice: { name: '떡집 주문서', note: 'A4 한 장에 주문 두 건을 적습니다. 왼쪽은 가게에 두고, 오른쪽은 잘라서 손님에게 드리세요.', file: 'order-rice-cake-blank.pdf', img: 'order-rice-cake-form.png', alt: '떡집 주문서 빈 양식. 찾는 날과 시각, 손님, 품목 여섯 줄, 부탁한 말, 합계와 남은 돈을 적는 칸이 있고, 오른쪽에 손님에게 떼어 줄 쪽지가 붙어 있다' },
  cake: { name: '케이크 주문서', note: 'A4 한 장에 주문 두 건을 적습니다. 왼쪽은 가게에 두고, 오른쪽은 잘라서 손님에게 드리세요.', file: 'order-cake-blank.pdf', img: 'order-cake-form.png', alt: '케이크 주문서 빈 양식. 종류와 맛, 크기, 케이크에 쓸 글, 색과 그림, 초의 수, 뺄 것을 적는 칸이 있고, 오른쪽에 손님에게 떼어 줄 쪽지가 붙어 있다' },
  flower: { name: '꽃집 주문서', note: 'A4 한 장에 주문 두 건을 적습니다. 왼쪽은 가게에 두고, 오른쪽은 잘라서 손님에게 드리세요.', file: 'order-flower-blank.pdf', img: 'order-flower-form.png', alt: '꽃 주문서 빈 양식. 주문한 분과 받는 분, 배달할 곳, 꽃의 종류와 색, 리본에 쓸 글과 보내는 이름을 적는 칸이 있고, 오른쪽에 손님에게 떼어 줄 쪽지가 붙어 있다' },
  day: { name: '하루치 예약 장부', note: '하루치 주문을 시각 순서로 옮겨 적습니다. A4 한 장입니다.', file: 'order-day-blank.pdf', img: 'order-day-form.png', alt: '하루치 예약 장부 빈 양식. 시각, 손님과 전화, 품목과 수량, 부탁한 말, 남은 돈, 드림을 적는 줄이 있다' },
  laundry: { name: '세탁물 인수증', note: 'A4 한 장에 두 벌이 있습니다. 왼쪽은 손님에게 드리고, 오른쪽 위는 가게에 두고, 오른쪽 아래 번호표는 물건에 붙입니다.', file: 'claim-laundry-blank.pdf', img: 'claim-laundry-form.png', alt: '세탁물 인수증 빈 양식. 왼쪽 손님용에 맡은 날과 찾는 날, 손님, 맡은 것 다섯 줄, 살펴본 흠, 산 값과 산 때, 남은 돈을 적는 칸이 있고, 오른쪽에 가게용과 물건에 붙이는 번호표가 있다' },
  mending: { name: '수선 접수증', note: 'A4 한 장에 두 벌이 있습니다. 왼쪽은 손님에게 드리고, 오른쪽 위는 가게에 두고, 오른쪽 아래 번호표는 물건에 붙입니다.', file: 'claim-mending-blank.pdf', img: 'claim-mending-form.png', alt: '수선 접수증 빈 양식. 왼쪽 손님용에 맡은 것과 할 일, 치수, 값을 적는 줄 여섯 개와 살펴본 흠, 부탁한 말을 적는 칸이 있고, 오른쪽에 가게용과 물건에 붙이는 번호표가 있다' },
  repair: { name: '수리 접수증', note: 'A4 한 장에 두 벌이 있습니다. 왼쪽은 손님에게 드리고, 오른쪽 위는 가게에 두고, 오른쪽 아래 번호표는 물건에 붙입니다.', file: 'claim-repair-blank.pdf', img: 'claim-repair-form.png', alt: '수리 접수증 빈 양식. 왼쪽 손님용에 맡은 것과 제조번호, 어디가 안 되는지, 함께 맡긴 것, 겉모습, 안의 자료, 수리비를 적는 칸이 있고, 오른쪽에 가게용과 물건에 붙이는 번호표가 있다' },
  unclaimed: { name: '찾아가지 않은 세탁물 안내문', note: '벽에 붙이는 A4 안내문입니다. 접수 번호와 맡기신 날, 맡기신 것을 열 줄 적습니다. 이름과 전화번호를 적는 칸은 일부러 두지 않았습니다.', file: 'claim-notice-blank.pdf', img: 'claim-notice-form.png', alt: '찾아가지 않은 세탁물 안내문 빈 양식. 옷걸이 그림과 큰 제목 아래에 접수 번호와 맡기신 날, 맡기신 것을 적는 표가 있음' },
  shift: { name: '시재 점검표', note: '근무를 바꿀 때마다 옆 칸에 적어서 한 장에 네 번 씁니다.', file: 'till-shift-blank.pdf', img: 'till-shift-form.png', alt: '시재 점검표 빈 양식. 날짜와 시각 아래에 5만원부터 10원까지 개수와 금액을 적는 칸이 네 번 있다' },
  till: { name: '마감 정산표', note: 'A4 한 장에 이틀치가 나옵니다.', file: 'till-day-blank.pdf', img: 'till-day-form.png', alt: '마감 정산표 빈 양식. 왼쪽에 지폐와 동전의 개수와 금액, 오른쪽에 현금, 카드, 계좌이체 매출과 있어야 할 돈, 아래에 차이와 내일 쓸 돈을 적는 칸이 있다' },
  month: { name: '한 달 마감 장부', note: '한 달치를 하루 한 줄로 적습니다. A4 한 장입니다.', file: 'till-month-blank.pdf', img: 'till-month-form.png', alt: '마감 장부 빈 양식. 1일부터 31일까지 현금, 카드, 계좌이체, 매출 합계, 모자란 돈이나 남은 돈, 뺀 돈을 적는 줄이 있다' },
  seol: { name: '설날 휴무 안내문', note: '세 쪽이니 맞는 것만 인쇄하세요. 연휴 내내 쉴 때, 설날 하루만 쉴 때, 날마다 적어 넣을 때 쓰는 것입니다.', file: 'closed-seol-blank.pdf', img: 'closed-seol-form.png', alt: '2027년 설날 휴무 안내문. 붉은 테두리 안에 해 그림과 큰 제목이 있고, 2월 6일 토요일부터 9일 화요일까지 휴무라고 찍혀 있음' },
  closed: { name: '휴무 안내문', note: '두 쪽이고 제목만 다릅니다. 앞은 휴무 안내, 뒤는 임시 휴무 안내입니다.', file: 'closed-days-blank.pdf', img: 'closed-days-form.png', alt: '휴무 안내문 빈 양식. 달력 그림과 큰 제목 아래에 쉬는 첫날과 마지막 날을 적는 칸이 있음' },
  hours: { name: '영업시간 안내문', note: '요일마다 여닫는 시각을 적어 문에 붙입니다. A4 한 장입니다.', file: 'open-hours-blank.pdf', img: 'open-hours-form.png', alt: '영업시간 안내문 빈 양식. 시계 그림과 큰 제목 아래에 월요일부터 요일마다 여닫는 시각을 적는 칸이 있음' },
  rise: { name: '가격 변경 안내문', note: '품목마다 지금 값과 바뀌는 값을 적어 붙입니다. A4 한 장입니다.', file: 'price-change-blank.pdf', img: 'price-change-form.png', alt: '가격 변경 안내문 빈 양식. 큰 제목 아래에 바뀌는 날을 적는 자리와, 품목마다 지금 값과 바뀌는 값을 적는 표가 있음' },
  prices: { name: '가격표', note: '품목과 값을 두 줄로 적어 붙입니다. A4 한 장입니다.', file: 'price-list-blank.pdf', img: 'price-list-form.png', alt: '가격표 빈 양식. 큰 제목 아래에 품목과 값을 두 줄로 나란히 적는 표가 있음' },
  tuition: { name: '교습비 변경 안내', note: '학원과 교습소에서 학부모님께 나눠 드립니다. A4 한 장입니다.', file: 'price-tuition-blank.pdf', img: 'price-tuition-form.png', alt: '학부모님께 드리는 교습비 변경 안내 빈 양식. 인사말 아래에 언제부터인지 적는 자리와, 과정마다 지금 교습비와 바뀌는 교습비를 적는 표가 있음' },
  kids: { name: '어린이 체육 교실 요금표', note: '어린이 체육 교실의 수업료와 환불 기준을 적어 붙입니다. A4 한 장입니다.', file: 'price-kids-blank.pdf', img: 'price-kids-form.png', alt: '어린이 체육 교실의 수업료와 환불 기준 게시물 빈 양식. 공 그림과 큰 제목 아래에 수업과 기간, 수업료를 적는 표가 있음' },
  rates: { name: '헬스장·필라테스 요금표', note: '이용요금과 환불 기준, 보증보험을 적어 접수대 옆에 붙입니다. A4 한 장입니다.', file: 'price-gym-blank.pdf', img: 'price-gym-form.png', alt: '헬스장과 필라테스의 이용요금과 환불 기준 게시물 빈 양식. 아령 그림과 큰 제목 아래에 회원권과 기간, 요금을 적는 표가 있음' },
  away: { name: '잠시 외출, 재료 소진', note: '두 쪽입니다. 앞은 잠시 자리를 비울 때, 뒤는 재료가 떨어졌을 때 씁니다. 반으로 잘라 쓰세요.', file: 'away-card-blank.pdf', img: 'away-card-form.png', alt: '잠시 자리를 비웠습니다 안내문 빈 양식. 돌아올 시각과 전화번호를 적는 칸이 있음' },
  sign: { name: 'CCTV 안내판', note: '두 쪽입니다. 첫 쪽은 A4 한 장짜리이고, 둘째 쪽은 반으로 잘라 두 곳에 붙입니다.', file: 'cctv-sign-blank.pdf', img: 'cctv-sign-form.png', alt: 'CCTV 촬영 중 안내판 빈 양식. 카메라 그림과 큰 제목 아래에 설치 목적과 장소, 촬영 범위와 시간, 관리책임자 연락처를 적는 칸이 있다' },
  policy: { name: '운영·관리 방침', note: '설치 목적과 위치, 보관 기간처럼 여덟 가지를 적습니다. A4 한 장입니다.', file: 'cctv-policy-blank.pdf', img: 'cctv-policy-form.png', alt: 'CCTV 운영·관리 방침 빈 양식. 설치 근거와 목적, 대수와 위치, 관리책임자, 보관 기간처럼 여덟 가지를 적는 표가 있다' },
  pet: { name: '애견 미용 동의서', note: '묻는 말과 알려 드릴 말이 적혀 있어서 빈칸에 적고 서명만 받으면 됩니다. A4 한 장입니다.', file: 'consent-pet-blank.pdf', img: 'consent-pet-form.png', alt: '애견 미용 동의서 빈 양식. 보호자와 반려견, 예방접종, 원하는 모양을 적는 표 아래에 아픈 곳과 피부, 성격을 예와 아니요로 묻는 말이 있다' },
  hotel: { name: '애견 호텔 계약서와 동의서', note: '계약서와 동의서가 한 장에 있습니다. 애견 유치원에서도 쓸 수 있습니다.', file: 'consent-hotel-blank.pdf', img: 'consent-hotel-form.png', alt: '애견 호텔 계약서와 동의서 빈 양식. 상호와 영업 등록번호, 보호자와 반려견, 맡기는 날과 데려가는 날, 요금, 먹이와 약을 적는 표가 있다' },
  beauty: { name: '시술 동의서', note: '속눈썹, 네일, 피부 관리에 씁니다. A4 한 장입니다.', file: 'consent-beauty-blank.pdf', img: 'consent-beauty-form.png', alt: '속눈썹, 네일, 피부 관리 시술 동의서 빈 양식. 이름과 전화번호, 받을 시술을 고르는 표 아래에 알레르기와 치료, 약을 예와 아니요로 묻는 말이 있다' },
  gym: { name: '운동 전 확인서', note: '필라테스나 PT를 시작하기 전에 몸 상태를 묻습니다. A4 한 장입니다.', file: 'consent-gym-blank.pdf', img: 'consent-gym-form.png', alt: '필라테스와 PT 운동 전 확인서 빈 양식. 이름과 전화번호, 급할 때 연락할 분을 적는 표 아래에 의사의 말, 가슴 통증, 아픈 곳을 예와 아니요로 묻는 말이 있다' },
  class: { name: '체험 참가 동의서', note: '공방 체험에 씁니다. 보호자가 적고 서명하는 줄이 있습니다. A4 한 장입니다.', file: 'consent-class-blank.pdf', img: 'consent-class-form.png', alt: '공방 체험 참가 동의서 빈 양식. 참가하는 분과 체험 이름, 날짜를 적는 표 아래에 알레르기와 건강을 묻는 말과 안전 안내가 있다' },
  photo: { name: '초상권 동의서', note: '올릴 곳과 기간, 얼굴이 나와도 되는지를 손님이 고릅니다. A4 한 장입니다.', file: 'consent-photo-blank.pdf', img: 'consent-photo-form.png', alt: '사진·영상 사용 동의서 빈 양식. 써도 되는 곳, 얼굴이 나와도 되는지, 쓰는 기간을 고르는 칸이 있다' },
  info: { name: '개인정보 동의서', note: '광고 문자를 받을지는 따로 표시하게 되어 있습니다. A4 한 장입니다.', file: 'consent-privacy-blank.pdf', img: 'consent-privacy-form.png', alt: '개인정보 수집·이용 동의서 빈 양식. 쓰는 까닭과 받는 것, 기간이 적혀 있고, 광고 문자 받기에 따로 표시하는 칸이 있다' },
  join: { name: '필라테스 회원가입서', note: '회원가입서와 이용계약서가 한 장에 있습니다. 같은 것을 두 장 뽑아 한 장은 회원에게 드리세요.', file: 'signup-pilates-blank.pdf', img: 'signup-pilates-form.png', alt: '필라테스 회원가입서와 이용계약서 빈 양식. 상호와 대표자, 회원 이름을 적는 표 아래에 수업 종류와 횟수, 1회 값, 모두 내실 돈, 시작하는 날과 끝나는 날을 적는 칸이 있다' },
  pt: { name: '헬스장·PT 계약서', note: '헬스장 이용, PT, 락커를 한 장에 적습니다. 같은 것을 두 장 뽑아 한 장은 회원에게 드리세요.', file: 'signup-gym-blank.pdf', img: 'signup-gym-form.png', alt: '헬스장과 PT 회원가입서와 이용계약서 빈 양식. 헬스장 이용, PT, 락커마다 기간이나 횟수, 하루 값이나 1회 값, 내실 돈을 적는 표가 있다' },
  refund: { name: '해지·환불 신청서', note: '돌려 드릴 돈을 계산하는 표가 있습니다. 아래쪽은 손님께 떼어 드리는 접수증입니다.', file: 'signup-refund-blank.pdf', img: 'signup-refund-form.png', alt: '회원권 해지·환불 신청서 빈 양식. 그만두는 날과 까닭을 적는 표 아래에 내신 돈, 이용하신 만큼, 위약금, 받으신 물건의 값을 적어 돌려 드릴 돈을 계산하는 표가 있다' },
  dojang: { name: '입관원서', note: '태권도장, 합기도, 검도, 주짓수, 축구 교실에서 씁니다. A4 한 장입니다.', file: 'signup-dojang-blank.pdf', img: 'signup-dojang-form.png', alt: '태권도장 입관원서 빈 양식. 도장과 다닐 사람, 보호자, 다른 연락처를 적는 표 아래에 요일과 시각, 한 달 수련비, 입관비와 도복값을 적는 칸이 있다' },
  academy: { name: '수강신청서', note: '학원과 교습소에서 씁니다. 돌려주는 돈의 기준이 학원법대로 적혀 있습니다. A4 한 장입니다.', file: 'signup-academy-blank.pdf', img: 'signup-academy-form.png', alt: '학원 수강신청서 빈 양식. 학원과 학생, 보호자를 적는 표 아래에 과목과 반, 요일과 시각, 기간, 교습비를 적는 칸이 있다' },
  car: { name: '업무용승용차 운행기록부', note: '두 쪽입니다. 첫 쪽에 하루 한 줄로 한 달을 적고, 둘째 쪽에 열두 달과 차에 든 돈을 모읍니다.', file: 'vehicle-log-blank.pdf', img: 'vehicle-log-form.png', alt: '업무용승용차 운행기록부 빈 양식. 위에 상호와 차종, 자동차등록번호를 적고, 아래에 날짜마다 사용자와 주행 전후 계기판, 주행거리, 출퇴근용과 일반 업무용 거리를 적는 줄이 있다' },
  diary: { name: '차량 운행일지', note: '두 쪽입니다. 회사에서 관리하는 화물차나 승합차에 쓰고, 둘째 쪽은 정비 기록입니다.', file: 'vehicle-diary-blank.pdf', img: 'vehicle-diary-form.png', alt: '차량 운행일지 빈 양식. 결재 칸이 있고, 날짜마다 운전한 사람과 떠나고 돌아온 시각, 간 곳과 한 일, 계기판, 기름값과 통행료를 적는 줄이 열다섯 개 있다' },
  log: { name: '영상 관리대장', note: '영상을 보여 주거나 사본을 준 일을 적어 둡니다. A4 가로 한 장입니다.', file: 'cctv-log-blank.pdf', img: 'cctv-log-form.png', alt: 'CCTV 영상 관리대장 빈 양식. 영상을 보여 주거나 사본을 준 날짜와 시각, 어느 영상인지, 누구에게 왜 그랬는지를 적는 줄이 열 개 있다' },
  risk: { name: '위험성평가표', note: '위험을 찾은 데서 고친 데까지 한 줄에 적습니다. A4 가로 한 장에 열 줄이 있습니다.', file: 'safety-risk-blank.pdf', img: 'safety-risk-form.png', alt: '위험성평가표 빈 양식. 작업과 평가한 날, 함께한 사람, 담당자가 있고, 위험 요인과 지금 하고 있는 조치, 위험성 상·중·하, 줄일 대책, 맡은 사람, 끝낸 날을 적는 줄이 열 개 있다' },
  rule: { name: '위험성평가 실시규정', note: 'A4 한 장입니다. 맡은 사람과 하는 때를 채우고 대표가 서명합니다. 직원이 5명 이상일 때 만듭니다.', file: 'safety-rule-blank.pdf', img: 'safety-rule-form.png', alt: '위험성평가 실시규정 빈 양식. 목적과 방법, 맡은 사람과 할 일, 하는 때, 근로자의 참여, 알리는 방법, 보관하는 방법이 차례로 있다' },
  tbm: { name: '작업 전 안전회의(TBM) 일지', note: '두 쪽입니다. 첫 쪽은 하루치이고 서명 칸이 서른둘 있습니다. 둘째 쪽은 한 달 동안 한 시간을 더하는 표입니다.', file: 'safety-tbm-blank.pdf', img: 'safety-tbm-form.png', alt: '작업 전 안전회의(TBM) 일지 빈 양식. 날짜와 장소, 시각, 진행한 사람과 모인 사람, 오늘 할 일이 있고 조심할 것과 막는 방법을 적는 줄이 여섯 개 있다' },
  lesson: { name: '안전보건교육 일지', note: '정기교육, 채용할 때와 일이 바뀔 때 하는 교육, 특별교육에 두루 씁니다. 서른 명까지 이름과 서명을 받습니다.', file: 'safety-education-blank.pdf', img: 'safety-education-form.png', alt: '안전보건교육 일지 빈 양식. 교육한 날과 시각, 종류, 방법, 가르친 사람, 받을 사람과 받은 사람, 교육한 내용을 적는다' },
  delivery: { name: '거래명세서 빈 양식', note: 'A4 한 장에 두 부가 나옵니다. 위와 아래에 똑같이 적고, 잘라서 한 부씩 가지세요.', file: 'delivery-statement-blank.pdf', img: 'delivery-statement-form.png', alt: '거래명세서 빈 양식. 위쪽 절반은 받는 곳 보관용, 아래쪽 절반은 보내는 곳 보관용이다' },
  quote: { name: '견적서 빈 양식', note: 'A4 한 장입니다. 유효 기간, 돈을 받는 날, 따로 받는 비용을 적는 칸이 있습니다.', file: 'quote-form-blank.pdf', img: 'quote-form.png', alt: '견적서 빈 양식. 품목 열다섯 줄과 합계, 돈을 받는 날, 따로 받는 비용, 입금 계좌를 적는 칸이 있다' },
  work: { name: '작업확인서 빈 양식', note: 'A4 한 장입니다. 추가 작업과 남은 돈, 고객 서명을 적는 칸이 있습니다.', file: 'work-report-blank.pdf', img: 'work-report-form.png', alt: '작업확인서 빈 양식. 처음 견적, 추가 작업, 미리 받은 돈, 남은 돈, 사진 장수, 고객 서명을 적는 칸이 있다' },
  expense: { name: '지출결의서 빈 양식과 영수증 붙이는 종이', note: 'PDF 두 쪽입니다. 첫 쪽에 지출을 열여섯 줄까지 적고, 둘째 쪽에 영수증 네 장을 붙입니다. 영수증이 많으면 둘째 쪽만 더 인쇄하세요.', file: 'expense-report-blank.pdf', img: 'expense-report-form.png', alt: '지출결의서 빈 양식. 결재 칸과 날짜, 제목이 있고, 지출 열여섯 줄 아래에 받을 계좌, 합계, 돌려받을 돈을 적는 칸이 있다' },
  receipt: { name: '납품확인서, 인수증, 물품수령증 빈 양식', note: 'PDF 세 쪽이고 제목만 다릅니다. 필요한 쪽만 인쇄하세요. A4 한 장에 두 부가 나오니 잘라서 한 부씩 가지세요.', file: 'delivery-receipt-blank.pdf', img: 'delivery-receipt-form.png', alt: '납품확인서 빈 양식. 위쪽 절반은 받는 곳 보관용, 아래쪽 절반은 보내는 곳 보관용이고, 받은 상태와 받은 사람의 서명을 적는 칸이 있다' },
};

// 양식 모음(/forms)에서 이름을 찍어 받을 수 있는 양식이면 단추에 적을 말, 찍을 자리가 없으면 ''
const OWN = JSON.parse(readFileSync(new URL('./papers-own.json', import.meta.url), 'utf-8')); // scripts/blank-own.mjs 를 보라
export function putName(key, tail = '넣기') {
  const [first] = neededBy(OWN[PAPERS[key].file].places);
  return first ? `${labelOf(key, first)} ${tail}` : '';
}
