// 줄 하나를 적는 화면. 적는 대로 서류에 들어간다
import { back, button, h, refresh, replace, form as sheet, toast } from '../core/ui.js';
import { calc, filled, isNumber, matches } from './calc.js';
import { missing } from './doc.js';
import { make } from './field.js';
import { headOf, nextLine } from './lines.js';
import { askFor, mine, screen, titleOf } from './parts.js';
import { photoField, shrinking } from './photos.js';
import { change, isSigned, now, us, whole } from './state.js';

const MANY = 16; // 전에 쓴 말을 한 번에 몇 개까지 보일지

// 줄을 가려볼 글. 사진은 길어서 길이와 가운데 몇 자만 남긴다
const brief = line => JSON.stringify(line, (_, one) => (typeof one === 'string' && one.startsWith('data:') ? `${one.length} ${one.slice(one.length / 2).slice(0, 24)}` : one));

// 전에 쓴 줄. 첫 칸의 말마다 마지막으로 쓴 것 하나씩이고, 양식에 적혀 있는 말은 그 뒤에 온다. 이 서류에 이미 적은 말은 뺀다
function used({ name, cols, known }, lines) {
  const first = headOf(cols);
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
  if (shrinking()) { // 다른 줄에 넣을 사진을 아직 줄이고 있다
    const wait = screen(titleOf(id, now.form.map[name].label), h('p.say', '사진을 줄이고 있습니다. 끝나면 이어서 적을 수 있습니다.'));
    shrinking().then(() => wait.isConnected && refresh());
    return wait;
  }
  const { form } = now;
  const field = form.map[name];
  const { cols, label, max, known } = field;
  const first = headOf(cols);
  const isNew = i === undefined;
  const lines = () => whole(id)[name];
  const inside = n => brief(lines()[n]);
  // 다른 창에서 앞줄을 지우거나 옮겼으면 몇째인지가 달라진다. 같은 줄을 찾아 이어 적고, 없으면 다시 고르게 한다. 그대로 두면 다른 줄을 덮어쓴다
  const seek = (n, was) => (!was || inside(n) === was ? n : lines().findIndex((_, k) => inside(k) === was));
  let at = isNew ? i : seek(i, was);
  if (!isNew && !lines()[at]) {
    back();
    toast('이 줄은 지워졌거나 다른 창에서 바뀌었습니다. 줄을 다시 골라 주세요.', null, true);
    return h('div');
  }
  let values = isNew ? nextLine(field, lines()) : lines()[at];
  let rows;
  const box = h('div.block'); // 칸들이 들어갈 자리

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
  let mark; // 마지막으로 저장한 이 줄
  function remember(more) {
    mark = inside(at);
    if (box.isConnected || more) {
      history.replaceState({ ...history.state, params: { id, name, i: at, was: mark, ...more } }, '');
    }
  }
  function save(own) {
    values = { ...values, ...own };
    const done = change(id, (doc) => {
      at ??= doc[name].length;
      return { ...doc, [name]: [...doc[name].slice(0, at), values, ...doc[name].slice(at + 1)] };
    });
    if (done) {
      remember();
      update();
      box.isConnected || refresh(); // 사진을 줄이는 사이에 다른 화면으로 갔다
    }
  }

  // 사진 칸. 사진을 줄이는 사이에 이 줄을 지웠으면 다른 줄에 들어가지 않게, 넣을 때마다 같은 줄이 있는지 본다
  function photos(col) {
    const get = () => {
      const n = whole(id) && at !== undefined ? seek(at, mark) : at;
      if (!whole(id) || n < 0) {
        return undefined;
      }
      at = n;
      return values[col.name];
    };
    return photoField({ ...col, name: `${name}.${col.name}` }, id, get, list => save({ [col.name]: list }));
  }

  // 전에 쓴 말을 단추로 보여 준다. 적기 시작하면 그 말이 든 것만 남긴다
  // 고르면 함께 채울 칸: 양식에 적혀 있는 말이 있으면 거기 있는 칸, 없으면 수량과 줄마다 새로 적는 칸을 뺀 나머지
  const along = known.length ? Object.keys(known[0]) : cols.filter(col => !col.op && !col.once && !['number', 'photo'].includes(col.type)).map(col => col.name);
  const before = used(field, isNew ? lines() : []);
  const names = h('div.known');
  let chosen = values[first.name];
  function suggest() {
    const typed = values[first.name].toLowerCase();
    const found = typed && typed === chosen.toLowerCase() ? [] : before.filter(old => old[first.name].toLowerCase().includes(typed));
    names.replaceChildren(...found.length ? [h('p', along.length > 1 ? '누르면 나머지 칸도 채워집니다.' : '누르면 적힙니다.')] : [], ...found.slice(0, MANY).map(old => button('button', mine(old[first.name]), () => {
      chosen = old[first.name];
      save(Object.fromEntries(along.map(key => [key, old[key] ?? nextLine(field, lines())[key]])));
      draw();
      rows.find((row, n) => isNumber(cols[n]) && !row.hidden && !filled(values[cols[n].name]))?.input?.focus();
    })));
  }

  function draw() {
    rows = cols.map(col => (col.type === 'photo'
      ? photos(col)
      : make(col, values[col.name], (value) => {
        save({ [col.name]: value });
        if (col === first && before.length) {
          suggest();
        }
      })));
    box.replaceChildren(...rows);
    before.length && rows[cols.indexOf(first)].after(names);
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

  // 사진이 맨 앞이면 글 칸에 커서를 두지 않는다. 글자판이 올라와 사진 단추를 가린다
  const cursor = empty ? rowOf(empty) : isNew && !before.length && cols[0] === first && rows[0];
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

  // 사진을 줄이고 있으면 다 넣은 다음에 한다
  const settled = run => () => {
    if (!shrinking()) {
      run();
      return;
    }
    toast('사진을 줄이고 있습니다. 끝나면 넘어갑니다.');
    shrinking().then(() => box.isConnected && run());
  };

  // 사진 여러 장으로 만든 줄처럼 아래에 덜 적은 줄이 있으면, 목록에 다녀오지 않고 바로 이어 적는다. 'last' 인 칸이 비어 있으면 방금 적은 것이 들어간다
  const next = isNew ? undefined : missing(form, withMe()).find(one => one.name === name && one.line > at)?.line;
  function goNext() {
    const same = Object.fromEntries(cols.filter(({ start }) => start === 'last').map(col => [col.name, values[col.name]]));
    change(id, doc => ({ ...doc, [name]: doc[name].map((one, n) => (n === next ? { ...one, ...Object.fromEntries(Object.entries(same).filter(([key]) => !filled(one[key]))) } : one)) }));
    replace('line', { id, name, i: next });
  }
  // '하나 더' 를 눌렀는데 더 적을 것이 없으면, 빈 채로 저장을 눌러 끝낼 수 있다
  return screen(titleOf(id, `${label} ${isNew ? '적기' : '고치기'}`), sheet(settled(() => ((more && at === undefined) || right()) && back()),
    box,
    h('div.acts',
      isNew && lines().length + 1 < max && button('button.btn.line', '저장하고 하나 더', settled(() => right() && replace('line', { id, name, more: true }))),
      next !== undefined && button('button.btn.line', '저장하고 다음 줄', settled(() => right() && goNext())),
      h('button.btn', { type: 'submit' }, '저장'))),
  !isNew && lines().length > 1 && h('div.shift', spot, up, down),
  !isNew && button('button.btn.line.del', '이 줄 지우기', remove));
}
