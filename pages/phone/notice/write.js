// 안내문에 넣을 것을 적는다. 위에서 아래로: 가게 이름, 안내문마다 다른 칸(PARTS), 제목과 알릴 말
import { isDay, korean, moveDay, moveMonth, parts, today, weekday } from '../core/day.js';
import { drafter } from '../core/draft.js';
import { HOLIDAYS } from '../core/holidays.js';
import { comma, read } from '../core/money.js';
import { timeField } from '../core/time.js';
import { back, button, check, choice, dayField, field, finish, form, h, longInput, numberInput, replace, textInput } from '../core/ui.js';
import { CARE, MANY, MAX, MONDAY, WEEK, WHATS, WHY, costOf, costsIn, dayWord, daysOf, fresh, holidayOf, isOff, leadsOf, lookOf, newId, pick, scenesOf, senderOf, titleOf, weekOf, weeksOf } from './model.js';
import { gone, moveOut, screen, tell } from './parts.js';
import { noteOf, putNote, store } from './state.js';
import { wordsOf } from './words.js';

const draftOf = drafter({ store, tell });
const blank = () => ({ name: '', was: '', will: '' }); // 품목과 값을 적는 빈 줄

// 요일을 껐다 켜는 단추 일곱 개. picked() 는 지금 켜진 요일들, flip(요일) 은 눌렀을 때 할 일
function weekRow(label, picked, flip) {
  const keys = MONDAY.map(day => button('button', WEEK[day], () => {
    flip(day);
    paint();
  }, { 'aria-label': `${WEEK[day]}요일` }));
  function paint() {
    keys.forEach((key, i) => key.setAttribute('aria-pressed', String(picked().includes(MONDAY[i]))));
  }
  paint();
  return Object.assign(h('div.weekly', { 'role': 'group', 'aria-label': label }, keys), { paint });
}

