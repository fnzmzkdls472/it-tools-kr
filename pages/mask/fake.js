// 이름과 번호를 지어낸 것으로 바꾸거나 별표로 가린다. 글 하나나 숫자 하나만 다루고, 엑셀은 모른다.
// 같은 이름은 어디에 있든 같은 것으로 바뀐다. 띄어쓰기와 괄호 같은 모양은 그대로 두어서, 잘못 적힌 것은 바꾼 뒤에도 똑같이 잘못되어 있다
import { AFTER, BEFORE, FOLLOW, PLAIN, RESIDENT, SUFFIX, SURNAMES, TITLE, lettersOf, narrow, personLike } from './words.js';

const LETTER = /\p{L}/u;
const PIECE = /[^,/·ㆍ・&+;\n\r()[\]{}<>|~:.\-_，、（）]+/g; // 한 칸에 여러 이름을 적을 때 그 사이에 쓰는 것
export const FAMILY = SURNAMES.slice(0, 20);
export const SOUNDS = '가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허고노도로모보소오조초코토포호구누두루무부수우주추쿠투푸후그느드르므브스으즈츠크트프흐기니디리미비시이지치키티피히';
const HARD = 'bdfhjmnprvwz';
const OPEN = 'aeiou';
const MOST = 200000; // 이만큼 지어내 보고도 겹치면 끝에 숫자를 붙인다

export const REGION = /^\s*(?:\S*(?:특별자치도|특별자치시|특별시|광역시|도|시)|서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)?(?:\s*\S*[시군구](?=\s|$))*/; // 시, 군, 구까지
export const BANK = /은행|뱅크|국민|신한|우리|하나|농협|기업|토스|새마을|신협|우체국|수협|씨티|산업|제일|케이|축협|저축|금고|증권|bank|kb|nh|ibk|sc/i;

const digitsOf = text => text.replace(/\D/g, '');
// 글의 숫자만 차례로 바꿔 끼운다. '010-1234-5678' 의 붙임표는 그대로다
function refill(text, digits) {
  let i = 0;
  return text.replace(/\d/g, (d) => {
    i += 1;
    return digits[i - 1] ?? d;
  });
}
const tail = (n, size) => String(n).padStart(size, '0').slice(-size);
const whole = text => narrow(/[\u1100-\u11FF]/.test(text) ? text.normalize('NFC') : text); // 맥에서 온 글은 자음과 모음이 따로 적혀 있기도 하다

// 글에서 이름이 될 수 있는 토막들: [{ key: 글자만 이은 것, at: 그 글자들의 자리 }]
// split: '홍길동 김민수'나 '영업부 김민수'처럼 띄어 적은 것에 사람 이름이 있으면 낱말마다 따로 본다
export function cores(text, split) {
  const all = [];
  const add = (part, from) => {
    const at = [];
    for (let i = 0; i < part.length; i++) {
      LETTER.test(part[i]) && at.push(from + i);
    }
    const key = lettersOf(part);
    if (key.length > 1 && key.length === at.length && !PLAIN.has(key)) {
      all.push({ key, at });
    }
  };
  for (const { 0: found, index } of text.matchAll(PIECE)) {
    const before = BEFORE.exec(found)?.[0].length ?? 0;
    const piece = found.slice(before).replace(AFTER, '').replace(TITLE, '');
    const words = Array.from(piece.matchAll(/\S+/g), m => ({ word: m[0], from: index + before + m.index, extra: PLAIN.has(lettersOf(m[0])) || (/\d/.test(m[0]) && lettersOf(m[0]).length < 2) }));
    // '보호자 김철수'의 보호자, '김민수 외 2명'의 외 2명은 이름이 아니다
    while (words[0]?.extra) {
      words.shift();
    }
    while (words[words.length - 1]?.extra) {
      words.pop();
    }
    if (!words.length) {
      continue;
    }
    if (split && words.length > 1 && words.some(x => personLike(x.word)) && words.every(x => lettersOf(x.word).length > 1)) {
      words.forEach(x => add(x.word, x.from));
      continue;
    }
    const last = words[words.length - 1];
    add(text.slice(words[0].from, last.from + last.word.length), words[0].from);
  }
  return all;
}

function put(text, at, letters) {
  const list = text.split('');
  at.forEach((i, j) => {
    list[i] = letters[j];
  });
  return list.join('');
}

