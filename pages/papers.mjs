// 인쇄해서 손으로 적는 빈 양식(PDF). scripts/blank-forms.mjs 로 만든다.
export const PAPERS = {
  delivery: { name: '거래명세서 빈 양식', note: 'A4 한 장에 두 부가 나옵니다. 위와 아래에 똑같이 적고, 잘라서 한 부씩 가지세요.', file: 'delivery-statement-blank.pdf', img: 'delivery-statement-form.png', alt: '거래명세서 빈 양식. 위쪽 절반은 받는 곳 보관용, 아래쪽 절반은 보내는 곳 보관용이다' },
  quote: { name: '견적서 빈 양식', note: 'A4 한 장입니다. 유효 기간, 돈을 받는 날, 따로 받는 비용을 적는 칸이 있습니다.', file: 'quote-form-blank.pdf', img: 'quote-form.png', alt: '견적서 빈 양식. 품목 열다섯 줄과 합계, 돈을 받는 날, 따로 받는 비용, 입금 계좌를 적는 칸이 있다' },
  work: { name: '작업확인서 빈 양식', note: 'A4 한 장입니다. 추가 작업과 남은 돈, 고객 서명을 적는 칸이 있습니다.', file: 'work-report-blank.pdf', img: 'work-report-form.png', alt: '작업확인서 빈 양식. 처음 견적, 추가 작업, 미리 받은 돈, 남은 돈, 사진 장수, 고객 서명을 적는 칸이 있다' },
  expense: { name: '지출결의서 빈 양식과 영수증 붙이는 종이', note: 'PDF 두 쪽입니다. 첫 쪽에 지출을 열여섯 줄까지 적고, 둘째 쪽에 영수증 네 장을 붙입니다. 영수증이 많으면 둘째 쪽만 더 인쇄하세요.', file: 'expense-report-blank.pdf', img: 'expense-report-form.png', alt: '지출결의서 빈 양식. 결재 칸과 날짜, 제목이 있고, 지출 열여섯 줄 아래에 받을 계좌, 합계, 돌려받을 돈을 적는 칸이 있다' },
  receipt: { name: '납품확인서, 인수증, 물품수령증 빈 양식', note: 'PDF 세 쪽이고 제목만 다릅니다. 필요한 쪽만 인쇄하세요. A4 한 장에 두 부가 나오니 잘라서 한 부씩 가지세요.', file: 'delivery-receipt-blank.pdf', img: 'delivery-receipt-form.png', alt: '납품확인서 빈 양식. 위쪽 절반은 받는 곳 보관용, 아래쪽 절반은 보내는 곳 보관용이고, 받은 상태와 받은 사람의 서명을 적는 칸이 있다' },
};
