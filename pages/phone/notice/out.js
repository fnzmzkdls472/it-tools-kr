// 만든 안내문을 보면서 색과 글씨와 크기를 고르고 보낸다
import { moveMonth, parts } from '../core/day.js';
import { papers, sending, zoomer } from '../core/out.js';
import { fileName, save, send } from '../core/send.js';
import { back, button, choice, go, h } from '../core/ui.js';
import { WIDE, brush } from './brush.js';
import { greeting, poster } from './draw.js';
import { letters } from './letters.js';
import { COLORS, FONTS, SIZES } from './looks.js';
import { WHATS, message, pick, posterOf, scenesOf, titleOf } from './model.js';
import { copyButton, gone, link, screen, tell } from './parts.js';
import { policyPage } from './policy.js';
import { SCENES } from './scenes.js';
import { dropNote, noteOf, store } from './state.js';

export const zoom = zoomer(screen);

const A4 = 210;
const wideOf = size => (size === 'a4' ? A4 : A4 * WIDE / 1654); // core/pdf.js 가 그리는 크기(mm). 종이가 아니면 너비가 꼭 1080점이 된다

// 안내문 그림. ok 는 고른 글씨를 받았는지. 못 받았으면 휴대폰 글씨로 그린다
export function notePaper(note, { shop, foot }, ok = true) {
  if (note.what === 'policy') { // 그림이 아니라 서류다. 색도 글씨도 고르지 않는다
    const draw = p => policyPage(p, note, { shop, foot });
    return papers(JSON.stringify(['policy', pick(note), shop, foot]), A4, () => ({ height: 297, draw, pages: [draw] }), titleOf(note));
  }
  const { color, font, size } = note.look;
  const [wide, page] = [wideOf(size), SIZES[size]];
  const it = posterOf(note, { shop, foot });
  const draw = (p) => {
    const b = brush(p.ctx, p.k * wide / WIDE, FONTS[ok ? font : 'plain'].faces);
    return it.scene ? greeting(b, page, it) : poster(b, COLORS[color], page, it);
  };
  return papers(JSON.stringify(['note', it, note.look, ok]), wide, () => ({ height: wide * page.high / WIDE, draw, pages: size === 'a4' && [draw] }), it.title);
}

const dark = ['green', 'black', 'red'];
// 함께 있으면 좋은 것: [짝이 되는 것, 그 이름, 까닭]. CCTV 를 달았으면 안내판과 방침이 둘 다 있어야 한다
const PAIRS = {
  hello: ['newyear', '새해 휴무 안내문', '쉬는 날과 다시 여는 날을 알립니다'],
  lunar: ['seol', '설날 휴무 안내문', '쉬는 날과 다시 여는 날을 알립니다'],
  cctv: ['policy', '운영·관리 방침', '법에서 안내판과 함께 마련하라고 한 서류입니다'],
  policy: ['cctv', 'CCTV 안내판', '문에 붙이는 안내판입니다. 적은 것이 그대로 들어갑니다'],
};
const WAYS = {
  a4: [['button.btn', 'A4 PDF로 보내기', send, 'pdf'], ['button.btn.line', '그림으로 보내기', send, 'png'], ['button.btn.line', '휴대폰에 저장', save, 'pdf']],
  other: [['button.btn', '그림으로 보내기', send, 'png'], ['button.btn.line', '휴대폰에 저장', save, 'png']],
};

