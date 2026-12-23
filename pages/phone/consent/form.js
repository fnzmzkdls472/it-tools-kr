// 우리 동의서 하나를 고치는 화면. 손님에게 보이는 차례대로 늘어놓고, 누르면 그 줄을 고친다
import { drafter } from '../core/draft.js';
import { back, button, choice, field, go, h, longInput, form as sheet, textInput } from '../core/ui.js';
import { give } from './home.js';
import { add } from './item.js';
import { CLOSE, HOWS, KEEPS, MANY, MAX, PART, PARTS, picks, untilOf } from './model.js';
import { gone, link, mine, screen, tell } from './parts.js';
import { dropForm, editForm, formOf, store } from './state.js';

// 줄 아래에 작게 적을 말
const SMALL = {
  fill: one => [picks(one) ? one.options.join(', ') : HOWS[one.how], !one.must && '안 적어도 됩니다'],
  ask: ({ more }) => [more && `'예'라고 하면: ${more}`],
  note: () => [],
  agree: ({ must }) => [must ? '꼭 확인해야 서명할 수 있습니다' : '손님이 고릅니다'],
  info: (one, form) => [`${one.why}. ${untilOf(one, form)}`],
};
const wordOf = one => one.name ?? one.text;

function section(form, part) {
  const items = form[part];
  return [
    h('h2', PARTS[part][0]),
    h('div.block.items',
      items.map(one => button('button.entry', [h('b', mine(wordOf(one))), h('small', mine(SMALL[part](one, form).filter(Boolean).join(', ')))], () => go('item', { form: form.id, part, id: one.id }))),
      items.length < MANY[part] && button('button.add', '＋ 더하기', () => (part === 'info' ? go('sorts', { form: form.id }) : add(form.id, part)))),
  ];
}

export function form({ id }) {
  const now = formOf(id);
  if (!now) {
    return gone();
  }
  return screen(mine(now.title), '',
    !store.data.shop && h('div.notice.tip', h('p', '가게 이름을 적어 두면 손님 화면과 종이에 나옵니다. ', button('button', '적어 넣기', () => go('shop')))),
    h('p.say', '손님에게 보이는 차례입니다. 우리 가게와 다른 것은 눌러서 고치세요.'),
    PART.map(part => section(now, part)).flat(),
    h('h2', '그 밖에'),
    h('div.more',
      link('제목과 서명, 보관 기간', `${KEEPS.find(([n]) => n === now.keep)[1]} 동안 보관합니다${{ no: '', ask: '. 미성년자인지 묻습니다', must: '. 보호자가 서명합니다' }[now.guard]}`, () => go('setup', { id })),
      link('빈 종이로 뽑기', '손으로 적을 A4 종이입니다', () => go('blank', { id }))),
    button('button.btn.line.del', '이 동의서 지우기', () => {
      const undo = dropForm(id);
      back();
      tell('지웠습니다. 이미 받은 동의서는 그대로 있습니다.', undo);
    }),
    h('div.dock', button('button.btn', '손님에게 건네기', () => give(id))));
}

const draftOf = drafter({ store, tell });

// 제목, 보호자, 보관 기간, 서명하기 전의 마지막 문장
export function setup({ id }) {
  const now = formOf(id);
  if (!now) {
    return gone();
  }
  const { title, guard, keep, close } = now;
  const draft = draftOf(`setup.${id}`, { title, guard, keep, close });
  const { f } = draft;
  const put = (name, value) => {
    f[name] = value;
    draft.keep();
  };
  const text = (label, name, input, hint) => {
    const row = field(label, input(f[name], { maxLength: MAX[name] }), { hint });
    row.input.addEventListener('input', () => put(name, row.input.value));
    return row;
  };
  const titleRow = text('제목', 'title', textInput);
  const save = () => {
    if (!f.title.trim()) {
      return titleRow.say('제목을 적으세요.', true);
    }
    draft.clear();
    editForm(id, { title: f.title.trim(), guard: f.guard, keep: f.keep, close: f.close.trim() || CLOSE });
    back();
    tell('저장했습니다.');
  };
  const view = screen('제목과 서명, 보관 기간', '',
    sheet(save,
      h('div.block',
        titleRow,
        choice('서명할 분', [
          ['no', '손님', '손님이 서명합니다.'],
          ['ask', '물어보기', '미성년자인지 먼저 묻고, 그렇다고 하면 보호자가 서명합니다.'],
          ['must', '보호자', '늘 보호자의 이름과 전화번호를 적고 보호자가 서명합니다.'],
        ], f.guard, value => put('guard', value)),
        choice('보관 기간', KEEPS, f.keep, value => put('keep', value)),
        text('마지막 문장', 'close', longInput, '서명하기 바로 전에 나옵니다.')),
      h('p.small', '만 14세가 안 된 아이의 개인정보를 받으려면 부모 같은 법정대리인의 동의가 있어야 합니다(개인정보 보호법 제22조의2). 보관 기간이 지나면 지울 때가 되었다고 알려 드립니다.'),
      h('div.dock', h('button.btn', { type: 'submit' }, '저장'))));
  view.leave = draft.leave;
  return view;
}
