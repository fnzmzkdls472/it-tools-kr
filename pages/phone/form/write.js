// 서류 하나를 적는 화면. 위에서 아래로 묶음마다 제목이 있고, 적을 때마다 저장된다
import { chain } from '../core/chain.js';
import { back, button, go, h, refresh, toast } from '../core/ui.js';
import { filled } from './calc.js';
import { beforeWriting, moveOut } from './move.js';
import { askFor, gone, home, screen, titleOf } from './parts.js';
import { place, update } from './place.js';
import { signRow } from './sign.js';
import { allOf, begin, change, dropSign, formOf, isSigned, lacks, nameOf, now, setUs, snapshot, whole } from './state.js';

// 적는 칸들. changed 는 무엇이든 바뀔 때마다, sign 은 서명 칸의 단추를 누르면 부른다
// 돌려주는 것의 check() 는 잘못 적었거나 비어 있는 칸으로 데려간다. 다 되었으면 true
export function fields(id, { changed, sign }) {
  const form = formOf(now.keep.docs.get(id));
  const rows = new Map();
  const add = (field, also) => {
    const { name, type } = field;
    const put = (value) => {
      change(id, values => ({ ...values, [name]: value }));
      also?.(name, value);
      draw();
      changed?.();
    };
    const row = type === 'sign' ? signRow(field, sign) : place(field, () => whole(id)?.[name], put, id);
    rows.set(name, row);
    return row;
  };
  const sections = form.ask.map(({ title, fields, rules }) => h('section',
    h('h2', title),
    h('div.block', fields.map(field => add(field))),
    rules.map(rule => fold(rule, add(rule, setUs))))); // 셈하는 방법은 다음 서류에도 이어진다

  function draw() {
    const all = allOf(id);
    form.ask.forEach((group, i) => {
      const own = [...group.fields, ...group.rules];
      update(own, rows, all);
      sections[i].hidden = own.every(({ name }) => rows.get(name).hidden);
    });
  }
  draw();

  function check() {
    const seen = [...rows.values()].flatMap(row => row.all ?? row).filter(row => !row.closest('[hidden]'));
    const wrong = seen.find(row => row.bad?.());
    if (wrong) {
      wrong.say(wrong.bad(), true);
      return false;
    }
    const [lack] = lacks(id, false);
    if (!lack) {
      return true;
    }
    const { name, line, col } = lack;
    const row = rows.get(name);
    if (col && !row.at) {
      go('line', { id, name, i: line, empty: col });
    }
    else {
      (col ? row.at(line, col) : row).say(askFor(form.map[col ? `${name}.${col}` : name]), true);
    }
    return false;
  }
  return Object.assign(chain(h('div', sections)), { check });
}

// 거의 바꾸지 않는 것은 지금 값만 보이고 접어 둔다
function fold({ label, name }, row) {
  const title = h('summary');
  const box = h('details', title, h('div.block', row));
  row.update = (all) => {
    title.textContent = `${label}: ${all[name]}`;
    box.hidden = !filled(all[name]);
  };
  return box;
}

// like 는 본뜰 서류의 번호. 빈 새 서류면 '' 이고, 있던 서류를 열면 없다. as 는 본뜨면서 바꿀 서류의 이름. from 은 서류를 보다가 고치러 왔는지
export function write({ id, like, as, from }) {
  if (!whole(id) && like !== undefined) {
    begin(id, like, as);
  }
  if (!whole(id)) {
    return gone();
  }
  const doc = now.keep.docs.get(id);
  const signed = Boolean(doc) && isSigned(doc);
  const title = h('span', nameOf(id));
  const view = fields(id, {
    sign: see,
    changed: () => { // 견적서를 적다가 거래명세서로 바꾸면 맨 위의 말도 바뀐다
      title.textContent = nameOf(id);
    },
  });

  // 다 적었는지 보고 서류를 보여 준다. 본떠 쓴 것은 고칠 것이 없었어도 여기서 저장된다
  function see() {
    if (!signed && !view.check()) {
      return;
    }
    if (!now.keep.docs.has(id)) {
      change(id, values => values);
    }
    from === 'sheet' ? back() : go('sheet', { id, from: 'write' });
  }

  return screen(titleOf(id, title),
    !now.keep.docs.size && [moveOut(), beforeWriting()],
    signed
      ? h('div.notice.tip',
        h('p', '서명을 받은 서류입니다. 내용을 고치면 서명이 지워져서 다시 받아야 합니다.'),
        button('button.btn.line', '서명을 지우고 고치기', () => {
          const undo = snapshot(id);
          dropSign(id);
          refresh();
          toast('서명을 지웠습니다.', () => undo().then(refresh), true);
        }))
      : h('p.small.autosave', '적는 대로 이 휴대폰에 저장됩니다.'),
    h('fieldset', { disabled: signed }, view),
    button('button.btn.line.del', '이 서류 지우기', () => remove(id)),
    h('div.dock', h('div.acts', button('button.btn', '서류 보기', see))));
}

// 서류를 지우고 목록으로 간다. 안경을 찾는 사이에 되돌리기가 사라지지 않게, 알림은 닫을 때까지 둔다
export function remove(id) {
  if (now.keep.docs.has(id)) {
    const undo = snapshot(id);
    now.turn++;
    now.keep.remove(id);
    toast('서류를 지웠습니다.', () => undo().then(refresh), true);
  }
  home();
}
