// 안내문의 자료와 글. 화면과 그림은 여기서 나온 것만 쓴다
import { date, full, isDay, korean, moveDay, moveMonth, parts, weekday } from '../core/day.js';
import { HOLIDAYS, isRed } from '../core/holidays.js';
import { newId } from '../core/id.js';
import { comma, read } from '../core/money.js';
import { clockText, isTime } from '../core/time.js';
import { COLORS, FONTS, SIZES } from './looks.js';
import { SCENES } from './scenes.js';

export { newId };

export const MAX = { shop: 20, title: 24, text: 200, say: 10, where: 40, cams: 80, tel: 20, ssid: 32, pass: 63, item: 20, won: 1e9, cover: 60, name: 30 };
export const MANY = { notes: 200, says: 10, lines: 4, items: 14, menu: 24 };
export const WHY = ['범죄 예방', '화재 예방', '시설 안전']; // 개인정보 보호법 제25조 제1항에서 가게에 맞는 것
// 영상을 지키는 방법. 앞은 고르는 화면의 말, 뒤는 방침에 적히는 말이다. 하고 있는 것만 적는다
export const CARE = {
  lock: ['녹화기와 앱에 비밀번호를 걸어 두었습니다', '녹화기와 휴대폰 앱에 비밀번호를 걸고, 정한 사람만 봅니다.'],
  away: ['녹화기를 잠긴 곳이나 손이 닿지 않는 곳에 두었습니다', '녹화기는 잠긴 곳이나 손님의 손이 닿지 않는 곳에 둡니다.'],
  log: ['영상을 보여 주거나 내준 일을 적어 둡니다', '영상을 보여 드리거나 내준 일은 날짜와 까닭을 적어 둡니다.'],
};

