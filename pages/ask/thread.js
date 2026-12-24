// 신청 확인 화면(/ask#열쇠). 보낸 것과 답을 보고, 더 보내고, 지운다. 모양은 ask.mjs 에 있다.
import { button, h } from '../phone/core/ui.js';
import { save } from '../phone/core/send.js';
import { keepLink } from './keep.js';
import { picker } from './pick.js';
import { DAYS, MAX_SAY, WANTS, isPhoto } from './rules.js';
import { Refused, eraseAsk, forget, readAsk, readFile, remember, sendFile, sendSay, sentBefore } from './send.js';

const root = document.getElementById('thread');
const FRESH = 3 * 60_000; // 보낸 지 얼마 되지 않았으면 저장한 것이 아직 다 퍼지지 않아서 보이지 않을 수 있다
const AGAIN = 10_000;

const two = n => String(n).padStart(2, '0');
const dayOf = (d, year = true) => `${year ? `${d.getFullYear()}년 ` : ''}${d.getMonth() + 1}월 ${d.getDate()}일`;
const timeOf = at => (d => `${dayOf(d, false)} ${two(d.getHours())}:${two(d.getMinutes())}`)(new Date(at));
const FORM = () => h('a.btn', { href: '/custom#ask' }, '양식 보내러 가기');

let clock; // 다시 불러오기를 기다리는 시계
let seen = 0; // 마지막으로 불러온 때

function tell(title, ...kids) {
  root.replaceChildren(h('h1', title), ...kids.map(kid => typeof kid === 'string' ? h('p', kid) : kid));
}

// 주소에 열쇠가 없을 때: 이 휴대폰에서 보낸 것이 있으면 거기로 이어 준다
function without() {
  const list = sentBefore();
  if (list.length) {
    tell('신청 확인', '이 기기에서 보내신 신청입니다. 눌러서 여세요.', h('div.links', list.map(a => h('a', { href: `#${a.key}` }, `${a.number}`, h('small', timeOf(a.at))))));
  }
  else {
    tell('신청 확인', '양식을 보내신 분께 드린 주소로 열어야 보입니다. 문자나 메일로 받으신 주소를 눌러 주세요.', FORM());
  }
}

