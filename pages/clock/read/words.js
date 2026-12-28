// 출퇴근 기록에 나오는 낱말들. 칸 이름과 칸 안의 말을 알아본다. 시각과 날짜는 모른다
import { flat, spaced } from '../../payslip/labels.js';
import { abbrOf } from './abbr.js';
import { phraseOf } from './phrase.js';

export const map = lists => new Map(Object.entries(lists).flatMap(([role, text]) => text.trim().split(/\s+/).map(x => [x, role])));

// ---- 칸 이름. 빈칸을 없애고 소문자로 바꾼 말이 통째로 같을 때만 맞다고 본다('근무자수', '출근시간합계' 를 거르려고)
export const LABELS = map({
  date: `날짜 근무일자 일자 근무일 발생일자 발생일 근무날짜 근로날짜 출근일자 출근날짜 출근일 출석날짜 출석일 근태일자 초과근무일자 출입일자 출입일 인증일자 시작일 근로일 근로일자 작업일 작업일자 작업날짜
    출역일 출역일자 처리일자 기준일 기준일자 일한날 일한날짜 나온날 근무한날 월일 월/일 월.일 일/요일 날 년월일 연월일 타각일자 태그일자 체크일자 인증일 타각일 태그일 체크일 근태일 출퇴근일 출퇴근일자 출퇴근날짜 출입날짜 찍은날 찍힌날 일자/요일 날짜/요일 날짜요일 일자요일 날짜/이름 날짜\\이름 날짜/성명 일자/이름 일자/성명 일자\\성명 영업일 영업일자 기록일 기록일자 등록일자 근무한날짜 근무요일 출퇴근일 출퇴근일자 출퇴근날짜 date workdate punchdate ymd dt_duty e_date dt work_date`,
  year: '년 연 년도 연도 해 year',
  mon: '월 month',
  dom: '일 day',
  week: '요일 weekday dayofweek week',
  dateout: '퇴근일자 퇴근일 퇴근날짜 종료일 종료일자 enddate',
  in: `출근 출근시간 출근시각 출근일시 출근타각 출근등록 출근체크 출근기록 출근태그 출근체크시간 출근체크시각 출근타각시간 출근한시간 출근한시각 최초출근 최초출근시간 첫출근 출근(in) 온시간 온시각 온때 투입 투입시간 투입시각 투입일시 들어온시간 들어온시각 들어온때 나온시간 나온시각
    입실 입실시간 입실시각 입장 입장시간 도착 도착시간 등원 등원시간 출석 출석시간 출석시각 시업 시업시간 시업시각 in intime in_time timein time_in checkin check-in clockin clock-in c/in on tm_re_start 출 입문 상번 出勤 出社 入 入室 入場 signin sign-in login log-in 로그인 arrival arrive`,
  out: `퇴근 퇴근시간 퇴근시각 퇴근일시 퇴근타각 퇴근등록 퇴근체크 퇴근기록 퇴근태그 퇴근체크시간 퇴근체크시각 퇴근타각시간 퇴근한시간 퇴근한시각 최종퇴근 최종퇴근시간 마지막퇴근 퇴근(out) 간시간 간시각 간때 철수 철수시간 철수시각 철수일시 나간시간 나간시각 나간때
    퇴실 퇴실시간 퇴실시각 퇴장 퇴장시간 하원 하원시간 귀가 귀가시간 종업 종업시간 종업시각 out outtime out_time timeout time_out checkout check-out clockout clock-out c/out off tm_re_close 퇴 출문 하번 退勤 退社 出 退室 退場 signout sign-out logout log-out 로그아웃 departure depart`,
  start: '시작 시작시간 시작시각 시작일시 근무시작 근무시작시간 근무시작시각 업무시작 업무시작시간 작업시작 작업시작시간 작업시작시각 일시작 일시작시간 start starttime start_time from 부터 on-duty onduty 개시 개시시간 개시시각 업무개시 착수',
  stop: '종료 종료시간 종료시각 종료일시 끝 끝시간 끝시각 끝난시간 끝난시각 마침 마친시간 마친시각 마감시간 근무종료 근무종료시간 근무종료시각 근무끝 업무종료 업무종료시간 작업종료 작업종료시간 작업종료시각 일끝 일마침 end endtime end_time to 까지 finish off-duty offduty',
  range: '출퇴근 출퇴근시간 출퇴근시각 출근~퇴근 출근-퇴근 출근/퇴근 출퇴근기록 출근퇴근 출·퇴근 출.퇴근 출/퇴근 출/퇴근시간 근무시각 근무시간대 일한시각 일한때 시작~종료 시작-종료 시작~끝 시간대 근무기록 출퇴근시간대',
  at: '일시 출입일시 발생일시 인증일시 이벤트일시 출퇴근일시 타각일시 체크일시 태그일시 근태일시 타임스탬프 datetime date/time punchtime timestamp checktime 날짜시간 날짜시각 날짜/시간 날짜및시간 날짜와시간 날짜와시각 찍은일시 기록일시 등록일시',
  time: '발생시각 시각 시간 발생시간 출입시간 출입시각 인증시간 인증시각 타각시간 타각시각 체크시간 체크시각 태그시간 태그시각 찍은시간 찍은시각 찍힌시각 찍힌시간 기록시간 기록시각 이벤트시간 이벤트시각 time e_time punch',
  mode: '모드 구분 상태 출입구분 근태구분 근태유형 인증모드 근태모드 출퇴근구분 출/퇴근구분 출퇴구분 출입상태 출퇴근상태 방향 타각구분 인증구분 기록구분 이벤트 이벤트명 이벤트구분 종류 유형 동작 항목 내역 in/out inout i/o status punchtype punchstate type mode state direction e_mode 키 기능키 근태키',
  name: `이름/날짜 이름\\날짜 성명/날짜 이름/일자 성명/일자 성명\\일자 이름 성명 성함 사용자 회원 회원명 사원명 직원명 근로자명 user 근무자 근무자명 직원이름 사원이름 근로자성명 근로자이름 근무자이름 근무자성명 직원성명 사원성명 사용자명 사용자이름 인력명 담당자 직원 사원 근로자 작업자 작업자명 알바명 알바 알바이름 강사 강사명 기사 기사명 누가 일한사람 사람
    name employee employeename username staff nm nm_person e_name emp_nm emp_name worker`,
  id: '사원번호 사번 cardno card_no 사용자id 사용자번호 직원번호 직원id 사원코드 직원코드 개인번호 개인식별번호 고유사번 고유식별번호 근태사번 교번 직번 등록번호 지문번호 카드id id userid user_id empid emp_id empno emp_no employeeid employeecode no_person e_id enno 회원번호 출입번호 사원no 사원id',
  no: 'no no. 순번 연번 번호 # 순서 seq 일련번호 줄번호 idx',
  dept: '부서 부서명 소속 소속부서 조직 조직명 팀 팀명 파트 파트명 사업장 사업장명 업장 업장명 등록사업장 현장 현장명 센터 센터명 근무지 근무지명 근무공장 근무장소 회사명 회사 지점 지점명 매장 매장명 점포 점포명 가게 부문 본부 라인 반 dept department dept. nm_dept team site',
  rank: '직급 직위 직책 직함 직종 직무 직군 담당업무 업무 하는일 포지션 position title 고용형태 계약형태 직원구분 사원구분 재직구분 고용구분',
  break: '휴게시간 휴게 휴게분 휴게시각 휴식 휴식시간 휴식분 쉬는시간 쉰시간 쉰분 쉰때 쉬는때 브레이크 브레이크타임 break타임 휴게타임 쉼 점심 저녁식사 점심식사 점심시간 점심휴게 저녁시간 저녁휴게 식사시간 식사 중식시간 중식 석식시간 새참 새참시간 휴게자동 휴게수동 휴게수동분 휴게자동분 휴게시간합계 총휴게 총휴게시간 휴게계 휴게합계 휴게공제 공제휴게 break breaktime breakmin lunch rest resttime',
  restin: '휴게시작 휴식시작 휴게시작시간 휴게시작시각 휴식시작시간 휴식시작시각 휴게시작일시 쉬기시작 쉰시작 점심시작 breakstart breakin 휴게in',
  restout: '휴게종료 휴식종료 휴게종료시간 휴게종료시각 휴식종료시간 휴식종료시각 휴게종료일시 휴게끝 휴식끝 쉬기끝 쉬기종료 쉰끝 점심종료 점심끝 breakend breakout 휴게out',
  away: '외출 외출시각 외출시작 외출시작시간 외출시작시각 외출나감 외출일시 나감',
  back: '복귀 복귀시간 복귀시각 외출종료 외출종료시간 외출종료시각 외출복귀 외출복귀시간 복귀일시 귀사 귀사시간 귀사시각 돌아옴 돌아온시간 돌아온시각',
  gone: '외출시간 외출분 외출시간합계 총외출 총외출시간 외출합계 자리비움 이석시간',
  next: '익일 다음날 익일퇴근 다음날퇴근 익일여부 다음날여부 익일표시 다음날표시 익일구분 nextday +1 익',
  prev: '전일 전날 전일출근 전날출근 전일여부',
  told: `근무시간 총근무시간 실근무시간 실제근무시간 실근로 실근무 총시간 인정시간 근로시간 총근로시간 실근로시간 체류시간 총근무 일한시간 일한시간합계 일한시수 근무시수 시수 근로시간수 근무시간수 근무시간계 근무시간합계 총체류시간 작업시간 총작업시간 실작업시간 합계시간 시간계 시간합계
    하루시간 실시간 순근무시간 순근로시간 인정근무시간 worktime workhours workinghours hours total totalhours duration`,
  sum: `기본 정상 정상근무시간 기본근무시간 기본근무 기본시간 소정근로 소정시간 소정근로시간 정상시간 정상근무 정상근로 연장 연장근무시간 연장근로 연장시간 연장근무 연장근로시간 초과근무시간 초과시간 초과근무 초과근로 야근시간 야근 잔업 잔업시간 조출 조기출근시간 조출시간 법내연장 특별연장
    조식연장 중식연장 야식연장 기타연장 시간외 시간외근무 야간 심야 야간근무시간 야간근무 야간근로 야간근로시간 야간시간 심야시간 휴일 특근 특근시간 휴일근무시간 휴일근무 휴일연장 휴일야근 휴일초과 휴일야간 휴일근로 휴일근로시간 휴일시간 지각 지각시간 지각횟수 지각분 조퇴 조퇴시간 조기퇴근
    조퇴횟수 조퇴분 일찍퇴근 공제시간 결근 결근일수 결근시간 공수 근무일수 출근일수 근로일수 총근무일수 일수 총일수 연차일수 휴가일수 외출횟수 외출여부 외출회수 퇴근누락 출근누락 기록없음 태그누락 미기록 이력없음 누계 월계 합계 소계 총계 계 합 총합 평균 ot overtime latetime late leaveearly early absence absent ndays weekend ndays_ot weekend_ot holiday_ot normal realtime 주휴시간 주휴 만근 가산시간 출근수 인원`,
  word: `비고 메모 사유 적요 근무노트 근무내용 근태내역 근태사유 휴무사유 지각사유 조퇴사유 조기퇴근사유 연장근무사유 특이사항 참고 참고사항 내용 코멘트 근태 근태코드 출석상태 현재상태 출근상태 퇴근상태 출근판정 퇴근판정 판정 휴가 휴가명 휴가구분 휴가종류 휴일여부 공휴일 휴일구분 근태결과 근태상태 근무상태
    출결 출결상태 출석 결과 평가 확인 note notes memo remark remarks comment 휴무 연차 반차 tm_state huil 맡은일 작업내용 업무내용 한일 기타`,
  shift: '근무형태 근무구분 근무조 근무조구분 근무타임 근무타입 근무스케줄 근무일명칭 근무유형 근무코드 근무명 근무직구분 교대 교대조 조 시프트 스케줄 교대근무 근무일정 근무시간표 맡은때 타임 근무때 때 shift schedule timetable 근무 근무계획 근무패턴 일정',
  result: '인증결과 처리결과 인증상태 성공여부 인증여부 verifyresult',
  private: '입사일 입사일자 입사년월일 입사날짜 퇴사일 퇴사일자 퇴사날짜 계약일 계약시작일 계약종료일 계약기간 수습종료일 갱신일 주민등록번호 주민번호 생년월일 생일 성별 전화번호 전화 휴대폰 휴대전화 핸드폰 휴대폰뒷자리 연락처 계좌번호 계좌 입금계좌번호 입금계좌 입금은행 은행 은행명 예금주 주소 이메일 메일 email 출근ip 퇴근ip ip ip주소 여권번호 외국인등록번호 사진 birthday birth phone mobile tel 비상연락처 가족연락처',
  pay: '시급 일급여 급여 금액 단가 일급 일당 월급 지급액 수당 연장수당 야간수당 휴일수당 주휴수당 급여액 임금 노임 공제 공제액 차인지급액 실수령액 식대 교통비 식비 pay wage amount',
  skip: `부서코드 소속코드 지점코드 조직코드 단말기id 단말기 단말기명 단말기번호 단말 기기 기기명 기기번호 장치 장치명 출입문 출입문명 문 리더기 리더기명 인증 인증방식 인증방법 인증수단 결과코드 위치 gps 결재 서명 확인서명 사인 싸인 본인확인 점장확인 관리자확인 승인 승인자 승인상태 승인여부 등록자 수정자 작성자 device deviceid machine
    location verify verifycode workcode gmno tmno 날씨 층 게이트 채널 이벤트코드 근무지좌표 출근위치 퇴근위치 출근장소 퇴근장소 출근지 퇴근지 차이 시간차 시간차이 오차 편차 과부족 초과부족 증감 차감 url 링크 첨부 카드 카드명 카드구분 등록방식 체크방법 방법`,
});

