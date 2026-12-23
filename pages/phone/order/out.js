// 확인 그림과 하루치 주문표를 그려서 보여 주고 보낸다
import { clock, korean, today, weekday } from '../core/day.js';
import { A4, paper } from '../core/paper.js';
import { print } from '../core/pdf.js';
import { fileName, save, send } from '../core/send.js';
import { back, button, go, h, refresh } from '../core/ui.js';
import { WIDE, WIDTH, slip, wall as wallOf } from './draw.js';
import { bill, message, nameOf, onDay } from './model.js';
import { byText } from './order.js';
import { copyButton, gone, link, screen, whereSaved } from './parts.js';
import { edit, orderOf, store } from './state.js';

const ruler = width => paper(document.createElement('canvas').getContext('2d'), Math.round(1654 * width / A4.w), { w: width, h: width }); // 글자 너비를 재는 데만 쓴다

// ---- 그리기
const LONG = 1400; // 이보다 긴 그림(mm)은 그리지 못하는 휴대폰이 있다. 그때는 A4 로 나눈 그림을 보낸다
let made = {}; // 마지막으로 만든 그림. 크게 보고 돌아왔을 때 다시 만들지 않는다

// width 짜리 그림을 그린다. ready 는 { pngs, pdf } 를 준다. pdf 는 A4 로 나눈 것이 있을 때만 있다
function papers(key, width, plan, alt) {
  if (made.key !== key) {
    made.urls?.forEach(url => URL.revokeObjectURL(url));
    const now = made = { key, urls: [] };
    const show = (png) => {
      if (made === now) {
        now.urls.push(URL.createObjectURL(png));
        now.onPage?.(now.urls[now.urls.length - 1]);
      }
    };
    now.ready = (async () => {
      const one = plan(ruler(width));
      const sheets = brush => one.pages.map(draw => () => draw(brush));
      if (one.pages && one.height > LONG) {
        return print(sheets, show);
      }
      const { pngs } = await print(brush => [() => one.draw(brush)], show, { w: width, h: one.height });
      return { pngs, pdf: one.pages && (await print(sheets)).pdf };
    })();
    now.ready.catch(() => {
      now.key = ''; // 못 그렸으면 다음에 처음부터 다시 그린다
    });
  }
  const now = made;
  const wait = h('p', '그림을 그리고 있습니다');
  const view = Object.assign(h('div.papers.sheet', wait), { ready: now.ready });
  const add = (src) => {
    wait.remove();
    view.append(button('button', h('img', { src, alt }), () => go('zoom')));
  };
  now.urls.forEach(add);
  now.onPage = add;
  now.ready.catch(() => view.replaceChildren(h('p', '그림을 그리지 못했습니다. 다른 창을 닫고 다시 해 보세요.', button('button.btn', '다시 그리기', refresh))));
  return view;
}
export const slipPapers = (order, shop, when) => papers(JSON.stringify(['slip', order, shop, when]), WIDTH, p => slip(p, order, shop, { when }), `${nameOf(order)} 주문 확인`);
export const wallPapers = (day, orders, shop, when) => papers(JSON.stringify(['wall', day, orders, shop, when]), WIDE, p => wallOf(p, day, orders, shop, { when }), `${korean(day)} 주문표`);

export function zoom() {
  if (!made.urls?.length) { // 크게 보던 중에 새로 고쳤다
    back();
    return h('div');
  }
  return screen('크게 보기', '', h('div.pan', { tabIndex: 0 }, made.urls.map(src => h('img', { src, alt: '' }))));
}

// ---- 보내기
function dataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

