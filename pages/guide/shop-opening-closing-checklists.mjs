// 매장 오픈·마감 체크리스트. 목록은 휴대폰 점검표와 같은 것(phone/checklist/trades.js)을 쓴다
// 읽은 것: 근로기준법 제50조 제3항(원문). 흔히 하는 일을 모은 글이라 법으로 정해진 일이라고 적지 않는다
import { TRADES, newList, reportText } from '../phone/checklist/model.js';

// 업종 하나의 오픈과 마감. 글로 복사하거나, 휴대폰 점검표로 바로 연다
function line(kind, trade, what) {
  const [name, items] = TRADES[kind][trade];
  return `<li><b>${name} ${what}</b><p>${items.map((item, i) => `${i + 1}. ${item}`).join('<br>')}</p><div><button type="button" data-copy>글 복사</button><a href="/phone/checklist#${kind}-${trade}">점검표로 만들기</a></div></li>`;
}
const both = trade => `<ul class="says">${line('open', trade, '오픈')}${line('close', trade, '마감')}</ul>`;
const fold = (name, html) => `<details><summary>${name}</summary>${html}</details>`;
const others = Object.keys(TRADES.open).filter(trade => trade !== 'cafe');

// 단체방에 보낼 글의 예시. 도구가 만드는 글을 그대로 보여 준다
const list = { ...newList('close', 'cafe'), id: 'close' };
const marks = Object.fromEntries(list.items.map(({ id }) => [id, 'o']));
const bad = list.items.find(({ name }) => name.includes('온도')).id;
const report = reportText(list, { list: 'close', day: '2027-01-05', at: '22:10', who: '이하늘', marks: { ...marks, [bad]: 'x' }, says: { [bad]: '우유 냉장고 문이 덜 닫혀 있어서 다시 닫음' }, memo: '바닐라 시럽이 한 병 남았습니다.', wrote: '2027-01-05' }, '보기카페');

export default {
  slug: 'shop-opening-closing-checklists',
  title: '매장 오픈·마감 체크리스트 양식(PDF): 카페, 음식점, 미용실, 무인 가게',
  desc: '카페, 음식점, 미용실, 소매점, 헬스장, 학원의 오픈 체크리스트와 마감 체크리스트입니다. 무인 아이스크림, 셀프빨래방, 스터디카페 점검표도 있습니다. 목록을 글로 복사하거나, 한 달을 적는 A4 양식을 가입 없이 PDF로 받습니다.',
  h1: '매장 오픈·마감 체크리스트',
  lead: '문을 열 때와 닫을 때 할 일을 업종마다 모았습니다. 복사해서 고쳐 쓰거나, 한 달을 적는 양식을 인쇄해 벽에 붙이세요.',
  paperNote: '오픈과 마감이 한 쪽씩입니다. 빈 점검표는 세 쪽이고 차례대로 한 달, 한 주, 한 번 쓰는 것입니다. 할 일을 직접 적습니다.',
  blocks: [
    {
      h2: '카페',
      html: both('cafe'),
    },
    {
      h2: '다른 업종',
      html: `<div class="faq">
${others.map(trade => fold(TRADES.open[trade][0], both(trade))).join('\n')}
</div>`,
    },
    {
      h2: '무인 가게',
      id: 'unmanned',
      html: `<p>하루에 한 번 들를 때 보는 것입니다. 청소해 주는 분께 맡길 때도 이 목록을 그대로 주면 됩니다. 무인카페는 <a href="/guide/vending-machine-checklist">자판기 점검표</a>도 따로 써야 할 수 있습니다.</p>
<div class="faq">
${Object.entries(TRADES.unmanned).map(([trade, [name]]) => fold(name, `<ul class="says">${line('unmanned', trade, '점검표')}</ul>`)).join('\n')}
</div>`,
    },
    {
      h2: '우리 가게에 맞게 고치는 법',
      html: `<ul>
<li><b>열 가지 안팎으로 줄입니다.</b> 길면 안 보고 다 표시하게 됩니다. 주마다 할 일은 다른 종이로 빼세요.</li>
<li><b>움직이는 차례대로 놓습니다.</b> 문에서 시작해 안쪽으로 들어갔다가 다시 문으로 나오게 적으면 빠뜨리지 않습니다.</li>
<li><b>눈으로 보고 답할 수 있게 적습니다.</b> '냉장고 확인'보다 '냉장고 문이 닫혔고 온도가 10℃ 아래'가 낫습니다.</li>
<li><b>끄고 잠그는 것은 맨 뒤에 둡니다.</b> 가스, 전열기, 수도, 문이 마지막입니다.</li>
<li><b>모자란 물건을 적는 줄을 둡니다.</b> 마감하는 사람이 적고, 여는 사람이 봅니다.</li>
</ul>`,
    },
    {
      h2: '사장님이 가게에 없을 때',
      html: `<p>마감한 사람이 나가기 전에 단체방에 한 번 알리게 하세요. 휴대폰 점검표를 쓰면 이런 글이 만들어집니다.</p>
<ul class="says"><li><p>${report.replaceAll('\n', '<br>')}</p></li></ul>
<p>○ 만 가득한 날이 이어지면 목록이 길거나 말이 흐린 것입니다. 온도나 금고 돈처럼 숫자로 적는 것을 한두 가지 넣으면, 보지 않고는 적을 수 없습니다.</p>`,
    },
    {
      h2: '돈과 근무 시간은 따로 적습니다',
      html: `<ul>
<li>금고 돈은 <a href="/guide/how-to-balance-the-till">시재 점검표와 마감 정산표</a>에 적습니다. 체크리스트에는 맞추었는지만 표시합니다.</li>
<li>냉장고 온도를 날마다 적으려면 <a href="/guide/food-shop-checklists">냉장고 온도 점검표</a>가 낫습니다.</li>
<li>누가 열고 누가 닫는지는 <a href="/guide/how-to-make-staff-schedule">근무표</a>에 적습니다.</li>
</ul>`,
    },
  ],
  faq: [
    ['오픈 준비와 마감 정리도 일한 시간인가요?', '사장님이 시켜서 하는 준비와 정리는 일한 시간입니다. 대기하는 시간도 사장님의 지시를 받는 동안이면 일한 시간으로 봅니다(<a href="https://www.law.go.kr/법령/근로기준법/제50조">근로기준법 제50조</a>). 근무표에 그 시간까지 넣으세요.'],
    ['종이와 휴대폰 가운데 무엇이 낫나요?', '벽에 붙여 두고 다 함께 보려면 종이가 낫습니다. 사장님이 밖에서 보려면 휴대폰이 낫습니다. 휴대폰 점검표도 달이 끝나면 A4 한 장으로 뽑을 수 있습니다.'],
    ['엑셀로 고칠 수 있는 파일도 있나요?', '아직 없습니다. 휴대폰 점검표에서 할 일을 고친 다음 빈 표로 뽑으면 우리 가게 목록이 든 양식이 됩니다. 날짜와 요일도 넣어 줍니다.'],
  ],
  next: { href: '/phone/checklist#open', text: '우리 가게 목록으로 양식 뽑기' },
  phone: '/phone/checklist',
  make: 'open',
};
