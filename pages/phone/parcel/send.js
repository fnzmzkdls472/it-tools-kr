// 택배로 보내기: 보낼 주문을 고르고, 택배사 양식(없으면 기본 표)으로 엑셀을 만들어 보낸다
import { typed } from '../../ship/desk.js';
import { FROM, SOURCES, basicForm, fill, formKey, formOf, missing } from '../../ship/form.js';
import { doubts, parcels } from '../../ship/orders.js';
import { sheetFile } from '../../ship/out.js';
import * as forms from '../../ship/store.js';
import { short } from '../../ship/words.js';
import { fileOf, grid } from '../../rescue/shown.js';
import { korean, today } from '../core/day.js';
import { comma } from '../core/money.js';
import { canShare, fileName, isIPhone, save, send } from '../core/send.js';
import { back, button, check, choice, field, go, h, textInput } from '../core/ui.js';
import { letter } from '../core/xlsx.js';
import { isUnsure, itemsText, linesOf, listText, nameOf } from './model.js';
import { TOLD, copyButton, mine, screen, tell } from './parts.js';
import { mark, putShop, store, waiting } from './state.js';
import { openTable } from './tracks.js';

const SHOWN = 5; // 표는 이만큼만 미리 보인다
const BASIC = 'basic';
const SHOP = { [FROM.name]: 'name', [FROM.phone]: 'phone', [FROM.zip]: 'zip', [FROM.addr]: 'address' }; // 양식의 보내는 분 칸과 우리 가게에 적은 것
let picked = ''; // 고른 양식의 이름. 화면을 나갔다 와도 그대로 둔다
let skipped = new Set(); // 이번에 보내지 않을 주문
let together = true; // 기본 표에서 같은 분의 주문을 묶을지