// 비워 둘 수 있는 시각 칸. 고르면 빼는 단추가 나온다
function maybeTime(label, value, put) {
  const drop = button('button.drop', '빼기', clear, { 'hidden': !value, 'aria-label': `${label} 빼기` });
  const row = timeField(label, value, (time) => {
    put(time);
    drop.hidden = !time;
  });
  function clear() {
    row.input.value = '';
    row.input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  row.querySelector('.in').append(drop);
  return row;
}

// 여러 줄을 적는 칸. 적는 만큼 늘어난다
function lines(value, props) {
  const input = h('textarea', { rows: 2, autocomplete: 'off', ...props, value });
  const grow = () => {
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight}px`;
  };
  input.addEventListener('input', grow);
  requestAnimationFrame(grow);
  return input;
}

// CCTV 안내판. 운영·관리 방침(whole)이면 누가 보고 어떻게 지키는지까지 함께 적는다
function camera({ f, put }, whole) {
  const row = (key, label, { most = MAX.where, hint, ...props } = {}) => field(label, longInput(f[key], { 'maxLength': most, 'data-key': key, ...props }), { hint });
  const [range, hours] = [row('range', '촬영 범위'), row('hours', '촬영 시간')];
  const tel = field('관리책임자 연락처', textInput(f.tel, { 'maxLength': MAX.tel, 'inputmode': 'tel', 'placeholder': '예: 02-123-4567', 'data-key': 'tel' }), { hint: whole ? '' : '꼭 있어야 합니다. 이름은 적지 않아도 됩니다.' });
  const firm = row('firm', '관리를 맡긴 회사', { placeholder: '없으면 비워 두세요', hint: '보안 회사에 CCTV 관리를 맡겼으면 그 회사의 이름과 전화번호를 적으세요.' });
  const note = () => h('p.hint.wrongs', { role: 'alert' });
  const [whyNote, careNote] = [note(), note()];
  const flip = name => (event) => {
    f.why = WHY.filter(one => (one === name ? event.target.checked : f.why.includes(one)));
    whyNote.textContent = '';
    put();
  };
  const why = h('div.field.choice', { 'role': 'group', 'aria-label': '설치 목적' }, h('span.label', '설치 목적'),
    h('div.in', WHY.map(name => h('label', h('input', { type: 'checkbox', checked: f.why.includes(name), onchange: flip(name) }), h('span', name)))));

  // 방침에만 적는 것
  const rows = whole
    ? {
        cams: row('cams', '대수와 위치', { most: MAX.cams, placeholder: '예: 매장 안 2대, 출입문 1대' }),
        range,
        hours,
        boss: row('boss', '관리책임자', { placeholder: '예: 홍길동, 대표', hint: 'CCTV를 맡아서 관리하는 사람입니다.' }),
        tel,
        team: row('team', '담당 부서'),
        eyes: row('eyes', '볼 수 있는 사람', { hint: '영상을 꺼내 볼 수 있는 사람을 모두 적으세요.' }),
        place: row('place', '보관 장소'),
      }
    : { where: row('where', '설치 장소'), range, hours, tel };
  const days = whole && field('보관 기간', numberInput(String(f.days), { 'maxLength': 3, 'inputmode': 'numeric', 'data-key': 'days' }), { side: h('span.unit', '일'), hint: '녹화기에 며칠치가 남는지 보고 적으세요. 며칠이 맞는지 정하기 어려우면 30일을 넘기지 않습니다.' });
  const from = whole && dayField('시행하는 날', f.from);
  const care = whole && h('div.checks.care', Object.entries(CARE).map(([key, [words]]) => check(words, f.care.includes(key), (on) => {
    f.care = Object.keys(CARE).filter(one => (one === key ? on : f.care.includes(one)));
    careNote.textContent = '';
    put();
  })));
  return {
    rows: whole ? [why, whyNote, rows.cams, range, hours] : [why, whyNote, rows.where, range, hours, tel, firm],
    after: whole
      ? [
          h('h2', '맡은 사람'),
          h('div.block', rows.boss, tel, rows.team, rows.eyes, firm),
          h('h2', '영상 보관'),
          h('div.block', days, rows.place),
          h('h2', '영상을 지키는 방법'),
          h('p.small', '지금 하고 있는 것만 누르세요. 법에서는 세 가지를 모두 갖추라고 하니, 아직이면 오늘 해 두는 것이 좋습니다.'),
          h('div.block', care, careNote),
          h('div.block', from),
        ]
      : [h('p.small', '개인정보 보호법에서 안내판에 적으라고 한 것을 모두 넣었습니다.')],
    read() {
      Object.entries({ ...rows, firm }).forEach(([key, { input }]) => (f[key] = input.value));
      if (whole) {
        [f.days, f.from] = [read(days.input.value) || '', from.input.value];
      }
    },
    wrong() {
      if (!f.why.length) {
        whyNote.textContent = '하나는 고르세요.';
        why.querySelector('input').focus();
        return true;
      }
      const empty = Object.values(rows).find(({ input }) => !input.value.trim());
      if (empty) {
        empty.say(empty === tel ? '연락받을 전화번호를 적으세요. 법에서 꼭 적으라고 한 것입니다.' : '비워 둘 수 없습니다.', true);
        return true;
      }
      if (whole && !(Number.isInteger(f.days) && f.days > 0)) {
        days.say('며칠 동안 보관하는지 숫자로 적으세요.', true);
        return true;
      }
      if (whole && !f.care.length) {
        careNote.textContent = '하고 있는 것을 하나는 누르세요.';
        care.querySelector('input').focus();
        return true;
      }
      if (whole && !isDay(f.from)) {
        from.say('날짜를 고르세요.', true);
        return true;
      }
      return false;
    },
    tidy: () => Object.fromEntries([...Object.keys(rows), 'firm'].map(key => [key, f[key].trim()])),
  };
}

// ---- 안내문마다 다른 칸. f 에 적은 것을 넣고 put() 을 부른다
// 돌려주는 값: rows 화면에 놓을 것, wrong() 잘못 적은 것이 있으면 알리고 true, paint() 다른 칸이 바뀌었을 때 할 일
const PARTS = {
  // 휴무 달력: 요일을 고르면 그 요일이 다 칠해지고, 날짜를 누르면 하루씩 바뀐다
  month({ f, put }) {
    const [name, body, says] = [h('b', { 'aria-live': 'polite' }), h('tbody'), h('div')];
    const saysNote = h('p.hint.wrongs', { role: 'alert' });
    const move = n => () => {
      f.month = moveMonth(f.month, n);
      paint();
      put();
    };
    function flip(day) {
      f.flips = f.flips.includes(day) ? f.flips.filter(one => one !== day) : [...f.flips, day].sort();
      paint();
      put();
    }
    const cell = one => h('td', one && button(`button${one.off ? '.off' : one.tone && `.${one.tone}`}`, [h('b', String(one.n)), (one.off || one.say) && h('small', one.off ? '휴무' : one.say)], () => flip(one.day), {
      'aria-pressed': String(one.off),
      'aria-label': [dayWord(one.day), HOLIDAYS[one.day], one.off ? '쉬는 날' : one.say].filter(Boolean).join(', '),
    }));
    function paint() {
      const at = [...body.querySelectorAll('button')].indexOf(document.activeElement); // 다시 그려도 커서는 그 날에 둔다
      const [y, m] = parts(`${f.month}-01`);
      name.textContent = `${y}년 ${m}월`;
      body.replaceChildren(...weeksOf(f).map(row => h('tr', row.map(cell))));
      body.querySelectorAll('button')[at]?.focus({ preventScroll: true });
      paintSays();
    }
    // 시간이 다른 날
    function sayRow(one) {
      const days = h('select', { 'aria-label': '날짜' }, h('option', { value: '' }, '날짜'), daysOf(f.month).map(day => h('option', { value: day, selected: day === one.day }, `${parts(day)[2]}일 ${weekday(day)}`)));
      days.addEventListener('change', () => {
        one.day = days.value;
        saysNote.textContent = '';
        if (one.day && isOff(f, one.day)) { // 그날은 연다는 뜻이다
          flip(one.day);
        }
        paint();
        put();
      });
      const say = textInput(one.say, { 'maxLength': MAX.say, 'placeholder': '예: 18시까지', 'aria-label': '그날의 시간' });
      say.addEventListener('input', () => {
        one.say = say.value;
        put();
      });
      say.addEventListener('blur', paint);
      return Object.assign(h('div.different', days, say, button('button.drop', '빼기', () => {
        f.says.splice(f.says.indexOf(one), 1);
        paint();
        put();
      })), { days, say });
    }
    function paintSays() {
      if (!says.contains(document.activeElement) || document.activeElement.matches('select, button')) {
        says.replaceChildren(...f.says.map(sayRow));
      }
    }
    const add = button('button.add', '＋ 시간이 다른 날', () => {
      if (f.says.length < MANY.says) {
        f.says.push({ day: '', say: '' });
        paint();
        says.lastChild.days.focus();
      }
    });
    const every = weekRow('매주 쉬는 요일', () => f.weekly, (day) => {
      f.weekly = f.weekly.includes(day) ? f.weekly.filter(one => one !== day) : [...f.weekly, day];
      f.flips = f.flips.filter(one => weekOf(one) !== day); // 하루씩 바꿔 둔 것까지 거꾸로 뒤집히지 않게 한다
      paint();
      put();
    });
    paint();
    return {
      rows: [
        h('p.ask', '매주 쉬는 요일을 누르세요.'), every,
        h('p.ask', '다르게 하는 날은 날짜를 누르세요. 누를 때마다 휴무와 영업이 바뀝니다.'),
        h('div.month', button('button', '‹', move(-1), { 'aria-label': '앞 달' }), name, button('button', '›', move(1), { 'aria-label': '다음 달' })),
        h('table.cal', h('thead', h('tr', [...WEEK].map((day, i) => h(`th${['.sun', '', '', '', '', '', '.sat'][i]}`, { scope: 'col' }, day)))), body),
        says, saysNote, add,
      ],
      wrong() {
        const odd = f.says.findIndex(({ day, say }) => !day !== !say.trim());
        if (odd < 0) {
          return false;
        }
        saysNote.textContent = f.says[odd].day ? '그날의 시간을 적으세요. 필요 없으면 빼세요.' : '날짜를 고르세요. 필요 없으면 빼세요.';
        says.children[odd][f.says[odd].day ? 'say' : 'days'].focus();
        return true;
      },
      // 그 달의 것만 남긴다
      tidy: () => ({ flips: f.flips.filter(day => day.startsWith(f.month)), says: f.says.filter(({ day }) => day.startsWith(f.month)).map(({ day, say }) => ({ day, say: say.trim() })) }),
    };
  },

  // 며칠 쉬기
  off({ f, put, what }) {
    const from = dayField('쉬는 첫날', f.from);
    const to = dayField('마지막 날', f.to || f.from);
    const at = maybeTime('여는 시각', f.at, (time) => {
      f.at = time;
      put();
    });
    const say = h('p.sum-up', { role: 'status' });
    const set = (row, day) => {
      row.input.value = day;
      row.input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    let ends = Boolean(f.to); // 마지막 날을 아는지
    const unknown = check('언제 다시 열지 아직 모릅니다', !ends, (yes) => {
      ends = !yes;
      paint();
      put();
    });
    // 명절은 연휴 내내 쉬는지, 하루만 쉬는지 눌러서 고른다
    const all = WHATS[what].holiday && holidayOf(WHATS[what].holiday, today());
    const main = all && Object.keys(HOLIDAYS).find(day => day >= all.from && HOLIDAYS[day] === WHATS[what].holiday);
    const quick = all && all.from !== all.to && h('div.known', [['연휴 내내', all.from, all.to], [`${HOLIDAYS[main]} 하루`, main, main]].map(([text, first, last]) =>
      button('button', [h('b', text), h('small', first === last ? korean(first) : `${korean(first)} ~ ${korean(last)}`)], () => {
        unknown.querySelector('input').checked && unknown.querySelector('input').click();
        set(from, first);
        set(to, last);
      })));
    function paint() {
      [to.hidden, at.hidden] = [!ends, !ends];
      if (!isDay(from.input.value) || !isDay(to.input.value)) {
        return say.replaceChildren();
      }
      const open = moveDay(to.input.value, 1);
      const count = (Date.parse(open) - Date.parse(from.input.value)) / 864e5;
      const closed = store.data.weekly.includes(weekOf(open)); // 다시 여는 날이 매주 쉬는 요일이다
      say.replaceChildren(...!ends
        ? [`${dayWord(from.input.value)}부터 쉰다고 적습니다.`]
        : count < 1
          ? ['']
          : [`${count}일 동안 쉬고, ${dayWord(open)}부터 엽니다.`, ...closed ? [` ${weekday(open)}요일은 매주 쉬는 날입니다. `, button('button', `${korean(open)}까지 쉬기`, () => set(to, open))] : []]);
    }
    from.input.addEventListener('input', () => {
      if (isDay(from.input.value) && to.input.value < from.input.value) { // 첫날을 뒤로 옮기면 마지막 날이 따라간다
        set(to, from.input.value);
      }
    });
    paint();
    return {
      rows: [quick, from, to, at, h('div.checks', unknown), say],
      read() {
        [f.from, f.to] = [from.input.value, ends ? to.input.value : ''];
        paint();
      },
      wrong() {
        for (const row of ends ? [from, to] : [from]) {
          if (!isDay(row.input.value)) {
            row.say('날짜를 고르세요.', true);
            return true;
          }
        }
        if (ends && to.input.value < from.input.value) {
          to.say('첫날보다 앞입니다. 다시 고르세요.', true);
          return true;
        }
        return false;
      },
      tidy: () => (ends ? {} : { at: '' }),
    };
  },

  // 영업시간: 시간이 같은 요일끼리 한 묶음으로 적는다
  open({ f, put }) {
    const [sets, note] = [h('div'), h('p.hint.wrongs', { role: 'alert' })];
    function set(one) {
      const days = weekRow('요일', () => one.days, (day) => {
        const on = !one.days.includes(day);
        f.lines.forEach(other => (other.days = other.days.filter(x => x !== day))); // 한 요일은 한 묶음에만 있다
        one.days = on ? [...one.days, day] : one.days;
        [...sets.children].forEach(({ days }) => days.paint());
        note.textContent = '';
        paint();
        put();
      });
      const time = (label, key) => timeField(label, one[key], (value) => {
        one[key] = value;
        note.textContent = '';
        put();
      });
      const [from, to] = [time('여는 시각', 'from'), time('닫는 시각', 'to')];
      return Object.assign(h('div.span', days, h('div.pair', from, to), f.lines.length > 1 && button('button.drop', '이 묶음 빼기', () => {
        f.lines.splice(f.lines.indexOf(one), 1);
        paintSets();
        put();
      })), { days, from, to });
    }
    const add = button('button.add', '＋ 시간이 다른 요일', () => {
      f.lines.push({ days: MONDAY.filter(day => !f.lines.some(({ days }) => days.includes(day))), from: f.lines[f.lines.length - 1].from, to: f.lines[f.lines.length - 1].to });
      paintSets();
      put();
      sets.lastChild.querySelector('button').focus();
    });
    const rest = h('p.small');
    function paint() {
      const none = MONDAY.filter(day => !f.lines.some(({ days }) => days.includes(day)));
      rest.textContent = none.length ? `고르지 않은 요일(${none.map(day => WEEK[day]).join(', ')})은 '쉽니다'로 나옵니다.` : '';
      add.hidden = f.lines.length >= MANY.lines;
    }
    function paintSets() {
      sets.replaceChildren(...f.lines.map(set));
      paint();
    }
    paintSets();
    const put2 = (key, i) => (time) => {
      if (key === 'rest') {
        f.rest[i] = time;
      }
      else {
        f[key] = time;
      }
      put();
    };
    const [restFrom, restTo, last] = [maybeTime('쉬는 시간 시작', f.rest[0], put2('rest', 0)), maybeTime('쉬는 시간 끝', f.rest[1], put2('rest', 1)), maybeTime('마지막 주문', f.last, put2('last'))];
    return {
      rows: [sets, note, add],
      after: [
        rest,
        h('p.small', '24시간 열면 여는 시각과 닫는 시각을 똑같이 고르세요.'),
        h('h2', '있으면 고르세요'),
        h('div.block', restFrom, restTo, last, choice('시각 적기', [['24', '14:00'], ['ko', '오후 2시']], f.way, (way) => {
          f.way = way;
          put();
        })),
      ],
      wrong() {
        const odd = f.lines.findIndex(({ days, from, to }) => !days.length || !from || !to);
        if (odd >= 0) {
          note.textContent = f.lines[odd].days.length ? '여는 시각과 닫는 시각을 고르세요.' : '요일을 하나는 고르세요. 필요 없으면 이 묶음을 빼세요.';
          sets.children[odd].querySelector(f.lines[odd].days.length ? 'input' : 'button').focus();
          return true;
        }
        if (!f.rest[0] !== !f.rest[1]) {
          (f.rest[0] ? restTo : restFrom).say('쉬는 시간은 시작과 끝을 모두 고르세요.', true);
          return true;
        }
        return false;
      },
    };
  },

  // 품목과 값. 가격표(flat)는 한 줄에 이름과 값을, 가격 변경은 지금 값과 바뀌는 값을 적는다
  price({ f, put, what, old }) {
    const { flat, thing, like, lift, safe } = WHATS[what];
    const most = flat ? MANY.menu : MANY.items;
    const known = !flat && !old && f.items.some(({ was }) => typeof was === 'number'); // 전에 만든 가격표나 안내문에서 가져온 값
    const [body, note] = [h('div.costs'), h('p.hint.wrongs', { role: 'alert' })];
    const day = !flat && dayField('바뀌는 날', f.from, { hint: '비워 두면 날짜를 적지 않습니다.' });
    // 회원권 요금표: 보증보험에 들었는지. 들었으면 어디에서 얼마까지 보장하는지도 적는다
    const cover = safe && field('보장 내용', longInput(f.cover, { maxLength: MAX.cover, placeholder: '예: 보기보험, 2027년 12월까지, 300만원' }), { hint: '보장하는 곳과 기간, 금액을 적으세요.' });
    const insured = safe && choice('보증보험', [['no', '들지 않았음'], ['yes', '들었음'], ['skip', '적지 않기', '헬스장과 요가, 필라테스는 꼭 적어야 합니다. 수영장과 어린이 체육 교실은 적지 않아도 됩니다.']], f.safe, (now) => {
      f.safe = now;
      cover.hidden = now !== 'yes';
      put();
    });
    if (safe) {
      cover.hidden = f.safe !== 'yes';
    }

    const box = (one, key, label) => { // size 는 큰 글씨로 볼 때 줄이 알맞게 바뀌게 한다(notice.css)
      const n = costOf(one[key]);
      const input = numberInput(Number.isFinite(n) ? comma(n) : one[key], { 'maxLength': 14, 'size': 3, 'inputmode': 'numeric', 'placeholder': label, 'aria-label': label });
      input.addEventListener('input', () => (one[key] = input.value));
      return input;
    };
    const change = (act) => { // 줄을 넣고 빼고 옮긴 다음에 할 일
      act();
      note.textContent = '';
      paint();
      put();
    };
    function row(one, i) {
      const name = textInput(one.name, { 'maxLength': MAX.item, 'size': 5, 'placeholder': i ? thing : `예: ${like}`, 'aria-label': thing });
      name.addEventListener('input', () => (one.name = name.value));
      const [was, will] = [!flat && box(one, 'was', '지금 값'), box(one, 'will', flat ? '값' : '바뀌는 값')];
      const up = button('button.up', '↑', () => change(() => f.items.splice(i - 1, 2, one, f.items[i - 1])), { 'aria-label': '위로 옮기기', 'disabled': !i });
      const drop = button('button.drop', '빼기', () => change(() => f.items.splice(i, 1)));
      const line = flat ? h('div.cost.single', name, h('div.ends', will, up, drop)) : h('div.cost', name, was, h('i', { 'aria-hidden': 'true' }, '→'), will, up, drop);
      return Object.assign(line, { name, was, will });
    }
    const add = button('button.add', `＋ ${thing} 더 넣기`, () => {
      change(() => f.items.push(blank()));
      body.lastChild.name.focus();
    });
    function paint() {
      body.replaceChildren(...f.items.map(row));
      add.hidden = f.items.length >= most;
    }
    paint();

    // 지금 값에 한꺼번에 더한다. 백분율은 백 원 아래를 반올림한다
    const raise = (text, to) => button('button', text, () => {
      const olds = f.items.map(one => [one, one.will]);
      const some = f.items.filter(({ was }) => costOf(was) > 0);
      if (!some.length) {
        return tell('지금 값을 먼저 적으세요.');
      }
      change(() => some.forEach(one => (one.will = to(costOf(one.was)))));
      tell(`바뀌는 값 ${some.length}개를 채웠습니다.`, () => change(() => olds.forEach(([one, will]) => (one.will = will))));
    });
    const quick = !flat && h('div.known.lift', h('p', '지금 값을 한꺼번에 올리려면 누르세요. %는 백 원 단위로 맞춥니다.'),
      lift.map(won => raise(`${comma(won)}원씩`, n => n + won)),
      [5, 10].map(rate => raise(`${rate}%씩`, n => Math.round(n * (100 + rate) / 10000) * 100)));

    return {
      rows: [
        day,
        h('p.ask', flat
          ? safe ? '가입비, 락커, 운동복처럼 따로 받는 돈도 모두 적으세요. 값을 비워 둔 줄은 \'그룹 수업\' 같은 작은 제목이 됩니다.' : '이름과 값을 적으세요. 값을 비워 둔 줄은 \'커피\', \'음료\' 같은 작은 제목이 됩니다.'
          : known ? '전에 적은 값을 채워 두었습니다. 바뀌는 값만 적으세요. 비워 두면 그 품목은 빠집니다.' : '품목마다 지금 값과 바뀌는 값을 적으세요. 새로 나온 것은 지금 값을 비워 두면 됩니다.'),
        body, note, add, quick,
      ],
      after: safe ? [h('h2', '손님의 돈을 지키는 보험'), h('div.block', insured, cover), h('p.small', '헬스장, 요가, 필라테스는 요금과 환불 기준, 보증보험에 들었는지를 가게 안에 붙이고 가입 신청서에도 적어야 합니다. 그만두실 때의 기준은 아래에 채워 두었습니다.')] : [],
      read() {
        f.from = flat ? '' : day.input.value;
        if (safe) {
          f.cover = cover.input.value;
        }
      },
      wrong() {
        const say = (i, key, text) => {
          note.textContent = text;
          body.children[i].after(note);
          body.children[i][key].focus();
          return true;
        };
        for (const [i, { name, was, will }] of f.items.entries()) {
          const odd = ['was', 'will'].find(key => Number.isNaN(costOf({ was, will }[key])));
          if (odd) {
            return say(i, odd, '숫자로 적으세요. 예: 3,500');
          }
          if (!name.trim() && (costOf(was) !== '' || costOf(will) !== '')) {
            return say(i, 'name', '이름을 적으세요. 필요 없는 줄은 빼세요.');
          }
        }
        const named = f.items.findIndex(({ name }) => name.trim());
        if (!costsIn(f.items).length && (named >= 0 || flat)) { // 가격 변경에 품목을 하나도 적지 않으면 글만 있는 안내문이 된다
          return named < 0 ? say(0, 'name', '하나는 적으세요.') : say(named, 'will', flat ? '값을 하나는 적으세요.' : '바뀌는 값을 적으세요.');
        }
        if (safe && !f.safe) {
          insured.say('하나를 고르세요.', true);
          return true;
        }
        if (f.safe === 'yes' && !f.cover.trim()) {
          cover.say('보장하는 곳과 기간, 금액을 적으세요.', true);
          return true;
        }
        return false;
      },
      tidy: () => ({ items: costsIn(f.items, flat), ...safe && { cover: f.safe === 'yes' ? f.cover.trim() : '' } }),
    };
  },

  cctv: api => camera(api),
  policy: api => camera(api, true),

  wifi({ f, put }) {
    const same = { autocapitalize: 'off', spellcheck: false, autocorrect: 'off' };
    const ssid = field('와이파이 이름', textInput(f.ssid, { maxLength: MAX.ssid, placeholder: '예: cafe_5G', ...same }), { hint: '휴대폰의 와이파이 목록에 나오는 그대로 적으세요. 대문자와 소문자도 가립니다.' });
    const pass = field('비밀번호', textInput(f.pass, { maxLength: MAX.pass, placeholder: '없으면 비워 두세요', ...same }));
    return {
      rows: [ssid, pass, choice('QR 그림', [[true, '넣기', '손님이 휴대폰 카메라로 비추면 비밀번호를 적지 않아도 연결됩니다.'], [false, '빼기']], f.qr, (qr) => {
        f.qr = qr;
        put();
      })],
      read: () => ([f.ssid, f.pass] = [ssid.input.value, pass.input.value]),
      wrong() {
        if (!ssid.input.value.trim()) {
          ssid.say('와이파이 이름을 적으세요.', true);
          return true;
        }
        if (pass.input.value && pass.input.value.length < 8) {
          pass.say('와이파이 비밀번호는 8자부터입니다. 빠진 글자가 있는지 보세요.', true);
          return true;
        }
        return false;
      },
    };
  },
  // 인사: 받는 분과 보내는 사람. 받는 분만 바꿔 가며 여러 장을 만든다
  greet({ f, put, what }) {
    const to = field('받는 분', textInput(f.to, { maxLength: MAX.name, placeholder: '예: 보기상사 사장님께' }), { hint: '비워 두면 누구에게나 보낼 수 있습니다.' });
    const by = field('보내는 사람', textInput(f.by, { maxLength: MAX.name }), { hint: '비워 두면 이대로 들어갑니다.' });
    return {
      rows: [to, by, choice('맨 윗줄', leadsOf({ what, ...f }), f.lead, (lead) => {
        f.lead = lead;
        put();
      })],
      read() {
        [f.to, f.by] = [to.input.value, by.input.value];
        by.input.placeholder = senderOf({ by: '' }, f.shop.trim()) || '예: 초록세탁소 드림';
      },
      tidy: () => Object.fromEntries(['to', 'by'].map(key => [key, f[key].trim().replace(/\s+/g, ' ')])),
    };
  },
  etc: () => ({ rows: [] }),
};

// what: 무엇을 만드는지, say: 안내 글에서 고른 문구, id: 고칠 안내문, month: 달력을 이어서 만들 달, like: 받는 분만 바꿔 하나 더 만들 인사, look: 본보기를 보고 왔으면 그 색과 글씨(scene 은 그림), steps: 다 만들면 접을 화면 수
export function write({ what: kind, say, id, month, like, look, steps }) {
  const old = id && noteOf(id);
  if (id ? !old : !(kind in WHATS) || (like && !noteOf(like))) {
    return gone();
  }
  const what = old ? old.what : kind;
  const { data } = store;
  const { scene, ...style } = look ?? {};
  const plain = { shop: data.shop, ...old ? pick(old) : like ? { ...pick(noteOf(like)), to: '' } : fresh(what, today(), data), ...month && { month } };
  if (scene && scenesOf(plain).includes(scene)) {
    plain.scene = scene;
  }
  if (plain.items && !plain.items.length) {
    plain.items = [blank(), blank(), blank()];
  }
  const draft = draftOf(id ?? (like ? `like-${like}` : `new-${what}${month ?? ''}`), JSON.parse(JSON.stringify(plain)));
  const { f } = draft;
  f.text = say ?? f.text;
  const [etc, greet, paper] = [WHATS[what].kind === 'etc', WHATS[what].kind === 'greet', what === 'policy'];

  const shop = field('가게 이름', textInput(f.shop, { maxLength: MAX.shop, placeholder: '예: 보기카페' }));
  const title = field('제목', textInput(f.title, { maxLength: MAX.title, placeholder: etc ? '예: 주차 안내' : '' }), { hint: etc ? '' : '비워 두면 이대로 들어갑니다.' });
  const text = field(etc ? '알릴 말' : greet ? '인사말' : '덧붙일 말', lines(f.text, { maxLength: MAX.text, placeholder: etc ? '줄을 바꿔 적으면 그대로 나옵니다' : '없으면 비워 두세요' }));
  const words = wordsOf(what).length > 1 && h('details.words', { ontoggle: () => words.open && words.scrollIntoView?.() }, h('summary', greet ? '다른 인사말 고르기' : '다른 문구 고르기'), wordsOf(what).map(one => button('button', one.replaceAll('\n', ' '), () => {
    text.input.value = one;
    text.input.dispatchEvent(new Event('input', { bubbles: true })); // 칸이 늘어나고 적은 것이 남는다
    words.open = false;
    text.scrollIntoView?.({ block: 'center' });
  })));
  const auto = () => titleOf({ what, ...f, title: '' });
  const part = PARTS[WHATS[what].kind]({ f, what, put, old });

  function put() {
    [f.shop, f.title, f.text] = [shop.input.value, title.input.value, text.input.value];
    part.read?.();
    if (!etc) {
      title.input.placeholder = auto();
    }
    draft.keep();
  }
  function save() {
    put();
    if (part.wrong?.()) {
      return;
    }
    const clean = str => str.trim().replace(/[ \t]+/g, ' ');
    if (etc && !clean(f.title) && !clean(f.text)) {
      return title.say('제목이나 알릴 말을 적으세요.', true);
    }
    if (id && !noteOf(id)) { // 적는 사이에 다른 창에서 지웠다
      return replace('sheet', { id });
    }
    const { shop: name, ...rest } = f;
    const next = {
      id: old?.id ?? newId(),
      what,
      wrote: old?.wrote ?? Date.now(),
      look: old?.look ?? { ...lookOf(what, store.data), ...style },
      ...rest,
      ...part.tidy?.(),
      title: clean(f.title),
      text: clean(f.text).replace(/\n{3,}/g, '\n\n'),
    };
    draft.clear();
    const undo = putNote(next);
    store.change((data) => {
      data.shop = clean(name);
      if (what === 'month') {
        data.weekly = f.weekly;
      }
    }, 0);
    if (old) {
      back();
      tell(paper ? '고쳤습니다. 바뀐 방침을 다시 붙이거나 올리세요.' : '고쳤습니다. 그림을 다시 보내세요.', undo);
    }
    else {
      finish('sheet', { id: next.id }, undefined, steps);
    }
  }

  const { rows, after = [] } = part;
  const view = screen(titleOf({ what, ...f, title: old?.title ?? '' }), '', moveOut(),
    draft.left && h('p.left', '적다 만 것입니다. ', button('button', old ? '처음 것으로' : '처음부터', () => {
      draft.clear();
      replace('write', { what, say, id, month, like, look, steps });
    })),
    form(save,
      h('div.block', shop),
      rows.length > 0 && h('div.block', rows),
      after,
      !etc && h('h2', paper ? '더 적을 것이 있으면' : '그림에 들어갈 글'),
      h('div.block', title, text),
      words,
      h('div.dock', h('button.btn', { type: 'submit' }, old ? '저장' : paper ? '방침 만들기' : '그림 만들기'))));
  view.addEventListener('input', put);
  put();
  view.leave = draft.leave;
  return view;
}
