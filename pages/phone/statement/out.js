// 명세서를 그려서 보여 주고 보낸다
import { korean, moveMonth, parts, today } from '../core/day.js';
import { print } from '../core/pdf.js';
import { fileName, save, send } from '../core/send.js';
import { back, button, form, go, h, refresh, replace } from '../core/ui.js';
import { unfinished } from './draft.js';
import { copyButton, doing, dueWord, gone, link, nameField, screen, whereSaved, won } from './parts.js';
import { loadImage } from './seal.js';
import { sheet as draw } from './sheet.js';
import { inOrder, markSent, month, store, sumOf } from './state.js';

const monthName = when => `${parts(when)[1]}월`;

// ---- 그리기
let made = {}; // 마지막으로 만든 명세서. 크게 보고 돌아왔을 때 다시 만들지 않는다

// 명세서 파일을 만든다. urls 에 쪽마다 그림 주소가 하나씩 쌓이고, 다 되면 ready 가 { pngs, pdf, stampless } 를 준다
function make(s, me, example) {
  const options = { example, today: example ? '' : today() };
  const key = JSON.stringify([s, me, options]);
  if (made.key !== key) {
    made.urls?.forEach(url => URL.revokeObjectURL(url));
    const now = made = { key, urls: [] };
    now.ready = (async () => {
      const photo = me.seal === 'photo' && me.photo;
      const stamp = photo ? await loadImage(photo).catch(() => null) : null; // 도장 그림이 망가졌어도 명세서는 나가야 한다
      const files = await print(paper => draw(paper, s, me, { stamp, ...options }), (png) => {
        if (made === now) {
          now.urls.push(URL.createObjectURL(png));
          now.onPage?.(now.urls[now.urls.length - 1], now.urls.length - 1);
        }
      });
      return { ...files, stampless: Boolean(photo && !stamp) };
    })();
    now.ready.catch(() => {
      now.key = ''; // 못 그렸으면 다음에 처음부터 다시 그린다
    });
  }
  return made;
}

// 명세서 그림. 그려지는 대로 한 쪽씩 나오고, 누르면 크게 보인다. view.ready 는 파일이 다 만들어졌을 때
export function papers(s, me, example) {
  const now = make(s, me, example);
  const waiting = () => h('p', '명세서를 그리고 있습니다');
  let wait = waiting();
  const view = Object.assign(h('div.papers', wait), { ready: now.ready });
  const add = (src, i) => { // 기다리던 자리에 그림이 들어가고, 다음 쪽이 들어갈 자리를 그 아래에 새로 둔다
    const next = waiting();
    wait.replaceWith(button('button', h('img', { src, alt: `${s.customer.name} 거래명세서 ${i + 1}쪽. ${dueWord(s.due, s.month)} ${won(Math.abs(s.due))}` }), () => go('zoom')), next);
    wait = next;
  };
  now.urls.forEach(add);
  now.onPage = add;
  now.ready.then(() => wait.remove(), () => {
    view.replaceChildren(h('p', '명세서를 그리지 못했습니다. 다른 창을 닫고 다시 해 보세요.', button('button.btn', '다시 그리기', refresh)));
  });
  return view;
}

export function zoom() {
  if (!made.urls?.length) { // 크게 보던 중에 새로 고쳤다
    back();
    return h('div');
  }
  return screen('크게 보기', '', h('div.pan', { tabIndex: 0 }, made.urls.map(src => h('img', { src, alt: '' }))));
}

// ---- 내 상호가 없으면 명세서를 만들기 전에 그것만 묻는다
export function ask(params) {
  if (store.data.me.name) { // 명세서에서 뒤로 왔다. 이미 적었으니 건너뛴다
    back();
    return h('div');
  }
  const row = nameField('내 상호', 'me', { autocomplete: 'organization' });
  return screen('명세서 만들기', '', form(() => {
    const name = row.input.value.trim();
    if (!name) {
      return row.say('명세서에 넣을 상호를 적으세요. 예: 예시상회', true);
    }
    store.change((data) => {
      data.me.name = name;
    }, 0);
    store.setDraft('me', null);
    go('sheet', params);
  },
  h('p.say', '보내는 곳에 넣을 내 상호를 적으세요.'),
  h('div.block', row),
  h('p.small', '한 번만 적으면 됩니다. 등록번호와 도장은 나중에 내 정보에서 넣을 수 있습니다.'),
  h('button.btn', { type: 'submit' }, '명세서 보기')));
}

// ---- 보내기
function dataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

// 그달에 납품한 곳 가운데 아직 보내지 않은 다음 거래처. 목록 순서대로 돌아간다
function nextOne(who, when) {
  const all = inOrder(when);
  const at = all.findIndex(s => s.customer.id === who);
  return [...all.slice(at + 1), ...all.slice(0, at)].find(s => s.sales.length && !s.customer.sent[when])?.customer;
}

