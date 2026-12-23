// 인사말은 notice/words.js 에서, 날짜는 core/holidays.js 에서 가져온다. 그래서 휴대폰 도구와 늘 같다
// 읽고 쓴 것(2026년 12월): 정보통신망법 제50조와 제76조, 시행령 제61조. 안부 문자 이야기는 한국인터넷진흥원의 '불법스팸 방지를 위한 정보통신망법 안내서'(2025년 12월, KISA-GD-2025-0037)를
// 검색에 나온 원문으로 읽었다. 그 뒤에 고친 판(2026년 3월, 11월)은 읽지 못해서 '볼 수 있다'고만 적었다. '받으십시오'와 '받으세요'는 국립국어원 온라인가나다의 답이다
import { parts, weekday } from '../phone/core/day.js';
import { HOLIDAYS } from '../phone/core/holidays.js';
import { WHATS, ganji, holidayOf } from '../phone/notice/model.js';
import { SCENES } from '../phone/notice/scenes.js';
import { YEAR, wordsOf } from '../phone/notice/words.js';

const seol = holidayOf('설날', `${YEAR}-01-01`);
const main = Object.keys(HOLIDAYS).find(day => day >= seol.from && HOLIDAYS[day] === '설날');
const month = day => `${parts(day)[1]}월 ${parts(day)[2]}일`;
const law = (article, text) => `<a href="https://www.law.go.kr/법령/정보통신망이용촉진및정보보호등에관한법률/${article}">${text}</a>`;

// 그림: [그림, 무엇에, 그림을 말로 한 것]. 도구로 만든 그림 그대로다(지어낸 가게)
const PICS = [
  ['sunrise', 'hello', '새해 인사 그림. 바다 위로 붉은 해가 떠오르고, 새해 복 많이 받으세요라는 글 아래에 초록세탁소 드림이라고 적혀 있다'],
  ['sheep', 'hello', '새해 인사 그림. 언덕에 목도리를 두른 양 두 마리가 서 있고, 새해 복 많이 받으세요라는 글 아래에 보기카페 드림이라고 적혀 있다'],
  ['pouch', 'lunar', '설날 인사 그림. 복주머니 셋이 놓여 있고, 즐거운 설 보내세요라는 글 아래에 받는 분과 보내는 가게 이름이 적혀 있다'],
  ['plum', 'hello', '새해 인사 그림. 흰 바탕에 매화 가지가 있고, 새해 복 많이 받으세요라는 글이 적혀 있다'],
  ['snow', 'thanks', '연말 인사 그림. 눈 오는 밤에 불 켜진 집 두 채가 있고, 한 해 동안 고맙습니다라는 글이 적혀 있다'],
];
const top = `<div class="slips three">${PICS.map(([scene, what, alt]) => `<div><a href="/phone/shop-notice#${what}-${scene}"><img src="img/greeting-${scene}.webp" width="640" height="640" alt="${alt}"><b>${SCENES[scene].name}</b><span>이 그림으로 만들기</span></a></div>`).join('')}</div>
<p class="slip-note">그림을 누르고 가게 이름을 적으면 바로 나옵니다. 받는 분의 이름도 넣을 수 있습니다. 무료이고 가입하지 않습니다.</p>`;

