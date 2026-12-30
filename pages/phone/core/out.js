// 그린 그림을 보여 주고, 크게 보고, 보내는 부품. 무슨 그림인지는 모른다
import { whereSaved } from './local.js';
import { A4, paper } from './paper.js';
import { print } from './pdf.js';
import { send } from './send.js';
import { TYPE } from './xlsx.js';
import { back, button, go, h, refresh } from './ui.js';

const ruler = width => paper(document.createElement('canvas').getContext('2d'), Math.round(1654 * width / A4.w), { w: width, h: width }); // 글자 너비를 재는 데만 쓴다

// ---- 그리기
const LONG = 1400; // 이보다 긴 그림(mm)은 그리지 못하는 휴대폰이 있다. 그때는 A4 로 나눈 그림을 보낸다
let made = {}; // 마지막으로 만든 그림. 크게 보고 돌아왔을 때 다시 만들지 않는다

// width 짜리 그림을 그린다. ready 는 { pngs, pdf } 를 준다. pdf 는 A4 로 나눈 것이 있을 때만 있다. 눕힌 A4 는 plan 이 sheet 로 알려 준다
// 사진이 없는 서류는 plan 이 small 로 알려 주면 PDF 가 작아진다. 여러 쪽이면 plan 이 few 로 화면에 몇 쪽만 보일지 알려 준다(다 보이면 휴대폰이 버거워한다). 몇 쪽째 그리는지는 view.count 에 나온다
export function papers(key, width, plan, alt) {
  if (made.key !== key) {
    made.urls?.forEach(url => URL.revokeObjectURL(url));
    const now = made = { key, urls: [], said: '' };
    let few = Number.POSITIVE_INFINITY;
    const show = (png, number, all) => {
      if (made !== now) {
        return;
      }
      if (number <= few) {
        now.urls.push(URL.createObjectURL(png));
        now.onPage?.(now.urls[now.urls.length - 1]);
      }
      if (all > few) {
        now.said = number < all ? `모두 ${all}쪽입니다. ${number}쪽까지 그렸습니다.` : `모두 ${all}쪽입니다. 앞의 ${few}쪽만 보입니다.`;
        now.onCount?.(now.said);
      }
    };
    now.ready = (async () => {
      const one = await plan(ruler(width)); // 사진을 먼저 열어야 하는 그림도 있다
      few = one.few ?? few;
      const sheets = brush => one.pages.map(draw => () => draw(brush));
      if (one.pages && one.height > LONG) {
        return print(sheets, show, one.sheet, { small: one.small });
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
  const count = h('p.small', { role: 'status' }, now.said);
  const view = Object.assign(h('div.papers.sheet', wait), { ready: now.ready, count });
  const add = (src) => {
    wait.remove();
    view.append(button('button', h('img', { src, alt }), () => go('zoom')));
  };
  now.urls.forEach(add);
  now.onPage = add;
  now.onCount = text => (count.textContent = text);
  now.ready.catch(() => view.replaceChildren(h('p', '그림을 그리지 못했습니다. 다른 창을 닫고 다시 해 보세요.', button('button.btn', '다시 그리기', refresh))));
  return view;
}
// 크게 보는 화면. screen 은 도구의 화면 틀(core/local.js 의 frame)
export function zoomer(screen) {
  return () => {
    if (!made.urls?.length) { // 크게 보던 중에 새로 고쳤다
      back();
      return h('div');
    }
    return screen('크게 보기', '', h('div.pan', { tabIndex: 0 }, made.urls.map(src => h('img', { src, alt: '' }))));
  };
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
export function sending(picture, title, ways, { extra = '', done = () => {} } = {}) {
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

// 엑셀 파일로 보내는 단추. 공유창에 엑셀을 넣지 못하는 휴대폰에서는 파일로 받는다
export function excel(name, make) {
  const say = h('p.small', { role: 'status' });
  return h('div', button('button.btn.line', '엑셀 파일로 보내기', async () => {
    const result = await send([new File([make()], `${name}.xlsx`, { type: TYPE })]); // 누른 그 자리에서 만들어야 공유창이 열린다
    say.textContent = {
      closed: '',
      hold: '이 앱 안에서는 파일을 만들 수 없습니다. 크롬이나 사파리 같은 보통 브라우저에서 여세요.',
      sent: '보낸 곳에 파일이 들어갔는지 확인하세요.',
    }[result] ?? whereSaved(result);
  }), say);
}
