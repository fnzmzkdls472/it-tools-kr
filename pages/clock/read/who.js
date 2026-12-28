// 표 안과 표 위의 글에서 사람을 찾는다. 같은 사람인지는 마지막에 한꺼번에 정한다(settle)
import { cellText, glance } from './glance.js';
import { isPlain, isRank, memo, nameLike, nameOf, partsOf } from './names.js';
import { isSum } from './total.js';
import { labelOf, wordOf } from './words.js';

const NOBODY = /\d+\s*명|\d{4}\s*[-./년]|\d\s*[-./:]\s*\d|^(?:작성|출력|인쇄|발행|결재|승인|제출)|미정|공석|외부|기타|없음|해당|전체|전원|공통|담당자$|^\d+$|확인|서명|특이|※/;
export const idOf = v => (typeof v === 'number' ? String(v) : String(v ?? '').normalize('NFKC').replace(/^'|\s+/g, '').replace(/\.0$/, ''));
// 이름 칸 하나: '김보기(101)', '김보기 (홀)', '이하늘A'. 사람이 아니면 null
const read = memo();
export function whoIn(v) {
  const key = typeof v === 'number' ? String(v) : v;
  let who = read.get(key);
  if (who === undefined) {
    who = split(cellText(v), typeof v === 'string' && v.includes('\n') ? v.trim() : '');
    read.size > 50000 && read.clear();
    read.set(key, who);
  }
  return who;
}
const BESIDE = /^[A-Za-z]{0,3}-?\d{3,10}\s*[-/_.]\s*[가-힣]{2,4}$/; // '1001/김보기'
function split(text, whole) {
  const [, inside] = text.match(/[([（]\s*([^)\]）]+?)\s*[)\]）]\s*$/) ?? text.match(/^[([]\s*([A-Za-z]{0,3}-?\d+)\s*[)\]]/) ?? []; // '김보기(101)', '[101] 김보기'
  if (BESIDE.test(text)) {
    return partsOf(text);
  }
  const plain = text.replace(/\d+(?:-\d+)+/g, ' ').trim();
  if (plain !== text && nameLike(plain)) { // '김보기 2024-03-0012'
    return { name: nameOf(plain), id: text.match(/(?:19|20)\d\d-\d\d-\d{3,6}(?!\d)/)?.[0] ?? '', dept: '' };
  }
  const name = nameOf(text);
  if (!name || isSum(name) || NOBODY.test(name) || name.length > 40 || ((wordOf(name) || labelOf(name)) && !nameLike(name)) || !/[가-힣A-Za-z\u4E00-\u9FFF]/.test(name)) {
    return null;
  }
  const isId = inside && /^(?=.*\d)(?!\d{4}-\d\d-\d\d$)[A-Za-z\d_-]{1,12}$/.test(inside);
  const isWord = inside && (wordOf(inside) || /^(?:신입|수습|퇴사|퇴직|휴직|알바|정직원|주\d?일?|파트|단기|月|월급|시급|외국인|\d+월|남|여|[남여]자|[남여]성|(?:만\s*)?\d+세|\d{2,4}\s*년?생|[A-Z][A-Za-z'.-]+(?: [A-Z][A-Za-z'.-]*)+)$/.test(inside));
  const parts = isId ? null : partsOf(whole || text);
  const dept = inside && !isId && !isWord && /^[가-힣A-Za-z\d ]{1,12}$/.test(inside) ? inside : '';
  return { name, id: isId ? inside : '', ...parts, dept: parts?.dept || dept };
}

// 이름 칸 하나에 사람이 여럿: '김보기, 이하늘, 박구름'. 하나뿐이거나 이름 아닌 것이 섞였으면 null
export function crewIn(v) {
  if (typeof v !== 'string' || v.length < 5) {
    return null;
  }
  const apart = v.split(/\s*[,、·/&+\n]\s*|\s{2,}/).filter(Boolean);
  const parts = apart.length > 1 ? apart : v.trim().split(/\s+/).filter(x => /^[가-힣]{3}$/.test(x) || x === '및');
  const names = parts.filter(x => x !== '및');
  return names.length > 1 && (apart.length > 1 || parts.join(' ') === v.trim()) && names.every(x => nameLike(nameOf(x))) ? names.map(whoIn).filter(Boolean) : null;
}

