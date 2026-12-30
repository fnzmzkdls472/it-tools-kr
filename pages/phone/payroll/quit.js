// 그만두는 한 분이 떠날 때 할 일: 퇴직금이 얼마이고 언제까지 어디로 보내는지, 마지막 급여와 신고는 언제까지인지
// 퇴직금을 보낸 날을 적으면 '신고할 때 적을 것'의 원천세에 들어간다
import { full, isDay, korean, moveDay, moveMonth, parts, today } from '../core/day.js';
import { comma } from '../core/money.js';
import { copy } from '../core/send.js';
import { button, choice, dayField, field, go, h, longInput, textInput, toast } from '../core/ui.js';
import { PLAIN, isOld, retireTax } from '../../calc/severance-calc.js';
import { exact, letterOf, linesOf } from '../../calc/severance-words.js';
import { timeField } from '../../wage/calendar.js';
import { readTime, short, timeText } from '../../wage/month.js';
import { filings } from './filing.js';
import { dueOf, lastPays, leaving, quitOf, unsettled } from './leaving.js';
import { MAX, edges, lastDay, reckon, settlement } from './model.js';
import { bigWon, called, copyButton, doing, gone, link, mine, moneyRow, nameOf, redraw, screen, tel, tell, tick, until, won } from './parts.js';
import { edit, editPerson, personOf, setMonth, store } from './state.js';

const CALC = '/calc/severance-pay';
const LONG = 168 * 60; // 한 주는 168시간까지
const PLACES = [['irp', 'IRP 계좌'], ['bank', '보통 통장']];

const there = (text, at = '') => h('a', { href: `${CALC}${at}` }, text);
const span = ({ from, to, days, of }) => (days === of ? nameOf(from) : from === to ? korean(to) : `${korean(from)}부터 ${parts(to)[2]}일까지`);
const brief = x => (x.days === x.of || x.from === x.to ? span(x) : `${nameOf(x.from)} ${parts(x.from)[2]}~${parts(x.to)[2]}일`); // 좁은 칸 이름에 쓴다

// 퇴직금이 나오지 않는 까닭
const WHY = {
  first: () => '처음 나온 날을 고르면 퇴직금이 나옵니다.',
  early: ({ turn }) => `1년이 안 되어서 법으로 정한 퇴직금이 없습니다. ${full(turn)}까지 일하면 생깁니다.`,
  short: () => ['한 주에 15시간보다 적게 일하기로 해서 법으로 정한 퇴직금이 없습니다. 15시간 이상으로 정했던 때가 있으면 달라집니다. ', there('세는 법 보기', '#not')],
  week: () => '요일을 정하지 않은 분입니다. 한 주에 몇 시간 일하는지 적으면 퇴직금이 나옵니다.',
  pay: () => '시급이나 월급을 먼저 적으세요. \'약속 고치기\'에서 적습니다.',
  sum: () => ['급여를 금액으로 직접 적는 분은 ', there('퇴직금 계산기'), '에서 월급이나 시급을 적어 보세요.'],
  free: () => ['프리랜서로 적은 분이라 계산하지 않았습니다. 정한 시간에 나와서 시키는 일을 했으면 퇴직금이 있을 수 있습니다. ', h('a', { href: '/guide/part-time-monthly-pay#free' }, '직원인지 가르는 기준')],
};

// 통장으로 바로 보내면 떼는 세금. IRP 계좌로 보내면 떼지 않는다
const taxOf = (pay, years, irp) => (irp ? { tax: 0, local: 0 } : retireTax(pay, years));
const isIrp = ({ saved, pay }) => (saved.to || (pay > PLAIN ? 'irp' : 'bank')) === 'irp';

// 연말정산으로 가는 줄에 적을 말
function settleText(person) {
  const month = person.last.slice(0, 7);
  const { settle } = reckon(store.data, person, month);
  const { why, tax, local } = settlement(store.data, person);
  const sum = settle ? settle.sum : tax + local;
  const what = sum ? `${sum > 0 ? '더 뗄' : '돌려줄'} 세금 ${won(Math.abs(sum))}` : '돌려주거나 더 뗄 세금 없음';
  return settle ? `${nameOf(month)} 급여에 넣음. ${what}` : why ? '올해 뗀 세금을 다시 계산합니다' : `${what}. 아직 넣지 않았습니다`;
}

