// 2월에 하는 지난해 연말정산: 홈택스나 세무사가 계산한 금액을 적거나, 공제신고서를 내지 않은 분은 여기서 계산해서 2월 급여에 넣는다
// 넣으면 2월 실수령액과 명세서, '신고할 때 적을 것'의 원천세(A04)와 지방소득세가 함께 바뀐다
import { korean, today } from '../core/day.js';
import { comma } from '../core/money.js';
import { button, choice, go, h } from '../core/ui.js';
import { tens } from '../../calc/settle-calc.js';
import { does, letterOf, restOf, size, stepsOf } from '../../calc/settle-words.js';
import { filings } from './filing.js';
import { entryOf, lastYear, reckon, setEntry } from './model.js';
import { bigWon, called, copyButton, doing, gone, link, mine, moneyRow, redraw, screen, tel, tell, until, won } from './parts.js';
import { edit, personOf, setMonth, store, write } from './state.js';
import { FEB, staying } from './yearly.js';

const SPLIT = 100000; // 더 뗄 소득세가 이보다 많으면 나누어 뗄 수 있다(소득세법 제137조 제4항)
const WHY = {
  away: () => '2월 급여를 받는 분 가운데 지난해에도 다닌 분만 합니다.',
  free: () => '프리랜서로 적은 분은 연말정산을 하지 않습니다. 본인이 5월에 종합소득세를 신고합니다.',
  none: () => '아무것도 떼지 않는 것으로 고른 분이라 계산하지 않았습니다. 일용직은 연말정산을 하지 않습니다.',
  won: ({ last }) => `${last}년에 준 급여를 적으세요.`,
  tax: () => '돌려주거나 더 뗄 소득세를 적으세요. 없으면 0을 적으세요.',
};

// ---- 누가 남았는지
function everyone(month) {
  const { data } = store;
  const all = staying(data, month);
  const last = Number(month.slice(0, 4)) - 1;
  return screen('지난해 연말정산', '',
    h('p.say', `${last}년에도 다닌 직원은 2월 급여를 줄 때 세금을 다시 계산합니다. 한 분씩 눌러 넣으세요.`),
    h('div.block.list', all.length
      ? all.map((one) => {
        const { yearly } = reckon(data, one, month);
        return button('button.line', [
          h('span.buyer', mine(called(one)), h('small', !yearly ? '아직 넣지 않았습니다' : yearly.sum ? does(yearly.sum, '돌려줄 세금', '더 뗄 세금') : '돌려주거나 더 뗄 세금 없음')),
          yearly && h('span.sums', h('b', won(Math.abs(yearly.sum)))),
        ], () => go('yearend', { id: one.id }));
      })
      : h('p.none', '연말정산을 할 분이 없습니다.')),
    h('p.small', `프리랜서와 ${last + 1}년에 처음 나온 분은 빠져 있습니다. ${last + 1}년 1월에 그만둔 분의 ${last}년 것은 `, h('a', { href: '/calc/year-end-settlement' }, '연말정산 계산기'), '로 계산하세요.'));
}

function letter(person, { last, own, whole, taken, tax, local }) {
  return letterOf({
    name: called(person),
    what: '지난해 연말정산',
    when: `${last}년`,
    year: own ? undefined : whole,
    taken,
    tax,
    local,
    into: '2월 급여',
    rest: restOf(`${Number(last) + 1}년 5월`),
  });
}