// ---- 붙일 것들. kind 는 적는 칸과 그림의 꼴이고, 나머지는 처음에 채워 둘 말이다
// icon 은 그림에 넣는 것, sign 은 고르는 화면에만 넣는 것이다. look 은 처음 만들 때의 모양. 없으면 마지막에 쓴 모양이다. holiday 는 쉬는 날을 달력에서 찾을 이름이다
const off = (name, title, text, more) => ({ kind: 'off', name, title, text, icon: 'off', ...more });
const etc = (name, icon, title, text) => ({ kind: 'etc', name, icon, title, text });
const cost = (name, icon, title, text, more) => ({ kind: 'price', name, icon, title, text, ...more }); // thing 한 줄에 적는 것, like 그 보기, flat 이면 지금 값을 묻지 않는 가격표, safe 면 보증보험에 들었는지도 적는다
// 인사 그림. scene 은 처음에 고른 그림(scenes.js), lead 는 맨 윗줄(name 은 '정미년 '처럼 그 해의 이름), ago 는 새해가 아니라 가는 해를 적는지
const hi = (name, sign, title, text, more) => ({ kind: 'greet', name, sign, title, text, ...more });
const [RED, SKY] = [{ color: 'red', font: 'batang' }, { color: 'sky', font: 'jua' }];
export const WHATS = {
  month: { kind: 'month', name: '휴무 달력', sign: 'month', text: '이용에 참고해 주세요.' },
  stop: off('임시 휴무', '임시 휴무 안내', '가게 사정으로 잠시 쉽니다. 찾아 주신 분께 죄송합니다.'),
  newyear: off('새해', '새해 휴무 안내', '새해 복 많이 받으세요.', { icon: 'sun', holiday: '새해 첫날', look: { color: 'black', font: 'batang' } }),
  seol: off('설날', '설날 휴무 안내', '새해 복 많이 받으시고, 가족과 함께 따뜻한 설 보내세요.', { icon: 'sun', holiday: '설날', look: RED }),
  chuseok: off('추석', '추석 휴무 안내', '가족과 함께 넉넉하고 즐거운 한가위 보내세요.', { icon: 'moon', holiday: '추석', look: { color: 'green', font: 'batang' } }),
  summer: off('여름휴가', '여름휴가 안내', '잘 쉬고 건강한 모습으로 뵙겠습니다.', { icon: 'beach', look: SKY }),
  xmas: off('성탄절', '성탄절 휴무 안내', '따뜻하고 즐거운 성탄절 보내세요.', { icon: 'tree', holiday: '성탄절', look: { color: 'green', font: 'jua' } }),
  works: off('내부 공사', '내부 공사 안내', '더 편한 가게로 다시 찾아뵙겠습니다.', { icon: 'tools', look: { color: 'black', font: 'black' } }),
  mourn: off('가족상', '상중 휴무 안내', '가족상으로 문을 닫습니다. 너그럽게 이해해 주시면 고맙겠습니다.', { icon: '', sign: 'mourn', look: { color: 'gray', font: 'batang' } }),
  hello: hi('새해 인사', 'sun', '새해 복 많이 받으세요', '지난 한 해 찾아 주셔서 고맙습니다.\n새해에도 정성을 다하겠습니다.', { scene: 'sunrise', look: { font: 'batang' }, lead: (year, name) => `${year}년 ${name}새해` }),
  lunar: hi('설날 인사', 'gift', '즐거운 설 보내세요', '가족과 함께 따뜻한 명절 보내시고\n새해에도 건강하시길 바랍니다.', { scene: 'pouch', look: { font: 'batang' }, lead: (year, name) => `${year}년 ${name}설날` }),
  thanks: hi('연말 인사', 'snow', '한 해 동안 고맙습니다', '올해도 찾아 주신 덕분에 잘 지냈습니다.\n따뜻하고 편안한 연말 보내세요.', { scene: 'snow', look: { font: 'black' }, ago: true, lead: year => `${year}년을 보내며` }),
  hours: { kind: 'open', name: '영업시간', icon: 'clock', title: '영업시간 안내', text: '공휴일에는 시간이 달라질 수 있습니다.' },
  price: cost('가격 변경', 'price', '가격 변경 안내', '재료값이 많이 올라 값을 올리게 되었습니다.\n맛과 양은 그대로 지키겠습니다.', { thing: '품목', like: '아메리카노', lift: [500, 1000] }),
  menu: cost('가격표', 'list', '가격표', '적힌 값이 실제로 내시는 금액입니다.', { thing: '품목', like: '아메리카노', flat: true }),
  // 헬스장, 요가, 필라테스가 가게 안에 붙여야 하는 것: 요금과 추가 비용, 그만둘 때 돌려주는 기준, 보증보험(중요한 표시·광고사항 고시 제2025-9호 Ⅳ. 8. 나)
  club: cost('회원권 요금표', 'gym', '이용요금과 환불 기준', '중간에 그만두시면, 이용하신 만큼과\n위약금(전체 요금의 10%)을 빼고 돌려 드립니다.', { thing: '회원권', like: '30회(3개월)', flat: true, safe: true }),
  fee: cost('학원비 변경', 'school', '교습비 변경 안내', '더 좋은 수업을 이어 가기 위해 교습비를 올립니다.\n늘 믿고 맡겨 주셔서 고맙습니다.', { thing: '과정', like: '초등 수학', lift: [10000, 20000] }),
  cctv: { kind: 'cctv', name: 'CCTV', icon: 'cctv', title: 'CCTV 촬영 중', text: '', look: { color: 'white', font: 'black', size: 'a4' } },
  policy: { kind: 'policy', name: 'CCTV 방침', icon: 'paper', title: 'CCTV 운영·관리 방침', text: '', look: { color: 'white', size: 'a4' } },
  wifi: { kind: 'wifi', name: '와이파이', icon: 'wifi', title: '와이파이 안내', text: '휴대폰 카메라로 비추면 바로 연결됩니다.', look: SKY },
  toilet: etc('화장실', 'toilet', '화장실 안내', '2층 계단 옆에 있습니다.\n비밀번호 1234*'),
  parking: etc('주차', 'parking', '주차 안내', '건물 뒤 주차장에 1시간 동안 무료로 대실 수 있습니다.\n나가실 때 차 번호를 말씀해 주세요.'),
  soldout: etc('재료 소진', 'soldout', '오늘 영업을 마칩니다', '준비한 재료가 모두 떨어졌습니다.\n내일 다시 뵙겠습니다.'),
  away: etc('잠시 외출', 'walk', '잠시 자리를 비웁니다', '오후 3시 30분까지 돌아오겠습니다.\n급하시면 전화 주세요.'),
  hire: etc('직원 모집', 'hire', '함께 일할 분을 찾습니다', '주말 오후 1시부터 6시까지\n관심 있으시면 편하게 말씀해 주세요.'),
  order: etc('주문 안내', 'mug', '주문 안내', '자리가 많지 않은 작은 가게입니다.\n한 분에 한 가지씩 주문 부탁드립니다.'),
  food: etc('외부 음식', 'food', '외부 음식 안내', '밖에서 사 오신 음식은 가게 안에서 드실 수 없습니다.\n이해해 주셔서 고맙습니다.'),
  self: etc('셀프 코너', 'self', '물과 반찬은 셀프입니다', '드실 만큼만 덜어 가시고, 모자라면 더 가져가세요.'),
  pet: etc('반려동물', 'dog', '반려동물 안내', '반려동물은 가게 안에 함께 들어오실 수 없습니다.\n장애인 보조견은 언제든 함께 들어오실 수 있습니다.'),
  pickup: etc('맡긴 물건', 'hanger', '찾아가실 물건이 있습니다', '다 된 지 오래된 물건을 맡고 있습니다.\n맡기신 것이 없는지 한 번 봐 주세요.'),
  move: etc('가게 이전', 'move', '가게를 옮깁니다', '2월 1일부터 새 자리에서 뵙겠습니다.\n새 주소: '),
  free: etc('직접 쓰기', 'talk', '', ''),
};
export const GROUPS = [
  ['쉬는 날', Object.keys(WHATS).filter(key => ['month', 'off'].includes(WHATS[key].kind))],
  ['인사', Object.keys(WHATS).filter(key => WHATS[key].kind === 'greet')],
  ['가게 안내', Object.keys(WHATS).filter(key => !['month', 'off', 'greet'].includes(WHATS[key].kind))],
];

