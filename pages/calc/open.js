// 시험할 때 쓴다. 손님이 여는 쪽 그대로를 열고, 사람처럼 누르고 적는다
import { JSDOM, VirtualConsole } from 'jsdom';

// day 는 한국의 오늘. share 를 주면 공유창이 있는 휴대폰(touch 가 false 면 공유창이 있는 컴퓨터), copies 가 false 면 복사가 막힌 곳이다
// restored 에는 뒤로 가기로 다시 열 때 브라우저가 되살려 둔 것을 적는다. 쪽의 스크립트보다 먼저 돈다
export function openPage(html, path, day, { share, touch = Boolean(share), copies = true, restored = '' } = {}) {
  const console = new VirtualConsole();
  const noise = [];
  for (const kind of ['log', 'info', 'warn', 'error', 'jsdomError']) {
    console.on(kind, message => noise.push(String(message)));
  }
  const clipboard = [];
  const at = html.lastIndexOf('<script>');
  const { window } = new JSDOM(`${html.slice(0, at)}<script>${restored}</script>${html.slice(at)}`, {
    url: `https://too-liz.com${path}`,
    runScripts: 'dangerously',
    pretendToBeVisual: true, // 이것이 없으면 늘 안 보이는 쪽(document.hidden)이 된다
    virtualConsole: console,
    beforeParse(w) {
      Object.assign(w, { TextDecoder, TextEncoder }); // 브라우저에는 다 있는데 jsdom 에는 없다
      w.Date.now = () => Date.parse(`${day}T12:00:00+09:00`);
      w.matchMedia = query => ({ matches: query === `(pointer: ${touch ? 'coarse' : 'fine'})` });
      w.navigator.share = share;
      w.navigator.clipboard = { writeText: async text => (copies ? clipboard.push(text) : Promise.reject(new Error('막힘'))) };
      w.document.execCommand = () => copies;
    },
  });
  const $ = id => window.document.getElementById(id);
  const fire = (node, type) => node.dispatchEvent(new window.Event(type, { bubbles: true }));
  return {
    window,
    clipboard,
    noise,
    $,
    fire,
    say: id => $(id).textContent,
    // 화면에 보이는지. 감춘 칸 안에 있어도 보이지 않는 것이다
    seen: id => !$(id).closest('[hidden]'),
    // 칸을 눌러 적는다. 아직 칸에서 나가지 않았다
    write(id, text) {
      $(id).focus();
      $(id).value = text;
      fire($(id), 'input');
    },
    enter(id) {
      $(id).focus();
      $(id).dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter' }));
    },
    check(id, on = true) {
      $(id).checked = on;
      fire($(id), 'change');
    },
    choose(id, value) {
      $(id).value = value;
      fire($(id), 'change');
    },
    press: async (id) => {
      $(id).click();
      await new Promise(resolve => setTimeout(resolve));
    },
  };
}
