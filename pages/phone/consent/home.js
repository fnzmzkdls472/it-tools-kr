// 첫 화면: 처음 온 사람에게는 어떤 동의서를 만들지, 쓰던 사람에게는 우리 동의서와 받은 동의서를 보여 준다
import { full, korean, today, weekday } from '../core/day.js';
import { button, forget, go, h, jump, refresh, replace } from '../core/ui.js';
import { KINDS } from './kinds.js';
import { isLent, nameOf, newestFirst, overdue, refused, search, yeses } from './model.js';
import { alarm, comeBack, link, mine, moveOut, screen, tell } from './parts.js';
import { addForm, dropDocs, guestNow, hand, keepGuest, sheetOf, store } from './state.js';

const FEW = 20; // 받은 동의서를 처음에 몇 장까지 보일지
let many = FEW;
let word = ''; // 찾는 말

export const begin = () => go('kinds');

// 어떤 동의서를 만들지 고르는 줄들
const kinds = open => h('div.more', Object.entries(KINDS).map(([kind, { name, small }]) => link(name, small, () => open('form', { id: addForm(kind) }))));
export function choose() {
  return screen('어떤 동의서가 필요하세요?', '',
    h('p.say', '고르면 문장이 채워져 나옵니다. 우리 가게에 맞게 고쳐 쓰세요.'),
    kinds(replace));
}

// 손님에게 건넨다. 동의서가 여럿이면 어느 것인지 고른다. 고르는 화면은 뒤로 가기에 남기지 않는다
export function give(id, open = go) {
  hand(id);
  open('guest');
}
const start = () => (store.data.forms.length === 1 ? give(store.data.forms[0].id) : go('which'));
export function which() {
  return screen('어느 동의서를 받을까요?', '',
    h('div.more', store.data.forms.map(({ id, title }) => link(mine(title), '', () => give(id, replace)))));
}

export function home() {
  const { forms, docs } = store.data;
  const used = forms.length + docs.length > 0;
  const { classList } = document.documentElement;
  if (used !== classList.contains('used')) {
    classList.toggle('used');
    forget(); // 고르는 화면과 목록은 딴 화면이라, 보던 자리로 돌아가면 엉뚱한 글이 나온다
  }
  return used ? board() : landing();
}

function landing() {
  return h('section.screen.front', moveOut(), alarm(),
    store.broken && h('div.notice',
      h('p', h('b', '적어 둔 것이 망가져서 읽지 못했습니다. '), '보관해 둔 것이 있으면 불러오세요. 망가진 글도 버리지 않고 남겨 두었습니다.'),
      button('button.btn.line', '보관해 둔 것 불러오기', () => go('keep'))),
    h('h2', '어떤 동의서가 필요하세요?'),
    kinds(go),
    h('div.more', link('전에 쓰던 자료 불러오기', '보관해 둔 파일이나 복사한 글을 다시 넣습니다', () => go('keep'))));
}

// 손님이 적다가 만 것이 있을 때
function unfinished() {
  const now = guestNow();
  return now && h('div.notice.tip',
    h('p', h('b', '적다 만 동의서가 있습니다. '), mine([now.form.title, nameOf({ fill: now.answers.fill }, now.form)].filter(text => text !== '이름 없음').join(', '))),
    h('div.acts',
      button('button.btn.line', '이어서 적기', () => {
        keepGuest({ open: true });
        go('guest');
      }),
      button('button.btn.line', '지우기', () => {
        keepGuest(null);
        refresh();
      })));
}
// 보관 기간이 지난 것
function tooOld() {
  const old = overdue(store.data, today());
  return old.length > 0 && h('div.notice.tip',
    h('p', h('b', `보관 기간이 지난 동의서가 ${old.length}장 있습니다. `), '개인정보는 받을 때 알려 드린 기간이 지나면 지워야 합니다.', old.some(doc => isLent(doc, sheetOf(doc))) && ' 올려 둔 사진과 영상이 있으면 먼저 내리세요.'),
    button('button.btn.line', `${old.length}장 지우기`, () => {
      const undo = dropDocs(old.map(({ id }) => id));
      refresh();
      tell(`보관 기간이 지난 동의서 ${old.length}장을 지웠습니다.`, undo);
    }));
}

