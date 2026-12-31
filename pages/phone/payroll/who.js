// 한 분의 한 달: 달력에서 결근이나 다른 시간을 고치고, 이달에만 있는 돈을 적는다. 위에 실수령액이 바로 나온다
import { korean } from '../core/day.js';
import { comma, read as readMoney } from '../core/money.js';
import { button, field, go, h, replace, textInput } from '../core/ui.js';
import { calendar, timeField } from '../../wage/calendar.js';
import { readTime, short, timeText } from '../../wage/month.js';
import { linesOf } from '../../wage/words.js';
import { LINES, MANY, MAX, at, edges, entryOf, isIn, join, reckon, takesOf } from './model.js';
import { DAYS, bigWon, called, doing, doneText, gone, link, moneyRow, monthNav, nameOf, redraw, screen, termsText, won } from './parts.js';
import { settleTip } from './settle.js';
import { unyeared } from './yearly.js';
import { paperName } from './slip.js';
import { editPerson, month, personOf, setMonth, store, write } from './state.js';

const LONG = 744 * 60; // 한 달은 744시간까지

// 이달에만 더 주거나 뺄 돈. 줄마다 무엇과 금액을 적는다
function extras(id, when, change) {
  const list = { more: [], less: [] };
  const names = { more: '더 줄 돈', less: '뺄 돈' };
  const box = h('div');
  const note = h('p.p-say.minus', { role: 'status' });
  const entry = entryOf(store.data, id, when);
  const amount = ({ won }) => readMoney(won) ?? 0;
  const isBad = one => !(Number.isInteger(amount(one)) && amount(one) >= 0 && amount(one) < 1e8);
  const shown = one => (isBad(one) || !one.won.trim() ? one.won : comma(amount(one)));
  const save = key => change({ [key]: list[key].map(one => ({ what: one.what.trim(), won: isBad(one) ? 0 : amount(one) })).filter(one => one.what || one.won) }); // 잘못 적은 금액은 0 으로 둔다

  const adders = Object.keys(list).map(key => [key, button('button', `＋ ${names[key]}`, () => {
    list[key].push({ what: '', won: '' });
    draw();
    box.children[(key === 'more' ? 0 : list.more.length) + list[key].length - 1].querySelector('input').focus();
  })]);

  function row(key, one) {
    const what = textInput(one.what, { 'maxLength': MAX.what, 'placeholder': key === 'more' ? '예: 명절 떡값' : '예: 미리 준 돈', 'aria-label': `${names[key]}: 무엇` });
    const money = textInput(shown(one), { 'inputmode': 'numeric', 'placeholder': '금액', 'aria-label': `${names[key]}: 금액` });
    what.addEventListener('input', () => {
      one.what = what.value;
      save(key);
    });
    money.addEventListener('focus', () => {
      money.value = money.value.replace(/,/g, '');
      money.select();
    });
    money.addEventListener('blur', () => (money.value = shown(one)));
    money.addEventListener('input', () => {
      one.won = money.value;
      note.textContent = isBad(one) ? '금액만 적으세요. 예: 50,000' : '';
      save(key);
    });
    return h('div.p-move', h('span', names[key]), h('div.in', what), button('button.p-drop', '빼기', () => {
      list[key].splice(list[key].indexOf(one), 1);
      note.textContent = '';
      save(key);
      draw();
    }, { 'aria-label': `${names[key]} ${one.what} 빼기` }), h('div.in', money, h('span.p-unit', '원')));
  }
  function draw() {
    box.replaceChildren(...Object.keys(list).flatMap(key => list[key].map(one => row(key, one))));
    adders.forEach(([key, el]) => (el.hidden = list[key].length >= MANY.extra));
  }
  Object.keys(list).forEach(key => (list[key] = entry[key].map(({ what, won }) => ({ what, won: won ? String(won) : '' }))));
  draw();
  return [box, note, h('div.known', adders.map(([, el]) => el)), h('p.p-hint', '깨진 그릇값처럼 마음대로 정한 돈은 급여에서 뺄 수 없습니다.')];
}

