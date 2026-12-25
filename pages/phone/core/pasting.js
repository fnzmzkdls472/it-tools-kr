// 글을 붙여 넣는 칸. 넣자마자 읽어서 보여 주고, 다 넣기 전에 떠나면 적다 만 것으로 남긴다. 무슨 글인지는 모른다
import { button, h } from './ui.js';

export const LONG = 20000; // 이보다 긴 글은 적다 만 것으로 남기지 않는다. 다시 붙여 넣거나 파일을 다시 고르면 된다

// 저장하면 안 되는 글을 이 창에만 들고 있는 자리. store 대신 준다
export function inHand() {
  const drafts = {};
  return { drafts, setDraft: (name, value) => (drafts[name] = value) };
}

// store: 적다 만 글을 남길 자료, draft: 남길 때의 이름, most: 남길 글의 길이, look(글): 글이 바뀔 때마다 할 일
// label: 무슨 글인지, shape: 칸의 모양, hint: 빈 칸에 보일 말, none: 복사한 것이 없을 때의 말
export function pasteBox({ store, draft, most = LONG, look, label, shape, hint = '여기를 길게 눌러 붙여 넣으세요', none }) {
  const box = h(shape, { 'aria-label': label, 'placeholder': hint, 'rows': 5, 'autocomplete': 'off', 'value': store.drafts[draft]?.text ?? '' });
  const say = h('p.small', { role: 'status' });
  let timer;
  const keep = () => store.setDraft(draft, box.value.trim() && box.value.length <= most && { text: box.value });
  const run = () => {
    clearTimeout(timer);
    timer = 0;
    say.textContent = '';
    keep();
    look(box.value);
  };
  box.addEventListener('input', (event) => {
    clearTimeout(timer);
    if (event.inputType === 'insertFromPaste') { // 글자판을 내리고 읽은 것을 보인다
      box.blur();
      run();
      return;
    }
    timer = setTimeout(run, box.value.length > 3000 ? 500 : 150);
  });
  function put(text) {
    if (box.value.includes(text.trim())) {
      say.textContent = '이미 들어 있는 글입니다.';
      return;
    }
    box.value = [box.value.trim(), text.trim()].filter(Boolean).join('\n\n');
    run();
  }
  async function bring() {
    let text;
    try {
      text = await navigator.clipboard.readText();
    }
    catch {
      say.textContent = '여기서는 저절로 넣을 수 없습니다. 노란 칸을 길게 눌러 붙여 넣으세요.';
      return;
    }
    text.trim() ? put(text) : (say.textContent = none);
  }
  return {
    box,
    say,
    put,
    button: button('button.btn.line', '복사한 글 넣기', bring),
    stop: () => clearTimeout(timer), // 다 넣었으니 이제 남기지 않는다
    leave() {
      timer && keep();
    },
  };
}
