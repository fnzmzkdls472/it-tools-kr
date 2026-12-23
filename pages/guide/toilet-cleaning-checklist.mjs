// 화장실 청소 점검표. 읽은 것: 공중화장실 등에 관한 법률 제3·8조와 시행령 제3·7조(원문), 개인정보 보호법 제25조 제2항(원문)
// 락스와 산성 세제를 섞지 말라는 것은 한국소비자원 웹진(2019년 4월)을 검색이 옮긴 것으로 읽었다
// 가게 화장실에 청소 점검표를 두라는 조문도, 하루에 몇 번 청소하라는 조문도 없다 → 몇 번이 좋은지는 권하는 것으로 쓴다
import { KINDS } from '../phone/checklist/samples.js';
import { wordsOf } from '../phone/notice/words.js';

const law = (article, text) => `<a href="https://www.law.go.kr/법령/공중화장실등에관한법률/제${article}조">${text}</a>`;
const decree = (article, text) => `<a href="https://www.law.go.kr/법령/공중화장실등에관한법률시행령/제${article}조">${text}</a>`;

// 보는 법. 차례는 점검할 것(KINDS.toilet)과 같아야 한다(phone/checklist/pages.test.mjs)
export const HOW = [
  '안쪽과 앉는 곳 아래, 바닥에 닿는 둘레를 닦습니다. 물이 잘 내려가는지 봅니다.',
  '물때와 비누 찌꺼기를 닦습니다. 물이 잘 빠지는지 봅니다.',
  '물기를 밀어내고 닦습니다. 젖은 바닥에서는 미끄러집니다.',
  '넘치기 전에 비웁니다. 안쪽 봉투도 갈아 줍니다.',
  '반 넘게 썼으면 새것을 하나 더 놓아둡니다.',
  '눌러서 나오는지 봅니다. 손 말리는 기계는 켜 봅니다.',
  '환풍기가 도는지 봅니다. 하수구 냄새가 나면 바닥 배수구에 물을 한 바가지 붓습니다.',
];

// 붙여 둘 글: [짧은 이름, 안내문 도구에서 몇째 문구인지]
const NOTES = [['변기에 넣지 말 것', 1], ['청소하는 동안', 2], ['고장', 3], ['화장지와 비누', 4], ['비밀번호', 5], ['젖은 바닥', 6]];
const fill = text => `<mark>${text}</mark>`; // 바꿔 쓸 곳
const says = `<ul class="says">
${NOTES.map(([name, n]) => `<li><b>${name}</b><p>${wordsOf('toilet')[n].replace(/\d+월 \d+일|\d+분/g, fill).replaceAll('\n', '<br>')}</p><div><button type="button" data-copy>글 복사</button><a href="/phone/shop-notice#toilet-${n}">그림으로 만들기</a></div></li>`).join('\n')}
</ul>`;

