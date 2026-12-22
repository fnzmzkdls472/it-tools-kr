// 줄 하나를 적는 화면. 적는 대로 서류에 들어간다
import { back, button, h, refresh, replace, form as sheet, toast } from '../core/ui.js';
import { calc, filled, isNumber, matches } from './calc.js';
import { missing, newLine } from './doc.js';
import { make } from './field.js';
import { askFor, mine, screen, titleOf } from './parts.js';
import { change, isSigned, now, us, whole } from './state.js';

const MANY = 16; // 전에 쓴 말을 한 번에 몇 개까지 보일지

// 전에 쓴 줄. 첫 칸의 말마다 마지막으로 쓴 것 하나씩이고, 양식에 적혀 있는 말은 그 뒤에 온다. 이 서류에 이미 적은 말은 뺀다
function used({ name, cols, known }, lines) {
  const [first] = cols;
  if (first.type !== 'text') {
    return [];
  }
  const docs = [...now.keep.docs.values()].sort((a, b) => b.made - a.made);
  const found = new Map();
  for (const line of [...docs.flatMap(doc => [doc.values[name] ?? []].flat().reverse()), ...known]) {
    const word = line?.[first.name];
    if (typeof word === 'string' && word && !found.has(word)) {
      found.set(word, line);
    }
  }
  lines.forEach(line => found.delete(line[first.name]));
  return [...found.values()];
}

