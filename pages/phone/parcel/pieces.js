// 한 줄을 조각으로 나눈다. 조각은 { what, who, text, … } 이고 what 은 name phone zip addr item qty size note money when words hello same 가운데 하나다
import { isPhone, phoneOf, tidy, toDoor } from '../../ship/people.js';
import { BUILDING, COUNT, HELLO, MONEY, NOTE, NOTHING, PROVINCE, SAME, TOWNS, WEAK, WHAT, WHO, isName, isWord } from './words.js';

// ---- 이름표로 자른다
const any = list => list.map(([, x]) => x).join('|');
const CLOSE = '[\\])>】」\\s]*';
const LABEL = new RegExp([
  '(^|[\\s,/|·•*\\[(<【「▶■●☞-])', // 앞
  `(?:(${any(WHO)})(?:\\s?의)?\\s?(${any(WHAT)}|${any(WEAK)})?|(${any(WHAT)})|(${any(WEAK)})(?=${CLOSE}(?:[:：=]|$)|\\s[-–]\\s))`,
  '(?:\\s?\\d{1,2}(?=\\s*[:：=.)\\]]|\\s+[가-힣]))?', // '받는 분 1: …'
  `(?:${CLOSE}[:：=]|\\s?[\\])>】」]|\\s?[-–>→]\\s|(?:은|는)?(?=[\\s,/]|$))`, // 뒤
].join(''), 'g');
const kindIn = (list, text) => list.find(([, x]) => new RegExp(`^(?:${x})$`).test(text))?.[0];
const trim = text => text.replace(/^[\s,/|·:：=)\]>-]+|[\s,/|·([<]+$/g, '');

const TALKING = /^(?:저(?:예요|에요|입니다|요|이구요|구요|고요)|본인(?:이에요|입니다|이요)?)(?=[\s.,!~]|$)|^(?:저로|저희|제가|제\s|본인|이름|성함|상호|꼭|안\s|없이|따로|같이|누구|어떻게|적어|표시|빼고|빼\s?주|넣어|써\s?주|알려|바꿔)(?:\S*\s\S+){0,4}?\S*(?:요|다|죠|까)(?=[\s.,!~?]|$)/;
// 쌍점 없이 적은 이름표는 뒤에 그것다운 글이 있을 때만 이름표다 ('전화 주세요', '주소 보내드려요'는 아니다)
function fits(what, who, text) {
  if (!text) {
    return true;
  }
  if (what === 'phone') {
    return phonesIn(text).length > 0;
  }
  if (what === 'zip') {
    return /^\D{0,3}\d{5}(?!\d)/.test(text);
  }
  if (what === 'addr') {
    return beginOf(text) >= 0 || (/\d/.test(text) && /[가-힣](?:시|도|군|구|읍|면|동|로|길|리)(?=[\s\d,(]|$)/.test(text));
  }
  if (what === 'more') {
    return /\d/.test(text);
  }
  if (what === 'qty') {
    return /^\D{0,2}\d/.test(text) || /^(?:한|두|세|네|하나|둘|셋|넷)/.test(text);
  }
  if (what === 'item') {
    return /\d|한\s|두\s|세\s|하나|둘/.test(text);
  }
  if (what === 'money' || what === 'when') { // '계좌번호 알려주세요 홍길동 010-…'
    const [phone] = phonesIn(text);
    return (/^(?:[가-힣A-Za-z]{0,7}\s?)?\d/.test(text) && !(phone && !/\d/.test(text.slice(0, phone.start)))) || (what === 'when' && /^\D{0,6}(?:요일|오늘|내일|모레|빠른|최대한)/.test(text));
  }
  if (what === 'name' && who && TALKING.test(text)) { // '보내는 사람은 저로 해주세요'
    return false;
  }
  if (what === 'name') {
    const words = tidy(text.replace(/\([^)]*\)/g, ' ')).split(/[\s,/]+/);
    const whole = nameIn(text, true);
    return SAME.test(text) || Boolean(nameIn(words[0])) || (Boolean(who) && whole !== tidy(text) && /^\S{2,8}$/.test(whole)) || (Boolean(who) && words[0].length < 9 && (words.length < 3 || phonesIn(text).length > 0) && !/(?:요|다|까|죠|께|게|고)[.!~]*$/.test(words[words.length - 1]));
  }
  return true;
}

// 글 → [{ who, what, text, label, colon }]. label 이 없으면 이름표가 없는 글이다
export function labelled(line) {
  const marks = Array.from(line.matchAll(LABEL), (found) => {
    const [all, before, who, field, plain, weak] = found;
    const word = field ?? plain ?? weak;
    return { start: found.index + before.length, end: found.index + all.length, word: tidy(`${who ?? ''} ${word ?? ''}`), colon: /[:：=\])>】」]\s*$/.test(all) || /\s?[-–>→]\s$/.test(all), who: who ? kindIn(WHO, who) : '', what: word ? kindIn(WHAT, word) ?? kindIn(WEAK, word) : 'name' };
  });
  // 뒤에서부터 본다. 뒤의 것이 이름표가 아니면 그 글까지 앞의 이름표에 붙는다: '이름 주소 전화번호 보내드립니다'
  const good = marks.reduceRight((list, x, i) => {
    const text = trim(line.slice(x.end, list[0]?.start ?? line.length));
    const middle = trim(line.slice(marks[i - 1]?.end ?? 0, x.start)); // 바로 앞에 적힌 글
    return x.colon || (fits(x.what, x.who, text) && (Boolean(text) || !middle)) ? [x, ...list] : list;
  }, []);
  const parts = [];
  let [from, now] = [0, { who: '', what: '', text: '' }];
  good.forEach(({ start, end, ...x }) => {
    parts.push({ ...now, text: trim(line.slice(from, start)) });
    now = { ...x, label: true };
    from = end;
  });
  parts.push({ ...now, text: trim(line.slice(from)) });
  return parts.filter(x => x.label || x.text);
}

