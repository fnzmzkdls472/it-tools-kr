// 표 둘레의 글에서 귀속연월, 급여를 준 날, 회사 이름을 찾는다. 짐작이라서 화면에서 고칠 수 있다
import { PLAIN } from '../mask/words.js';
import { SPAN, dayIn, monthIn, spanIn } from './amount.js';
import { flat, groupOf, labelOf, spaced } from './labels.js';

const FIRM = /^(?:지급자|지급처|원천징수의무자|상호명?|회사명?|업체명?|사업장명?|법인명|기관명|사업체명|업소명|매장명)(?:[:：]|$)/;
// 회사 이름이 아닌 말
const TITLE = /급여|임금|월급|노임|노무비|상여|수당|명세|대장|지급|정산|귀속|현황|내역|파일|시트|sheet|payroll|book|통합|문서|사본|견본|양식|복사본|최종|수정|직원|아르바이트|알바|전체|합계|단위|결재|담당|대표|부장|과장|사장|이사|대리|팀장|점장|실장|page|쪽|페이지|인쇄|출력|작성|설정|적는|쓰는|사용법|도움말|세무|회계|노무|개인별|부서|[:：]/i;
const SHOP = /(?:식당|국밥|김밥|분식|치킨|피자|카페|커피|베이커리|제과|떡집|정육|횟집|갈비|포차|주점|마트|슈퍼|편의점|상회|상사|상점|유통|무역|산업|공업|공업사|기업|건설|인테리어|설비|전기|전자|테크|시스템|디자인|인쇄|기획|물류|운수|농장|농원|식품|출판|정밀|공방|미용실|헤어|네일|뷰티|피부과|의원|병원|치과|한의원|약국|학원|교습소|공부방|유치원|어린이집|체육관|태권도|필라테스|헬스|스튜디오|세탁소|꽃집|서점|문구|철물|주유소|호텔|펜션|모텔|센터|연구소|사무소)$/;
const PAID = /지급\s?(?:일자|일|날짜|예정일|연월일|년월일)|급여\s?일(?!수)|(?:이체|입금|송금)\s?일(?!수)|(?:준|주는|줄|지급한)\s?날/;

// 한 칸에 여러 말을 적은 것을 나눈다. '회사명 : 하늘유통 / 2026년 12월 급여대장 / 지급일 : 2026/12/24'
const tight = x => x.replace(/(?:^|[^가-힣])(?:[가-힣] ){2,}[가-힣](?![가-힣])/g, y => y[0] === ' ' ? ` ${y.replace(/ /g, '')}` : y.replace(/ /g, '')); // '지 급 일 :' 처럼 글자마다 띄어 쓴 말
const pieces = x => typeof x === 'string' ? x.split(/[\r\n]+|\s[/|]\s|\s{2,}(?=(?:지급|귀속|작성|출력|회사|상호|사업장)[가-힣]*\s*[:：\d])/).map(spaced).map(tight).filter(Boolean) : [];

