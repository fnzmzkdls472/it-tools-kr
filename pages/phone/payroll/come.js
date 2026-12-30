// 알바 급여 계산기에서 '급여대장에 넣기'를 눌러 왔을 때: 그분을 옮겨 적고 그분의 달력을 연다. 계산기는 이 창에만 적어 두고, 옮기고 나면 지운다
import { go } from '../core/ui.js';
import { hasRoom } from './gate.js';
import { put, read, sameOf } from './hand.js';
import { at } from './model.js';
import { nameOf, tell } from './parts.js';
import { edit, setMonth, store } from './state.js';

const KEY = 'too-liz.wage-hand';

function waiting() {
  try {
    return read(sessionStorage.getItem(KEY));
  }
  catch {
    return null;
  }
}

// 옮겨 적고 { 갈 화면, 할 말, 되돌리는 함수 } 를 준다. 넘어온 것이 없으면 null
export function take() {
  const made = waiting();
  if (!made) {
    return null;
  }
  sessionStorage.removeItem(KEY);
  const { month, person: { name }, rule } = made;
  const old = sameOf(store.data, made);
  let id;
  const undo = edit(['people', 'months', 'shop', 'rules', 'payday'], data => (id = put(data, made)));
  setMonth(month);
  const { five } = at(store.data.rules, month);
  const done = old
    ? `${name ? `${name} 님의 ` : ''}${nameOf(month)} 급여를 계산기에 적은 것으로 바꿨습니다.`
    : name ? `${name} 님의 ${nameOf(month)} 급여를 옮겼습니다. 이제 이 휴대폰에 남습니다.` : '계산기에 적은 것을 옮겼습니다. 이름을 적어 두세요.';
  return {
    screen: name ? 'who' : 'person',
    params: name ? { id } : { id, fresh: true },
    say: five === rule.five ? done : `${done} 가게에 골라 둔 '5명 ${five ? '이상' : '미만'}'으로 계산합니다.`,
    undo: old && undo,
  };
}

export function bring() {
  const made = waiting();
  if (made && (sameOf(store.data, made) || hasRoom(made.person, { hand: true }))) {
    const { screen, params, say, undo } = take();
    go(screen, params);
    tell(say, undo);
  }
}
