// 함께 일하는 사람: 더하기, 이름 고치기, 차례 바꾸기, 빼기
import { back, button, field, form, go, h, textInput } from '../core/ui.js';
import { beforeWriting } from '../core/local.js';
import { MANY, MAX, isUsed, newId, working } from './model.js';
import { gone, mine, moveOut, screen, tell } from './parts.js';
import { edit, store } from './state.js';

const namesIn = text => [...new Set(text.split(/[\n,、]+/).map(name => name.trim().slice(0, MAX.name)).filter(Boolean))];

export function names() {
  const first = !store.data.people.length;
  const area = h('textarea', {
    'rows': 4,
    'maxLength': 400,
    'autocomplete': 'off',
    'data-focus': '',
    'value': store.drafts.names?.text ?? '',
    'oninput': () => store.setDraft('names', area.value && { text: area.value }),
  });
  const row = field('이름', area, { hint: '한 줄에 한 사람씩 적으세요. 쉼표로 나눠 적어도 됩니다.' });
  row.classList.add('names');

  function save() {
    const list = namesIn(area.value);
    const now = working(store.data);
    const same = list.filter(name => now.some(person => person.name === name));
    if (!list.length) {
      return row.say('이름을 적으세요. 예: 민지', true);
    }
    if (same.length) {
      return row.say(`이미 있는 이름입니다: ${same.join(', ')}. 이름이 같은 사람이면 '민지(주말)'처럼 다르게 적으세요.`, true);
    }
    if (now.length + list.length > MANY.people) {
      return row.say(`${MANY.people}명까지 적을 수 있습니다.`, true);
    }
    store.change(({ people }) => list.forEach((name) => {
      const old = people.find(person => person.gone && person.name === name); // 그만두었다가 다시 온 사람
      old ? (old.gone = false) : people.push({ id: newId(), name, gone: false });
    }));
    store.setDraft('names', null);
    store.data.shifts.some(isUsed) ? back() : go('times');
  }

  return screen('사람 더하기', '', first && [moveOut(), beforeWriting()],
    form(save,
      h('p.say', first ? '근무표에 넣을 사람을 적으세요.' : '새로 온 사람을 적으세요.'),
      h('div.block', row),
      h('button.btn', { type: 'submit' }, first ? '다음' : '더하기')));
}

export function person({ id }) {
  const { people } = store.data;
  const one = people.find(person => person.id === id);
  if (!one || one.gone) {
    return gone();
  }
  const row = field('이름', textInput(one.name, { maxLength: MAX.name, enterkeyhint: 'done' }));
  function save() {
    const name = row.input.value.trim();
    if (!name) {
      return row.say('이름을 적으세요.', true);
    }
    if (working(store.data).some(person => person.id !== id && person.name === name)) {
      return row.say('이미 있는 이름입니다. \'민지(주말)\'처럼 다르게 적으세요.', true);
    }
    store.change(data => (data.people.find(person => person.id === id).name = name));
    back();
  }
  // 차례. 이름을 고치던 중일 수 있어서 이 칸만 다시 그린다
  const swap = h('div.swap');
  function place() {
    const list = working(store.data).map(person => person.id);
    const at = list.indexOf(id);
    const move = n => () => {
      store.change((data) => {
        const [i, j] = [id, list[at + n]].map(one => data.people.findIndex(person => person.id === one));
        [data.people[i], data.people[j]] = [data.people[j], data.people[i]];
      });
      place();
    };
    swap.replaceChildren(
      h('span', { role: 'status' }, `${list.length}명 가운데 ${at + 1}번째 줄`),
      button('button', '위로', move(-1), { disabled: at === 0 }),
      button('button', '아래로', move(1), { disabled: at === list.length - 1 }),
    );
  }
  place();
  function remove() {
    const undo = edit(['people'], ({ people }) => (people.find(person => person.id === id).gone = true));
    back();
    tell(`${one.name}: 근무표에서 뺐습니다. 지난 근무표에는 그대로 있습니다.`, undo);
  }
  return screen([mine(one.name)], '',
    form(save, h('div.block', row), h('button.btn', { type: 'submit' }, '저장')),
    working(store.data).length > 1 && swap,
    button('button.btn.line.del', '근무표에서 빼기', remove),
    h('p.small', '그만둔 사람을 뺄 때 누르세요. 지난 근무표와 시간 합계에는 그대로 남습니다.'));
}
