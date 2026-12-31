// 한 분과 정한 것: 시급이나 월급, 나오는 요일, 떼는 돈, 계좌. 적는 대로 저장된다
import { back, button, choice, dayField, field, finish, forget, go, h, longInput, textInput } from '../core/ui.js';
import { timeField } from '../../wage/calendar.js';
import { readTime, short, timeText } from '../../wage/month.js';
import { ageSay, cutSay } from '../../wage/words.js';
import { CUTS, MAX, WAYS, at, edges, reckon, usualCut } from './model.js';
import { DAYS, autoSaved, beforeWriting, called, gone, lowText, moneyRow, moveOut, picker, redraw, screen, sinceMonth, tell, tick, won } from './parts.js';
import { dropBlank, edit, editPerson, month, personOf, store } from './state.js';

const total = list => list.reduce((a, b) => a + b, 0);
const span = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

// 나오는 요일과 하루 시간. save(요일마다의 분) 을 부른다. 요일만 고르고 시간을 적지 않았으면 0 이다
function weekRows(hours, save) {
  const on = hours.map(Boolean);
  const kinds = new Set(hours.filter(Boolean));
  let vary = kinds.size > 1;
  const say = h('p.p-say', { role: 'status' });
  const time = (label, value, side) => {
    const input = h('input', { 'type': 'text', 'inputmode': 'decimal', 'enterkeyhint': 'done', 'autocomplete': 'off', 'value': value ? short(value) : '', 'aria-label': label });
    timeField(input);
    input.addEventListener('input', read);
    return side ? field(label, input, { side: h('span.p-unit', side) }) : input;
  };
  const one = time('하루 시간', vary ? 0 : [...kinds][0], '시간');
  const own = DAYS.map((name, k) => time(`${name}요일 시간`, hours[k]));
  const days = DAYS.map((name, k) => h('input', {
    'type': 'checkbox',
    'checked': on[k],
    'aria-label': `${name}요일`,
    'onchange': ({ target }) => {
      own[k].value = target.checked && !readTime(own[k].value) ? one.input.value : own[k].value;
      read();
    },
  }));
  own.forEach((input, k) => input.addEventListener('input', () => { // 시간을 적으면 그 요일을 고른 것이고, 비우거나 0 을 적으면 뺀 것이다
    days[k].checked = readTime(input.value) !== 0;
    read();
  }));
  const each = h('div.p-each', own);

  function read() {
    const list = days.map(({ checked }, k) => (checked ? readTime((vary ? own[k] : one.input).value) : 0));
    const wrong = list.some(Number.isNaN);
    const all = total(list);
    const lacks = days.some(x => x.checked) && !all;
    one.hidden = vary;
    each.hidden = !vary;
    own.forEach((input, k) => input.classList.toggle('rest', !days[k].checked));
    say.classList.toggle('minus', wrong || lacks);
    say.textContent = wrong
      ? '시간만 적으세요. 예: 4.5 또는 4:30'
      : lacks
        ? '하루에 몇 시간인지 적으세요.'
        : all ? `한 주 ${timeText(all)}입니다.` : '요일을 정하지 않았으면 비워 두고, 달력에서 일한 날을 눌러 적으세요.';
    if (!wrong) {
      save(list);
    }
  }
  const box = h('div.p-week',
    h('fieldset', h('legend', '나오는 요일'), h('div', days.map((input, k) => h('label', input, h('span', DAYS[k]))))),
    each, one,
    tick('요일마다 시간이 다릅니다', vary, (value) => {
      vary = value;
      if (vary) {
        own.forEach((input, k) => (input.value = days[k].checked ? one.input.value || input.value : ''));
      }
      else {
        one.input.value ||= own.find((_, k) => days[k].checked)?.value ?? '';
      }
      read();
    }),
    say);
  return { box, start: read };
}

// 지우는 단추. 달마다 적은 것도 함께 지운다. 그만둔 분은 마지막 날만 적으면 되므로 그 말을 먼저 한다
function remove(person) {
  const undo = edit(['people', 'months'], (data) => {
    data.people = data.people.filter(one => one.id !== person.id);
    data.months = Object.fromEntries(Object.entries(data.months).map(([key, { who: { [person.id]: _, ...who }, ...rest }]) => [key, { ...rest, who }]));
  });
  forget();
  back(Number.POSITIVE_INFINITY);
  tell(`${called(person)} 님을 지웠습니다.`, undo);
}