// 묶음: [주소, 짧은 이름, 제목, 무엇의, 몇째 문구들, 문구마다 누구에게(하나뿐이면 묶음의 이름과 같다)]
const PHRASES = [
  ['customer', '손님께', '손님께 드리는 새해 인사말', 'hello', [0, 1, 11]],
  ['trade', '업종마다', '업종마다 쓰는 새해 인사말', 'hello', [2, 3, 4, 5, 6], ['식당, 카페', '미용실, 네일', '세탁소, 수선집', '헬스장, 필라테스', '학원, 교습소']],
  ['partner', '거래처에', '거래처에 보내는 새해 인사말', 'hello', [7, 8, 9]],
  ['staff', '직원에게', '직원에게 보내는 새해 인사말', 'hello', [10]],
  ['seol', '설날', '설날 인사말', 'lunar', [0, 1, 2, 3, 4, 5, 6], ['손님께', '손님께', '손님께', '거래처에', '거래처에', '직원에게', '쉬는 날과 함께']],
  ['yearend', '연말', '연말 인사말', 'thanks', [0, 1, 2, 3, 4], ['손님께', '손님께', '거래처에', '직원에게', '쉬는 날과 함께']],
];
const FROM = { '거래처에': '오름설비 김오름', '직원에게': '대표 김초록', '식당, 카페': '보기식당', '미용실, 네일': '보기미용실', '헬스장, 필라테스': '보기필라테스', '학원, 교습소': '보기수학학원' }; // 보내는 사람. 나머지는 세탁소다
const count = PHRASES.reduce((sum, [, , , , at]) => sum + at.length, 0);
function fill(text) { // 바꿔 쓸 곳
  return `<mark>${text}</mark>`;
}
function says([, name, , what, at, names]) {
  return `<ul class="says">${at.map((n, i) => `
<li>${names ? `<b>${names[i]}</b>` : ''}<p>${WHATS[what].title}.<br>${wordsOf(what)[n].replace(/(?:\d+월 )?\d+일/g, fill).replaceAll('\n', '<br>')}<br>${fill(FROM[names?.[i] ?? name] ?? '초록세탁소')} 드림</p><div><button type="button" data-copy>글 복사</button><a href="/phone/shop-notice#${what}-${n}">그림으로 만들기</a></div></li>`).join('')}
</ul>`;
}

const blocks = [
  {
    h2: `골라 쓰는 인사말 ${count}가지`,
    html: `<p>노란 곳만 바꾸세요. '글 복사'를 누르면 문자나 카카오톡에 바로 붙여 넣을 수 있고, '그림으로 만들기'를 누르면 그 글이 들어간 그림이 나옵니다.</p>
<p class="jumps">${PHRASES.map(([id, name]) => `<a href="#${id}">${name}</a>`).join('')}</p>`,
  },
  ...PHRASES.map(one => ({ id: one[0], h2: one[2], html: says(one) })),
  {
    id: 'rule',
    h2: '손님들께 문자로 보내도 되나요?',
    html: `<p>보내도 됩니다. 다만 <b>할인 이야기가 없는 인사도 광고 문자로 볼 수 있습니다.</b> 한국인터넷진흥원의 <a href="https://t1.kakaocdn.net/rocket/user-guide/latest-kisa-guide-1.pdf">안내서(2025년 12월, PDF)</a>는 물건을 알리는 글이 아니어도 보내는 가게를 알리는 뜻이 있으면 광고로 본다고 하고, 안부 문자를 보기로 들었습니다. 그래서 아래를 지키는 편이 안전합니다. 카카오톡도 마찬가지입니다.</p>
<ul>
<li><b>누구에게.</b> 광고 문자를 받겠다고 한 분께 보냅니다. 돈을 내고 거래한 지 여섯 달이 지나지 않았고 번호를 직접 받아 둔 분께는, 그때와 같은 종류의 물건이나 일에 대한 것이면 따로 동의를 받지 않아도 됩니다(${law('제50조', '정보통신망법 제50조')} 제1항).</li>
<li><b>무엇을 함께 적나.</b> 맨 앞에 '(광고)'와 가게 이름, 전화번호를 적고, 맨 끝에 돈을 들이지 않고 그만 받는 방법을 적습니다.</li>
<li><b>언제.</b> 밤 9시부터 아침 8시까지는 보내지 않습니다. 그 시간에 보내려면 동의를 또 받아야 합니다.</li>
<li><b>그만 받겠다고 하신 분</b>께는 보내지 않습니다.</li>
</ul>
<p>어기면 3,000만 원 이하의 과태료가 있습니다(${law('제76조', '제76조')}). 2026년 10월 1일부터는 그 대신, 그 광고와 관련된 매출의 6%까지 과징금을 매길 수도 있습니다(${law('제50조의9', '제50조의9')}). 동의를 받는 글은 <a href="/guide/photo-and-privacy-consent-forms">개인정보와 광고 문자 동의서</a>에 있습니다. 헷갈리면 불법스팸대응센터(국번 없이 118)에 물어보세요.</p>
<p><b>가게 문, 인스타그램, 네이버 소식, 카카오톡 프로필</b>에 올리는 그림은 누구의 휴대폰으로 보내는 것이 아니라서 이런 걱정이 없습니다. 손님이 많으면 이쪽이 편합니다.</p>`,
  },
  {
    h2: `${YEAR}년은 무슨 해인가요?`,
    html: `<figure>
<table>
<tbody>
<tr><td class="keep">해의 이름</td><td>${ganji(YEAR)}년, 양띠 해</td></tr>
<tr><td class="keep">설날</td><td>${month(main)}(${weekday(main)})</td></tr>
<tr><td class="keep">설 연휴</td><td>${month(seol.from)}(${weekday(seol.from)})부터 ${month(seol.to)}(${weekday(seol.to)})까지</td></tr>
</tbody>
</table>
</figure>
<p>${ganji(YEAR)}년은 음력으로 세는 해라서 설날에 시작합니다. 1월 1일에도 '${ganji(YEAR)}년 새해'라고 많이 쓰지만, 마음에 걸리면 그 말은 빼고 '${YEAR}년 새해'라고만 적으세요. 그림에서도 고를 수 있습니다.</p>`,
  },
];