// 자리가 차면 새로 받은 동의서를 저장할 수 없다. 그 전에 옮겨 두고 지우게 한다. 자리는 이 사이트의 다른 도구와 나눠 쓴다
const CROWDED = 2e6; // 글자 수. 아이폰에는 260만 자쯤 들어간다
const OLDEST = 200;
function crowded() {
  if (store.trouble || store.data.docs.length < OLDEST * 2 || Object.keys(localStorage).reduce((sum, key) => sum + localStorage.getItem(key).length, 0) < CROWDED) {
    return false;
  }
  return h('div.notice',
    h('p', h('b', '받은 동의서가 많아 자리가 얼마 남지 않았습니다. '), store.changes ? '먼저 파일로 보관하세요. 그런 다음 오래된 것부터 지울 수 있습니다.' : '파일로 보관하셨으니 오래된 것부터 지우세요. 지운 것은 보관한 파일에 남아 있습니다.'),
    store.changes
      ? button('button.btn.line', '적은 것 보관하기', () => go('keep'))
      : button('button.btn.line', `오래된 ${OLDEST}장 지우기`, () => {
        const undo = dropDocs(newestFirst(store.data.docs).slice(-OLDEST).map(({ id }) => id));
        refresh();
        tell(`오래된 동의서 ${OLDEST}장을 지웠습니다.`, undo);
      }));
}

// 받은 동의서 한 줄: 날짜, 이름, 살펴볼 것
function line(doc) {
  const sheet = sheetOf(doc);
  const [yes, no] = [yeses(doc, sheet).length, refused(doc, sheet).length];
  return button('button.entry', [
    h('b', mine(nameOf(doc, sheet))),
    h('span.date', doc.day.slice(0, 4) === today().slice(0, 4) ? `${korean(doc.day)} (${weekday(doc.day)})` : full(doc.day)),
    h('small', mine(sheet.title), yes > 0 && [', ', h('span.minus', `'예' ${yes}개`)], no > 0 && `, 동의 안 함 ${no}개`),
  ], () => go('sheet', { id: doc.id }));
}

function received() {
  const { data } = store;
  const rows = h('div');
  const draw = () => {
    const found = newestFirst(search(data, word));
    rows.replaceChildren(...found.length ? found.slice(0, many).map(line) : [h('p.none', '찾는 동의서가 없습니다.')], ...found.length > many
      ? [button('button.add', `${found.length - many}장 더 보기`, () => {
          many += 100;
          draw();
        })]
      : []);
  };
  draw();
  return [
    h('h2', `받은 동의서 ${data.docs.length}장`),
    h('div.block',
      data.docs.length > 5 && h('input', {
        'type': 'search',
        'value': word,
        'placeholder': '이름이나 전화번호로 찾기',
        'aria-label': '받은 동의서 찾기',
        'autocomplete': 'off',
        'oninput': (event) => {
          word = event.target.value;
          many = FEW;
          draw();
        },
      }),
      rows),
  ];
}

function board() {
  const { forms, docs } = store.data;
  const offer = document.querySelector('.about .links a[href="/custom/sign"]'); // 맞춤 제작을 받을 때만 쪽에 있다
  return h('section.screen', h('h1.sr', { tabIndex: -1 }, '동의서'), moveOut(), alarm(), unfinished(), tooOld(), crowded(),
    h('h2', '우리 동의서'),
    h('div.more', forms.map(({ id, title }) => link(mine(title), '고치기, 빈 종이로 뽑기', () => go('form', { id }))),
      link('＋ 동의서 더 만들기', '', begin)),
    docs.length ? received() : forms.length > 0 && h('p.say', '아직 받은 동의서가 없습니다. 아래 단추를 눌러 먼저 한 번 적어 보세요. 시험으로 적은 것은 지우면 됩니다.'),
    store.changes >= 20 && h('div.notice.tip', h('p', `받은 동의서는 이 휴대폰에만 있습니다. ${store.filed ? `${full(store.filed)}에 보관한 뒤로 더 받으셨습니다.` : '잃어버리지 않게 보관해 두세요.'}`), button('button.btn.line', '적은 것 보관하기', () => go('keep'))),
    h('div.more',
      link('가게 이름과 전화', mine(store.data.shop) || '손님 화면과 종이의 맨 위에 나옵니다', () => go('shop')),
      link('적은 것 보관하기', '파일로 저장하기, 다시 불러오기, 되돌리기', () => go('keep')),
      link('쓰는 순서와 자주 묻는 것', '', () => jump(document.querySelector('.about'))),
      offer && link('쓰던 종이 양식 그대로 받기', '맞춤 제작입니다. 회원가입서 본보기를 눌러 볼 수 있습니다', () => offer.click()),
      comeBack()),
    forms.length > 0 && h('div.dock', button('button.btn', '손님에게 건네기', start)));
}
