// 칸 하나에 적힌 시각과 길이를 읽는다. 시각은 그날 0시부터 센 분이고, 다음 날이면 1440 을 넘는다
import { clean } from './date.js';
import { tokens } from './tokens.js';

const DAY = 1440;
const LABELLED = { rest: ['brk', 'rest'], gone: ['gone', 'away'], sum: ['sum'] };
const EMPTY = { times: [], spans: [], rest: [], away: [], odd: [], brk: null, gone: null, len: null, sum: null, word: '', vague: false, num: null };
// '09:00-15:00(-30)' 과 '18:04(-60)' 은 쉰 시간을 뺀다는 말이고, '23:50(-1)' 은 전날이라는 말이다
const LESS = /(\d\s*시?\s*[~-]\s*(?:익일\s*)?\d{1,2}(?::\d\d|시)?)\s*\(\s*-\s*(\d{1,2}:\d\d|\d{1,3}(?:\.\d+)?)\s*(시간|h|분|m)?\s*\)/gi;
const LONE = /^(\s*(\d{1,2})\s*[:시]\s*(?:\d\d\s*분?)?)\s*\(\s*-\s*(\d{1,3})\s*(?:일|분)?\s*\)\s*$/;
const less = (n, unit) => (n.includes(':') ? `${Number(n.split(':')[0]) * 60 + Number(n.split(':')[1])}분` : n + (/^[시h]/i.test(unit ?? '') || (!unit && n < 5) ? '시간' : '분'));
const lessIn = text => text.replace(LESS, (all, span, n, unit) => `${span} 휴게 ${less(n, unit)}`).replace(LONE, (all, time, h, n) => (n > 9 ? `${time} 휴게 ${n}분` : n > 1 ? all : `${time}${h < 12 ? '' : '(전일)'}`));
const store = new Map();
// 칸의 글을 풀어 놓는다.
// times 구간이 아닌 시각들, spans [앞, 뒤] (모르면 null), rest 쉰 구간, away 외출 구간, odd 한쪽만 있는 쉬기나 외출, brk 쉰 분, gone 외출한 분, len 이름표 없는 길이, sum 셈해 둔 길이, word 남은 말, vague '9시쯤'
// 시각 하나는 { t, next, on, star, h12, side }. on 은 바로 앞에 적힌 날짜. loose 이면 '9-18' 처럼 시만 적은 것도 시각으로 본다. dots 이면 9.35 를 9시 35분으로 본다
export function timesIn(given, loose = false, dots = false) {
  const key = `${loose ? 1 : 0}${dots ? 1 : 0}${given}`;
  let found = store.get(key);
  if (!found) {
    found = readTimes(clean(given), loose, dots);
    store.size > 90000 && store.clear();
    store.set(key, found);
  }
  return found;
}
function readTimes(given, loose, dots) {
  const even = given.includes('-') ? lessIn(given) : given;
  const text = /^\D*[ap]\.?m\.?\s*\d/i.test(given) ? even.replace(/(\d)\s+(?=[ap]\.?m\.?\s*\d)/gi, '$1\n') : even; // 'AM 08:49 PM 06:02' 의 PM 은 뒤엣것의 것이다
  if (!/\d|정오|자정/.test(text) || /^(?:19|20)\d\d\s?[-./년]\s?(?:0?[1-9]|1[0-2])\s?월?\.?$/.test(text)) { // '2026-12' 는 구간이 아니라 달이다
    return { ...EMPTY, word: words(text) };
  }
  const list = tokens(text, loose, dots);
  const out = { ...EMPTY, times: [], spans: [], rest: [], away: [], odd: [] };
  const [said, marks] = [[], []];
  let [label, open, lead, closed] = ['', null, false, null];
  const seen = kind => (list.findIndex(x => x.kind === kind));
  const first = list.find(x => x.kind === 'time' || (x.kind === 'label' && /^(?:in|out)$/.test(x.label)));
  const after = first?.kind === 'time' && seen('label') >= 0; // '09:00 출근 18:00 퇴근' 은 이름표가 뒤에 온다
  list.forEach((x, i) => {
    if (x.kind === 'time') {
      const put = span => (label === 'rest' ? out.rest : label === 'gone' ? out.away : out.spans).push(span);
      if (label === 'sum' && !open && !lead && !joins(list, i)) { // '근무시간 8:30'
        out.sum = x.t;
        label = '';
      }
      else if (open) {
        open[1] = later(open[0], x);
        [open, closed] = [null, { i, span: open }];
      }
      else if (lead) {
        put([null, x]);
      }
      else if (joins(list, i)) {
        const span = [x, null];
        put(span);
        open = span;
      }
      else {
        const side = after ? list[i + 1]?.label : label;
        (label === 'rest' || label === 'gone' ? out.odd : out.times).push({ ...x, side: /^(?:in|out)$/.test(side ?? '') ? side : '' });
      }
      lead = false;
    }
    else if (x.kind === 'sep') {
      lead = !open && list[i - 1]?.kind !== 'time' && nextTime(list, i);
    }
    else if (x.kind === 'length') {
      const what = /\+$/.test(list[i - 1]?.text ?? '') ? 'other' : label || (list[i + 1]?.kind === 'label' ? list[i + 1].label : ''); // '+2h' 는 더 일한 시간이다
      const slot = { rest: 'brk', gone: 'gone', other: 'none', sum: 'sum' }[what] ?? 'len';
      slot === 'none' ? said.push(x.text) : out[slot] = (out[slot] ?? 0) + x.n;
    }
    else if (x.kind === 'label') {
      label = x.label;
      const kept = closed?.i === i - 1 && LABELLED[label]?.[1] && (!list[i + 1] || list[i + 1].kind === 'split') && list.filter(y => y.kind === 'time').length > 2 ? out[LABELLED[label][1]] : null;
      if (kept && out.spans.includes(closed.span)) { // '12:30~13:30 점심' 처럼 이름표가 뒤에 온 것
        out.spans.splice(out.spans.indexOf(closed.span), 1);
        kept.push(closed.span);
        label = '';
        return;
      }
      label === 'other' || (/^(?:in|out)$/.test(label) && (/미|누락/.test(text) || !list.some(y => y.kind === 'time'))) ? said.push(x.text) : LABELLED[label] && marks.push([label, x.text]);
    }
    else if (x.kind === 'num') {
      (label === 'rest' && x.n > 0) || (loose && isRest(list, i)) ? out.brk = (out.brk ?? 0) + (x.n < 10 ? x.n * 60 : x.n) : loose && out.num === null && !list.some(y => y.kind === 'time') ? out.num = x.n : said.push(x.text);
    }
    else if (x.kind === 'split') {
      open = null;
      label = /\n/.test(x.text) || label !== 'rest' ? '' : label;
    }
    else if (x.kind === 'about') {
      out.vague = true;
      said.push(x.text);
    }
    else if (x.kind === 'word' || x.kind === 'lost') {
      const isTimes = /^[x×]$/i.test(x.text) && i > 0 && list[i + 1]?.kind === 'num'; // '5h x 10,320' 의 곱하기
      const isUnrested = label === 'rest' && /^(?:[x×무]\W*$|없|안|못|no)/i.test(x.text); // '점심X'
      isUnrested ? out.brk ??= 0 : isTimes || said.push(x.text);
    }
  });
  if (out.spans.length && out.times.length) { // '08:57~18:04 (9:07)' 의 뒤엣것은 일한 길이다
    const whole = out.spans.reduce((n, [a, b]) => n + (a && b ? (b.t - a.t + DAY) % DAY : 0), 0);
    const i = out.times.findIndex(x => whole && x.t <= whole && x.t >= whole - 150);
    i >= 0 && (out.sum = out.times.splice(i, 1)[0].t);
  }
  marks.forEach(([key, text]) => LABELLED[key].some(k => (Array.isArray(out[k]) ? out[k].length : out[k] !== null)) || out.odd.length || said.push(text)); // '휴게 60분' 의 휴게는 읽었으니 말로 남기지 않는다
  out.word = words(said.join(' '));
  return out;
}
// '08:57⏎18:04⏎60' 처럼 두 시각 뒤에 홀로 적힌 수는 쉰 분이다. 100 이나 130 은 한 시간 삼십 분일 수도 있다
function isRest(list, i) {
  const { n } = list[i];
  return i === list.length - 1 && list.filter(x => x.kind === 'time').length === 2 && list.every(x => x.kind !== 'label' && x.kind !== 'length') && n >= 10 && n <= 240 && n % 5 === 0 && ![100, 130, 200, 230].includes(n);
}
function words(given) {
  const text = given.replace(/([가-힣a-z])\(([가-힣a-z ]+)\)/gi, '$1⟨$2⟩'); // '반차(오후)' 의 괄호는 말의 것이다
  return text.replace(/[()[\]{}<>:*~]+/g, ' ').replace(/(?:^|\s)[-+.,/|·]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').replace(/⟨/g, '(').replace(/⟩/g, ')').trim();
}
// 이 시각 바로 뒤에 물결이 오는가. 사이의 짧은 말('09:00 (오픈) ~')은 건너뛴다
function joins(list, i) {
  for (let k = i + 1; k < list.length && k < i + 4; k += 1) {
    if (list[k].kind === 'sep') {
      return true;
    }
    if (!['word', 'label', 'lost'].includes(list[k].kind)) {
      return false;
    }
  }
  return false;
}
function nextTime(list, i) {
  return list[i + 1]?.kind === 'time' || (['word', 'label', 'lost'].includes(list[i + 1]?.kind) && list[i + 2]?.kind === 'time');
}
// '오후 5:00 ~ 10:00' 의 뒤엣것에는 오후가 없다. 앞보다 늦은 첫 시각으로 본다
function later(a, b) {
  if (!a?.half || b.half || b.next || b.t > 720 || b.t > a.t) {
    return b;
  }
  return b.t + 720 > a.t ? { ...b, t: b.t + 720 } : b;
}
