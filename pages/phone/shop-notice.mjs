// 가게 안내문 쪽: 검색으로 온 사람이 읽을 글과 본보기 그림, 도구가 들어갈 자리
import { BUSINESS } from '../config.mjs';
import { asset, esc } from '../lib.mjs';
import { COLORS, FONTS } from './notice/looks.js';
import { WHATS } from './notice/model.js';
import { SCENES } from './notice/scenes.js';
import { able, asked, beside, formPage, order } from './page.mjs';

// 본보기 그림: [이름, 그림을 말로 한 것, 색, 글씨]. 인사는 색 자리에 그림의 이름을 적는다. 누르면 그 모양으로 만드는 화면이 열린다. 도구로 만든 그림 그대로다(지어낸 가게)
const PICS = {
  month: ['휴무 달력', '1월 휴무 달력 안내문. 매주 월요일과 1일, 14일에 휴무라고 칠해져 있고 24일에는 18시까지라고 적혀 있다', 'cream', 'jua'],
  newyear: ['새해 휴무 안내문', '새해 휴무 안내문. 1월 1일 하루 쉬고 1월 2일 오전 11시부터 문을 연다고 적혀 있다', 'black', 'batang'],
  seol: ['설날 휴무 안내문', '설날 휴무 안내문. 2월 6일부터 9일까지 쉬고 10일 오전 10시부터 문을 연다고 적혀 있다', 'red', 'batang'],
  stop: ['임시 휴무 안내문', '임시 휴무 안내문. 1월 14일과 15일에 쉬고 16일부터 문을 연다고 적혀 있다', 'pink', 'jua'],
  hello: ['새해 인사', '새해 인사 그림. 바다 위로 붉은 해가 떠오르고, 새해 복 많이 받으세요라는 글 아래에 초록세탁소 드림이라고 적혀 있다', 'sunrise', 'batang'],
  lunar: ['설날 인사', '설날 인사 그림. 복주머니 셋이 놓여 있고, 즐거운 설 보내세요라는 글 아래에 받는 분과 보내는 가게 이름이 적혀 있다', 'pouch', 'batang'],
  hours: ['영업시간 안내문', '영업시간 안내문. 화요일부터 일요일까지 11시부터 21시, 월요일은 쉽니다, 브레이크타임과 마지막 주문 시각이 표로 적혀 있다', 'white', 'black'],
  price: ['가격 변경 안내문', '가격 변경 안내문. 1월 1일부터 바뀐다는 말 아래에 아메리카노 3,500원에서 4,000원처럼 네 가지 음료의 지금 값과 바뀌는 값이 나란히 적혀 있다', 'green', 'jua'],
  menu: ['가격표', '미용실 가격표. 컷, 펌과 염색이라는 작은 제목 아래에 품목과 값이 한 줄씩 적혀 있다', 'gray', 'batang'],
  cctv: ['CCTV 안내판', 'CCTV 촬영 중 안내판. 설치 목적과 장소, 촬영 범위와 시간, 관리책임자 연락처가 표로 적혀 있다', 'white', 'black'],
  wifi: ['와이파이 안내문', '와이파이 안내문. 카메라로 비추는 QR 그림과 와이파이 이름, 비밀번호가 적혀 있다', 'sky', 'jua'],
  soldout: ['재료 소진 안내문', '오늘 영업을 마칩니다 안내문. 준비한 재료가 모두 떨어졌다고 적혀 있다', 'green', 'black'],
};
function shot(what, eager) {
  const [name, alt, color, font] = PICS[what];
  const greet = color in SCENES;
  return `<button type="button" data-make="${what}" data-${greet ? 'scene' : 'color'}="${color}" data-font="${font}" aria-label="${name} 만들기"><img src="${asset(`img/${greet ? `greeting-${color}` : `shop-notice-${what}`}.webp`)}" width="640" height="640" alt="${esc(alt)}"${eager ? '' : ' loading="lazy"'}></button>`;
}
const strip = `<div class="strip">${['month', 'hello', 'cctv'].map(what => shot(what, true)).join('')}</div>`;
const gallery = `<h2>이런 그림이 나옵니다</h2>
<p>마음에 드는 것을 누르면 그 모양으로 시작합니다.</p>
<div class="gallery">${Object.entries(PICS).map(([what, [name]]) => `<figure>${shot(what)}<figcaption>${name}</figcaption></figure>`).join('')}</div>`;