export function yearend({ id }) {
  const month = FEB();
  if (id === undefined) {
    return everyone(month);
  }
  const one = personOf(id);
  if (!one) {
    return gone();
  }
  const read = () => lastYear(store.data, personOf(id), month);
  const start = read();
  const { last } = start;
  if (['away', 'free', 'none'].includes(start.why)) {
    return screen(doing(called(one), '지난해 연말정산'), '', h('div.block', h('p.p-none', WHY[start.why](start))));
  }
  const saved = () => entryOf(store.data, id, month).yearly;
  const typed = saved();
  // 적은 것만 남긴다. undefined 이면 지운다
  const save = (values) => {
    write(id, month, { yearly: Object.fromEntries(Object.entries({ ...saved(), ...values }).filter(([, x]) => x !== undefined && x !== false)) });
    draw();
  };
  const mark = (on, text) => {
    const undo = edit(['months'], (data) => {
      const { on: _, ...rest } = entryOf(data, id, month).yearly;
      setEntry(data, id, month, { yearly: on ? { ...rest, on } : rest });
    });
    redraw();
    tell(text, undo);
  };

  // ---- 적는 칸
  const row = (key, label, props) => moneyRow(label, typed[key] ?? '', (value, some) => save({ [key]: some ? value : undefined }), { most: 1e9, ...props });
  const paid = row('won', `${last}년에 준 급여`, { hint: '세금을 떼기 전 금액에서 식대처럼 세금이 안 붙는 돈을 뺀 것입니다. 앞 직장의 급여까지 넣어 계산했으면 그것도 더하세요.' });
  const free = row('free', '세금이 안 붙는 돈', { placeholder: '없으면 비워 두세요', hint: '한 해 동안 준 식대입니다. 세금은 달라지지 않고, 신고서의 총지급액에 들어갑니다.' });
  const taken = [row('taken', `${last}년에 뗀 소득세`), row('takenLocal', `${last}년에 뗀 지방소득세`, { hint: '비워 두면 소득세의 10%로 계산합니다.' })];

  let sign = (typed.tax ?? 0) + (typed.local ?? 0) > 0 ? 1 : -1;
  const own = { tax: 'tax' in typed ? Math.abs(typed.tax) : undefined, local: 'local' in typed ? Math.abs(typed.local) : undefined };
  const keep = () => save(Object.fromEntries(Object.entries(own).map(([key, n]) => [key, n === undefined ? undefined : sign * n + 0])));
  const ownRow = (key, label, hint) => moneyRow(label, own[key] ?? '', (value, some) => {
    own[key] = some ? value : undefined;
    keep();
  }, { hint });
  const [ownTax, ownLocal] = [ownRow('tax', '소득세'), ownRow('local', '지방\u200B소득세', '비워 두면 소득세의 10%로 넣습니다.')];
  const typing = h('div', choice('어느 쪽인지', [[-1, '돌려줄 세금'], [1, '더 뗄 세금']], sign, (value) => {
    sign = value;
    keep();
  }), ownTax, ownLocal);
  const ways = choice('어떻게 할지', [
    [true, '계산한 금액 적기', '직원이 공제신고서를 내서 홈택스나 세무사가 계산한 금액이 있을 때'],
    [false, '여기서 계산하기', '직원이 공제신고서를 내지 않았을 때'],
  ], typed.own === true, value => save({ own: value }));

  // ---- 금액과 단추
  const [title, pay, under, word, buttons, notes] = [h('dt'), h('dd'), h('p.p-sofar'), h('p.p-none'), h('div'), h('div', { role: 'status' })];
  const total = h('dl.total', title, pay);
  const lines = h('table.p-sums');
  const how = h('details.p-fold', h('summary', '이렇게 계산했습니다'), lines);
  const jobs = h('div.more');
  const send = copyButton('button.btn.line', '직원에게 보낼 글 복사하기', () => letter(personOf(id), read()), '복사했습니다.');

  function draw() {
    const r = read();
    const { why, tax, local } = r;
    const now = reckon(store.data, personOf(id), month);
    const { paid: gave, sent } = entryOf(store.data, id, month);
    const [known, sum, used] = [!why, tax + local, now.yearly];
    typing.hidden = !r.own;
    taken.forEach(x => (x.hidden = r.own));
    ownLocal.input.placeholder = own.tax ? comma(tens(own.tax / 10)) : '';
    taken[1].input.placeholder = r.taken.tax ? comma(tens(r.taken.tax / 10)) : '';

    total.hidden = under.hidden = send.hidden = !known;
    word.hidden = known;
    word.textContent = known ? '' : WHY[why](r);
    title.textContent = does(sum, '돌려줄 세금', '더 뗄 세금');
    pay.replaceChildren(...bigWon(Math.abs(sum)));
    under.replaceChildren(h('span', `소득세 ${size(tax)}`), h('span', `지방소득세 ${size(local)}`));

    buttons.replaceChildren(...!known
      ? []
      : used
        ? [h('p.say', `${sum ? `2월 급여에 넣었습니다. 실수령액은 ${won(now.net)}입니다. ` : '돌려주거나 더 뗄 세금이 없습니다. 원천세 신고에 0원으로 넣었습니다. '}`, button('button.plain', '빼기', () => mark(false, '2월 급여에서 지난해 연말정산을 뺐습니다.')))]
        : [button('button.btn', sum ? '2월 급여에 넣기' : '원천세 신고에 넣기', () => mark(true, sum ? '2월 급여에 넣었습니다.' : '원천세 신고에 0원으로 넣었습니다.'))]);

    notes.replaceChildren(...[
      known && !r.own && !('taken' in saved()) && `${last}년에 뗀 소득세를 적지 않아서 0원으로 계산했습니다.`,
      known && !r.own && [r.whole.due > 0 ? '본인 공제와 표준세액공제만 넣은 금액입니다(소득세법 제137조). 빠진 공제는 직원이 5월에 종합소득세를 신고하면서 받을 수 있습니다. 가족과 낸 보험료까지 넣으려면 ' : `${last}년 소득세가 0원입니다. 자세한 계산은 `, h('a', { href: '/calc/year-end-settlement' }, '연말정산 계산기'), r.whole.due > 0 ? '에서 나온 금액을 적으세요.' : '에도 있습니다.'],
      known && tax > SPLIT && '더 뗄 소득세가 10만 원을 넘으면 직원이 신청해서 2월분부터 4월분 급여까지 나누어 뗄 수 있습니다(소득세법 제137조). 급여대장은 2월에 모두 떼는 것으로만 계산합니다.',
      used && gave && now.net !== gave.won && `2월 급여는 ${korean(gave.at)}에 ${won(gave.won)}을 이체한 것으로 적혀 있습니다. ${now.net > gave.won ? `${won(now.net - gave.won)}을 더 보내세요.` : `${won(gave.won - now.net)}을 더 보냈습니다.`}`,
      used && sent && now.net !== sent.won && `명세서를 보낸 뒤에 금액이 달라졌습니다(그때 ${won(sent.won)}). 다시 보내세요.`,
    ].filter(Boolean).map(text => h('p.small', text)));

    how.hidden = !known || r.own;
    if (!how.hidden) {
      lines.replaceChildren(...stepsOf({ when: `${last}년`, paid: `${last}년에 준 것`, whole: true, year: r.whole, taken: r.taken, tax, local }).map(([label, small, value, all]) => h(all ? 'tr.all' : 'tr', h('td', label, small && h('small', small)), h('td', value))));
    }
    const job = used && filings(store.data, today() < `${month}-28` ? `${month}-28` : today()).find(x => x.kind === 'tax' && x.stayers.some(y => y.person.id === id));
    jobs.replaceChildren(...[
      link('2월 급여', `실수령액 ${won(now.net)}`, () => {
        setMonth(month);
        go('who', { id });
      }),
      job && today() >= `${month}-01` && link('원천세 신고', `${until(job.due)}. 연말정산 (A04)에 적을 숫자가 나옵니다`, () => go('report', { key: job.key })),
    ].filter(Boolean));
  }

  const view = screen(doing(called(one), '지난해 연말정산'), '',
    h('p.say', `${last}년에 뗀 세금과 실제로 낼 세금을 견주어, 2월 급여에서 돌려주거나 더 뗍니다.`),
    h('div.block', ways, paid, free, taken, typing),
    h('div.block', word, total, under), buttons, notes, how, send,
    h('h2', '함께 할 일'),
    jobs,
    h('p.small', '직원에게는 2월 말일까지 근로소득 원천징수영수증을 주고(소득세법 제143조), 홈택스에는 3월 10일까지 근로소득 지급명세서를 냅니다(소득세법 제164조). 세금은 국번 없이 ', tel('126'), '에 물어보세요. 세무 상담이 아닙니다.'));
  draw();
  return view;
}
