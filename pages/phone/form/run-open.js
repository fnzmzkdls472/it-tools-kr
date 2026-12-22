// 손님의 양식(/f/번호). 번호로 잠근 양식을 받아, 주소의 # 뒤에 있는 열쇠로 연다
import { button, h } from '../core/ui.js';
import { run } from './app.js';
import { read } from './check.js';
import { openKeep } from './keep.js';
import { addressOf, load, readAddress } from './lock.js';
import { showTrouble } from './parts.js';

const WAIT = 3000; // 한 번 연 양식은 인터넷이 느릴 때 이만큼만 기다리고, 남겨 둔 것으로 연다
const LONG = 10000; // 처음 여는 양식이 이만큼 지나도 오지 않으면 느리다고 알린다. 받는 일은 이어 간다

// again 이면 다시 여는 단추를 준다. 홈 화면에서 연 것에는 새로 고침 단추가 없다
function tell(title, text, again = false) {
  document.getElementById('app').replaceChildren(h('section.screen',
    h('h1', title),
    h('p.say', text),
    again && button('button.btn', '다시 열기', () => location.reload())));
}

async function open() {
  const { id, key: given } = readAddress(location.href);
  if (!id) {
    tell('주소가 맞지 않습니다', '보내 드린 주소를 처음부터 끝까지 그대로 눌러 주세요.');
    return;
  }
  const keep = await openKeep(`too-liz.form.${id}`, { tell: showTrouble });
  const old = keep.rest.lock ?? {}; // 전에 열었으면 { key, v, closed }
  const saved = keep.rest.forms?.[old.v];

  // 양식을 받아 휴대폰에 남겨 둔다. 지워진 양식이면 닫혔다고 적어 둔다
  async function get(key) {
    try {
      const def = await load(id, key);
      const form = read(def);
      keep.set('forms', { ...keep.rest.forms, [def.v]: def });
      keep.set('lock', { key, v: def.v });
      return { def, form, key, closed: false };
    }
    catch (error) {
      if (error.code === 'key' && old.key && key !== old.key) { // 주소가 잘렸어도 전에 쓴 열쇠가 있다
        return get(old.key);
      }
      if (error.code === 'gone' && saved) {
        keep.set('lock', { ...old, closed: true });
        return { closed: true };
      }
      throw error.code ? error : new Error('양식에 잘못된 곳이 있어 열 수 없습니다. 양식을 만들어 드린 곳에 알려 주세요.');
    }
  }

  const slow = new Promise(resolve => saved && setTimeout(resolve, WAIT, {}));
  const late = saved ? 0 : setTimeout(tell, LONG, '양식을 열고 있습니다', '인터넷이 느립니다. 조금 더 기다리거나, 인터넷이 잘 되는 곳에서 다시 열어 주세요.', true);
  let got;
  try {
    got = await Promise.race([get(given || old.key || ''), slow]);
  }
  catch ({ message, code }) {
    if (!saved) {
      tell('양식을 열지 못했습니다', message, ['offline', 'broken'].includes(code));
      return;
    }
    got = {};
  }
  finally {
    clearTimeout(late);
  }
  const { def, form, key, closed } = { def: saved, key: old.key, closed: old.closed, ...got };
  document.title = def.name;
  document.head.append(h('meta', { name: 'apple-mobile-web-app-title', content: def.name })); // 홈 화면에 추가할 때의 이름
  run({ def, form: form ?? read(def), keep, key, closed, url: addressOf(location.origin, id, key) });
}

open();
