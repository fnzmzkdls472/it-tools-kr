// 들어온 돈마다 명단의 누구 것인지 찾는다. 이름으로 확실한 것만 잇고, 헷갈리는 것은 누구일 수 있는지만 알려 사람에게 묻는다
import { coreOf, cutOf, givenIn, isCommon, isMachine, isPerson, isRefund, isSlip, isSurname, keysOf, monthsIn, namesIn, otherIn, plain, tailsIn, tidy, unitOf } from './names.js';

const FEW = 5; // 물을 때 먼저 보일 사람은 이만큼만
const YEAR = 12; // 한꺼번에 내는 것은 열두 달 치까지로 본다
const MOST = 3; // 함께 냈을 만한 묶음은 이만큼까지만 보인다
const EARLY = 3; // 돈을 먼저 보내고 이만큼 안에 주문서를 적는 분도 있다
const PAIRS = /외\s*\d{1,2}(?!\d)|부부|내외|가족|형제|자매|남매/; // 한 분의 이름으로 두 분 몫을 냈다는 말
const isEarly = (day, order) => (Date.parse(order) - Date.parse(day)) / 86400000 > EARLY;
export const monthOf = day => day.slice(0, 7);
const whenOf = x => x.month ?? monthOf(x.day); // 어느 달 것으로 세는 돈인지
const add = (map, key, value) => key && map.set(key, [...map.get(key) ?? [], value]);
const unique = list => Array.from(new Set(list));
const sum = list => list.reduce((n, x) => n + x, 0);
export const covers = (won, due) => due > 0 && won % due === 0 && won / due <= YEAR;

// 같은 이름으로 보낸 돈은 한 번만 묻는다. '토스' 나 '12월회비' 처럼 누구나 같은 이름이면 하나씩 묻는다
export const one = ({ at }) => `#${at}`;
export function payerOf(deposit) {
  const said = plain(deposit.name);
  return isCommon(said) && !unitOf(deposit.name) ? one(deposit) : said;
}

// 이름에서 한 글자씩 가린 것. '손보람' → '손·람', '손보·'. 한 글자만 다른 이름을 빨리 찾는다
const holes = name => (isPerson(name) ? Array.from({ length: name.length - 1 }, (_, i) => `${name.slice(0, i + 1)}·${name.slice(i + 2)}`) : []);
// ---- 명단에서 찾아보기 좋게. own: 그 사람의 이름, others: 그 사람 몫으로 보내는 다른 이름(부모, 대표)
function indexOf(people) {
  const [whole, own, others, starts, units, doors, tails, dues, near, cores, givens] = Array.from({ length: 11 }, () => new Map());
  const mains = people.map(({ name, names = [], unit, phone, phones = [], due }, p) => {
    const { all, main, full, more } = keysOf(name);
    add(whole, all, p);
    unique([main, full]).forEach(x => add(own, x, p)); // '김보기 초3' 은 '김보기' 로도 '김보기초3' 으로도 찾는다
    const rest = unique([...more, ...names.map(x => keysOf(x).main)]).filter(x => x !== main && !isCommon(x)); // '토스' 로 보내는 분은 여럿이다
    rest.forEach(x => add(others, x, p));
    unique([main, full, ...rest].flatMap(key => Array.from({ length: Math.max(0, key.length - 2) }, (_, i) => key.slice(0, i + 2)))).forEach(x => add(starts, x, p));
    const home = unit || unitOf(name);
    add(units, home, p);
    home.includes('-') && add(doors, home.split('-')[1], p); // '가동 101호' 를 '101호' 로 적기도 한다
    unique(names.map(coreOf)).filter(x => x.length > 1 && !isCommon(x)).forEach(x => add(cores, x, p));
    unique([...[phone, ...phones].filter(Boolean).map(x => x.slice(-4)), ...tailsIn(name)]).forEach(x => add(tails, x, p)); // '이하늘(5678)'
    main.length === 3 && isPerson(main) && isSurname(main) && !isCommon(main.slice(1)) && add(givens, main.slice(1), p);
    due > 0 && (dues.has(due) ? dues.get(due).push(p) : dues.set(due, [p]));
    unique([main, ...names.map(x => keysOf(x).main)]).forEach(key => holes(key).forEach(x => add(near, x, { p, key })));
    return main;
  });
  [whole, own].forEach((map) => { // 엑셀에 0101 로 보이는 호수를 통장에는 101 로 적어 보낸다. 101 이 따로 있으면 그분의 것이다
    const bare = new Map();
    map.forEach((who, key) => {
      const short = key.replace(/^0+(?=\d+$)/, '');
      map.has(short) || who.forEach(p => add(bare, short, p));
    });
    bare.forEach((who, key) => map.set(key, who));
  });
  const names = new Map([...own.keys(), ...others.keys()].map(key => [key, { who: unique([...own.get(key) ?? [], ...others.get(key) ?? []]), family: !own.has(key) }]));
  const folks = people.map(({ names: list = [] }) => list.map(x => keysOf(x).main));
  return { whole, names, mains, folks, starts, units, doors, tails, dues, near, cores, givens, longest: Array.from(names.keys()).reduce((n, x) => Math.max(n, x.length), 0) };
}

