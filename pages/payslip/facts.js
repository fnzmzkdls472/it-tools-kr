// 표 둘레의 글에서 귀속연월, 급여를 준 날, 회사 이름을 찾는다. 짐작이라서 화면에서 고칠 수 있다
import { dayIn, monthIn } from './amount.js';
import { flat, groupOf, labelOf, spaced } from './labels.js';

const FIRM = /^(?:지급자|지급처|원천징수의무자|상호명?|회사명?|업체명?|사업장명?|법인명|기관명|사업체명|업소명|매장명)(?:[:：]|$)/;
// 회사 이름이 아닌 말
const TITLE = /급여|임금|월급|노임|노무비|상여|수당|명세|대장|지급|정산|귀속|현황|내역|파일|시트|sheet|payroll|book|통합|문서|사본|견본|양식|복사본|최종|수정|직원|아르바이트|알바|전체|합계|단위|결재|담당|대표|부장|과장|사장|이사|대리|팀장|점장|실장|page|쪽|페이지|인쇄|출력|작성|설정|적는|쓰는|사용법|도움말|세무|회계|노무|개인별|부서|[:：]/i;
const SHOP = /(?:식당|국밥|김밥|분식|치킨|피자|카페|커피|베이커리|제과|떡집|정육|횟집|갈비|포차|주점|마트|슈퍼|편의점|상회|상사|상점|유통|무역|산업|공업|공업사|기업|건설|인테리어|설비|전기|전자|테크|시스템|디자인|인쇄|기획|물류|운수|농장|농원|식품|출판|정밀|공방|미용실|헤어|네일|뷰티|피부과|의원|병원|치과|한의원|약국|학원|교습소|공부방|유치원|어린이집|체육관|태권도|필라테스|헬스|스튜디오|세탁소|꽃집|서점|문구|철물|주유소|호텔|펜션|모텔|센터|연구소|사무소)$/;
const PAID = /지급\s?(?:일자|일|날짜|예정일|연월일|년월일)|급여\s?일(?!수)|이체\s?일|(?:준|주는|줄|지급한)\s?날/;

// 한 칸에 여러 말을 적은 것을 나눈다. '회사명 : 하늘유통 / 2026년 12월 급여대장 / 지급일 : 2026/12/24'
const pieces = x => typeof x === 'string' ? x.split(/[\r\n]+|\s[/|]\s|\s{2,}(?=(?:지급|귀속|작성|출력|회사|상호|사업장)[가-힣]*\s*[:：\d])/).map(spaced).filter(Boolean) : [];