// 세무사에게 보낼 글
function report(person, r) {
  const { sent } = r.saved;
  const irp = sent ? sent.irp : isIrp(r);
  const { tax, local } = sent ?? taxOf(r.pay, r.years, irp);
  const place = sent ? '보낸 곳' : '보낼 곳';
  return [
    `${called(person)} 퇴직금`,
    r.first && `처음 나온 날: ${full(r.first)}`,
    `마지막으로 일한 날: ${full(r.last)}`,
    `퇴직금: ${won(sent ? sent.won : r.pay)}`,
    sent ? `보낸 날: ${full(sent.at)}` : `보낼 날: ${full(r.until)}까지`,
    irp ? `${place}: IRP 계좌, 세금을 떼지 않음` : `${place}: 통장, 소득세 ${won(tax)}, 지방소득세 ${won(local)}`,
    ...r.why ? [] : ['', '마지막 석 달 급여 (세금을 떼기 전)', ...r.list.map(x => `${span(x)}: ${won(x.won)}`)],
    !r.why && r.saved.bonus > 0 && `지난 1년 상여금: ${won(r.saved.bonus)}`,
    !r.why && r.saved.leave > 0 && `지난 1년 연차수당: ${won(r.saved.leave)}`,
  ].filter(x => typeof x === 'string' && (x || !r.why)).join('\n');
}