const many = n => ['', '', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][n];
const steps = [
  '무엇을 만들지 고릅니다. 휴무 달력, 명절과 임시 휴무, 새해 인사, 영업시간, 가격 변경, CCTV 안내판처럼 <b>가게에서 쓰는 것을 모아</b> 두었습니다.',
  '쉬는 요일과 날짜를 누르거나 품목과 값을 적습니다. <b>제목과 글은 채워져 있어서</b> 고칠 것만 고치면 됩니다.',
  `그림이 나오면 색 ${many(Object.keys(COLORS).length)} 가지와 글씨 네 가지 가운데 고릅니다.`,
  '인스타그램과 네이버, 카카오톡에는 <b>그림으로</b> 보내고, 문에 붙일 것은 <b>A4 PDF</b>로 뽑습니다.',
  '다음 달에는 만들어 둔 달력에서 <b>\'2월 것 만들기\'</b>처럼 적힌 줄을 누릅니다. 쉬는 요일과 모양이 그대로 이어집니다.',
];

const does = [
  '매주 쉬는 요일을 고르면 달력이 저절로 칠해집니다. 다르게 하는 날은 날짜를 눌러 하루씩 바꿉니다.',
  '설날과 추석, 새해 첫날은 2027년 날짜가 채워져 있습니다. 며칠을 쉬는지 고치면 다시 여는 날도 저절로 바뀝니다.',
  '새해와 설날, 연말 인사도 그림으로 만듭니다. 가게 이름이 들어가고, 받는 분만 바꿔 가며 거래처마다 따로 만들 수 있습니다. 보낼 글은 <a href="/guide/new-year-greetings-for-shops">인사말 모음</a>에 있습니다.',
  '영업시간은 요일마다 다르게 적고, 쉬는 시간과 마지막 주문까지 한 장에 넣습니다.',
  '가격 변경 안내문에는 품목마다 지금 값과 바뀌는 값이 나란히 들어갑니다. 바뀐 값으로 새 가격표도 이어서 만들고, 다음에 올릴 때는 지금 값이 채워져 있습니다.',
  '헬스장과 요가, 필라테스가 가게 안에 꼭 붙여야 하는 <a href="/guide/price-notice-for-gyms">요금표</a>도 만듭니다. 회원권의 값과 환불 기준, 보증보험에 들었는지가 한 장에 들어갑니다.',
  'CCTV 안내판에는 법에서 적으라고 한 다섯 가지가 모두 들어갑니다. 안내판과 함께 있어야 하는 운영·관리 방침도 빈칸만 채우면 A4 한 장으로 나옵니다.',
  '와이파이 안내문에는 손님이 휴대폰 카메라로 비추면 연결되는 QR 그림을 넣습니다.',
  '인스타그램에 맞는 네모난 그림, 스토리에 맞는 긴 그림, 문에 붙일 A4로 바꿔 가며 뽑습니다.',
  '같은 내용을 글로도 복사해서 인스타그램 글이나 단체방에 붙여 넣습니다.',
];
const not = [
  '사진은 넣을 수 없습니다. 글과 색으로만 만듭니다.',
  '금연구역 표지는 넣지 않았습니다. 표지의 기준이 국민건강증진법 시행규칙에 따로 정해져 있습니다.',
  '만든 안내문은 만든 휴대폰에만 있습니다. 여러 사람이 함께 고칠 수 없습니다.',
];