// 글에서 달과 '급여대장' 같은 말을 뺀 나머지. '별빛상사 2026년 12월 급여대장' → '별빛상사'
function rest(text) {
  return spaced(text)
    .replace(/\.(?:xlsx?|xlsm|csv|txt)$/i, '')
    .replace(/\([^)]*\d[^)]*\)|\[[^\]]*\d[^\]]*\]/g, ' ')
    .replace(/['‘’]?(?:20)?\d\d ?(?:년도?|[.\-/]) ?\d{1,2} ?(?:월분?)?|\d{1,2} ?월분?|['‘’]?(?:20)?\d\d년도?|20\d\d/g, ' ')
    .replace(/(?:급여|임금|월급|상여금?|노임|노무비|인건비|알바비|강사료|사업소득)\s*(?:및\s*(?:상여금?|수당))?\s*(?:지급)?\s*(?:대장|명세서?|내역서?|현황표?|정리표?|정산표?|계산서?|계산표|표|장부|총괄표|관리)?|귀속|지급분?|산출/g, ' ')
    .replace(/(?:근무|근로|출근|출퇴근|근태)\s?(?:시간)?\s?(?:표|부|현황|기록부?|대장|집계표?)/g, ' ')
    .replace(/[()[\]<>「」_\-–—:,.·*~'"]+/g, ' ')
    .replace(/(?:^|\s)(?:알바|아르바이트|직원|정직원|상용직|일용직|프리랜서|개인별|월급제|시급제|정리|계산|파일|대장|현황)(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const unpaged = text => text.replace(/\s*[([]?\s*\d+\s*\/\s*\d+\s*(?:쪽|페이지)?\s*[)\]]?\s*$/, ''); // '하늘산업 (1/3)'
const nameLike = text => text.length > 1 && text.length < 25 && /[가-힣A-Za-z]{2}/.test(text) && !/\d{3}/.test(text) && !TITLE.test(text) && !labelOf(text) && !groupOf(text);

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
  const legal = words.map(x => x.match(/(?:\(주\)|㈜|주식회사|유한회사|\(유\)|농업회사법인|사회적협동조합|협동조합)\s?[가-힣A-Za-z0-9]{2,15}|[가-힣A-Za-z0-9]{2,15}\s?(?:\(주\)|㈜|주식회사|유한회사|협동조합)/)?.[0]).find(x => x && !TITLE.test(x));
  if (legal) {
    return { firm: legal, sure: true };
  }
  const alone = texts.map(x => ({ ...x, text: unpaged(x.text) })).filter(x => x.text.length < 20 && nameLike(x.text) && !names.has(flat(x.text))); // 가게 이름만 적힌 칸
  const shop = alone.find(x => SHOP.test(x.text)) // 가게 이름처럼 끝나는 것
    ?? [...words.filter(x => (/급여|임금|월급|노임|노무비|인건비|알바비|강사료/.test(x) || /\d ?월/.test(x)) && x.length < 60)].map(x => ({ text: rest(x) })).find(x => nameLike(x.text)) // 제목에서 달과 '급여대장' 을 빼고 남은 말
    ?? alone.find(x => x.top && /[가-힣]{2}/.test(x.text))
    ?? [/\d ?월|급여|임금|월급/.test(file) ? { text: rest(file) } : { text: '' }].find(x => nameLike(x.text));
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
  if (full || !month) {
    return full;
  }
  const [, m, d] = text.match(/(?:^|\D)(\d{1,2}) ?월 ?(\d{1,2}) ?일/) ?? text.match(/(?:^|[^\d./-])(\d{1,2})[./](\d{1,2})(?![\d./-])/) ?? [];
  return m ? near(month, Number(m), Number(d)) : '';
}
// 급여를 준 날. '지급일: 2026-12-25', '지급일 | 2026-12-25', '12월 24일 지급', '(2026. 2. 13. 지급)'
function paydayIn(texts, month) {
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
  for (const { text } of texts) {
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
// 해를 알 만한 것: 해까지 적힌 다른 글, 급여를 준 날, 오늘
function yearOf(month, texts, today, like) {
  const paid = texts.filter(x => /지급|이체|급여\s?일/.test(x.text)).flatMap(x => [x.text, ...x.cells.slice(x.i + 1, x.i + 4)]).map(x => dayIn(x)).find(Boolean);
  if (paid) {
    const [y, m] = paid.split('-').map(Number);
    return month > m ? y - 1 : y;
  }
  const full = texts.map(x => x.text.match(/(?:^|\D)(20\d\d)(?!\d)/)?.[1]).find(Boolean);
  return full ? Number(full) : like ? Number(like.slice(0, 4)) : yearFor(month, today);
}
const only = text => Number(text.match(/(?:^|\D)(\d{1,2}) ?월(?!\d)/)?.[1] ?? 0);

// 귀속연월. '귀속' 이 적힌 칸을 먼저 보고, 없으면 제목, 시트 이름, 파일 이름에서 찾는다
function monthOf(texts, titles, today, like) {
  const read = x => monthIn(x) || (only(x) >= 1 && only(x) <= 12 ? monthIn(x, yearOf(only(x), texts, today, like)) : '');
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
    .filter(x => !/작성|출력|인쇄|입사|퇴사|생년|\d ?월 ?\d{1,2} ?일/.test(x) && x.length < 60);
  return bare.filter(x => /급여|임금|월급|상여|대장|명세|월분|노임|노무비/.test(x)).map(read).find(Boolean)
    || bare.filter(x => !dayIn(x)).map(read).find(Boolean)
    || bare.filter(x => /~|^\d{4}-\d\d-01$/.test(x)).map(x => read(x.split('~').pop()) || read(x)).find(Boolean) // 일한 기간(끝나는 날의 달), 달만 보이게 한 날짜
    || titles.map(read).find(Boolean)
    || '';
}

// rows: 표 위의 줄들, sheet: 시트 이름, file: 파일 이름, names: 사람 이름들(가게 이름이 아니다), like: 같은 시트의 다른 표에서 읽은 달
// 돌려주는 값: { month 'YYYY-MM', payday, firm, sure, clash 시트 이름에 적힌 다른 달, unit '천 원' 처럼 원이 아닌 단위 }
export function factsOf(rows, { sheet = '', file = '', today, names = new Set(), like }) {
  const name = file.replace(/\.[a-z0-9]{1,5}$/i, '');
  const texts = rows.flatMap((cells, r) => cells.flatMap((x, i) => pieces(x).map(text => ({ text, cells, i, top: r < 5 }))));
  const month = monthOf(texts, [sheet, name], today, like);
  const other = monthIn(sheet) || (month && only(sheet) ? monthIn(sheet, Number(month.slice(0, 4))) : '');
  return { month, payday: paydayIn(texts, month), ...firmIn(texts, name, names), ...(other && month && other !== month ? { clash: other } : {}), ...unitIn(texts) };
}