// 앞이나 뒤에 붙는 갈래. 출근과 퇴근이 여러 쌍일 때 어느 쌍인지를 말한다
const GROUPS = [
  ['plan', '예정|계획|근무일정|근무계획|일정|편성|기준|소정|스케줄|시프트|정해진|정규|약정|계약|예상|지정|배정|근무표|표준|정시'],
  ['fixed', '정정(?!전)후?|수정(?!전)후?|변경(?!전)후?|보정|고친'],
  ['set', '인정|확정|승인|적용|조정|반영'],
  ['real', '실제|실|단말|단말기|타각|체크|태그|기록|찍힌|지문|카드|인식|본인|원본|원래|당초|원(?=출근|퇴근)|실적|수정전|정정전|변경전'],
];
const [HEADS, TAILS, ENDS] = [text => new RegExp(`^(?:${text})[_\\-./]?(?=.)`), text => new RegExp(`^(?:${text})(?:시간|시각|기록|값)?$`), text => new RegExp(`(?:${text})(시간|시각|일시)?$`)].map(make => GROUPS.map(([name, text]) => [name, make(text)]));
const groupOf = text => TAILS.find(([, shape]) => shape.test(text))?.[0] ?? '';

// 몇째 쌍인가: '출근1', '1차출근', '둘째 출근', '저녁 출근'
const NTH = { 첫째: 1, 첫번째: 1, 첫: 1, 둘째: 2, 두번째: 2, 셋째: 3, 세번째: 3, 넷째: 4, 네번째: 4, 다섯째: 5, 다섯번째: 5, 여섯째: 6, 여섯번째: 6, 오전: 1, 점심: 1, 주간: 1, 낮: 1, 오후: 2, 저녁: 2, 야간: 2, 밤: 2, first: 1, second: 2, third: 3 };
const NTH_HEAD = new RegExp(`^(?:(\\d)(?:차|회|부|번째|타임|회차|교시|번|st|nd|rd|th)?|(${Object.keys(NTH).sort((a, b) => b.length - a.length).join('|')}))[_\\-.]?(?=.)`);
const NTH_TAIL = /[_\-.]?(\d)(?:차|회|부|번째|회차|st|nd|rd|th)?$/;
const NTH_INSIDE = /^([가-힣a-z]+)[_\-.]?(\d)(?:차|회|부|번째)?[_\-.]?([가-힣a-z]+)$/; // '휴게1시작'
function nthOf(text) {
  const [, n, word] = text.match(/^(?:제?(\d)(?:차|회|부|번째|타임|회차|교시|구간|시간대|st|nd|rd|th)?|((?:첫|둘|셋|넷|다섯|여섯)째|(?:첫|두|세|네|다섯|여섯)번째|오전|오후|점심|저녁|주간|야간|낮|밤|first|second|third)(?:시간대|타임|조|근무|부|timezone)?)$/) ?? [];
  return n ? Number(n) : NTH[word] ?? 0;
}
const UNITS = [['min', /^(?:분|min|m|분단위|단위:?분|mm)$/], ['hour', /^(?:시간|h|hr|hrs|hour|시간단위|단위:?시간|시|시수)$/], ['clock', /^(?:시간:분|시:분|h+:?m+(?::?ss)?|시분)$/], ['count', /^(?:회|건|번|횟수|명|개)$/], ['day', /^(?:일|day|일수)$/], ['won', /^(?:원|₩|천원)$/]];
// 이름표 줄 아래에 단위만 적은 줄: '시 | 분', '(분)'
export const unitIn = given => (typeof given === 'string' && given.length < 9 ? UNITS.find(([, shape]) => shape.test(flat(given).toLowerCase().replace(/^[([]|[)\]]$/g, '')))?.[0] ?? '' : '');
const PAIRED = new Set(['in', 'out', 'start', 'stop', 'restin', 'restout', 'away', 'back', 'break', 'range', 'date', 'gone', 'time']);
const EDGES = new Set(['in', 'out', 'start', 'stop', 'restin', 'restout', 'away', 'back']);