async function open() {
  clearTimeout(clock);
  const key = location.hash.match(/^#([\w-]{22})/)?.[1]; // 보내다가 뒤에 다른 글자가 붙어도 열린다
  if (!key) {
    location.hash.length > 1 ? tell('주소가 잘렸습니다', '받으신 주소를 처음부터 끝까지 그대로 눌러 주세요.') : without();
    return;
  }
  if (!root.querySelector('.talk')) {
    tell('신청 확인', '불러오고 있습니다.');
  }
  try {
    const ask = await readAsk(key);
    seen = Date.now();
    remember({ key, number: ask.number, at: ask.at });
    draw(key, ask);
  }
  catch (error) {
    if (!(error instanceof Refused) || error.status !== 404) {
      tell('불러오지 못했습니다', '인터넷이 되는지 보고 다시 열어 주세요.', button('button.btn', '다시 열기', open));
      return;
    }
    const mine = sentBefore().find(a => a.key === key);
    if (mine && Date.now() - Date.parse(mine.at) < FRESH) {
      tell(`신청 ${mine.number}`, '잘 받았습니다. 방금 보내신 것은 1분쯤 뒤에 여기에 보입니다. 기다리지 않고 닫으셔도 됩니다.');
      clock = setTimeout(open, AGAIN);
      return;
    }
    forget(key);
    tell('신청을 찾을 수 없습니다', `이미 지우셨거나, 보내신 지 ${DAYS}일이 지나 저절로 지워진 신청입니다.`, FORM());
  }
}

// 저희가 올린 파일은 화면을 열 때 미리 받아 둔다. 그래야 단추를 누른 그 자리에서 저장하는 창이 열린다
function ours(key, { tag, name, type }) {
  const place = h('div.ours-file', h('p.fine', `${name} 불러오는 중`));
  readFile(key, tag).then((blob) => {
    const file = new File([blob], name, { type });
    const url = isPhoto(type) && URL.createObjectURL(blob);
    place.replaceChildren(...[
      url && h('a.shot', { href: url, target: '_blank' }, h('img', { src: url, alt: name })),
      button('button.btn.line', isPhoto(type) ? '그림 저장하기' : `${name} 받기`, () => save([file])),
    ].filter(Boolean));
  }).catch(() => place.replaceChildren(h('p.fine', `${name} 을 불러오지 못했습니다. 이 화면을 새로 고쳐 주세요.`)));
  return place;
}

function sayView(key, { at, by, say, files, link }) {
  const us = by === 'us';
  return h(`li${us ? '.us' : ''}`,
    h('p.by', h('b', us ? 'too-liz의 답' : '보내신 것'), h('small', timeOf(at))),
    say && h('p.words', say),
    files.length > 0 && (us ? h('div', files.map(f => ours(key, f))) : h('ul.names', files.map(f => h('li', f.name)))),
    link && h('a.btn', { href: link.href }, link.label || '열어 보기'));
}

function draw(key, ask) {
  const list = h('ol.talk', ask.says.map(say => sayView(key, say)));
  const wait = h('p.tip', '답을 쓰고 있습니다. 늦어도 3영업일 안에 여기에 올리고 알려 드립니다. 영업일은 토요일, 일요일, 공휴일을 뺀 날입니다.');
  const waiting = () => {
    wait.hidden = list.lastElementChild?.classList.contains('us') ?? false;
  };
  waiting();
  tell(`신청 ${ask.number}`,
    `${dayOf(new Date(ask.at))}에 보내셨습니다. 답을 올리면 ${ask.contact.by === 'phone' ? '문자' : '메일'}(${ask.contact.to})로 알려 드립니다.`,
    h('p', '받고 싶으신 것: ', h('b', WANTS[ask.want] ?? WANTS.any)),
    list, wait, more(key, list, waiting), tail(key, ask));
}

// 더 보내는 칸
function more(key, list, waiting) {
  const pick = picker();
  const text = h('textarea', { 'rows': 3, 'maxLength': MAX_SAY, 'aria-labelledby': 'more-title' });
  const said = h('p.said', { role: 'status' });
  const go = h('button.btn', { type: 'submit' }, '더 보내기');
  let busy = false;
  const put = (say) => {
    list.append(sayView(key, say));
    waiting();
    text.value = '';
    pick.clear();
    said.textContent = '보냈습니다.';
  };
  return h('form.askform', {
    noValidate: true,
    async onsubmit(event) {
      event.preventDefault();
      const say = text.value.trim();
      const files = [...pick.files];
      if (busy || pick.busy()) {
        return;
      }
      if (!say && !files.length) {
        said.textContent = '하실 말씀이나 사진을 넣어 주세요.';
        return;
      }
      const bare = pick.bare();
      if (bare) {
        said.textContent = bare;
        return;
      }
      busy = true;
      go.setAttribute('aria-disabled', 'true');
      said.textContent = '보내고 있습니다. 이 화면을 닫지 마세요.';
      const sent = at => put({ at, by: 'guest', say, files });
      try {
        for (const item of files) {
          await sendFile(key, item);
        }
        const { at } = await sendSay(key, { say, files });
        sent(at);
      }
      catch (error) {
        said.textContent = error instanceof Refused && error.why === 'many'
          ? '이 신청에는 더 보내실 수 없습니다. 메일로 보내 주세요.'
          : error instanceof Refused && error.status === 404
            ? '이 신청은 이미 지워졌습니다. 새로 보내 주세요.'
            : '보내지 못했습니다. 적으신 것은 그대로 있습니다. 인터넷이 되는지 보고 다시 눌러 주세요.';
      }
      finally {
        busy = false;
        go.removeAttribute('aria-disabled');
      }
    },
  },
  h('div.q', h('h2', { id: 'more-title' }, '더 하실 말씀'), h('p', '고칠 곳이나 물어보실 것을 적어 주세요. 사진을 더 보내셔도 됩니다.'), text, pick.box),
  h('div.q', go, said));
}

// 주소 보관과 지우기
function tail(key, ask) {
  // 저절로 지워지는 날은 보낸 이가 마지막으로 말한 날부터 센다(server.js 의 newSay)
  const last = new Date(Math.max(Date.parse(ask.at), ...ask.says.filter(s => s.by === 'guest').map(s => Date.parse(s.at))) + DAYS * 86400e3);
  const keep = keepLink(key, ask.number, '이 화면의 주소를 나에게 보내 두기');
  const place = h('div.erase');
  const said = h('p.said', { role: 'status' });
  const first = button('button.quit', '보내신 것 모두 지우기', () => place.replaceChildren(
    h('p', '여기에 있는 글과 사진이 모두 지워지고 되돌릴 수 없습니다. 아직 답을 받지 않으셨으면 신청도 취소됩니다. 맡기신 뒤에 법에 따라 남기는 주문 기록은 그대로 있습니다.'),
    h('div.acts',
      button('button.btn.line', '그만두기', () => place.replaceChildren(first)),
      button('button.btn.red', '모두 지우기', async (event) => {
        event.target.disabled = true;
        said.textContent = '지우고 있습니다.';
        try {
          await eraseAsk(key);
          forget(key);
          tell('모두 지웠습니다', `신청 ${ask.number}의 글과 사진을 지웠습니다. 답은 더 보내 드리지 않습니다.`, FORM());
          scrollTo(0, 0);
        }
        catch {
          event.target.disabled = false;
          said.textContent = '지우지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.';
        }
      }))));
  place.append(first);
  return h('div.tail',
    keep.press, keep.said, keep.area,
    h('p.fine', `이 주소로 열면 보내신 것이 보입니다. 다른 분께는 보내지 마세요. ${dayOf(last)}까지 보실 수 있고, 그 뒤에는 저절로 지워집니다. 받으신 파일은 그 전에 저장해 두세요.`),
    place, said);
}

addEventListener('hashchange', () => {
  root.replaceChildren();
  open();
});
// 답이 왔는지 보러 다시 돌아왔을 때. 적고 있던 것이 있으면 그대로 둔다
document.addEventListener('visibilitychange', () => {
  const typed = root.querySelector('textarea:not([hidden])')?.value || root.querySelector('.picked li');
  if (document.visibilityState === 'visible' && seen && Date.now() - seen > 60_000 && !typed) {
    open();
  }
});
open();