// 휴무 안내 문구. 짧게 붙여 넣을 말을 찾아온 사람이 그대로 쓴다
const PHRASES = [
  ['stop', '임시 휴무', '가게 사정으로 1월 14일(목) 하루 쉽니다. 찾아 주신 분께 죄송합니다. 15일(금)부터 다시 문을 엽니다.'],
  ['newyear', '새해 첫날', '1월 1일(금) 하루 쉽니다. 2일(토) 오전 11시부터 문을 엽니다. 새해 복 많이 받으세요.'],
  ['seol', '설날', '2월 6일(토)부터 9일(화)까지 쉽니다. 10일(수)부터 문을 엽니다. 새해 복 많이 받으시고, 가족과 함께 따뜻한 설 보내세요.'],
  ['summer', '여름휴가', '7월 26일(월)부터 8월 1일(일)까지 여름휴가입니다. 잘 쉬고 건강한 모습으로 뵙겠습니다.'],
  ['mourn', '가족상', '가족상으로 1월 14일(목)부터 16일(토)까지 문을 닫습니다. 너그럽게 이해해 주시면 고맙겠습니다.'],
  ['works', '내부 공사', '1월 5일(화)부터 8일(금)까지 가게 안을 고칩니다. 더 편한 가게로 다시 찾아뵙겠습니다.'],
  ['soldout', '재료 소진', '준비한 재료가 모두 떨어져서 오늘 영업을 마칩니다. 내일 오전 11시에 다시 열겠습니다.'],
];
const phrases = `<h2>휴무 안내 문구</h2>
<p>날짜만 바꿔서 그대로 쓰셔도 됩니다. 아래 글을 누르면 그 안내문을 만드는 화면이 열립니다.</p>
<div class="phrases">${PHRASES.map(([what, name, text]) => `<button type="button" data-make="${what}"><b>${name}</b><span>${text}</span></button>`).join('')}</div>
<p style="margin-top:14px"><a href="/guide/closing-notice-for-shops">다른 휴무 문구와 빈 양식 보기</a><br><a href="/guide/price-change-notice-for-shops">가격 인상 안내 문구와 빈 양식 보기</a></p>`;

const law = (name, article, text) => `<a href="https://www.law.go.kr/법령/${name}/${article}">${text}</a>`;
const questions = [
  ['정말 무료인가요?', '네. 돈을 받지 않고, 가입이나 앱 설치도 없습니다. 그림 맨 아래에 too-liz.com이라는 작은 글씨가 들어가는데, 그림을 보는 화면의 \'작은 글씨\'에서 뺄 수 있습니다.'],
  ['글씨체를 가게에서 써도 되나요?', '네. 주아, 검은고딕, 고운바탕은 누구나 돈을 내지 않고 쓸 수 있게 공개된 글씨체입니다(SIL Open Font License). 이 그림을 가게에 붙이고 인터넷에 올려도 됩니다. \'반듯하게\'는 쓰시는 휴대폰의 글씨입니다.'],
  ['인스타그램이나 네이버에는 어떻게 올리나요?', '\'휴대폰에 저장\'을 누르면 그림이 사진처럼 남습니다. 올릴 때 사진 고르듯이 고르면 됩니다. 네이버 지도에 나오는 영업시간과 휴무일은 그림과 따로라서, 그것도 함께 바꿔 두세요.'],
  ['집에 프린터가 없으면 어떻게 뽑나요?', '크기를 A4로 바꾸고 \'A4 PDF로 보내기\'를 눌러 메일이나 카카오톡으로 나에게 보내 두세요. 그 파일을 인쇄 가게나 PDF를 뽑을 수 있는 편의점 복합기에서 뽑으면 됩니다.'],
  ['새해 인사를 손님들께 문자로 보내도 되나요?', '할인 이야기가 없는 인사도 광고 문자로 볼 수 있습니다. 누구에게 보낼 수 있고 무엇을 함께 적는지는 <a href="/guide/new-year-greetings-for-shops#rule">인사 문자를 보낼 때 지킬 것</a>에 있습니다. 가게 문이나 인스타그램, 카카오톡 프로필에 올리는 것은 괜찮습니다.'],
  ['CCTV 안내판에는 무엇을 적어야 하나요?', `설치 목적과 장소, 촬영 범위와 시간, 관리책임자의 연락처입니다(${law('개인정보보호법', '제25조', '개인정보 보호법 제25조')} 제4항). 손님이 쉽게 알아볼 수 있는 곳에 붙이세요. 건물 안에 여러 대를 달았으면, 출입구처럼 잘 보이는 곳에 그곳 전체가 촬영 구역이라고 적은 안내판을 붙여도 됩니다(${law('개인정보보호법시행령', '제24조', '시행령 제24조')}). 채운 예시와 빈 양식은 <a href="/guide/cctv-notice-for-shops">CCTV 안내판 안내 글</a>에 있습니다.`],
  ['안내판만 붙이면 CCTV를 달아도 되나요?', '지킬 것이 더 있습니다. 소리를 녹음하면 안 되고, 화장실이나 탈의실 안이 보이게 달면 안 됩니다. 며칠 동안 보관하는지, 누가 볼 수 있는지 같은 것을 적은 운영·관리 방침도 마련해야 합니다(개인정보 보호법 제25조, 시행령 제25조). 방침은 안내문을 고르는 화면의 \'CCTV 방침\'에서 만듭니다.'],
  ['반려동물 안내문에 보조견 이야기는 왜 있나요?', `장애인 보조견 표지를 붙인 보조견은 식당 같은 곳에서 정당한 까닭 없이 막을 수 없습니다(${law('장애인복지법', '제40조', '장애인복지법 제40조')}). 그래서 반려동물을 받지 않는 가게의 안내문에도 그 말을 함께 넣어 두었습니다.`],
  ['적은 내용은 어디에 있나요?', '이 휴대폰에서 쓰는 브라우저(크롬, 삼성 인터넷, 사파리) 안에만 있습니다. 가게 이름과 전화번호, 와이파이 비밀번호는 저희에게 오지 않습니다. 인터넷 방문 기록을 지우면 함께 지워질 수 있고, 아이폰 사파리에서는 일주일 넘게 열지 않으면 지워질 수 있습니다. 오래 두고 쓰실 것은 그림을 저장해 두세요.'],
  ...BUSINESS ? [['쓰던 종이 양식도 휴대폰에서 쓸 수 있나요?', '네. 주문서나 접수증처럼 가게에서 쓰던 종이를 사진으로 보내 주시면 휴대폰에서 적고 보낼 수 있게 만들어 드립니다. 이것은 돈을 받고 하는 일이고, 값은 <a href="/custom">맞춤 제작</a>에 있습니다.']] : [],
];