// ---- 전화
const PHONES = /(^|[^\d])((?:\+?82[-\s.)]*\(?0?\)?|\(?0)1[016-9]\)?[-\s.)_]*\d{3,4}[-\s._]*\d{4}(?!\d)|10[-.]\d{4}[-.]\d{4}(?!\d)|050\d[-\s.]*\d{3,4}[-\s.]*\d{4}(?!\d)|\(?0\d{1,2}[)\-\s.]+\d{3,4}[-\s.]+\d{4}(?!\d))/g;
const WRONG = /(?:^|[^\d-])(01[016-9][-\s.]?\d{2,5}[-\s.]?\d{2,5})(?![\d-])/;
export function phonesIn(text) {
  const list = [];
  for (const found of text.matchAll(PHONES)) {
    const start = found.index + found[1].length;
    const phone = phoneOf(found[2].replace(/_/g, '-'));
    if (isPhone(phone) && !/\d-$/.test(text.slice(0, start)) && !/^-\d/.test(text.slice(found.index + found[0].length))) {
      list.push({ start, end: found.index + found[0].length, what: 'phone', text: phone });
    }
  }
  const wrong = !list.length && WRONG.exec(text);
  if (wrong) {
    const start = wrong.index + wrong[0].length - wrong[1].length;
    list.push({ start, end: start + wrong[1].length, what: 'phone', text: tidy(wrong[1]), wrong: true });
  }
  return list;
}

