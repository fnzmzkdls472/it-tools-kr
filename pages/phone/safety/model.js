// 작업 전 안전회의(TBM)와 위험성평가표의 자료와 셈. 화면과 그림은 여기서 나온 것만 쓴다
import { isDay, korean, parts, weekday } from '../core/day.js';
import { newId } from '../core/id.js';
import { isTime } from '../core/time.js';
import { TRADES } from './samples.js';

export { TRADES, newId };
export { dayWord } from '../core/day.js';

export const MAX = { site: 30, name: 20, lead: 30, place: 40, work: 200, what: 100, how: 160, talk: 300, title: 40, spot: 40, with: 120, mean: 80 };
export const MANY = { risks: 10, people: 60, photos: 4, items: 60 };

// 회의에서 함께 확인하는 것. 종이 양식(scripts/blank-safety.mjs)과 같은 말이다
export const CHECKS = {
  body: '몸이 안 좋은 사람이 없음',
  gear: '보호구를 갖추어 바르게 씀',
  tool: '공구와 기계, 전선이 멀쩡함',
  exit: '다쳤을 때 연락할 곳과 나가는 길을 앎',
  fresh: '새로 온 사람에게 따로 알려 줌',
};
// 위험성을 나누는 세 가지와 그 뜻. 뜻은 사업장마다 고쳐 쓸 수 있다(지침 제11조)
export const GRADES = {
  high: ['상', '죽거나 크게 다칠 수 있음. 고칠 때까지 그 일을 멈춤'],
  mid: ['중', '병원에 갈 만큼 다칠 수 있음. 날을 정해 고침'],
  low: ['하', '다칠 일이 거의 없음(허용할 수 있는 수준). 지금 조치를 이어 감'],
};
export const KINDS = { first: '최초평가', year: '정기평가', now: '수시평가' };
export const WAYS = { wall: '게시', meet: '작업 전 안전회의', teach: '안전보건교육', talk: '설명회', paper: '문서', chat: '문자나 카카오톡' };

export const gradeText = key => GRADES[key]?.[0] ?? '';
export const meanings = ({ grades }) => Object.fromEntries(Object.entries(GRADES).map(([key, [, text]]) => [key, grades?.[key] || text]));

// site: 사업장 이름, 늘 진행하는 사람, 마지막에 고른 업종(TRADES 의 key), 고쳐 쓴 상·중·하의 뜻(고치지 않았으면 null), 작은 글씨
// meets: { id, day, from 시작한 시각, to 끝난 시각, place, lead 진행한 사람, work 오늘 할 일,
//          risks: [{ what 조심할 것, how 이렇게 합니다 }], checks: [CHECKS 의 이름], talk 나온 의견과 고친 것,
//          people: [{ name, here 왔는지, ink 서명(없으면 null) }], photos: [번호], fixed 서명받은 뒤에 고친 날, wrote 적은 날 }
// sheets: { id, title 작업(공정), kind, day 평가한 날, lead 담당자, with 함께한 사람, told 알린 날, ways: [WAYS 의 이름],
//           items: [{ id, work, risk 위험 요인, now 지금 하고 있는 조치, grade, plan 줄일 대책, who 맡은 사람, due 언제까지, done 끝낸 날, after 고친 뒤 위험성 }], wrote }
export const empty = () => ({ site: { name: '', lead: '', trade: '', grades: null, foot: true }, meets: [], sheets: [] });
export const newMeet = () => ({ id: newId(), day: '', from: '', to: '', place: '', lead: '', work: '', risks: [], checks: [], talk: '', people: [], photos: [], fixed: '', wrote: '' });
export const newSheet = () => ({ id: newId(), title: '', kind: 'first', day: '', lead: '', with: '', told: '', ways: [], items: [], wrote: '' });
export const newItem = () => ({ id: newId(), work: '', risk: '', now: '', grade: '', plan: '', who: '', due: '', done: '', after: '' });

