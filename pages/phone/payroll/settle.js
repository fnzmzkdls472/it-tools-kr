// 그만두는 달의 연말정산(중도퇴사): 한 해의 세금을 다시 계산해서 그동안 뗀 것과 견주고, 마지막 급여에 넣는다
// 넣으면 그달의 실수령액과 명세서, '신고할 때 적을 것'의 원천세(A02)와 지방소득세가 함께 바뀐다
import { full, isDay, korean, moveMonth, today } from '../core/day.js';
import { comma } from '../core/money.js';
import { button, choice, dayField, go, h } from '../core/ui.js';
import { RATES } from '../../calc/severance-calc.js';
import { SELF, tens } from '../../calc/settle-calc.js';
import { filings } from './filing.js';
import { quitOf, unsettled } from './leaving.js';
import { edges, entryOf, lastDay, reckon, settlement } from './model.js';
import { bigWon, called, copyButton, doing, gone, link, moneyRow, nameOf, redraw, screen, tel, tell, until, won } from './parts.js';
import { edit, editPerson, personOf, setMonth, store } from './state.js';

const size = n => won(Math.abs(n));
const does = (n, back, more) => (n > 0 ? more : back); // 돌려줄 것인지, 더 뗄 것인지
const yearText = ({ last }) => `${Number(last.slice(0, 4))}년`;
const monthsText = ([from, to]) => (from === to ? `${nameOf(from)}에` : `${nameOf(from)}부터 ${nameOf(to)}까지`);

// 마지막 급여를 주는 화면들에 보일 말. 연말정산을 넣었거나 넣을 것이 없으면 null
export function settleTip(person, month) {
  if (!person.last.startsWith(month) || !unsettled(store.data, person)) {
    return null;
  }
  const { why, tax, local } = settlement(store.data, person);
  const sum = tax + local;
  return [
    h('b', '마지막 급여를 줄 때는 연말정산도 합니다. '),
    why ? '' : sum ? `${does(sum, '돌려줄', '더 뗄')} 세금이 ${size(sum)}입니다. ` : '돌려주거나 더 뗄 세금은 없습니다. ',
    button('button', why ? '계산하기' : '보고 넣기', () => go('settle', { id: person.id }), { 'aria-label': `${called(person)} 님의 연말정산 ${why ? '계산하기' : '보고 넣기'}` }),
  ];
}

// 계산하지 못하는 까닭
const WHY = {
  away: () => '급여대장에 없는 달에 그만둔 분이라 계산하지 못합니다.',
  free: () => '프리랜서로 적은 분은 연말정산을 하지 않습니다. 본인이 다음 해 5월에 종합소득세를 신고합니다.',
  none: () => '아무것도 떼지 않는 것으로 고른 분이라 계산하지 않았습니다. 일용직은 연말정산을 하지 않습니다.',
  lack: ({ lack: [from, to] }, { first, last }) => `${yearText({ last })} 급여가 급여대장에 모두 있지 않습니다. ${first ? '' : `${yearText({ last })}에 처음 나온 분이면 처음 나온 날을 고르세요. 전부터 다닌 분이면 `}${monthsText([from, to])} 준 급여와 뗀 세금을 적으세요.`,
  pay: (_, { last }) => `${yearText({ last })}에 준 급여가 없습니다. 급여를 먼저 적으세요.`,
};

// 과세표준에 세율을 곱하는 말: '1,400만 원까지 840,000원, 넘은 돈의 15%'
function rateText(base) {
  const [from, below, rate] = RATES.find(([x]) => base > x) ?? RATES[RATES.length - 1];
  return from ? `${comma(from / 1e4)}만 원까지 ${won(below)}, 넘은 돈의 ${rate}%` : `과세표준의 ${rate}%`;
}

