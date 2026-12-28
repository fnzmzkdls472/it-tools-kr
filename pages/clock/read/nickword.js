// 성 없이 적은 이름일 수 있는 말인지, 칸 하나가 무엇인지 가린다. 사람인지는 놓인 자리로 정한다(nick.js)
import { SUFFIX } from '../../mask/words.js';
import { clockIn } from './cell.js';
import { axisDay, dateIn, weekOnly } from './date.js';
import { cellText, glance } from './glance.js';
import { isPlain, memo, nameLike, nameOf } from './names.js';
import { labelOf, wordOf } from './words.js';

const SHAPE = /^(?:[가-힣]{2,4}\d?|[가-힣]{2,3}[A-Z]|[A-Za-z]{2,12}\d?)$/;
const CALLED = /^(?:사장|점장|실장|팀장|부장|과장|대리|매니저|주임|원장|반장|조장|이사|대표|막내|알바|이모|삼촌|언니|오빠|누나)\d?$|^직원\d$/; // 작은 가게에서는 이렇게 부르는 사람이 한 명씩이다
const SHIFTS = /^(?:미들|클로즈|풀타임|파트|파트타임|피크|런치|디너|브레이크|전반|후반|하계|동계|성수기|비수기|추가|보강|대타|지원|선택|명절|방학|day|eve|evening|night|mid|middle|open|close|lunch|dinner|morning|full|part|break|plan|real|work|from|to|am|pm|min|hour|duty|period|jan|feb|mar|apr|june?|july?|aug|sept?|oct|nov|dec|(?:jan|febr)uary|march|april|august|(?:septem|octo|novem|decem)ber|attendance|record|report|time|date|name|total|person)\d?$/i;
// 이름의 자리에 자주 놓이는 다른 말들. 세 글자부터는 토씨나 말끝이 붙은 것도 이름이 아니다
const COMMON = new Set([
  '사업주 근로자 여러 쓰는 월간 일별 주별 월별 개인 개인별 단체 상세 달력 출입 사무 담당 점검 수리 개발 행정 배달 버스 계산 새벽 종일 출역 특강 보통 사용 집계 형식 출력 입력 늦음 일찍 조금 혼자 대신 같이 잠깐 잠시 회의 미팅 병원 은행 약국 마트 시장 택배 정리 준비 출발 도착 시작 종료 교대 인수 인계 연장 잔업 특근 야근',
  '조출 적음 많음 찍음 같은 해제 세트 실패 중복 얼굴 학원 수업 과외 강의 수학 영어 국어 과학 사회 운동 알림 주의 사항 업무 작업 내역 데스크 계산대 앞문 뒷문 목공 형틀 철근 미장 조적 도장 용접 배관 설비 비계 타일 방수 잡부 토공 조경 인부 데이터 복사본 복사 샘플 예제 통계 그래프 합본 개별 이전 수정본 로그 검색 보고 초안',
  '목차 본문 부록 색인 옵션 환경 메뉴 분기 상반기 하반기 지사 창고 부산 대구 광주 대전 울산 분당 판교 수원 로비 옥상 층별 카페 식당 상사 병동 외래 간호 간병 요양 보호 돌봄 아침 중간 재직 입사 전원 각자 책임 고객 거래처 업체 외주 용역 협력 하청 직영 회계 재무 기획 마케팅 연구 보안 주차장 설거지 캐셔 제빵 포스 카운터 입고',
  '출고 재고 피킹 패킹 운송 운전 납품 거래 매출 매입 지출 수입 비용 수량 품목 규격 단위 세금 상여 보너스 유류비 무엇',
].flatMap(x => x.split(' ')));
const ENDED = /^..+(?:[은는을를에의면고요다자]|에서|으로|에게|롭게|까지|부터|마다|보다|하기|내역|정보|일시|보고서|상세|방법|기간|사항|국밥|포차|주점|인력|호프|김밥|반찬|빵집|센터)$/;
export function nickIn(v) {
  const text = typeof v === 'string' && v.length < 20 ? nameOf(v) : '';
  return SHAPE.test(text) && !weekOnly(text) && !SHIFTS.test(text) && !COMMON.has(text) && (CALLED.test(text) || !isPlain(text.replace(/\d$/, ''))) && !(text.length > 2 && (SUFFIX.test(text) || ENDED.test(text))) ? text : '';
}
// 칸 하나가 무엇인가: name 이름, nick 이름일 수 있는 말, day 날짜, label 이름표, time 시각, shift 하루치 근무, '' 빈칸, other 그 밖
const kinds = memo();
const DAYED = /^\D{0,3}\d.*\D(?:[01]?\d|2\d):?[0-5]\d\s*(?:[-~]|부터|에서|\s)\s*(?:(?:익일|다음\s?날|오전|오후|새벽)\s*)*(?:[0-3]?\d):?[0-5]\d(?!\d)|\d\s*시(?!간).*\d\s*시(?!간)/; // '2027.01.20 1651 - 2352' 처럼 한 줄에 날짜와 근무가 다 든 글
const LEAD = /^\s*(?:[^\p{L}\p{N}\s]\s*)*(?:(?:근무\s*)?(?:일자|날짜|일)\s*[:：])?\s*(?=[\d월화수목금토일])/u; // '■ 12월 1일', '일자: 2026-12-01'
const dayOf = v => (weekOnly(v) ? {} : glance(v) === 3 ? null : axisDay(v) ?? (dateIn(v, true)?.m ? dateIn(v, true) : null));
const dayIn = v => dayOf(typeof v === 'string' ? v.replace(LEAD, '') : v);
function lookAt(v) {
  if (!glance(v) || !/[\p{L}\p{N}]/u.test(v)) { // '/' 와 '-' 는 쉬었다는 표시다
    return { kind: '' };
  }
  if (nameLike(v)) {
    return { kind: 'name', name: cellText(v) };
  }
  const nick = nickIn(v);
  if (nick) {
    return { kind: 'nick', name: nick };
  }
  const day = dayIn(v);
  const rest = /\d/.test(day?.rest ?? '') ? day.rest : ''; // '2026-12-01 출근 07:11 퇴근 16:21'
  const found = typeof v === 'string' ? clockIn(rest || v, { loose: true }) : null;
  const times = found ? [...found.spans.flat(), ...found.times].filter(Boolean).map(x => x.t) : [];
  if (typeof v === 'string' && (DAYED.test(v) || (rest && times.length))) {
    return { kind: times.length === 1 ? 'time' : 'shift', times, day: null };
  }
  if (times.length > 1 && (!day || /^\s*\d{1,2}\s*[-~]\s*[1-9]\d?\s*$/.test(v))) { // '9-18' 은 9월 18일일 수도 있어 날짜도 적어 둔다
    return { kind: 'shift', times, day };
  }
  if (['off', 'away', 'late'].includes(wordOf(v))) { // '결근' 은 칸 이름으로도 쓰지만 값일 때가 많다
    return { kind: 'word', isOff: true };
  }
  return day ? { kind: 'day', day } : labelOf(v) ? { kind: 'label', role: labelOf(v).role } : { kind: times.length ? 'time' : wordOf(v) ? 'word' : 'other', times };
}
export function look(v) {
  let found = kinds.get(v);
  if (!found) {
    found = lookAt(v);
    kinds.size > 50000 && kinds.clear();
    kinds.set(v, found);
  }
  return found;
}
export const isWho = x => x?.kind === 'nick' || x?.kind === 'name';
export const isTime = x => x?.kind === 'time' || x?.kind === 'shift';
export const isIn = x => x?.kind === 'label' && ['in', 'start'].includes(x.role);
export const isWork = x => isIn(x) || (x?.kind === 'label' && ['range', 'told'].includes(x.role)); // '출퇴근', '근무시간'
export const isDated = x => x?.kind === 'day' || (x?.kind === 'label' && ['date', 'dom', 'week'].includes(x.role)); // '일', '요일', '날짜'

const BREAKS = /[\s_\-·|/,.:：()[\]【】<>「」]+/;
// 제목 한 줄에서 이름일 수 있는 말들. 알리는 글이면 없다
export function wordsIn(text) {
  const said = text.replace(/([출퇴]근|[입퇴]실)\s?(?:합니다|했습니다|했어요|해요)/g, '$1');
  const all = /(?:니다|세요|시오|어요|아요|해요)(?![가-힣])/.test(said) ? [] : said.split(BREAKS).filter(Boolean);
  return [...new Set(all.map(look).filter(isWho).map(x => x.name))];
}
