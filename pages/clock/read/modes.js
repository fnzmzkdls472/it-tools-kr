// 상태 칸의 값마다 무엇인지(출근, 퇴근, 외출 …). 숫자나 모르는 말이면 하루의 어느 때 찍혔는지로 짐작하고 묻는다
import { flat } from '../../payslip/labels.js';
import { map } from './words.js';

const DAY = 1440;
// ---- 상태 칸의 말
const MODES = map({
  in: '출근 입 현장출근 정상출근 출근등록 출근체크 in i 입실 입장 입문 출근시 checkin check-in clockin c/in c/i in-duty 들어옴 on 시업 출 출근함 업무시작 근무시작 조기출근 지각출근 첫출근 출근인증 시작 start 등원 등교 enter entry 出勤 出社 上班 签到 上班签到 dutyon onduty otin overtimein 연장시작 야근시작 잔업시작 연장출근 재출근',
  out: '퇴근 stop 출문 현장퇴근 정상퇴근 퇴근등록 퇴근체크 out o 퇴실 퇴장 퇴근시 checkout check-out clockout c/out c/o 나감 off 종업 퇴 퇴근함 업무종료 근무종료 조기퇴근 자동퇴근 퇴근인증 종료 끝 end 하원 하교 exit leave 退勤 退社 下班 签退 下班签退 dutyoff offduty otout overtimeout 연장종료 야근종료 잔업종료 연장퇴근 근무끝 업무끝 업무마감 근무마감',
  away: '외출 외출시작 외근출발 breakout 외출나감 외근 외근시작 외출출',
  back: '복귀 귀사 돌아옴 외출들어옴 외출입실 외출입장 외출복귀 외출종료 재입실 외근복귀 breakin 귀원 외근종료',
  restin: '휴게시작 휴식시작 휴게 휴게출 휴식 식사시작 점심시작 휴게in breakstart startbreak startofbreak lunchstart startlunch lunchout mealout mealstart',
  restout: '휴게종료 휴식종료 휴게끝 휴게입 휴식끝 식사종료 점심종료 식사끝 점심끝 휴게복귀 휴게out breakend endbreak endofbreak lunchend endlunch lunchin mealin mealend',
  door: '출입 출퇴근 통과 출입문 문열림 개방 출입인증 입출 인증 인증성공 access normal 출입성공 일반출입 정상 승인 성공 ok 허용 출입허용 출입승인 인증완료 정상인증 정상처리 정상출입 출입정상',
  lock: '세트 세팅 해제 경비 경비시작 경비해제 경비세트 무장 무장해제 잠금 방범 방범해제 경계 경계해제 셋팅 set unset lock unlock arm disarm',
  fail: '인증실패 실패 미등록 거부 출입거부 등록안됨 미등록카드 미등록지문 fail failed denied 인증오류 오류 권한없음 출입불가',
});
// '출근완료', '지문-출근', '정상 퇴근' 처럼 아는 말만 덧붙은 것. '정문 출근용' 은 단말기 이름이라 묻는다
const PLUS = '(?:시각|시간|시|완료|처리|확인|태그|기록|됨|함|등록|인증|체크|자|정상|지각|조퇴|조기|모바일|휴대폰|스마트폰|앱|어플|카드|지문|얼굴|안면|웹|pc|qr|nfc|gps|수동|수기|자동|입력|성공|(?:합|했습|하였습|하겠습|할겁|입)니다|했?(?:해요|어요)|이요|이에요|할[게께]요|했음|요|용|먼저|오늘|지금|방금|이제|막|저|저도|수고하셨습니다|고생하셨습니다|감사합니다|ok|in|out|[^가-힣a-z])*'; // '출근했습니다'
const SOME = new RegExp(`^${PLUS}(출근|퇴근)${PLUS}$`);
const kept = new Map();
export function modeOf(text) {
  let found = kept.get(text);
  if (found === undefined) {
    found = readMode(flat(text).toLowerCase());
    kept.size > 50000 && kept.clear();
    kept.set(text, found);
  }
  return found;
}
function readMode(given) {
  const text = given.replace(/^[[(<【](.*)[\])>】]$/, '$1').replace(/[[(].*$/, '').replace(/^\d+[.:\-]/, '');
  const [, side] = text.length < 20 ? text.match(SOME) ?? [] : [];
  return MODES.get(text) ?? MODES.get(text.replace(/[-_.]|(?:하기|했?합?니다|했습니다|했어요|함)$/g, '')) ?? (side ? { 출근: 'in', 퇴근: 'out' }[side] : /^.{0,12}(?:실패|거부|불가|오류)$/.test(text) ? 'fail' : '');
}

// 찍은 방법을 적은 말인가: 지문, 카드, 얼굴
const METHOD = /^(?:지문|카드|얼굴|안면|홍채|정맥|비밀번호|암호|앱|어플|모바일|스마트폰|휴대폰|단말기|태그|수동|수기|웹|위치|비콘|(?:지문|얼굴|안면|카드|홍채)인[식증]|(?:rf|ic|교통|사원)카드|qr(?:코드)?|pc|web|mobile|app|gps|wi-?fi|beacon|nfc|rfid?|fingerprint|finger|face|card|password|pin|fp|pw|manual)$/i;
export const isMethod = text => flat(text).split(/[+/&,()]/).filter(Boolean).every(x => METHOD.test(x));

// ---- 값마다 무엇인지 정한다
const NAMES = [
  ['back', /복귀|귀사|돌아|외출.*(?:들어|입|종료|끝)/],
  ['away', /외출/],
  ['in', /출근|입실|입장|등원|등교|입문|입차|진입|들어[감옴온]|로그인|체크인|(?:^|[^a-z])(?:(?:check|sign|log|punch|clock)?[\s_-]?in|entry|enter|arrive|arrival)(?![a-z])/i],
  ['out', /퇴근|퇴실|퇴장|하원|하교|출문|출차|진출|나감|로그아웃|체크아웃|(?:^|[^a-z])(?:(?:check|sign|log|punch|clock)?[\s_-]?out|exit|leave|departure)(?![a-z])/i],
];
// '본점 출근', '정문-IN', '로그인 성공' 처럼 모르는 말이 붙었어도 한쪽만 말하는 것
function sideIn(value) {
  const text = value.replace(/출\s?[/·]?\s?퇴근/g, '');
  const found = NAMES.filter(([, shape]) => shape.test(text)).map(([kind]) => kind);
  return /취소|실패|누락|미(?:출|퇴|체|등)/.test(text) ? '' : found.length === 1 || ['back', 'away'].includes(found[0]) ? found[0] : '';
}

// 찍힌 것마다 kind 를 적는다. modeless 는 출근과 퇴근을 가를 수 없는 기록
export function readModes(punches, answer = {}) {
  const values = new Map();
  const of = new Map();
  for (const x of punches) {
    const key = String(x.mode ?? '').replace(/\s+/g, ' ').trim();
    let one = values.get(key);
    one || values.set(key, one = { value: key, count: 0, hours: Array.from({ length: 24 }, () => 0), kind: modeOf(key) || (x.named ? '' : sideIn(key)), guess: '' });
    one.count += 1;
    one.hours[Math.floor(x.t / 60) % 24] += 1;
    of.set(x, one);
  }
  const list = [...values.values()];
  list.some(x => x.kind === 'in' || x.kind === 'out') && list.forEach(x => (x.kind ||= { 지각: 'in', 조퇴: 'out' }[x.value] ?? '')); // 출근 대신 '지각' 이라고 적는 기기
  values.has('입') && values.has('출') && !values.has('퇴') && (values.get('출').kind = 'out'); // '출' 은 출근이지만 '입' 곁에서는 나간 것이다
  const sides = ['in', 'out'].filter(side => list.some(x => x.kind === side));
  const hasBoth = sides.length > 1;
  const least = list.reduce((n, x) => n + (sides.includes(x.kind) ? x.count : 0), 0) * 0.3;
  const unknown = list.filter(x => !x.kind && (x.value || (sides.length === 1 && x.count > least))); // 출근만 누르고 퇴근은 비워 두는 기기
  unknown.length && guessModes(unknown, punches, of, { hasBoth, lack: sides.length === 1 ? { in: 'out', out: 'in' }[sides[0]] : '', least });
  unknown.forEach((x) => {
    const said = answer[x.value] ?? x.guess;
    x.kind = said === 'skip' ? 'door' : said;
  });
  list.forEach(x => (x.kind ||= 'door'));
  punches.forEach(x => (x.kind = x.spoiled || of.get(x).kind));
  return {
    values: unknown.length && !(hasBoth && unknown.every(x => x.guess === 'skip')) ? unknown.map(({ value, count, hours, guess }) => ({ value, count, hours, guess })) : [],
    modeless: !list.some(x => x.kind === 'in' || x.kind === 'out'),
  };
}

function guessModes(list, punches, of, { hasBoth, lack, least }) {
  list.forEach((x) => {
    x.guess = sideIn(x.value);
  });
  if (hasBoth || (list.some(x => x.guess === 'in') && list.some(x => x.guess === 'out'))) {
    list.forEach(x => (x.guess ||= 'skip'));
    return;
  }
  const place = placesOf(list, punches, of);
  const total = list.reduce((n, x) => n + x.count, 0);
  const lead = x => (place.get(x).first - place.get(x).last) / x.count;
  if (lack) { // 한쪽 말만 알면 하루의 다른 끝에 많은 말이 나머지다: '근무 | 퇴근'
    const [other] = list.filter(x => !x.guess && x.count > least && (lack === 'in' ? lead(x) > 0.2 : lead(x) < -0.2)).sort((a, b) => b.count - a.count);
    other && (other.guess = lack);
  }
  const big = list.filter(x => x.count > total * 0.15 && /^\d+$|^[A-Za-z]/.test(x.value)).sort((a, b) => lead(b) - lead(a));
  if (big.length > 1 && lead(big[0]) > 0.2 && lead(big[big.length - 1]) < -0.2) {
    big[0].guess = 'in';
    big[big.length - 1].guess = 'out';
    // 0 출근 1 퇴근인 기기의 나머지는 2 외출 3 복귀이거나 4 외출 5 복귀다
    const by = value => list.find(x => x.value === value && !x.guess);
    [['2', '3'], ['4', '5']].forEach(([a, b]) => by(a) && by(b) && !list.some(x => x.guess === 'away') && Object.assign(by(a), { guess: 'away' }) && Object.assign(by(b), { guess: 'back' }));
  }
  list.forEach(x => (x.guess ||= 'skip'));
}
// 사람마다 하루의 처음에 많은 것이 출근, 끝에 많은 것이 퇴근이다. 밤 근무도 있으니 여섯 시간 넘게 쉰 뒤를 처음으로 본다
function placesOf(list, punches, of) {
  const place = new Map(list.map(x => [x, { first: 0, last: 0 }]));
  const people = new Map();
  punches.forEach(x => people.has(x.who.person) ? people.get(x.who.person).push(x) : people.set(x.who.person, [x]));
  for (const mine of people.values()) {
    mine.sort((a, b) => a.at - b.at).forEach((x, i) => {
      const [before, after] = [mine[i - 1], mine[i + 1]];
      const [rest, next] = [before ? x.at - before.at : DAY, after ? after.at - x.at : DAY];
      const isFirst = rest > next && rest > 360;
      const isLast = next > rest && next > 360;
      const one = place.get(of.get(x));
      if (one) {
        one.first += Number(isFirst);
        one.last += Number(isLast);
      }
    });
  }
  return place;
}