// 글 하나에서 찾은 사람들. groups: [{ who: 그 이름을 쓰는 사람들, family: 한 사람이 여럿의 몫을 내는 것인지 }], alone: 이름이 띄어 쓴 낱말인지, longer: 찍힌 글로 시작하는 더 긴 이름의 사람들
function look(text, { whole, names, starts, units, doors, longest }) {
  const said = plain(text);
  const home = unitOf(text);
  const unit = units.get(home) ?? (home.includes('-') ? units.get(home.split('-')[1]) : undefined); // 명단에 동을 적지 않았으면 호수만 견준다
  const number = home ? '' : tidy(text).normalize('NFKC').match(/(?:^|\D)([1-9]\d{2,3})(?!\d|월(?!세)|일|년|원|만|천|기|학번)/)?.[1]; // '303월세'
  const room = { groups: unit ? [{ who: unit, family: false }] : [], clear: Boolean(unit), alone: Boolean(unit), maybe: [], door: unit ? [] : (home ? doors.get(home) : units.get(number)) ?? [] };
  if (whole.get(said)?.length === 1 && !(names.get(said)?.who.length > 1)) {
    return { groups: [{ who: whole.get(said), family: false }], clear: true, alone: true, longer: said.length > 3 ? starts.get(said) : [] };
  }
  const { found, clear, alone, maybe } = namesIn(text, names, longest);
  // '하나은행' 은 하나은 님이 아니고, '정기회비' 가 정기 님의 회비인지는 모른다. 이름이 따로 적혔을 때만 그분이다
  if (isCommon(said) && !(clear && alone)) {
    return { ...room, maybe: clear ? found.flatMap(key => names.get(key).who) : [] };
  }
  // '보기치킨부' 는 보기치킨일 수도, 뒤가 잘린 보기치킨부산점일 수도 있다
  const from = found.length ? said.slice(said.lastIndexOf(found[found.length - 1])) : '';
  if (from.length > 3 && !names.has(from) && starts.has(from)) {
    return { groups: [], clear: false, maybe: [...starts.get(from), ...found.flatMap(key => names.get(key).who)] };
  }
  if (!found.length) {
    return { ...room, maybe: maybe.flatMap(key => names.get(key).who) };
  }
  return {
    groups: found.map((key) => {
      const { who, family } = names.get(key);
      const here = unit ? who.filter(p => unit.includes(p)) : []; // '302호 김보기'
      return { who: here.length ? here : who, family };
    }),
    clear,
    alone,
    longer: from.length > 3 ? starts.get(from) : [],
  };
}
// 은행은 이름을 열네다섯 바이트쯤에서 자른다. 그만큼 긴 이름은 끝까지 적힌 것인지 모른다
const isLong = text => Array.from(text).reduce((n, x) => n + (x > '~' ? 2 : 1), 0) > 13;
// 반이나 전화 끝자리가 함께 적혔는지. '7기' 의 7 은 '7월' 이나 '5만7천' 의 7 이 아니다
function tells(said, mark) {
  const text = plain(mark ?? '');
  return text.length > 1 && (/^\d/.test(text) ? new RegExp(`(?:^|\\D)${text}${/\d$/.test(text) ? '(?!\\d|월(?!세)|일|년|주|만|천|원(?!비))' : ''}`).test(said) : said.includes(text)); // '2기' 는 '12기' 가 아니다
}

// 받을 돈을 더해서 들어온 돈이 되는 사람들. 하나로 정해질 때만 준다
function exact(won, who, dues) {
  const all = sum(who.map(p => dues[p]));
  if (who.every(p => dues[p] > 0) && covers(won, all)) {
    return who;
  }
  if (who.length > 6) {
    return undefined;
  }
  const fits = [];
  for (let bits = 1; bits < 2 ** who.length; bits++) {
    const some = who.filter((_, i) => bits >> i & 1);
    some.every(p => dues[p] > 0) && sum(some.map(p => dues[p])) === won && fits.push(some);
  }
  return fits.length === 1 ? fits[0] : undefined;
}