// '연장 출근 | 연장 퇴근', '잔업 시작', 'OT In' 은 그날의 근무에 덧붙는 시각이다. 여느 쌍과 섞이지 않게 여덟째부터 센다
const [MORE, USUAL] = [/^(?:연장|잔업|추가|시간외|초과|특근|야근|조출|휴일|주말|공휴일|ot|o\/t|overtime|extra)(?:근무|근로)?(?:시간|시각)?[_\-./(\[]?/, /^(?:정상|평일|본|기본)(?:근무|근로)?[_\-./(\[]?/];
const FIRST_MORE = 8;
export const isMore = x => x.nth >= FIRST_MORE;
function readMore(x) {
  const shape = [MORE, USUAL].find(one => one.test(x));
  const label = shape && labelOf(x.replace(shape, '').replace(/[)\]]$/, ''));
  const side = label && !label.group && { in: 'in', start: 'in', out: 'out', stop: 'out' }[label.role];
  return side ? { ...label, role: shape === MORE ? side : { in: 'start', out: 'stop' }[side], nth: shape === MORE ? FIRST_MORE + Math.max(0, label.nth - 1) : label.nth } : null;
}

const RESTS = { start: 'restin', in: 'restin', stop: 'restout', out: 'restout' };
const kept = new Map();
const called = new Set(); // 이 파일에서 사람을 부르는 말로 쓴 것('알바', '직원1')은 칸 이름이 아니다
export function callBy(names) {
  called.clear();
  names.forEach(x => called.add(x));
}
// 칸 이름 하나를 본다. { role, group, nth, unit, text } 또는 null
export function labelOf(given) {
  if (typeof given !== 'string' || given.length > 40 || !given || called.has(given.trim()) || /\d{3}/.test(given)) {
    return null;
  }
  let found = kept.get(given);
  if (found === undefined) {
    found = readLabel(given);
    kept.size > 50000 && kept.clear();
    kept.set(given, found);
  }
  return found;
}
function readLabel(given) {
  const text = spaced(given);
  let x = flat(text).toLowerCase().replace(/^[*※▶▷■□◆◇●○•·\-[]+|\](?=$)/g, '').replace(/\[?(?:필수|선택)\]?$/, '').replace(/[:*?]+$/, '').replace(/^\d{1,2}[.)](?=\D)/, '');
  if (!x || /^\d+(?:시간)?$/.test(x)) { // '1시간' 은 이름표가 아니라 길이다
    return null;
  }
  x = x.replace(/^(?:몇시에?|몇시쯤|언제)(?=.)/, ''); // '몇 시 출근'
  const more = LABELS.has(x) ? null : readMore(x);
  if (more) {
    return { ...more, text };
  }
  let [group, unit, nth, ahead, side] = ['', '', 0, 0, ''];
  const [, front, half] = x.match(/^(.{2,})(시|분)$/) ?? []; // '출근 시 | 출근 분' 으로 나눈 칸
  if (EDGES.has(LABELS.get(front))) {
    unit = half === '시' ? 'hour' : 'min';
    x = front;
  }
  const near = x.match(/^(전일자?|전날|어제|금일자?|당일자?|오늘)[_\-./]?(?=(?:출근|퇴근)(?:$|시|타|체|기|\())/); // '전일퇴근 | 금일출근'
  if (near && !(LABELS.get(x) === 'prev')) {
    x = x.slice(near[0].length);
    ahead = /^[전어]/.test(near[1]) ? -1 : 0;
  }
  x = x.replace(/^(?:입?출입|입출)(?:시간|시각)?[(_-](입|출)\)?$/, (all, way) => (way === '입' ? 'in' : 'out')); // '출입(입)'
  if (!LABELS.has(x)) {
    x = x.replace(/[([]([^)\]]*)[)\]]/g, (_, inside) => { // '휴게시간(분)', '(계획)출근', '출근(1)'
      unit ||= UNITS.find(([, shape]) => shape.test(inside))?.[0] ?? '';
      group ||= groupOf(inside);
      nth ||= nthOf(inside);
      side ||= EDGES.has(LABELS.get(inside)) ? LABELS.get(inside) : '';
      return '';
    });
  }
  const seek = (word) => {
    if (LABELS.has(word)) {
      return LABELS.get(word);
    }
    if (/^[a-z]+_[a-z_]+$/.test(word) && seek(word.replaceAll('_', ''))) { // 'check_in'
      return seek(word.replaceAll('_', ''));
    }
    const [name, shape] = HEADS.find(([, one]) => one.test(word) && word.replace(one, '')) ?? [];
    const rest = name && word.replace(shape, '');
    if (rest && PAIRED.has(LABELS.get(rest.replace(NTH_TAIL, '')))) {
      group ||= name;
      nth ||= Number(rest.match(NTH_TAIL)?.[1] ?? 0);
      return LABELS.get(rest.replace(NTH_TAIL, ''));
    }
    const [, tail] = word.match(NTH_TAIL) ?? [];
    if (tail && PAIRED.has(LABELS.get(word.replace(NTH_TAIL, '')))) {
      nth ||= Number(tail);
      return LABELS.get(word.replace(NTH_TAIL, ''));
    }
    const [last, end] = ENDS.find(([, one]) => PAIRED.has(LABELS.get(word.replace(one, '$1'))) || PAIRED.has(LABELS.get(word.replace(one, '')))) ?? []; // '출근예정', '퇴근시각정정'
    if (last && !end.test(word.slice(0, 2))) {
      group ||= last;
      return LABELS.get(word.replace(end, '$1')) ?? LABELS.get(word.replace(end, ''));
    }
    const head = word.match(NTH_HEAD);
    const after = head && word.slice(head[0].length);
    if (after && PAIRED.has(LABELS.get(after)) && !(head[2] === '첫' && ['time', 'in'].includes(LABELS.get(after)))) { // '첫 시각' 과 '첫 입실' 은 들어온 때다
      nth ||= head[1] ? Number(head[1]) : NTH[head[2]];
      return LABELS.get(after);
    }
    const stem = word.replace(/(?:일시|시각|시간|때)$/, ''); // '근무시작일시'
    if (stem !== word && EDGES.has(LABELS.get(stem))) {
      return LABELS.get(stem);
    }
    const [, front, middle, back] = word.match(NTH_INSIDE) ?? [];
    const inside = middle && seek(front + back);
    if (PAIRED.has(inside)) {
      nth ||= Number(middle);
      return inside;
    }
    const halves = word.split('/'); // '출근/In'
    return halves.length === 2 && LABELS.has(halves[0]) && LABELS.get(halves[0]) === LABELS.get(halves[1]) ? LABELS.get(halves[0]) : phraseOf(word);
  };
  const base = seek(x);
  const role = !side ? base : base === 'break' && RESTS[side] ? RESTS[side] : !base || ['told', 'time', 'range', 'at'].includes(base) ? side : base; // '근무시간(시작)', '휴게(종료)'
  const abbr = role ? null : abbrOf(text);
  return role ? { role, group, nth, unit, ahead, text } : abbr && { nth, ahead, text, ...abbr };
}
// 칸 이름으로는 모자라지만 갈래만 말하는 것: '실제', '(예정)', '1차', '평일근무시간'
export function bandOf(given) {
  const x = flat(given).toLowerCase().replace(/^[([]|[)\]]$/g, '');
  return { group: groupOf(x), nth: nthOf(x) || (MORE.exec(x)?.[0] === x ? FIRST_MORE : 0) };
}

