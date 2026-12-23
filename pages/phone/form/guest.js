// 손님에게 건네는 화면. 정의의 묶음에 guest: true 가 있는 양식에만 나온다
// 손님 손에 있는 동안에는 어느 화면으로 가든 그 서류 하나만 보이고, 직원이 단추를 꾹 눌러야 풀린다
import { holdButton } from '../core/hold.js';
import { back, button, finish, go, h, hush, refresh, replace } from '../core/ui.js';
import { drawn, papers } from './out.js';
import { mine } from './parts.js';
import { asks, change, held, hold, isSigned, nameOf, now, unsigned, us, whole } from './state.js';
import { ask } from './us.js';
import { fields } from './write.js';

const page = (...kids) => h('section.screen.guest', ...kids);
const stop = () => holdButton('그만하려면 직원이 여기를 꾹 누르세요', take);

// 건넨다. 종이에 들어갈 우리 정보가 비어 있으면 그것부터 묻는다
export function hand(id) {
  if (!now.keep.docs.has(id)) {
    change(id, values => values);
  }
  if (asks(id)) {
    go('before', { id });
    return;
  }
  hold({ id, depth: history.state.depth, done: false });
  go('guest', { id });
}

export function before({ id }) {
  if (!asks(id)) { // 다 적고 나서 앞으로 가기로 다시 왔다
    back();
    return h('div');
  }
  return ask(id, () => {
    hold({ id, depth: history.state.depth - 1, done: false });
    finish('guest', { id });
  });
}

// 직원이 받아 들었다. 건넬 때의 화면으로 돌아가고, 손님이 다 적었으면 서류를 연다
function take() {
  const { id, depth, done } = held();
  const steps = history.state.depth - depth;
  hold();
  if (done) {
    steps > 0 ? finish('sheet', { id, from: 'write' }, null, steps) : go('sheet', { id });
  }
  else {
    steps > 0 ? back(steps) : refresh();
  }
}

// ---- 손님이 보는 화면
export function guest({ id }) {
  if (isSigned(now.keep.docs.get(id))) { // 서명할 곳이 둘인데 하나를 하고 뒤로 왔다. 서명한 것은 고치지 못한다
    return read({ id });
  }
  hush();
  const shop = us()['상호'];
  const view = fields(id, { who: 'guest' });
  return page(
    shop && h('p.from', mine(shop)),
    h('h1', { tabIndex: -1 }, mine(nameOf(id))),
    h('p.say', `읽고 적어 주세요.${unsigned(id).length ? ' 다 적으면 서류를 보고 서명합니다.' : ''}`),
    view,
    button('button.btn', '다 적었습니다', () => {
      if (view.check()) {
        unsigned(id).length ? go('read', { id }) : end();
      }
    }),
    stop());
}

// 서명하기 전에 무엇에 서명하는지 본다
export function read({ id }) {
  hush();
  const signs = unsigned(id);
  return page(
    h('h1', { tabIndex: -1 }, '이대로 맞나요?'),
    h('p.say', '서류를 읽어 주세요. 그림을 누르면 크게 보입니다. 맞으면 서명해 주세요.'),
    papers(`${id} ${now.turn}`, now.form, { ...us(), ...whole(id) }),
    signs.map(({ name, label }) => button('button.btn', `${label.replace(/ ?서명$/, '')} 서명하기`.trim(), () => go('sign', { id, name }))),
    !isSigned(now.keep.docs.get(id)) && button('button.btn.line', '고치기', () => back()),
    stop());
}

function end() {
  hold({ done: true });
  replace('thanks');
}

// 서명 하나를 마쳤다. 서명할 곳이 더 있으면 서류로 돌아간다
export function signedByGuest() {
  unsigned(held().id).length ? back() : end();
}

function bye(id) {
  return h('section.screen.guest.quiet',
    h('h1', { tabIndex: -1 }, isSigned(now.keep.docs.get(id)) ? '서명을 받았습니다' : '다 적으셨습니다'),
    h('p.say', '고맙습니다. 직원에게 돌려주세요.'),
    holdButton('직원은 여기를 꾹 누르세요', take));
}

// 손님이 뒤로 가기를 눌러 다른 화면으로 갔거나, 창을 닫았다가 다시 열었다. 가게의 기록 대신 보인다
function resting(id) {
  return h('section.screen.guest.quiet',
    h('h1', { tabIndex: -1 }, '적던 서류가 있습니다'),
    h('p.say', mine(nameOf(id))),
    button('button.btn', '이어서 적기', () => {
      hold({ depth: history.state.depth }); // 직원이 받으면 여기로 돌아온다
      go('guest', { id });
    }),
    stop());
}

// 손님 손에 있을 때 보일 화면. name 은 가려던 화면, show 는 그 화면을 그리는 함수다
const OPEN = {
  guest: () => true,
  read: () => true,
  zoom: drawn,
  sign: (id, { name }) => unsigned(id).some(one => one.name === name),
};

// 화면들을 감싼다. 손님에게 건넨 동안에는 어느 화면으로 가든 그 서류만 보이고, 손님만 보는 화면은 직원이 받은 다음에는 열리지 않는다
export function guarded(screens) {
  return Object.fromEntries(Object.entries(screens).map(([name, view]) => [name, (params) => {
    if (held() && !now.keep.docs.has(held().id)) { // 다른 창에서 지웠다
      hold();
    }
    const some = held();
    document.documentElement.classList.toggle('held', Boolean(some));
    if (!some) {
      if (['guest', 'read'].includes(name)) {
        back();
        return h('div');
      }
      return view(params);
    }
    const { id, done } = some;
    return done ? bye(id) : OPEN[name]?.(id, params) ? view({ ...params, id }) : resting(id);
  }]));
}