// ---- 주소. 어디서 시작하고 어디서 끝나는지
const BEGIN = new RegExp(`(^|[\\s,/|:：(\\[])(?:(${PROVINCE})[\\s,]*([가-힣\\d]{1,9}(?:시|군|구|읍|면|동|로|길))|([가-힣]{2,6}[시군구])(?=[\\s,]|[가-힣]+[로길동구]))`, 'g');
const UNIT = '(?:박스|빡스|상자|개|세트|셋트|팩|봉|kg|키로|킬로|원|시|분|일|월)';
const NOT_ROAD = '(?![가-힣]*\\d+(?:키로|킬로)|\\d*(?:키로|킬로|바로|따로|서로|별로|새로|그대로|이대로|추가로|별도로|앞으로|참고로|택배로|주소로|위로|아래로|그거로|이거로|[가-힣]*(?:으로|종류로|세트로|박스로|상자로|포장로|선물로|회사로|전화로|문자로))\\s?\\d)'; // '한라봉 3키로 2'는 길 이름이 아니다
const ROAD = new RegExp(`(^|[\\s,/|:：(\\[])${NOT_ROAD}([가-힣\\d·]{1,14}(?:대로|로|길)\\s?\\d+(?:-\\d+)?(?!\\d|\\s?${UNIT}))`);
const VILLAGE = new RegExp(`(^|[\\s,/|:：(\\[])([가-힣]{1,6}(?:읍|면|동|리)\\s?(?:산\\s?)?\\d+(?:-\\d+)?(?!\\d|\\s?${UNIT}))`);
const ADMIN = /^(?![가-힣]*\d+(?:키로|킬로))[가-힣\d·]+(?:시|도|군|구|읍|면|동|리|가|로|길)[,.)]*$/;
// 번지를 적은 뒤에도 나오는 곳 이름: '… 123 역삼동', '… 1 태평로1가'. '회사로', '친구', '빨리'는 아니다
const BEHIND = /^(?!(?:공동|이동|운동|자동|활동|행동|감동|빨리|우리|미리|멀리|이리|그리|저리|[가-힣]*(?:거리|자리|소리|머리))[,.)]*$)(?:[가-힣\d·]+동|[가-힣]{2,}리|[가-힣·]+\d+가)[,.)]*$/;
const NUMBER = /^(?:산|지하)?\d+(?:-\d+)*(?:번지|번길|번|호|동|층|가)?(?:\d+(?:-\d+)?(?:호|동|층))?[,.)]*$/;
const GLUED = /^(?![가-힣]*\d+(?:키로|킬로))[가-힣\d·]+(?:로|길|동|리)\d+(?:-\d+)?(?:번?길\d*(?:-\d+)?|번지)?[,.)]*$/;
const PART = /^(?:[A-Za-z가-힣]{0,3}-?\d{1,4}\s?(?:동|호|층|호실|라인|청사)(?:\d{1,4}호?)?|\d{2,4}[-/]\d{2,4}|[가나다라마바사A-Za-z]동|지하(?:\d층?)?|[Bb]\d+층?|옥탑(?:방)?|반지하|상가동|관리동|본관|별관|신관)[),.]*$/;
// 주소 뒤에 이어지는 말: '2130입니다', '1203호로 보내 주세요', '3층 이에요'
const TALK = '(?:(?:으로|로)(?:요|도|만)?|에도|입니다|이에요|예요|에요|이요|요|이고요|이구요|고요|구요|인데요|이고|임)[.,!~^ㅎㅋㅠ]*';
const TALKED = new RegExp(`^${TALK}$`);
const GLUED_TALK = new RegExp(`^(.*\\d(?:호실|호|동|층|번지|번길|가)?|.*(?:아파트|빌라|빌딩|오피스텔|상가|타워|맨션|주택|마을|단지|회관|센터)|.*\\))${TALK}$`);
const WAY = /^(?:[가-힣]*으로|(?:주소|여기|거기|저기|이리|그리|아래|위|댁|이|그)로)[,.)]*$/; // '앞으로', '이 주소로'
const ASKED = /^(?:보내|부탁|바꿔|부쳐|해\s?주|주세요|(?:변경|수정)(?:$|해|할|부|이|요|합|하))/;
const ITEMISH = /\d\s?(?:kg|키로|킬로|㎏|박스|빡스|상자|세트|셋트|개|팩|봉|포|통|병|근|되|말|판|마리|원|만원)(?![가-힣]*(?:동|로|길))/i;
export const WHOLE = new RegExp(`^(?:${PROVINCE})(?=[\\s가-힣])|^[가-힣]{2,6}[시군구](?=\\s)`); // 시도나 시군구로 시작하는 주소