// shop 가게 이름, foot 그림 맨 아래의 작은 글씨, look 마지막에 쓴 모양, weekly 매주 쉬는 요일(0 이 일요일)
// notes: { id, what, wrote 만든 때, look, title(비어 있으면 정해 둔 제목), text, 그리고 kind 마다 다른 것(FIELDS) }
export const LOOK = { color: 'cream', font: 'jua', size: 'square' };
export const empty = () => ({ shop: '', foot: true, look: { ...LOOK }, weekly: [], notes: [] });

// ---- 인사
const turn = year => (year - 4) % 12; // 그 해의 띠가 열둘 가운데 몇째인지. 쥐가 0, 양이 7
// 해의 이름. 2027 은 '정미'
export function ganji(year) {
  return `${'갑을병정무기경신임계'[(year - 4) % 10]}${'자축인묘진사오미신유술해'[turn(year)]}`;
}
// 고를 수 있는 그림. 띠 그림은 그 해에만 나온다
export const scenesOf = ({ year }) => Object.keys(SCENES).filter(key => [undefined, turn(year)].includes(SCENES[key].only));
// 맨 윗줄: all 해와 그 이름, year 해만, none 빼기. 정미년은 음력으로 세는 해라 설날에 시작한다. 그래서 1월 1일에는 이름을 빼려는 사람도 있다
export function leadOf({ what, year, lead }) {
  return lead === 'none' ? '' : WHATS[what].lead(year, lead === 'all' ? `${ganji(year)}년 ` : '');
}
export function leadsOf(note) { // 고를 수 있는 것들. 이름이 없는 줄이면 둘뿐이다
  const [all, year] = ['all', 'year'].map(lead => [lead, leadOf({ ...note, lead })]);
  return [all, ...(year[1] === all[1] ? [] : [year]), ['none', '빼기']];
}
export const senderOf = ({ by }, shop) => by || (shop && `${shop} 드림`);

// ---- 날짜
export const dayWord = day => `${korean(day)}(${weekday(day)})`; // '2월 6일(토)'
const short = day => `${parts(day)[2]}일(${weekday(day)})`; // '6일(토)'
export const WEEK = '일월화수목금토';
export const MONDAY = [1, 2, 3, 4, 5, 6, 0]; // 월요일부터 적은 요일
export const weekOf = day => WEEK.indexOf(weekday(day));
export const lastDay = month => parts(moveDay(date(...parts(moveMonth(month, 1)), 1), -1))[2];
export const daysOf = month => Array.from({ length: lastDay(month) }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);

// 다음에 오는 명절. 앞뒤로 이어진 빨간 날까지 { from, to }. 달력에 없으면 null
export function holidayOf(name, today) {
  const day = Object.keys(HOLIDAYS).find(day => day >= today && HOLIDAYS[day] === name);
  if (!day) {
    return null;
  }
  let [from, to] = [day, day];
  while (HOLIDAYS[moveDay(from, -1)]) {
    from = moveDay(from, -1);
  }
  while (HOLIDAYS[moveDay(to, 1)]) {
    to = moveDay(to, 1);
  }
  return { from, to };
}

// 쉬는 날인지. 매주 쉬는 요일에서 flips 에 있는 날만 뒤집는다
export const isOff = ({ weekly, flips }, day) => weekly.includes(weekOf(day)) !== flips.includes(day);

// 요일들을 짧은 말로. '매일', '평일', '주말', '화 ~ 금', '월, 수, 금', '월요일'
export function weekWord(days) {
  const list = MONDAY.filter(day => days.includes(day));
  const name = day => WEEK[day];
  const [first, last] = [MONDAY.indexOf(list[0]), MONDAY.indexOf(list[list.length - 1])];
  const known = { 7: '매일', 5: first === 0 && last === 4 && '평일', 2: first === 5 && '주말' }[list.length];
  return known || (list.length === 1 ? `${name(list[0])}요일` : list.length > 2 && last - first === list.length - 1 ? `${name(list[0])} ~ ${name(list[list.length - 1])}` : list.map(name).join(', '));
}

