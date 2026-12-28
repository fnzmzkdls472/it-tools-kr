import { describe, expect, it } from 'vitest';
import { clockIn, length } from './cell.js';
import { axisDay, dateIn, hintIn, weekOnly } from './date.js';
import { nameLike, nameOf } from './names.js';
import { modeOf } from './modes.js';
import { isAside, isSum } from './total.js';
import { bandOf, labelOf, wordIn, wordOf } from './words.js';

function day(v, sure = true) {
  const x = dateIn(v, sure);
  return x ? `${x.y}-${x.m}-${x.d}${x.w}` : null;
}
const at = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
// 칸에서 읽은 시각들. 구간은 '09:00~18:00'
function clocks(v, more) {
  const x = clockIn(v, more);
  return !x ? null : x.bad ? '못 읽음' : [...x.spans.map(([a, b]) => `${a ? at(a.t) : ''}~${b ? at(b.t) : ''}`), ...x.times.map(y => at(y.t))].join(' ');
}

describe('칸 하나의 날짜', () => {
  it('여러 꼴의 날짜를 읽는다', () => {
    expect(['2026-12-03', '2026.12.3', '2026. 12. 3.', '2026/12/3', '20261203', '2026년 12월 3일(목)', '26.12.03', '\'26.12.3', '12/3/2026', 46359].map(x => day(x).replace('목', ''))).toEqual(Array.from({ length: 10 }, () => '2026-12-3'));
    expect(['12/3', '12월 3일', '12.03', '1203', '12-3(목)', '3일', '3', '3(목)', '목(3)'].map(x => day(x) ?? axisDay(x)?.d)).toEqual(['0-12-3', '0-12-3', '0-12-3', '0-12-3', '0-12-3목', '0-0-3', '0-0-3', '0-0-3목', 3]);
  });
  it('날짜가 아닌 것은 날짜로 보지 않는다', () => {
    expect(['13/45', '한이슬', '', '08:57', '99999', '46359555', 12.5].map(x => day(x))).toEqual([null, null, null, null, null, null, null]);
    expect(['3', '12.3'].map(x => day(x, false))).toEqual([null, null]);
  });
  it('요일만 적힌 칸을 안다', () => {
    expect(['화', '(화)', '화요일', 'Tue', '火', '김보기', '금요일'].map(weekOnly)).toEqual(['화', '화', '화', '화', '화', '', '금']);
  });
  it('제목에서 해와 달, 기간을 찾고 출력한 날이나 급여 주는 날은 건너뛴다', () => {
    const { y, m } = hintIn('별빛상사 2026년 12월 출퇴근 기록');
    expect([y, m]).toEqual([2026, 12]);
    expect(hintIn('기간 : 2026.11.26 ~ 2026.12.25').from).toEqual({ y: 2026, m: 11, d: 26 });
    expect(hintIn('출력일시: 2027-01-04 10:22').m).toBe(0);
    expect(hintIn('12월 급여 (지급일 2027. 1. 5.)').m).toBe(12);
    expect(hintIn('새벽 1시 반 = 25.5').m).toBe(0);
    expect(['문서번호 : 2027-011', '공지: 12/25 휴무', 'Page 1 / 3', '마감 : 2027-01-05'].map(x => hintIn(x).m)).toEqual([0, 0, 0, 0]);
  });
});

describe('칸 하나의 시각', () => {
  it('여러 꼴의 시각을 읽는다', () => {
    expect(['09:05', '9:05:33', '0905', '905', '오전 9:05', '9:05 AM', '9시 5분', '０９：０５', '1899-12-30 09:05', '2026-12-03 09:05:10', '20261203 090510'].map(x => clocks(x))).toEqual(Array.from({ length: 11 }, () => '09:05'));
    expect(['오후 6시 반', '6:30 PM', '18시30분', 18.5, 0.7708333333].map(x => clocks(x))).toEqual(Array.from({ length: 5 }, () => '18:30'));
  });
  it('다음 날의 시각은 스물네 시를 넘긴다', () => {
    expect(['26:10', '익일 02:10', '02:10(+1)', '다음날 2시 10분', '1899-12-31 02:10', '0210(+1)'].map(x => clocks(x))).toEqual(Array.from({ length: 6 }, () => '26:10'));
    expect(['01.08(다음날)', '01.08 이튿날', '익일 01.08'].map(x => clocks(x, { scale: { dots: true } }))).toEqual(['25:08', '25:08', '25:08']);
    expect(['오전 12:30', '오후 12:30', '밤 12시', '24:00', '정오'].map(x => clocks(x))).toEqual(['00:30', '12:30', '24:00', '24:00', '12:00']);
  });
  it('한 칸에 든 구간과 두 시각을 가른다', () => {
    expect(['09:00~18:00', '09:00 - 18:00', '9시~18시', '0900~1800', '오전 9시부터 오후 6시'].map(x => clocks(x))).toEqual(Array.from({ length: 5 }, () => '09:00~18:00'));
    expect(['9-18', '9~18', '9.5-18'].map(x => clocks(x, { loose: true }))).toEqual(['09:00~18:00', '09:00~18:00', '09:30~18:00']);
    expect(['08:57\n18:04', '08:5718:04', '08:57 18:04'].map(x => clocks(x))).toEqual(Array.from({ length: 3 }, () => '08:57 18:04'));
    expect(['09:00~', '~18:00'].map(x => clocks(x))).toEqual(['09:00~', '~18:00']);
  });
  it('치다가 흠이 난 시각을 바로 읽는다', () => {
    expect(['O8:57', '08;57', '08::57', '0 8:57', '08：57'].map(x => clocks(x))).toEqual(Array.from({ length: 5 }, () => '08:57'));
  });
  it('쉰 시간을 근무 시각과 섞지 않는다', () => {
    const x = clockIn('09:00~18:00 (휴게 60분)');
    expect([x.spans.length, x.brk, x.word]).toEqual([1, 60, '']);
    expect(clockIn('09:00~18:00 휴게 12:00~13:00').rest.map(([a, b]) => [a.t, b.t])).toEqual([[720, 780]]);
  });
  it('비었거나 없다는 표시는 없는 것이고, 어림한 시각은 읽지 않은 것이다', () => {
    expect(['', null, '-', '--:--', '없음'].map(x => clocks(x))).toEqual([null, null, null, null, null]);
    expect(['9시쯤', '99:99', '18:7?'].map(x => clocks(x))).toEqual(['못 읽음', '못 읽음', '못 읽음']);
  });
});

