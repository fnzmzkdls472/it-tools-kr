// 마감 적기와 고치기. 위에서 아래로: 누가 언제, 금고의 돈 세기, 맞춰 보기, 매출, 내일 쓸 돈, 메모
import { isDay, korean, today } from '../core/day.js';
import { drafter } from '../core/draft.js';
import { beforeWriting } from '../core/local.js';
import { comma, read } from '../core/money.js';
import { timeNow } from '../core/time.js';
import { back, button, choice, dayField, field, finish, form, h, numberInput, replace, textInput } from '../core/ui.js';
import { COINS, MANY, MAX, OTHERS, carried, clues, coinName, dayText, gapText, isCount, isMoney, newDay, people, pileText, seen, settle, shopDay, unitOf, won } from './model.js';
import { gone, mine, moveOut, screen, tell } from './parts.js';
import { dayOf, putDay, store } from './state.js';

const draftOf = drafter({ store, tell });
const number = n => (n === null || n === undefined ? '' : comma(n));
const digits = text => text.replace(/,/g, '');
// 매출을 적을 칸들. 지금 쓰는 결제 방법에, 빼기 전에 적어 둔 것을 더한다
const waysOf = sales => [...new Set([...store.data.ways, ...Object.keys(sales)])];

// 저장된 마감을 적는 칸의 글로 바꾼다
function texts({ day, who, counts, check, start, cash, moves, sales, left, notes, memo }) {
  const paid = Object.fromEntries(sales.map(({ way, money }) => [way, comma(money)]));
  return {
    day,
    who,
    counts: Object.fromEntries(COINS.map(won => [won, number(counts[won])])),
    check: check ? comma(check) : '',
    start: number(start),
    cash: number(cash),
    moves: moves.map(move => ({ ...move, money: comma(move.money) })),
    sales: Object.fromEntries(waysOf(paid).filter(way => paid[way]).map(way => [way, paid[way]])),
    left: number(left),
    notes,
    memo,
  };
}

// 새로 적을 때 미리 채워 둘 것: 날짜, 늘 하는 사람, 지난번에 남긴 돈
function fresh() {
  const { data } = store;
  const day = shopDay(today(), timeNow());
  const before = carried(data, day);
  const names = people(data);
  return { ...newDay(), day, who: names.length === 1 ? names[0] : '', start: before?.money ?? null, left: before?.left ?? null, notes: data.notes };
}