// ---- 시각. way 가 'ko' 면 '오전 11시', 아니면 '11:00'
const PART = { '00': ['오전', '밤'], '12': ['오후', '낮'], '01': ['오전', '새벽'], '02': ['오전', '새벽'], '03': ['오전', '새벽'], '04': ['오전', '새벽'], '05': ['오전', '새벽'] };
const timeWord = (time, way) => (way === 'ko' ? clockText(time).replace(...PART[time.slice(0, 2)] ?? ['', '']) : time);
const spanWord = ([from, to], way) => (from === to ? '24시간' : `${timeWord(from, way)} ~ ${way !== 'ko' && to === '00:00' ? '24:00' : timeWord(to, way)}`);

// ---- kind 마다 적는 것. first(처음에 채워 둘 값), clean(읽은 것을 맞는 꼴로)
const text = (x, most) => (typeof x === 'string' ? x.slice(0, most) : '');
const list = x => (Array.isArray(x) ? x : []);
const weeks = x => MONDAY.filter(day => list(x).includes(day));
const time = x => (isTime(x) ? x : '');
const line = (days, from, to) => ({ days, from, to });
const isCost = x => Number.isInteger(x) && x >= 0 && x <= MAX.won;
// 적은 값을 숫자로. 빈칸은 '', 값으로 쓸 수 없는 것은 NaN
export function costOf(x) {
  const n = typeof x === 'number' ? x : read(x);
  return n === null ? '' : isCost(n) ? n : Number.NaN;
}
// 다 적은 줄만 남긴다. 가격표에서는 값이 없는 줄이 작은 제목이고, 가격 변경에서는 바뀌는 값이 없으면 그대로인 품목이다
export function costsIn(items, flat) {
  const won = x => costOf(x) || (costOf(x) === 0 ? 0 : '');
  return items.map(one => ({ name: text(one?.name, MAX.item).trim().replace(/\s+/g, ' '), was: flat ? '' : won(one?.was), will: won(one?.will) }))
    .filter(({ name, will }) => name && (flat || will !== '')).slice(0, flat ? MANY.menu : MANY.items);
}
// 지금까지 적어 둔 값. 가격표에 적은 값에, 그 뒤에 알린 바뀐 값을 덮어쓴다
function costsOf(notes) {
  const costs = new Map();
  notes.filter(({ what }) => WHATS[what].kind === 'price').forEach(({ what, items }) => {
    if (WHATS[what].flat) {
      costs.clear();
    }
    items.forEach(({ name, will }) => costs.set(name, will));
  });
  return [...costs];
}
const FIELDS = {
  // month 어느 달, weekly 매주 쉬는 요일, flips 요일과 다르게 하는 날, says 시간이 다른 날 [{ day, say }]
  month: {
    first: (today, { weekly }) => ({ month: moveMonth(today.slice(0, 7), parts(today)[2] >= 20 ? 1 : 0), weekly, flips: [], says: [] }),
    clean: x => ({
      month: isDay(`${x.month}-01`) ? x.month : '2027-01',
      weekly: weeks(x.weekly),
      flips: [...new Set(list(x.flips).filter(isDay))].sort(),
      says: list(x.says).filter(one => isDay(one?.day)).slice(0, MANY.says).map(({ day, say }) => ({ day, say: text(say, MAX.say) })),
    }),
  },
  // from 첫날, to 마지막 날(비어 있으면 아직 모른다), at 다시 여는 시각
  off: {
    first(today, data, { holiday }) {
      const next = moveDay(today, 1);
      return { ...(holiday && holidayOf(holiday, today)) || { from: next, to: next }, at: '' };
    },
    clean({ from, to, at }) {
      const day = isDay(from) ? from : '2027-01-01';
      return { from: day, to: to === '' ? '' : isDay(to) && to >= day ? to : day, at: time(at) };
    },
  },
  // lines 요일마다 여닫는 시각, rest 쉬는 시간 [부터, 까지], last 마지막 주문, way 시각을 적는 법
  open: {
    first(today, { weekly }) {
      const open = [[1, 2, 3, 4, 5], [6, 0]].map(days => days.filter(day => !weekly.includes(day))).filter(days => days.length);
      return { lines: (open.length ? open : [[]]).map(days => line(days, '11:00', '21:00')), rest: ['', ''], last: '', way: '24' };
    },
    clean(x) {
      const lines = list(x.lines).slice(0, MANY.lines).map(one => line(weeks(one?.days), time(one?.from), time(one?.to)));
      return {
        lines: lines.length ? lines : [line([], '', '')],
        rest: [time(x.rest?.[0]), time(x.rest?.[1])],
        last: time(x.last),
        way: x.way === 'ko' ? 'ko' : '24',
      };
    },
  },
  // why 목적, where 장소, range 범위, hours 시간, tel 관리책임자의 연락처, firm 관리를 맡긴 회사(없으면 비운다)
  cctv: {
    first: () => ({ why: [WHY[0], WHY[2]], where: '매장 안', range: '매장 안 전체, 계산대, 출입문', hours: '24시간', tel: '', firm: '' }),
    clean: x => ({ why: WHY.filter(one => list(x.why).includes(one)), ...Object.fromEntries(['where', 'range', 'hours', 'firm'].map(key => [key, text(x[key], MAX.where)])), tel: text(x.tel, MAX.tel) }),
  },
  // 안내판에 적는 것에 더해: cams 대수와 위치, boss 관리책임자, team 담당 부서, eyes 볼 수 있는 사람, days 며칠 보관하는지, place 어디에, care 지키는 방법(CARE), from 언제부터
  policy: {
    first: today => ({ ...FIELDS.cctv.first(), cams: '', boss: '', team: '따로 두지 않음', eyes: '관리책임자', days: 30, place: '매장 안 녹화기', care: [], from: today }),
    clean: x => ({
      ...FIELDS.cctv.clean(x),
      cams: text(x.cams, MAX.cams),
      ...Object.fromEntries(['boss', 'team', 'eyes', 'place'].map(key => [key, text(x[key], MAX.where)])),
      days: Number.isInteger(x.days) && x.days > 0 && x.days < 1000 ? x.days : '',
      care: Object.keys(CARE).filter(one => list(x.care).includes(one)),
      from: isDay(x.from) ? x.from : '2027-01-01',
    }),
  },
  // from 언제부터(비워 두면 적지 않는다), items 품목마다 { name, was 지금 값, will 바뀌는 값 }. 모르는 값은 '' 이고, 가격표에서 값이 '' 이면 작은 제목이다
  // 회원권 요금표에만: safe 보증보험에 들었는지('' 아직 고르지 않음), cover 보장하는 곳과 기간, 금액
  price: {
    first(today, { notes }, { flat, safe }) {
      const known = costsOf(notes).filter(([, won]) => flat || won !== '').map(([name, won]) => ({ name, was: flat ? '' : won, will: flat ? won : '' }));
      return { from: flat ? '' : `${moveMonth(today.slice(0, 7), 1)}-01`, items: known.slice(0, flat ? MANY.menu : MANY.items), ...safe && { safe: '', cover: '' } };
    },
    clean({ what, from, items, safe, cover }) {
      const { flat, safe: asks } = WHATS[what];
      return { from: !flat && isDay(from) ? from : '', items: costsIn(list(items), flat), ...asks && { safe: ['yes', 'no', 'skip'].includes(safe) ? safe : '', cover: text(cover, MAX.cover) } };
    },
  },
  // ssid 와이파이 이름, pass 비밀번호, qr 카메라로 찍는 그림을 넣을지
  wifi: {
    first: () => ({ ssid: '', pass: '', qr: true }),
    clean: x => ({ ssid: text(x.ssid, MAX.ssid), pass: text(x.pass, MAX.pass), qr: x.qr !== false }),
  },
  // year 맨 윗줄에 적는 해, lead 그 줄을 적는 법(all, year, none), to 받는 분, by 보내는 사람(비어 있으면 '가게 이름 드림'), scene 그림
  greet: {
    first(today, data, { scene, ago }) { // 칠월부터는 오는 해의 인사로 본다
      const [y, m] = parts(today);
      return { year: y + (m > 6) - Boolean(ago), lead: 'all', to: '', by: '', scene };
    },
    clean({ what, year, lead, to, by, scene }) {
      const y = Number.isInteger(year) && year > 2000 && year < 2100 ? year : 2027;
      return { year: y, lead: ['year', 'none'].includes(lead) ? lead : 'all', to: text(to, MAX.name), by: text(by, MAX.name), scene: scenesOf({ year: y }).includes(scene) ? scene : WHATS[what].scene };
    },
  },
  etc: { first: () => ({}), clean: () => ({}) },
};
export const kindOf = ({ what }) => WHATS[what].kind;