// 주소가 시작하는 자리. 번지도 시군구도 없는 글은 주소로 보지 않는다
function beginOf(text) {
  const starts = [];
  for (const found of text.matchAll(BEGIN)) {
    const at = found.index + found[1].length;
    const rest = text.slice(at);
    if (found[2] ? /[가-힣](?:시|군|구|읍|면|동|로|길|\d+(?:동|로|길))(?=[\s,\d]|$)/.test(rest.slice(found[2].length)) || toDoor(rest) : TOWNS.has(found[4]) || (toDoor(rest) && rest.length > 8 && !/^(?:다시|혹시|역시|잠시|임시|택시|즉시|수시|몇시|가구|친구)/.test(found[4]) && /^\S+\s+[가-힣\d·]+(?:구|읍|면|동|리|로|길)(?=[\s\d,]|$)/.test(rest))) {
      starts.push(at);
      break;
    }
  }
  const [road, village] = [ROAD.exec(text), VILLAGE.exec(text)];
  road && starts.push(road.index + road[1].length);
  village && starts.push(village.index + village[1].length);
  return starts.length ? Math.min(...starts) : -1;
}

// 빗금과 세로줄에서도 자른다. cut 은 앞 낱말과의 사이에 그런 것이 있다는 뜻이고, last 는 뒤에 '입니다' 같은 말이 붙어 있어 여기서 끝난다는 뜻이다
function tokensOf(text) {
  let end = 0;
  const list = Array.from(text.matchAll(/[^\s/|]+/g), (found) => {
    const cut = /[/|]/.test(text.slice(end, found.index));
    end = found.index + found[0].length;
    return { text: found[0], start: found.index, end, cut };
  });
  return list.map((x, k) => {
    const [, bare] = GLUED_TALK.exec(x.text) ?? [];
    const road = bare && /\d$/.test(bare) && x.text.slice(bare.length).startsWith('로') && !ASKED.test(list[k + 1]?.text ?? ''); // '공단10로 22'는 길 이름이다
    return bare && !road ? { ...x, text: bare, end: x.start + bare.length, last: true } : x;
  });
}
// 주소에 이어지는 말이 시작하는 자리. 없으면 -1
function talkAt(text) {
  const tokens = tokensOf(text);
  const at = tokens.findIndex((x, k) => x.last || (k > 0 && /\d/.test(text.slice(0, x.start)) && [TALKED, WAY, ASKED].some(y => y.test(x.text))));
  return at < 0 ? -1 : tokens[at].last ? tokens[at].end : tokens[at - 1].end;
}

// 주소의 끝. 번지와 동호수, 괄호, 건물 이름까지 이어 읽는다
function endOf(text) {
  const tokens = tokensOf(text);
  let [end, i, door] = [0, 0, false];
  while (i < tokens.length) {
    const { text: word, cut, last } = tokens[i];
    if ((cut && !(/^\d{2,4}동?$/.test(tokens[i - 1].text) && /^\d{2,4}호?$/.test(word))) || (i > 0 && !last && (TALKED.test(word) || WAY.test(word)))) { // '101/1001'만 한 덩어리다
      break;
    }
    if (word.startsWith('(') || word.startsWith('[')) {
      const close = tokens.findIndex((x, k) => k >= i && /[)\]][,.]*$/.test(x.text));
      const inside = close < 0 ? '' : text.slice(tokens[i].start + 1, tokens[close].end).replace(/[)\].,]+$/, '');
      if (close < 0 || close - i > 8 || ITEMISH.test(inside) || inside === '홍길동' || (!/[동리읍면가로길]$/.test(inside) && isName(inside) === 'yes')) { // '(홍길동)'은 주소가 아니다
        break;
      }
      ({ end } = tokens[close]);
      if (tokens[close].last) {
        break;
      }
      i = close + 1;
      continue;
    }
    const place = door ? BEHIND.test(word) || ROAD.test(`${word} ${tokens[i + 1]?.text ?? ''}`) : ADMIN.test(word);
    const known = i === 0 || place || NUMBER.test(word) || GLUED.test(word) || PART.test(word) || BUILDING.test(word.replace(/[),.]+$/, ''));
    if (known && !(door && !/\d/.test(word) && isName(word) === 'yes')) {
      door ||= /\d/.test(word) && !/^[가-힣]+\d+(?:동|가|리)$/.test(word); // '우1동'은 아직 번지가 아니다
      ({ end } = tokens[i]);
      if (last) {
        break;
      }
      i += 1;
      continue;
    }
    // 모르는 낱말은 뒤에 동호수나 건물 이름이 이어질 때만 주소로 본다
    const ahead = tokens.slice(i, i + 4);
    const stop = ahead.findIndex((x, k) => ITEMISH.test(x.text) || NOTE.test(x.text) || (k > 0 && x.cut));
    const next = ahead.findIndex((x, k) => k > 0 && (stop < 0 || k < stop) && (PART.test(x.text) || (!door && (NUMBER.test(x.text) || GLUED.test(x.text) || ADMIN.test(x.text)))));
    if (next < 0) {
      break;
    }
    i += next;
  }
  return end;
}