// ---- 시각과 시간
const LONG = 180; // 회의가 이보다 길면 시각을 잘못 적은 것으로 본다
const at = time => time.split(':').reduce((sum, n) => sum * 60 + Number(n), 0);
// 시작에서 끝까지 몇 분인지. 자정을 넘기면 다음 날로 본다. 말이 안 되면 -1
export function between(from, to) {
  const n = isTime(from) && isTime(to) ? (at(to) - at(from) + 1440) % 1440 : -1;
  return n > LONG ? -1 : n;
}
export const minutes = ({ from, to }) => Math.max(0, between(from, to));
export const timeText = n => [n >= 60 && `${Math.floor(n / 60)}시간`, (n < 60 || n % 60 > 0) && `${n % 60}분`].filter(Boolean).join(' ');
export const spanText = meet => `${meet.from} ~ ${meet.to} (${timeText(minutes(meet))})`;
export const dayText = day => `${korean(day)} ${weekday(day)}요일`;

// ---- 회의
export const present = ({ people }) => people.filter(({ here }) => here);
export const absent = ({ people }) => people.filter(({ here }) => !here);
export const unsigned = meet => present(meet).filter(({ ink }) => !ink);
export function headText(meet) {
  const [here, all] = [present(meet).length, meet.people.length];
  return here === all ? `${all}명` : `${all}명 가운데 ${here}명`;
}

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byTime = (a, b) => compare(a.day, b.day) || compare(a.from, b.from);
// 그 달이나 그 해의 회의. 이른 것부터
export const meetsOf = ({ meets }, span) => meets.filter(({ day }) => day.startsWith(span)).sort(byTime);
export const sumOf = meets => meets.reduce((sum, meet) => sum + minutes(meet), 0);

// ---- 사람마다 모인 시간. 정기교육은 반기마다 더한다. 반기는 '2026-2' 처럼 적는다
export function halfOf(day) {
  const [y, m] = parts(day);
  return `${y}-${m > 6 ? 2 : 1}`;
}
export function halfText(half) {
  const [y, side] = parts(half);
  return `${y}년 ${side === 1 ? '상반기 (1월~6월)' : '하반기 (7월~12월)'}`;
}
export function moveHalf(half, n) {
  const [y, side] = parts(half);
  const next = y * 2 + side - 1 + n;
  return `${Math.floor(next / 2)}-${next % 2 + 1}`;
}
export const monthsOf = half => Array.from({ length: 6 }, (_, i) => i + (parts(half)[1] === 1 ? 1 : 7));
// [{ name, count 온 날, missed 빠진 날, months: [달마다 몇 분], total }]. 오래 모인 사람부터
export function hoursOf({ meets }, half) {
  const all = new Map();
  meets.filter(({ day }) => halfOf(day) === half).forEach((meet) => {
    const month = (parts(meet.day)[1] - 1) % 6;
    meet.people.forEach(({ name, here }) => {
      const one = all.get(name) ?? { name, count: 0, missed: 0, months: [0, 0, 0, 0, 0, 0], total: 0 };
      if (here) {
        one.count++;
        one.months[month] += minutes(meet);
        one.total += minutes(meet);
      }
      else {
        one.missed++;
      }
      all.set(name, one);
    });
  });
  return [...all.values()].sort((a, b) => b.total - a.total || compare(a.name, b.name));
}

// ---- 전에 적은 것 다시 쓰기. 나중에 적은 것부터
const RECENT = 60;
const newest = ({ meets }) => [...meets].sort(byTime).reverse().slice(0, RECENT);
const unique = list => [...new Set(list.filter(Boolean))];
export const knownPlaces = data => unique(newest(data).map(({ place }) => place));
export const knownWorks = data => unique(newest(data).map(({ work }) => work));
export const knownLeads = data => unique([data.site.lead, ...newest(data).map(({ lead }) => lead), ...data.sheets.map(({ lead }) => lead)]);
// 같은 일을 했던 마지막 회의에서 조심한 것들
export const risksOf = (data, work) => newest(data).find(meet => meet.work === work)?.risks ?? [];
export const knownNames = data => unique(newest(data).flatMap(({ people }) => people.map(({ name }) => name)));
// 새 회의에 미리 넣어 둘 것: 지난번의 장소, 진행한 사람, 모인 사람(지난번에 빠진 사람은 빠진 채로)
export function startOf(data) {
  const [last] = newest(data);
  return {
    place: last?.place ?? '',
    lead: last?.lead ?? data.site.lead,
    people: (last?.people ?? []).map(({ name, here }) => ({ name, here })),
  };
}

