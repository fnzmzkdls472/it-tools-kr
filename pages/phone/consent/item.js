// 우리 동의서의 한 줄을 고친다: 적는 칸, 물음, 알려 드릴 것, 동의받을 것, 개인정보 동의
import { drafter } from '../core/draft.js';
import { back, button, choice, field, go, h, longInput, replace, form as sheet, textInput } from '../core/ui.js';
import { HOWS, MANY, MAX, PARTS, newItem, picks, risky, untilOf } from './model.js';
import { gone, screen, tell } from './parts.js';
import { dropItem, formOf, moveItem, putItem, store } from './state.js';

const draftOf = drafter({ store, tell });
// 한 줄에 하나씩 적는 칸. 적는 만큼 늘어난다
function linesInput(value, props) {
  const input = h('textarea', { ...props, rows: 3, value });
  const grow = () => {
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight}px`;
  };
  input.addEventListener('input', grow);
  requestAnimationFrame(grow); // 화면에 붙은 다음에야 높이를 잴 수 있다
  return input;
}
const optionsOf = text => [...new Set(text.split(/[\n,]/).map(word => word.trim().slice(0, MAX.option)).filter(Boolean))].slice(0, MANY.options);

// 새 줄을 적는 화면을 연다. 저장할 때 비로소 동의서에 들어간다
export const add = (id, part, sort) => go('item', { form: id, part, sort });

// ---- 묶음마다 적는 칸. text(이름, 칸, props) 는 적는 대로 f 에 넣는 칸이다
const TITLES = { fill: '손님이 적는 칸', ask: '묻는 말', note: '알려 드릴 것', agree: '동의받을 것', info: '개인정보 동의' };
const WRONG = { fill: ['name', '칸의 이름을 적으세요.'], ask: ['text', '묻는 말을 적으세요.'], note: ['text', '알려 드릴 것을 적으세요.'], agree: ['text', '동의받을 것을 적으세요.'], info: ['name', '제목을 적으세요.'] };

function rowsOf(part, f, { text, put, repaint }) {
  const how = choice('적는 방법', Object.entries(HOWS), f.how, (value) => {
    put('how', value);
    repaint();
  });
  return {
    fill: () => [
      text('칸의 이름', 'name', textInput, { placeholder: '예: 반려견 이름' }),
      how,
      picks(f) && text('고를 것', 'options', linesInput, { maxLength: 400, placeholder: '한 줄에 하나씩 적으세요' }, `${MANY.options}개까지 넣을 수 있습니다.`),
      choice('비워도 되나요', [[true, '꼭 적기', '적어야 서명할 수 있습니다.'], [false, '비워도 됨', '손님이 적지 않아도 서명할 수 있습니다.']], f.must, value => put('must', value)),
    ],
    ask: () => [
      text('묻는 말', 'text', longInput, { placeholder: '예: 알레르기가 있나요?' }, '손님이 예나 아니요로 답합니다.'),
      text('\'예\'라고 하면', 'more', textInput, { placeholder: '예: 무엇인지 적어 주세요' }, '이 말과 함께 적는 칸이 나옵니다. 비워 두면 더 묻지 않습니다.'),
    ],
    note: () => [text('알려 드릴 것', 'text', longInput)],
    agree: () => [
      text('문장', 'text', longInput),
      choice('누가 정하나요', [[true, '꼭 확인', '눌러야 서명할 수 있습니다. 설명을 들었다는 말처럼, 확인만 받는 것에 쓰세요.'], [false, '손님이 고름', '동의하지 않아도 서명할 수 있습니다. 사진 올리기처럼 손님이 거절해도 되는 것에 쓰세요.']], f.must, value => put('must', value)),
    ],
    info: () => [
      text('제목', 'name', textInput),
      text('쓰는 까닭', 'why', longInput, {}, f.sort === 'ad' ? '광고를 보내는 것이라고 분명히 적으세요.' : '무엇에 쓰는지 적으세요. 여기 적지 않은 일에는 쓸 수 없습니다.'),
      text('받는 것', 'what', longInput, {}, '이름, 전화번호처럼 받는 것을 모두 적으세요.'),
      text('기간', 'until', textInput, { placeholder: untilOf({ until: '' }, f) }, '비워 두면 동의서의 보관 기간을 따릅니다.'),
      text('거절하면', 'no', longInput, {}, '동의하지 않아도 된다는 말과, 그러면 어떤 점이 달라지는지 적으세요.'),
    ],
  }[part]();
}

// form: 동의서, part: 묶음, id: 고칠 줄(없으면 새로 더한다), sort: 새로 더할 개인정보 동의의 종류
export function item({ form: formId, part, id, sort }) {
  const now = formOf(formId);
  const items = now?.[part];
  const at = id ? items?.findIndex(one => one.id === id) : -1;
  if (!now || (id && at < 0)) {
    return gone();
  }
  const old = id && items[at];
  const { id: _, ...plain } = old || newItem(part, sort);
  const draft = draftOf(`item.${id ?? `${formId}.${part}.${sort ?? 'new'}`}`, { ...plain, ...part === 'fill' && { options: (plain.options ?? []).join('\n') } });
  const { f } = draft;
  const rows = {};
  const put = (name, value) => {
    f[name] = value;
    draft.keep();
  };
  const text = (label, name, input, props = {}, hint = '') => {
    const row = field(label, input(f[name], { maxLength: MAX[name] ?? MAX.text, ...props }), { hint: risky(f[name]) || hint });
    row.input.addEventListener('input', () => {
      put(name, row.input.value);
      row.say(risky(f[name]) || hint);
    });
    return (rows[name] = row);
  };
  const block = h('div.block');
  const repaint = () => block.replaceChildren(...rowsOf(part, { ...f, keep: now.keep }, { text, put, repaint }).filter(Boolean));
  repaint();

  function save() {
    const [key, wrong] = WRONG[part];
    if (!f[key].trim()) {
      return rows[key].say(wrong, true);
    }
    const next = Object.fromEntries(Object.entries(f).map(([name, value]) => [name, typeof value === 'string' ? value.trim() : value]));
    if (part === 'fill') {
      delete next.options;
      if (picks(f)) {
        next.options = optionsOf(f.options);
        if (next.options.length < 2) {
          return rows.options.say('고를 것을 두 가지 넘게 적으세요.', true);
        }
      }
    }
    draft.clear();
    const undo = putItem(formId, part, { id: id ?? newItem(part).id, ...next });
    back();
    tell(old ? '고쳤습니다.' : '더했습니다.', undo);
  }
  const move = (step, word) => button('button', word, () => {
    moveItem(formId, part, id, step);
    replace('item', { form: formId, part, id });
  }, { disabled: !items[at + step] });

  const view = screen(old ? `${TITLES[part]} 고치기` : `${TITLES[part]} 더하기`, '',
    sheet(save, block,
      old && items.length > 1 && h('div.shift', h('span', `${PARTS[part][0]} ${items.length}개 가운데 ${at + 1}번째`), move(-1, '위로'), move(1, '아래로')),
      old && button('button.btn.line.del', '지우기', () => {
        const undo = dropItem(formId, part, id);
        draft.clear();
        back();
        tell('지웠습니다.', undo);
      }),
      h('div.dock', h('button.btn', { type: 'submit' }, '저장'))));
  view.leave = draft.leave;
  return view;
}

// ---- 개인정보 동의를 더할 때, 무엇에 관한 것인지 먼저 고른다
const SORTS = {
  base: ['예약과 안내', '이름과 전화번호를 예약, 안내, 급한 연락에 씁니다'],
  health: ['건강에 관한 답', '알레르기나 아픈 곳처럼 건강에 관한 것은 따로 동의를 받아야 합니다'],
  ad: ['새 소식과 할인 문자', '광고 문자는 받겠다고 한 분에게만 보낼 수 있습니다'],
};
export function sorts({ form: id }) {
  if (!formOf(id)) {
    return gone();
  }
  return screen('개인정보 동의 더하기', '',
    h('p.say', '무엇에 쓸 것인지 고르세요. 쓰는 까닭이 다르면 동의도 따로 받아야 합니다(개인정보 보호법 제22조).'),
    h('div.more', Object.entries(SORTS).map(([sort, [name, small]]) => button('button.link', [h('b', name), h('small', small)], () => replace('item', { form: id, part: 'info', sort })))));
}
