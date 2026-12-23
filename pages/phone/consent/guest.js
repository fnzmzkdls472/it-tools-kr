// 손님이 적는 화면. 큰 글씨로 읽고 누르게 하고, 가게의 다른 기록으로 가는 길은 두지 않는다
import { chain } from '../core/chain.js';
import { doubt, phoneText } from '../core/phone.js';
import { back, button, dayField, field, finish, go, h, hush, longInput, refresh, textInput } from '../core/ui.js';
import { MAX, PARTS, byGuard, lacks, untilOf } from './model.js';
import { holdButton, mine } from './parts.js';
import { guestNow, keepGuest } from './state.js';

let count = 0;
const small = text => h('small', text);
const FREE = '안 적어도 됩니다';

// 칸의 say 를 만든다. 잘못되었으면 빨갛게 하고 그 칸으로 데려간다
function speaker(row, note, first) {
  return (text, wrong = false) => {
    note.textContent = text;
    row.classList.toggle('wrong', wrong);
    if (wrong) {
      first.focus();
    }
  };
}

// 하나를 누르는 줄. ways: [[값, 글], …], more: 줄 안에 함께 둘 것. 하나뿐이면 다시 눌러 뺄 수 있다
function pair(ways, value, put, ...more) {
  const name = `q${++count}`;
  const one = ways.length === 1;
  const note = h('p.hint', { role: 'status' });
  const inputs = ways.map(([key]) => h('input', { type: one ? 'checkbox' : 'radio', name, checked: value === key }));
  const row = h('div.quiz', { role: one ? 'group' : 'radiogroup' }, ...more, h('div.pair', inputs.map((input, i) => h('label', input, h('span', ways[i][1])))), note);
  row.say = speaker(row, note, inputs[0]);
  inputs.forEach((input, i) => input.addEventListener('change', () => {
    row.say('');
    put(one ? input.checked : ways[i][0]);
  }));
  return row;
}

// 고르는 칸. one 이면 하나만, 아니면 여러 개를 고른다
function chips({ name, options, how, must }, value, put) {
  const one = how === 'pick';
  const chosen = new Set([value ?? []].flat());
  const note = h('p.hint', { role: 'status' });
  const group = `q${++count}`;
  const inputs = options.map(word => h('input', { type: one ? 'radio' : 'checkbox', name: group, value: word, checked: chosen.has(word) }));
  const row = h('div.field.choice', { 'role': 'group', 'aria-label': name },
    h('span.label', name, small(one ? !must && FREE : '모두 고르세요')),
    h('div.in', inputs.map((input, i) => h('label', input, h('span', options[i])))), note);
  row.say = speaker(row, note, inputs[0]);
  row.addEventListener('change', () => {
    row.say('');
    const now = options.filter((_, i) => inputs[i].checked);
    put(one ? now[0] : now);
  });
  return row;
}

// 적는 칸 하나
function blank(one, value = '', put) {
  const { name, how, must } = one;
  if (how === 'pick' || how === 'many') {
    return chips(one, value, put);
  }
  const label = [name, !must && small(FREE)];
  if (how === 'day') {
    const row = dayField(name, value);
    row.querySelector('label').append(...must ? [] : [small(FREE)]);
    row.input.addEventListener('input', () => put(row.input.value));
    return row;
  }
  const row = field(label, how === 'long'
    ? longInput(value, { maxLength: MAX.long })
    : textInput(value, how === 'phone' ? { type: 'tel', maxLength: MAX.tel } : { maxLength: MAX.value }));
  row.input.addEventListener('input', () => put(row.input.value));
  if (how === 'phone') {
    row.input.addEventListener('blur', () => {
      row.input.value = phoneText(row.input.value);
      put(row.input.value);
      const why = doubt(row.input.value);
      if (why || !row.classList.contains('wrong')) { // 꼭 적으라는 빨간 말은 비운 채로 떠나도 남긴다
        row.say(why);
      }
    });
  }
  return row;
}

// 개인정보 동의 한 장. 법에서 눈에 띄게 하라는 것(기간, 건강에 관한 것, 광고라는 것)은 굵게 밑줄을 긋는다
function card(one, form, value, put) {
  const { name, sort, why, what, no } = one;
  const say = { base: '그러셔도 됩니다. 직원에게 한 번 말씀해 주세요.', health: '그러면 위에서 여쭤본 것의 답은 남기지 않습니다.', ad: '광고 문자를 보내지 않습니다.' };
  const row = pair([[true, '동의합니다'], [false, '동의하지 않습니다']], value, (yes) => {
    row.say(yes ? '' : say[sort]);
    put(yes);
  }, h('h3', mine(name)), h('dl', [['쓰는 까닭', why, sort === 'ad'], ['받는 것', what, sort === 'health'], ['가지고 있는 기간', untilOf(one, form), true]].map(([term, text, key]) => h('div', h('dt', term), h('dd', key ? h('b', mine(text)) : mine(text))))), h('p', mine(no)));
  row.classList.add('card');
  return row;
}

const GUARD = [['name', '보호자 이름', 'text'], ['tie', '어떤 사이인가요?', 'text'], ['tel', '보호자 전화번호', 'phone']];