export default {
  slug: 'toilet-cleaning-checklist',
  title: '화장실 청소 점검표 양식(PDF)과 붙여 둘 안내 글',
  desc: '문 안쪽에 붙여 두고 청소할 때마다 적는 화장실 청소 점검표입니다. 무엇을 보는지, 하루 몇 번이 좋은지, 손님에게 부탁하는 안내 글까지 있습니다. 청소할 때마다 한 줄씩 적는 것과 한 달 달력 모양을 가입 없이 PDF로 받습니다.',
  h1: '화장실 청소 점검표',
  lead: '문 안쪽에 붙여 두고 청소할 때마다 시각과 이름을 적는 양식입니다. 무엇을 보는지, 몇 번이나 하면 되는지, 손님에게 부탁하는 글도 함께 있습니다.',
  blocks: [
    {
      h2: '무엇을 보나요?',
      html: `<figure><table>
<thead><tr><th></th><th>볼 것</th><th>이렇게 합니다</th></tr></thead>
<tbody>
${KINDS.toilet.items.map((name, i) => `<tr><td>${i + 1}</td><td><b>${name}</b></td><td>${HOW[i]}</td></tr>`).join('\n')}
</tbody></table></figure>`,
    },
    {
      h2: '하루에 몇 번이 좋나요?',
      html: `<p>보통 가게에는 정해진 횟수가 없습니다. 손님이 많이 다녀간 뒤에 한 번씩 넣으면 됩니다.</p>
<figure><table>
<thead><tr><th>가게</th><th>청소하는 때</th></tr></thead>
<tbody>
<tr><td>손님이 드문드문 오는 가게</td><td>문 열기 전, 닫은 뒤</td></tr>
<tr><td>음식점, 카페</td><td>문 열기 전, 점심 뒤, 저녁 뒤, 닫은 뒤</td></tr>
<tr><td>손님이 몰리는 날</td><td>두 시간에 한 번 들러 바닥과 화장지만 보기</td></tr>
</tbody></table>
<figcaption>이렇게 해 보시라고 권하는 것입니다. 정해 둔 시각을 점검표 위에 적어 두면 잊지 않습니다.</figcaption></figure>`,
    },
    {
      h2: '이렇게 적습니다',
      html: `<figure><table>
<thead><tr><th>날</th><th>시각</th><th>바닥 물기</th><th>화장지</th><th>사람</th><th>적을 것</th></tr></thead>
<tbody>
<tr><td class="in">5</td><td class="in keep">10:20</td><td class="in">○</td><td class="in">○</td><td class="in">이</td><td class="in"></td></tr>
<tr><td class="in">5</td><td class="in keep">14:10</td><td class="in">×</td><td class="in">○</td><td class="in">박</td><td class="in">세면대 아래에서 물이 샘. 닦고 수리를 부름</td></tr>
<tr><td class="in">5</td><td class="in keep">18:05</td><td class="in">○</td><td class="in">×</td><td class="in">이</td><td class="in">다 떨어져서 채움</td></tr>
</tbody></table>
<figcaption>지어낸 예시이고, 칸을 줄여 보인 것입니다.</figcaption></figure>
<ul>
<li>손님도 보는 종이입니다. 이름은 성만 적거나 별명을 써도 됩니다.</li>
<li>시각은 청소를 마치고 적습니다. 미리 채워 두면 손님이 먼저 알아챕니다.</li>
<li>×를 적었으면 어떻게 했는지도 적습니다.</li>
</ul>`,
    },
    {
      h2: '붙여 둘 글',
      html: `<p>색이 있는 곳만 바꾸세요. '그림으로 만들기'를 누르면 가게 이름이 든 안내문이 A4로 나옵니다.</p>
${says}`,
    },
    {
      h2: '법으로 관리하는 화장실도 있습니다',
      html: `<p>주유소, 터미널, 체육시설, 상점가처럼 많은 사람이 쓰는 곳과 바닥면적 2,000㎡ 이상인 상가·사무실 건물의 화장실은 ${law(3, '공중화장실 등에 관한 법률')}을 따릅니다. 이런 곳은 관리인을 정하고 다음을 지킵니다(${decree(7, '시행령 제7조')}).</p>
<ul>
<li>입구에 관리인의 연락처를 붙입니다.</li>
<li>4월부터 9월까지는 일주일에 세 번 이상, 10월부터 3월까지는 한 번 이상 소독합니다.</li>
<li>대변기 칸 안에는 휴지통을 두지 않습니다. 장애인·노인·임산부용 변기나 기저귀 교환대가 있으면 두어도 됩니다.</li>
<li>여성용 대변기 칸에는 위생용품 수거함을 둡니다.</li>
<li>남자 관리인이 여자 화장실에, 여자 관리인이 남자 화장실에 들어갈 때는 청소 중이라는 표지판을 세웁니다.</li>
</ul>
<p>큰 상가에 세 든 가게라면 건물 관리사무소가 어디까지 하는지 먼저 물어보세요.</p>`,
    },
  ],
  faq: [
    ['휴지통을 없애야 하나요?', '위의 법을 따르는 화장실만 대변기 칸 안의 휴지통을 없앱니다. 작은 가게 안의 화장실은 정하기 나름입니다. 없앴다면 물티슈와 위생용품을 넣을 수거함을 두세요.'],
    ['락스와 다른 세제를 함께 써도 되나요?', '섞지 마세요. 락스를 산성 욕실 세제와 함께 쓰면 <a href="https://www.kca.go.kr/webzine/board/view?menuId=MENU00307&amp;linkId=36&amp;div=kca_1904">독한 염소가스</a>가 나옵니다. 하나를 쓰고 물로 충분히 헹군 다음에 다른 것을 쓰고, 문을 열어 두세요.'],
    ['화장실 앞에 CCTV를 달아도 되나요?', '화장실 안에는 달 수 없습니다. 들어가는 복도에 달더라도 문을 열었을 때 안이 비치지 않게 하세요. 달 때 붙일 안내판은 <a href="/guide/cctv-notice-for-shops">CCTV 안내판 글</a>에 있습니다.'],
    ['점검표를 꼭 붙여야 하나요?', '가게 화장실에 청소 점검표를 붙이라는 조문은 찾지 못했습니다. 본사나 건물주와 한 약속이 있으면 그것을 따르세요.'],
  ],
  next: { href: '/phone/checklist#toilet', text: '날짜와 요일이 든 표로 뽑기' },
  phone: '/phone/checklist',
  make: 'toilet',
};
