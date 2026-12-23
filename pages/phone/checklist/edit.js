// 어떤 점검표인지 고르기와, 점검할 것 정하기. blank 면 저장하지 않고 종이에 뽑을 빈 표만 만든다
import { drafter } from '../core/draft.js';
import { today } from '../core/day.js';
import { beforeWriting } from '../core/local.js';
import { back, button, choice, field, form, go, h, longInput, replace, textInput } from '../core/ui.js';
import { GROUPS, KINDS, LOOKS, MANY, MAX, OFTEN, TRADES, alive, isNumber, newId, newItem, newList, nextId, rangeText } from './model.js';
import { figure, gone, moveOut, screen, tell } from './parts.js';
import { listOf, putList, store } from './state.js';

const draftOf = drafter({ store, tell });
const TEMPS = [['냉장 0~10℃', 0, 10], ['냉동 -18℃ 이하', null, -18], ['온장 60℃ 이상', 60, null]]; // 식품공전의 보존 온도

export function pick({ blank }) {
  const kinds = Object.entries(KINDS);
  const row = ([key, { pick, items }]) => button('button.entry', [
    h('b', pick),
    h('small', items.length ? `${items.slice(0, 3).map(item => item.name ?? item).join(', ')}${items.length > 3 ? ` 등 ${items.length}가지` : ''}` : '점검할 것을 처음부터 적습니다'),
  ], () => go('edit', { kind: key, blank }));
  return screen(blank ? '빈 표 만들기' : '점검표 만들기', '', !blank && !store.data.lists.length && [moveOut(), beforeWriting()],
    h('p.say', '비슷한 것을 고르면 점검할 것이 미리 들어 있습니다. 다음 화면에서 우리에게 맞게 고칩니다.'),
    Object.entries(GROUPS).map(([group, name]) => [h('h2', name), h('div.block', kinds.filter(([, one]) => one.group === group).map(row))]).flat(),
    h('h2', '여기에 없으면'),
    h('div.block', kinds.filter(([, one]) => !one.group).map(row)));
}