export function sheet() {
  const { shop } = store.data;
  const all = waiting();
  const ready = all.filter(x => !isUnsure(x));
  const unsure = all.length - ready.length;
  if (!ready.length) {
    return screen('택배로 보내기', '', h('p.say', unsure ? `보낼 주문이 없습니다. 살펴볼 주문 ${comma(unsure)}건을 먼저 확인해 주세요.` : '보낼 주문이 없습니다.'), button('button.btn', '목록으로', () => back()));
  }
  const can = x => x.name && x.address; // 이름이나 주소가 없으면 보낼 수 없다
  const chosen = () => ready.filter(x => can(x) && !skipped.has(x.id));

  // ---- 양식. 전에 쓴 것은 주문 엑셀 도구(/excel/orders)와 함께 기억한다
  const known = () => forms.load().forms.filter(x => !x.basic);
  const mineNow = () => known().find(x => formKey(x) === picked); // 기본 표를 골랐으면 없다
  // 비어 있는 보내는 분 칸은 우리 가게에 적은 것으로 채운다
  function formNow() {
    const form = mineNow() ?? { ...basicForm({ from: true }), together };
    return { ...form, columns: form.columns.map(x => x.source === 'fixed' && !x.value && SHOP[x.title] ? { ...x, value: store.data.shop[SHOP[x.title]] } : x) };
  }
  const remember = form => forms.save(forms.withForm(forms.load(), form));

  const [kinds, blanks, notes, preview, count] = [h('div'), h('div'), h('div'), h('div'), h('p.say', { role: 'status' })];
  const [dock, said] = [h('div.dock'), h('p.small', { role: 'status' })];
  function done() {
    const ids = chosen().map(x => x.id);
    const undo = mark(ids, { sent: today() });
    back();
    tell(`${comma(ids.length)}건을 보낸 것으로 했습니다. 송장번호가 나오면 ‘송장번호 넣기’에 넣으세요.`, undo);
  }
  let turn = 0;

  // 파일은 누르기 전에 만들어 둔다. 누른 자리에서 바로 보내야 공유창이 열린다
  async function make(form, rows, boxes) {
    const mineTurn = turn += 1;
    dock.replaceChildren(button('button.btn', '만들고 있습니다', () => {}, { disabled: true }));
    const made = await sheetFile({ sheet: form.sheet, rows, head: form.above.length - 1, type: form.type, csv: form.csv ?? { code: 'cp949' } }).catch(() => undefined);
    if (mineTurn !== turn) {
      return;
    }
    if (!made) {
      dock.replaceChildren(h('p.small', '파일을 만들지 못했습니다. 다른 양식을 골라 보세요.'));
      return;
    }
    const file = fileOf({ name: fileName(`택배 ${korean(today())} ${boxes.length}건.${form.type}`), parts: made.parts });
    const how = canShare([file]) ? send : save;
    const act = way => async () => {
      const got = await way([file]);
      said.textContent = TOLD[got] ?? said.textContent;
      ['sent', 'kept', 'saved'].includes(got) && mineTurn === turn && dock.replaceChildren(said, h('div.acts', button('button.btn', '보낸 것으로 하기', done), button('button.btn.line', how === send ? '다시 보내기' : '다시 받기', act(how)))); // 다음에 할 일
    };
    said.textContent = '';
    dock.replaceChildren(said, how === send
      ? h('div.acts', button('button.btn', `${comma(boxes.length)}건 보내기`, act(send)), button('button.btn.line', isIPhone() ? '파일에 저장' : '휴대폰에 저장', act(save)))
      : button('button.btn', `${comma(boxes.length)}건 엑셀 받기`, act(save)));
  }

  function draw() {
    const list = chosen();
    const form = formNow();
    const boxes = parcels(linesOf(list), { together: form.together });
    const rows = fill(form, boxes, { today: today() });
    count.textContent = `주문 ${comma(list.length)}건${boxes.length < list.length ? `을 ${comma(boxes.length)}상자로 묶었습니다. 같은 분에게 같은 주소로 갑니다.` : '입니다.'}`;
    const top = form.above.length;
    const wide = form.columns.length;
    preview.replaceChildren(h('div.v-book', grid(Array.from({ length: wide }, (_, i) => h('th', { scope: 'col' }, letter(i))), rows.slice(0, top + SHOWN).map((cells, i) => [i + 1, Array.from({ length: wide }, (_, c) => cells[c] ?? ''), i === top - 1 ? '.v-top' : '']), x => typeof x === 'number')),
      rows.length > top + SHOWN ? h('p.small', `앞의 ${SHOWN}건만 보입니다. 파일에는 ${comma(boxes.length)}건이 다 들어 있습니다.`) : '');
    const found = Object.fromEntries(doubts(boxes).map(x => [x.kind, [...new Set(x.list.map(([name]) => name))].slice(0, 6).join(', ')]));
    notes.replaceChildren(...[
      found.phone && h('p.small', '전화번호가 없거나 자릿수가 맞지 않습니다: ', mine(found.phone)),
      found.address && h('p.small', '주소에 번지나 건물번호가 없는 것 같습니다: ', mine(found.address)),
      found.far && h('p.small', '제주나 울릉도로 가는 것이 있습니다. 운임이 더 붙는지 보세요: ', mine(found.far)),
      found.near && h('p.small', '같은 분일 수도 있는데 이름이나 주소가 조금 달라서 따로 두었습니다: ', mine(found.near)),
    ].filter(Boolean));
    boxes.length ? make(form, rows, boxes) : dock.replaceChildren(h('p.small', '보낼 주문을 하나는 골라 주세요.'));
  }

  // 고른 양식에서 한 칸을 바꾸어 기억한다
  function change(at, values) {
    const now = mineNow();
    now && remember({ ...now, columns: now.columns.map((x, i) => i === at ? { ...x, ...values } : x) });
  }
  // 칸마다 무엇을 넣을지. 칸의 이름을 보고 고른 것이라 틀리면 바꾼다
  const rows = h('div.block');
  const columns = h('details.careful', { hidden: true }, h('summary', '칸마다 넣는 것 바꾸기'), h('div', h('p.small', '양식의 칸 이름을 보고 고른 것입니다. 틀린 것만 바꿔 주세요. 바꾼 것은 다음에도 그대로 씁니다.'), rows));
  function drawColumns() {
    const form = mineNow();
    columns.hidden = !form;
    rows.replaceChildren(...!form
      ? []
      : form.columns.flatMap((x, i) => {
        const name = x.name || `${letter(i)} 칸`;
        const which = h('select', {
          'aria-label': `${name}에 넣을 것`,
          'onchange': () => {
            change(i, { source: which.value });
            drawAll();
          },
        }, ...SOURCES.map(([key, what]) => h('option', { value: key, selected: key === x.source }, what)));
        const same = textInput(x.value, { 'aria-label': `${name}에 늘 적을 것`, 'maxLength': 200, 'placeholder': '늘 적을 것' });
        same.addEventListener('input', () => {
          change(i, { value: same.value.trim() });
          draw();
        });
        return [field(mine(name), which), x.source === 'fixed' ? field('', same) : ''];
      }));
  }
  const pack = h('div.p-choose');
  function drawPack() {
    pack.replaceChildren(check('같은 분, 같은 주소로 가는 주문은 한 줄로 묶기', formNow().together, (on) => {
      const form = mineNow();
      form ? remember({ ...form, together: on }) : (together = on);
      draw();
    }));
  }

  // 양식에 비어 있는 늘 같은 칸. 한 번 적으면 다음부터 저절로 들어간다
  function drawBlanks() {
    const form = formNow();
    const empty = missing(form);
    blanks.replaceChildren(...empty.length
      ? [h('p.small', '줄마다 똑같이 들어갈 칸입니다. 한 번 적으면 다음부터 저절로 들어갑니다. 안 적어도 되는 칸은 비워 두세요.'),
          h('div.block', empty.map((x) => {
            const row = field(x.title, textInput('', { maxLength: 200 }));
            const at = form.columns.indexOf(x);
            row.input.addEventListener('input', () => {
              const value = row.input.value.trim();
              if (SHOP[x.title]) {
                putShop({ [SHOP[x.title]]: value });
              }
              else {
                change(at, { value });
              }
              draw();
            });
            return row;
          }))]
      : []);
  }

  const say = h('p.small', { role: 'status' });
  const odd = h('div'); // 양식이 아닌 것 같은 파일을 골랐을 때, 그래도 쓸 수 있게 하는 단추
  function use(name, info, table) {
    const form = forms.recall(forms.load(), formOf(table, typed({ name, info })));
    remember(form);
    picked = formKey(form);
    odd.replaceChildren();
    say.textContent = `${short(name)}의 칸대로 적었습니다. 다음부터는 골라 쓰기만 하면 됩니다.`;
    drawAll();
  }
  const picker = h('input', {
    'type': 'file',
    'accept': '.xlsx,.xls,.xlsm,.csv',
    'aria-label': '택배사 양식 고르기',
    async onchange() {
      const [one] = picker.files;
      if (!one) {
        return;
      }
      say.textContent = '읽고 있습니다.';
      odd.replaceChildren();
      const { why, info, table, role } = await openTable(one, 'form');
      picker.value = '';
      if (why) {
        say.textContent = why;
      }
      else if (role === 'orders') {
        say.textContent = '쇼핑몰의 주문 파일 같습니다. 택배사에 올리는 양식을 골라 주세요.';
        odd.replaceChildren(button('button.btn.line', '택배사 양식이 맞습니다', () => use(one.name, info, table)));
      }
      else {
        use(one.name, info, table);
      }
    },
  });
  function drawAll() {
    const list = known();
    picked = list.some(x => formKey(x) === picked) ? picked : picked === BASIC || !list.length ? BASIC : formKey(list[0]);
    kinds.replaceChildren(list.length
      ? h('div.block', choice('양식', [...list.map(x => [formKey(x), short(x.file) || '지난번 양식']), [BASIC, '기본 표']], picked, (key) => {
        picked = key;
        drawParts();
      }))
      : h('p.small', '쓰시는 택배사의 엑셀 양식을 넣으면 그 칸대로 적습니다. 지난번에 올린 파일이 가장 좋습니다. 없으면 아래의 기본 표로 보내세요.'));
    drawParts();
  }
  function drawParts() {
    drawBlanks();
    drawColumns();
    drawPack();
    draw();
  }

  const left = ready.filter(x => !can(x));
  skipped = new Set([...skipped].filter(id => ready.some(x => x.id === id)));
  const view = screen('택배로 보내기', '',
    unsure > 0 && h('div.notice', h('p', `살펴볼 주문 ${comma(unsure)}건은 뺐습니다. 확인하면 함께 보낼 수 있습니다. `, button('button', '목록으로', () => back()))),
    left.length > 0 && h('div.notice', h('p', `이름이나 주소가 없는 주문 ${comma(left.length)}건은 뺐습니다: `, mine(left.slice(0, 5).map(nameOf).join(', ')))),
    count,
    h('details.careful.p-choose', h('summary', '보낼 주문 고르기'), h('div', ...ready.filter(can).map(x => check([h('b', mine(nameOf(x))), ' ', h('small', mine(itemsText(x.items)))], !skipped.has(x.id), (on) => {
      on ? skipped.delete(x.id) : skipped.add(x.id);
      draw();
    })))),
    h('h2', '택배사 양식'),
    kinds,
    h('label.btn.line', '택배사 양식 넣기 (엑셀)', picker), say, odd,
    blanks,
    h('h2', '미리 보기'),
    preview, notes, pack, columns,
    h('h2', '기사님께 글로 보낼 때'),
    copyButton('button.btn.line', '글로 복사하기', () => listText(chosen(), store.data.shop, today()), '복사했습니다. 카톡이나 문자에 붙여 넣으세요.'),
    h('h2', '택배사에 넘기고 나서'),
    button('button.btn.line', '보낸 것으로 하기', done),
    h('p.small', '보낸 주문으로 옮겨져서, 다음에 두 번 보내지 않습니다.'),
    !shop.name && h('div.more', button('button.link', h('b', '우리 가게와 상품 적기'), () => go('shop'))),
    dock);
  drawAll();
  return view;
}