// 적은 이름들을 하나씩 나눈다: '김보기, 이하늘' 은 둘이다
export const namesOf = text => unique(text.split(/[,，、;\n]/).map(name => name.trim().replace(/\s+/g, ' ').slice(0, MAX.name)));

// 못 온 사람에게 보낼 글
export function meetText(meet, site) {
  return [
    `${site.name && `[${site.name}] `}${dayText(meet.day)} 작업 전 안전회의`,
    meet.place && `장소: ${meet.place}`,
    `오늘 할 일: ${meet.work}`,
    '조심할 것',
    ...meet.risks.map(({ what, how }, i) => `${i + 1}. ${what}${how && ` → ${how}`}`),
    meet.talk && `나온 의견과 고친 것: ${meet.talk}`,
    '읽으셨으면 \'확인했습니다\'라고 답해 주세요.',
  ].filter(Boolean).join('\n');
}

// ---- 위험성평가표
export const isHeavy = grade => ['high', 'mid'].includes(grade);
export const needsFix = ({ grade, done, after }) => isHeavy(grade) && (!done || isHeavy(after)); // 고친 뒤에도 '상'이나 '중'이면 끝난 것이 아니다
export const isLate = (item, today) => needsFix(item) && Boolean(item.due) && item.due < today;
export const itemOf = (sheet, id) => sheet.items.find(item => item.id === id);
export function sheetText(sheet, today) {
  const [blank, fix, late] = [({ grade }) => !grade, needsFix, item => isLate(item, today)].map(test => sheet.items.filter(test).length);
  return !sheet.items.length ? '아직 적은 위험이 없습니다' : [`위험 ${sheet.items.length}개`, blank > 0 && `위험성을 정할 것 ${blank}개`, fix > 0 && `고칠 것 ${fix}개`, late > 0 && `날이 지난 것 ${late}개`, !blank && !fix && '고칠 것 없음'].filter(Boolean).join(', ');
}

// 아직 빠진 것: [어디, 할 말]. 법에서 적고 알리라는 것(시행규칙 제37조의3, 제37조의4)을 본다
export function lacks(sheet) {
  const count = test => sheet.items.filter(test).length;
  const [blank, bare, still] = [count(({ grade }) => !grade), count(item => needsFix(item) && !item.plan), count(({ done, after }) => done && !after)];
  return [
    blank > 0 && ['item', `위험성을 정하지 않은 것이 ${blank}개 있습니다.`],
    bare > 0 && ['item', `'상'이나 '중'인데 줄일 대책이 없는 것이 ${bare}개 있습니다.`],
    still > 0 && ['item', `고친 뒤 위험성을 정하지 않은 것이 ${still}개 있습니다.`],
    !sheet.lead && ['lead', '담당자를 적으세요.'],
    !sheet.with && ['with', '함께한 직원의 이름을 적으세요. 위험성평가는 그 일을 하는 직원과 함께 합니다.'],
    sheet.items.length > 0 && !sheet.told && ['told', '직원에게 알린 날을 적으세요. 결과는 직원에게 알립니다.'],
  ].filter(Boolean);
}

const join = (...list) => list.filter(Boolean).join(', ');
// 직원에게 결과를 알리는 글. 위험 요인, 정한 위험성, 대책과 고친 결과를 알린다(시행규칙 제37조의3)
export function tellText(sheet, site) {
  return [
    `${site.name && `[${site.name}] `}위험성평가 결과를 알립니다`,
    join(sheet.title, sheet.day && `${korean(sheet.day)}에 평가`),
    ...sheet.items.flatMap(({ risk, now, grade, plan, who, due, done, after }, i) => [
      `\n${i + 1}. ${risk}${grade && ` (위험성 ${gradeText(grade)})`}`,
      now && `지금: ${now}`,
      plan && `줄일 대책: ${plan}${who || due ? ` (${join(who, due && !done && `${korean(due)}까지`)})` : ''}`,
      done && `${korean(done)}에 끝냈습니다.${after && ` 고친 뒤 위험성은 ${gradeText(after)}입니다.`}`,
    ]),
    '\n일하다 다른 위험을 보면 바로 알려 주세요.',
  ].filter(Boolean).join('\n');
}