// 그달에는 없는 분. 처음 적어 넣은 달보다 앞이거나, 아직 안 왔거나, 이미 그만두었다
function away(one, when, move) {
  return screen(doing(called(one), `${nameOf(when)} 급여`), '',
    h('div.block', monthNav(when, move), h('p.p-none', `${nameOf(when)}에는 다니지 않은 것으로 되어 있습니다.`)),
    button('button.btn', `${nameOf(when)}에도 다녔습니다`, () => {
      editPerson(one.id, join(one, when));
      redraw();
    }),
    h('div.more', link('약속 고치기', termsText(at(one.terms, when)), () => go('person', { id: one.id }))));
}

export function who({ id }) {
  const one = personOf(id);
  if (!one) {
    return gone();
  }
  const when = month();
  const move = (next) => {
    setMonth(next);
    replace('who', { id });
  };
  if (!isIn(one, when)) {
    return away(one, when, move);
  }
  let often = 0; // 달력에 마지막으로 적은 시간
  let now;
  const count = but => reckon(store.data, personOf(id), when, but);
  const change = (values) => {
    write(id, when, values, 1);
    update();
  };
  const terms = at(one.terms, when);
  const entry = entryOf(store.data, id, when);
  now = count();

  // ---- 위의 금액
  const net = h('dd');
  const under = h('p.p-sofar');
  const notes = h('div', { role: 'status' });

  // ---- 달력이나 금액
  const body = h('tbody');
  const days = terms.way !== 'sum' && calendar({
    body,
    read: () => {
      const { marks, gives, first, last } = personOf(id);
      return { marks, gives, first, last, often, now };
    },
    write({ often: next = often, ...values }) {
      often = next;
      const { plan, clock, marks, own } = personOf(id);
      if ((plan || clock) && values.marks) { // 고친 것을 지워 정한 대로 돌려놓은 날은, 근무표나 출퇴근 기록에서 다시 가져와도 그대로 두게 적어 둔다
        values.own = { ...own, ...Object.fromEntries(Object.keys(marks).filter(day => !values.marks[day]).map(day => [day, true])) };
      }
      editPerson(id, 'first' in values || 'last' in values ? edges(personOf(id), values) : values, 1);
      update();
    },
    payIf: but => count(but).pay,
  });
  const table = h('table.cal', { 'aria-label': `${nameOf(when)} 달력` }, h('thead', h('tr', [...DAYS, '주휴'].map(x => h('th', { scope: 'col' }, x)))), body);
  const sum = terms.way === 'sum' && moneyRow('이달 급여', entry.sum || '', value => change({ sum: value }), { placeholder: '예: 1,200,000', hint: '떼기 전의 금액을 적으세요. 최저임금보다 적은지는 확인하지 못합니다.', ...(!entry.sum && { 'data-focus': '' }) });

  const input = h('input', { type: 'text', inputmode: 'decimal', enterkeyhint: 'done', autocomplete: 'off', placeholder: '없으면 비워 두세요', value: entry.night ? short(entry.night) : '' });
  const HINT = '밤 10시부터 아침 6시 사이에 일한 시간을 이달 것 모두 더해 적으세요.';
  const night = field('밤에 일한 시간', input, { side: h('span.p-unit', '시간'), hint: HINT });
  timeField(input, LONG);
  input.addEventListener('input', () => {
    const n = readTime(input.value, LONG);
    Number.isNaN(n) ? night.say('시간만 적으세요. 예: 12', true) : change({ night: n });
  });

  // ---- 고지서 금액으로 고치기
  const fixes = takesOf(terms.cut).map((key) => {
    const row = moneyRow({ care: '장기요양', local: '지방\u200B소득세' }[key] ?? LINES[key], key in entry.fix ? entry.fix[key] : '', (value, typed) => {
      const { [key]: _, ...rest } = entryOf(store.data, id, when).fix;
      change({ fix: typed ? { ...rest, [key]: value } : rest });
    });
    return { key, row };
  });

  const rows = h('table.p-sums');
  function update() {
    now = count();
    const { gross, out, sums } = now;
    const { sent, paid, night: dark } = entryOf(store.data, id, when);
    net.replaceChildren(...bigWon(now.net));
    under.replaceChildren(...[
      h('span', `떼기 전 ${won(gross)}`),
      out.boss > 0 && h('span', `사장님이 낼 보험료 ${won(out.boss)}`),
    ].filter(Boolean));
    const tip = settleTip(personOf(id), when);
    notes.replaceChildren(...[
      sent && h('p.small', `${doneText('명세서', sent)}. ${sent.won === now.net ? '' : `그 뒤에 금액이 달라졌습니다(그때 ${won(sent.won)}). 다시 보내세요.`}`),
      paid && h('p.small', `${korean(paid.at)}에 이체함. ${paid.won === now.net ? '' : `그 뒤에 금액이 달라졌습니다(그때 ${won(paid.won)}).`}`),
      now.net < 0 && h('p.notice', '뺄 돈이 급여보다 많습니다.'),
      ...personOf(id).last.startsWith(when)
        ? [
            h('p.small', `${korean(personOf(id).last)}까지 나옵니다. `, button('button', '퇴직금과 그만둘 때 할 일', () => go('quit', { id }))),
            now.settle && h('p.small', now.settle.sum ? `연말정산으로 ${now.settle.sum > 0 ? '더 뗄' : '돌려줄'} 세금 ${won(Math.abs(now.settle.sum))}을 넣었습니다. ` : '연말정산을 했습니다. 돌려주거나 더 뗄 세금은 없습니다. ', button('button', '연말정산 보기', () => go('settle', { id }))),
          ]
        : [],
      now.yearly && h('p.small', now.yearly.sum ? `지난해 연말정산으로 ${now.yearly.sum > 0 ? '더 뗄' : '돌려줄'} 세금 ${won(Math.abs(now.yearly.sum))}을 넣었습니다. ` : '지난해 연말정산을 했습니다. 돌려주거나 더 뗄 세금은 없습니다. ', button('button', '지난해 연말정산 보기', () => go('yearend', { id }))),
      unyeared(store.data, personOf(id), when) && h('p.small', '지난해에도 다닌 분이면 2월 급여를 줄 때 연말정산을 합니다. ', button('button', '지난해 연말정산 넣기', () => go('yearend', { id }))),
      tip && h('div.notice.tip', h('p', tip)),
    ].filter(Boolean));
    days && days.draw();
    night.hidden = !now.five || terms.way === 'sum';
    if (!night.classList.contains('wrong')) {
      night.say(dark > sums.work ? `이달에 일한 ${timeText(sums.work)}보다 많아서 그만큼만 셉니다.` : HINT);
    }
    const plain = count({ fix: {} }).out;
    fixes.forEach(({ key, row }) => (row.input.placeholder = comma(plain[key])));
    rows.replaceChildren(...linesOf(now).map(([name, how, n, isAll]) => h(isAll ? 'tr.all' : 'tr', h('td', name, how && h('small', how)), h('td', won(n)))));
  }

  const view = screen(doing(called(one), `${nameOf(when)} 급여`), '',
    h('div.block', monthNav(when, move), h('dl.total', h('dt', '실수령액'), net), under, days ? [h('p.p-hint', '날짜를 누르면 결근, 다른 시간, 쉰 날을 적습니다.'), table] : sum),
    notes,
    h('h2', `${nameOf(when)}에만 있는 것`),
    h('div.block', night, extras(id, when, change)),
    h('details.p-fold', h('summary', '이렇게 계산했습니다'), rows),
    fixes.length > 0 && h('details.p-fold', { open: Object.keys(entry.fix).length > 0 }, h('summary', '고지서 금액으로 고치기'), h('p.small', '공단 고지서나 홈택스의 금액과 다르면 그 금액을 적으세요. 비워 두면 계산한 금액을 씁니다.'), h('div.block', fixes.map(x => x.row))),
    h('div.more', link('약속 고치기', termsText(terms), () => go('person', { id }))),
    h('div.dock', button('button.btn', `${paperName(now)} 보기`, () => go('sheet', { id }))));
  update();
  return view;
}