// fresh: 방금 새로 적기 시작한 분. 다 적으면 달력으로 간다
export function person({ id, fresh = false }) {
  const one = personOf(id);
  if (!one) {
    return gone();
  }
  const when = month();
  const base = one.terms;
  const first = at(base, when);
  let terms = base;
  // 처음 나온 날이 적어 넣은 달보다 앞이면 앞의 달에도 약속이 있어야 한다. 늘 앞에 더하기 전의 것에서 다시 셈해서, 날짜를 잘못 골랐다가 고쳐도 남는 것이 없다
  const keep = (change = {}) => editPerson(id, { terms, ...edges({ ...personOf(id), terms }, change) });
  const { ask, put } = sinceMonth(base, when, (next) => {
    terms = next;
    keep();
  });
  const pays = { [first.way]: first.pay }; // 시급과 월급을 오갈 때 앞에 적은 것을 되살린다
  let chosen = !fresh; // 무엇을 뗄지 직접 골랐는지. 그전에는 한 주 시간에 맞춰 둔다
  const now = () => at(personOf(id).terms, when);
  const change = (values) => {
    put(values);
    show();
  };

  const name = field('이름', textInput(one.name, { maxLength: MAX.name, placeholder: '예: 이하늘', ...(fresh && { 'data-focus': '' }) }), { hint: '명세서에 그대로 나옵니다.' });
  name.input.addEventListener('input', () => editPerson(id, { name: name.input.value.trim() }));

  // ---- 급여
  const wages = Object.fromEntries([['hour', '예: 10,700'], ['month', '예: 2,500,000']].map(([way, placeholder]) => [way, moneyRow(WAYS[way], way === first.way && first.pay ? first.pay : '', (pay) => {
    pays[way] = pay;
    change({ pay });
  }, { placeholder })]));
  const ways = choice('급여', Object.entries(WAYS).map(([way, text]) => [way, text, way === 'sum' ? '달마다 급여를 금액으로 적습니다. 달력은 나오지 않습니다.' : '']), first.way, way => change({ way, pay: pays[way] ?? 0 }));
  const week = weekRows(first.hours, (hours) => {
    const same = JSON.stringify(hours) === JSON.stringify(now().hours);
    !same && change(chosen ? { hours } : { hours, cut: usualCut(hours) });
  });
  const packed = tick('시급에 주휴수당이 들어 있습니다', first.packed, value => change({ packed: value }));
  const low = h('p.p-say.minus', { role: 'status' });

  // ---- 떼는 돈
  const cuts = choice('떼는 돈', Object.entries(CUTS), first.cut, (cut) => {
    chosen = true;
    change({ cut });
  });
  cuts.classList.add('p-pairs');
  // 나이로 빠지는 보험. 60세를 고르면 65세가 나오고, 60세를 끄면 둘 다 꺼진다
  const old = [[60, '만 60세가 넘었습니다', 0], [65, '65세가 넘어서 새로 왔습니다', 60]].map(([age, text, less]) => tick(text, first.age >= age, value => change({ age: value ? age : less })));
  const olds = h('div.p-ticks', old);
  const oldSay = h('p.p-say', { role: 'status' });
  const off = [['pension', '국민연금'], ['health', '건강보험'], ['job', '고용보험']].map(([key, text]) => tick(`${text}에 들지 않았습니다`, first.off.includes(key), value => change({ off: value ? [...now().off, key] : now().off.filter(x => x !== key) })));
  const offs = h('div.p-ticks', off);
  const told = moneyRow('신고한 급여', first.told || '', value => change({ told: value }), { placeholder: '비워 두어도 됩니다' });
  const family = field('가족 수', picker(span(1, 11).map(n => [n, n === 1 ? '본인 1명' : n === 11 ? '11명 이상' : `본인 포함 ${n}명`]), first.family, value => change({ family: Number(value), kids: Math.min(now().kids, value - 1) })), { hint: '소득세를 뗄 때 쓰는 공제 대상 가족의 수입니다.' });
  const kids = field('8~20세 자녀', picker(span(0, 10).map(n => [n, n ? `${n}명` : '없음']), first.kids, value => change({ kids: Number(value), family: Math.max(now().family, Number(value) + 1) })));
  const meal = moneyRow('달마다 식대', first.meal || '', value => change({ meal: value }), { placeholder: '주지 않으면 비워 두세요', hint: '한 달 20만 원까지는 보험료와 세금을 떼지 않습니다.' });
  const some = first.meal || first.told || first.family > 1 || first.off.length;

  // ---- 처음 나온 날과 마지막 날
  const edge = (key, label) => {
    const row = dayField(label, one[key], { hint: { first: '새로 온 분만 적으세요. 4대보험을 언제까지 신고하는지도 나옵니다.', last: '그만둔 분만 적으세요. 다음 달부터 목록에서 빠집니다.' }[key] });
    const save = (value) => {
      keep({ [key]: value });
      show();
    };
    row.input.addEventListener('input', () => save(row.input.value));
    const wipe = button('button.plain', `${label} 지우기`, () => {
      save('');
      redraw();
    });
    return { row, wipe };
  };
  const [from, to] = [edge('first', '처음 나온 날'), edge('last', '마지막 날')];
  const left = button('button.btn.line', '퇴직금과 그만둘 때 할 일', () => go('quit', { id }));

  function show() {
    const terms = now();
    const { first: a, last: b } = personOf(id);
    const all = reckon(store.data, personOf(id), when);
    const isShort = total(terms.hours) > 0 && usualCut(terms.hours) === 'job';
    wages.hour.hidden = terms.way !== 'hour';
    wages.month.hidden = terms.way !== 'month';
    week.box.hidden = terms.way === 'sum';
    packed.hidden = terms.way !== 'hour';
    low.textContent = terms.pay ? lowText(all) : '';
    family.querySelector('select').value = String(terms.family);
    kids.querySelector('select').value = String(terms.kids);
    cuts.querySelectorAll('input').forEach((input, i) => (input.checked = Object.keys(CUTS)[i] === terms.cut));
    cuts.say(cutSay(terms.cut, isShort));
    offs.hidden = olds.hidden = oldSay.hidden = terms.cut !== 'all' && terms.cut !== 'job';
    old.forEach((x, i) => (x.querySelector('input').checked = terms.age >= [60, 65][i]));
    old[1].hidden = terms.age < 60;
    oldSay.replaceChildren(...terms.age ? [`${ageSay(terms.age, terms.cut)} `, h('a', { href: '/guide/insurance-over-60' }, '나이마다 떼는 보험')] : []);
    off.slice(0, 2).forEach((x, i) => (x.hidden = terms.cut !== 'all' || (i === 0 && terms.age >= 60)));
    told.hidden = terms.cut !== 'all';
    told.say(`공단에 신고한 한 달 급여입니다. 비워 두면 ${terms.way === 'hour' && total(terms.hours) ? `한 달 평균인 ${won(all.usual)}` : terms.way === 'month' ? '월급' : '그달 급여'}으로 계산합니다.`);
    family.hidden = kids.hidden = terms.cut === 'free' || terms.cut === 'none';
    from.wipe.hidden = !a;
    to.wipe.hidden = left.hidden = !b;
  }

  const view = screen(fresh ? '직원 적기' : ['약속 고치기', ' ', h('small.mine', called(one))], '',
    fresh && [moveOut(), beforeWriting()],
    autoSaved(),
    h('div.block', name),
    h('div.block', ask, ways, wages.hour, wages.month, week.box, h('div.p-ticks', packed), low),
    h('div.block', cuts, olds, oldSay),
    h('details.p-fold', { open: Boolean(some) }, h('summary', '식대, 가족 수, 신고한 급여'), h('div.block', meal, family, kids, told, offs)),
    h('div.block', field('은행과 계좌', longInput(one.bank, { maxLength: MAX.bank, placeholder: '예: 가나은행 000-0000-0000 이하늘', oninput: ({ target }) => editPerson(id, { bank: target.value.trim() }) }), { hint: '이체할 때 눌러서 복사합니다. 비워 두어도 됩니다.' })),
    h('details.p-fold', { open: Boolean(one.first || one.last) }, h('summary', '처음 나온 날, 마지막 날'), h('div.block', from.row, from.wipe, to.row, to.wipe), left),
    !fresh && button('button.btn.line.del', '이분을 지우기', () => remove(personOf(id))),
    !fresh && h('p.small', '그만둔 분은 지우지 말고 마지막 날을 적어 두세요. 급여대장은 3년 동안 두어야 합니다.'),
    h('div.dock', button('button.btn', fresh ? '다음: 달력 보기' : '달력으로', () => {
      if (!personOf(id).name) {
        return name.say('이름을 적으세요.', true);
      }
      fresh ? finish('who', { id }) : back();
    })));
  week.start();
  show();
  view.leave = dropBlank;
  return view;
}