// 적는 값만 고른다
export const pick = note => Object.fromEntries(Object.entries(note).filter(([key]) => !['id', 'what', 'wrote', 'look'].includes(key)));
// 새로 적을 때의 값. etc 는 제목까지 채워 두고, 나머지는 비워 두면 정해 둔 제목이 나온다
export function fresh(what, today, data) {
  const { kind, title, text, ...more } = WHATS[what];
  const last = data.notes.filter(note => note.what === what).pop(); // 전에 만든 것이 있으면 바뀌지 않는 것을 이어 쓴다
  const f = { title: kind === 'etc' ? title : '', text, ...FIELDS[kind].first(today, data, more) };
  if (last && ['open', 'cctv', 'policy', 'wifi'].includes(kind)) {
    const { title, text, ...rest } = pick(last);
    return { ...f, title, text, ...rest, ...(kind === 'policy' && { from: today }) }; // 시행하는 날은 새로 정한다
  }
  if (last && kind === 'greet') { // 받는 분만 바꿔 여러 장을 만든다. 해가 바뀌면 없어진 그림은 처음 것으로 돌아간다
    const { title, text, lead, by, scene } = last;
    return { ...f, title, text, lead, by, scene: scenesOf(f).includes(scene) ? scene : f.scene };
  }
  if (['cctv', 'policy'].includes(kind)) { // 안내판을 만들었으면 방침에, 방침을 만들었으면 안내판에 같은 것을 다시 적지 않는다
    const other = data.notes.filter(note => ['cctv', 'policy'].includes(note.what)).pop();
    return other ? { ...f, ...Object.fromEntries(Object.keys(FIELDS.cctv.first()).map(key => [key, other[key]])) } : f;
  }
  return last && more.flat ? { ...f, title: last.title, text: last.text, ...more.safe && { safe: last.safe, cover: last.cover } } : last && kind === 'month' ? { ...f, title: '', text: last.text } : f;
}
export function lookOf(what, data) {
  const last = data.notes.filter(note => note.what === what).pop();
  return { ...data.look, size: LOOK.size, ...WHATS[what].look, ...last?.look };
}

