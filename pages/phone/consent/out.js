// 받은 동의서와 빈 종이를 보여 주고 보낸다
import { full, korean } from '../core/day.js';
import { papers, sending, zoomer } from '../core/out.js';
import { A4 } from '../core/paper.js';
import { fileName, save, send } from '../core/send.js';
import { back, button, field, go, h, longInput } from '../core/ui.js';
import { consent } from './draw.js';
import { MAX, again, endOf, fileOf, frozen, isLent, nameOf, refused, yeses } from './model.js';
import { gone, link, mine, screen, tell } from './parts.js';
import { docOf, dropDocs, formOf, hand, setMemo, sheetOf, store } from './state.js';

export const zoom = zoomer(screen);
const draw = (form, doc, alt) => papers(JSON.stringify([form, doc && { ...doc, memo: '' }, store.data.foot]), A4.w, p => consent(p, form, doc, store.data.foot), alt);

// 손님이 '예' 라고 하거나 동의하지 않은 것. 가게가 먼저 볼 것이라 그림 위에 둔다
function careful(doc, form) {
  const [yes, no] = [yeses(doc, form), refused(doc, form)];
  return [
    form.ask.length > 0 && Object.keys(doc.ask).length > 0 && (yes.length
      ? h('div.notice.tip', h('p', h('b', '살펴볼 것')), h('ul.see', yes.map(({ text, more }) => h('li', mine(text), h('b', mine(more || '예'))))))
      : h('p.say', '여쭤본 것에 모두 \'아니요\'라고 하셨습니다.')),
    no.length > 0 && h('div.notice', h('p', h('b', '동의하지 않은 것')), h('ul.see', no.map(text => h('li', mine(text)))), h('p.small', '동의하지 않은 일에는 이 손님의 개인정보나 사진을 쓰지 마세요.')),
  ];
}

export function sheet({ id }) {
  const doc = docOf(id);
  if (!doc) {
    return gone();
  }
  const form = sheetOf(doc);
  const name = fileName(fileOf(doc, form));
  const picture = draw(form, doc, `${form.title}, ${nameOf(doc, form)}`);
  const memo = field('가게 메모', longInput(doc.memo, { maxLength: MAX.memo }), { hint: '종이에는 나오지 않습니다.' });
  let timer; // 받은 것이 많으면 저장에 시간이 걸리므로, 글자마다 저장하지 않고 잠깐 멈추었을 때 한다
  memo.input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => setMemo(id, memo.input.value), 300);
  });
  const same = formOf(form.id); // 이 동의서를 받은 우리 동의서. 지웠으면 없다
  return screen([mine(nameOf(doc, form)), h('small', mine(form.title))], '',
    careful(doc, form).flat(),
    picture,
    h('div.block.paste', memo),
    h('div.more', same && link('이 손님에게 다시 받기', '이름과 전화번호는 채워 두고, 묻는 것과 동의는 새로 받습니다', () => {
      hand(same.id, again(frozen(same, store.data), doc, form));
      go('guest');
    })),
    h('p.small', `${full(doc.day)}에 받았습니다. ${full(endOf(doc, form))}이 지나면 ${isLent(doc, form) ? '올린 것을 내리고 이 동의서도 ' : ''}지울 때가 되었다고 알려 드립니다. 손님이 한 부 달라고 하시면 보내 드리세요.`),
    button('button.btn.line.del', '이 동의서 지우기', () => {
      const undo = dropDocs([id]);
      back();
      tell(`${nameOf(doc, form)}, ${korean(doc.day)}에 받은 동의서를 지웠습니다.`, undo);
    }),
    sending(picture, name, [
      ['button.btn', 'PDF로 보내기', send, 'pdf'],
      ['button.btn.line', '그림으로 보내기', send, 'png'],
      ['button.btn.line', '휴대폰에 저장', save, 'pdf'],
    ]));
}

// 손으로 적을 빈 종이
export function blank({ id }) {
  const form = formOf(id);
  if (!form) {
    return gone();
  }
  const picture = draw(frozen(form, store.data), null, `${form.title} 빈 종이`);
  return screen(['빈 종이', h('small', mine(form.title))], '',
    h('p.say', '손님에게 펜으로 받을 때 씁니다. A4로 뽑으세요.'),
    picture,
    sending(picture, fileName(`${form.title} 빈 양식`), [
      ['button.btn', 'A4 PDF로 보내기', send, 'pdf'],
      ['button.btn.line', '그림으로 보내기', send, 'png'],
      ['button.btn.line', '휴대폰에 저장', save, 'pdf'],
    ]));
}