export function guest() {
  const now = guestNow();
  if (!now?.open) { // 다 끝낸 다음 앞으로 가기로 다시 왔다
    back();
    return h('div');
  }
  if (now.done) {
    return thanks();
  }
  hush();
  const { form, answers } = now;
  const rows = new Map(); // '묶음 번호' → 그 줄
  const keep = () => keepGuest({ answers });
  const place = (part, id, row) => {
    rows.set(`${part} ${id}`, row);
    return row;
  };
  const put = (part, id) => (value) => {
    answers[part][id] = value;
    keep();
  };

  // ---- 미성년자인지, 보호자
  const guard = h('div.block');
  const guardBox = h('div', h('h2', '보호자'), h('p.say', '보호자가 읽고 서명해 주세요.'), guard);
  const drawGuard = () => {
    guardBox.hidden = !byGuard(form, answers);
    guard.replaceChildren(...GUARD.map(([key, name, how]) => place('guard', key, blank({ name, how, must: true }, answers.guard[key], put('guard', key)))));
  };
  drawGuard();
  const kid = form.guard === 'ask' && place('guard', 'kid', pair([[true, '네'], [false, '아니요']], answers.kid, (yes) => {
    answers.kid = yes;
    keep();
    drawGuard();
  }, h('p', '만 19세가 안 된 미성년자인가요?')));

  // ---- 묶음들
  const PLAIN = {
    fill: items => h('div.block', items.map(one => place('fill', one.id, blank(one, answers.fill[one.id], put('fill', one.id))))),
    ask: items => h('div.quizzes', items.map(({ id, text, more }) => {
      const said = answers.ask[id] ?? {};
      const line = more && field(more, longInput(said.more ?? '', { maxLength: MAX.long }));
      const save = (some) => {
        answers.ask[id] = { ...answers.ask[id], ...some };
        keep();
      };
      const row = place('ask', id, pair([[true, '예'], [false, '아니요']], said.yes, (yes) => {
        save({ yes });
        if (line) {
          line.hidden = !yes;
          yes && line.input.focus();
        }
      }, h('p', mine(text))));
      if (line) {
        line.hidden = !said.yes;
        line.input.addEventListener('input', () => {
          save({ more: line.input.value });
          row.say('');
        });
        row.append(line);
        const { say } = row;
        row.say = (words, wrong) => (wrong && answers.ask[id]?.yes ? line.say(words, true) : say(words, wrong));
      }
      return row;
    })),
    note: items => h('ul.told', items.map(({ text }) => h('li', mine(text)))),
    agree: items => h('div.quizzes', items.map(({ id, text, must }) => place('agree', id, must
      ? pair([[true, '네, 확인했습니다']], answers.agree[id], put('agree', id), h('p', mine(text)))
      : pair([[true, '동의합니다'], [false, '동의하지 않습니다']], answers.agree[id], put('agree', id), h('p', mine(text), small('동의하지 않으셔도 됩니다')))))),
    info: items => h('div.quizzes', items.map(one => place('info', one.id, card(one, form, answers.info[one.id], put('info', one.id))))),
  };
  const sections = Object.entries(PLAIN).filter(([part]) => form[part].length).map(([part, draw]) => [h('h2', PARTS[part][1]), draw(form[part])]);

  // ---- 다 적었는지 보고 서명하러 간다
  const left = h('p.say.minus', { role: 'status' });
  function next() {
    const missing = lacks(form, answers);
    rows.forEach(row => row.classList.contains('wrong') && row.say(''));
    [...missing].reverse().forEach(([part, id, say]) => rows.get(`${part} ${id}`).say(say, true)); // 맨 앞의 것이 마지막에 커서를 받는다
    if (!missing.length) {
      go('sign');
      return;
    }
    left.textContent = `아직 적지 않은 곳이 ${missing.length}군데 있습니다. 빨간 곳을 봐 주세요.`;
    const [[part, id]] = missing;
    rows.get(`${part} ${id}`).scrollIntoView?.({ block: 'center' });
  }

  return chain(h('section.screen.guest',
    form.shop && h('p.from', mine(form.shop)),
    h('h1', { tabIndex: -1 }, mine(form.title)),
    h('p.say', '읽고 적어 주세요. 다 적으면 서명합니다.'),
    kid && h('div.quizzes', kid),
    guardBox,
    sections.flat(),
    left,
    button('button.btn', '다 적었습니다. 서명하기', next),
    holdButton('그만하려면 직원이 여기를 꾹 누르세요', putDown)));
}

// 직원이 받아 들었다. 적던 것은 첫 화면에 남는다
function putDown() {
  keepGuest({ open: false });
  back();
}

// 적는 동안 손님이 뒤로 가기를 눌러 다른 화면으로 갔을 때, 가게의 기록 대신 보이는 화면
export function resting() {
  const { form, done } = guestNow();
  return done
    ? thanks()
    : h('section.screen.guest.quiet',
      h('h1', { tabIndex: -1 }, '적던 동의서가 있습니다'),
      h('p.say', mine(form.title)),
      button('button.btn', '이어서 적기', () => go('guest')),
      holdButton('그만하려면 직원이 여기를 꾹 누르세요', () => {
        keepGuest({ open: false });
        refresh();
      }));
}

// 서명을 받은 다음. 휴대폰이 아직 손님 손에 있어서, 다른 서류로 가는 단추를 두지 않는다
export function thanks() {
  const { done } = guestNow();
  return h('section.screen.guest.quiet',
    h('h1', { tabIndex: -1 }, '서명을 받았습니다'),
    h('p.say', '고맙습니다. 직원에게 돌려주세요.'),
    holdButton('직원은 여기를 꾹 누르세요', () => {
      const steps = { guest: 1, sign: 2, thanks: 2 }[history.state.screen];
      keepGuest(null);
      steps ? finish('sheet', { id: done }, null, steps) : go('sheet', { id: done });
    }));
}
