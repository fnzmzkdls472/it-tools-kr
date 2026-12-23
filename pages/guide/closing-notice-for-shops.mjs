// 날짜는 core/holidays.js 에서, 뒤에 붙는 말은 notice/words.js 에서 가져온다. 그래서 휴대폰 도구와 늘 같다
import { moveDay, parts, weekday } from '../phone/core/day.js';
import { HOLIDAYS } from '../phone/core/holidays.js';
import { dayWord, holidayOf } from '../phone/notice/model.js';
import { wordsOf } from '../phone/notice/words.js';

const YEAR = 2027; // 해마다 11월에 scripts/blank-forms.mjs 의 YEAR 와 함께 고친다. 아래 '설날은 며칠부터' 의 풀이도 다시 읽는다
const [seol, chuseok] = ['설날', '추석'].map(name => holidayOf(name, `${YEAR}-01-01`));
const main = Object.keys(HOLIDAYS).find(day => day >= seol.from && HOLIDAYS[day] === '설날');
const range = (from, to) => (from > to ? [] : [from, ...range(moveDay(from, 1), to)]);

// 앞의 말: 언제 쉬고 언제 다시 여는지. 노란 곳이 바꿔 쓸 곳이다
function fill(text) {
  return `<mark>${text}</mark>`;
}
function near(day, before) { // 같은 달이면 달을 다시 적지 않는다
  return parts(day)[1] === parts(before)[1] ? `${parts(day)[2]}일(${weekday(day)})` : dayWord(day);
}
function dates([from, to], closed, at = '') {
  const span = from === to ? `${fill(dayWord(from))} 하루` : `${fill(dayWord(from))}부터 ${fill(near(to, from))}까지`;
  return `${span} ${closed}. ${fill(`${near(moveDay(to, 1), to)}${at}`)}부터 문을 엽니다.`;
}
const FIRST = {
  seol: dates([seol.from, seol.to], '쉽니다', ' 오전 11시'),
  newyear: dates([`${YEAR}-01-01`, `${YEAR}-01-01`], '쉽니다', ' 오전 11시'),
  stop: dates([`${YEAR}-01-14`, `${YEAR}-01-14`], '쉽니다'),
  chuseok: dates([chuseok.from, chuseok.to], '쉽니다'),
  summer: dates([`${YEAR}-07-26`, `${YEAR}-08-01`], '여름휴가입니다'),
  works: dates([`${YEAR}-01-05`, `${YEAR}-01-08`], '가게 안을 고칩니다'),
  mourn: dates([`${YEAR}-01-14`, `${YEAR}-01-16`], '쉽니다'),
};
const PHRASES = [
  ['seol', '설날', '설날 휴무 문구'],
  ['newyear', '새해 첫날', '새해 첫날 문구'],
  ['stop', '임시 휴무', '임시 휴무 문구'],
  ['chuseok', '추석', '추석 휴무 문구'],
  ['summer', '여름휴가', '여름휴가 문구'],
  ['works', '내부 공사', '내부 공사 문구'],
  ['mourn', '가족상', '가족상 문구'],
  ['soldout', '재료 소진', '재료 소진 문구'],
  ['away', '잠시 외출', '잠시 외출 문구'],
];
const count = PHRASES.reduce((sum, [what]) => sum + wordsOf(what).length, 0);
function says(what) {
  return `<ul class="says">${wordsOf(what).map((text, n) => `
<li><p>${[FIRST[what], text.replaceAll('\n', '<br>')].filter(Boolean).join('<br>')}</p><div><button type="button" data-copy>글 복사</button><a href="/phone/shop-notice#${what}-${n}">그림으로 만들기</a></div></li>`).join('')}
</ul>`;
}