describe('칸 하나의 길이', () => {
  it('분과 시간을 읽는다', () => {
    expect([length(60, ''), length('60분', ''), length('1:00', ''), length('1시간', ''), length(1, ''), length('1899-12-30 01:00', ''), length('0.5', 'hour'), length('1시간 30분', ''), length('', ''), length('없음', '')]).toEqual([60, 60, 60, 60, 60, 60, 30, 90, null, 0]);
    expect(['60+30', '30분x2', '반시간', '1.5h', '1:30'].map(x => length(x, ''))).toEqual([90, 60, 30, 90, 90]);
  });
});

describe('낱말', () => {
  it('칸 이름의 뜻과 갈래를 안다', () => {
    const say = (text) => {
      const x = labelOf(text);
      return x ? [x.role, x.group, x.nth, x.unit].filter(Boolean).join(' ') : null;
    };
    expect(['출근시간', '퇴 근', '(계획)출근시간', '실제퇴근', '출근2', '1차 출근', '휴게시간(분)', '근무자수', '출근시간합계', '성명', '사원번호', '전화번호', '주민등록번호'].map(say)).toEqual(['in', 'out', 'in plan', 'out real', 'in 2', 'in 1', 'break min', null, null, 'name', 'id', 'private', 'private']);
    expect(['최초입실', '최종퇴실', '원출근', '정정퇴근', '출근 분', '출근도장', '근무시간(시작)', '출근/In', '휴게1시작'].map(say)).toEqual(['in', 'out', 'in real', 'out fixed', 'in min', 'in', 'start', 'in', 'restin 1']);
    expect([bandOf('실제').group, bandOf('(예정)').group, bandOf('2차').nth]).toEqual(['real', 'plan', 2]);
  });
  it('하루에 적힌 말을 가른다', () => {
    expect(['연차', '결근', '휴무', 'X', '출장', '반차', '정상', '손님 많음'].map(wordOf)).toEqual(['off', 'off', 'off', 'off', 'away', 'late', 'done', '']);
    expect([wordIn('정기휴무(매주 월)'), wordIn('개인 사정으로 결근')]).toEqual(['off', 'off']);
    expect(['출근', 'C/In', '퇴근', '외출', '귀사', '출입', '[퇴근]', '인증실패', '경비해제'].map(modeOf)).toEqual(['in', 'in', 'out', 'away', 'back', 'door', 'out', 'fail', 'lock']);
    expect(['합계', '소계(김보기)', '총 근무시간 합계', '12월 계', '김보기'].map(isSum)).toEqual([true, true, true, true, false]);
  });
  it('표에 딸린 글과 기록을 가른다', () => {
    const notes = [['작성일 2027-01-04'], ['- 1 / 1 -'], ['※ 지각은 09:10 부터'], ['지각 기준 09:10'], ['D : 09:00~18:00', 'OFF : 휴무'], ['주간 09:00~18:00 / 야간 22:00~07:00'], ['출근', '20', '지각', '1'], ['출근 20일', '휴무 8일']];
    expect(notes.map(isAside)).toEqual(notes.map(() => true));
    const rows = [['★김보기', '12/1', '09:00'], ['이상무', '12/1', '09:00'], ['주간: 09:00~18:00', '김보기', '12/1'], ['출근', '9', '퇴근', '18'], ['김보기', '휴무']];
    expect(rows.map(isAside)).toEqual(rows.map(() => false));
  });
  it('이름처럼 생긴 것과 아닌 것', () => {
    expect(['김보기', '남궁보기', '이하늘A', 'NGUYEN VAN BOGI', '3. 김보기', '김 보기'].map(nameLike)).toEqual([true, true, true, true, true, true]);
    expect(['지각', '전체', '주방', '12월', '근무표', '정상', '남은 날', '조퇴', '이력없음', '지급일', '도착지', '백업'].map(nameLike)).toEqual(Array.from({ length: 12 }, () => false));
    expect([nameOf('김보기 사원'), nameOf('■ 김보기 (101)'), nameOf('권별님')]).toEqual(['김보기', '김보기', '권별님']);
  });
});