// 계산한 차례. [이름, 작은 글, 금액, 합계인지]
function stepsOf(person, { year, taken, tax, local, list, lack }) {
  const when = yearText(person);
  const more = year.due - taken.tax;
  const from = lack ? lack[0] : list[0].month;
  return [
    [`${when} 급여`, `${monthsText([from, person.last.slice(0, 7)])} 준 것. 식대처럼 세금이 안 붙는 돈은 뺐습니다`, won(year.pay)],
    ['근로소득공제', '소득세법 제47조', won(-year.work)],
    ['본인 공제', '몇 달만 다녔어도 그대로 뺍니다', won(-Math.min(SELF, year.pay - year.work))],
    ['세금을 매길 돈', '과세표준', won(year.base)],
    ['세율을 곱한 세금', rateText(year.base), won(year.whole)],
    ['근로소득세액공제', '소득세법 제59조', won(-year.credit)],
    ['표준세액공제', '13만 원까지', won(-year.plain)],
    [`${when} 소득세`, '결정세액', won(year.due), true],
    ['그동안 뗀 소득세', '', won(-taken.tax)],
    [does(tax, '돌려줄 소득세', '더 뗄 소득세'), more > 0 && !tax ? '1,000원이 안 되는 돈은 더 떼지 않습니다(소득세법 제86조)' : more % 10 ? '10원이 안 되는 돈은 버렸습니다' : '', size(tax), true],
    [`${when} 지방소득세`, '소득세의 10%', won(Math.floor(year.due / 10))],
    ['그동안 뗀 지방소득세', '', won(-taken.local)],
    [does(local, '돌려줄 지방소득세', '더 뗄 지방소득세'), '', size(local), true],
  ];
}

// ---- 직원에게 보낼 글과 세무사에게 보낼 글. now 는 마지막 급여에 넣은 것이나, 넣을 것
const REST = '본인 공제와 표준세액공제만 넣은 금액입니다.';
function letter(person, r, { tax, local, sum, own }) {
  const [when, month] = [yearText(person), nameOf(person.last)];
  const next = `${Number(person.last.slice(0, 4)) + 1}년 5월`;
  return [
    `${called(person)} 님, ${when} 세금을 다시 계산했습니다(그만두는 달의 연말정산).`,
    '',
    ...own ? [] : [`${when} 급여: ${won(r.year.pay)} (식대처럼 세금이 안 붙는 돈은 뺌)`, `${when} 소득세: ${won(r.year.due)}`, `그동안 뗀 소득세: ${won(r.taken.tax)}`],
    `${does(sum, '돌려드리는', '더 떼는')} 세금: ${size(sum)} (소득세 ${size(tax)}, 지방소득세 ${size(local)})`,
    '',
    sum ? `${month} 급여${does(sum, '에 더해 드립니다.', '에서 뺍니다.')}` : `${month} 급여는 달라지지 않습니다.`,
    !own && r.year.due > 0 && `${REST} 가족, 보험료, 의료비, 카드값 같은 공제는 ${next}에 종합소득세를 신고하면서 받으실 수 있습니다.`,
    `${when}에 다른 곳에 취직하시면 근로소득 원천징수영수증을 그곳에 내세요.`,
  ].filter(x => typeof x === 'string').join('\n');
}
function paper(person, r, { tax, local, own }) {
  const months = r.list.map(({ month, now }) => `${nameOf(month)}: 급여 ${won(now.gross)}${now.gross > now.taxed ? ` (비과세 ${won(now.gross - now.taxed)})` : ''}, 소득세 ${won(now.out.tax)}, 지방소득세 ${won(now.out.local)}`);
  const { before } = quitOf(person);
  return [
    `${called(person)} 중도퇴사 연말정산`,
    person.first && `처음 나온 날: ${full(person.first)}`,
    `마지막으로 일한 날: ${full(person.last)}`,
    `${does(tax, '돌려줄 소득세', '더 뗄 소득세')}: ${size(tax)}`,
    `${does(local, '돌려줄 지방소득세', '더 뗄 지방소득세')}: ${size(local)}`,
    own ? '홈택스나 세무사가 계산한 금액을 적은 것입니다.' : `${yearText(person)} 소득세(결정세액): ${won(r.year.due)}. ${REST}`,
    '',
    r.lack && `${monthsText(r.lack)} 준 급여(급여대장에 없음): ${'won' in before ? `${won(before.won)}, 소득세 ${won(before.tax ?? 0)}, 지방소득세 ${won(before.local ?? tens((before.tax ?? 0) / 10))}` : '적지 않음'}`,
    ...months,
    `모두: 급여 ${won(r.gross)}, 소득세 ${won(r.taken.tax)}, 지방소득세 ${won(r.taken.local)}`,
  ].filter(x => typeof x === 'string').join('\n');
}

