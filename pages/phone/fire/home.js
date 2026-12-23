// 첫 화면: 처음 온 사람에게는 예시를, 쓰던 사람에게는 이번 분기에 점검했는지를 보여 준다
import { korean, today } from '../core/day.js';
import { button, choice, forget, go, h, jump } from '../core/ui.js';
import { examples } from './example.js';
import { dayText, hasShop, insuranceText, isOver, leftText, monthsText, moveQuarter, problems, quarterOf, quarterText, sheetsOf, stateText } from './model.js';
import { alarm, comeBack, link, mine, moveOut } from './parts.js';
import { paperView } from './sheet.js';
import { draftName, store } from './state.js';

export const begin = () => (hasShop(store.data.shop) ? go('check') : go('shop', { next: true }));

export function home() {
  const used = store.data.sheets.length > 0 || hasShop(store.data.shop);
  const { classList } = document.documentElement;
  if (used !== classList.contains('used')) {
    classList.toggle('used');
    forget(); // 예시와 목록은 딴 화면이라, 보던 자리로 돌아가면 엉뚱한 글이 나온다
  }
  return used ? board() : landing();
}

function landing() {
  const picture = h('div');
  const draw = key => picture.replaceChildren(paperView(examples[key][1]));
  const [first] = Object.keys(examples);
  draw(first);
  return h('section.screen', moveOut(), alarm(),
    store.broken && h('div.notice',
      h('p', h('b', '적어 둔 것이 망가져서 읽지 못했습니다. '), '보관해 둔 것이 있으면 불러오세요. 망가진 글도 버리지 않고 남겨 두었습니다.'),
      button('button.btn.line', '보관해 둔 것 불러오기', () => go('keep'))),
    h('div.block.example', choice('예시입니다. 눌러 보세요', Object.entries(examples).map(([key, [name]]) => [key, name]), first, draw)),
    picture,
    h('p.small', '가게와 사람은 지어낸 것입니다. 그림을 누르면 크게 보입니다.'),
    button('button.btn', '점검 시작하기', begin),
    button('button.btn.line', '종이에 적을 빈 양식 뽑기', () => go('blank')),
    h('div.more', link('전에 쓰던 자료 불러오기', '보관해 둔 파일이나 복사한 글을 다시 넣습니다', () => go('keep'))),
    h('p.small', '전에 적은 것이 보이지 않으면, 그때 쓴 브라우저(크롬, 삼성 인터넷, 사파리)에서 다시 여세요.'));
}

function row(sheet, name, small = '') {
  return button('button.entry', [
    h('b', name),
    h(problems(sheet).length ? 'small.minus' : 'small', stateText(sheet)),
    small && h('small', small),
  ], () => go('sheet', { id: sheet.id }));
}

function board() {
  const { data, drafts, changes, filed } = store;
  const now = today();
  const quarter = quarterOf(now);
  const all = sheetsOf(data);
  const [here, before] = [true, false].map(yes => all.filter(({ day }) => (quarterOf(day) === quarter) === yes));
  const left = Boolean(drafts[draftName(quarter)]);
  const next = moveQuarter(quarter, 1);
  const insured = insuranceText(data, now);
  const offer = document.querySelector('.about a[href="/custom"]'); // 맞춤 제작을 받을 때만 쪽에 있다
  return h('section.screen', h('h1.sr', { tabIndex: -1 }, '안전시설등 세부점검표'), moveOut(), alarm(),
    data.shop.name && h('p.owner', mine(data.shop.name)),
    h('div.block',
      h('div.turn', h('b', quarterText(quarter)), h('span', monthsText(quarter))),
      here.length
        ? here.map(sheet => row(sheet, `${dayText(sheet.day)} 점검`))
        : h('p.wait', h('b', '아직 점검하지 않았습니다'), h('small', leftText(quarter, now)))),
    (!here.length || left) && button('button.btn', left ? '이어서 점검하기' : '점검하기', begin),
    here.length > 0 && h('p.small', `다음 점검은 ${quarterText(next)}(${monthsText(next)})입니다.`),
    insured && h('div.notice.tip.gap', h('p', h('b', '화재배상책임보험이 '), h('b', `${insured}. `), '새로 가입했으면 ', button('button', '끝나는 날 고치기', () => go('shop')))),
    before.length > 0 && [
      h('h2', '지난 점검표'),
      h('div.block', before.map(sheet => row(sheet, quarterText(quarterOf(sheet.day)), isOver(sheet.day, now) ? '보관할 1년이 지났습니다.' : `${dayText(sheet.day)} 점검`))),
    ],
    changes >= 10 && h('div.notice.tip.gap', h('p', filed
      ? `${korean(filed)}에 보관한 뒤 ${changes}번 더 적었습니다. 새로 보관해 두세요.`
      : '적은 것은 이 휴대폰에만 있습니다. 잃어버리지 않게 보관해 두세요.'), button('button.btn.line', '적은 것 보관하기', () => go('keep'))),
    h('h2', '더 보기'),
    h('div.more',
      here.length > 0 && !left && link('이번 분기에 한 번 더 점검하기', '법에는 분기마다 한 번 이상입니다', begin),
      link('가게 정보', '점검표 위쪽에 나올 이름과 주소, 보험이 끝나는 날', () => go('shop')),
      link('달력에 알림 넣기', '석 달마다 휴대폰이 알려 줍니다', () => go('remind')),
      link('종이에 적을 빈 양식 뽑기', '가게 이름과 주소를 넣어서 뽑습니다', () => go('blank')),
      link('적은 것 보관하기', '파일로 저장하기, 다시 불러오기, 되돌리기', () => go('keep')),
      link('쓰는 순서와 자주 묻는 것', '', () => jump(document.querySelector('.about'))),
      offer && link('쓰던 양식 그대로 만들기', '맞춤 제작입니다. 값은 무료로 알려 드립니다', () => offer.click()),
      comeBack()));
}
