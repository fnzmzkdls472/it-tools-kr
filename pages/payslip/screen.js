// 급여대장을 넣고, 읽은 것을 보고, 계산방법을 채우고, 직원마다 한 장씩 보내거나 받는 화면. 파일에서 온 글은 모두 글자로만 넣는다
import { HANDED } from '../ask/rules.js';
import { dropping } from '../check/drop.js';
import { rowsOf } from '../deposit/paste.js';
import { hire } from '../deposit/run.js';
import { today } from '../phone/core/day.js';
import { canShare, save as keep, send } from '../phone/core/send.js';
import { button, h } from '../phone/core/ui.js';
import { take } from '../rescue/shown.js';
import { hours } from './amount.js';
import { callOf, itemsOf, lacksOf, slipOf, twinsOf, unclear } from './desk.js';
import { flat, labelOf } from './labels.js';
import { allOf, fileOf, oneOf, picturesOf } from './make.js';
import { nameItem, packsOf, rivalsOf } from './pay.js';
import { empty, forget, load, save } from './store.js';
import { closed, comma, listing, lumpText, monthText, monthly, movedText, offText, short, title, titleOf, totalText, won } from './words.js';

const FEW = 30; // 사람이 이보다 많으면 접어 둔다
const WAIT = 220; // 적는 동안에는 그리지 않고 기다린다
const PASTED = '붙여 넣은 표';
const $ = id => document.getElementById(id);
const option = (value, words, now) => h('option', { value, selected: value === now }, words);
const isLocked = x => ['password', 'wrong'].includes(x?.info?.shut);
const byTouch = () => matchMedia('(hover: none)').matches;
const cut = (text, n = 28) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);
const toNumber = text => [hours(text)].find(n => n > 0); // '12.5', '12:30', '12시간 30분', '20일'
// 칸의 뜻으로 고를 수 있는 것
const MEANINGS = [
  ['earn', '지급 항목'], ['cut', '공제 항목'], ['sum.earn', '지급액 계'], ['sum.cut', '공제액 계'], ['sum.net', '실지급액'],
  ['work.hours', '일한 시간'], ['work.days', '일한 날수'], ['rate.hour', '시급'], ['rate.day', '일급'],
  ['who.id', '사번'], ['who.birth', '생년월일'], ['who.dept', '부서'], ['who.rank', '직급'],
  ['firm', '회사가 내는 돈'], ['skip', '명세서에 넣지 않기'],
];
const TOLD = {
  sent: '보낸 곳에 명세서가 들어갔는지 보세요.',
  kept: '저장했습니다. 파일 앱에서 볼 수 있습니다.',
  saved: '내려받았습니다. 다운로드 폴더에 있습니다.',
  hold: '이 앱 안에서는 파일을 보내거나 받을 수 없습니다. 위의 그림을 길게 눌러 저장하시거나, 오른쪽 위 메뉴에서 다른 브라우저로 열어 주세요.',
};
function asUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

