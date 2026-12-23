// 첫 화면: 처음 온 사람에게는 완성된 예시를, 적은 것이 있는 사람에게는 적은 서류를 보여 준다
import { korean, today } from '../core/day.js';
import { button, go, h, jump, textInput, toast } from '../core/ui.js';
import { clean } from './doc.js';
import { comeBack, moveOut } from './move.js';
import { papers } from './out.js';
import { link, mine, plain, withJosa } from './parts.js';
import { isSigned, lacks, newId, now, rowOf } from './state.js';

const STEP = 30; // 목록에 한 번에 보일 수
const MANY = 10; // 서류가 이보다 많으면 찾는 칸을 보이고, 파일로 저장해 두라고 알린다
let word = ''; // 찾는 말
let shown = STEP;

const begin = () => go('write', { id: newId(), like: '' });

export function home() {
  const used = now.keep.docs.size > 0;
  const { classList } = document.documentElement;
  if (used !== classList.contains('used')) { // 처음 화면이 목록으로 바뀌었다. 보던 자리로 돌아가면 엉뚱한 곳이 나온다
    queueMicrotask(() => scrollTo(0, 0));
  }
  classList.toggle('used', used);
  return used ? list() : landing();
}

function landing() {
  const { form, closed } = now;
  const hero = document.querySelector('.first'); // 검색으로 들어오는 쪽에는 제목과 시작 단추가 이미 있다
  return plain(
    moveOut(),
    !hero && h('h1', { tabIndex: -1 }, form.name),
    closed && h('p.say', '이 양식은 닫혀 있어서 새로 쓸 수 없습니다. 다시 쓰시려면 양식을 만들어 드린 곳에 알려 주세요.'),
    !hero && !closed && button('button.btn', '바로 시작하기', begin),
    h('p.say', '이렇게 나옵니다. 적힌 내용은 지어낸 예시입니다.'),
    papers('example', form, clean(form, form.example)),
    h('p.small', '그림을 누르면 크게 보입니다.'),
    !closed && button('button.btn', '바로 시작하기', begin),
    h('div.more',
      !closed && link('빈 종이', '뽑아서 손으로 적을 때', () => go('empty')),
      link('전에 쓰던 자료 불러오기', '보관해 둔 파일을 다시 넣습니다', () => go('backup')),
      !hero && !closed && comeBack()),
    h('p.small', '전에 적은 것이 보이지 않으면, 그때 쓴 브라우저(크롬, 삼성 인터넷, 사파리)에서 다시 여세요.'));
}

// 줄을 누르면 다 적은 서류는 종이로, 덜 적은 서류는 적는 화면으로 간다
// 이미 보낸 서류는 다 적은 것으로 본다. 양식이 새 판으로 바뀌어 꼭 적을 칸이 늘었어도 그렇다
async function open({ id, sent }) {
  try {
    await now.keep.open(id);
    go(now.closed || sent || !lacks(id, false).length ? 'sheet' : 'write', { id });
  }
  catch {
    toast('서류를 열지 못했습니다. 다시 눌러 주세요.');
  }
}

function line(doc) {
  const { id, sent } = doc;
  const [day, who, sum] = rowOf(id);
  const short = !sent && lacks(id, false).some(({ name, col }) => !['photo', 'image'].includes(now.form.map[col ? `${name}.${col}` : name].type)); // 사진은 아직 꺼내지 않았다
  const state = [isSigned(doc) && '서명 받음', sent && `${korean(sent.day)} ${sent.saved ? '저장' : '보냄'}`].filter(Boolean).join(', ');
  return button('button.entry', [
    who ? h('b', mine(who)) : h('b.minus', '이름 없음'),
    h('span.won', sum),
    h('small', [day, short && h('b.minus', '덜 적음'), state && h('b', state)].filter(Boolean).flatMap((one, i) => (i ? ['  ', one] : [one]))),
  ], () => open(doc));
}

// 목록의 차례. 나중에 쓴 것이 위다. 양식이 정한 날(sort)이 있으면 날을 적지 않은 것, 오늘부터 가까운 것, 지난 것의 차례로 보인다
export function inOrder(docs, sort = []) {
  const key = ({ values }) => sort.map(name => values[name] ?? '').join(' ');
  const past = ({ values: { [sort[0]]: day } }) => Boolean(day) && day < today();
  const order = (a, b) => (a < b ? -1 : Number(a > b));
  return [...docs].sort((a, b) => past(a) - past(b) || (past(a) ? order(key(b), key(a)) : order(key(a), key(b))) || b.made - a.made);
}

function list() {
  const { closed, keep, form: { me, map, sort } } = now;
  const docs = inOrder(keep.docs.values(), sort);
  const rows = h('div');
  const more = button('button.btn.line', '더 보기', () => {
    shown += STEP;
    draw();
  });
  function draw() {
    const found = docs.filter(({ id }) => rowOf(id).join(' ').includes(word));
    rows.replaceChildren(...found.slice(0, shown).map(line));
    if (!found.length) {
      rows.append(h('p.none', '찾는 서류가 없습니다. 다른 말로 찾아보세요.'));
    }
    more.hidden = found.length <= shown;
  }
  const search = textInput(word, {
    'type': 'search',
    'placeholder': '이름이나 날짜, 금액으로 찾기',
    'aria-label': '서류 찾기',
    'enterkeyhint': 'search',
    'oninput': ({ target }) => {
      word = target.value.trim();
      draw();
    },
  });
  if (docs.length <= MANY) {
    word = '';
  }
  draw();

  const unsaved = docs.filter(doc => doc.at > (keep.rest.filed ?? 0)).length;
  const about = document.querySelector('.about');
  const offer = about?.querySelector('a[href="/custom"]'); // 맞춤 제작을 받을 때만 쪽에 있다
  return plain(
    moveOut(),
    h('h1', { tabIndex: -1 }, now.form.name),
    closed
      ? h('p.notice', '이 양식은 닫혀 있어서 새로 쓰거나 고칠 수 없습니다. 적어 둔 서류는 하나씩 열어 PDF로 보내거나 저장해 두세요. 아래의 보관하기로 저장한 파일은 이 양식이 열려 있어야 다시 볼 수 있습니다.')
      : button('button.btn', '새로 쓰기', begin),
    h('h2', '적은 서류'),
    sort && h('p.small', `${withJosa(map[sort[0]].label, '이', '가')} 가까운 것부터 보입니다. 지난 것은 아래에 있습니다.`),
    h('div.block', docs.length > MANY && search, rows),
    more,
    unsaved >= MANY && h('div.notice.tip',
      h('p', `서류 ${unsaved}장이 이 휴대폰에만 있습니다. 잃어버리지 않게 보관해 두세요.`),
      button('button.btn.line', '적은 서류 보관하기', () => go('backup'))),
    h('div.more',
      !closed && me.length > 0 && link('우리 정보', `${me.slice(0, 2).map(field => field.label).join(', ')}처럼 서류마다 들어가는 것`, () => go('company')),
      link('적은 서류 보관하기', '파일로 저장하기, 다시 불러오기', () => go('backup')),
      !closed && link('빈 종이', '뽑아서 손으로 적을 때', () => go('empty')),
      about && link('쓰는 순서와 자주 묻는 것', '', () => jump(about)),
      offer && link('쓰던 양식 그대로 만들기', '맞춤 제작입니다. 물어보시는 데는 돈이 들지 않습니다', () => offer.click()),
      !closed && comeBack()));
}