export default {
  slug: 'new-year-greetings-for-shops',
  title: `${YEAR}년 새해 인사말 모음, 손님과 거래처에 보낼 글과 그림`,
  desc: `가게에서 보내는 ${YEAR}년 새해 인사말과 설날, 연말 인사말 ${count}가지입니다. 글로 복사하거나, 가게 이름이 들어간 그림으로 만들어 보내세요. 손님께 문자로 보낼 때 지킬 것도 적었습니다.`,
  h1: '새해 인사말 모음, 손님과 거래처, 직원에게',
  lead: `가게 이름만 바꾸면 되는 인사말이 ${count}가지 있습니다. 글로 복사해도 되고, 가게 이름이 들어간 그림으로 만들어도 됩니다.`,
  top,
  blocks,
  faq: [
    ['\'받으세요\'와 \'받으십시오\' 가운데 어느 것이 맞나요?', '둘 다 됩니다. 국립국어원은 \'새해 복 많이 받으십시오\'를 기본으로 보고, 상대에 따라 \'받으세요\'도 쓸 수 있다고 답합니다(<a href="https://korean.go.kr/front/onlineQna/onlineQnaView.do?mn_id=&amp;pageIndex=1&amp;qna_seq=327495&amp;searchCondition=&amp;searchKeyword=">온라인가나다</a>). 어려운 분께는 \'받으십시오\'로 바꾸세요. 그림의 제목도 고칠 수 있습니다.'],
    ['거래처마다 이름을 넣어 따로 보낼 수 있나요?', '네. 그림을 하나 만든 다음 \'받는 분만 바꿔서 하나 더\'를 누르면 글과 그림은 그대로 두고 받는 분만 새로 적습니다.'],
    ['그림에 사진이나 로고를 넣을 수 있나요?', '지금은 넣을 수 없습니다. 가게 이름은 글자로 들어가고, 글씨는 네 가지 가운데 고릅니다.'],
    ['그림 맨 아래의 작은 글씨는 뺄 수 있나요?', '네. 그림을 보는 화면의 \'작은 글씨\'에서 \'빼기\'를 고르세요. 그래도 돈을 받지 않습니다.'],
    ['인사말을 고쳐 써도 되나요?', '네. 마음대로 고쳐 쓰세요. 어디에서 가져왔는지 적지 않아도 됩니다.'],
  ],
  next: { href: '/phone/shop-notice#hello', text: '가게 이름 넣어서 그림으로 만들기' },
  phone: '/phone/shop-notice',
  make: 'hello',
};