// script: 묶은 자바스크립트, css: notice.css
export function shopNotice(made) {
  const lost = [...PHRASES.map(([what]) => what), ...Object.keys(PICS)].filter(what => !(what in WHATS))
    .concat(Object.values(PICS).flatMap(([name, , color, font]) => ((color in COLORS || color in SCENES) && font in FONTS ? [] : [name])));
  if (lost.length) {
    throw new Error(`안내문에 없는 것입니다: ${lost}`);
  }
  return formPage({
    path: '/phone/shop-notice',
    used: ['too-liz.notice', '"notes":\\[\\{'],
    app: '가게 안내문',
    title: '휴무 안내문 만들기, 휴무 달력과 가격 변경, CCTV 안내판까지 | too-liz',
    desc: '쉬는 날만 누르면 휴무 달력과 새해, 설날, 임시 휴무 안내문이 그림으로 나옵니다. 가게 이름이 들어간 새해 인사 그림, 가격 변경과 영업시간, CCTV 안내판도 만들어 인스타그램에 올리거나 A4로 뽑는 무료 도구입니다.',
    og: 'shop-notice',
    lead: '쉬는 날만 누르세요. 인스타그램에 올릴 그림과 문에 붙일 A4가 바로 나옵니다.',
    pics: strip,
    questions,
    sections: [
      gallery,
      order(steps),
      able(does, not),
      phrases,
      asked(questions),
      beside([['/phone/staff-schedule', '알바 근무표'], ['/phone/order-form', '예약 주문서'], ['/phone/closing-report', '금고의 돈을 맞추는 마감 정산표'], ['/phone/consent-form', '손님에게 서명받는 동의서'], ['/guide/toilet-cleaning-checklist', '화장실 청소 점검표와 붙여 둘 글'], ['/guide/new-year-greetings-for-shops', '새해 인사말 모음'], ['/guide/closing-notice-for-shops', '휴무 안내문 빈 양식과 문구'], ['/guide/price-change-notice-for-shops', '가격 인상 안내문 빈 양식과 문구'], ['/calc/menu-cost', '메뉴 원가와 받아야 할 판매가 계산하기'], ['/guide/price-notice-for-gyms', '헬스장과 필라테스의 가격표시제 양식'], ['/guide/cctv-notice-for-shops', 'CCTV 안내판과 운영·관리 방침 빈 양식'], ['/guide/unclaimed-laundry-notice', '찾아가지 않는 세탁물 안내문과 문자 글'], ['/guide/january-2027-changes', '2027년 1월에 작은 가게가 바꿀 것'], ['/calc/vat', '이번에 낼 부가세 어림하기']]),
    ],
  }, made);
}