// 글에서 달과 '급여대장' 같은 말을 뺀 나머지. '별빛상사 2026년 12월 급여대장' → '별빛상사'
function rest(text) {
  return spaced(text)
    .replace(/\.(?:xlsx?|xlsm|csv|txt)$/i, '')
    .replace(SPAN, ' ')
    .replace(/(?:급여|임금|산정|근무|근로|정산|귀속|지급|계산)?\s?기간/g, ' ')
    .replace(/\([^)]*\d[^)]*\)|\[[^\]]*\d[^\]]*\]/g, ' ')
    .replace(/(?:^|\D)20\d\d(?:0[1-9]|1[0-2])(?!\d)/g, ' ')
    .replace(/(?:20\d\d년? ?)?(?:제? ?\d ?(?:\/ ?4 ?)?분기|상반기|하반기)/g, ' ')
    .replace(/['‘’]?(?:20)?\d\d ?(?:년도?|[.\-/]) ?\d{1,2} ?(?:월분?)?|\d{1,2} ?월분?|['‘’]?(?:20)?\d\d년도?|20\d\d/g, ' ')
    .replace(/(?:급상여금?|급여|임금|월급|상여금?|노임|노무비|인건비|알바비|강사료|사업소득)\s*(?:[와과](?=\s))?\s*(?:및\s*(?:상여금?|수당))?\s*(?:지급)?\s*(?:대장|명세서?|내역서?|현황표?|정리표?|정산표?|계산서?|계산표|표|장부|총괄표|관리)?|귀속|지급분?|산출/g, ' ')
    .replace(/(?:근무|근로|출근|출퇴근|근태)\s?(?:시간)?\s?(?:표|부|현황|기록부?|대장|집계표?)/g, ' ')
    .replace(/[()[\]<>「」_\-–—:,.·*~'"/&+]+/g, ' ')
    .replace(/(?:^|\s)(?:알바|아르바이트|직원|정직원|상용직|일용직|프리랜서|강사|개인별|월급제|시급제|정리|계산|파일|대장|현황|명단|목록|자료|명세|주급|일당|일용|일급|월별|연간|집계|통합|취합|총괄|요약|전월|당월|전년|금월|비교|대비|증감|지출|비용|와|과|및|의|용)(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const unpaged = text => text.replace(/\s*[([]?\s*\d+\s*\/\s*\d+\s*(?:쪽|페이지)?\s*[)\]]?\s*$/, ''); // '하늘산업 (1/3)'
const SAID = /\d ?(?:개월|일|월|년|원|%|명|시간|시|분|차|호봉|회)|부터|까지|적용|시행|포함|제외|입니다|하세요|바랍니다|대외비|비공개|참고|확인용|보관용|제출용|매월|매달|말일/; // 가게 이름이 아니라 설명이다
const PLAINLY = /^(?:금액|년도|연도|항목|내역|내용|구분|번호|순번|분류|종류|합계|소계|주방|홀|사무실|현장|본사|시간|일수|이름|성명|확인|서명)$/; // 표에 흔히 적는 말
const nameLike = text => !PLAINLY.test(flat(text)) && !PLAIN.has(flat(text)) && !SAID.test(text) && text.length > 1 && text.length < 25 && /[가-힣A-Za-z]{2}/.test(text) && !/\d{3}/.test(text) && !TITLE.test(text) && !labelOf(text) && !groupOf(text);

// '주식회사 하늘 물산 2026년 12월 급여대장' 에서 회사 이름만. 띄어 쓴 이름도 끝까지 읽는다
const MARK = /\(주\)|㈜|주식회사|유한회사|\(유\)|농업회사법인|사회적협동조합|협동조합/;
function legalIn(text) {
  const [mark] = text.length < 60 ? text.match(MARK) ?? [] : [];
  const name = mark ? rest(text.replace(mark, '\uE000')) : '';
  return nameLike(name) && name.split(' ').length < 5 ? name.replace('\uE000', mark) : undefined;
}

// 이름표 옆의 값. '상호: 별빛상사' 는 한 칸에, '상호 | 별빛상사' 는 옆 칸에 있다. '상  호 : 별빛상사' 처럼 띄어 쓰기도 한다
function beside(text, cells, i) {
  const [, inside = ''] = text.match(/^[^:：]{2,12}[:：]\s*(.*)$/) ?? [];
  return inside.trim() || spaced(cells.slice(i + 1, i + 6).find(x => x !== '' && x !== undefined) ?? '');
}

// 회사 이름. 이름표나 '(주)' 가 있으면 sure
function firmIn(texts, file, names) {
  for (const { text, cells, i } of texts) {
    if (FIRM.test(flat(text))) {
      const name = beside(text, cells, i);
      if (name && name.length < 40 && !/^\d+$/.test(name)) {
        return { firm: name, sure: true };
      }
    }
  }
  const words = texts.map(x => x.text);
  const coded = words.map(x => x.match(/^\[\d{2,}\]\s*(.{2,30})$/)?.[1]).find(Boolean); // '[0017] 별빛상사'. 급여 프로그램이 회사 번호를 붙여 적는다
  if (coded) {
    return { firm: coded, sure: true };
  }
  const legal = words.map(legalIn).find(Boolean) ?? words.map(x => x.match(/(?:\(주\)|㈜|주식회사|유한회사|\(유\)|농업회사법인|사회적협동조합|협동조합)\s?[가-힣A-Za-z0-9]{2,15}|[가-힣A-Za-z0-9]{2,15}\s?(?:\(주\)|㈜|주식회사|유한회사|협동조합)/)?.[0]).find(x => x && !TITLE.test(x));
  if (legal) {
    return { firm: legal, sure: true };
  }
  const isCounted = ({ cells, i }) => /^[\d.,]+ ?(?:일|시간|시|h|원|%|명)/i.test(spaced(cells.slice(i + 1).find(x => x !== '' && x !== undefined) ?? '')); // '일한 날, 시간 | 21일, 178시간'
  const isWho = text => names.has(flat(text)) || names.has(flat(text).replace(/님$/, '')); // '김보기님 12월 급여명세서' 의 김보기
  const alone = texts.filter(x => !SPAN.test(x.text)).map(x => ({ ...x, text: unpaged(x.text) })).filter(x => x.text.length < 20 && !/기간/.test(x.text) && nameLike(x.text) && nameLike(rest(x.text)) && !isWho(x.text) && !isCounted(x)); // 가게 이름만 적힌 칸
  const shop = alone.find(x => SHOP.test(x.text)) // 가게 이름처럼 끝나는 것
    ?? [...words.filter(x => (/급여|임금|월급|노임|노무비|인건비|알바비|강사료/.test(x) || /\d ?월/.test(x)) && x.length < 60 && !labelOf(x))].map(x => ({ text: rest(x) })).find(x => nameLike(x.text) && !isWho(x.text)) // 제목에서 달과 '급여대장' 을 빼고 남은 말
    ?? alone.find(x => x.top && /[가-힣]{2}/.test(x.text))
    ?? [/\d ?월|급여|임금|월급|20\d\d(?:0[1-9]|1[0-2])/.test(file) ? { text: rest(file) } : { text: '' }].find(x => nameLike(x.text) && !isWho(x.text) && !/\d/.test(x.text) && x.text.split(' ').length < 3);
  return shop ? { firm: shop.text, sure: false } : {};
}

// ---- 날짜
function near(month, m, d) { // 해를 안 적은 날. 귀속연월의 끝에서 가까운 해로 본다
  const [y, now] = month.split('-').map(Number);
  const year = m - now > 6 ? y - 1 : now - m > 6 ? y + 1 : y;
  return dayIn(`${year}-${m}-${d}`);
}
function dayNear(text, month) {
  const full = dayIn(text);
  if (full) {
    return full;
  }
  const [, m, d] = text.match(/(?:^|\D)(\d{1,2}) ?월 ?(\d{1,2}) ?일/) ?? text.match(/(?:^|[^\d./-])(\d{1,2})[./](\d{1,2})(?![\d./-])/) ?? [];
  return m ? near(month, Number(m), Number(d)) : '';
}
// 급여를 준 날. '지급일: 2026-12-25', '지급일 | 2026-12-25', '12월 24일 지급', '(2026. 2. 13. 지급)'
function paydayIn(texts, known, today) {
  const month = known || today.slice(0, 7); // 몇 월분인지 몰라도 '12/5 지급' 은 오늘에서 가까운 12월 5일이다
  for (const { text, cells, i } of texts) {
    const at = text.search(PAID);
    if (at >= 0 && !/매월|매달/.test(text)) {
      const tail = text.slice(at);
      const day = dayNear(tail, month) || (/\d/.test(tail) ? '' : cells.slice(i + 1, i + 6).map(x => dayNear(spaced(x), month)).find(Boolean) ?? '');
      if (day) {
        return day;
      }
    }
  }
  for (const { text: all } of texts) {
    const text = all.replace(SPAN, ' ').replace(/(?:작성|출력|인쇄|발행|조회|저장|기준)\s?(?:일자|일시|일|날짜)?\s*[:：]?\s*(?:20)?\d\d\s?[.\-/년]\s?\d{1,2}\s?[.\-/월]\s?\d{1,2}\s?일?/g, ' ');
    if (/지급/.test(text) && !/[~∼]|매월|매달/.test(text.slice(text.search(/지급/)))) {
      const day = dayNear(text.slice(text.search(/지급/)), month) || dayNear(text.replace(/귀속[^가-힣]*(?:년[^가-힣]*월분?)?/, ' '), month);
      if (day) {
        return day;
      }
    }
  }
  return '';
}

// '(단위: 천원)' 이라고 적힌 대장은 원까지 알 수 없다
function unitIn(texts) {
  const [, unit] = texts.map(x => flat(x.text).match(/단위[:：]?(천|만|십만|백만)원/)).find(Boolean) ?? [];
  return unit ? { unit: `${unit} 원` } : {};
}

// 달만 적힌 것은 지나온 가장 가까운 달로 본다. today 가 2027-01-05 이면 '12월' 은 2026년이다
export function yearFor(month, today) {
  const [y, m] = today.split('-').map(Number);
  return month > m + 1 ? y - 1 : y;
}
// 급여와 상관없는 날: 입사일, 생년월일. 이름표는 그 칸이나 바로 앞 칸에 있다
const ELSE = /입사|퇴사|퇴직|생년|생일|출생|계약|고용일|채용|갱신|수습|시행|개정|적용|최저|설립|개업/;
const MADE = /작성|출력|인쇄|발행|저장|수정|기준일|조회/;
const nameOf = ({ text, cells, i }) => `${spaced(cells.slice(0, i).filter(x => x !== '' && x !== undefined).pop() ?? '')} ${/^[\d\s.,/:년월일-]+$/.test(text) ? '' : text}`;
const yearIn = x => Number(x.match(/(?:^|\D)(20\d\d)(?!\d)/)?.[1] ?? 0);
const before = (month, day) => Number(day.slice(0, 4)) - (month > Number(day.slice(5, 7)) ? 1 : 0);

// 해를 알 만한 것: 급여를 준 날, 해까지 적힌 다른 글, 파일과 시트의 이름, 대장을 만든 날, 오늘
// isOver: 해를 넘겨 나란히 적은 달들 가운데 마지막 달의 해를 찾는다. 제목에 적힌 지난해는 앞쪽 달의 해다
function yearOf(month, texts, titles, today, like, isOver) {
  const paid = texts.filter(x => /지급|이체|급여\s?일/.test(x.text)).flatMap(x => [x.text, ...x.cells.slice(x.i + 1, x.i + 4)]).map(x => dayIn(x)).find(Boolean);
  if (paid) {
    return before(month, paid);
  }
  const some = texts.filter(x => !ELSE.test(nameOf(x)));
  const own = some.filter(x => !MADE.test(nameOf(x)));
  const full = own.filter(x => !dayIn(x.text)).map(x => yearIn(x.text)).find(Boolean) ?? titles.map(yearIn).find(Boolean);
  if (full) {
    return isOver && full < Number(today.slice(0, 4)) ? full + 1 : full;
  }
  const day = [...own, ...some].map(x => dayIn(x.text)).find(Boolean);
  return day ? before(month, day) : like ? Number(like.slice(0, 4)) : yearFor(month, today);
}
const only = text => Number(text.replace(SPAN, ' ').match(/(?:^|\D)(\d{1,2}) ?월(?!\d)/)?.[1] ?? spanIn(text)?.month ?? 0);

// '11월 | 12월' 로 나란히 적은 대장에서 한쪽의 귀속연월. span: [가장 앞의 달, 가장 뒤의 달]. '11월 | 12월 | 1월' 이면 [11, 1] 이고 11월과 12월은 앞 해다
export function monthNear(month, rows, { sheet = '', file = '', today, like, span: [first, last] = [month, month] }) {
  const texts = rows.flatMap(cells => cells.flatMap((x, i) => pieces(x).map(text => ({ text, cells, i }))));
  const isOver = first > last;
  const year = isOver && like ? Number(like.slice(0, 4)) + (Number(like.slice(5)) * 2 > first + last ? 1 : 0) : yearOf(last, texts, [sheet, file], today, like, isOver);
  return `${isOver && month >= first ? year - 1 : year}-${String(month).padStart(2, '0')}`;
}

// '년도 | 2026 | 월 | 12', '2026 | 년 | 12 | 월' 처럼 칸을 나누어 적은 달
function apart(texts) {
  const isYear = x => /^20\d\d$/.test(spaced(x)); // 해만 적힌 칸이 있는 줄만 본다. '2027년 1월 5일' 은 급여를 준 날이다
  const lines = Array.from(new Set(texts.map(x => x.cells))).filter(cells => cells.some(isYear)).map(cells => cells.filter(x => x !== '' && x !== undefined).map(spaced).join(' '));
  const [, y, m, y2, m2] = lines.map(x => x.match(/(?:^|\D)(20\d\d) ?년도? ?(\d{1,2}) ?월|(?:년도?|연도) ?[:：]? ?(20\d\d) ?월 ?[:：]? ?(\d{1,2})(?!\d)/)).find(Boolean) ?? [];
  return monthIn(`${y ?? y2 ?? ''}-${m ?? m2 ?? ''}`);
}
// 제목이나 파일 이름에 적힌 그달의 마지막 날: '2026-12-31', '급여대장_20261231'
function endOf(text) {
  const day = dayIn(text) || dayIn(text.replace(/(?:^|\D)(20\d\d)(\d\d)(\d\d)(?!\d)/, ' $1-$2-$3'));
  return day && !dayIn(`${day.slice(0, 8)}${Number(day.slice(8)) + 1}`) ? day.slice(0, 7) : '';
}

// 귀속연월. '귀속' 이 적힌 칸을 먼저 보고, 없으면 제목, 시트 이름, 파일 이름에서 찾는다
function monthOf(texts, titles, today, like) {
  const read = x => monthIn(x) || (only(x) >= 1 && only(x) <= 12 ? monthIn(x, yearOf(only(x), texts, titles, today, like)) : '');
  for (const { text, cells, i } of texts) {
    const at = text.search(/귀속/);
    if (at >= 0) {
      const month = read(text.slice(at).replace(/지급.*$/, '')) || cells.slice(i + 1, i + 5).map(x => read(spaced(x))).find(Boolean);
      if (month) {
        return month;
      }
    }
  }
  const bare = texts.map(x => x.text.replace(/\([^)]*(?:지급|~)[^)]*\)/g, ' ').replace(/(?:지급\s?(?:일자|일|예정일)?|작성일?자?|출력일?시?|인쇄)\s*[:：]?\s*(?:20)?[\d.\-/년월일 ]+/g, ' '))
    .filter(x => !/작성|출력|인쇄|입사|퇴사|생년|\d ?월 ?\d{1,2} ?일/.test(x.replace(SPAN, ' ')) && x.length < 60);
  return bare.filter(x => /급여|임금|월급|상여|대장|명세|월분|노임|노무비/.test(x)).map(read).find(Boolean)
    || bare.filter(x => !dayIn(x)).map(read).find(Boolean)
    || bare.filter(x => /~|^\d{4}-\d\d-01$/.test(x)).map(x => read(x.split('~').pop()) || read(x)).find(Boolean) // 일한 기간(끝나는 날의 달), 달만 보이게 한 날짜
    || texts.map(x => spanIn(x.text) && !MADE.test(x.text) ? read(x.text) : '').find(Boolean) // 제목 끝의 괄호 안에 적은 기간
    || apart(texts)
    || titles.map(x => read(/^\d{1,2}$/.test(x) ? `${x}월` : x.replace(/(\D|^)(2[4-9])(0[1-9]|1[0-2])(?!\d)/, '$120$2$3').replace(/_/g, ' '))).find(Boolean)
    || [...bare, ...titles].map(endOf).find(Boolean)
    || '';
}

// rows: 표 위의 줄들, sheet: 시트 이름, file: 파일 이름, names: 사람 이름들(가게 이름이 아니다), like: 같은 시트의 다른 표에서 읽은 달
// 돌려주는 값: { month 'YYYY-MM', payday, firm, sure, clash 시트 이름에 적힌 다른 달, unit '천 원' 처럼 원이 아닌 단위 }
export function factsOf(rows, { sheet = '', file = '', today, names = new Set(), like }) {
  const name = file.replace(/\.[a-z0-9]{1,5}$/i, '');
  const texts = rows.flatMap((cells, r) => cells.flatMap((x, i) => pieces(x).map(text => ({ text, cells, i, top: r < 5 }))));
  const month = monthOf(texts, [sheet, name], today, like);
  const other = monthIn(sheet) || (month && only(sheet) ? monthIn(sheet, Number(month.slice(0, 4))) : '');
  return { month, payday: paydayIn(texts, month, today), ...firmIn(texts, name, names), ...(other && month && other !== month ? { clash: other } : {}), ...unitIn(texts) };
}