const LEAD = /(?:요|다|죠|네|은|는|이|가|로|을|를|께|게|변경|수정|정정|부탁|새|바뀐)[\s.,!~:^ㅎㅋㅠ]*$/; // 이름표와 주소 사이에 낀 말의 끝
const ZIP_BEFORE = /(?:\(?우\)?|우편번호)?[\s:：)]*[([]?(\d{5})[)\]]?[\s,]*$/;
const ZIP_AFTER = /^[\s,]*(?:\(?우\)?|우편번호)?[\s:：)]*[([]?(\d{5})[)\]]?(?=[\s,]|$)/;
// 글에 든 주소. whole 이면(주소 이름표 뒤) 글 전체를 주소로 본다
export const isPlace = text => beginOf(text) >= 0; // 주소가 든 글인지
export function addressIn(text, whole = false) {
  const at = whole ? 0 : beginOf(text);
  if (at < 0 || !text.trim()) {
    return undefined;
  }
  let [start, end] = [at, whole ? text.length : at + endOf(text.slice(at))];
  if (whole) { // '주소: 서울 … 1001호 홍길동'처럼 끝에 이름이나 부탁이 붙은 글
    const begin = beginOf(text);
    const natural = begin < 0 ? 0 : begin + endOf(text.slice(begin));
    const after = tidy(text.slice(natural));
    const talk = talkAt(text);
    if (natural > 0 && after && (nameIn(after) || NOTE.test(after) || ITEMISH.test(after))) {
      end = natural;
    }
    else if (talk > 0) { // '주소는 서울 … 1001호로 보내 주세요'
      end = talk;
    }
    const lead = text.slice(0, Math.max(0, begin)).replace(/\d{5}/, '');
    if (lead.trim() && !/\d/.test(lead) && (LEAD.test(lead) || isName(nameIn(tidy(lead).split(' ').pop())) === 'yes')) { // '주소: 바뀌었어요 세종 …'
      start = begin;
    }
  }
  let zip = '';
  const before = ZIP_BEFORE.exec(text.slice(0, start));
  const after = ZIP_AFTER.exec(text.slice(end));
  if (before) {
    [, zip] = before;
    start = before.index;
  }
  else if (after) {
    [, zip] = after;
    end += after[0].length;
  }
  let body = text.slice(before ? at : start, after && !before ? end - after[0].length : end);
  const inside = !zip && /^[\s([]*(?:우\)?\s*)?(\d{5})[)\]]?[\s,]+(?=[가-힣])/.exec(body);
  const last = !zip && !inside && /[\s,([]+(?:우\)?\s*)?(\d{5})[)\]]?\s*$/.exec(body);
  if (inside) {
    [, zip] = inside;
    body = body.slice(inside[0].length);
  }
  else if (last) {
    [, zip] = last;
    body = body.slice(0, last.index);
  }
  return { start, end, what: 'addr', text: tidy(body.replace(/^[\s,:：/|]+|[\s,:：/|]+$/g, '')), zip };
}
// 앞줄의 주소에 이어지는 동호수나 건물 이름 → 주소에 붙일 글. 아니면 빈 글. room: 동호수만
export function moreAddress(text, room = false) {
  const talk = talkAt(text);
  const body = tidy(talk < 0 ? text : text.slice(0, talk));
  const words = tidy(body.replace(/[,()[\]]/g, ' ')).split(' ');
  const fits = words.length < 7 && !phonesIn(text).length && !ITEMISH.test(body) && !NOTE.test(text) && words.some(x => PART.test(x) || BUILDING.test(x)) && words.every(x => PART.test(x) || BUILDING.test(x) || NUMBER.test(x) || /^[가-힣A-Za-z\d]{2,10}$/.test(x));
  return fits && (!room || (/\d\s?(?:호|층)|\d\s?동\s?\d/.test(body) && words.every(x => PART.test(x) || NUMBER.test(x)))) ? body : '';
}