// 칸 안에 이름과 시각을 함께 적은 것: '김보기 9-18\n이하늘 17-23', '9-18 김보기'. 이름이 하나도 없으면 null
export function peopleIn(v) {
  const list = [];
  const text = String(v).replace(/(\d\S*) +([가-힣]{2,4}|[A-Za-z]{2,12})(?=[\s:(]*\d)/g, (all, a, b) => (nameLike(b) ? `${a}\n${b}` : all));
  for (const line of text.split(/\n|,|\s\/\s/).map(x => x.trim()).filter(Boolean)) {
    const [, ahead, rest] = line.match(/^([가-힣]{2,4}[A-Z\d]?|[A-Za-z]{2,12}\d?)(?:[\s:(]+(.*)|)$/) ?? [];
    const [, left, behind] = line.match(/^(.*\d.*?)[\s)]+([가-힣]{2,4}[A-Z\d]?|[A-Za-z]{2,12}\d?)$/) ?? [];
    const name = nameLike(ahead) ? ahead : nameLike(behind) ? behind : '';
    const said = !name ? line : name === ahead ? (rest ?? '').replace(/^([^(]*)\)$/, '$1') : left;
    name || !list.length ? list.push({ name: nameOf(name), text: said }) : list[list.length - 1].text += ` ${said}`;
  }
  return list.some(x => x.name) ? list.filter(x => x.name && x.text) : null;
}
const OFFICE = '(?:작성|출력|인쇄|결재|승인|확인|검토|관리|담당|책임|문의|제출|보고|대표|점장|원장|사장|소장|사업주)(?:자|인|처)?';
const ALONE = new RegExp(`^\\s*${OFFICE}\\s*[:：]?\\s*$`);
export const isOffice = v => ALONE.test(v) || isRank(v); // 결재 칸에 적는 말
// 제목이나 시트 이름에서 이름: '1.김보기', '김보기(12월)', '김보기 - 2026-12 근무 내역', '홍마루 11월 출근부'
const REPORT = /REPORT|SHEET|RECORD|TIME|ATTEND|LIST|TABLE|DATE|MONTH|NAME|TOTAL|WORK|CARD|LOG|SCHEDULE|PERIOD|DAILY|COMPANY|SHIFT/;
const OTHERS = new RegExp(`${OFFICE}(?:\\s*[:：]\\s*|\\s+)[가-힣]{2,4}(?![가-힣])`, 'g'); // '작성자: 조여름' 은 일한 사람이 아니다
// '점장 | 최나무' 의 최나무인가. '담당 | 점장 | 대표 | | 김보기' 는 결재 칸 곁의 이름이다
export function afterOffice(row, v) {
  const c = row.indexOf(v);
  const [near, far] = [1, 2, 3, 4].filter(k => glance(row[c - k])).map(k => row[c - k]);
  return near !== undefined && !/\d/.test(v) && c < 4 + row.indexOf(near) && ALONE.test(near) && !(far !== undefined && isOffice(far));
}
export function whoInTitle(given, known) {
  if (/(?:니다|세요|시오|어요|아요|해요|까요)(?![가-힣])/.test(given)) { // '노란 칸만 적습니다' 는 이름이 아니라 알리는 글이다
    return null;
  }
  const text = given.replace(OTHERS, ' ');
  const whole = whoIn(text);
  if (whole && nameLike(whole.name)) {
    return whole;
  }
  const far = String(text).match(/(?:^|[^A-Za-z])([A-Z][A-Z'.-]+(?: [A-Z][A-Z'.-]*){1,5})(?![A-Za-z])/)?.[1];
  if (far && !REPORT.test(far) && nameLike(far)) { // 'TRAN THI HANEUL 근무 기록'
    return { name: far, id: '', dept: '' };
  }
  const parts = String(text).normalize('NFKC').split(/[\s_\-–—/|,.()[\]<>【】「」~:·+&\d]+/).filter(Boolean);
  const hit = parts.find(x => known?.has(x)) ?? parts.find(x => x.length > 2 && nameLike(x)) ?? parts.find(x => nameLike(x));
  const ahead = `${parts[parts.indexOf(hit) - 1]} ${hit}`; // '12월 이 하늘'
  return hit ? { name: nameOf(hit.length === 2 && /^[가-힣] /.test(ahead) && nameLike(ahead) ? ahead : hit), id: '', dept: '' } : null;
}