// 한 해 뒤에 다시 할 표. 고친 것은 '지금 하고 있는 조치' 로 옮기고, 위험성은 새로 정한다
export function again(sheet) {
  return {
    ...newSheet(),
    title: sheet.title,
    kind: 'year',
    lead: sheet.lead,
    with: sheet.with,
    items: sheet.items.map(item => ({ ...newItem(), work: item.work, risk: item.risk, now: item.done ? join(item.now, item.plan) : item.now, plan: item.done ? '' : item.plan, who: item.done ? '' : item.who })),
  };
}

// ---- 골라 넣을 것
export const samplesOf = key => TRADES.find(trade => trade.key === key).list.map(([work, risk, ways]) => ({ work, risk, ways }));
const EVERY = TRADES.flatMap(({ list }) => list);
export const waysFor = risk => EVERY.find(([, text]) => text === risk)?.[2] ?? [];
// 회의에서 말할 꼴로 바꾼다
export const fromSample = ({ risk, ways }) => ({ what: risk, how: ways.slice(0, 2).join(', ') });
export const fromItem = ({ risk, now, plan, done }) => ({ what: risk, how: join(now, done && plan) || plan });

// ---- 저장된 것이나 파일에서 읽은 것을 맞는 꼴로 고친다. 빠진 것은 처음 값으로 채우고, 날을 못 읽는 것은 뺀다
export function clean(raw) {
  const text = (x, most) => (typeof x === 'string' ? x.slice(0, most) : '');
  const day = x => (isDay(x) ? x : '');
  const time = x => (typeof x === 'string' && isTime(x) ? x : '');
  const list = (x, most) => (Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : []).slice(0, most);
  const keys = (x, of) => Object.keys(of).filter(key => Array.isArray(x) && x.includes(key));
  const one = (x, of, other) => (Object.keys(of).includes(x) ? x : other);
  const id = x => (typeof x === 'string' && x ? x : newId());
  const ink = x => (x && typeof x.ink === 'string' && x.w > 0 && x.h > 0 ? { w: x.w, h: x.h, ink: x.ink } : null);
  const [site, grades] = [Object(raw.site), Object(raw.site?.grades)];
  const mine = Object.fromEntries(Object.keys(GRADES).map(key => [key, text(grades[key], MAX.mean)]));
  return {
    site: { name: text(site.name, MAX.site), lead: text(site.lead, MAX.lead), trade: TRADES.some(({ key }) => key === site.trade) ? site.trade : '', grades: Object.values(mine).some(Boolean) ? mine : null, foot: site.foot !== false },
    meets: list(raw.meets).filter(meet => isDay(meet.day)).map(meet => ({
      id: id(meet.id),
      day: meet.day,
      from: time(meet.from),
      to: time(meet.to),
      place: text(meet.place, MAX.place),
      lead: text(meet.lead, MAX.lead),
      work: text(meet.work, MAX.work),
      risks: list(meet.risks, MANY.risks).map(({ what, how }) => ({ what: text(what, MAX.what), how: text(how, MAX.how) })),
      checks: keys(meet.checks, CHECKS),
      talk: text(meet.talk, MAX.talk),
      people: list(meet.people, MANY.people).filter(({ name }) => text(name, MAX.name).trim()).map(({ name, here, ink: sign }) => ({ name: text(name, MAX.name).trim(), here: here !== false, ink: ink(sign) })),
      photos: (Array.isArray(meet.photos) ? meet.photos : []).filter(photo => typeof photo === 'string').slice(0, MANY.photos),
      fixed: day(meet.fixed),
      wrote: day(meet.wrote),
    })),
    sheets: list(raw.sheets).map(sheet => ({
      id: id(sheet.id),
      title: text(sheet.title, MAX.title),
      kind: one(sheet.kind, KINDS, 'first'),
      day: day(sheet.day),
      lead: text(sheet.lead, MAX.lead),
      with: text(sheet.with, MAX.with),
      told: day(sheet.told),
      ways: keys(sheet.ways, WAYS),
      items: list(sheet.items, MANY.items).map(item => ({
        id: id(item.id),
        work: text(item.work, MAX.spot),
        risk: text(item.risk, MAX.what),
        now: text(item.now, MAX.how),
        grade: one(item.grade, GRADES, ''),
        plan: text(item.plan, MAX.how),
        who: text(item.who, MAX.name),
        due: day(item.due),
        done: day(item.done),
        after: one(item.after, GRADES, ''),
      })),
      wrote: day(sheet.wrote),
    })),
  };
}