// 그림 아래에 늘 보이는 단추들. ways: [[모양, 글, 보내는 법, 'png' 나 'pdf']], extra: 곁에 둘 단추, done(저장만 했는지): 보낸 다음 할 일
function sending(picture, title, ways, { extra = '', done = () => {} } = {}) {
  const say = h('div', { role: 'status' });
  let files = {};
  function after(result, kind) {
    if (result === 'closed') {
      return;
    }
    if (result === 'hold') { // 앱 안 브라우저는 그림이 쪽 안에 들어 있어야 길게 눌러 저장된다
      say.replaceChildren(h('p', '이 앱 안에서는 보내거나 저장할 수 없습니다. 위의 그림을 길게 눌러 저장하세요.'));
      Promise.all(files.png.map(dataUrl)).then(list => picture.replaceChildren(...list.map(src => h('img', { src, alt: title }))));
      scrollTo(0, 0);
      return;
    }
    done(result !== 'sent');
    say.replaceChildren(h('p', result === 'sent' ? '보낸 곳에 그림이 들어갔는지 확인하세요.' : whereSaved(result, kind === 'png')));
  }
  const buttons = ways.map(([look, text, how, kind]) => button(look, text, () => how(files[kind]).then(result => after(result, kind)), { disabled: true }));
  // 공유창은 누른 바로 그때만 열려서, 파일을 미리 만들어 두고 단추를 켠다
  picture.ready.then(({ pngs, pdf }) => {
    const page = i => (pngs.length > 1 ? ` ${i + 1}쪽` : '');
    files = { png: pngs.map((png, i) => new File([png], `${title}${page(i)}.png`, { type: 'image/png' })), pdf: pdf && [new File([pdf], `${title}.pdf`, { type: 'application/pdf' })] };
    buttons.forEach(el => (el.disabled = false));
  }, () => {});
  return h('div.dock', say, h('div.acts', buttons[0], extra, buttons.slice(1)));
}

const nameTip = () => !store.data.shop.name && h('div.notice.tip', h('p', '가게 이름이 없습니다. ', button('button', '적어 넣기', () => go('shop'))));

export function sheet({ id }) {
  const order = orderOf(id);
  if (!order) {
    return gone();
  }
  const { shop } = store.data;
  const { told } = order; // 보내고 나서도 이 화면의 그림은 그대로다
  const picture = slipPapers({ ...order, told: '', given: '' }, shop, korean(order.wrote || today()));
  const owed = bill(order).left > 0;
  return screen('주문 확인 보내기', '',
    nameTip(),
    told && h('p.small', `${korean(told)}에 보냈습니다.`),
    h('p.small', '그림을 누르면 크게 보입니다. 보내기 전에 확인하세요.'),
    picture,
    copyButton('button.plain', '글로 복사하기', () => message(order, shop), '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.'),
    h('div.more', link('가게 정보', owed && !shop.account ? '입금 계좌를 적으면 남은 돈과 함께 나옵니다' : '가게 이름, 전화, 입금 계좌, 늘 넣을 말', () => go('shop'))),
    sending(picture, fileName(`${shop.name} 주문 확인 ${nameOf(order)} ${korean(order.day)}`), [
      ['button.btn', '그림으로 보내기', send, 'png'],
      ['button.btn.line', '휴대폰에 저장', save, 'png'],
    ], { extra: byText(order, 'a.btn.line'), done: saved => !(saved && order.told) && edit(id, { told: today() }, 0) }));
}

export function wall({ day }) {
  const orders = day ? onDay(store.data, day) : [];
  if (!orders.length) {
    return gone();
  }
  const { shop } = store.data;
  const picture = wallPapers(day, orders, shop, `${korean(today())} ${clock()}`);
  return screen([`${korean(day)} ${weekday(day)}요일`, h('small', '주문표')], '',
    h('p.small', '손님 이름과 전화번호가 들어 있습니다. 가게 안에서만 쓰세요.'),
    picture,
    sending(picture, fileName(`${shop.name} 주문표 ${korean(day)}`), [
      ['button.btn', 'A4 PDF로 보내기', send, 'pdf'],
      ['button.btn.line', '그림으로 보내기', send, 'png'],
      ['button.btn.line', '휴대폰에 저장', save, 'pdf'],
    ]));
}