// id: 고칠 마감. 없으면 새로 적는다
export function write({ id }) {
  const old = id && dayOf(id);
  if (id && !old) {
    return gone();
  }
  const plain = texts(old || fresh());
  const draft = draftOf(id ?? 'new', plain);
  const { f } = draft;

  // ---- 누가 언제
  const day = dayField('마감한 날', f.day, { ask: !old });
  const who = field('마감한 사람', textInput(f.who, { maxLength: MAX.who, placeholder: '예: 김하늘' }));
  const names = h('div.known');
  const others = h('p.small');
  const meet = () => names.replaceChildren(...people(store.data).filter(name => name !== who.input.value.trim()).slice(0, 6).map(name =>
    button('button', mine(name), () => {
      who.input.value = name;
      update();
      meet();
    })));
  who.input.addEventListener('input', meet);

  // ---- 금고의 돈 세기
  const coins = COINS.map((won) => {
    const amount = h('b.amount');
    const row = field(coinName(won), numberInput(f.counts[won], { inputmode: 'numeric' }), { side: [h('i', { 'aria-hidden': 'true' }, unitOf(won)), amount] });
    row.classList.add('coin');
    return Object.assign(row, { won, amount });
  });
  const check = field('수표', numberInput(f.check, { placeholder: '금액' }), { hint: '10만 원짜리 두 장이면 200,000을 적습니다.' });
  const addCheck = button('button.add', '＋ 수표도 있음', () => {
    check.hidden = false;
    addCheck.hidden = true;
    check.input.focus();
  });
  [check.hidden, addCheck.hidden] = [!f.check, Boolean(f.check)];
  const all = h('dd');

  // ---- 맞춰 보기
  const start = field('처음 있던\u00A0돈', numberInput(f.start));
  const cash = field('현금으로 판\u00A0돈', numberInput(f.cash), { hint: '포스기의 마감 화면이나 마감 영수증에 \'현금\'으로 나옵니다.' });
  let given = plain.start; // 지난 마감에서 저절로 채운 값
  function fill() { // 날을 바꾸면 그 앞의 마감에서 다시 채운다. 손으로 고친 것은 그대로 둔다
    const next = old ? given : number(carried(store.data, f.day)?.money);
    if (digits(start.input.value) === digits(given)) {
      start.input.value = next;
    }
    given = next;
  }
  function explain() {
    const before = !old && given && digits(f.start) === digits(given) && carried(store.data, f.day);
    start.classList.contains('wrong') || start.say(before ? `지난 마감(${korean(before.day)})에 남긴 돈입니다.` : '가게를 열 때 금고에 있던 거스름돈입니다.');
  }

  // 꺼내 쓰거나 넣은 돈
  const moves = h('div');
  const moveNote = h('p.hint.wrongs', { role: 'alert' });
  function moveRow(move) {
    const listen = (key, input) => {
      input.addEventListener('input', () => {
        move[key] = input.value;
        moveNote.textContent = '';
        update();
      });
      input.addEventListener('blur', () => (move[key] = input.value)); // 숫자 칸은 떠날 때 쉼표를 찍는다
      return input;
    };
    const name = move.put ? '넣은 돈' : '꺼내 쓴 돈';
    const what = listen('what', textInput(move.what, { 'maxLength': MAX.what, 'placeholder': move.put ? '예: 거스름돈 더 넣음' : '예: 우유', 'aria-label': `${name}: 무엇` }));
    const money = listen('money', numberInput(move.money, { 'placeholder': '금액', 'aria-label': `${name}: 금액` }));
    return Object.assign(h('div.move',
      h('span', name),
      h('div.in', what),
      button('button.drop', '빼기', () => {
        f.moves.splice(f.moves.indexOf(move), 1);
        moveNote.textContent = '';
        paintMoves();
        update();
      }, { 'aria-label': `${name} ${move.what} 빼기` }),
      h('div.in', money)), { inputs: { what, money } });
  }
  function paintMoves() {
    moves.replaceChildren(...f.moves.map(moveRow));
  }
  const addMove = put => () => {
    if (f.moves.length >= MANY.moves) {
      moveNote.textContent = `${MANY.moves}줄까지 적습니다.`;
      return;
    }
    f.moves.push({ what: '', money: '', put });
    paintMoves();
    update();
    moves.lastChild.inputs.what.focus();
  };
  const fit = h('div.fit', { role: 'status' });

  // ---- 오늘 매출. 결제 방법은 한 번 넣어 두면 다음에도 나온다
  const [ways, chips, sold] = [h('div'), h('div.known'), h('dd')];
  const cashOnly = h('div.field.same', h('span.label', '현금'), h('div.in', h('b')));
  function paintWays() {
    ways.replaceChildren(...waysOf(f.sales).map(way => Object.assign(field(mine(way), numberInput(f.sales[way] ?? '')), { way })));
    const more = OTHERS.filter(way => !waysOf(f.sales).includes(way));
    chips.replaceChildren(h('p', '다른 방법으로도 받으면 누르세요. 다음부터 저절로 나옵니다.'),
      ...more.map(way => button('button', `＋ ${way}`, () => addWay(way))),
      button('button', '＋ 직접 적기', () => chips.replaceChildren(naming())));
  }
  function addWay(way) {
    if (!waysOf(f.sales).includes(way)) {
      if (store.data.ways.length >= MANY.ways) {
        return tell(`결제 방법은 ${MANY.ways}가지까지 넣습니다. '가게 이름과 결제 방법'에서 쓰지 않는 것을 빼세요.`);
      }
      store.change(data => (data.ways = [...data.ways, way]), 0);
    }
    paintWays();
    [...ways.children].find(row => row.way === way).input.focus();
  }
  function naming() {
    const input = textInput('', { 'maxLength': MAX.way, 'placeholder': '예: 지역화폐', 'enterkeyhint': 'done', 'data-side': '', 'data-focus': '' });
    const take = () => (input.value.trim() ? addWay(input.value.trim().replace(/\s+/g, ' ')) : input.focus());
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        event.stopPropagation();
        take();
      }
    });
    requestAnimationFrame(() => input.focus());
    return field('이름', input, { side: button('button.take', '넣기', take) });
  }

  // ---- 내일 쓸 돈
  const left = field('남길 돈', numberInput(f.left, { placeholder: '예: 200,000' }), { hint: '내일 거스름돈으로 금고에 둘 돈입니다. 적으면 무엇을 몇 장 빼면 되는지 나옵니다.' });
  const how = choice('빼는 법', [[false, '동전도 빼기'], [true, '지폐만 빼기']], f.notes, (value) => {
    f.notes = value;
    store.change(data => (data.notes = value), 0); // 다음에도 이렇게 시작한다
    update();
  });
  const pile = h('div.fit', { role: 'status' });

  const memo = field('메모', h('textarea', { rows: 2, maxLength: MAX.memo, autocomplete: 'off', placeholder: '예: 원두가 두 봉지 남았습니다', value: f.memo }));
  const grow = () => {
    memo.input.style.height = 'auto';
    memo.input.style.height = `${memo.input.scrollHeight}px`;
  };
  memo.input.addEventListener('input', grow);
  requestAnimationFrame(grow);

  // ---- 적은 것을 셈할 수 있는 마감으로 바꾼다. 잘못 적은 것은 없는 것으로 치고, 저장할 때 알린다
  const right = (text, is) => {
    const n = read(text ?? '');
    return is(n) ? n : null;
  };
  const made = () => ({
    counts: Object.fromEntries(COINS.map(won => [won, right(f.counts[won], isCount)]).filter(([, n]) => n !== null)),
    check: right(f.check, isMoney) ?? 0,
    start: right(f.start, isMoney),
    cash: right(f.cash, isMoney),
    moves: f.moves.map(({ what, money, put }) => ({ what: what.trim(), money: right(money, isMoney) ?? 0, put })).filter(({ money }) => money),
    sales: waysOf(f.sales).map(way => ({ way, money: right(f.sales[way], isMoney) })).filter(({ money }) => money !== null),
    left: right(f.left, isMoney),
    notes: f.notes,
  });

  const line = h('p.small');
  const facts = list => list.map(([label, value]) => h('div', h('dt', label), h('dd', value)));
  let shown = false; // 맞지 않을 때 볼 것을 펼쳐 두었는지
  function update() {
    if (f.day !== day.input.value) {
      f.day = day.input.value;
      fill();
    }
    for (const [key, row] of Object.entries({ who, check, start, cash, left, memo })) {
      f[key] = row.input.value;
    }
    coins.forEach(({ won, input }) => (f.counts[won] = input.value));
    f.sales = Object.fromEntries([...ways.children].filter(({ input }) => input.value).map(({ way, input }) => [way, input.value]));
    draft.keep();
    explain();

    const one = made();
    const sum = settle(one);
    if (!f.counts[COINS[0]] && [...coins, check, cash, ...ways.children].some(({ input }) => input.value)) {
      coins[0].say(''); // '하나는 적으세요' 라고 했으면 거둔다
    }
    coins.forEach(({ won, amount }) => (amount.textContent = one.counts[won] ? comma(won * one.counts[won]) : ''));
    all.textContent = sum.all === null ? '' : comma(sum.all);
    const more = store.data.days.filter(one => one.day === f.day && one.id !== id).length;
    others.textContent = more ? `이날 마감이 ${more}번 더 있습니다.` : '';

    if (sum.gap === null) {
      fit.replaceChildren(h('p', sum.all === null ? '위에서 금고의 돈을 세면 맞는지 나옵니다.' : '두 가지를 모두 적으면 맞는지 나옵니다.'));
    }
    else {
      const help = sum.gap !== 0 && h('details', { open: shown, ontoggle: event => (shown = event.target.open) },
        h('summary', '맞지 않을 때 볼 것'),
        h('ul.careful', clues(sum.gap).map(text => h('li', text))));
      fit.replaceChildren(h('dl.result', facts([['있어야 할 돈', comma(sum.ought)], ['금고에 있는 돈', comma(sum.all)]])),
        h(`p.verdict${sum.gap < 0 ? '.minus' : ''}`, sum.gap ? gapText(sum.gap) : '딱 맞습니다'), ...help ? [help] : []);
    }
    cashOnly.querySelector('b').textContent = one.cash === null ? '위에서 적습니다' : comma(one.cash);
    cashOnly.classList.toggle('yet', one.cash === null);
    sold.textContent = sum.sold === null ? '' : comma(sum.sold);
    paintPile(one, sum);
    line.textContent = [sum.all !== null && `금고 ${won(sum.all)}`, sum.gap !== null && gapText(sum.gap), sum.all === null && sum.sold !== null && `매출 ${won(sum.sold)}`].filter(Boolean).join(', ');
  }
  function paintPile(one, { all, take, after }) {
    how.hidden = one.left === null;
    if (one.left === null) {
      return pile.replaceChildren();
    }
    pile.replaceChildren(...!take
      ? [h('p', '위에서 금고의 돈을 세면 뺄 돈이 나옵니다.')]
      : !take.money
          ? [h('p', all <= one.left ? `금고에 ${won(all)}이 있어서 뺄 돈이 없습니다.` : '이 돈을 남기고 뺄 수 있는 것이 없습니다.')]
          : [
              h('dl.total', h('dt', '뺄 돈'), h('dd', won(take.money))),
              h('ul.pile', pileText(take).split(', ').map(text => h('li', text))),
              take.short ? h('p', `딱 맞게 뺄 수 없어서 금고에 ${won(after)}이 남습니다.`) : '',
            ].filter(Boolean));
  }

  function save() {
    update();
    if (!isDay(f.day)) {
      return day.say('날짜를 고르세요.', true);
    }
    // 잘못 적은 칸을 위에서부터 찾는다
    const bad = (row, is) => row.input.value.trim() && !is(read(row.input.value));
    const wrong = coins.find(row => bad(row, isCount));
    if (wrong) {
      return wrong.say(`몇 ${unitOf(wrong.won)}인지 숫자로 적으세요. 없으면 비워 두세요.`, true);
    }
    const odd = f.moves.findIndex(({ what, money }) => (money.trim() ? !isMoney(read(money)) : what.trim()));
    for (const row of [check, start, cash]) {
      if (bad(row, isMoney)) {
        return row.say('금액을 숫자로 적으세요. 없으면 비워 두세요.', true);
      }
    }
    if (odd >= 0) {
      moveNote.textContent = '금액을 숫자로 적으세요.';
      return moves.children[odd].inputs.money.focus();
    }
    for (const row of [...ways.children, left]) {
      if (bad(row, isMoney)) {
        return row.say('금액을 숫자로 적으세요. 없으면 비워 두세요.', true);
      }
    }
    const one = made();
    if (!seen(one) && one.cash === null && !one.sales.length) {
      return coins[0].say('센 돈이나 매출을 하나는 적으세요.', true);
    }
    if (id && !dayOf(id)) { // 적는 사이에 다른 창에서 지웠다
      return replace('sheet', { id });
    }
    const next = {
      ...old || { ...newDay(), at: timeNow(), wrote: Date.now() },
      ...one,
      day: f.day,
      who: f.who.trim().replace(/\s+/g, ' '),
      memo: f.memo.trim(),
    };
    draft.clear();
    const undo = putDay(next);
    if (old) {
      back();
      tell('고쳤습니다. 그림을 다시 보내세요.', undo);
    }
    else {
      finish('sheet', { id: next.id }, () => tell(`${dayText(next.day)} 마감을 적었습니다.`, undo));
    }
  }

  const first = !store.data.days.length;
  const view = screen(old ? '마감 고치기' : '마감 적기', '', first && [moveOut(), beforeWriting()],
    draft.left && h('p.left', '적다 만 것입니다. ', button('button', old ? '처음 것으로' : '비우기', () => {
      draft.clear();
      replace('write', { id });
    })),
    form(save,
      h('div.block', day, who, names),
      others,
      h('h2', '금고에 있는 돈 세기'),
      h('div.block', coins, check, addCheck, h('dl.total', h('dt', '금고에 있는 돈'), all)),
      h('h2', '맞춰 보기'),
      h('div.block', start, cash, moves, moveNote, h('div.known', button('button', '＋ 꺼내 쓴 돈', addMove(false)), button('button', '＋ 넣은 돈', addMove(true))), fit),
      h('h2', '오늘 매출'),
      h('div.block', cashOnly, ways, chips, h('dl.total', h('dt', '매출 합계'), sold)),
      h('h2', '내일 쓸 돈'),
      h('div.block', left, how, pile),
      h('h2', '남길 말'),
      h('div.block', memo),
      h('div.dock', line, h('button.btn', { type: 'submit' }, old ? '저장' : '저장하고 그림 보기'))));
  view.addEventListener('input', update);
  paintMoves();
  paintWays();
  meet();
  update();
  view.leave = draft.leave;
  return view;
}