export function sheet({ id }) {
  const note = noteOf(id);
  if (!note) {
    return gone();
  }
  const { data } = store;
  const { look } = note;
  const [paper, greet] = [note.what === 'policy', WHATS[note.what].kind === 'greet'];
  const ratio = () => `aspect-ratio:${WIDE}/${Math.round(SIZES[look.size].high)}`;
  const tip = h('p.small', { role: 'status' });
  let dock = h('div.dock', h('div.acts', WAYS[look.size === 'a4' ? 'a4' : 'other'].map(([kind, text]) => button(kind, text, () => {}, { disabled: true }))));
  let shown = h('div.papers.sheet', h('p', { style: ratio() }, '그림을 그리고 있습니다'));
  let turn = 0;

  // 그림 아래에 보일 말. ok 는 고른 글씨를 받았는지
  function advice(ok) {
    if (paper) {
      return '홈페이지가 있으면 아래의 \'글로 복사하기\'로 올려 두고, 없으면 뽑아서 가게의 잘 보이는 곳에 붙이세요.';
    }
    if (!ok) {
      return '글씨를 받지 못해서 휴대폰 글씨로 그렸습니다. 인터넷이 되는 곳에서 다시 열어 보세요.';
    }
    if (greet) {
      return look.size === 'a4' && SCENES[note.scene].dark ? '바탕이 진한 그림은 잉크가 많이 듭니다. 종이로 뽑을 때는 매화가 좋습니다.' : '';
    }
    return look.size === 'a4' && dark.includes(look.color) ? '바탕이 진한 색은 잉크가 많이 듭니다. 종이로 뽑을 때는 하양이나 흑백이 좋습니다.' : '';
  }

  const rule = greet && document.querySelector('.about a[href$="new-year-greetings-for-shops#rule"]'); // 인사 문자도 광고 문자로 본다

  // 새 그림이 다 그려진 다음에 그림과 보내는 단추를 함께 바꾼다. 그래야 보이는 그림이 그대로 나간다
  async function paint() {
    const mine = ++turn;
    const ok = paper || await letters(look.font);
    if (mine !== turn) { // 받는 사이에 또 바꾸었다
      return;
    }
    const next = notePaper(note, store.data, ok);
    await next.ready.catch(() => {});
    if (mine !== turn) {
      return;
    }
    const acts = sending(next, fileName([data.shop, titleOf(note), note.to, look.size === 'a4' ? '' : SIZES[look.size].name].filter(Boolean).join(' ')), WAYS[look.size === 'a4' ? 'a4' : 'other']);
    next.classList.toggle('long', look.size !== 'square');
    shown.replaceWith(next);
    dock.replaceWith(acts);
    [shown, dock] = [next, acts];
    tip.textContent = advice(ok);
  }
  const change = part => (value) => {
    look[part] = value;
    store.change((data) => {
      Object.assign(noteOf(id).look, look);
      if (!WHATS[note.what].look) { // 명절이나 공사처럼 모양이 따로 있는 것은 다음 안내문까지 따라가지 않는다
        data.look = { ...look };
      }
    }, 0);
    paint();
  };
  const scene = greet && choice('그림', scenesOf(note).map(key => [key, SCENES[key].name]), note.scene, (value) => {
    note.scene = value;
    store.change(() => (noteOf(id).scene = value), 0);
    paint();
  });
  scene && scene.classList.add('letters');
  const color = !greet && choice('색', Object.entries(COLORS).map(([key, { name, bg, accent }]) => [key, h('i.dab', { style: `--bg:${bg};--accent:${accent}` }, h('span.sr', name))]), look.color, change('color'));
  color && color.classList.add('colors');
  const font = choice('글씨', Object.entries(FONTS).map(([key, { name }]) => [key, name]), look.font, change('font'));
  font.classList.add('letters');
  const next = WHATS[note.what].kind === 'month' && moveMonth(note.month, 1);
  const [other, name, why] = PAIRS[note.what] ?? [];
  const twin = data.notes.filter(({ what }) => what === other).pop();
  const costs = WHATS[note.what].kind === 'price';
  const list = data.notes.filter(({ what }) => WHATS[what].flat).pop()?.what ?? 'menu'; // 가격이 바뀌면 전에 만든 가격표를 새 값으로 다시 만든다. 학원의 교습비 게시표는 여기서 만들지 않는다

  const view = screen(titleOf(note), '',
    shown,
    tip,
    h('div.block.looks',
      !paper && [scene || color, font, choice('크기', Object.entries(SIZES).map(([key, { name, line }]) => [key, name, line]), look.size, change('size'))],
      choice('작은 글씨', [[true, '넣기'], [false, '빼기']], data.foot, (foot) => {
        store.change(data => (data.foot = foot), 0);
        paint();
      })),
    copyButton('button.plain', '글로 복사하기', () => message(note, data.shop), `복사했습니다. ${paper ? '홈페이지나 블로그에' : '인스타그램이나 카카오톡에'} 붙여 넣으세요.`),
    h('div.more',
      greet && link('받는 분만 바꿔서 하나 더', '글과 그림은 그대로 씁니다', () => go('write', { what: note.what, like: id, steps: 2 })), // 여러 장을 이어 만들어도 뒤로 가면 바로 목록이다
      rule && link('손님들께 문자로 보내려면', '인사 문자도 지킬 것이 있습니다', () => rule.click()),
      link('고치기', paper ? '적은 것을 바꿉니다' : costs ? '값과 글을 바꿉니다' : greet ? '받는 분과 글을 바꿉니다' : '날짜와 글을 바꿉니다', () => go('write', { id })),
      note.what === 'price' && note.items.length > 0 && link(`바뀐 값으로 ${WHATS[list].name} 만들기`, '벽에 붙인 것도 함께 바꾸세요', () => go('write', { what: list })),
      other && (twin ? link(`${name} 보기`, '', () => go('sheet', { id: twin.id })) : link(`${name}도 만들기`, why, () => go('write', { what: other }))),
      next && link(`${parts(next)[1]}월 것 만들기`, '쉬는 요일과 모양을 그대로 씁니다', () => go('write', { what: note.what, month: next }))),
    button('button.btn.line.del', greet ? '이 그림 지우기' : '이 안내문 지우기', () => {
      const undo = dropNote(id);
      back();
      tell(greet ? '인사 그림을 지웠습니다.' : `${titleOf(note)} 안내문을 지웠습니다.`, undo);
    }),
    dock);
  paint();
  return view;
}