// 같은 사람을 하나로. 번호가 있으면 번호와 이름으로, 없으면 이름으로 묶는다
const bareId = id => id.replace(/^0+(?=.)/, '').toLowerCase();
const bareName = name => name.replace(/\s+/g, '').toLowerCase();
export function crowd() {
  const refs = new Map();
  return {
    // 표마다 다른 꼴로 적혀 있어도 우선은 적힌 그대로 하나씩
    of(name, id = '', dept = '', place = false, own = '') {
      const key = `${name}|${id}|${dept}|${own}`; // own 은 이름을 어디서도 못 찾은 시트마다 하나
      let ref = refs.get(key);
      if (!ref) {
        ref = { name, id, dept, place, own, order: refs.size, person: null };
        refs.set(key, ref);
      }
      return ref;
    },
    all: () => [...refs.values()],
  };
}
// refs 를 사람으로. splits(name, 부서 목록) 이 참이면 이름이 같아도 부서마다 다른 사람이다
export function settle(refs, splits) {
  const people = [];
  const make = ref => people[people.push({ key: '', name: ref.name, id: ref.id, dept: ref.dept, refs: [], order: ref.order }) - 1];
  const join = (person, ref) => {
    person.refs.push(ref);
    ref.person = person;
    person.name ||= ref.name;
    person.id ||= ref.id;
    person.dept ||= ref.dept;
    person.order = Math.min(person.order, ref.order);
  };
  const byId = new Map();
  const list = [...refs].sort((a, b) => a.order - b.order);
  const grouped = (all, keyOf) => { // 사람이 몇만이어도 한 번씩만 훑는다
    const map = new Map();
    all.forEach(x => map.has(keyOf(x)) ? map.get(keyOf(x)).push(x) : map.set(keyOf(x), [x]));
    return map;
  };
  for (const ref of list.filter(x => x.id && x.name)) {
    const key = `${bareId(ref.id)}|${bareName(ref.name)}`;
    byId.has(key) || byId.set(key, make(ref));
    join(byId.get(key), ref);
  }
  const numbered = grouped(people, x => bareId(x.id));
  for (const ref of list.filter(x => x.id && !x.name)) { // 이름 없는 기기 파일. 같은 번호의 사람이 하나뿐이면 그 사람
    const same = numbered.get(bareId(ref.id)) ?? [];
    join(same.length === 1 ? same[0] : byId.get(`${bareId(ref.id)}|`) ?? byId.set(`${bareId(ref.id)}|`, make(ref)).get(`${bareId(ref.id)}|`), ref);
  }
  const owners = grouped(people, x => bareName(x.name));
  for (const [name, same] of grouped(list.filter(x => !x.id), x => bareName(x.name))) {
    const known = owners.get(name) ?? [];
    const depts = [...new Set(same.map(x => x.dept).filter(Boolean))];
    if (known.length === 1) {
      same.forEach(x => join(known[0], x));
    }
    else if (name && depts.length > 1 && splits(same[0].name, depts, same)) {
      const made = new Map();
      same.forEach((x) => {
        const dept = x.dept || depts[0];
        made.has(dept) || made.set(dept, make({ ...x, dept }));
        join(made.get(dept), x);
      });
    }
    else {
      const person = make(same[0]);
      same.forEach(x => join(person, x));
    }
  }
  people.sort((a, b) => a.order - b.order);
  const used = new Map();
  const same = grouped(people, x => bareName(x.name));
  for (const x of people) { // 사번이 있으면 사번, 없으면 이름, 이름이 겹치면 부서까지
    const base = x.id ? bareId(x.id) : same.get(bareName(x.name)).length > 1 && x.dept ? `${bareName(x.name)}/${x.dept}` : bareName(x.name);
    const n = used.get(base) ?? 0;
    used.set(base, n + 1);
    x.key = n ? `${base}#${n + 1}` : base;
  }
  return people;
}

