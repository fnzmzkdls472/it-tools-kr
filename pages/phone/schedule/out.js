// 근무표를 그려서 보여 주고 보낸다. 단체방에 보낼 그림과, 벽에 붙일 A4 PDF
import { clock, korean, today } from '../core/day.js';
import { paper } from '../core/paper.js';
import { print } from '../core/pdf.js';
import { fileName, save, send } from '../core/send.js';
import { back, button, choice, field, go, h, longInput } from '../core/ui.js';
import { WIDTH, layout, wall } from './draw.js';
import { MAX, markOf, week, weekName } from './model.js';
import { gone, link, screen, whereSaved } from './parts.js';
import { store } from './state.js';

export const VIEWS = [['who', '사람마다 한 줄'], ['shift', '근무마다 한 줄']];

let made = {}; // 마지막으로 만든 그림. 크게 보고 돌아왔을 때 다시 만들지 않는다

// 그림과 PDF 를 만든다. ready 는 { png, pdf } 를 준다
function make(data, from, look) {
  const key = JSON.stringify([data.shop, data.hours, data.foot, markOf(data, from), from, look.view]);
  if (made.key !== key) {
    made.url && URL.revokeObjectURL(made.url);
    const now = made = { key };
    now.ready = (async () => {
      const ruler = paper(document.createElement('canvas').getContext('2d'), 1103, { w: WIDTH, h: WIDTH }); // 글자 너비를 재는 데만 쓴다
      const one = layout(ruler, data, from, look);
      const { pngs: [png] } = await print(brush => [() => one.draw(brush)], (png) => {
        if (made === now) {
          now.url = URL.createObjectURL(png);
          now.onDraw?.(now.url);
        }
      }, { w: WIDTH, h: one.height });
      const { sheet, plan } = wall(ruler, data, from, look);
      const { pdf } = await print(plan, null, sheet);
      return { png, pdf };
    })();
    now.ready.catch(() => {
      now.key = ''; // 못 그렸으면 다음에 처음부터 다시 그린다
    });
  }
  return made;
}

export function papers(data, from, look) {
  const now = make(data, from, look);
  const view = Object.assign(h('div.papers.sheet', h('p', '근무표를 그리고 있습니다')), { ready: now.ready });
  const show = src => view.replaceChildren(button('button', h('img', { src, alt: `${weekName(from)} ${data.shop} 근무표` }), () => go('zoom')));
  now.url ? show(now.url) : (now.onDraw = show);
  now.ready.catch(() => view.replaceChildren(h('p', '근무표를 그리지 못했습니다. 다른 창을 닫고 이 화면을 다시 열어 주세요.')));
  return view;
}

export function zoom() {
  if (!made.url) { // 크게 보던 중에 새로 고쳤다
    back();
    return h('div');
  }
  return screen('크게 보기', '', h('div.pan', { tabIndex: 0 }, h('img', { src: made.url, alt: '' })));
}

function dataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

let view = 'who'; // 마지막으로 고른 모양

export function sheet({ from }) {
  const { some, rows } = week(store.data, from ?? today());
  if (!from || !some) {
    return gone();
  }
  const title = fileName(`${store.data.shop} 근무표 ${weekName(from)}`);
  const say = h('div', { role: 'status' });
  const place = h('div');
  let files = {};

  function after(result) {
    if (result === 'closed') {
      return;
    }
    if (result === 'hold') { // 앱 안 브라우저는 그림이 쪽 안에 들어 있어야 길게 눌러 저장된다
      say.replaceChildren(h('p', '이 앱 안에서는 보내거나 저장할 수 없습니다. 위의 그림을 길게 눌러 저장하세요.'));
      dataUrl(files.png[0]).then(src => place.replaceChildren(h('div.papers.sheet', h('img', { src, alt: title }))));
      scrollTo(0, 0);
      return;
    }
    const saved = result !== 'sent';
    store.change(data => (data.sent[from] = { day: today(), saved: saved && data.sent[from]?.saved !== false, mark: markOf(data, from) }), 0);
    say.replaceChildren(h('p', saved ? whereSaved(result, true) : '보낸 곳에 근무표가 들어갔는지 확인하세요.'));
  }
  const act = (look, text, how, kind) => button(look, text, () => how(files[kind]).then(after), { disabled: true });
  const acts = h('div.acts',
    act('button.btn', '그림으로 보내기', send, 'png'),
    act('button.btn.line', 'A4 PDF로 보내기', send, 'pdf'),
    act('button.btn.line', '휴대폰에 저장', save, 'png'));
  const ready = (on) => {
    acts.querySelectorAll('button').forEach((el) => {
      el.disabled = !on;
    });
  };

  // 공유창은 누른 바로 그때만 열려서, 파일을 미리 만들어 두고 단추를 켠다
  function draw() {
    ready(false);
    const picture = papers(store.data, from, { view, when: `${korean(today())} ${clock()}` });
    place.replaceChildren(picture);
    const mine = made;
    picture.ready.then(({ png, pdf }) => {
      if (made === mine) {
        files = { png: [new File([png], `${title}.png`, { type: 'image/png' })], pdf: [new File([pdf], `${title}.pdf`, { type: 'application/pdf' })] };
        ready(true);
      }
    }, () => {});
  }

  // 그림 아래에 넣을 말. 적는 대로 저장하고, 잠깐 멈추면 다시 그린다
  let timer;
  const note = longInput(store.data.notes[from] ?? '', { maxLength: MAX.note, placeholder: '예: 1월 1일은 11시에 엽니다' });
  note.addEventListener('input', () => {
    store.change((data) => {
      const { [from]: _, ...rest } = data.notes;
      const text = note.value.trim();
      data.notes = text ? { ...rest, [from]: text } : rest;
    }, 0);
    ready(false);
    clearTimeout(timer);
    timer = setTimeout(draw, 600);
  });
  draw();

  const hours = choice('주 시간', [[true, '넣기'], [false, '빼기']], store.data.hours, (value) => {
    store.change(data => (data.hours = value), 0);
    draw();
  });
  const fits = () => { // 주 시간은 사람마다 한 줄일 때만 이름 아래에 들어간다
    hours.hidden = view !== 'who' || !rows.some(({ minutes }) => minutes);
  };
  fits();

  return Object.assign(screen('근무표 보내기', '',
    h('div.block', choice('모양', VIEWS, view, (value) => {
      view = value;
      fits();
      draw();
    }), hours, field('알릴 말', note)),
    h('p.small', '그림을 누르면 크게 보입니다. 보내기 전에 확인하세요.'),
    place,
    h('div.more', link('가게 이름과 모양', store.data.shop ? '가게 이름, 한 주의 시작, 맨 아래 글씨' : '가게 이름을 적으면 맨 위에 나옵니다', () => go('look'))),
    h('div.dock', say, acts)), { leave: () => clearTimeout(timer) });
}