// ---- 지어낸 글자
const korean = c => c >= '가' && c <= '힣';
function hangul(n, size, named) {
  const turn = Math.floor(n / 420);
  return Array.from({ length: size }, (_, j) => named && !j ? FAMILY[n % 20] : SOUNDS[(2 * (n % 42) + j - (named ? 1 : 0) + (j === size - 1 ? turn : 0)) % 84]).join('');
}
export function latin(n, size) {
  let rest = n * 1871 + 97;
  return Array.from({ length: size }, (_, j) => {
    const some = j % 2 ? OPEN : HARD;
    const c = some[rest % some.length];
    rest = Math.floor(rest / some.length) + j;
    return c;
  }).join('');
}

// star: 별표로 가릴지. taken: 이 파일에 이미 있는 글자인지(지어낸 이름이 진짜 있는 이름과 겹치지 않게 한다)
// like: 먼저 만든 changer. 거기서 바꾼 것은 여기서도 똑같이 바뀐다(보기로 보여 준 것과 파일에 든 것이 같아야 한다)
export function changer({ star = false, taken = () => false, like } = {}) {
  const known = new Map(); // 이름의 글자 → 바꾼 글자(자리마다 하나)
  const used = new Set(like?.used);
  const numbers = new Map(); // '무엇:숫자' → 바꾼 숫자
  const seen = new Map(); // 긴 숫자 → 바꾼 숫자. 글 속에 같은 번호가 있으면 함께 바꾼다
  const texts = new Map(); // '무엇:글' → 차례를 매겨 지어낸 글
  const cars = new Set(); // 바꾼 차량번호. 띄어쓰기는 뺀다
  const cells = new Map(); // '무엇:칸의 글' → 바꾼 글
  const starts = new Map(); // 첫 글자 → 그 글자로 시작하는 이름들의 글자 수. 긴 것부터
  const count = { ...like?.count };
  const next = kind => count[kind] = (count[kind] ?? 0) + 1;
  const once = (key, make) => {
    texts.has(key) || texts.set(key, like?.texts.get(key) ?? make());
    return texts.get(key);
  };

  // ---- 이름
  const starred = key => Array.from(key, (c, i) => !i || (key.length > 2 && i === key.length - 1 && korean(c)) ? c : '*');
  function invent(key) {
    const end = key.length > 2 && !personLike(key) ? SUFFIX.exec(key)?.[0] ?? '' : ''; // '최유리'의 유리는 남기지 않는다
    const kept = end.length < key.length ? end : '';
    const head = Array.from(key.slice(0, key.length - kept.length));
    const named = !kept && head.length < 5;
    const small = head.filter(c => /[a-z]/.test(c)).length;
    for (let i = 0; i < MOST; i++) {
      const n = (count.name ?? 0) + i;
      const [a, b] = [hangul(n, head.length - small, named), latin(n, small)];
      let [x, y] = [0, 0];
      const made = head.map(c => /[a-z]/.test(c) ? b[y++] : a[x++]).join('') + kept;
      if (!used.has(made) && !taken(made)) {
        count.name = n + 1;
        used.add(made);
        return Array.from(made);
      }
    }
    return Array.from(key, (c, i) => i ? c : String(next('spare'))); // 여기까지 올 일은 없다
  }
  function rename(text, { key, at }) {
    if (!known.has(key)) {
      known.set(key, star ? starred(key) : like?.known.get(key) ?? invent(key));
      const sizes = starts.get(key[0]) ?? [];
      sizes.includes(key.length) || starts.set(key[0], [...sizes, key.length].sort((a, b) => b - a));
    }
    // 큰 글자로 적힌 자리에는 큰 글자를 넣는다. 별표로 가릴 때 남기는 글자는 적힌 그대로다. 영어 이름은 낱말마다 첫 글자를 남긴다
    const made = known.get(key);
    return put(text, at, at.map((i, j) => {
      const first = star && /[a-z]/i.test(text[i]) && (!i || !LETTER.test(text[i - 1]));
      return first || (star && made[j] !== '*') ? text[i] : /[A-Z]/.test(text[i]) ? made[j].toUpperCase() : made[j];
    }));
  }

  // ---- 번호. kind 마다 앞에서 몇 자리를 남길지, 별표로 가릴 때 어디를 가릴지가 다르다
  const phoneHead = d => /^(?:01\d|0[3-8]\d|02)/.exec(d)?.[0].length ?? 0;
  const RULE = {
    phone: {
      fake: d => (h => d.slice(0, h) + tail(next('phone'), d.length - h))(phoneHead(d)),
      star: d => (h => d.length - h > 5 ? d.slice(0, h) + '*'.repeat(d.length - h - 4) + d.slice(-4) : d.slice(0, -2).replace(/./g, '*') + d.slice(-2))(phoneHead(d)),
    },
    rrn: {
      fake: d => d.length < 7 ? '900101'.slice(0, d.length) : `9001011${tail(next('rrn'), d.length - 7)}`,
      star: d => d.length < 7 ? d.slice(0, 2) + '*'.repeat(d.length - 2) : d.slice(0, 7) + '*'.repeat(d.length - 7),
    },
    account: { fake: d => tail(next('account'), d.length), star: d => '*'.repeat(Math.max(0, d.length - 4)) + d.slice(-4) },
    card: { fake: d => tail(next('card'), d.length), star: d => d.slice(0, 4) + '*'.repeat(Math.max(0, d.length - 8)) + d.slice(-4) },
    bizno: { fake: d => tail(next('bizno'), d.length), star: d => d.slice(0, 5) + '*'.repeat(Math.max(0, d.length - 5)) },
    code: { fake: d => tail(next('code'), d.length), star: d => '*'.repeat(d.length) },
  };
  function digits(kind, d) {
    const key = `${kind}:${d}`;
    if (!numbers.has(key)) {
      const rule = RULE[kind][star ? 'star' : 'fake'];
      let made = (star ? undefined : like?.numbers.get(key)) ?? rule(d);
      const tries = star || d.length < 7 ? 0 : 1000;
      for (let i = 0; i < tries && taken(made); i++) {
        made = rule(d); // 이 파일에 이미 있는 번호는 쓰지 않는다
      }
      numbers.set(key, made);
      d.length > 6 && !seen.has(d) && seen.set(d, numbers.get(key));
    }
    return numbers.get(key);
  }
  // +82-10-1234-5678 과 010-1234-5678, 01012345678 은 같은 번호다
  function phone(text) {
    const d = digitsOf(text);
    const far = /^\s*\+?82/.test(text) && d.length > 9 ? (d[2] === '0' ? 2 : 1) : 0;
    const made = digits('phone', far === 1 ? `0${d.slice(2)}` : d.slice(far));
    return refill(text, far ? `82${far === 1 ? made.slice(1) : made}` : made);
  }

  // ---- 글 속에 섞인 번호와 메일. 모양이 뚜렷한 것만 바꾼다
  const MOBILE = /(^|[^\d-])((?:\+?82[\s.-]{0,2}0?1|01)[016-9][\s.-]{0,2}\d{3,4}[\s.-]{0,2}\d{4})(?!\d)/g;
  const LAND = /(^|[^\d-])(\(?0(?:2|[3-6][1-5]|70|50\d|80)[)\s.-]{1,2}\d{3,4}[\s.-]{1,2}\d{4})(?!\d)/g;
  const RRN = /(^|\D)(\d{2}(?:0\d|1[0-2])(?:[0-2]\d|3[01])\s?[-–]\s?[1-8]\d{6})(?!\d)/g;
  // 하이픈 없이 적은 것까지. 바코드나 송장번호와 헷갈려서 이름 칸과, '주민등록번호'라는 말이 있는 글에서만 이것으로 찾는다
  const BARE = /(^|\D)(\d{2}(?:0\d|1[0-2])(?:[0-2]\d|3[01])[\s.\-–]{0,3}[1-8]\d{6})(?!\d)/g;
  const CARD = /(^|[^\d-])(\d{4}([ -])\d{4}\3\d{4}\3\d{4})(?![\d-])/g;
  const MAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
  const mail = text => text.replace(MAIL, all => star ? all.replace(/^(.{1,2})[^@]*/, '$1***') : once(`mail:${all.toLowerCase()}`, () => `user${next('mail')}@example.com`));
  function patterns(text, bare = RESIDENT.test(text)) {
    return (text.includes('@') ? mail(text) : text)
      .replace(bare ? BARE : RRN, (_, a, b) => a + refill(b, digits('rrn', digitsOf(b))))
      .replace(CARD, (_, a, b) => a + refill(b, digits('card', digitsOf(b))))
      .replace(MOBILE, (_, a, b) => a + phone(b))
      .replace(LAND, (_, a, b) => a + phone(b));
  }
  const numbered = text => !seen.size ? text : text.replace(/\d[\d-]{5,}\d/g, all => seen.has(digitsOf(all)) ? refill(all, seen.get(digitsOf(all))) : all);

  // ---- 글 속에 섞인 이름. 앞에서 바꾸기로 한 이름만 찾는다
  function contained(text) {
    if (!known.size) {
      return text;
    }
    let made = text;
    const letters = [];
    const look = () => {
      const line = letters.map(x => x.c).join('');
      for (let i = 0; i < letters.length; i++) {
        for (const n of starts.get(line[i]) ?? []) {
          const key = line.slice(i, i + n);
          if (key.length < n || !known.has(key)) {
            continue;
          }
          const some = letters.slice(i, i + n);
          const [first, last] = [some[0].i, some[n - 1].i];
          const rest = text.slice(last + 1);
          const near = c => c !== undefined && LETTER.test(c) && korean(c) === korean(key[0]);
          const alone = !near(text[first - 1]) && (!near(rest[0]) || (korean(key[0]) && FOLLOW.test(rest)));
          if (alone || (n > 2 && korean(key[0]))) {
            made = rename(made, { key, at: some.map(x => x.i) });
            i += n - 1;
            break;
          }
        }
      }
      letters.length = 0;
    };
    for (let i = 0; i < text.length; i++) {
      if (LETTER.test(text[i])) {
        letters.push({ i, c: text[i].toLowerCase() });
      }
      else if (text[i] !== ' ' && text[i] !== '\u00A0') {
        look();
      }
    }
    look();
    return made;
  }

  // ---- 칸 하나의 글
  const names = split => text => (made => cores(made, split).reduce(rename, made))(patterns(text, true));
  const groups = (kind, least) => text => text.replace(/\+?\d[\d\s().*-]*\d|\d/g, some => digitsOf(some).length < least ? some : kind === 'phone' ? phone(some) : refill(some, digits(kind, digitsOf(some))));
  const address = (text) => {
    if (!/[가-힣]/.test(text)) {
      return star ? `${text.slice(0, 2)}***` : once(`address:${text}`, () => `주소 ${next('address')}`);
    }
    const near = REGION.exec(text)[0].trim();
    if (near === text) {
      return text; // 시와 구까지만 적은 것은 그대로 둔다
    }
    if (star) {
      const road = /^.*?[가-힣\d](?:읍|면|동|로|길|리|가)(?=\s|\d|$)/.exec(text)?.[0] ?? near;
      return road === text ? text : `${road} ***`.trim();
    }
    return once(`address:${text}`, () => `${near ? `${near} ` : ''}가나로 ${next('address')}`);
  };
  // 해만 남긴다. '1990.03.02', '1990년 3월 2일', '900302'
  const birth = (text) => {
    const runs = text.match(/\d+/g) ?? [];
    const cover = d => star ? '*'.repeat(d.length) : '1'.padStart(d.length, '0');
    if (runs.length === 1 && runs[0].length > 5) {
      const year = runs[0].length > 7 ? 4 : 2;
      return text.replace(/\d+/, d => d.slice(0, year) + (star ? '*'.repeat(d.length - year) : '0101'.slice(0, d.length - year)));
    }
    let i = 0;
    return text.replace(/\d+/g, (d) => {
      i += 1;
      return i === 1 && (runs.length > 2 || d.length === 4) ? d : cover(d);
    });
  };
  const PLATE = /(\d{2,3})(\s?)([가-힣])(\s?)(\d{4})(?!\d)/g;
  const car = (text, only) => text.replace(PLATE, (all, a, b, c, d, e) => {
    const key = a + c + e;
    if (only && !cars.has(key)) {
      return all;
    }
    cars.add(key);
    return star ? `${a}${b}${c}${d}**${e.slice(2)}` : `${a.replace(/\d/g, '0')}${b}가${d}${digits('code', key).slice(-4)}`;
  });
  const memo = (text, label) => star ? '***' : once(`memo:${text.toLowerCase()}`, () => `${label} ${next(label)}`);
  const KINDS = {
    name: names(true),
    firm: names(false),
    phone: text => contained(mail(groups('phone', 3)(text))),
    rrn: (text) => {
      const made = digitsOf(text).length > 13 || text.includes('–') ? patterns(text, true) : text; // 전화번호와 한 칸에 적은 것은 따로따로 바꾼다
      return made === text ? groups('rrn', 6)(text) : made;
    },
    account: text => (made => cores(made, true).filter(x => !BANK.test(x.key)).reduce(rename, made))(groups('account', 6)(text)),
    card: groups('card', 8),
    bizno: groups('bizno', 10),
    address,
    birth,
    mail: text => text.includes('@') ? mail(text) : star ? `${text.slice(0, 2)}***` : once(`mail:${text.toLowerCase()}`, () => `user${next('mail')}`),
    car,
    memo,
    // 무엇인지 모르는 열. 번호면 번호로, 짧으면 이름으로, 길면 통째로 바꾼다
    any: (text, label) => /^[\d\s().+-]+$/.test(text) ? refill(text, digits('code', digitsOf(text))) : star && text.length < 13 ? text[0] + text.slice(1).replace(/[\p{L}\p{N}]/gu, '*') : memo(text, label),
  };

  const plates = text => cars.size ? car(text, true) : text;

  return {
    known,
    used,
    count,
    numbers,
    texts,
    // 고른 열에 든 글. label: '품목'이라는 열이면 '품목 1', '품목 2'로 바꾼다
    cell(kind, text, label = '글') {
      const key = `${kind}:${text}`;
      if (!cells.has(key)) {
        const all = whole(text);
        const flat = all.trim();
        const plain = !flat || /^[-–—.*?x/]+$/i.test(flat) || (!/\d/.test(flat) && PLAIN.has(lettersOf(flat)));
        const made = plain ? flat : kind === 'any' || kind === 'memo' ? KINDS[kind](flat, label) : KINDS[kind](flat);
        cells.set(key, made === flat ? text : all.replace(flat, () => made));
      }
      return cells.get(key);
    },
    // 고른 열에 든 숫자. 숫자로 두면 { n }, 별표가 들어가면 { t }. 바꿀 것이 없으면 undefined
    number(kind, n, isDate = false) {
      const text = String(n);
      const natural = Number.isInteger(n) && n > 0;
      if (kind === 'birth') {
        if (isDate) {
          const year = new Date(Math.round((n - 25569) * 864e5)).getUTCFullYear();
          return star ? { t: `${year}-**-**` } : { n: Date.UTC(year, 0, 1) / 864e5 + 25569 };
        }
        return natural && (text.length === 8 || text.length === 6) ? (made => star ? { t: made } : { n: Number(made) })(birth(text)) : undefined;
      }
      if (isDate || !natural || text.length > 15 || !(kind in RULE || kind === 'any' || kind === 'memo')) {
        return undefined;
      }
      const long = { phone: 7, rrn: 6, account: 6, card: 8, bizno: 10 }[kind] ?? 7;
      if (text.length < long) {
        return undefined;
      }
      const of = kind in RULE ? kind : 'code';
      const full = of === 'phone' && text.length > 8 && text.length < 11 ? `0${text}` : of === 'rrn' && text.length > 9 ? text.padStart(13, '0') : text;
      const made = digits(of, full);
      if (star) {
        return { t: of === 'phone' ? made.replace(/^(02|0\d\d)?(.+)(.{4})$/, (_, a, b, c) => [a, b, c].filter(Boolean).join('-')) : of === 'rrn' && made.length === 13 ? `${made.slice(0, 6)}-${made.slice(6)}` : of === 'bizno' ? made.replace(/^(.{3})(.{2})/, '$1-$2-') : made };
      }
      return { n: Number(made.slice(-text.length).replace(/^0/, '1')) }; // 숫자는 0 으로 시작할 수 없다
    },
    // 고르지 않은 칸의 숫자. 바꾼 번호와 같은 것이면 함께 바꾼다(01012345678 은 숫자로 적으면 1012345678 이다)
    same(n) {
      const text = String(n);
      const kind = ['phone', 'rrn', 'account', 'card', 'bizno', 'code'].find(x => numbers.has(`${x}:${text}`) || (x === 'phone' && numbers.has(`${x}:0${text}`)) || (x === 'rrn' && numbers.has(`${x}:${text.padStart(13, '0')}`)));
      return kind && this.number(kind, n);
    },
    // 고르지 않은 곳에 든 글. 섞여 있는 이름만, loose 면 번호와 메일까지 바꾼다
    text: (text, loose = true) => (all => (made => made === all ? text : made)(contained(plates(numbered(loose ? patterns(all) : all)))))(whole(text)),
    patterns,
    left: text => contained(plates(numbered(text))) !== text, // 바꾼 이름이나 번호가 아직 남아 있는 글인지
  };
}