// ---- 글. 제목은 따로 적은 것이 먼저다
export function titleOf(note) {
  const { what, title } = note;
  return title || (kindOf(note) === 'month' ? `${parts(note.month)[1]}월 휴무 안내` : WHATS[what].title) || '안내';
}

// 쉬는 날을 글로. weekly 만 쉬면 '매주 월요일', 뒤집은 날은 따로 적는다
function offWords(note) {
  const days = daysOf(note.month);
  const extra = days.filter(day => note.flips.includes(day) && isOff(note, day)).map(short);
  const every = weeks(note.weekly);
  const word = every.length && every.length < 7 ? `매주 ${every.map(day => WEEK[day]).join(', ')}요일` : '';
  return {
    off: [word, ...extra].filter(Boolean).join(', '),
    open: every.length ? days.filter(day => note.flips.includes(day) && !isOff(note, day)).map(short).join(', ') : '',
    says: note.says.filter(({ day, say }) => day.startsWith(note.month) && say && !isOff(note, day)).sort((a, b) => (a.day < b.day ? -1 : 1)),
  };
}

const LINES = {
  month(note) {
    const { off, open } = offWords(note);
    const all = `${off ? `${off} 쉽니다.` : '쉬는 날 없이 엽니다.'}${open ? ` ${open}은 엽니다.` : ''}`;
    return { lead: all.length > 46 ? '색칠한 날은 쉽니다.' : all };
  },
  off({ from, to, at }) {
    const open = to && moveDay(to, 1);
    return {
      lead: !to ? `${dayWord(from)}부터 당분간 쉽니다` : from === to ? `${dayWord(from)} 하루 쉽니다` : `${dayWord(from)} ~ ${dayWord(to)}`,
      more: to ? `${dayWord(open)}${at ? ` ${timeWord(at, 'ko')}` : ''}부터 문을 엽니다` : '다시 여는 날은 정해지는 대로 알려 드리겠습니다',
    };
  },
  price: ({ from }) => ({ lead: from && `${dayWord(from)}부터 바뀝니다` }),
  cctv: ({ why }) => ({ lead: `${why.join(', ')}을 위해 촬영하고 있습니다` }),
  policy: ({ cams }) => ({ lead: cams }),
};

// 덧붙일 말. 회원권 요금표에는 보증보험에 들었는지도 적는다
const wordsIn = ({ text, safe, cover }) => [text, { no: '보증보험에는 들지 않았습니다.', yes: `보증보험: ${cover}` }[safe]].filter(Boolean).join('\n');

// 표에 넣을 줄
const wonWord = n => (n === '' ? '' : n ? `${comma(n)}원` : '무료');
const ROWS = {
  open({ lines, rest, last, way }) {
    const used = lines.filter(({ days, from, to }) => days.length && from && to);
    const none = MONDAY.filter(day => !used.some(({ days }) => days.includes(day)));
    return [
      ...used.map(({ days, from, to }) => [weekWord(days), spanWord([from, to], way)]),
      used.length && none.length && [weekWord(none), '쉽니다', 'off'],
      rest[0] && rest[1] && ['브레이크타임', spanWord(rest, way)],
      last && ['마지막 주문', timeWord(last, way)],
    ].filter(Boolean);
  },
  price: ({ items }) => items.map(({ name, was, will }) => [name, [was, will].map(wonWord).filter(Boolean).join(' → ')]),
  cctv: ({ why, where, range, hours, tel, firm }) => [['설치 목적', why.join(', ')], ['설치 장소', where], ['촬영 범위', range], ['촬영 시간', hours], ['관리책임자 연락처', tel], ...firm ? [['관리를 맡은 곳', firm]] : []],
  wifi: ({ ssid, pass }) => [['이름', ssid], ['비밀번호', pass || '없음']],
};
export const rowsOf = note => ROWS[kindOf(note)]?.(note) ?? [];

