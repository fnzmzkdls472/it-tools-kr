// 아이 하나: 이름, 한 달 수강료, 낸 달. 적는 대로 저장된다
import { parts, today } from '../core/day.js';
import { comma, read } from '../core/money.js';
import { back, button, field, form, h, numberInput, replace, textInput } from '../core/ui.js';
import { CHILD, EXTRAS, MAX, TUITION, isReady, monthsText, paidMonths, refee, sumOf, yearOf } from './model.js';
import { autoSaved, gone, make, screen, sentText, tell, won } from './parts.js';
import { addKid, dropKid, editKid, editYear, kidOf, lastYear, store, year } from './state.js';
import { whoText } from './why.js';

const MOST = 3e6; // 한 아이에 한 해에 공제되는 교육비(소득세법 제59조의4 제3항)
function amount(text) {
  const n = read(text);
  return n > 0 && n < 1e8 ? Math.round(n) : 0;
}

// 적는 도중에는 화면을 다시 그리지 않는다. 바뀐 자리만 고친다. like: 바로 앞에 적은 아이. 수강료와 낸 달을 똑같이 넣을 수 있게 한다
export function kid({ id, like }) {
  if (!kidOf(id)) {
    return gone();
  }
  const y = year();
  const one = () => kidOf(id);
  const now = () => yearOf(one(), y);
  const last = y === lastYear() ? parts(today())[1] : 12; // 올해 것이면 이번 달까지만
  const all = Array.from({ length: 12 }, (_, i) => i + 1);

  // ---- 이름
  const text = (label, key, props, hint) => {
    const row = field(label, textInput(one()[key], { maxLength: MAX[key === 'name' ? 'kid' : key], ...props }), { hint });
    row.input.addEventListener('input', () => {
      editKid(id, { [key]: row.input.value.trim() });
      show();
    });
    return row;
  };
  const name = text('아이 이름', 'name', { 'data-focus': one().name ? undefined : '', 'placeholder': '예: 김보기' });
  const parent = text('신청인', 'parent', { placeholder: '모르면 비워 두세요' }, '연말정산을 하는 분의 이름입니다. 비워 두면 학부모가 직접 적습니다.');
  const relation = text('신청인과의 관계', 'relation', { placeholder: CHILD });

  // ---- 한 달 수강료와 낸 달
  const fee = field('한 달 수강료', numberInput(one().fee ? comma(one().fee) : '', { inputmode: 'numeric', placeholder: '예: 150,000' }));
  fee.input.addEventListener('input', () => {
    const [old, next] = [one().fee, amount(fee.input.value)];
    if (next && old && next !== old && now().won.includes(old)) {
      editYear(id, y, { won: refee(now().won, old, next) });
    }
    next && editKid(id, { fee: next });
    show();
  });
  const before = kidOf(like);
  const twin = before && paidMonths(yearOf(before, y).won).length > 0 && button('button.t-like', [h('b', '앞의 아이와 똑같이'), h('small', `${won(before.fee)}, ${monthsText(paidMonths(yearOf(before, y).won))}`)], () => {
    editKid(id, { fee: before.fee });
    editYear(id, y, { won: [...yearOf(before, y).won] });
    fee.input.value = comma(before.fee);
    draw();
    show();
  });
  const put = (months, on) => {
    if (on && !one().fee) {
      return fee.say('한 달 수강료를 먼저 적어 주세요.', true);
    }
    const lump = now().extra.some(x => x.what === TUITION);
    editYear(id, y, { won: now().won.map((n, i) => (months.includes(i + 1) ? (on ? n || one().fee : 0) : n)), extra: now().extra.filter(x => x.what !== TUITION) });
    lump && tell('한 해 합계로 적은 것은 지우고 달마다 적었습니다.');
    draw();
    show();
  };
  const grid = h('div.t-months');
  const quick = h('div.t-quick');
  const each = h('div.block');
  const eachBox = h('details.t-more', h('summary', '달마다 금액이 다르면'), each);
  function drawMonths() {
    const { won: paid } = now();
    grid.replaceChildren(...all.map(m => button('button', [`${m}월`, paid[m - 1] > 0 && h('small', comma(paid[m - 1]))], () => put([m], !paid[m - 1]), { 'aria-pressed': String(paid[m - 1] > 0) })));
    const on = paidMonths(paid);
    const upTo = all.slice(0, last);
    const some = [
      on.length === 1 && on[0] < last && button('button', `${on[0]}월부터 ${last}월까지 모두`, () => put(all.slice(on[0] - 1, last), true)),
      upTo.every(m => paid[m - 1] > 0) ? button('button', '모두 빼기', () => put(all, false)) : button('button', last === 12 ? '열두 달 모두' : `1월부터 ${last}월까지 모두`, () => put(upTo, true)),
    ];
    quick.replaceChildren(...some.filter(Boolean));
  }
  function drawEach() {
    each.replaceChildren(...all.map((m) => {
      const input = numberInput(now().won[m - 1] ? comma(now().won[m - 1]) : '', { inputmode: 'numeric', placeholder: '0' });
      input.addEventListener('input', () => {
        editYear(id, y, { won: now().won.map((n, i) => (i === m - 1 ? amount(input.value) : n)), extra: now().extra.filter(x => x.what !== TUITION) });
        drawMonths();
        show();
      });
      return field(`${m}월`, input);
    }));
  }

  // ---- 달을 나누지 않는 돈: 급식비, 특별활동비, 한 해 합계
  const lump = (what, label, hint) => {
    const input = numberInput(comma(now().extra.find(x => x.what === what)?.won ?? 0).replace(/^0$/, ''), { inputmode: 'numeric', placeholder: '0' });
    input.addEventListener('input', () => {
      const n = amount(input.value);
      const rest = now().extra.filter(x => x.what !== what);
      const extra = EXTRAS.flatMap(x => (x === what ? (n ? [{ what, won: n }] : []) : rest.filter(z => z.what === x)));
      editYear(id, y, { extra, ...(what === TUITION && n ? { won: now().won.map(() => 0) } : {}) });
      drawMonths();
      what === TUITION && drawEach();
      show();
    });
    return field(label, input, { hint });
  };
  const some = what => now().extra.some(x => x.what === what);
  const early = h('details.t-more', { open: some(EXTRAS[0]) || some(EXTRAS[1]) }, h('summary', '급식비나 특별활동비도 받았으면'),
    h('p.small', '초등학교에 들어가기 전인 아이만 공제됩니다. 한 해에 받은 돈을 더해서 적으세요.'),
    h('div.block', lump(EXTRAS[0], EXTRAS[0]), lump(EXTRAS[1], EXTRAS[1])));
  const yearly = h('details.t-more', { open: some(TUITION) }, h('summary', '낸 달을 모르고 합계만 알면'),
    h('div.block', lump(TUITION, '한 해 수강료', '달마다 고른 것은 지워지고, 증명서에 1월~12월 한 줄로 적힙니다.')));

  // ---- 한 해 합계와 아래 단추
  const total = h('dl.total', { role: 'status' });
  const note = h('p.small');
  const [see, next] = [button('button.btn', '증명서 보기', () => make('sheet', { id })), button('button.btn.line', '다음 아이 적기', another)];
  function show() {
    const { won: paid, extra } = now();
    const sum = sumOf(one(), y);
    relation.hidden = !one().parent;
    total.replaceChildren(h('dt', `${y}년에 낸 돈`), h('dd', won(sum)));
    note.textContent = [
      paidMonths(paid).length > 0 && `${monthsText(paidMonths(paid))}, ${paidMonths(paid).length}달입니다.`,
      extra.length > 0 && `${extra.map(x => `${x.what === TUITION ? '한 해 수강료' : x.what} ${won(x.won)}`).join(', ')}이 들어 있습니다.`,
      sum > MOST && `공제는 한 아이에 한 해 ${won(MOST)}까지입니다. 증명서에는 낸 돈을 모두 적습니다.`,
    ].filter(Boolean).join(' ');
    see.disabled = !isReady(one(), y);
    twin && (twin.hidden = sum > 0);
  }
  function draw() {
    drawMonths();
    drawEach();
  }
  function another() {
    if (!one().name) {
      return name.say('아이 이름을 적으세요.', true);
    }
    replace('kid', { id: addKid(), like: id });
  }
  eachBox.open = new Set(now().won.filter(Boolean)).size > 1;
  draw();
  show();

  const { look } = now();
  const marked = sentText(now());
  const doubts = look.length > 0 && h('div.notice', h('p', h('b', '명단을 읽을 때 헷갈린 것입니다.')), h('ul.t-why', look.map(x => h('li', x))),
    button('button.btn.line', '확인했습니다', (event) => {
      editYear(id, y, { look: [] });
      event.target.closest('.notice').remove();
    }));
  return screen(one().name ? '아이 고치기' : '아이 적기', '',
    autoSaved(),
    doubts,
    marked && h('p.small', `${marked}. 금액을 고치면 이 표시가 지워집니다. 고친 증명서는 다시 보내세요.`),
    form(() => see.disabled || make('sheet', { id }),
      h('div.block', name, parent, relation),
      h('h2', `${y}년에 낸 수강료`),
      h('p.small', '돈을 낸 달을 고르세요. 12월분을 1월에 냈으면 1월입니다.'),
      h('div.block', twin, fee, grid, quick),
      eachBox, early, yearly,
      h('div.block.t-gap', total),
      note,
      h('p.small', whoText(y, store.data.kind))),
    button('button.btn.line.del', '이 아이 지우기', () => {
      const undo = dropKid(id);
      back();
      tell('지웠습니다.', undo);
    }),
    h('div.dock', h('div.acts', see, next)));
}
