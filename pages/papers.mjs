// 인쇄해서 손으로 적는 빈 양식(PDF). scripts/blank-forms.mjs 로 만든다. wide: 가로로 뽑는 양식. 한 글에 여러 양식을 둘 때는 note 를 글(guide)의 paperNote 에 적는다
export const PAPERS = {
  schedule: { name: '근무표 빈 양식, 주간과 2027년 월간', note: 'A4 가로 열네 쪽입니다. 첫 쪽은 주간이고, 다음 열두 쪽은 요일과 공휴일을 찍은 2027년 1월부터 12월까지입니다. 마지막 쪽은 아무 달에나 쓰는 월간입니다. 필요한 쪽만 인쇄하세요.', file: 'staff-schedule-blank.pdf', img: 'staff-schedule-form.png', alt: '2027년 1월 근무표 빈 양식. 날짜와 요일이 찍혀 있고, 이름 열두 줄과 근무 시간을 적는 칸이 있다', wide: true },
  rice: { name: '떡집 주문서', file: 'order-rice-cake-blank.pdf', img: 'order-rice-cake-form.png', alt: '떡집 주문서 빈 양식. 찾는 날과 시각, 손님, 품목 여섯 줄, 부탁한 말, 합계와 남은 돈을 적는 칸이 있고, 오른쪽에 손님에게 떼어 줄 쪽지가 붙어 있다' },
  cake: { name: '케이크 주문서', file: 'order-cake-blank.pdf', img: 'order-cake-form.png', alt: '케이크 주문서 빈 양식. 종류와 맛, 크기, 케이크에 쓸 글, 색과 그림, 초의 수, 뺄 것을 적는 칸이 있고, 오른쪽에 손님에게 떼어 줄 쪽지가 붙어 있다' },
  flower: { name: '꽃집 주문서', file: 'order-flower-blank.pdf', img: 'order-flower-form.png', alt: '꽃 주문서 빈 양식. 주문한 분과 받는 분, 배달할 곳, 꽃의 종류와 색, 리본에 쓸 글과 보내는 이름을 적는 칸이 있고, 오른쪽에 손님에게 떼어 줄 쪽지가 붙어 있다' },
  day: { name: '하루치 예약 장부', file: 'order-day-blank.pdf', img: 'order-day-form.png', alt: '하루치 예약 장부 빈 양식. 시각, 손님과 전화, 품목과 수량, 부탁한 말, 남은 돈, 드림을 적는 줄이 있다' },
  shift: { name: '시재 점검표', file: 'till-shift-blank.pdf', img: 'till-shift-form.png', alt: '시재 점검표 빈 양식. 날짜와 시각 아래에 5만원부터 10원까지 개수와 금액을 적는 칸이 네 번 있다' },
  till: { name: '마감 정산표', file: 'till-day-blank.pdf', img: 'till-day-form.png', alt: '마감 정산표 빈 양식. 왼쪽에 지폐와 동전의 개수와 금액, 오른쪽에 현금, 카드, 계좌이체 매출과 있어야 할 돈, 아래에 차이와 내일 쓸 돈을 적는 칸이 있다' },
  month: { name: '한 달 마감 장부', file: 'till-month-blank.pdf', img: 'till-month-form.png', alt: '마감 장부 빈 양식. 1일부터 31일까지 현금, 카드, 계좌이체, 매출 합계, 모자란 돈이나 남은 돈, 뺀 돈을 적는 줄이 있다' },
  sign: { name: 'CCTV 안내판', file: 'cctv-sign-blank.pdf', img: 'cctv-sign-form.png', alt: 'CCTV 촬영 중 안내판 빈 양식. 카메라 그림과 큰 제목 아래에 설치 목적과 장소, 촬영 범위와 시간, 관리책임자 연락처를 적는 칸이 있다' },
  policy: { name: '운영·관리 방침', file: 'cctv-policy-blank.pdf', img: 'cctv-policy-form.png', alt: 'CCTV 운영·관리 방침 빈 양식. 설치 근거와 목적, 대수와 위치, 관리책임자, 보관 기간처럼 여덟 가지를 적는 표가 있다' },
  log: { name: '영상 관리대장', file: 'cctv-log-blank.pdf', img: 'cctv-log-form.png', alt: 'CCTV 영상 관리대장 빈 양식. 영상을 보여 주거나 사본을 준 날짜와 시각, 어느 영상인지, 누구에게 왜 그랬는지를 적는 줄이 열 개 있다' },
  delivery: { name: '거래명세서 빈 양식', note: 'A4 한 장에 두 부가 나옵니다. 위와 아래에 똑같이 적고, 잘라서 한 부씩 가지세요.', file: 'delivery-statement-blank.pdf', img: 'delivery-statement-form.png', alt: '거래명세서 빈 양식. 위쪽 절반은 받는 곳 보관용, 아래쪽 절반은 보내는 곳 보관용이다' },
  quote: { name: '견적서 빈 양식', note: 'A4 한 장입니다. 유효 기간, 돈을 받는 날, 따로 받는 비용을 적는 칸이 있습니다.', file: 'quote-form-blank.pdf', img: 'quote-form.png', alt: '견적서 빈 양식. 품목 열다섯 줄과 합계, 돈을 받는 날, 따로 받는 비용, 입금 계좌를 적는 칸이 있다' },
  work: { name: '작업확인서 빈 양식', note: 'A4 한 장입니다. 추가 작업과 남은 돈, 고객 서명을 적는 칸이 있습니다.', file: 'work-report-blank.pdf', img: 'work-report-form.png', alt: '작업확인서 빈 양식. 처음 견적, 추가 작업, 미리 받은 돈, 남은 돈, 사진 장수, 고객 서명을 적는 칸이 있다' },
  expense: { name: '지출결의서 빈 양식과 영수증 붙이는 종이', note: 'PDF 두 쪽입니다. 첫 쪽에 지출을 열여섯 줄까지 적고, 둘째 쪽에 영수증 네 장을 붙입니다. 영수증이 많으면 둘째 쪽만 더 인쇄하세요.', file: 'expense-report-blank.pdf', img: 'expense-report-form.png', alt: '지출결의서 빈 양식. 결재 칸과 날짜, 제목이 있고, 지출 열여섯 줄 아래에 받을 계좌, 합계, 돌려받을 돈을 적는 칸이 있다' },
  receipt: { name: '납품확인서, 인수증, 물품수령증 빈 양식', note: 'PDF 세 쪽이고 제목만 다릅니다. 필요한 쪽만 인쇄하세요. A4 한 장에 두 부가 나오니 잘라서 한 부씩 가지세요.', file: 'delivery-receipt-blank.pdf', img: 'delivery-receipt-form.png', alt: '납품확인서 빈 양식. 위쪽 절반은 받는 곳 보관용, 아래쪽 절반은 보내는 곳 보관용이고, 받은 상태와 받은 사람의 서명을 적는 칸이 있다' },
};