// ---- 조각내기. find 가 찾은 자리를 글에서 떼어낸다
function carve(parts, find) {
  return parts.flatMap((part) => {
    if (part.what) {
      return [part];
    }
    const out = [];
    let from = 0;
    for (const found of find(part.text)) {
      out.push({ text: part.text.slice(from, found.start) }, found);
      from = found.end;
    }
    return [...out, { text: part.text.slice(from) }].filter(x => x.what || tidy(x.text));
  });
}

// 앞뒤의 부호와 짝 없는 괄호, 주소를 떼고 남은 '으로'를 뗀다
function clean(text) {
  const bare = tidy(text.replace(/^[\s,/|·:：=>)\]*•~!.\-]+|[\s,/|·:：=<([~]+$/g, '')).replace(/^(?:(?:으로|로)(?:요|도|만)?|에도)(?:\s+|$)/, '');
  const inside = /^\(([^()]*)\)$/.exec(bare);
  return inside ? tidy(inside[1]) : bare.endsWith(')') && !bare.includes('(') ? tidy(bare.slice(0, -1)) : bare;
}
const TITLE = /\s?(?:고객님|님께|님에게|님|씨|귀하|드림|올림|배상)$/;
const JOB = /^(\S{2,4})\s?(?:팀장|과장|대리|부장|차장|실장|대표|사장|이사|원장|선생|교수|기사|주임|사원|회장|총무|소장|점장|매니저|목사|전도사|집사|권사|장로|스님|신부|수녀|반장|이장|할머니|할아버지|어머니|아버지|어르신)$/; // '홍길동 팀장'
const NOBODY = /^(?:사장|고객|손님|선생|대표|농장|원장|어머|아버|부모|할머|할아버|회원|택배|배송|배달|여러분)|(?:기사|사장|선생|원장|회장|소장|점장|대표|농장|담당자?|직원|주인|고객|손님|사모|선배|이모|고모|장모|언|형|누)$/; // '기사님', '택배기사님'
const ENDING = /\s?(?:이에요|예요|입니다|이구요|이고요|구요|고요|이라고\s?(?:해요|합니다)|이요|요)[\s.!~^ㅎㅋ]*$/;
const COUNTED = new RegExp(`^(?:${COUNT})`);
// '홍 길 동', '홍 길동'처럼 띄어 쓴 이름을 붙인다. '한 봉지'는 아니다
function joined(word) {
  const [, first, rest] = /^([가-힣]) ([가-힣]) ?([가-힣])$/.test(word) ? /^(.) (.*)$/.exec(word) : [];
  const last = rest?.replace(' ', '');
  return first && !COUNTED.test(last) && !isWord(last) && !/[걸것거]$/.test(last) && isName(first + last) === 'yes' ? first + last : word;
}
// 이름 하나만 남은 글인지: '홍길동', '홍길동님', '홍길동(어머니)', '홍길동입니다'
export function nameIn(text, sure = false) {
  const bare = tidy(text.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')).replace(/\s?(?:이름으로|으로|로|이라고|라고)\s?(?:해|부탁|보내|적어|써|표기|발송|기재).*$/, '').replace(ENDING, '').replace(/[.!~,]+$/, '');
  const word = joined(bare.replace(TITLE, '').trim());
  if (sure) {
    return word.length < 21 && !NOTHING.test(word) ? word : '';
  }
  const job = JOB.exec(word);
  return (isName(word) || (job && isName(job[1])) || (TITLE.test(bare) && /^[가-힣]{2,5}$/.test(word) && !NOBODY.test(word))) ? word : '';
}
// 스스로를 밝히는 말. 받는 분이 따로 있으면 보내는 분이다
const INTRO = /(?:입니다|이에요|예요|이라고\s?(?:해요|합니다)|드림|올림|배상)[\s.!~^ㅎㅋ]*$/;

// '김철수 이름으로 보내 주세요', '김철수가 보내는 것으로'
const SENDER = /^(\S+(?:\s\S)?)(?:\s?(?:이름|명의)으?로|[이가]\s?보내는)\s?(?:보내|부탁|해|적어|써|걸로|거로|것으로|표기|발송)/;
const AMOUNT = new RegExp(`^\\d{1,3}\\s?(?:${COUNT})?$`); // '2', '2박스'만 적은 칸

export function kindOf(text) {
  return !text ? [] : [{ what: NOTE.test(text) && !ITEMISH.test(text) ? 'note' : MONEY.test(text) && !/박스|상자|kg|키로|세트/.test(text) ? 'money' : HELLO.test(text) && !ITEMISH.test(text) ? 'hello' : 'words', text }];
}
// '서울시청 3층 (서울 중구 세종대로 110)'처럼 괄호 안에 주소를 적은 글은 주소를 앞으로 옮긴다
function forward(text) {
  const [, outer, inner] = /^([^()]{2,30}?)\s?\(([^()]{8,})\)$/.exec(text.trim()) ?? [];
  return inner && beginOf(inner) === 0 && toDoor(inner) && !isPlace(outer) && !nameIn(outer) && !phonesIn(outer).length && !ITEMISH.test(outer) ? { start: 0, end: text.length, what: 'addr', text: `${tidy(inner)} ${tidy(outer)}`, zip: '' } : undefined;
}
// '저 김철수인데요 …', '아까 주문한 홍길동입니다 …'처럼 스스로를 밝히고 이어 적은 글
const MYSELF = /^(?:(?:안녕하세요|사장님|아까|어제|방금|주문한|주문했던|저는|저)[\s,.!~]+)*([가-힣]{2,4})(?:인데요|인데|이라고\s?하는데요|라고\s?하는데요)[\s,.!~]+/;
const DAY = /(\d{1,2})\/(\d{1,2})(?=\s?(?:일|이후|까지|전|날|도착|발송|출고|수령|배송|\(|에\s))/g; // '1/20 이후로 보내 주세요'
// '서울 중구 … 110 말고 세종 … 2130으로'는 뒤의 것이 주소다
function placeIn(text) {
  const found = addressIn(text);
  const [gap = ''] = found ? /^\s*(?:으로|로)?\s*(?:말고|아니라|아니고)[\s,]+/.exec(text.slice(found.end)) ?? [] : [];
  const from = gap ? found.end + gap.length : 0;
  const next = gap ? addressIn(text.slice(from)) : undefined;
  return next?.start === 0 ? { ...next, start: found.start, end: from + next.end, was: { address: found.text, zip: found.zip } } : found;
}
// 이름표가 없는 글 한 토막을 조각으로
export function free(given) {
  const text = given.replace(DAY, '$1\uE000$2');
  const whole = forward(text);
  if (whole) {
    return [whole];
  }
  const parts = carve(carve([{ text }], phonesIn), (some) => {
    const found = placeIn(some);
    return found && found.end > found.start ? [found] : [];
  });
  return parts.flatMap((part) => {
    if (part.what) {
      return [part];
    }
    const me = MYSELF.exec(part.text);
    if (me && isName(me[1]) === 'yes') {
      return [{ what: 'name', text: me[1], intro: true }, ...free(part.text.slice(me[0].length))];
    }
    return part.text.replace(/([가-힣)])[.!~^ㅎㅋ]+(?=[\s,]|$)/g, '$1\n').split(/\s*[/|\t]\s*|\s{3,}|\n/).map(x => clean(x).replace(/\uE000/g, '/')).filter(Boolean).flatMap((some) => {
      const hello = /^(?:(?:안녕하세요|안녕하십니까|사장님|저는|제\s?이름은)[\s,.!~]+)+/.exec(some);
      const words = hello ? some.slice(hello[0].length) : some;
      const [, sender] = SENDER.exec(words) ?? [];
      if (sender && nameIn(sender)) {
        return [{ what: 'name', text: nameIn(sender), who: 'from' }];
      }
      const name = nameIn(words);
      if (name) {
        return [{ what: 'name', text: name, weak: isName(name) === 'maybe' && words === name, intro: INTRO.test(words) || /저는|제\s?이름은/.test(hello?.[0] ?? '') }];
      }
      if (AMOUNT.test(words)) {
        return [{ what: 'qty', text: words }];
      }
      // '홍길동 감귤 5kg 2박스'처럼 이름 뒤에 상품이 이어진 글. 이름인지는 둘레를 보고 정한다
      const [, first, rest] = /^(\S+(?:\s님(?=\s))?)[\s,]+(.*)$/.exec(words) ?? [];
      const head = first && !NOTE.test(words) && nameIn(first);
      if (head && clean(rest)) {
        return [{ what: 'words', text: words, head, tail: clean(rest) }];
      }
      const [, front, back] = /^(.*)[\s,]+(\S+)$/.exec(words) ?? [];
      const last = back && !NOTE.test(words) && back.endsWith('님') && nameIn(back);
      return last ? [...kindOf(clean(front)), { what: 'name', text: last }] : kindOf(some);
    });
  });
}

// 이름표가 붙은 글을 조각으로. 이름표와 다른 것이 섞여 있으면 그것도 떼어낸다
export function under({ who, what }, text) {
  if (!tidy(text) || NOTHING.test(tidy(text))) {
    return [];
  }
  const mark = x => ({ ...x, who, sure: true });
  if (['note', 'money', 'when', 'item', 'qty', 'size'].includes(what)) {
    return [mark({ what, text: tidy(text) })];
  }
  if (what === 'more') {
    return [mark({ what, text: tidy(text) })];
  }
  if (what === 'zip') {
    const zip = /\d{5}/.exec(text)?.[0];
    return zip ? [mark({ what, text: zip }), ...free(text.replace(zip, ' ')).map(mark)] : [];
  }
  if (what === 'phone') {
    const wrong = !phonesIn(text).length && text.replace(/\D/g, '').length > 6; // 자리가 모자라거나 남는 번호
    return wrong ? [mark({ what, text: tidy(text), wrong })] : carve([{ text }], phonesIn).flatMap(x => x.what ? [mark(x)] : free(x.text).filter(y => y.what !== 'words' || (y.text.length > 3 && !/^(?:입니다|이고요|이구요|이에요|이요|번)/.test(y.text))).map(y => y.what === 'words' ? y : mark(y)));
  }
  const cut = carve([{ text }], phonesIn);
  if (what === 'addr') {
    const main = Math.max(0, cut.findIndex(x => !x.what && beginOf(x.text) >= 0)); // '주소는 아래와 같습니다 홍길동 010-… 서울 …'
    return cut.flatMap((x, i) => {
      if (x.what) {
        return [mark(x)];
      }
      const found = i === main || cut.length === 1 ? addressIn(x.text, true) : undefined;
      const [before, after] = found ? [clean(x.text.slice(0, found.start)), clean(x.text.slice(found.end))] : [];
      return found ? [...before ? free(before) : [], mark(found), ...after ? free(after).map(y => ({ ...y, who })) : []] : i < main ? free(x.text) : free(x.text).map(mark);
    });
  }
  const [same] = SAME.exec(tidy(text)) ?? [];
  if (same) {
    const [, word, rest] = /^([^\s,/]*)(.*)$/.exec(tidy(text).slice(same.length));
    return [mark({ what: 'same', text: `${same}${word}` }), ...clean(rest) ? free(clean(rest)) : []];
  }
  // 이름: 전화와 주소를 떼고 맨 앞에 남은 말
  return cut.flatMap((x, i) => {
    if (x.what) {
      return [mark(x)];
    }
    const found = addressIn(x.text);
    const [head, rest] = found ? [x.text.slice(0, found.start), x.text.slice(found.end)] : [x.text, ''];
    const words = clean(head);
    const name = i === 0 ? nameIn(words, true) : nameIn(words);
    return [...name ? [mark({ what: 'name', text: name })] : words ? free(words).map(y => ({ ...y, who })) : [], ...found ? [mark(found)] : [], ...clean(rest) ? free(clean(rest)).map(y => ({ ...y, who })) : []];
  });
}
