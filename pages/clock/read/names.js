// 이름표 없이 놓인 글(제목, 시트 이름, 옆으로 놓인 머리)이 사람 이름인지 가린다
import { PLAIN, SURNAMES, TITLE, personLike } from '../../mask/words.js';
import { spaced } from '../../payslip/labels.js';
import { isSum } from './total.js';
import { LABELS, bandOf, callBy, labelOf, wordOf } from './words.js';

const JOB = new Set('정문 후문 동문 서문 남문 북문 중문 현관 지하 공장 지문 안면 홍채 정맥 손바닥 육안 모바일 성공 공동 원격 이동 전산 지정 위생 기숙사 연구소 국내 문서 선임 선발 신관 구관 남관 서관 신축 공사장 공단 구내 하역장 하차장 선별장 강남 강북 강서 강동 서초 송파 마포 용산 성북 노원 도봉 은평 구로 금천 성수 신촌 홍대 이태원 명동 인천 성남 안양 안산 고양 용인 김포 하남 구리 여주 이천 안성 오산 천안 전주 김해 제주 서울 노무 기계 방재 조달 공정 공무 공사 하우스 반도체 조립 선별 지게차 하역 노선 차고지 방송 도서관 문서고 고문 민원 선택 지불 경리 총무 인사 영업 생산 관리 구매 품질 물류 배송 주방 서빙 홀서빙 매니저 조리 세척 청소 경비 안내 상담 접수 원장 강사 기사 사원 주임 대리 과장 차장 부장 점장 실장 팀장 반장 조장 이사 대표 신입 수습 정직원 계약직 일용직 단기 장기 하차 상차 분류 포장 검수 배차 조명 음향 전기 용접 목수 미장 도장 방수 철근 비계 조공 기공 설정 이력 이체 신고 신청 조회 조건 조직 조직도 지급 지침 정산 정보 기준 명부 목록 문의 방침 변경 노트 공지 배치 배정 전표 현장 현금 주문 주소 연간 연락처 도표 도움말 고정 심사 안전 오류 원본 예시 유의 임시 장비 전달 전송 제목 주차 지점 차트 차량 최종 추가 표지 하루 한달 최소값 최대값 허가 홍보 도착지 목적지 방문지 백업 사본'.split(' '));
const NOTNAME = /(?:기간|근무|출근|퇴근|휴무|휴게|기록|시간|시각|날짜|[은는한난쉰쓴]날|합계|소계|명단|현황|요일|표$|부$|일지$|팀$|점$|조$|반$|과$|실$|층$|명$|월$|시트|sheet|양식|서식|전체|요약|직원|사원|급여|계약|안내|참고|설명|주간|야간|오전|오후|마감|오픈|평일|주말|휴일|기본|수당|공제|보험|금액|번호|구분|상태|사유|비고|[조중석간야]식|식대|[무급역휴]비$|(?:지급|마감|기준|정산|신청|조회|변경|공휴|제출|시작|종료|등록|확인|발급|예정|만료|입사|퇴사|기념|임시)일$)/i;
const MONEY = /[급세비금액]$/; // '신단비' 는 이름이고 '교통비' 는 아니다. 돈의 말은 PLAIN 이 거른다
const TWIN = /^(?:남궁|황보|제갈|사공|선우|서문|독고|동방|망절|어금)/; // 두 글자 성
const FAR = /^[A-Z][A-Z'.-]+(?: [A-Z][A-Z'.-]*){1,5}$|^[A-Z][a-z'.-]+(?: [A-Z][a-z'.-]*){1,5}$/;
const RANK = '사원|주임|대리|과장|차장|부장|이사|실장|팀장|점장|반장|조장|소장|원장|매니저|선생|쌤|강사|기사';
const GROUP = /^[가-힣A-Za-z\d]{0,9}(?:팀|부|과|점|반|실|층|홀)$/;
// 이름인지 아닌지에 따라 달라지는 기억들. 놓인 자리로 배운 이름(nick.js)이 바뀌면 모두 지운다
const memos = [];
export function memo() {
  const map = new Map();
  memos.push(map);
  return map;
}
const learned = new Set();
export function learn(names = []) {
  learned.clear();
  names.forEach(x => learned.add(x));
  callBy(learned);
  memos.forEach(x => x.clear());
}
// 이름표나 근무의 말이라 사람을 가리킬 수 없는 말인가
export const isPlain = x => JOB.has(x) || LABELS.has(x.toLowerCase()) || NOTNAME.test(x) || GROUP.test(x) || isSum(x) || Boolean(wordOf(x) || labelOf(x) || bandOf(x).group || bandOf(x).nth);
const seemed = memo();
// 이름처럼 생겼는가. 이름표 없이 놓인 글(제목, 시트 이름, 옆으로 놓인 머리)에만 쓴다
export function nameLike(given) {
  if (!given) {
    return false;
  }
  let found = seemed.get(given);
  if (found === undefined) {
    found = isOne(given) || (typeof given === 'string' && given.length < 40 && Boolean(partsOf(given)?.sure));
    seemed.size > 50000 && seemed.clear();
    seemed.set(given, found);
  }
  return found;
}
function isOne(given) {
  const text = nameOf(given);
  if (learned.has(text.replace(/ /g, ''))) {
    return true;
  }
  const x = text.replace(/ /g, '').replace(/^([가-힣]+)[A-Z\d]$/, '$1');
  if (/^[가-힣]+$/.test(x)) {
    return (x.length === 4 ? TWIN.test(x) : x.length > 1 && x.length < 4) && SURNAMES.includes(x[0]) && !JOB.has(x) && !PLAIN.has(x) && !LABELS.has(x) && !NOTNAME.test(x) && !wordOf(x) && !isSum(x) && (x.length === 3 ? personLike(x) : !MONEY.test(x));
  }
  return FAR.test(text) && !LABELS.has(x.toLowerCase());
}
// '권별님' 의 '님' 은 이름일 수 있어 그대로 둔다. 이름 칸의 글에서 이름만: '김보기(101)', '1. 김보기', '김 보기 님', '김보기 사원'
const TIGHT = new RegExp(`^([가-힣]{2,4})(?:${RANK})$`); // '김보기과장'
export function nameOf(given) {
  const whole = spaced(given).replace(/^(?:\d{1,3}\s*[.)-]|[[(][A-Za-z]{0,3}-?\d+[)\]])\s*(?=\D)/, '').replace(/^[■□◆◇●○▶▷◈☞★☆♥♡▲△▼▽◎✔✓*·\-[(<【]+\s*|\s*[\])>】*:]+$/g, '').replace(/\s*[(（[].*$/, '');
  const text = (/^[가-힣] ?[가-힣]님$/.test(whole) ? whole : whole.replace(TITLE, '')).replace(/\s+(?:알바|직원|정직원|조장|반장|주방|홀)$/, '').trim();
  const [, tight] = text.match(TIGHT) ?? [];
  if (tight && learned.has(tight)) {
    return tight;
  }
  if (tight && SURNAMES.includes(tight[0]) && (tight.length === 4 ? TWIN.test(tight) : tight.length === 2 || personLike(tight))) {
    return tight;
  }
  const [first, ...rest] = text.split(' ');
  const given2 = rest.join('');
  return rest.length && /^[가-힣]{1,3}$/.test(given2) && ((first.length === 1 && SURNAMES.includes(first)) || (first.length === 2 && TWIN.test(first))) ? first + given2 : text;
}

// 이름 곁에 번호나 부서를 함께 적은 칸: '김보기⏎1001', '3 김보기', '홀 / 김보기', '[홀] TRAN THI HANEUL', '사번:1001 김보기'. 이름이 하나뿐일 때만 가른다.
// sure 는 이름 곁의 것이 모두 아는 말일 때, used 는 이름과 번호와 부서로 쓴 조각들
const NUMBER = /^(?:no\.?|#)?([a-z]{0,3}[-_]?\d{1,10})$/i;
const RANKS = new RegExp(`^(?:${RANK}|직원|정직원|알바)$`);
export const isRank = x => RANKS.test(x);
const ODD = /^(?:[A-Za-z\d]|외|및|대신|대타)$|\d{1,2}[월일]$/;
const joined = (all, a, b) => ([a, b].some(x => JOB.has(x) || GROUP.test(x)) && [a, b].some(isOne) ? `${a} / ${b}` : all);
export function partsOf(given) {
  const text = given.replace(/^([가-힣A-Za-z\d]{1,9})\s*[-_]\s*([가-힣A-Za-z\d]{1,9})$/, joined).replace(/^\d{1,3}\s*[.)]\s*/, '').replace(/^([가-힣]{2,4})\s*[-_]?\s*(?=[A-Za-z]{0,3}-?\d{2,10}$)/, '$1 ').replace(/([A-Z]{3})[-_](?=[A-Za-z]{0,3}-?\d{2,10}$)/, '$1 ').replace(/^([A-Za-z]{0,3}-?\d{2,10})\s*[-_]?\s*(?=[가-힣]{2,4}$)/, '$1 ');
  const all = text.split(/[\s/|·,:;[\](){}（）]+/).filter(x => /[\dA-Za-z가-힣]/.test(x));
  const [parts, ranks] = [all.filter(x => x.length === 1 || learned.has(x) || !LABELS.has(x.toLowerCase())), all.filter(x => RANKS.test(x))];
  const [ids, rest] = [parts.filter(x => NUMBER.test(x)), parts.filter(x => !NUMBER.test(x))];
  const [, id = ''] = ids.length === 1 ? ids[0].match(NUMBER) : [];
  if (!rest.length || ids.length > 1 || (id.length === 1 && ids[0] !== parts[0] && !given.includes('\n'))) { // '김보기 2' 의 2 는 이름을 가르는 말이다
    return null;
  }
  const isGroup = x => (JOB.has(x) || GROUP.test(x)) && !RANKS.test(x);
  const lone = nameOf(rest.join(' '));
  if (isOne(lone)) { // '김 보기⏎1001', '김보기 사원 / 홀'
    return parts.length + Number(text !== given) > 1 ? { name: lone, id, dept: rest.find(isGroup) ?? '', sure: true, used: [...parts, ...ranks] } : null;
  }
  const far = rest.filter(x => /^[A-Z][A-Za-z'.-]+$/.test(x));
  const [full, half] = [rest.filter(x => x.length > 2 && isOne(x)), rest.filter(x => isOne(x) && rest.every(y => y === x || JOB.has(y) || GROUP.test(y)))];
  const list = !full.length && far.length > 1 && FAR.test(far.join(' ')) ? far : full.length ? full : half; // '김보기(KIM BOGI)' 는 김보기다
  const others = rest.filter(x => !list.includes(x));
  if (!list.length || (list !== far && list.length > 1) || others.some(x => ODD.test(x))) {
    return null;
  }
  const known = others.filter(x => isGroup(x) || RANKS.test(x));
  return { name: nameOf(list.join(' ')), id, dept: others.find(isGroup) ?? '', sure: known.length === others.length, used: [...ids, ...list, ...known, ...ranks] };
}
