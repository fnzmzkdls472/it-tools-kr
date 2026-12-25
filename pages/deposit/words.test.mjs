// 화면에 보이는 말. 통장에서 찾지 못한 것을 '안 냈다' 고 하지 않는다
import { describe, expect, it } from 'vitest';
import { HOWS, REASONS, STATES, WHYS, asking, calling, closed, dayWord, monthWord, monthly, title } from './words.js';

const bank = (...lines) => ({ tables: [{ table: { lines } }] });
const now = (states, more = {}) => ({ people: states, sums: states.map(state => ({ state, got: ['ok', 'short', 'over', 'in'].includes(state) ? 50000 : 0 })), deposits: [1], banks: [bank(1)], firms: false, ...more });

describe('제목', () => {
  it('몇 분의 입금을 찾았는지 말한다. 카드로 내시는 분과 받을 돈이 없는 분은 빼고 센다', () => {
    expect(title(now(['ok', 'none', 'short', 'told', 'free']))).toBe('3명 가운데 2명의 입금을 찾았습니다');
    expect(title(now(['ok', 'over', 'told']))).toBe('2명 모두의 입금을 찾았습니다');
    expect(title(now(['none', 'none']))).toBe('2명 가운데 입금을 찾은 분이 없습니다');
    expect(title(now(['told', 'free']))).toBe('통장에서 찾을 분이 없습니다');
  });
  it('거래처면 곳으로 센다', () => {
    expect(title(now(['ok', 'none'], { firms: true }))).toBe('2곳 가운데 1곳의 입금을 찾았습니다');
  });
  it('아직 넣지 않은 것과 비밀번호를 말한다', () => {
    expect([title(now([])), title(now(['ok'], { banks: [] })), title(now([], { banks: [] })), title(now(['ok'], { waiting: true }))]).toEqual(['이제 명단을 넣어 주세요', '이제 통장 입금내역을 넣어 주세요', '통장도 명단도 찾지 못했습니다', '비밀번호를 적어 주세요']);
  });
  it('들어온 돈이 없을 때는 까닭을 가려 말한다', () => {
    const none = banks => title(now(['none'], { deposits: [], banks }));
    expect([none([bank(1)]), none([bank()]), none([{ tables: [] }])]).toEqual(['고르신 기간에 들어온 돈이 없습니다', '이 통장에는 들어온 돈이 없습니다', '통장을 읽지 못했습니다']);
  });
  it('모두 들어왔어도 덜 들어온 분이 있으면 함께 말한다', () => {
    expect(title(now(['ok', 'short', 'told']))).toBe('2명 모두 들어온 돈이 있고, 그 가운데 1명은 덜 들어왔습니다');
    expect(title(now(['short', 'short']))).toBe('2명 모두 덜 들어왔습니다');
  });
});

describe('말', () => {
  it('날과 달. 해가 다르면 해까지 적는다', () => {
    expect([dayWord('2026-12-05'), dayWord('2026-12-05', '2026-11-28'), dayWord('2026-12-28', '2027-01-03'), monthWord('2026-12', '2026-11'), monthWord('2026-12', '2027-01')]).toEqual(['12월 5일', '12월 5일', '2026년 12월 28일', '12월', '2026년 12월']);
  });
  it('어디에도 안 냈다고 적지 않는다', () => {
    const said = [...Object.values(STATES), ...Object.values(HOWS), ...Object.values(WHYS), ...Object.values(REASONS), title(now(['none']))].join(' ');
    expect(said).not.toMatch(/안 ?냈|미납|체납|안 내/);
  });
  it('까닭마다 화면의 말과 파일의 말이 있다', () => {
    expect(Object.keys(REASONS)).toEqual(Object.keys(WHYS));
    expect(Object.values(REASONS).join(' ')).not.toMatch(/보여 드립니다|골라 주세요/);
  });
  it('읽지 못하는 파일의 까닭을 말한다', () => {
    ['password', 'long', 'pdf', 'blank', 'empty', 'xls', 'page'].forEach(why => expect(closed(why), why).toMatch(/[다요]\.$/));
  });
});

describe('보낼 글', () => {
  it('이름을 한 번만 높여 부르고, 회사는 이름만 적는다', () => {
    expect(['김보기', '김보기님', '김보기 초3', '1. 김보기', '101호', '보기상사', '(주)하늘식품'].map(calling)).toEqual(['김보기 님', '김보기 님', '김보기 님', '김보기 님', '101호 님', '보기상사', '(주)하늘식품']);
    expect(asking('2026-12-24', '보기상사', 330000)).toMatch(/^보기상사 담당자님, 안녕하세요\./);
  });
  it('아직 못 찾은 분에게는 다른 이름으로 보냈는지 먼저 묻는다', () => {
    expect(asking('2026-12-24', '김보기', 50000)).toBe('김보기 님, 안녕하세요. 12월 24일까지 들어온 돈을 확인했는데 50,000원 입금이 아직 보이지 않아 여쭙니다. 다른 이름으로 보내셨으면 보내신 날짜와 입금자 이름을 알려 주세요. 아직 안 보내셨으면 편하실 때 부탁드립니다.');
    expect(asking('2026-12-24')).toMatch(/^안녕하세요\. 12월 24일까지 들어온 돈을 확인했는데 입금이 아직/);
  });
  it('유료 쪽으로 넘기는 글에는 개수만 적는다', () => {
    const text = monthly({ people: [{ name: '김보기', due: 50000 }], deposits: [{ name: '박어른', won: 50000 }], banks: [1] });
    expect(text).not.toMatch(/김보기|박어른|50,?000/);
    expect(text).toContain('통장 파일 1개, 들어온 돈 1건을 명단 1줄과');
  });
});