const blocks = [
  {
    h2: `${YEAR}년 설날은 며칠부터 며칠까지인가요?`,
    html: `<figure>
<table>
<thead><tr><th>날짜</th><th>달력에 적힌 이름</th></tr></thead>
<tbody>
${range(seol.from, seol.to).map(day => `<tr><td class="keep">${dayWord(day)}</td><td>${HOLIDAYS[day]}</td></tr>`).join('\n')}
</tbody>
</table>
</figure>
<p>설날이 ${weekday(main)}요일이라 ${near(seol.to, seol.from)}이 대체공휴일입니다. 추석은 ${dayWord(chuseok.from)}부터 ${near(chuseok.to, chuseok.from)}까지입니다.</p>`,
  },
  {
    h2: '안내문에 꼭 적을 것은 무엇인가요?',
    html: `<ul>
<li><b>쉬는 첫날과 마지막 날.</b> 요일도 함께 적습니다.</li>
<li><b>다시 여는 날과 시각.</b> '설 연휴 휴무'라고만 적으면 언제 다시 와야 하는지 알 수 없습니다.</li>
<li><b>급할 때 연락할 곳.</b> 예약이나 주문을 받는 가게라면 적어 둡니다.</li>
</ul>`,
  },
  {
    h2: `골라 쓰는 문구 ${count}가지`,
    html: `<p>노란 곳만 가게에 맞게 바꾸세요. '그림으로 만들기'를 누르면 날짜를 고르는 화면이 열리고, 다시 여는 날은 저절로 적힙니다.</p>
<p class="jumps">${PHRASES.map(([what, name]) => `<a href="#${what}">${name}</a>`).join('')}</p>`,
  },
  ...PHRASES.map(([what, , h2]) => ({ id: what, h2, html: says(what) })),
  {
    h2: '언제, 어디에 알리나요?',
    html: `<p>명절처럼 여러 날 쉴 때는 두 주쯤 전부터 알려 두세요. 미리 주문하거나 약속을 바꿀 시간이 있어야 합니다. 갑자기 쉬게 되면 정해지는 대로 바로 알립니다.</p>
<ul>
<li><b>가게 문.</b> 문을 열기 전에 보이도록 눈높이에 붙입니다.</li>
<li><b>네이버 지도.</b> 스마트플레이스의 업체정보에서 그날을 휴무로 바꿉니다. 지도를 보고 오는 손님은 문에 붙인 글을 미리 볼 수 없습니다.</li>
<li><b>인스타그램.</b> 네모난 그림으로 올리고, 다시 열 때까지 맨 위에 고정해 둡니다.</li>
<li><b>단골과 거래처.</b> 문자나 카카오톡으로 그림을 보냅니다.</li>
<li><b>배달앱과 예약.</b> 받고 있다면 그날 주문이 들어오지 않게 함께 닫아 둡니다.</li>
</ul>`,
  },
];

export default {
  slug: 'closing-notice-for-shops',
  title: `휴무 안내문 양식(PDF)과 문구 모음, ${YEAR}년 설날부터 임시 휴무까지`,
  desc: `${YEAR}년 설날 휴무 안내문은 날짜까지 찍혀 있어 그대로 뽑아 붙이면 됩니다. 임시 휴무, 영업시간, 잠시 외출 안내문의 빈 양식과 골라 쓰는 문구 ${count}가지가 있습니다.`,
  h1: '휴무 안내문 양식과 문구, 설날부터 임시 휴무까지',
  lead: `${YEAR}년 설날 안내문은 날짜까지 찍혀 있어 그대로 뽑아 붙이면 됩니다. 다른 것은 날짜만 적으면 됩니다. 골라 쓰는 문구도 ${count}가지 있습니다.`,
  paperNote: '모두 A4입니다. 설날 안내문은 세 쪽이니 한 쪽만 뽑으세요. 연휴 내내 쉴 때, 설날 하루만 쉴 때, 날마다 적어 넣을 때 쓰는 것입니다. 휴무 안내문은 두 쪽이고 제목만 다릅니다. 잠시 외출과 재료 소진은 반으로 잘라 씁니다.',
  blocks,
  faq: [
    ['한글이나 워드 파일은 없나요?', '없습니다. 그 대신 휴대폰이나 컴퓨터에서 글을 고쳐 A4 PDF와 그림으로 받을 수 있습니다. 한글이나 워드가 없어도 되고, 가입하지 않습니다.'],
    ['쉬는 날이 띄엄띄엄 있으면 어떻게 알리나요?', '달력으로 보여 주면 알아보기 쉽습니다. <a href="/phone/shop-notice#month">휴무 달력 만들기</a>에서 매주 쉬는 요일을 누르고, 다르게 하는 날만 하루씩 누르세요.'],
    ['집에 프린터가 없으면 어떻게 뽑나요?', 'PDF를 메일이나 카카오톡으로 나에게 보내 두고, 인쇄 가게나 PDF를 뽑을 수 있는 편의점 복합기에서 뽑으면 됩니다.'],
    ['문구를 고쳐 써도 되나요?', '네. 가게에 맞게 마음대로 고쳐 쓰세요. 어디에서 가져왔는지 적지 않아도 됩니다.'],
  ],
  next: { href: '/phone/shop-notice', text: '화면에서 채워서 뽑기' },
  phone: '/phone/shop-notice',
};