// ---- 하루에 적힌 말
const list = text => new Set(text.trim().split(/\s+/));
const OFF = list(`휴무 정기휴무 휴무일 비번 주휴 주휴일 무휴 대휴 대체휴무 대체휴일 대체휴가 대체공휴일 회사휴무 업장휴무 공휴일 휴일 유급휴일 유급휴무 무급휴무 무급휴일 휴가 연차 연차휴가 월차 공가 병가 경조사 경조휴가 경조 출산휴가 무급휴가 유급휴가 무급 유급 결근 무단결근 휴직 육아휴직 병가휴직 병휴직 퇴직 퇴사 휴 연 x 쉼 쉬는날 오프 off
  신정 구정 설날 설 설연휴 추석 추석연휴 성탄절 크리스마스 삼일절 어린이날 현충일 광복절 개천절 한글날 석가탄신일 부처님오신날 노동절 근로자의날 제헌절 선거일 임시공휴일 창립기념일 창립일 국경일 휴강 여름휴가 하계휴가 겨울휴가 생리휴가 특별휴가 포상휴가 보상휴가 교대휴무 휴업 임시휴업 방학 안나옴 안옴 안왔음 못옴 못왔음 쉬었음 쉬었어요 쉬었습니다 쉬었다 쉽니다 쉰날 휴무날 休 예비군 민방위 예비군훈련 휴무(정기) 배우자출산휴가 가족돌봄휴가 연차사용 월차사용 결 병 연가 정휴 휴관 휴점 휴원 휴진 결석 미출석 미등원 미등교 출석안함 특휴 병결 빨간날 주휴무 무단 미근무 근무없음 비근무 근무x 생휴 산재 d/o 노쇼 못나옴 불참 출근안함 근무안함 대체휴 명절 연휴 공휴 휴뮤 vac sick 3.1절 3·1절 입사전 미입사 퇴사후 퇴직후 holiday dayoff absent vacation leave`);