// i 는 몇째 줄인지. 없으면 새 줄이고, 무엇이든 적어야 서류에 들어간다. was 는 그 줄에 마지막으로 적혀 있던 것
// more 는 '하나 더' 를 눌러 왔는지, empty 는 비어 있어서 데려온 칸
export function line({ id, name, i, was, more, empty }) {
  const doc = now.keep.docs.get(id);
  if (!whole(id) || (doc && isSigned(doc))) { // 적는 화면이 새 서류를 다시 시작하거나, 지워졌거나 서명을 받았다고 알린다
    back();
    return h('div');
  }
  const { form } = now;
  const field = form.map[name];
  const { cols, label, max, known } = field;
  const [first] = cols;
  const isNew = i === undefined;
  const lines = () => whole(id)[name];
  const inside = n => JSON.stringify(lines()[n]);
  // 다른 창에서 앞줄을 지우거나 옮겼으면 몇째인지가 달라진다. 같은 줄을 찾아 이어 적고, 없으면 다시 고르게 한다. 그대로 두면 다른 줄을 덮어쓴다
  let at = isNew || !was || inside(i) === was ? i : lines().findIndex((_, n) => inside(n) === was);
  if (!isNew && !lines()[at]) {
    back();
    toast('이 줄은 지워졌거나 다른 창에서 바뀌었습니다. 줄을 다시 골라 주세요.', null, true);
    return h('div');
  }
  let values = isNew ? newLine(field) : lines()[at];
  let rows;

  // 이 줄까지 넣은 서류. 새 줄은 아직 서류에 없어서 끝에 붙여 본다
  const withMe = () => ({ ...us(), ...whole(id), [name]: at === undefined ? [...lines(), values] : lines() });
  function update() {
    const all = calc(form, withMe());
    const me = all[name][at ?? all[name].length - 1];
    cols.forEach((col, n) => {
      rows[n].hidden = Boolean(col.quiet) || !matches(col.when, { ...all, ...me });
      rows[n].update?.(me);
    });
  }
  // 새로 고쳐도 이 줄이 나오게 자리와 적은 것을 남겨 둔다
  const remember = more => history.replaceState({ ...history.state, params: { id, name, i: at, was: inside(at), ...more } }, '');
  function save(own) {
    values = { ...values, ...own };
    const done = change(id, (doc) => {
      at ??= doc[name].length;
      return { ...doc, [name]: [...doc[name].slice(0, at), values, ...doc[name].slice(at + 1)] };
    });
    if (done) {
      remember();
      update();
    }
  }

  // 전에 쓴 말을 단추로 보여 준다. 적기 시작하면 그 말이 든 것만 남긴다
  // 고르면 함께 채울 칸: 양식에 적혀 있는 말이 있으면 거기 있는 칸, 없으면 수량과 줄마다 새로 적는 칸을 뺀 나머지
  const along = known.length ? Object.keys(known[0]) : cols.filter(col => !col.op && !col.once && col.type !== 'number').map(col => col.name);
  const before = used(field, isNew ? lines() : []);
  const names = h('div.known');
  let chosen = values[first.name];
  function suggest() {
    const typed = values[first.name].toLowerCase();
    const found = typed && typed === chosen.toLowerCase() ? [] : before.filter(old => old[first.name].toLowerCase().includes(typed));
    names.replaceChildren(...found.length ? [h('p', along.length > 1 ? '누르면 나머지 칸도 채워집니다.' : '누르면 적힙니다.')] : [], ...found.slice(0, MANY).map(old => button('button', mine(old[first.name]), () => {
      chosen = old[first.name];
      save(Object.fromEntries(along.map(key => [key, old[key] ?? newLine(field)[key]])));
      draw();
      rows.find((row, n) => isNumber(cols[n]) && !row.hidden && !filled(values[cols[n].name]))?.input?.focus();
    })));
  }

  const box = h('div.block');
  function draw() {
    rows = cols.map(col => make(col, values[col.name], (value) => {
      save({ [col.name]: value });
      if (col === first && before.length) {
        suggest();
      }
    }));
    box.replaceChildren(rows[0], ...(before.length ? [names] : []), ...rows.slice(1));
    if (before.length) {
      suggest();
    }
    update();
  }
  draw();

  const rowOf = col => rows[cols.findIndex(one => one.name === col)];
  // 비어 있거나 잘못 적은 칸이 있으면 거기로 데려가고 false
  function right() {
    const wrong = rows.find(row => !row.hidden && row.bad?.());
    const lack = missing(form, withMe()).find(one => one.name === name && one.line === (at ?? lines().length));
    if (wrong) {
      wrong.say(wrong.bad(), true);
    }
    else if (lack) {
      rowOf(lack.col).say(askFor(form.map[`${name}.${lack.col}`]), true);
    }
    return !wrong && !lack;
  }

  const cursor = empty ? rowOf(empty) : isNew && !before.length && rows[0];
  if (empty) {
    cursor.say(askFor(form.map[`${name}.${empty}`]), true);
  }
  if (cursor) {
    cursor.querySelector('input, textarea').setAttribute('data-focus', '');
  }

  const spot = h('p');
  const move = by => button('button', by < 0 ? '위로' : '아래로', () => {
    const done = change(id, (doc) => {
      const list = [...doc[name]];
      [list[at], list[at + by]] = [list[at + by], list[at]];
      return { ...doc, [name]: list };
    });
    if (done) {
      at += by;
      remember();
      place();
    }
  });
  const [up, down] = [move(-1), move(1)];
  function place() {
    spot.textContent = `${lines().length}줄 가운데 ${at + 1}째`;
    up.disabled = at === 0;
    down.disabled = at === lines().length - 1;
  }
  if (!isNew) {
    place();
    remember({ empty });
  }

  function remove() {
    const [spot, old] = [at, values];
    if (change(id, doc => ({ ...doc, [name]: doc[name].filter((_, n) => n !== spot) }))) {
      toast('지웠습니다.', () => {
        change(id, doc => ({ ...doc, [name]: [...doc[name].slice(0, spot), old, ...doc[name].slice(spot)] }));
        refresh();
      });
      back();
    }
  }

  // '하나 더' 를 눌렀는데 더 적을 것이 없으면, 빈 채로 저장을 눌러 끝낼 수 있다
  return screen(titleOf(id, `${label} ${isNew ? '적기' : '고치기'}`), sheet(() => ((more && at === undefined) || right()) && back(),
    box,
    h('div.acts',
      isNew && lines().length + 1 < max && button('button.btn.line', '저장하고 하나 더', () => right() && replace('line', { id, name, more: true })),
      h('button.btn', { type: 'submit' }, '저장'))),
  !isNew && lines().length > 1 && h('div.shift', spot, up, down),
  !isNew && button('button.btn.line.del', '이 줄 지우기', remove));
}