export function quit({ id }) {
  const one = personOf(id);
  if (!one?.last) {
    return gone();
  }
  const now = today();
  const { sent, bank, also, bonus, leave, loose, small, week } = quitOf(one);
  const read = () => leaving(store.data, personOf(id));
  const save = (values) => {
    editPerson(id, { quit: { ...personOf(id).quit, ...values } });
    draw();
  };
  // 보낸 것으로 적거나 되돌린다
  const mark = (value, said) => {
    const undo = edit(['people'], data => (data.people = data.people.map(x => (x.id === id ? { ...x, quit: { ...x.quit, sent: value } } : x))));
    redraw();
    tell(said, undo);
  };

  // ---- 모르는 것을 묻는 칸
  const first = dayField('처음 나온 날', one.first, { hint: '수습으로 일한 날부터입니다.' });
  first.input.addEventListener('input', () => {
    if (isDay(first.input.value)) {
      editPerson(id, edges(personOf(id), { first: first.input.value }));
      draw();
    }
  });
  const hours = field('한 주 시간', textInput(week ? short(week) : '', { inputmode: 'decimal', enterkeyhint: 'done', placeholder: '예: 20' }), { side: h('span.p-unit', '시간') });
  timeField(hours.input, LONG);
  hours.input.addEventListener('input', () => {
    const n = readTime(hours.input.value, LONG);
    if (Number.isNaN(n)) {
      hours.say('시간만 적으세요. 예: 18.5', true);
    }
    else {
      hours.say('');
      save({ week: n });
    }
  });

  // ---- 퇴직금과 보낼 곳
  const pay = h('dd');
  const total = h('dl.total', h('dt', '퇴직금'), pay);
  const when = h('p.p-sofar');
  const word = h('p.p-none');
  const to = choice('보낼 곳', PLACES, isIrp(read()) ? 'irp' : 'bank', value => save({ to: value }));
  const account = field('IRP 계좌', longInput(bank, { maxLength: MAX.bank, placeholder: '예: 가나은행 000-0000-0000', oninput: ({ target }) => save({ bank: target.value.trim() }) }), { hint: '직원이 은행이나 증권사에서 본인 이름으로 만든 계좌입니다.' });
  const area = h('textarea.copy', { 'readOnly': true, 'hidden': true, 'rows': 2, 'aria-label': '복사할 글' });
  const take = async (text, said) => toast(await copy(text, area) ? said : '여기서는 저절로 복사되지 않습니다. 아래의 글을 길게 눌러 복사하세요.');
  const send = h('div.p-pay');
  const late = h('p.notice');
  const box = h('div.block', first, hours, total, when, word, !sent && [to, account, send]);

  // ---- 보낸 뒤에는 보낸 날, 금액, 보낸 곳만 고친다
  const change = (values) => {
    const next = { ...quitOf(personOf(id)).sent, ...values };
    save({ sent: { ...next, ...taxOf(next.won, read().years, next.irp) } });
  };
  const at = sent && dayField('보낸 날', sent.at);
  at && at.input.addEventListener('input', () => isDay(at.input.value) && change({ at: at.input.value }));
  const sentBox = sent && h('div.block',
    at,
    moneyRow('보낸 퇴직금', sent.won || '', value => change({ won: value }), { hint: '세금을 떼기 전 금액입니다.', most: 1e9 }),
    choice('보낸 곳', PLACES, sent.irp ? 'irp' : 'bank', value => change({ irp: value === 'irp' })));
  // 여기서 계산하지 못한 퇴직금도 보냈으면 적을 수 있게 한다
  const byHand = h('p.small', '퇴직금을 따로 주었으면 ', button('button', '보낸 금액 적기', () => mark({ at: now, won: 0, irp: false, tax: 0, local: 0 }, '보낸 날과 금액을 적으세요.')), '. 원천세 신고에 적을 숫자에 들어갑니다.');

  // ---- 계산에 넣을 것
  const why = h('p.small');
  const [lines, sums] = [h('table.p-sums'), h('table.p-sums')];
  const how = h('details.p-fold', h('summary', '이렇게 계산했습니다'), why, lines, h('p.small', '평균임금에 넣은 석 달 급여'), sums,
    h('p.small', '퇴직연금에 든 가게나 마지막 석 달에 쉰 기간이 있는 분은 다르게 계산합니다. ', there('이 계산이 안 맞는 때', '#not')));
  const [months, extras] = [h('div'), h('div')];
  const loosely = h('div.p-ticks', tick('실적에 따라 달라지는 상여금입니다', loose, value => save({ loose: value })));
  const before = h('div.p-ticks', tick('2012년까지 직원이 5명이 안 됐습니다', small, value => save({ small: value })));
  const more = h('details.p-fold', { open: Boolean(also.length || bonus || leave) }, h('summary', '상여금, 연차수당, 급여대장에 없는 급여'),
    extras,
    h('div.block',
      months,
      moneyRow('지난 1년 상여금', bonus || '', value => save({ bonus: value }), { placeholder: '없으면 비워 두세요', hint: '주기로 정해 둔 것만 더하세요. 명절에 마음으로 준 돈은 넣지 않습니다.' }),
      loosely,
      moneyRow('지난 1년 연차수당', leave || '', value => save({ leave: value }), { placeholder: '없으면 비워 두세요', hint: '지난해에 못 쓴 연차를 돈으로 준 것입니다. 그만두면서 주는 것은 넣지 않습니다.' }),
      before));

  // 급여대장에 없는 달의 급여와, 더 준 돈. 적거나 누르는 사이에 칸이 바뀌지 않게, 들어갈 것이 달라졌을 때만 다시 만든다
  const drawn = new Map();
  function fill(into, key, make) {
    if (drawn.get(into) !== key) {
      drawn.set(into, key);
      into.replaceChildren(...key ? make() : []);
    }
  }
  function drawMore(list) {
    const lacks = list.filter(x => x.ours === undefined);
    fill(months, lacks.map(x => x.from).join(), () => lacks.map(x => moneyRow(`${brief(x)} 급여`, x.own ?? '', (value, typed) => {
      const { [x.from]: _, ...rest } = quitOf(personOf(id)).paid;
      save({ paid: typed ? { ...rest, [x.from]: value } : rest });
    }, { placeholder: comma(x.plain), hint: '세금을 떼기 전 금액입니다. 비워 두면 정한 대로 준 것으로 계산합니다.' })));
    const gifts = list.flatMap(x => x.more.map(y => ({ ...y, from: x.from })));
    fill(extras, gifts.map(x => x.key).join(), () => [
      h('p.small', '석 달 사이에 더 준 돈입니다. 일한 몫으로 준 것이면 고르세요.'),
      h('div.block', h('div.p-ticks', gifts.map(x => tick(`${nameOf(x.from)} ${x.what || '더 준 돈'} ${won(x.won)}`, x.on, (on) => {
        save({ also: read().list.flatMap(y => y.more).filter(y => (y.key === x.key ? on : y.on)).map(y => y.key) });
      })))),
      h('p.small', '정해 두고 주는 상여금은 아래의 칸에 1년치를 적으세요. 달마다 똑같이 준 수당은 ', there('퇴직금 계산기'), '에서 월급에 더해 계산하세요.'),
    ]);
  }

  function drawHow(r) {
    why.textContent = Math.abs(r.average - r.usual) < 0.005 ? '하루치는 통상임금과 평균임금이 같습니다.' : `하루치는 ${r.byUsual ? '통상임금이 평균임금' : '평균임금이 통상임금'}보다 많아서 ${r.byUsual ? '통상' : '평균'}임금으로 계산했습니다.`;
    const row = (name, small, value, all) => h(all ? 'tr.all' : 'tr', h('td', name, small && h('small', small)), h('td', value));
    const source = x => [x.ours !== undefined ? '급여대장에 적은 급여' : x.own !== undefined ? '적은 금액' : '정한 대로 준 것으로 봄', ...x.more.filter(y => y.on).map(y => y.what || '더 준 돈')].join(', ');
    lines.replaceChildren(...linesOf(r.who, r).map(([name, value, small], i, list) => row(name, small, value, i === list.length - 1)));
    sums.replaceChildren(
      ...r.list.map(x => row(span(x), source(x), won(x.won))),
      ...[['상여금', r.saved.bonus], ['연차수당', r.saved.leave]].filter(([, n]) => n > 0).map(([name, n]) => row(name, `${won(n)}의 12분의 3`, exact(n / 4))),
      row('모두', `${r.span}일`, exact(r.sum), true));
  }

  // ---- 함께 할 일. 누르면 그 화면으로 간다
  const jobs = h('div.more');
  function drawJobs(r) {
    const due = until(dueOf(r));
    const all = filings(store.data, now);
    const [lost, tax] = [all.find(x => x.key === `gone:${id}`), all.find(x => x.kind === 'tax' && x.quits.some(({ person }) => person.id === id))];
    const person = personOf(id);
    jobs.replaceChildren(...[
      (unsettled(store.data, person) || reckon(store.data, person, person.last.slice(0, 7)).settle) && link('연말정산', settleText(person), () => go('settle', { id })),
      ...lastPays(store.data, personOf(id)).map(x => link(`${nameOf(x.month)} 급여`, x.paid
        ? `${korean(x.paid.at)}에 이체함${x.rest > 0 ? `, 더 보낼 돈 ${won(x.rest)}` : ''}`
        : `${won(x.net)}. ${x.late ? `급여 주는 날은 ${korean(x.payday)}이지만 ${due} 보냅니다` : `급여 주는 날 ${korean(x.payday)}`}`, () => {
        setMonth(x.month);
        go('who', { id });
      })),
      r.five && r.why !== 'free' && link('남은 연차를 돈으로 주기', `못 쓴 연차도 ${due} 줍니다. 연차 계산기에서 금액을 봅니다`, () => (location.href = '/calc/annual-leave')),
      lost && link('4대보험 상실 신고', lost.done ? `${korean(lost.done.at)}에 신고한 것으로 적음` : until(lost.due), () => go('report', { key: lost.key })),
      tax && link('원천세 신고', tax.done && !tax.moved ? `${korean(tax.done.at)}에 신고한 것으로 적음` : `${until(tax.due)}. 퇴직소득 (A22)에 적을 숫자가 나옵니다`, () => go('report', { key: tax.key })),
    ].filter(Boolean));
  }

  const notes = h('div', { role: 'status' });
  const after = h('p.small');
  const letter = copyButton('button.btn.line', '직원에게 보낼 글 복사하기', () => letterOf(read().who, read(), called(personOf(id)), quitOf(personOf(id)).sent), '복사했습니다.');
  const paper = copyButton('button.btn.line', '세무사에게 보낼 글 복사하기', () => report(personOf(id), read()), '복사했습니다.');

  function draw() {
    const r = read();
    const person = personOf(id);
    const { saved, saved: { sent: done } } = r;
    const ok = !r.why;
    const due = dueOf(person);
    first.hidden = !(r.why === 'first' || (!one.first && (ok || r.why === 'early' || done)));
    hours.hidden = !r.ask;
    if (!hours.classList.contains('wrong')) {
      hours.say(r.pace ? `급여대장에 적은 시간으로는 한 주 평균 ${timeText(Math.round(r.pace / 15) * 15)}입니다.` : '쉬는 시간은 빼세요.');
    }
    total.hidden = when.hidden = !ok && !done;
    pay.replaceChildren(...bigWon(done ? done.won : r.pay ?? 0));
    when.replaceChildren(h('span', !done
      ? `${full(due)}까지 보냅니다`
      : done.won ? `${korean(done.at)}에 ${done.irp ? 'IRP 계좌로' : '통장으로'} 보냄${done.tax ? `, 뗀 세금 ${won(done.tax + done.local)}` : ''}` : '보낸 금액을 적으세요'));
    word.hidden = ok || Boolean(done);
    word.replaceChildren(...[WHY[r.why]?.(r) ?? ''].flat());
    byHand.hidden = ok || Boolean(done) || r.why === 'first';
    [to, send, how, more].forEach(x => (x.hidden = !ok));
    paper.hidden = done ? !done.won : !ok;
    letter.hidden = !ok || paper.hidden;

    if (ok && !done) {
      const irp = isIrp(r);
      const { tax, local } = taxOf(r.pay, r.years, irp);
      const net = r.pay - tax - local;
      const where = irp ? saved.bank : person.bank;
      account.hidden = !irp;
      to.say(irp
        ? '세금을 떼지 않고 그대로 보냅니다.'
        : [r.pay > PLAIN ? '300만 원이 넘는 퇴직금은 55세가 지나서 그만두는 분처럼 정해진 때에만 통장으로 보냅니다.' : '300만 원까지는 보통 통장으로 보내도 됩니다.', tax ? `소득세 ${won(tax)}과 지방소득세 ${won(local)}을 떼고 보냅니다.` : '뗄 세금은 없습니다.'].join(' '));
      send.replaceChildren(...[
        tax > 0 && h('p.p-who', '보낼 돈', h('b', won(net))),
        !irp && (person.bank ? h('p', mine(person.bank)) : h('p.small', '계좌를 적지 않았습니다. ', button('button', '적기', () => go('person', { id })))),
        h('div.p-do',
          where && button('button', '계좌 복사', () => take(where, '계좌를 복사했습니다.')),
          button('button', '금액 복사', () => take(String(net), `${won(net)}을 복사했습니다.`)),
          button('button.p-sent', '보냄', () => mark({ at: today(), won: r.pay, irp, tax, local }, '퇴직금을 보낸 것으로 적었습니다.'))),
      ].filter(Boolean));
    }
    else {
      account.hidden = true;
    }

    const gifts = ok ? r.list.flatMap(x => x.more.filter(y => !y.on).map(y => `${nameOf(x.from)} ${y.what || '더 준 돈'} ${won(y.won)}`)) : [];
    const lacks = ok ? r.list.filter(x => x.ours === undefined && x.own === undefined) : [];
    if (ok) {
      loosely.hidden = !saved.bonus;
      before.hidden = !isOld(r.first);
      drawMore(r.list);
      drawHow(r);
    }
    const tomorrow = korean(moveDay(due, 1));
    late.hidden = !ok || Boolean(done) || now <= due;
    late.textContent = `보낼 날이 지났습니다. 지금 보내세요. ${tomorrow}부터 연 20% 이자가 붙습니다(근로기준법 제37조).`;
    notes.replaceChildren(...[
      ok && !done && person.last >= now && '아직 마지막 날이 지나지 않았습니다. 금액이 더 바뀔 수 있습니다.',
      done?.won > 0 && ok && r.pay !== done.won && `지금 계산한 퇴직금은 ${won(r.pay)}입니다. ${r.pay > done.won ? `${won(r.pay - done.won)}이 모자랍니다.` : `${won(done.won - r.pay)}을 더 보냈습니다.`}`,
      done?.won > 0 && done.at > due && `14일이 지나서 보냈으면 ${tomorrow}부터 보낸 날까지 연 20% 이자도 줍니다(근로기준법 제37조).`,
      r.mixed && ['한 주 15시간보다 적게 정했던 때가 있습니다. 그 기간은 빼고 셀 수도 있습니다. ', there('세는 법 보기', '#not')],
      lacks.length > 0 && !done && `${lacks.map(span).join(', ')} 급여는 급여대장에 없어서 정한 대로 주었다고 보았습니다. 실제로 준 금액을 알면 아래에 적으세요.`,
      gifts.length > 0 && !done && `${gifts.join(', ')}은 넣지 않았습니다. 넣을 것이면 아래에서 고르세요.`,
    ].filter(Boolean).map(text => h('p.small', text)));
    drawJobs(r);
    const month = moveMonth((done?.at ?? now).slice(0, 7), 1);
    after.textContent = [
      done?.won > 0 && `${korean(lastDay(month))}까지 퇴직소득 원천징수영수증을 직원에게 줍니다.`,
      done?.won > 0 && done.irp && '은행이나 증권사에도 지급명세서를 바로 보냅니다(소득세법 시행령 제202조의3).',
      ok && !done && '퇴직금을 보낸 날을 적으면 원천세 신고에 적을 숫자도 나옵니다.',
    ].filter(Boolean).join(' ');
    after.hidden = !after.textContent;
  }

  const view = screen(doing(called(one), '그만둘 때 할 일'), '',
    h('p.say', `${full(one.last)}까지 나옵니다. `, button('button.plain', '고치기', () => go('person', { id }))),
    late, box, sentBox, byHand, area,
    sent && button('button.plain', '안 보낸 것으로', () => mark(null, '퇴직금을 아직 보내지 않은 것으로 바꿨습니다.')),
    notes, more, how, letter, paper,
    h('h2', '함께 할 일'),
    jobs,
    after,
    h('p.small', '퇴직금은 ', tel('1350'), ', 세금은 ', tel('126'), '에 물어보세요. 법률이나 세무 상담이 아닙니다.'));
  draw();
  return view;
}