export function start(code) {
  const [drop, input, said, result] = ['drop', 'file', 'said', 'result'].map($);
  let one; // 넣은 파일 { name, bytes, worker, info, sheets, sample, text 붙여 넣은 글 }
  let packs = [];
  let kept = empty(); // 남겨 둔 것. 본보기에는 쓰지 않는다
  let picked; // 고른 묶음. 손님이 골랐으면 { id, sure: true }
  let kinds = {}; // 이번 파일에서 고친 칸의 뜻
  let head = {}; // 손님이 적은 회사 이름, 지급일, 몇 월분
  let [items, typed, marks] = [{}, {}, {}]; // 항목마다 고른 것, 사람마다 적은 시간이나 글, 이름이 같은 사람을 가르는 말
  let [left, forced, given] = [new Set(), new Set(), new Map()]; // 뺀 사람, 맞지 않아도 만들 사람, 보내거나 받은 사람
  let [at, two, open, wide, exact] = [0, false, false, false, false]; // 보고 있는 사람, 한 장에 두 분씩, 칸 보기를 폈는지, 사람을 모두 폈는지, 원 단위가 맞다고 했는지
  let now; // 지금 화면에 보이는 것

  // 버릇대로 두 번 톡톡 누르면 둘째 누름이 그 자리에 올라온 다른 단추에 닿는다. 다시 그리자마자 같은 자리를 또 누른 것은 없던 일로 한다
  let [turned, last] = [false, { at: 0, x: 0, y: 0 }];
  addEventListener('click', (event) => {
    const { timeStamp: when, clientX: x, clientY: y, detail } = event;
    if (detail && turned && when - last.at < 500 && Math.hypot(x - last.x, y - last.y) < 40) { // 자판이나 코드로 누른 것은 detail 이 0 이다
      event.preventDefault();
      event.stopPropagation();
    }
    else if (detail) {
      last = { at: when, x, y };
      turned = false;
    }
  }, true);
  // 사파리는 단추를 눌러도 초점을 주지 않는다. 초점이 없으면 다시 그릴 때 보던 자리를 잃는다
  result.addEventListener('click', event => event.target.closest('button')?.focus({ preventScroll: true }), true);
  addEventListener('beforeunload', (event) => { // 사람마다 적은 시간이 사라지기 전에 한 번 묻는다
    Object.values(typed).some(Boolean) && event.preventDefault();
  });

  const say = (text, bad = false) => {
    said.replaceChildren(...[text].flat());
    said.classList.toggle('bad', bad);
  };
  const pickFile = () => {
    input.value = '';
    input.click();
  };
  const remember = (change) => {
    if (!one?.sample) {
      kept = { ...kept, ...change };
      save(kept);
    }
  };
  const isName = text => packs.some(pack => pack.people.some(x => flat(x.name) === flat(text)));

  // ---- 지금 고른 것으로 셈한다. 표를 읽는 일은 파일이나 칸의 뜻이 바뀌었을 때만 한다
  let was;
  function read() {
    const all = { ...kept.kinds, ...kinds };
    const key = JSON.stringify([one.id, all]);
    if (was !== key) {
      packs = packsOf(one.sheets, { file: one.text === undefined ? one.name : '', today: today(), kinds: all });
      was = key;
    }
  }
  function work() {
    read();
    const pack = packs.find(x => x.id === picked?.id) ?? packs[0];
    if (!pack) {
      return { pack: undefined, people: [], ready: [], list: [] };
    }
    if (picked?.id !== pack.id) {
      picked = { id: pack.id, sure: false };
      fresh(pack);
    }
    const { people } = pack;
    const list = itemsOf(people, { items: { ...kept.items, ...items }, typed });
    const paper = {
      month: head.month ?? pack.month,
      kind: pack.bonus ? '상여' : '',
      payday: head.payday ?? pack.payday,
      firm: head.firm ?? (pack.sure ? pack.firm || kept.firm : kept.firm || pack.firm),
      note: head.note ?? '',
      foot: true,
      example: Boolean(one.sample),
    };
    const twins = twinsOf(people);
    const same = new Set(unclear(people, marks));
    const rivals = picked.sure ? [] : rivalsOf(packs, pack);
    const clash = head.month === undefined ? pack.clash : undefined;
    const stops = [rivals.length && 'rivals', clash && 'clash', pack.asks.length && 'asks'].filter(Boolean);
    const able = x => !left.has(x.i) && (x.state !== 'off' || forced.has(x.i)) && !same.has(x);
    at = Math.min(at, people.length - 1);
    return { pack, people, list, paper, twins, same, rivals, clash, stops, able, odd: pack.unit !== undefined && !exact, ready: people.filter(able), slip: x => slipOf(x, paper, list, marks), call: x => callOf(x, twins, marks) };
  }
  // 다른 달을 고르면 사람마다 적은 것은 비운다
  function fresh(pack) {
    [typed, marks, forced, given, at] = [{}, {}, new Set(), new Map(), 0];
    left = new Set(pack.people.filter(x => x.hidden).map(x => x.i));
    at = Math.max(0, pack.people.findIndex(x => !left.has(x.i)));
  }

  // ---- 맨 위: 몇 명을 읽었고 합계가 맞는지
  const sumOf = (people, key) => people.filter(x => !x.hidden).reduce((sum, x) => sum + (x.listed[key] ?? x.made[key]), 0);
  const about = ({ pack, people }) => {
    const roles = pack.tables.flatMap(({ table, proof }) => table.columns.map((x, i) => ({ ...proof.roles[i], text: nameItem(x), unknown: x.unknown, own: proof.roles[i].key, used: proof.rows.some(row => row[i]) })));
    const moved = roles.filter(x => x.used && !x.fixed && (x.unknown || x.moved) && ['earn', 'cut'].includes(x.role) && x.text);
    const lumps = Array.from(new Set(roles.filter(x => x.used && x.role === 'cut' && (x.own === 'four' || /^(?:세금|제세금?|제세공과금|소득세등)$/.test(flat(x.text)))).map(x => x.text)));
    const hidden = people.filter(x => x.hidden);
    const near = people.filter(x => x.state === 'near');
    return [
      pack.total && h(pack.total.ok ? 'li' : 'li.s-bad', totalText(pack.total)),
      !pack.total && people.every(x => x.state === 'bare') && h('li', '합계 칸이 없는 대장이라 항목을 더해 합계를 적었습니다. 맞춰 볼 것이 없으니, 통장으로 보낸 돈과 같은지 한 분 것을 견주어 보세요.'),
      moved.length > 0 && !pack.asks.length && h('li', movedText(moved), button('button.s-link', '읽은 칸 보기', () => {
        open = true;
        draw({ to: 'cols' });
      }, { 'data-key': 'tocols' })),
      lumps.length > 0 && h('li.s-bad', lumpText(lumps)),
      pack.swapped && h('li.s-bad', '장기요양보험이 건강보험보다 많게 적힌 분이 많습니다. 두 칸이 바뀌지 않았는지 대장을 보아 주세요.'),
      near.length > 0 && h('li', `${listing(near.map(x => x.name), n => `${n}명`, 3)}: 항목을 더한 값과 합계가 1~3원 다릅니다. 끝수 때문이라서 대장에 적힌 합계를 그대로 적었습니다.`),
      pack.loose.length > 0 && h('li.s-bad', `이름 없이 금액만 적힌 줄이 있어 뺐습니다(${listing(pack.loose.map(x => `${comma(x.at + 1)}번째 줄 ${won(x.won)}`), n => `${n}줄`, 3)}). 직원의 것이면 대장에 이름을 적고 다시 넣어 주세요.`),
      hidden.length > 0 && h('li', `엑셀에서 숨긴 줄에 있어서 빼 둔 분: ${listing(hidden.map(x => x.name), n => `${n}명`)}. 아래에서 넣으실 수 있습니다.`),
      pack.empty.length > 0 && h('li', `금액이 없어서 뺀 이름: ${listing(pack.empty, n => `${n}명`)}`),
      pack.also && h('li', `일한 날과 시간은 ‘${cut(pack.also)}’ 시트에서 가져왔습니다.`),
    ].filter(Boolean);
  };
  const packName = ({ month, sheet, bonus, people }) => [monthText(month) || '달 모름', bonus && '상여', sheet && `‘${cut(sheet, 16)}’ 시트`, `${comma(people.length)}명`].filter(Boolean).join(' · ');
  function choose(id) {
    picked = { id, sure: true };
    fresh(packs.find(x => x.id === id));
    head = { firm: head.firm, note: head.note };
    draw();
  }
  function packList({ id }) {
    return packs.length > 1 && h('label.s-sheet', h('span', '읽은 것'), h('select', { 'data-key': 'pack', 'onchange': event => choose(event.target.value) }, ...packs.map(x => option(x.id, packName(x), id))));
  }
  function topPart(view) {
    const { pack, people } = view;
    const seen = people.filter(x => !x.hidden);
    const lines = about(view);
    return [
      h('h2', { tabIndex: -1 }, title(pack, seen.length)),
      h('p.v-text', '직원 수와 같은지 먼저 보아 주세요.'),
      h('dl.w-sums', ...[['지급액 계', 'gross'], ['공제액 계', 'cuts'], ['실지급액', 'net']].map(([words, key]) => h('div', h('dt', words), h('dd', won(sumOf(people, key)))))),
      lines.length > 0 && h('ul.s-plain', ...lines),
      packList(pack),
    ];
  }
  // 천 원 단위로 적은 대장으로는 명세서를 만들 수 없다
  function unitPart({ pack }) {
    const [{ name, listed, made }] = pack.people;
    return [
      h('h2', { tabIndex: -1 }, pack.unit ? `금액이 ${pack.unit} 단위로 적혀 있습니다` : '금액이 원 단위가 맞나요?'),
      h('p.v-text', `${pack.unit ? '' : `${name} 님의 한 달 급여가 ${won(listed.net ?? made.net)}으로 적혀 있습니다. 천 원 단위로 적으신 것 같습니다. `}명세서에는 원까지 적어야 하니, 원까지 적은 급여대장을 넣어 주세요.`),
      !pack.unit && button('button.s-link', '원 단위가 맞습니다', () => {
        exact = true;
        draw();
      }, { 'data-key': 'exact' }),
      packList(pack),
    ].filter(Boolean);
  }

  // ---- 답해 주셔야 만들 수 있는 것
  const pickButton = (words, more, key, go) => button('button.s-pick', [h('b', words), more && h('span', more)], () => {
    go();
    draw();
  }, { 'data-key': key });
  const ask = (legend, text, ...kids) => h('fieldset.s-ask', h('legend', legend), h('p', text), ...kids);
  function setKind(name, change) {
    kinds = { ...kinds, [name]: { ...kinds[name], ...change } };
    !isName(name.split('|')[1]) && remember({ kinds: { ...kept.kinds, [name]: kinds[name] } });
  }
  function columnAsk({ name, text, what, role, some, count }) {
    const who = `${some.map(x => `${x.name} ${won(x.won)}`).join(', ')}${count > some.length ? ` 등 ${comma(count)}명` : ''}`;
    if (what === 'name') {
      const box = h('input.s-text', { 'type': 'text', 'autocomplete': 'off', 'maxLength': 20, 'placeholder': '예: 위험수당', 'aria-label': '항목 이름', 'data-key': `name${name}` });
      return ask('제목이 비어 있는 칸은 무슨 돈인가요?', `${who}이 ${role === 'cut' ? '공제' : '지급'} 항목에 들어 있는데 무슨 돈인지 적혀 있지 않습니다. 명세서에 적을 이름을 적어 주세요.`, h('form.w-name', {
        onsubmit: (event) => {
          event.preventDefault();
          if (box.value.trim()) {
            setKind(name, { called: box.value.trim() });
            draw();
          }
        },
      }, box, h('button.btn.line', { type: 'submit' }, '이 이름으로 적기')));
    }
    const set = (kind, key) => () => setKind(name, { kind, key });
    return ask(`${text ? `‘${cut(text)}’ 칸은` : '제목이 비어 있는 칸은'} 더 준 돈인가요, 뺀 돈인가요?`, `${who}이 적혀 있는데, 합계와 맞춰 보아도 어느 쪽인지 알 수 없습니다.`, h('div', pickButton('더 준 돈', '지급 항목으로 적습니다', `earn${name}`, set('earn', 'other')), pickButton('뺀 돈', '공제 항목으로 적습니다', `cut${name}`, set('cut', 'other')), pickButton('명세서에 넣지 않기', '', `skip${name}`, set('skip', ''))));
  }
  function asksPart({ pack, people, rivals, clash }) {
    const same = unclear(people, {});
    const some = [
      rivals.length > 0 && ask('어느 것으로 만들까요?', '같은 달을 적은 시트가 더 있습니다. 마지막으로 고친 것을 골라 주세요.', h('div', ...[pack, ...rivals].map(x => pickButton(`‘${cut(x.sheet)}’ 시트`, `${comma(x.people.length)}명, 실지급액 ${won(sumOf(x.people, 'net'))}`, `rival${x.id}`, () => {
        picked = { id: x.id, sure: true };
        fresh(x);
      })))),
      clash && ask('몇 월분인가요?', `표에는 ${monthText(pack.month)}, 시트 이름에는 ${monthText(clash)}이라고 적혀 있습니다.`, h('div', ...[pack.month, clash].map(month => pickButton(`${monthText(month)}분`, '', `month${month}`, () => {
        head.month = month;
      })))),
      ...pack.asks.map(columnAsk),
      same.length > 0 && ask('이름이 같은 분이 있습니다', '다른 분이면 명세서에 적을 사번이나 생년월일처럼 구별할 말을 적어 주세요. 한 분의 것을 두 줄로 나누어 적으셨으면 대장에서 한 줄로 합친 다음 다시 넣어 주세요. 적기 전에는 이분들 것은 만들지 않습니다.', h('div.w-same', ...same.map(x => h('label', h('span', `${x.name} (실지급액 ${won(x.listed.net ?? x.made.net)})`), h('input.s-text', {
        'type': 'text',
        'autocomplete': 'off',
        'maxLength': 20,
        'value': marks[x.i] ?? '',
        'data-key': `mark${x.i}`,
        'oninput': (event) => {
          marks = { ...marks, [x.i]: event.target.value.trim() };
          later({ skip: ['asks', 'heads', 'ways'] });
        },
      }))))),
    ].filter(Boolean);
    return some.length ? [h('div.s-asks', h('h3', '먼저 알려 주세요'), ...some)] : [];
  }

  // ---- 명세서에 적을 회사 이름과 날짜
  const months = (month) => { // 다음 달부터 한 해 남짓 앞까지
    const [y, m] = today().split('-').map(Number);
    const list = Array.from({ length: 15 }, (_, i) => new Date(Date.UTC(y, m - i, 1)).toISOString().slice(0, 7));
    return month && !list.includes(month) ? [month, ...list] : list;
  };
  function headsPart({ paper }) {
    const box = (words, el, look = '') => h(`label${look}`, words, el);
    const text = (key, more) => h('input.s-text', {
      'type': 'text',
      'autocomplete': 'off',
      'value': paper[key],
      'maxLength': 120,
      'data-key': key,
      ...more,
      'oninput': (event) => {
        head[key] = event.target.value.trim();
        later({ skip: ['heads'] });
      },
      'onchange': () => key === 'firm' && remember({ firm: head.firm }),
    });
    return [
      h('h3', '명세서에 적을 것'),
      h('div.s-boxes.w-heads',
        box('회사 이름', text('firm')),
        box('급여를 준 날', h('input.s-text', {
          'type': 'date',
          'value': paper.payday,
          'data-key': 'payday',
          'oninput': (event) => {
            head.payday = event.target.value;
            later({ skip: ['heads'] });
          },
        })),
        box('몇 월분', h('select.s-text', {
          'data-key': 'month',
          'onchange': (event) => {
            head.month = event.target.value;
            draw();
          },
        }, option('', '고르세요', paper.month || ''), ...months(paper.month).map(x => option(x, monthText(x), paper.month)))),
        box('명세서 아래에 적을 말(없어도 됩니다)', text('note', { placeholder: '예: 궁금한 것은 사무실로 물어보세요' }), '.w-long')),
    ];
  }

  // ---- 계산방법
  function setItem(label, change) {
    items = { ...items, [label]: { ...kept.items[label], ...items[label], ...change } };
    !isName(label) && remember({ items: { ...kept.items, [label]: items[label] } });
  }
  const rows = new Map(); // '항목|사람' → 셈한 것을 적는 자리
  function tally({ rows: some, lacks, unit }) {
    const n = some.filter(x => x.guess).length;
    return `${!some.length ? '이 항목의 금액이 적힌 분이 없습니다.' : lacks ? `${comma(some.length)}명 가운데 ${comma(lacks)}명 것이 비어 있습니다.` : `${comma(some.length)}명 것을 모두 적었습니다.`}${n ? ` ${comma(n)}명 것은 금액을 시급으로 나누어 ${unit === '일' ? '며칠인지' : '몇 시간인지'} 적어 두었습니다. 맞는지 보아 주세요.` : ''}`;
  }
  const made = ({ way, n }) => way || (n ? '곱하는 값을 골라 주세요' : '');
  function itemBox(item) {
    const { label, how, by, unit, text, rows: some } = item;
    const key = kind => `${kind}|${label}`;
    const turn = (words, to, k = 'how') => button('button.s-link', words, () => {
      setItem(label, to);
      draw();
    }, { 'data-key': key(k) });
    const count = h('p.v-small', { role: 'status' }, tally(item));
    rows.set(label, count);
    if (how === 'auto') {
      return h('li.w-item', h('h4', label), h('p', `대장에 적힌 숫자를 곱하니 금액이 맞아서 ${comma(some.length)}명 것을 채웠습니다. ${some[0].person.name} 님은 ${some[0].way}입니다.`), turn('다르게 적기', { how: 'hours' }));
    }
    const cell = (x) => {
      const id = `${label}|${x.person.i}|${how === 'text' ? 'text' : 'n'}`;
      const spot = h('td', { role: 'cell' }, how === 'text' ? '' : made(x));
      rows.set(id, spot);
      const box = h('input.s-text', {
        'type': 'text',
        'autocomplete': 'off',
        'maxLength': 80,
        'inputmode': how === 'text' ? 'text' : 'decimal',
        'data-key': id,
        'aria-label': `${x.person.name} ${label} ${how === 'text' ? '계산방법' : unit}`,
        'value': how === 'text' ? typed[id] ?? '' : String(x.n ?? ''),
        'placeholder': how === 'text' ? text : '',
        'oninput': (event) => {
          typed = { ...typed, [id]: how === 'text' ? event.target.value.trim() || undefined : toNumber(event.target.value) ?? null };
          later({ skip: ['ways'] });
        },
      });
      return h('tr', { role: 'row' }, h('th', { scope: 'row', role: 'rowheader' }, x.person.name, h('small', won(x.won))), h('td', { role: 'cell' }, box), how !== 'text' && spot);
    };
    // 휴대폰에서는 줄을 접어서 보여 준다. 화면을 읽어 주는 프로그램에는 그대로 표로 들리게 role 을 적는다
    const table = h('table.w-table', { role: 'table' }, h('thead', { role: 'rowgroup' }, h('tr', { role: 'row' }, ...['이름', how === 'text' ? '계산방법' : unit === '일' ? '며칠' : '몇 시간', ...(how === 'text' ? [] : ['명세서에 적힐 말'])].map(x => h('th', { scope: 'col', role: 'columnheader' }, x)))), h('tbody', { role: 'rowgroup' }, ...some.map(cell)));
    return h(`li.w-item${how === 'text' ? '' : '.w-count'}`, h('h4', label),
      how === 'text'
        ? h('label.w-all', h('span', '모두에게 같은 계산방법'), h('input.s-text', {
          'type': 'text',
          'autocomplete': 'off',
          'maxLength': 80,
          'value': text,
          'placeholder': '예: 판매 금액의 3%',
          'data-key': key('text'),
          'oninput': (event) => {
            setItem(label, { how: 'text', text: event.target.value.trim() });
            later({ skip: ['ways'] });
          },
        }))
        : h('div.w-by', h('label', h('span', '곱하는 값'), h('select', {
          'data-key': key('by'),
          'onchange': (event) => {
            setItem(label, { how: 'hours', by: Number(event.target.value) || undefined });
            draw();
          },
        }, option('', '고르세요', by === undefined ? '' : undefined), ...[1.5, 2, 1, 0.5, 2.5].map(x => option(String(x), x === 1 ? '곱하지 않음' : `× ${x}`, by === undefined ? undefined : String(by))))), h('label', h('span', '세는 것'), h('select', {
          'data-key': key('unit'),
          'onchange': (event) => {
            setItem(label, { how: 'hours', unit: event.target.value });
            draw();
          },
        }, ...['시간', '일'].map(x => option(x, x === '일' ? '날' : x, unit))))),
      count,
      some.length > 0 && (some.length > 12 ? h('details.s-more', { 'data-key': key('more') }, h('summary', `한 분씩 적기 (${comma(some.length)}명)`), table) : table),
      turn(how === 'text' ? '시간이나 날수로 적기' : '글로 적기', { how: how === 'text' ? 'hours' : 'text' }));
  }
  function waysPart({ list: all }) {
    rows.clear();
    const list = all.filter(x => x.label); // 이름을 물어보고 있는 칸은 아직 고를 수 없다
    if (!list.length) {
      return [];
    }
    const some = list.filter(x => x.varies);
    return [
      h('h3', '달라지는 금액의 계산방법'),
      h('p.v-text', '일한 날이나 시간에 따라 달라지는 항목을 눌러 두세요. 그 항목은 어떻게 셈했는지 명세서에 적습니다. 달마다 같은 금액이면 적지 않아도 됩니다.'),
      h('div.w-chips', { 'role': 'group', 'aria-label': '달라지는 항목' }, ...list.map(({ label, varies }) => button('button.w-chip', label, () => {
        setItem(label, { varies: !varies });
        draw();
      }, { 'aria-pressed': String(varies), 'data-key': `chip${label}` }))),
      some.length > 0 && h('ul.w-items', ...some.map(itemBox)),
      some.some(x => x.how === 'hours' && !['base', 'weekly', 'annual'].includes(x.key)) && h('p.v-small', '연장, 야간, 휴일 수당에 얼마를 곱하는지는 가게마다 정하신 대로 고르세요. 직원이 4명 이하인 곳은 더 얹는 규칙이 적용되지 않습니다. 헷갈리면 고용노동부 1350에 물어보실 수 있습니다.'),
    ];
  }
  // 적는 동안에는 칸을 다시 만들지 않고 셈한 말만 바꾼다
  function freshWays({ list }) {
    list.filter(x => x.varies && x.how !== 'auto').forEach((item) => {
      rows.get(item.label)?.replaceChildren(tally(item));
      item.how !== 'text' && item.rows.forEach(x => rows.get(`${item.label}|${x.person.i}|n`)?.replaceChildren(made(x)));
    });
  }

  // ---- 한 분의 명세서. 그림을 보여 주고 보낸다. 그림은 다 그려질 때까지 앞의 것을 그대로 둔다
  const sheet = h('div.w-paper');
  const big = button('button.s-link', '크게 보기', () => zoom(), { 'data-key': 'big' });
  function zoom() {
    big.textContent = sheet.classList.toggle('w-big') ? '작게 보기' : '크게 보기';
  }
  sheet.addEventListener('click', event => event.target.closest('img') && zoom());
  const acts = h('div');
  const hint = h('p.v-say', { role: 'status' });
  let [key, files, urls, timer] = ['', undefined, [], 0];
  const person = () => now.people[at];
  function told(answer, x) {
    hint.textContent = TOLD[answer] ?? '';
    if (answer === 'hold') {
      Promise.all(files.png.map(asUrl)).then(list => sheet.querySelectorAll('img').forEach((img, i) => (img.src = list[i])));
      return;
    }
    if (answer && answer !== 'closed') {
      given.set(x.i, answer === 'sent' ? '보냄' : '받음');
      draw({ skip: ['heads', 'ways'], still: true });
    }
  }
  function actsOf({ stops, same, able, ready }) {
    const x = person();
    if (stops.length) {
      return [h('p.s-bad', '위의 ‘먼저 알려 주세요’에 답해 주시면 보내실 수 있습니다.')];
    }
    if (!able(x)) {
      return [h('p.s-bad', same.has(x) ? '이름이 같은 분이 있습니다. 위에 구별할 말을 적어 주시면 만듭니다.' : left.has(x.i) ? '뺀 분입니다.' : `숫자가 서로 맞지 않아서 멈추어 두었습니다. ${offText(x)}`),
        !same.has(x) && h('div.go', button('button.btn.line', left.has(x.i) ? '이분도 넣기' : '항목을 더한 값으로 만들기', () => {
          left.has(x.i) ? left.delete(x.i) : forced.add(x.i);
          draw();
        }, { 'data-key': 'force' }))];
    }
    const share = files && canShare([files.pdf]);
    const act = (look, words, how, list, k) => button(look, words, async () => files && told(await how(list()), x), { 'disabled': !files, 'data-key': k });
    const next = ready.find(y => y.i > x.i && !given.has(y.i)) ?? ready.find(y => !given.has(y.i) && y !== x);
    return [
      h('div.go',
        share && act('button.btn', `${x.name} 님 것 보내기`, send, () => [files.pdf], 'send'),
        act(share ? 'button.btn.line' : 'button.btn', share ? '저장하기' : `${x.name} 님 것만 PDF로 받기`, keep, () => [files.pdf], 'keep'),
        act('button.btn.line', '그림으로', share ? send : keep, () => files.png, 'picture')),
      given.has(x.i) && next && h('div.go', button('button.btn.line', `다음: ${next.name} 님`, () => {
        at = next.i;
        hint.textContent = '';
        draw({ skip: ['heads', 'ways'], to: 'step' });
      }, { 'data-key': 'next' })),
    ];
  }
  function drawActs() {
    acts.replaceChildren(...actsOf(now).filter(Boolean));
  }
  async function paint(slip, x) {
    const mine = key;
    try {
      const { pngs, pdf } = await oneOf(slip);
      if (mine !== key) {
        return;
      }
      const name = titleOf(now.paper);
      files = { pdf: fileOf(pdf, name, now.call(x)), png: picturesOf(pngs, name, now.call(x)) };
      urls.forEach(url => URL.revokeObjectURL(url));
      urls = files.png.map(file => URL.createObjectURL(file));
      sheet.replaceChildren(...urls.map((src, i) => h('img', { src, alt: `${x.name} 님의 ${name}${i ? ` ${i + 1}쪽` : ''}. 지급액 계 ${won(slip.gross)}, 공제액 계 ${won(slip.cuts)}, 실지급액 ${won(slip.net)}` })));
      sheet.classList.remove('w-old');
      drawActs();
    }
    catch {
      if (mine === key) {
        key = '';
        sheet.classList.remove('w-old');
        sheet.replaceChildren(h('p', '명세서를 그리지 못했습니다. 다른 창을 닫고 ', button('button.s-link', '다시 그리기', () => draw())));
      }
    }
  }
  function stale() { // 바뀐 것이 아직 그림에 없다. 옛 것을 보내지 않게 막는다
    [key, files] = ['', undefined];
    clearTimeout(timer);
    sheet.classList.add('w-old');
    acts.querySelectorAll('button').forEach(x => (x.disabled = true));
  }
  function show() {
    const x = person();
    const slip = now.slip(x);
    const next = JSON.stringify([slip, now.call(x)]);
    if (next !== key) {
      stale();
      key = next;
      sheet.childElementCount || sheet.replaceChildren(h('p', '명세서를 그리고 있습니다'));
      timer = setTimeout(() => paint(slip, x), 0);
    }
    drawActs();
  }
  function step(n) { // 이 단추는 같은 자리에서 잇달아 누른다
    at = (at + n + now.people.length) % now.people.length;
    hint.textContent = '';
    draw({ skip: ['heads', 'ways'], still: true });
  }
  const seen = h('div');
  function viewPart(view) {
    const { people, paper, list } = view;
    const x = person();
    const lacks = lacksOf(x, paper, list);
    seen.replaceChildren(...[
      h('h3', '직원에게 줄 명세서'),
      people.length > 1 && h('div.w-step', button('button', '‹', () => step(-1), { 'aria-label': '앞 분', 'data-key': 'before' }), h('select', {
        'aria-label': '누구의 명세서',
        'data-key': 'step',
        'onchange': (event) => {
          at = Number(event.target.value);
          hint.textContent = '';
          draw({ skip: ['heads', 'ways'] });
        },
      }, ...people.map(y => option(String(y.i), `${view.call(y)}${given.has(y.i) ? ` (${given.get(y.i)})` : ''}`, String(at)))), button('button', '›', () => step(1), { 'aria-label': '다음 분', 'data-key': 'after' })),
      lacks.length > 0 && h('p.w-lack', `비어 있는 것: ${lacks.join(', ')}`),
    ].filter(Boolean));
    show();
    return [seen, sheet, big, acts, hint];
  }

  // ---- 누구 것을 만들지
  function peoplePart({ people, same, able, call, ready }) {
    if (people.length < 2) {
      return [];
    }
    const list = wide ? people : people.slice(0, FEW);
    const line = (x) => {
      const why = same.has(x) ? '이름이 같은 분이 있음' : x.state === 'off' && !forced.has(x.i) ? '숫자가 맞지 않음' : x.state === 'off' ? '항목을 더한 값으로' : '';
      return h('li', h('label', h('input', {
        'type': 'checkbox',
        'checked': able(x),
        'disabled': same.has(x),
        'data-key': `who${x.i}`,
        'onchange': (event) => {
          if (event.target.checked) {
            left.delete(x.i);
            x.state === 'off' && forced.add(x.i);
          }
          else {
            left.add(x.i);
          }
          draw({ skip: ['heads', 'ways'] });
        },
      }), h('span', call(x), h('small', x.dept)), h('b', won(able(x) && x.state !== 'off' ? x.listed.net ?? x.made.net : x.state === 'off' && forced.has(x.i) ? x.made.net : x.listed.net ?? x.made.net))),
      button('button.s-link', '보기', () => {
        at = x.i;
        hint.textContent = '';
        draw({ skip: ['heads', 'ways'], to: 'step' });
      }, { 'aria-label': `${call(x)} 명세서 보기`, 'data-key': `see${x.i}` }),
      (why || given.has(x.i)) && h('small', why && h('span.s-bad', why), why && given.has(x.i) && ' · ', given.has(x.i) && h('span.w-given', given.get(x.i))));
    };
    return [
      h('h3', `만들 분 ${comma(ready.length)}명`),
      h('p.v-small', '사장님 자신이나 프리랜서처럼 명세서를 주지 않는 분은 눌러서 빼세요.'),
      h('ul.w-people', ...list.map(line)),
      people.length > list.length && button('button.s-link', `${comma(people.length - list.length)}명 더 보기`, () => {
        wide = true;
        draw({ skip: ['heads', 'ways'] });
      }, { 'data-key': 'wide' }),
    ];
  }

  // ---- 한꺼번에 받기
  const spot = h('div.s-spot');
  let making; // 만들고 있는 것
  async function all(how) {
    const mine = making = {};
    const { ready, slip, call, paper } = now;
    const word = h('p.v-say', { role: 'status' }, '만들고 있습니다');
    const stop = button('button.s-link', '그만두기', () => {
      making = undefined;
      spot.replaceChildren();
    });
    spot.replaceChildren(word, stop);
    const isOff = () => making !== mine;
    try {
      const file = await allOf(ready.map(slip), {
        how,
        calls: ready.map(call),
        title: titleOf(paper),
        isOff,
        tell: (n, count) => {
          word.textContent = `${comma(count)}쪽 가운데 ${comma(n)}쪽째 만들고 있습니다`;
        },
      });
      if (isOff()) {
        return;
      }
      spot.replaceChildren(h('p.v-small.s-made', file.name), ...take(file, !byTouch()).filter(Boolean));
      ready.forEach(x => given.has(x.i) || given.set(x.i, '받음'));
      draw({ skip: ['heads', 'ways', 'get'], still: true });
    }
    catch {
      isOff() || spot.replaceChildren(h('p.v-say.s-bad', { role: 'status' }, '만들지 못했습니다. 다른 창을 닫고 다시 해 보세요.'));
    }
  }
  function getPart({ ready, stops, list, paper }) {
    if (ready.length < 2 || stops.length) {
      return [];
    }
    const touch = byTouch();
    const each = button(`button.btn${touch ? '.line' : ''}`, '한 분에 파일 하나씩 받기', () => all('each'), { 'data-key': 'each' });
    const join = button('button.btn.line', '인쇄할 파일 하나로 받기', () => all(two ? 'two' : 'join'), { 'data-key': 'join' });
    const lacks = Array.from(new Set(ready.flatMap(x => lacksOf(x, paper, list))));
    return [
      h('h3', `${comma(ready.length)}명 것을 한꺼번에 받기`),
      lacks.length > 0 && h('p.s-bad', `아직 비어 있는 것이 있습니다: ${listing(lacks, n => `${n}가지`)}`),
      h('div.go', ...(touch ? [join, each] : [each, join])),
      spot,
      h('label.s-one', h('input', {
        'type': 'checkbox',
        'checked': two,
        'data-key': 'two',
        'onchange': (event) => {
          two = event.target.checked;
        },
      }), h('span', '인쇄할 파일은 종이 한 장에 두 분씩 담기(잘라서 나눠 줄 때)')),
      h('p.v-small', '‘한 분에 파일 하나씩’은 압축 파일(.zip) 안에 사람마다 PDF가 따로 들어 있습니다. 인쇄할 파일에는 모든 분의 급여가 함께 들어 있으니 직원에게 보내지 마세요.'),
    ];
  }

  // ---- 넣은 파일과 읽은 칸
  function columnsPart({ pack }) {
    return pack.tables.flatMap(({ table, proof, names }) => {
      const { roles, g, d, n, rows: all } = proof;
      const used = table.columns.map((x, i) => i).filter(i => i !== table.name && (all.some(row => row[i]) || roles[i].role === 'who') && !['name', 'rrn', 'month', 'payday', 'join', 'leave', 'type'].includes(roles[i].key));
      const value = (i) => {
        const { role, key: what } = roles[i];
        return role === 'part' ? 'skip' : { [g]: 'sum.earn', [d]: 'sum.cut', [n]: 'sum.net' }[i] ?? (['work', 'rate', 'who'].includes(role) ? (MEANINGS.some(([x]) => x === `${role}.${what}`) ? `${role}.${what}` : role === 'work' ? 'work.hours' : 'skip') : role);
      };
      const set = (i, to) => {
        const [kind, what] = to.split('.');
        const old = labelOf(table.columns[i].text);
        setKind(names[i], { kind, key: what ?? (old?.kind === kind ? old.key : ['earn', 'cut'].includes(kind) ? 'other' : '') });
        draw();
      };
      const line = (i) => {
        const x = table.columns[i];
        const example = table.people.map(y => y.cells[i]).find(y => y !== '' && y !== undefined) ?? '';
        const group = x.groups.length && flat(nameItem(x)) !== flat(x.groups[x.groups.length - 1]) ? x.groups[x.groups.length - 1] : '';
        return h('tr', h('th', { scope: 'row' }, nameItem(x) || '(제목 없음)', group && h('small', cut(String(group)))), h('td', h('select', { 'aria-label': `${nameItem(x)} 칸의 뜻`, 'data-key': `col${names[i]}`, 'onchange': event => set(i, event.target.value) }, ...MEANINGS.map(([k, words]) => option(k, words, value(i))))), h('td', cut(typeof example === 'number' ? comma(example) : String(example), 24)));
      };
      return used.length ? [h('table.s-table', h('thead', h('tr', ...['대장의 칸', '읽은 뜻', '첫 분의 값'].map(x => h('th', { scope: 'col' }, x)))), h('tbody', ...used.map(line)))] : [];
    });
  }
  function filePart(view) {
    return [
      h('h3', '넣은 파일'),
      h('ul.s-files', h('li', h('div.s-row', h('b.s-name', short(one.name)),
        view.pack && !view.odd && button('button.s-link', open ? '칸 접기' : '읽은 칸 보기', () => {
          open = !open;
          draw();
        }, { 'aria-expanded': String(open), 'data-key': 'cols' }),
        one.text !== undefined && button('button.s-link', '붙여 넣은 표 고치기', () => pasting(one.text), { 'data-key': 'again' }),
        button('button.s-link', '다른 급여대장 넣기', pickFile, { 'data-key': 'other' })),
      one.info?.locked && h('p.v-small', '비밀번호를 풀고 읽었습니다.'),
      view.pack && !view.odd && open && h('div.s-fields', h('p.v-small', '대장의 칸을 무엇으로 읽었는지입니다. 틀린 것만 바꿔 주세요. 바꾼 것은 다음 달에도 그대로 씁니다.'), ...columnsPart(view)))),
    ];
  }

  // ---- 맨 아래
  function footPart({ pack, people, list }) {
    const card = pack && $('fix')?.content.cloneNode(true);
    card && card.querySelector('a.btn').addEventListener('click', () => {
      try {
        sessionStorage.setItem(HANDED, monthly({ people: people.length, items: list.length, cuts: new Set(people.flatMap(x => x.cut.map(y => y.label))).size }));
      }
      catch {
        // 저장이 막힌 브라우저에서는 신청 칸이 빈 채로 열린다
      }
    });
    const has = JSON.stringify(kept) !== JSON.stringify(empty());
    return [
      h('div.go.s-end', button('button.btn.line', '화면 비우기', reset, { 'data-key': 'clear' })),
      h('p.v-small', '직원 이름과 금액, 일한 시간은 이 화면을 닫으면 사라집니다. 회사 이름과 항목, 칸마다 고르신 것만 다음 달에 다시 묻지 않게 이 브라우저에 남겨 둡니다.'),
      has && button('button.s-link', '남긴 것 지우기', () => {
        forget();
        kept = empty();
        [kinds, items, head] = [{}, {}, {}];
        draw({ to: 'clear' });
      }, { 'data-key': 'forget' }),
      card,
    ];
  }

  // ---- 그리기. 누르던 자리와 펴 둔 것은 그대로 둔다. skip: 다시 만들지 않을 부분(적고 있는 칸)
  let waiting; // 적는 것이 멈추기를 기다린다
  const PARTS = { top: topPart, asks: asksPart, heads: headsPart, ways: waysPart, view: viewPart, people: peoplePart, get: getPart, file: filePart, foot: footPart };
  const places = Object.fromEntries(Object.keys(PARTS).map(x => [x, h('div')]));
  const frame = h('div.wrap', places.top, places.asks, h('div.w-two', h('div', places.heads, places.ways), places.view), places.people, places.get, places.file, places.foot);
  const find = name => Array.from(result.querySelectorAll('[data-key]')).find(x => x.dataset.key === name);
  function draw({ skip = [], to, still = false } = {}) {
    clearTimeout(waiting);
    const active = document.activeElement?.closest?.('[data-key]');
    const name = active?.dataset.key;
    const top = active?.getBoundingClientRect().top;
    turned = turned || !still;
    now = work();
    const folded = new Set(Array.from(result.querySelectorAll('details[open][data-key]'), x => x.dataset.key));
    if (!now.pack || now.odd) {
      stale();
      result.replaceChildren(h('div.wrap', ...(now.odd ? unitPart(now) : lostPart()), ...filePart(now), ...footPart(now).filter(Boolean)));
      result.hidden = false;
      return;
    }
    frame.isConnected || result.replaceChildren(frame);
    Object.entries(PARTS).forEach(([x, make]) => skip.includes(x) || places[x].replaceChildren(...make(now).filter(Boolean)));
    skip.includes('ways') && freshWays(now);
    result.querySelectorAll('details[data-key]').forEach((x) => {
      x.open = x.open || folded.has(x.dataset.key);
    });
    result.hidden = false;
    const target = to ? find(to) : name && !active.isConnected ? find(name) : undefined;
    if (target) {
      target.focus({ preventScroll: true });
      to ? target.scrollIntoView?.({ block: 'center' }) : scrollBy({ top: target.getBoundingClientRect().top - top, behavior: 'instant' }); // 누른 것이 그 자리에 그대로 있게 한다
    }
  }
  function later(how) { // 적는 동안 기다렸다가 그린다
    stale();
    clearTimeout(waiting);
    waiting = setTimeout(() => draw(how), WAIT);
  }

  // ---- 읽지 못한 것
  function lostPart() {
    return [
      h('h2', { tabIndex: -1 }, '급여대장을 알아보지 못했습니다'),
      h('p.v-text', '이름과 기본급, 공제, 실지급액이 표로 적힌 엑셀이면 읽습니다. 이렇게 해 보세요.'),
      h('ul.s-plain', h('li', '이름이 적힌 칸의 제목이 ‘성명’이나 ‘이름’인지 보아 주세요.'), h('li', '기본급, 국민연금처럼 항목 이름이 적힌 줄이 표 위에 있어야 합니다.'), h('li', '여러 가지가 섞인 파일이면 급여대장이 든 시트만 따로 저장해서 넣어 주세요.')),
    ];
  }
  function lockedPart() {
    const box = h('input.s-text', { 'type': 'text', 'autocomplete': 'off', 'autocapitalize': 'off', 'spellcheck': false, 'aria-label': '비밀번호', 'data-key': 'word' });
    result.replaceChildren(h('div.wrap', h('h2', { tabIndex: -1 }, '비밀번호를 적어 주세요'), h('p.v-text', short(one.name)), h('form.s-lock', {
      onsubmit: async (event) => {
        event.preventDefault();
        if (box.value) {
          Object.assign(event.target.querySelector('button'), { disabled: true, textContent: '여는 중' });
          await readFile(one, box.value);
          after();
        }
      },
    }, h('label', h('span', one.info.shut === 'wrong' ? '비밀번호가 맞지 않습니다. 다시 적어 주세요.' : '파일을 열 때 쓰는 비밀번호입니다. 급여를 맡기신 곳에서 받은 파일이면 그곳에서 알려 준 것입니다. 이 화면 안에서만 쓰고 남기지 않습니다.'), box), h('button.btn', { type: 'submit' }, '열기'))));
    result.hidden = false;
    box.focus();
  }

  // ---- 파일을 읽는다
  let [turn, count] = [0, 0];
  async function readFile(file, password) {
    file.worker?.stop();
    const worker = hire(code, file.bytes, () => {}, { name: file.name, password });
    file.worker = worker;
    file.info = await worker.info.catch(error => ({ shut: error.message === 'big' ? 'big' : 'other' }));
    worker.stop(); // 읽은 다음에는 할 일이 없다
    file.sheets = file.info.sheets;
  }
  function clear() {
    turn += 1;
    one?.worker?.stop();
    making = undefined;
    [one, packs, was, picked, kinds, head, items, typed, marks] = [undefined, [], undefined, undefined, {}, {}, {}, {}, {}];
    [left, forced, given, at, two, open, wide, exact] = [new Set(), new Set(), new Map(), 0, false, false, false, false];
    stale();
    sheet.replaceChildren();
    spot.replaceChildren();
    hint.textContent = '';
    drop.classList.remove('busy');
  }
  function reset() {
    clear();
    turned = true;
    result.hidden = true;
    result.replaceChildren();
    say('');
    $('pick').focus();
  }
  function after() {
    drop.classList.remove('busy');
    if (isLocked(one)) {
      say('비밀번호가 걸린 파일입니다. 아래에 비밀번호를 적어 주세요.');
      lockedPart();
    }
    else if (one.info.shut) {
      say(`${short(one.name)}: ${closed(one.info.shut)}`, true);
      result.hidden = true;
      result.replaceChildren();
      return;
    }
    else {
      kept = one.sample ? empty() : load();
      draw({ still: true });
      say(now.odd ? '이 대장으로는 명세서를 만들 수 없습니다. 아래를 보아 주세요.' : now.pack ? '읽었습니다. 아래에 적었습니다.' : '급여대장을 알아보지 못했습니다. 아래를 보아 주세요.', !now.pack || now.odd);
      result.querySelector('h2').focus({ preventScroll: true });
    }
    result.style.scrollMarginTop = `${Math.max(0, document.querySelector('.top').offsetHeight - 76)}px`; // 좁은 화면에서는 위 띠가 두 줄이다
    result.scrollIntoView?.({ block: 'start' });
  }
  async function add({ name, load: get, password, sample = false }) {
    clear();
    const mine = turn;
    drop.classList.add('busy');
    say(['읽고 있습니다. ', button('button', '그만두기', reset)]);
    const got = await get().catch(() => undefined);
    if (mine !== turn) {
      return;
    }
    if (!got) {
      drop.classList.remove('busy');
      say(sample ? '본보기를 받지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.' : '파일을 읽지 못했습니다. 다시 골라 주세요.', true);
      return;
    }
    count += 1;
    const file = { id: count, name, bytes: new Uint8Array(got), sample };
    one = file;
    await readFile(file, password);
    mine === turn && after();
  }
  const chosen = list => list.length && add({ name: list[0].name, load: () => new Response(list[0]).arrayBuffer() });

  // ---- 표를 복사해 붙여 넣기
  function pasting(text = '') {
    const box = h('textarea.s-text.w-text', { 'rows': 8, 'spellcheck': false, 'autocomplete': 'off', 'aria-label': PASTED, 'data-key': 'pasted', 'value': text });
    const warn = h('p.v-say.s-bad', { role: 'status' });
    result.replaceChildren(h('div.wrap', h('h2', { tabIndex: -1 }, '표를 붙여 넣어 주세요'), h('p.v-text', '엑셀에서 급여대장의 제목 줄부터 합계 줄까지 끌어서 고르고 복사한 다음, 아래 칸에 붙여 넣으세요.'), h('form.w-paste', {
      onsubmit: (event) => {
        event.preventDefault();
        const made_ = rowsOf(box.value, 'bank');
        if (made_.rows.length < 2 || made_.rows[0].length < 2) {
          warn.textContent = '표로 보이지 않습니다. 엑셀에서 여러 칸을 함께 골라 복사해 주세요.';
          return;
        }
        clear();
        count += 1;
        one = { id: count, name: PASTED, text: box.value, info: {}, sheets: [{ ...made_, name: '', state: 'visible', hidden: [], merges: [] }] };
        after();
      },
    }, box, warn, h('div.go', h('button.btn', { type: 'submit' }, '이 표로 만들기')))));
    result.hidden = false;
    box.focus({ preventScroll: true });
    result.scrollIntoView?.({ block: 'start' });
  }

  input.addEventListener('change', () => chosen(input.files));
  $('pick').addEventListener('click', pickFile);
  $('paste').addEventListener('click', () => pasting());
  $('try').addEventListener('click', ({ target: { dataset } }) => {
    const [name, url] = JSON.parse(dataset.files)[0];
    add({ name, sample: true, load: () => fetch(url).then(x => (x.ok ? x.arrayBuffer() : undefined)) });
  });
  dropping(drop, (_, list) => chosen(list));
  drop.classList.add('ready');
}