// 카메라가 읽는 와이파이 글. 뜻이 있는 글자는 앞에 \ 를 붙인다
const plain = str => str.replace(/([\\;,:"])/g, '\\$1');
export const wifiText = ({ ssid, pass }) => `WIFI:T:${pass ? 'WPA' : 'nopass'};S:${plain(ssid)};${pass ? `P:${plain(pass)};` : ''};`;

// 달력의 줄들: 줄마다 일곱 칸, 없는 날은 null
export function weeksOf(note) {
  const rows = [];
  for (const day of daysOf(note.month)) {
    const at = weekOf(day);
    if (!rows.length || at === 0) {
      rows.push(Array.from({ length: 7 }).fill(null));
    }
    const off = isOff(note, day);
    rows[rows.length - 1][at] = { day, n: parts(day)[2], tone: isRed(day) ? 'sun' : at === 6 ? 'sat' : '', off, say: off ? '' : note.says.find(one => one.day === day)?.say ?? '' };
  }
  return rows;
}

// 며칠을 나란히: 쉬는 날들과 다시 여는 날. 여섯 칸이 넘으면 가운데를 줄인다. 달이 바뀐 첫 칸에는 달도 적는다
function stripOf({ from, to }) {
  const count = (Date.parse(to) - Date.parse(from)) / 864e5 + 1;
  const open = moveDay(to, 1);
  const days = count > 5 ? [from, to, open] : Array.from({ length: count + 1 }, (_, i) => moveDay(from, i));
  const cells = days.map((day, i) => {
    const [, m, d] = parts(day);
    return { n: i && m !== parts(days[i - 1])[1] ? `${m}/${d}` : String(d), week: weekday(day), tone: isRed(day) ? 'sun' : weekday(day) === '토' ? 'sat' : '', off: day !== open, say: day !== open ? '휴무' : '영업' };
  });
  return count > 5 ? [cells[0], { gap: `${count}일 동안` }, ...cells.slice(1)] : cells;
}

// 그림(draw.js)에 넣을 것
export function posterOf(note, { shop, foot }) {
  const kind = kindOf(note);
  if (kind === 'greet') {
    const { scene, to, text } = note;
    return { scene, lead: leadOf(note), title: titleOf(note), to, text, from: senderOf(note, shop), foot: foot ? 'too-liz.com' : '' };
  }
  const { lead = '', more = '' } = LINES[kind]?.(note) ?? {};
  return {
    icon: WHATS[note.what].icon,
    shop,
    title: titleOf(note),
    lead,
    main: {
      month: () => ({ type: 'calendar', rows: weeksOf(note) }),
      off: () => note.to && { type: 'strip', days: stripOf(note) },
      open: () => ({ type: 'table', big: true, rows: rowsOf(note) }),
      price: () => note.items.length > 0 && { type: 'prices', rows: note.items.map(({ name, was, will }) => [name, wonWord(was), wonWord(will)]) },
      cctv: () => ({ type: 'table', rows: rowsOf(note) }),
      wifi: () => (note.qr ? { type: 'qr', text: wifiText(note), rows: rowsOf(note) } : { type: 'table', big: true, rows: rowsOf(note) }),
    }[kind]?.() || null,
    more,
    text: wordsIn(note),
    foot: foot ? '안내문 만들기 too-liz.com' : '',
  };
}

// 인스타그램이나 카카오톡에 붙여 넣을 글
export function message(note, shop) {
  const kind = kindOf(note);
  if (kind === 'policy') { // 홈페이지에 올릴 글
    return [titleOf(note), opening(shop), ...clausesOf(note).map(([name, lines], i) => [`${i + 1}. ${name}`, ...lines].join('\n'))].join('\n\n');
  }
  if (kind === 'greet') {
    const title = titleOf(note);
    return [note.to, /[가-힣]$/.test(title) ? `${title}.` : title, note.text, senderOf(note, shop)].filter(Boolean).join('\n');
  }
  const { lead, more } = LINES[kind]?.(note) ?? {};
  const words = kind === 'month' && offWords(note);
  const lines = kind === 'month'
    ? [
        words.off ? `쉬는 날: ${words.off}` : lead,
        words.open && `문을 여는 날: ${words.open}`,
        words.says.length > 0 && `시간이 다른 날: ${words.says.map(({ day, say }) => `${short(day)} ${say}`).join(', ')}`,
      ]
    : [lead && `${lead}.`, ...rowsOf(note).map(([name, value]) => (kind === 'open' ? `${name} ${value}` : value ? `${name}: ${value}` : `[${name}]`)), more && `${more}.`];
  return [`${shop && `[${shop}] `}${titleOf(note)}`, ...lines, wordsIn(note)].filter(Boolean).join('\n');
}

// CCTV 운영·관리 방침. 개인정보 보호법 시행령 제25조 제1항에서 적으라고 한 여덟 가지를 그 차례대로 적는다: [[제목, [줄]]]
// 읽고 쓴 것: 법 제25조, 시행령 제25조와 제31조, 표준 개인정보 보호지침 제36조 ~ 제47조 (2026년 12월)
export function clausesOf({ why, range, hours, tel, firm, cams, boss, team, eyes, days, place, care, from, text }) {
  const [crime, rest] = [why.includes(WHY[0]), why.some(one => one !== WHY[0])];
  return [
    ['설치 근거와 목적', [`개인정보 보호법 제25조 제1항 ${[crime && '제2호', rest && '제3호'].filter(Boolean).join('와 ')}에 따라 ${why.join(', ')}을 위해 설치했습니다.`]],
    ['설치 대수와 위치, 촬영 범위', [`대수와 위치: ${cams}`, `촬영 범위: ${range}`]],
    ['관리책임자와 영상을 볼 수 있는 사람', [`관리책임자: ${boss} (연락처 ${tel})`, `담당 부서: ${team || '따로 두지 않음'}`, `영상을 볼 수 있는 사람: ${eyes}`, firm && `관리를 맡은 곳: ${firm}`]],
    ['촬영 시간, 보관 기간과 장소, 처리 방법', [`촬영 시간: ${hours}`, `보관 기간: 찍은 날부터 ${days}일`, `보관 장소: ${place}`, '보관 기간이 지난 영상은 되살릴 수 없게 지우고, 종이로 뽑은 것은 잘게 찢거나 태웁니다.']],
    ['영상을 확인하는 방법과 장소', ['관리책임자에게 미리 연락하고 오시면, 영상을 보관하는 곳에서 확인하실 수 있습니다.']],
    ['영상을 보여 달라는 요구가 있을 때', ['본인이 찍힌 영상은 보여 달라고 하거나, 찍혔는지 확인해 달라고 하실 수 있습니다. 신분증으로 본인이나 정당한 대리인인지 확인하고 지체 없이 조치합니다.', '함께 찍힌 다른 분은 알아볼 수 없게 가립니다. 법에 따라 보여 드릴 수 없을 때는 10일 안에 그 까닭을 알려 드립니다.']],
    ['영상을 지키는 방법', Object.keys(CARE).filter(one => care.includes(one)).map(one => CARE[one][1])],
    ['그 밖에 지키는 것', ['소리는 녹음하지 않습니다. 설치한 목적과 다르게 카메라를 움직이거나 다른 곳을 비추지 않습니다.', ...text.split('\n'), `이 방침은 ${full(from)}부터 시행하고, 내용이 바뀌면 바뀐 방침을 다시 알립니다.`]],
  ].map(([name, lines]) => [name, lines.filter(Boolean)]);
}
export function opening(shop) {
  return `${shop || '이 가게'}에서는 개인정보 보호법 제25조에 따라 CCTV(고정형 영상정보처리기기)를 다음과 같이 운영하고 관리합니다.`;
}

// ---- 저장된 것이나 파일에서 읽은 것을 맞는 꼴로 고친다. 무엇인지 모르는 것은 뺀다
const among = (x, all, first) => (Object.keys(all).includes(x) ? x : first);
const cleanLook = x => ({ color: among(x?.color, COLORS, LOOK.color), font: among(x?.font, FONTS, LOOK.font), size: among(x?.size, SIZES, LOOK.size) });
export function clean(raw) {
  return {
    shop: text(raw.shop, MAX.shop),
    foot: raw.foot !== false,
    look: cleanLook(raw.look),
    weekly: weeks(raw.weekly),
    notes: list(raw.notes).filter(one => among(one?.what, WHATS)).slice(-MANY.notes).map(one => ({
      id: typeof one.id === 'string' ? one.id : newId(),
      what: one.what,
      wrote: Number.isFinite(one.wrote) ? one.wrote : 0,
      look: cleanLook(one.look),
      title: text(one.title, MAX.title),
      text: text(one.text, MAX.text),
      ...FIELDS[kindOf(one)].clean(one),
    })),
  };
}