export function settle({ id }) {
  const one = personOf(id);
  if (!one?.last) {
    return gone();
  }
  const month = one.last.slice(0, 7);
  const [when, name] = [yearText(one), nameOf(month)];
  const read = () => settlement(store.data, personOf(id));
  const putIn = () => reckon(store.data, personOf(id), month); // 연말정산을 넣은 마지막 급여
  const start = read();
  const typed = Object(quitOf(one).settle); // 홈택스나 세무사가 계산한 금액
  const save = (values) => {
    editPerson(id, { quit: { ...personOf(id).quit, ...values } });
    draw();
  };
  const mark = (value, said) => {
    const undo = edit(['people'], data => (data.people = data.people.map(x => (x.id === id ? { ...x, quit: { ...x.quit, settle: value } } : x))));
    redraw();
    tell(said, undo);
  };

  // ---- 급여대장에 없는 급여
  const first = dayField('처음 나온 날', one.first, { hint: `${when}에 처음 나왔거나, 그동안의 급여를 정한 대로 주었으면 이날만 골라도 됩니다.` });
  first.input.addEventListener('input', () => {
    if (isDay(first.input.value)) {
      editPerson(id, edges(personOf(id), { first: first.input.value }));
      draw();
    }
  });
  const before = quitOf(one).before;
  const rest = (key, label, hint, most) => moneyRow(label, before[key] ?? '', (value, own) => {
    const { [key]: _, ...others } = quitOf(personOf(id)).before;
    save({ before: own ? { ...others, [key]: value } : others });
  }, { hint, most });
  const old = start.lack && {
    won: rest('won', `${monthsText(start.lack)} 준 급여`, '세금을 떼기 전 금액입니다. 식대처럼 세금이 안 붙는 돈은 빼세요.', 1e9),
    tax: rest('tax', '거기서 뗀 소득세', '', 1e8),
    local: rest('local', '거기서 뗀 지방소득세', '비워 두면 소득세의 10%로 계산합니다.', 1e8),
  };
  const asks = h('div', !one.first && first, old && Object.values(old));

  // ---- 금액과 단추
  const pay = h('dd');
  const title = h('dt');
  const total = h('dl.total', title, pay);
  const under = h('p.p-sofar');
  const word = h('p.p-none');
  const box = h('div.block', word, asks, total, under);
  const buttons = h('div');
  const notes = h('div', { role: 'status' });

  // ---- 계산한 차례와 달마다의 급여
  const lines = h('table.p-sums');
  const heading = h('summary');
  const how = h('details.p-fold', heading, lines);
  const each = h('div.list');
  const months = h('details.p-fold', h('summary', '달마다 준 급여와 뗀 세금'), h('p.small', '고치지 않은 달은 정한 대로 준 것으로 계산합니다. 실제로 준 금액이나 뗀 세금과 다르면 그달을 눌러 고치세요.'), h('div.block', each));

  // ---- 홈택스나 세무사가 계산한 금액
  let sign = does((typed.tax ?? 0) + (typed.local ?? 0), -1, 1);
  const own = { tax: 'tax' in typed ? Math.abs(typed.tax) : undefined };
  own.local = 'local' in typed && Math.abs(typed.local) !== tens((own.tax ?? 0) / 10) ? Math.abs(typed.local) : undefined;
  function keep() {
    const { tax, local } = own;
    const some = tax !== undefined || local !== undefined;
    save({ settle: some && { tax: sign * (tax ?? 0) + 0, local: sign * (local ?? tens((tax ?? 0) / 10)) + 0 } });
  }
  const ownRow = (key, label) => moneyRow(label, own[key] ?? '', (value, some) => {
    own[key] = some ? value : undefined;
    keep();
  }, { most: 1e8 });
  const [ownTax, ownLocal] = [ownRow('tax', '소득세'), ownRow('local', '지방\u200B소득세')];
  const back = button('button.plain', '급여대장이 계산한 금액으로 되돌리기', () => mark(!start.why, '급여대장이 계산한 금액으로 바꿨습니다.'));
  const byHand = h('details.p-fold', { open: 'tax' in typed }, h('summary', '홈택스나 세무사가 계산한 금액이 있으면'),
    h('p.small', '직원이 공제신고서를 냈으면 가족, 보험료, 의료비까지 넣어 계산한 금액이 따로 있습니다. 여기에 적으면 그 금액을 급여에 넣습니다.'),
    h('div.block', choice('어느 쪽인지', [[-1, '돌려줄 세금'], [1, '더 뗄 세금']], sign, (value) => {
      sign = value;
      keep();
    }), ownTax, ownLocal),
    back);

  // ---- 함께 할 일
  const jobs = h('div.more');
  const texts = h('p.small');
  const send = copyButton('button.btn.line', '직원에게 보낼 글 복사하기', () => letter(personOf(id), read(), putIn().settle ?? { ...read(), sum: read().tax + read().local }), '복사했습니다.');
  const report = copyButton('button.btn.line', '세무사에게 보낼 글 복사하기', () => paper(personOf(id), read(), putIn().settle ?? read()), '복사했습니다.');

  function draw() {
    const [r, person] = [read(), personOf(id)];
    const { why } = r;
    const now = putIn();
    const mine = now.settle; // 마지막 급여에 넣은 것
    const { tax, local } = mine ?? (why ? {} : r);
    const known = tax !== undefined;
    const sum = known && tax + local;
    const mixed = tax * local < 0; // 하나는 돌려주고 하나는 더 뗀다
    const { paid, sent } = entryOf(store.data, id, month);

    old && Object.values(old).forEach(row => (row.hidden = !r.lack || ['away', 'free', 'none'].includes(why)));
    first.hidden = ['away', 'free', 'none'].includes(why) || !(start.lack ?? r.lack);
    if (old) {
      const { tax: taken } = quitOf(person).before;
      old.local.input.placeholder = taken ? comma(tens(taken / 10)) : '';
    }
    total.hidden = under.hidden = !known;
    word.hidden = known;
    word.textContent = known ? '' : WHY[why](r, person);
    title.textContent = does(sum, '돌려줄 세금', '더 뗄 세금');
    pay.replaceChildren(...bigWon(Math.abs(sum || 0)));
    under.replaceChildren(...known ? [['소득세', tax], ['지방소득세', local]].map(([label, n]) => h('span', `${mixed ? does(n, '돌려줄 ', '더 뗄 ') : ''}${label} ${size(n)}`)) : []);

    buttons.replaceChildren(...!known
      ? []
      : mine
        ? [h('p.say', `${sum ? `${name} 급여에 넣었습니다. 실수령액은 ${won(now.net)}입니다. ` : '돌려주거나 더 뗄 세금이 없습니다. 원천세 신고에 0원으로 넣었습니다. '}`, button('button.plain', '빼기', () => mark(false, `${name} 급여에서 연말정산을 뺐습니다.`)))]
        : [button('button.btn', sum ? `${name} 급여에 넣기` : '원천세 신고에 넣기', () => mark(true, sum ? `${name} 급여에 넣었습니다.` : '원천세 신고에 0원으로 넣었습니다.'))]);

    notes.replaceChildren(...[
      known && !mine && !sum && '돌려주거나 더 뗄 세금은 없지만, 연말정산을 한 것은 원천세 신고에 적습니다.',
      known && !mine?.own && r.lack && !('tax' in quitOf(person).before) && `${monthsText(r.lack)} 뗀 소득세를 적지 않아서 0원으로 계산했습니다.`,
      mine && paid && now.net !== paid.won && `${name} 급여는 ${korean(paid.at)}에 ${won(paid.won)}을 이체한 것으로 적혀 있습니다. ${now.net > paid.won ? `${won(now.net - paid.won)}을 더 보내세요.` : `${won(paid.won - now.net)}을 더 보냈습니다.`}`,
      mine && sent && now.net !== sent.won && `명세서를 보낸 뒤에 금액이 달라졌습니다(그때 ${won(sent.won)}). 다시 보내세요.`,
      mine?.own && !why && (r.tax !== tax || r.local !== local) && `적은 금액을 넣었습니다. 급여대장이 계산하면 ${does(r.tax + r.local, '돌려줄', '더 뗄')} 세금이 ${size(r.tax + r.local)}입니다.`,
      mine?.own && !why && -tax > r.taken.tax && `그동안 뗀 소득세는 ${won(r.taken.tax)}입니다. 돌려줄 소득세가 그보다 많으니 금액을 다시 보세요.`,
      known && !mine?.own && (r.year.due > 0
        ? '직원이 공제신고서를 내지 않으면 본인 공제와 표준세액공제만 넣습니다(소득세법 제137조). 빠진 공제는 직원이 다음 해 5월에 종합소득세를 신고하면서 받을 수 있습니다.'
        : sum < 0 && `${when} 소득세가 0원이라 뗀 세금을 모두 돌려줍니다.`),
      known && month.slice(5) < '03' && person.first < `${month.slice(0, 4)}-01-01` && '지난해 급여의 연말정산은 이것과 따로 2월 말일까지 합니다.',
    ].filter(Boolean).map(text => h('p.small', text)));

    how.hidden = Boolean(why);
    heading.textContent = mine?.own ? '급여대장은 이렇게 계산했습니다' : '이렇게 계산했습니다';
    if (!why) {
      lines.replaceChildren(...stepsOf(person, r).map(([label, small, value, all]) => h(all ? 'tr.all' : 'tr', h('td', label, small && h('small', small)), h('td', value))));
    }
    months.hidden = !r.list?.length || ['free', 'none'].includes(why);
    each.replaceChildren(...(months.hidden ? [] : r.list).map(x => button('button.line', [
      h('span.buyer', h('b', nameOf(x.month)), h('small', `소득세\u00A0${won(x.now.out.tax)}, 지방소득세\u00A0${won(x.now.out.local)}`)),
      h('span.sums', h('b', won(x.now.gross))),
    ], () => {
      setMonth(x.month);
      go('who', { id });
    })));
    byHand.hidden = ['away', 'free', 'none'].includes(why);
    back.hidden = !mine?.own;
    ownLocal.input.placeholder = own.tax ? comma(tens(own.tax / 10)) : '';

    // ---- 함께 할 일
    const job = mine && filings(store.data, today()).find(x => x.kind === 'tax' && x.leavers.some(y => y.person.id === id));
    jobs.replaceChildren(...[
      link(`${name} 급여`, `실수령액 ${won(now.net)}`, () => {
        setMonth(month);
        go('who', { id });
      }),
      job && link('원천세 신고', `${until(job.due)}. 중도퇴사 (A02)에 적을 숫자가 나옵니다`, () => go('report', { key: job.key })),
    ].filter(Boolean));
    texts.hidden = !known;
    texts.textContent = `${sum ? does(sum, '돌려준 세금은 가게가 낼 원천세에서 뺍니다. ', '더 뗀 세금은 원천세를 낼 때 함께 냅니다. ') : ''}직원에게는 ${paid ? `${korean(lastDay(moveMonth(paid.at.slice(0, 7), 1)))}까지` : '마지막 급여를 준 달의 다음 달 말일까지'} 근로소득 원천징수영수증을 줍니다(소득세법 제143조). 새 직장에서 연말정산을 할 때 씁니다.`;
    send.hidden = report.hidden = !known;
  }

  const view = screen(doing(called(one), '그만두는 달의 연말정산'), '',
    h('p.say', `${when}에 뗀 세금과 실제로 낼 세금을 견주어, 마지막 급여에서 돌려주거나 더 뗍니다.`),
    box, buttons, notes, how, months, byHand, send, report,
    h('h2', '함께 할 일'),
    jobs, texts,
    h('p.small', '세금은 국번 없이 ', tel('126'), '에 물어보세요. 세무 상담이 아닙니다.'));
  draw();
  return view;
}