const OFFISH = /^(?!잔여|미사용|남은|발생).{2,8}(?:쉬는날|휴무|휴가|휴직|휴일|휴업|휴강|휴관|휴점|휴원|결근|연차|월차|병가|공가|연가)$/; // '동계휴가', '일요일휴무'. 세 글자는 이름일 수 있다
const PARTLY = /^(?:오전|오후|반일|시간|반|반반|0\.5일?)(?:제|단위)?(?:휴가|휴무|연차|월차|병가|공가|연가|대휴|휴)$/;
const AWAY = list('출장 외근 재택 재택근무 파견 파견근무 파출 교육 훈련 외부교육 워크숍 워크샵 행사 연수');
const LATE = list('지각 조퇴 조기퇴근 일찍퇴근 반차 오전반차 오후반차 반반차 외출 반일 반일연차 반일휴가');
const MISS = /^(?:(?:출근|퇴근|출퇴근|태그|체크|기록|타각|출근기록|퇴근기록|출근시간|퇴근시간)?(?:미체크|미타각|미기록|미등록|누락|없음|안찍음|안찍힘|못찍음|미확인|미입력|깜빡|빠짐)|미출근|미퇴근|정보없음|이력없음|기록없음|퇴근전|근무중|외출중|null|n\/a|none|없음|미상|미정|\?+|확인필요|확인중)$/;
const NONE = /^(?:[-~:=.\s_/―]*|--:--|-+:-+|: ?|00:00:00|null|n\/a|none|#n\/a|없음|해당없음|무)$/i;
export const isNone = text => NONE.test(text);
const DONE = /^(?:정상|정상근무|정상출근|정상퇴근|정상출퇴근|출근|퇴근|평일|휴일근무|대체근무|철야근무|조기출근|탄력근로|근무|주간|야간|ok|o|ㅇ|●|○|v|√|✓|✔)$/i;

const words = new Map();
const head = given => (typeof given === 'string' && given.length > 200 ? given.slice(0, 200) : given); // 긴 글은 앞만 본다
// 하루의 말을 갈래로: off 쉬는 날, away 밖에서 일함, late 늦거나 일찍 감, miss 안 찍힘, done 일함, auto 저절로 넣은 퇴근, '' 그 밖의 말
export function wordOf(given) {
  const text = flat(head(given)).toLowerCase();
  if (!text) {
    return '';
  }
  let kind = words.get(text);
  if (kind === undefined) {
    kind = readWord(text);
    words.size > 50000 && words.clear();
    words.set(text, kind);
  }
  return kind;
}
function readWord(text) {
  const inner = text.replace(/^[[(<]|[\])>]$/g, '').replace(/^[×✕✗Χх]$/i, 'x');
  if (/자동퇴근|자동처리|자동입력|^자동$/.test(inner)) {
    return 'auto';
  }
  const bases = [inner, inner.replace(/\([^)]*\)|\[[^\]]*\]/g, ''), inner.replace(/^([가-힣]+)(?:[1-9]\d*|0(?!\.))(?:일|개|회)?차?$/, '$1'), inner.replace(/^([가-힣]+)0\.5일?$/, '반$1'), ...inner.split(/[/,·+:()[\]\-]/)].filter(Boolean);
  for (const [kind, test] of [['late', x => LATE.has(x) || PARTLY.test(x)], ['off', x => OFF.has(x) || OFFISH.test(x)], ['away', x => AWAY.has(x)], ['miss', x => MISS.test(x)], ['done', x => DONE.test(x)]]) {
    if (bases.some(test)) {
      return kind;
    }
  }
  return '';
}
// 쉬는 말 곁의 수는 일한 시각이 아니다: '연차(1)', '연차 0.5일', '반차(14:00~18:00)', '12/25 성탄절'
const LEAVE = /^(?:0\.\d|1)?\s*(?:일|개)?\s*[가-힣]{0,4}(?:연차|월차|반차|휴가|병가|공가|연가|휴무|결근|휴직|대휴)\s*(?:\([^)]*\)|\d+(?:\s*\/\s*\d+|\.\d+)?\s*(?:일|개|시간|h|회)?(?:\s*차)?)?$/i;
const TRIP = /^(?:출장|교육|훈련|파견|외근|재택|연수|행사)(?:\d|\s*\(\s*\d{1,2}\s*(?:일|회)?\s*차?\s*\)|\s*\d{1,2}\s*(?:일차?|차|회))$/;
const FEAST = /^\d{1,2}\s*[./월-]\s*\d{1,2}\s*일?\s*(?:\([월화수목금토일]\))?(?!\s*\(?\s*(?:다음\s?날|이튿날|전날|같은\s?날))\s*\(?[가-힣\s]*(?:절|날|신정|설|설?연휴|추석|크리스마스|공휴일)\)?$/;
export const isLeave = text => LEAVE.test(text) || FEAST.test(text) || TRIP.test(text);
// 긴 글 안에 든 하루의 말: '정기휴무(매주 월)', '개인 사정으로 결근'. 짧은 말만 찾는다
export function wordIn(given) {
  const whole = wordOf(given);
  if (whole || !given) {
    return whole;
  }
  for (const part of spaced(head(given)).replace(/(\d[^\s×]*)\s*[x×]\s*(?=\d)/gi, '$1 ').split(/[\s/,·()[\]:]+/)) { // '5h x 10,320' 의 x 는 곱하기다
    const kind = part.length > 1 || /^[x×휴쉼]$/i.test(part) ? wordOf(part) : '';
    if (kind && kind !== 'done') {
      return kind;
    }
  }
  return '';
}