// 보내기 전에 알아야 할 것: 납품이 없는 달, 적다 만 것, 뒤에 받은 돈, 이미 보낸 것
function notes(s) {
  const { id: who, sent } = s.customer;
  const last = moveMonth(s.month, -1);
  const mark = sent[s.month];
  return [
    !s.sales.length && h('div.notice.tip', h('p', `${monthName(s.month)}에는 적은 납품이 없습니다. `, sumOf(who, last).sales.length > 0
      && button('button', `${monthName(last)} 명세서 보기`, () => replace('sheet', { who, month: last })))),
    ...unfinished(who).map(({ what, open }) => h('div.notice.tip', h('p', `적다 만 것: ${what}. 저장하지 않아서 이 명세서에는 없습니다. `, button('button', '이어서 적기', open)))),
    s.late !== 0 && h('p.small', `${s.after.map(row => korean(row.day)).join(', ')}에 받은 돈에서 ${won(s.late)}을 뺐습니다.`),
    mark && h('p.small', `${korean(mark.day)}에 ${mark.saved ? '휴대폰에 저장했습니다. ' : '보냈습니다. '}`, button('button', '안 보낸 것으로 하기', () => {
      markSent(who, s.month);
      refresh();
    })),
  ];
}

export function sheet({ who, month: when = month() }) {
  const s = sumOf(who, when);
  if (!s) {
    return gone();
  }
  const { me } = store.data;
  const { name } = s.customer;
  const [y, m] = parts(when);
  const title = fileName(`${y}년 ${m}월 거래명세서 ${name}`);
  const picture = papers(s, me);
  const say = h('div', { role: 'status' });
  let files = {};

  // 보내거나 저장한 뒤에 할 말과, 이어서 할 일 하나: 다음 거래처. 다 보냈으면 적은 것 보관하기
  function after(result) {
    if (result === 'closed') {
      return;
    }
    if (result === 'hold') { // 앱 안 브라우저는 그림이 쪽 안에 들어 있어야 길게 눌러 저장된다
      say.replaceChildren(h('p', '이 앱 안에서는 보내거나 저장할 수 없습니다. 위의 그림을 길게 눌러 저장하세요.'));
      Promise.all(files.png.map(dataUrl)).then(urls => picture.replaceChildren(...urls.map(src => h('img', { src, alt: title }))));
      scrollTo(0, 0);
      return;
    }
    const saved = result !== 'sent';
    if (!saved || !store.data.customers.find(c => c.id === who).sent[when]) {
      markSent(who, when, { day: today(), saved });
    }
    const next = nextOne(who, when);
    say.replaceChildren(
      h('p', saved ? whereSaved(result, files.one === files.png) : '보낸 곳에 명세서가 들어갔는지 확인하세요.'),
      next
        ? button('button', `다음 거래처: ${next.name}`, () => replace('sheet', { who: next.id, month: when }))
        : store.changes > 0 ? button('button', '적은 것 보관해 두기', () => go('keep')) : '');
  }
  const act = (look, text, how, kind) => button(look, text, () => how(files[kind]).then(after), { disabled: true });
  const buttons = h('div.acts',
    act('button.btn', '그림으로 보내기', send, 'png'),
    act('button.btn.line', 'PDF로 보내기', send, 'pdf'),
    act('button.btn.line', '휴대폰에 저장', save, 'one'));

  // 공유창은 누른 바로 그때만 열려서, 파일을 미리 만들어 두고 단추를 켠다
  picture.ready.then(({ pngs, pdf, stampless }) => {
    const png = pngs.map((blob, i) => new File([blob], `${title}${pngs.length > 1 ? ` ${i + 1}` : ''}.png`, { type: 'image/png' }));
    const one = new File([pdf], `${title}.pdf`, { type: 'application/pdf' });
    files = { png, pdf: [one], one: png.length > 1 ? [one] : png };
    buttons.querySelectorAll('button').forEach((el) => {
      el.disabled = false;
    });
    if (stampless) {
      picture.before(h('div.notice.tip', h('p', '도장 사진을 읽지 못해 도장 없이 그렸습니다. ', button('button', '다시 고르기', () => go('me', { at: 'seal' })))));
    }
  }, () => {});

  return screen(doing(name, `${m}월 거래명세서`), '',
    h('p.owed', `${dueWord(s.due, when)} `, h('b', won(Math.abs(s.due)))),
    notes(s),
    s.due > 0 && me.account && copyButton('button.plain', '금액과 계좌를 글로 복사하기',
      () => `${me.name}입니다. ${m}월 거래명세서 보냅니다.\n내실 금액: ${won(s.due)}\n입금 계좌: ${me.account}`,
      '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요. 받는 분이 계좌를 복사할 수 있습니다.'),
    h('p.small', '그림을 누르면 크게 보입니다. 보내기 전에 확인하세요.'),
    picture,
    h('div.more',
      link('내 정보', '등록번호, 도장, 입금 계좌를 넣거나 고칩니다', () => go('me')),
      link('거래처 정보', '받는 곳의 등록번호와 주소를 넣거나 고칩니다', () => go('info', { who }))),
    h('div.dock',
      !me.account && s.due > 0 && h('p.small', '입금 계좌가 없습니다. ', button('button', '적어 넣기', () => go('me', { at: 'account' }))),
      say,
      buttons));
}