// people: [{ name, due: 받을 돈(모르면 0), names: 이 사람 몫을 보내는 다른 이름들, unit, phone, phones, group, day: 주문하거나 계산서를 끊은 날, since: 언제부터 다달이 내는지, told: 통장에 없어도 된다고 명단에 적힌 말 }]
// deposits: [{ at: 줄 자리, day, month: 어느 달 것으로 세는지(없으면 day 의 달), time, won, name: 통장에 찍힌 이름, more: 함께 적힌 글들 }]
// answers: { 보낸 이름(payerOf) 이나 '#줄 자리': { who: [사람 번호…], done: 남은 돈을 더 묻지 않을지, again: 저절로 이은 것이 틀려서 다시 물을지 } }. who 가 비었으면 명단에 없는 돈
// monthly: 받을 돈이 한 달 치인지, months: 몇 달을 보는지, span: 볼 달들, away: 쉬거나 그만둔 분들의 이름
// about: 명단이 어느 달의 무슨 돈인지 { months: [12], title: '회비' }. '11월회비이하늘' 이나 '이하늘찬조금' 처럼 다른 돈이라고 적힌 것을 묻는다
// → { links: 들어온 돈마다 { who: [{ p, won }], how }, asks: [{ payer, list: 들어온 돈 번호들, who: 그럴듯한 사람들, sets: 함께 냈을 만한 사람들(형제), all: 모두 몇 사람, why, chosen: 이미 정한 사람들, left: 그 사람들 몫을 빼고 남은 돈, close: 앞의 몇 사람이 이름이 비슷해서 보인 것인지 }], people: 사람마다 { got, want, state, months, payers, days } }
// how: 'answer' 사람이 고름 | 'name' 이름 | 'won' 이름이 겹쳐 금액으로 고름 | 'level' 이름이 같은 사람들에게 하나씩 | 'cut' 잘린 이름 | 'phone' 전화 끝자리 | 'none' 명단에 없는 돈 | 'machine' 이자, 카드 대금 | '' 모름
//   | 'month' 'purpose' 'early' 이름으로 이었지만 다른 달, 다른 돈이라고 적혔거나 주문한 날보다 먼저 들어옴(그런 것이 아주 많을 때만. 몇 건이면 묻는다)
export function match(people, deposits, { answers: said = {}, monthly = false, months = 1, span = [], about, away = [] } = {}) {
  const answers = Object.assign(Object.create(null), said); // 'constructor' 라고 찍힌 돈도 있다
  const dues = people.map(x => x.due || 0);
  const index = indexOf(people);
  const gone = indexOf(away.map(name => ({ name })));
  const links = deposits.map(() => ({ who: [], how: '' }));
  const wait = new Map();
  const added = new Map(); // 물음마다 이미 합친 목록들
  const ask = (d, who, why, alone = false, more = {}) => {
    const payer = alone ? one(deposits[d]) : payerOf(deposits[d]);
    const now = wait.get(payer) ?? { payer, list: [], who: [], sets: [], why, chosen: [], left: 0, close: 0, ...more };
    now.list.push(d);
    const had = added.get(payer) ?? new Set();
    had.has(who) || (now.who = unique([...now.who, ...who]));
    added.set(payer, had.add(who));
    wait.set(payer, now);
  };
  const rest = []; // 그 사람 몫을 빼고도 남는 돈 { d, alone: 이 돈만 물을지, own: 자기 이름으로 더 보낸 것인지 }. 다른 사람 몫이 함께인지 나중에 묻는다
  const leaves = (d, who) => {
    const all = sum(who.map(p => dues[p]));
    return who.every(p => dues[p] > 0) && deposits[d].won > all && !(monthly && months > 1 && covers(deposits[d].won, all)) ? deposits[d].won - all : 0;
  };
  const taken = people.map(() => new Set()); // 어느 달의 돈을 찾았는지
  const give = (d, who, how) => {
    links[d] = { who: who.map(p => ({ p, won: 0 })), how };
    who.forEach(p => taken[p].add(whenOf(deposits[d])));
  };
  // 한 집인지. 보호자나 전화가 같으면 0, 성만 같으면 1, 아니면 2. 여럿이면 가장 먼 사이로 본다
  const numbers = people.map(({ phone, phones = [] }) => unique([phone, ...phones].filter(Boolean)));
  const isHome = (p, q) => index.folks[p].some(x => index.folks[q].includes(x)) || numbers[p].some(x => numbers[q].includes(x));
  const far = (p, q) => (isHome(p, q) ? 0 : isPerson(index.mains[p]) && isPerson(index.mains[q]) && index.mains[p][0] === index.mains[q][0] ? 1 : 2);
  const spread = who => Math.max(0, ...who.flatMap((p, i) => who.slice(i + 1).map(q => far(p, q))));
  // 함께 냈을 만한 묶음들. 많으면 한 집이거나 보낸 분과 성이 같은 것만 보이고, 그래도 많으면 보이지 않는다
  const best = (list, payer = '') => {
    const all = list.map(who => ({ who, home: spread(who) === 0, kin: isPerson(payer) && who.some(p => index.mains[p][0] === payer[0]) })).sort((a, b) => b.home - a.home || b.kin - a.kin);
    return ([all, all.filter(x => x.home), all.filter(x => x.home && x.kin), all.filter(x => x.kin)].find(x => x.length && x.length <= MOST) ?? []).map(x => x.who);
  };
  const together = who => (who.every(p => dues[p] > 0) ? sum(who.map(p => dues[p])) : 0);
  const textOf = d => [deposits[d].name, ...deposits[d].more ?? []].filter(Boolean);

  // ---- 1. 이름으로 찾는다
  const same = new Map(); // 한 이름에 여러 사람: 달과 사람들 → 들어온 돈들
  const lost = [];
  deposits.forEach((deposit, d) => {
    // 이름마다 고른 답은, 메모에 다른 분의 이름이 또렷이 적힌 돈에는 쓰지 않는다
    const kept = answers[payerOf(deposit)];
    const other = kept && !answers[one(deposit)] && (deposit.more ?? []).map(text => look(text, index)).some(x => x.clear && x.groups.length === 1 && x.groups[0].who.length === 1 && !kept.who.includes(x.groups[0].who[0]));
    const added = kept?.stranger && [look(deposit.name, index)].some(x => x.clear && x.groups.length); // 명단에 없다고 한 이름의 분을 그 뒤에 명단에 적었다
    const answer = answers[one(deposit)] ?? (other || added ? undefined : kept);
    if (answer?.again) { // 저절로 이은 것이 아니라고 한 것
      ask(d, unique(textOf(d).flatMap(text => look(text, index).groups).flatMap(x => x.who)), 'again', true);
      return;
    }
    if (answer) {
      answer.who.length ? give(d, answer.who, 'answer') : (links[d].how = 'none');
      !answer.done && answer.who.length && leaves(d, answer.who) && rest.push({ d, alone: Boolean(answers[one(deposit)]) });
      return;
    }
    const texts = textOf(d);
    const looked = texts.map(text => look(text, index));
    const seen = looked.filter(x => x.groups.length);
    if (!seen.length) {
      lost.push({ d, maybe: unique(looked.flatMap(x => x.maybe ?? [])), door: unique(looked.flatMap(x => x.door ?? [])) });
      return;
    }
    const clear = seen.filter(x => x.clear);
    const use = clear.length ? clear : seen.slice(0, 1);
    const groups = Array.from(new Map(use.flatMap(x => x.groups).map(x => [x.who.join(), x])).values()); // 이름 칸과 메모 칸이 서로 다른 사람을 말하기도 한다
    const everyone = unique(groups.flatMap(x => x.who));
    if (isRefund(texts.join(' '))) {
      ask(d, everyone, 'refund', true);
      return;
    }
    if (groups.length === 1 && everyone.length === 1) {
      const [due] = everyone.map(p => dues[p]);
      const longer = (use[0].longer ?? []).filter(p => dues[p] === deposit.won && !everyone.includes(p)); // '하늘마트' 로 찍혔지만 금액은 하늘마트강남점의 것과 같다
      const whole = due === deposit.won;
      if (longer.length && (!whole || isLong(deposit.name))) {
        ask(d, whole ? [...everyone, ...longer] : [...longer, ...everyone], 'cut', true);
        return;
      }
      // '김보기보람' 은 김보기와 김보람이 함께 낸 것 같다. 금액이 김보기 혼자의 것이면 '하늘태권도김보기' 처럼 어쩌다 같은 글자가 든 것이다
      const [p] = everyone;
      const also = clear.length ? [] : unique(texts.flatMap(text => plain(text).split(index.mains[p])).flatMap(text => givenIn(text, index.givens)).flatMap(x => index.givens.get(x))).filter(q => q !== p).sort((a, b) => far(p, a) - far(p, b) || a - b);
      const both = also.length ? [[p, ...also], ...also.length > 1 ? also.map(q => [p, q]) : []].filter(who => together(who) && covers(deposit.won, together(who))) : [];
      if (both.length || (also.length && !covers(deposit.won, due))) {
        ask(d, [p, ...also], 'both', true, { sets: best(both) });
      }
      else if (clear.length || covers(deposit.won, due) || (!due && use[0].alone)) {
        give(d, everyone, 'name');
        // 부모 이름으로 더 들어왔으면 다른 아이 몫도 함께일 수 있다. 자기 이름으로 동생이나 배우자 몫까지 보내기도 한다
        due && deposit.won > due && rest.push(groups[0].family ? { d } : { d, alone: true, own: !PAIRS.test(texts.join(' ')) });
      }
      else {
        ask(d, everyone, 'part');
      }
      return;
    }
    if (groups.length === 1) {
      const said = plain(texts.join(' '));
      const marked = everyone.filter(p => [people[p].group, people[p].phone?.slice(-4)].some(x => tells(said, x)));
      if (marked.length === 1) {
        give(d, marked, 'name');
        return;
      }
      const all = groups[0].family && exact(deposit.won, everyone, dues); // 형제 몫을 한 번에
      if (all) {
        give(d, all, all.length === everyone.length ? 'name' : 'won');
        return;
      }
      // 한 분이 두 줄로 적힌 명단(수학, 영어). 어느 한 줄의 몫도 아니고 더한 금액과 같을 때만 모두의 것으로 본다
      const apart = everyone.every(p => people[p].phone) && unique(everyone.map(p => people[p].phone)).length === everyone.length; // 전화가 모두 다르면 다른 분들이다
      const lent = everyone.some(p => everyone.some(q => q !== p && index.folks[p].includes(index.mains[q]))); // 지난번 파일에 '최나무' 의 이름으로 동생 몫까지 왔다고 적혀 있다
      if (!groups[0].family && together(everyone) === deposit.won && (lent || (!apart && !everyone.some(p => covers(deposit.won, dues[p]))))) {
        give(d, everyone, 'won');
        return;
      }
      const key = `${whenOf(deposit)} ${everyone.join()}`;
      same.set(key, { who: everyone, month: whenOf(deposit), list: [...same.get(key)?.list ?? [], d] });
      return;
    }
    const named = everyone.filter(p => groups.every(x => x.who.includes(p))); // '박구름(이하늘)' 에서 박구름은 이하늘의 어머니다
    if (named.length === 1) {
      give(d, named, 'name');
      dues[named[0]] && deposit.won > dues[named[0]] && rest.push({ d });
      return;
    }
    const sole = unique(groups.filter(x => x.who.length === 1).flatMap(x => x.who)); // '박구름 이하늘 이나무' 에서 박구름은 두 아이의 어머니다
    const all = groups.every(x => x.who.some(p => sole.includes(p))) && sum(sole.map(p => dues[p]));
    const beside = use.length === 1 && clear.length; // 한 칸에 두 이름을 나란히 적었다
    if (all !== false && (covers(deposit.won, all) || (beside && (!all || deposit.won >= all)))) {
      give(d, sole, 'name');
      return;
    }
    const fit = everyone.filter(p => dues[p] === deposit.won);
    fit.length === 1 ? give(d, fit, 'won') : ask(d, everyone, 'both', true);
  });

  // ---- 2. 이름이 같은 사람들. 금액으로 갈리면 그대로 잇고, 사람 수만큼 들어왔으면 하나씩 나눈다
  same.forEach(({ who, month, list }) => {
    let open = who.filter(p => !(monthly ? taken[p].has(month) : taken[p].size));
    const left = list.filter((d) => {
      const fit = open.filter(p => dues[p] === deposits[d].won);
      if (fit.length !== 1) {
        return true;
      }
      give(d, fit, who.filter(p => dues[p] === deposits[d].won).length === 1 ? 'won' : 'level');
      open = open.filter(p => p !== fit[0]);
      return false;
    });
    const level = left.length === open.length && open.every(p => dues[p] === deposits[left[0]].won) && left.every(d => deposits[d].won === deposits[left[0]].won);
    left.forEach((d, i) => level ? give(d, [open[i]], 'level') : ask(d, open.length ? open : who, 'same', true, { sets: together(who) === deposits[d].won ? [who] : [] }));
  });

  // ---- 3. 이름이 없는 것. 잘린 이름인지, 전화 끝자리가 있는지 본다
  const still = lost.filter(({ d, maybe, door }) => {
    const { won, name } = deposits[d];
    const texts = textOf(d);
    if (isMachine(texts.join(' '))) {
      links[d].how = 'machine';
      return false;
    }
    const refund = isRefund(texts.join(' '));
    const tail = unique(texts.flatMap(tailsIn).flatMap(x => index.tails.get(x) ?? []));
    if (tail.length) {
      tail.length === 1 && covers(won, dues[tail[0]]) && !refund ? give(d, tail, 'phone') : ask(d, tail, refund ? 'refund' : 'phone', true);
      return false;
    }
    if (refund) {
      ask(d, maybe, 'refund', true);
      return false;
    }
    // 지난번 입금자 이름과 달이나 돈 이름만 다른 것. '정여름11월' 로 보내던 분의 '정여름12월'
    const like = coreOf(name).length > 2 && isPerson(coreOf(name)) ? unique(index.cores.get(coreOf(name)) ?? []) : [];
    const his = like.length === 1 ? (!dues[like[0]] || covers(won, dues[like[0]]) ? like : undefined) : like.length ? exact(won, like, dues) : undefined;
    if (his) {
      give(d, his, 'name');
      return false;
    }
    if (door.length) {
      ask(d, door, 'door');
      return false;
    }
    const [said, raw] = [cutOf(name), plain(name)];
    const asis = raw.length > 3 && !isCommon(raw) ? index.starts.get(raw) ?? [] : []; // '할머니국밥본' 은 할머니를 떼기 전에 먼저 찾는다
    const long = asis.length || isCommon(raw) ? asis : index.starts.get(said.name) ?? [];
    if (long.length) {
      const cut = unique([...long, ...maybe]);
      const fit = cut.filter(p => covers(won, dues[p]));
      fit.length === 1 && long.includes(fit[0]) && (asis.length || said.sure) ? give(d, fit, 'cut') : ask(d, unique([...fit, ...cut]), 'cut');
      return false;
    }
    if (!maybe.length && away.length && texts.map(text => look(text, gone)).some(x => x.clear && x.groups.length)) { // 쉬는 분의 돈을 금액이 같은 다른 분에게 권하지 않는다
      ask(d, [], 'away');
      return false;
    }
    maybe.length && ask(d, maybe, 'part');
    return !maybe.length;
  }).map(x => x.d);

  // 이름은 맞지만 이번 돈이 아닐 수 있는 것. 몇 건이면 빼 두고 묻고, 아주 많으면 이어 둔 채 보아 달라고만 한다
  if (about) {
    const linked = deposits.flatMap((_, d) => (['name', 'won', 'level', 'cut', 'phone'].includes(links[d].how) ? [d] : []));
    const wordsOf = new Map(linked.map(d => [d, { other: textOf(d).map(x => otherIn(x, about.title)).find(Boolean), named: unique(textOf(d).flatMap(monthsIn)) }]));
    // 절반 넘는 분들이 똑같이 적은 달이나 말은 이 돈을 부르는 말이다. 12월 말에 '1월회비' 를 미리 내는 곳도 있다
    const usual = key => (list => new Set(list.filter(x => list.filter(y => y === x).length > Math.max(3, linked.length / 2))))(linked.flatMap(d => wordsOf.get(d)[key] ?? []));
    const [others, usualMonths] = [usual('other'), usual('named')];
    const why = (d) => {
      const { other, named } = wordsOf.get(d);
      const days = links[d].who.map(({ p }) => people[p].day).filter(Boolean);
      const fits = n => about.months.includes(n) || usualMonths.has(n) || days.some(x => Number(x.slice(5, 7)) === n);
      return other && !others.has(other) ? 'purpose' : about.months && named.length && !named.some(fits) ? 'month' : days.length && days.length === links[d].who.length && days.every(x => isEarly(deposits[d].day, x)) ? 'early' : '';
    };
    const all = linked.map(d => [d, why(d)]);
    ['purpose', 'month', 'early'].forEach((key) => {
      const list = all.filter(x => x[1] === key).map(x => x[0]);
      const many = list.length > FEW && list.length * 4 > linked.length;
      list.forEach((d) => {
        const who = links[d].who.map(x => x.p);
        links[d] = many ? { ...links[d], how: key } : { who: [], how: '' };
        many || ask(d, who.length > 1 ? [] : who, key, true, { sets: who.length > 1 ? [who] : [] });
      });
    });
  }

  // ---- 4. 누구에게 얼마씩인지. 먼저 들어온 돈부터 아직 덜 받은 사람에게 준다
  const got = people.map(() => new Map()); // 달마다 받은 돈
  const total = p => sum(Array.from(got[p].values()));
  const needs = (p, month) => Math.max(0, dues[p] - (monthly ? got[p].get(month) ?? 0 : total(p)));
  const turn = deposits.map((_, d) => d).sort((a, b) => `${deposits[a].day} ${deposits[a].time}`.localeCompare(`${deposits[b].day} ${deposits[b].time}`) || a - b);
  turn.filter(d => links[d].who.length).forEach((d) => {
    const { won } = deposits[d];
    const month = whenOf(deposits[d]);
    const who = links[d].who.map(x => x.p);
    const all = sum(who.map(p => dues[p]));
    const whole = who.every(p => dues[p] > 0) && covers(won, all) ? won / all : 0;
    const only = who.find(p => needs(p, month) === won);
    let left = won;
    const parts = who.length === 1
      ? [won]
      : whole
        ? who.map(p => dues[p] * whole)
        : who.map((p) => {
          const part = only === undefined ? Math.min(left, needs(p, month)) : p === only ? won : 0;
          left -= part;
          return part;
        });
    const blank = who.flatMap((p, i) => dues[p] || people[p].free ? [] : [i]);
    if (who.length > 1 && !whole && left > 0) { // 받을 돈보다 더 들어온 것은 마지막 사람에게 붙인다. 받을 돈을 모르는 분이 있으면 그분들이 똑같이 나눈다
      const share = Math.floor(left / Math.max(1, blank.length));
      blank.length ? blank.forEach((i, n) => (parts[i] += n ? share : left - share * (blank.length - 1))) : (parts[Math.max(...parts.map((x, i) => x > 0 ? i : 0))] += left);
    }
    links[d].who = who.map((p, i) => ({ p, won: parts[i] })).filter(x => x.won > 0);
    links[d].who.forEach(({ p, won: part }) => got[p].set(month, (got[p].get(month) ?? 0) + part));
  });

  // ---- 5. 그래도 모르는 것. 아직 덜 낸 사람 가운데 금액이 맞는 사람을 보인다
  const times = (p) => { // 11월에 들어온 분에게 10월 월세까지 받을 수는 없다. 그 앞에 낸 돈이 있으면 적힌 날은 다른 뜻이다
    const from = people[p].since?.slice(0, 7);
    const due = !monthly ? 1 : !from || !span.length || Array.from(got[p].keys()).some(x => x < from) ? months : span.filter(x => x >= from).length;
    const done = monthly && (got[p].size || !people[p].told) ? (people[p].done ?? []).filter(x => !got[p].has(x) && (due === months || x >= from)).length : 0; // 이미 받았다고 적은 달. 통장에 그 달 돈이 있으면 그것을 적은 것이다
    return due - done;
  };
  const owes = p => dues[p] * times(p) - total(p);
  const open = (list) => { // 카드로 내거나 이미 받았다고 적힌 분은, 그분들뿐일 때만 보인다
    const some = list.filter(p => !people[p].told);
    return some.length ? some : list;
  };
  rest.filter(x => links[x.d].who.length).forEach(({ d, alone = false, own = false }) => {
    const chosen = links[d].who.map(x => x.p);
    const sure = own ? 0 : leaves(d, chosen);
    const left = deposits[d].won - sum(chosen.map(p => dues[p])); // 두 달을 보고 있으면 두 달 치일 수도, 두 아이 몫일 수도 있다
    if (own && !leaves(d, chosen) && !(monthly && chosen.every(p => dues[p] && total(p) > dues[p] * times(p)))) { // 볼 달의 몫을 모두 채우고도 남으면, 두 달을 보더라도 동생 몫일 수 있다
      return;
    }
    const other = p => Math.min(...chosen.map(x => far(x, p)));
    const free = p => !chosen.includes(p) && other(p) < 2 && !got[p].size; // 형제는 성이나 보호자가 같다
    const who = open((index.dues.get(left) ?? []).filter(p => owes(p) >= left && !chosen.includes(p) && (sure || free(p)))).sort((a, b) => other(a) - other(b) || a - b);
    const some = left > 0 && !who.length ? people.map((_, p) => p).filter(p => dues[p] && dues[p] < left && free(p)).sort((a, b) => other(a) - other(b) || a - b).slice(0, 12) : [];
    const pairs = best(some.flatMap((a, i) => some.slice(i + 1).filter(b => dues[a] + dues[b] === left).map(b => [a, b])));
    (sure || (left > 0 && who.length) || pairs.length) && ask(d, who, 'left', alone, { chosen, left, sets: pairs });
  });
  // 성이 같은 두세 분의 몫을 더한 돈. 형제일 때가 많다. 그런 묶음이 여럿이면 보이지 않는다
  const kin = new Map();
  index.mains.forEach((main, p) => isPerson(main) && owes(p) > 0 && !people[p].told && add(kin, main[0], p));
  const seen = new Map();
  const sets = (won, payer) => {
    if (seen.has(won)) {
      return best(seen.get(won), payer);
    }
    const found = [];
    kin.forEach((all) => {
      const open = all.slice(0, 12);
      open.forEach((a, i) => open.slice(i + 1).forEach((b, j) => {
        dues[a] + dues[b] === won && found.push([a, b]);
        open.slice(i + j + 2).forEach(c => dues[a] + dues[b] + dues[c] === won && found.push([a, b, c]));
      }));
    });
    seen.set(won, found);
    return best(found, payer);
  };
  const nears = new Map(); // 금액과 달과 성이 같은 입금은 금액이 맞는 분들도 그 차례도 같다
  still.forEach((d) => {
    const { won, name } = deposits[d];
    const said = plain(name);
    const near = () => open(unique(Array.from({ length: YEAR }, (_, i) => won / (i + 1)).filter(Number.isInteger).flatMap(due => index.dues.get(due) ?? [])).filter(p => owes(p) >= won));
    const named = unique(textOf(d).flatMap(text => givenIn(text, index.givens))).map(x => index.givens.get(x)); // '별이맘' 은 강별이의 어머니 같다
    const calls = unique(named.flat());
    const both = named.length > 1 ? named.reduce((list, who) => list.flatMap(x => who.map(p => [...x, p])).slice(0, 60), [[]]).filter(who => together(who) && covers(won, together(who))) : []; // '보미잔디맘' 은 류보미와 류잔디의 어머니 같다
    const slip = unique(holes(said).flatMap(x => index.near.get(x) ?? []).filter(x => isSlip(said, x.key)).map(x => x.p));
    const rank = p => (dues[p] === won ? 4 : 0) + (got[p].has(whenOf(deposits[d])) ? 0 : 2) + (isPerson(said) && index.mains[p][0] === said[0] ? 1 : 0); // 아이와 부모는 성이 같을 때가 많다
    const like = unique(index.cores.get(coreOf(name)) ?? []); // 지난번에 이 이름과 달만 다른 이름으로 보낸 분
    const sorted = list => list.map(p => [rank(p), p]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(x => x[1]);
    const key = [won, whenOf(deposits[d]), isPerson(said) ? said[0] : ''].join(' ');
    nears.has(key) || nears.set(key, sorted(near()));
    const first = [calls, like, slip].flatMap(sorted);
    const who = first.length ? unique([...first, ...nears.get(key)]) : nears.get(key); // 이름이 비슷한 분이 먼저다. 우연히 비슷할 수도 있어 금액이 맞는 분도 함께 보인다
    const some = both.length ? best(both) : who.some(p => covers(won, dues[p])) ? [] : sets(won, said);
    ask(d, who, calls.length ? 'calls' : like.length ? 'like' : slip.length ? 'slip' : who.length ? 'won' : some.length ? 'sets' : '', false, { sets: some, close: calls.length || like.length || slip.length });
  });

  const asks = Array.from(wait.values(), x => ({ ...x, all: x.who.length, who: x.who.slice(0, FEW) }));
  const [hers, maybes] = [people.map(() => []), people.map(() => 0)];
  turn.forEach(d => links[d].who.forEach(({ p }) => hers[p].push(d)));
  asks.forEach(x => unique([...x.who, ...x.sets.flat()]).forEach(p => (maybes[p] += 1)));
  const result = people.map((_, p) => {
    const mine = hers[p];
    const [have, want] = [total(p), dues[p] * times(p)];
    return {
      got: have,
      want,
      state: have === 0 ? (people[p].free ? 'free' : people[p].told ? 'told' : dues[p] && !want ? 'free' : 'none') : !want ? 'in' : have === want ? 'ok' : have > want ? 'over' : 'short',
      months: got[p],
      payers: unique(mine.map(d => deposits[d].name).filter(Boolean)),
      days: unique(mine.map(d => deposits[d].day)),
      maybe: maybes[p], // 이 사람 것일 수 있는 모르는 입금
    };
  });
  return { links, asks, people: result };
}