const TAB = /원본|사본|복사|데이터|시트|자료|양식|서식|예시|샘플|전체|통합|집계|통계|정산|급여|현황|설정|코드|목록|명단|일지|대장|기록|근태|근무|직원|알바|휴일|매출|메모|참고|\d/; // 사람이 아니라 하는 일을 적은 시트 이름
// 이름을 어디서도 못 찾은 표. 시트마다 같은 날의 기록이 있으면 서로 다른 사람이니 시트 이름으로 부른다
export function namesFromSheets(refs, tables) {
  const mine = tables.filter(x => x.first.who?.own);
  const sheets = new Map();
  for (const { t, first } of mine) {
    const days = sheets.get(first.who) ?? sheets.set(first.who, new Set()).get(first.who);
    t.slips.forEach(x => (x.sides.length || x.spans.length || x.bare.length || x.hours !== null) && x.day && days.add(x.day.n));
  }
  const list = [...sheets.values()];
  const isMany = list.some((a, i) => list.some((b, k) => k > i && [...a].some(n => b.has(n))));
  const headOf = ({ block }) => block.cols.map(x => x.label).join('|');
  mine.forEach((x) => {
    const [, name, dept] = x.sheet.match(/^\s*([^()[\]]+?)\s*[([]([^()[\]]*)[)\]]\s*$/) ?? [];
    const tab = name ?? x.sheet.trim();
    const isTwin = !isMany && /^(?:[가-힣]{2,4}|[A-Z][A-Za-z]+(?: [A-Z][A-Za-z]*){0,3})$/.test(tab) && !TAB.test(tab) && !isPlain(tab) && tables.some(y => y.f === x.f && y.s !== x.s && y.from === 'sheet' && y.first.who && !y.first.who.own && headOf(x) === headOf(y)); // 똑같이 생긴 다른 시트의 이름이 사람 이름이면 이 시트의 이름도 사람 이름이다
    isMany && Object.assign(x.first.who, { name: x.sheet });
    isTwin && Object.assign(x.first.who, { name: tab, dept: x.first.who.dept || (dept ?? '').trim() });
    x.from = isMany || isTwin ? 'sheet' : '';
  });
}
// 이름이 같고 부서가 다른 사람. 같은 때에 두 곳에서 일했으면 다른 사람이다
export function splitter(tables, answers, ask) {
  let own = null; // 적힌 이름마다의 쪽지와 찍힌 것
  const ownOf = (ref) => {
    if (!own) {
      own = new Map();
      tables.forEach(({ t }) => [t.slips, t.punches].forEach(list => list.forEach(x => x.who && x.day && x.day.n !== null && (own.has(x.who) ? own.get(x.who).push(x) : own.set(x.who, [x])))));
    }
    return own.get(ref) ?? [];
  };
  return (name, depts, refs) => {
    const spans = new Map();
    const put = (x, a, b) => {
      spans.has(x.day.n) || spans.set(x.day.n, []);
      spans.get(x.day.n).length < 99 && spans.get(x.day.n).push({ dept: x.who.dept, a, b });
    };
    for (const x of refs.flatMap(ownOf)) {
      const list = x.sides ? [...x.sides.map(y => y.at.t), ...x.spans.flatMap(y => [y.a?.t, y.b?.t])].filter(y => y !== undefined) : [x.t];
      list.length && put(x, list[0], list.length > 1 ? list[1] < list[0] ? list[1] + 1440 : list[1] : list[0]);
    }
    const shared = [...spans.values()].filter(list => new Set(list.map(x => x.dept)).size > 1);
    const crossed = shared.some(list => list.some(x => list.some(y => y.dept !== x.dept && x.a < y.b && y.a < x.b)));
    const isPlace = refs.every(x => x.place || !x.dept); // 지점을 옮겨 다니며 일하는 사람은 한 사람이다
    (crossed || (shared.length && !isPlace)) && ask({ key: `same:${name}`, depts, guess: crossed ? 'two' : 'one' });
    const said = answers[`same:${name}`];
    return said ? said === 'two' : crossed;
  };
}