// id: 고칠 점검표, kind: 새로 만들 종류, trade: 업종에 맞춘 것
export function edit({ id, kind, trade, blank }) {
  const { data } = store;
  const old = id && listOf(id);
  if (id && !old) {
    return gone();
  }
  const called = `edit ${id ?? [blank ? 'blank' : 'new', kind, trade].filter(Boolean).join(' ')}`;
  const draft = draftOf(called, old ? { ...old, items: alive(old), shop: data.shop } : { ...newList(kind, trade), id: '', shop: data.shop });
  const { f } = draft;

  // ---- 점검할 것
  const rows = h('div');
  const note = h('p.hint.wrongs', { role: 'alert' });
  const say = (text, input) => {
    note.textContent = text;
    input?.focus();
  };
  const shift = (i, to) => {
    const [item] = f.items.splice(i, 1);
    to !== undefined && f.items.splice(to, 0, item);
    paint();
    draft.keep();
  };
  // 숫자로 적는 것의 단위와 정한 범위
  function limits(item, i) {
    const unit = textInput(item.unit, { 'maxLength': MAX.unit, 'aria-label': `${i + 1}번의 단위` });
    const head = h('summary');
    const show = () => (head.textContent = [item.low, item.high].some(value => typeof value === 'string') ? '범위를 숫자로 적으세요' : rangeText(item) || '정한 범위 없음');
    const side = (key, label) => figure(item[key], { minus: typeof item.high === 'number' && item.high < 0, unit: item.unit, label: `${i + 1}번의 ${label}` }, (value) => {
      item[key] = value;
      show();
    });
    unit.addEventListener('input', () => {
      item.unit = unit.value.trim();
      show();
    });
    unit.addEventListener('change', () => paint(i)); // '영하' 단추는 온도일 때만 있다
    show();
    return h('details.limits', { open: item.low === null && item.high === null }, head,
      item.unit === '℃' && h('div.known', TEMPS.map(([text, low, high]) => button('button', text, () => {
        Object.assign(item, { low, high });
        paint(i);
        draft.keep();
      }))),
      h('p.ends', h('span', '가장 낮은 값'), side('low', '가장 낮은 값')),
      h('p.ends', h('span', '가장 높은 값'), side('high', '가장 높은 값')),
      h('p.ends', h('span', '단위'), unit));
  }
  function itemRow(item, i) {
    const input = longInput(item.name, { 'maxLength': MAX.item, 'enterkeyhint': 'next', 'placeholder': isNumber(item) ? '예: 음료 냉장고' : '예: 문이 잘 닫히는지', 'aria-label': `점검할 것 ${i + 1}` });
    input.addEventListener('input', () => {
      item.name = input.value;
      note.textContent = '';
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing) { // 다음 것으로. 마지막이면 하나 더 적는다
        i + 1 < f.items.length ? rows.children[i + 1].input.focus() : input.value.trim() && add('');
      }
    });
    return Object.assign(h('div.thing', h('b', `${i + 1}`), input,
      button('button', '위로', () => shift(i, i - 1), { 'disabled': !i, 'aria-label': `${i + 1}번을 위로` }),
      button('button.drop', '빼기', () => shift(i), { 'aria-label': `${i + 1}번 빼기` }),
      isNumber(item) && limits(item, i)), { input });
  }
  function paint(open) { // open: 범위를 펴 둘 것
    rows.replaceChildren(...f.items.map(itemRow));
    note.textContent = '';
    if (open >= 0) {
      rows.children[open].querySelector('details').open = true;
    }
  }
  function add(item) {
    if (f.items.length >= MANY.items) {
      return say(`한 점검표에 ${MANY.items}가지까지 적습니다. 더 많으면 점검표를 나누세요.`);
    }
    const no = nextId([...old?.items ?? [], ...f.items]); // 뺀 것의 번호는 다시 쓰지 않는다. 지난 점검이 그 번호로 남아 있다
    f.items.push({ ...newItem(no, item), since: old ? today() : '' });
    paint();
    draft.keep();
    rows.lastChild.input.focus();
  }

  // ---- 이름과 적는 법
  const name = field('점검표 이름', longInput(f.name, { maxLength: MAX.name, placeholder: '예: 창고 점검표', ...!f.name && { 'data-focus': '' } }));
  const place = field('장소나 기계', textInput(f.place, { maxLength: MAX.place, placeholder: KINDS[kind]?.place ?? '예: 2층 창고' }), { hint: '같은 것이 둘이면 점검표를 하나씩 만드세요.' });
  const lead = field('맡은 사람', textInput(f.lead, { maxLength: MAX.lead, placeholder: '예: 김보기' }), { hint: '정한 사람이 없으면 비워 두세요.' });
  const shop = !data.shop && field('가게 이름', textInput(f.shop, { maxLength: MAX.shop, autocomplete: 'organization', enterkeyhint: 'done', placeholder: '예: 보기식당' }), { hint: '점검표에 나옵니다. 한 번만 적습니다.' });
  const look = choice('표 모양', Object.entries(LOOKS).map(([key, [name, what]]) => [key, name, what]), f.look, (value) => {
    f.look = value;
    draft.keep();
  });
  const often = choice('얼마나', Object.entries(OFTEN).map(([key, [name, what]]) => [key, name, what]), f.often, (value) => {
    f.often = value;
    look.hidden = value !== 'day';
    draft.keep();
  });
  look.hidden = f.often !== 'day';
  function update() {
    Object.assign(f, { name: name.input.value, place: place.input.value, lead: lead.input.value, shop: shop ? shop.input.value : data.shop });
    draft.keep();
  }

  function save() {
    update();
    const tidy = text => text.trim().replace(/\s+/g, ' ');
    const items = f.items.map(item => ({ ...item, name: tidy(item.name) })).filter(item => item.name);
    if (!tidy(f.name)) {
      return name.say('점검표 이름을 적으세요.', true);
    }
    if (!items.length) {
      return f.items.length ? say('점검할 것을 하나는 적으세요.', rows.firstChild.input) : say('점검할 것을 하나는 넣으세요.');
    }
    const odd = f.items.findIndex(({ low, high }) => typeof low === 'string' || typeof high === 'string' || (low !== null && high !== null && low > high));
    if (odd >= 0) {
      rows.children[odd].querySelector('details').open = true;
      const { low, high } = f.items[odd];
      return say(`${odd + 1}번의 범위를 ${typeof low === 'string' || typeof high === 'string' ? '숫자로 적으세요.' : '다시 보세요. 낮은 값이 높은 값보다 큽니다.'}`, rows.children[odd].querySelector('.degree input'));
    }
    const { shop: said, ...rest } = f;
    const list = { ...rest, name: tidy(f.name), place: tidy(f.place), lead: tidy(f.lead), look: f.often === 'day' ? f.look : 'lines', items };
    if (blank) { // 적던 것은 남겨 둔다. 빈 표를 보고 돌아와 고친다
      return go('paper', { list: { ...list, shop: tidy(said) }, blank, from: called });
    }
    if (old && !listOf(id)) { // 고치는 사이에 다른 창에서 지웠다
      return replace('edit', { id });
    }
    // 뺀 것도 지난 표에는 나와야 해서 지우지 않는다
    const cut = old ? old.items.filter(item => !items.some(one => one.id === item.id)).map(item => ({ ...item, gone: true })) : [];
    const named = tidy(said);
    draft.clear();
    const undo = putList({ ...list, id: old?.id ?? newId(), items: [...items, ...cut] });
    if (named !== store.data.shop) {
      store.change(data => (data.shop = named), 0);
    }
    back(old ? 1 : Number.POSITIVE_INFINITY);
    tell(old ? '고쳤습니다.' : '점검표를 만들었습니다. 점검할 때마다 \'점검하기\'를 누르세요.', undo);
  }

  const view = screen(old ? '점검표 고치기' : blank ? '빈 표 만들기' : KINDS[kind].pick, '',
    draft.left && h('p.left', '적다 만 것입니다. ', button('button', '처음 것으로', () => {
      draft.clear();
      replace('edit', { id, kind, trade, blank });
    })),
    form(save,
      TRADES[kind] && h('div.block', choice('업종', [['', '아무 가게나'], ...Object.entries(TRADES[kind]).map(([key, [name]]) => [key, name])], trade ?? '', value => replace('edit', { kind, trade: value || undefined, blank }))),
      h('div.block', name, place),
      h('h2', '점검할 것'),
      kind && KINDS[kind].rule && h('p.small', ruleText(kind)),
      h('div.block', rows, note,
        button('button.add', '＋ 점검할 것 넣기', () => add('')),
        button('button.add', '＋ 온도나 숫자로 적는 것 넣기', () => add({ name: '', unit: '℃' }))),
      old && h('p.small', '이름을 고치면 지난 표의 이름도 바뀝니다. 다른 것으로 바꿀 때는 빼고 새로 넣으세요.'),
      h('h2', '적는 법'),
      h('div.block', often, look, lead, shop),
      h('div.dock', h('button.btn', { type: 'submit' }, old ? '저장' : blank ? '빈 표 보기' : '점검표 만들기'))));
  view.addEventListener('input', update);
  paint();
  view.leave = () => !blank && draft.leave();
  return view;
}

// 법에 적힌 것이 어느 것인지
function ruleText(kind) {
  const { rule, items } = KINDS[kind];
  return kind === 'vending'
    ? '식품위생법 시행규칙 별표 17에 나오는 점검표의 칸입니다. 이 둘은 빼지 마세요.'
    : `앞의 ${rule}가지는 산업안전보건기준에 관한 규칙 별표 3에 나오는 작업 시작 전 점검입니다. ${items.length > rule ? '나머지는 흔히 함께 보는 것입니다.' : ''}`.trim();
}
