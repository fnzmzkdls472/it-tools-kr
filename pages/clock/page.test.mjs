// @vitest-environment node
// 손님이 여는 쪽(/excel/work-hours)을 그대로 띄우고, 기록을 넣고, 눌러서 받는다. 이름과 시각은 모두 지어낸 것이다
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { HANDED } from '../ask/rules.js';
import { make } from '../check/make.mjs';
import { readFile } from '../ship/read.js';
import { after, before, book, load, settle } from './stage.mjs';

beforeAll(before);
afterEach(after);

const sheetsOf = async file => Object.fromEntries((await readFile(file.bytes, { name: file.name, rest: async () => {} })).sheets.map(x => [x.name, x.rows]));
const ROWS = [
  ['이름', '날짜', '출근', '퇴근'],
  ['김보기', '2026-12-07', '09:00', '18:00'],
  ['김보기', '2026-12-08', '09:00', '20:30'],
  ['김보기', '2026-12-09', '16:00', '02:10'],
  ['김보기', '2026-12-10', '09:00', ''],
  ['이하늘', '2026-12-07', '10:00', '15:00'],
  ['이하늘', '2026-12-08', '10:00', '15:00'],
];
const FILE = ['12월 출퇴근.xlsx', book(ROWS)];

describe('본보기', () => {
  it('여섯 사람의 시간을 세고, 빠진 시각 셋을 알리고, 엑셀을 준다', async () => {
    const p = load();
    await p.sample();
    expect(p.title()).toBe('6명의 기록을 읽었습니다');
    expect(p.text()).toContain('12월 1일 화요일부터 12월 31일 목요일까지입니다.');
    expect(p.troubles()).toEqual([['이하늘', '12월 9일 수 퇴근이 없습니다.'], ['최나무', '12월 22일 화 출근이 없습니다.'], ['강새봄', '12월 18일 금 퇴근이 없습니다.']]);
    expect(p.people().map(x => x.slice(0, 3))).toEqual([['김보기', '22일', '238시간 51분 (238.85)'], ['이하늘', '21일', '198시간 14분 (198.23)'], ['박구름', '22일', '206시간 46분 (206.77)'], ['최나무', '21일', '196시간 57분 (196.95)'], ['정바다', '12일', '64시간 19분 (64.32)'], ['강새봄', '20일', '188시간 26분 (188.43)']]);
    expect(p.text()).toContain('똑같은 줄 2개는 한 번만 보았습니다.');
    const file = await p.take();
    expect([file.name, file.type]).toEqual(['12월 근무시간.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    const sheets = await sheetsOf(file);
    expect(Object.keys(sheets)).toEqual(['사람마다', '날마다', '주마다', '확인할 곳', '세는 규칙']);
    expect([sheets.사람마다.length, sheets['확인할 곳'].length]).toEqual([7, 4]);
    p.result.querySelector('.fixit a.btn').addEventListener('click', event => event.preventDefault());
    p.result.querySelector('.fixit a.btn').click(); // 본보기에서 본 것은 신청 칸에 옮기지 않는다
    expect([p.asked.length, p.window.sessionStorage.length]).toEqual([1, 0]);
  });
});

describe('손님의 기록', () => {
  it('찍힌 대로 세고, 빠진 퇴근은 적은 다음에 센다', async () => {
    const p = load();
    await p.pick(FILE);
    expect(p.people()).toEqual([['김보기', '4일', '30시간 40분 (30.67)', '6시간 40분', '4시간 10분'], ['이하늘', '2일', '10시간 (10)', '0시간', '0시간']]);
    expect(p.text()).toContain('1일은 아직 안 셈');
    expect(p.troubles()).toEqual([['김보기', '12월 10일 목 퇴근이 없습니다.']]);
    const id = p.keys().find(x => x.startsWith('tout')).slice(4);
    await p.write({ [`tout${id}`]: '' }); // 비어 있으면 아무 일도 없다
    expect(p.troubles()).toHaveLength(1);
    await p.write({ [`tout${id}`]: '18:30' });
    expect(p.troubles()).toEqual([]);
    expect(p.people()[0]).toEqual(['김보기', '4일', '40시간 10분 (40.17)', '8시간 10분', '4시간 10분']);
    expect(p.text()).toContain('여기서 고친 날 1일');
    await p.press(`back${id}`);
    expect(p.troubles()).toHaveLength(1);
    expect(p.asked).toEqual([]);
  });

  it('쉬는 시간을 고르면 다시 세고, 규칙만 남아 다음에도 쓰인다', async () => {
    const p = load();
    await p.pick(FILE);
    expect(p.text()).toContain('지금은 쉬는 시간을 빼지 않은 시간입니다.');
    await p.press('reststay');
    expect(p.people().map(x => x[2])).toEqual(['27시간 40분 (27.67)', '9시간 (9)']);
    expect(p.text()).toContain('쉰 것으로 보고 뺀 시간이 모두 4시간입니다.');
    await p.choose('step0', '300');
    await p.choose('minus0', '20');
    expect(p.people().map(x => x[2])).toEqual(['27시간 40분 (27.67)', '9시간 20분 (9.33)']);
    const kept = JSON.parse(p.window.localStorage.getItem('too-liz.clock'));
    expect([kept.rest, kept.steps]).toEqual(['stay', [[300, 20], [540, 60]]]);
    after();
    const again = load({ kept });
    await again.pick(FILE);
    expect(again.people().map(x => x[2])).toEqual(['27시간 40분 (27.67)', '9시간 20분 (9.33)']);
    await again.press('forget');
    expect([again.people()[1][2], again.window.localStorage.length]).toEqual(['10시간 (10)', 0]);
  });

  it('하루를 눌러 고치고, 빼고, 없던 날을 더한다', async () => {
    const p = load();
    await p.pick(FILE);
    await p.press('who0');
    const days = () => p.all('.n-day').map(x => p.all('.n-row > b, .n-times, .n-worked', x).map(y => y.textContent.replaceAll('\u00A0', ' ')).join(' '));
    expect(days()).toEqual(['12월 7일 월 09:00 ~ 18:00 9:00', '12월 8일 화 09:00 ~ 20:30 11:30', '12월 9일 수 16:00 ~ 다음 날 02:10 10:10', '12월 10일 목 09:00 ~ 없음 아직 안 셈']);
    const key = p.keys().find(x => x.startsWith('day') && x.includes('|')).slice(3);
    await p.press(`day${key}`);
    await p.write({ [`rest${key}`]: '45' });
    expect(days()[0]).toBe('12월 7일 월 09:00 ~ 18:00 8:15');
    await p.press(`day${key}`);
    p.by(`skip${key}`).checked = true;
    await p.write({ [`in${key}|0`]: '09:00' });
    expect([p.people()[0][1], days()[0]]).toEqual(['3일', '12월 7일 월 09:00 ~ 18:00 ']);
    const who = key.split('|')[0];
    await p.choose(`add${who}`, '2026-12-11');
    await p.write({ [`in${who}|2026-12-11|0`]: '10:00', [`out${who}|2026-12-11|0`]: '12:00' });
    expect([p.people()[0][1], days()[4]]).toEqual(['4일', '12월 11일 금 10:00 ~ 12:00 2:00']);
  });

  it('공휴일에 나온 날을 알리고, 휴일로 세면 연장에서 뺀다', async () => {
    const p = load();
    await p.pick(['성탄.xlsx', book([ROWS[0], ['김보기', '2026-12-24', '09:00', '19:00'], ['김보기', '2026-12-25', '09:00', '19:00']])]);
    expect(p.text()).toContain('공휴일에 나온 날이 있습니다: 12월 25일 금 1명.');
    expect(p.people()).toEqual([['김보기', '2일', '20시간 (20)', '4시간', '0시간']]);
    await p.press('redday');
    expect(p.people()).toEqual([['김보기', '2일', '20시간 (20)', '2시간', '0시간', '10시간']]);
    expect(p.text()).toContain('휴일로 센 날: 공휴일(12월 25일)');
    expect(p.text()).not.toContain('공휴일에 나온 날이 있습니다');
  });

  it('급여대장에 옮길 차례로 복사한다. 이름을 붙여 넣으면 그 차례대로', async () => {
    const p = load();
    await p.pick(FILE);
    await p.press('copypeople');
    expect(p.copied[0].split('\r\n')[1]).toBe('김보기\t4\t30.67\t6.67\t4.17\t0\t0');
    await p.press(p.keys().filter(x => x.startsWith('hour'))[1]);
    await p.choose('names', '이하늘\n최나무\n김보기');
    expect(p.text()).toContain('기록에서 찾지 못한 이름은 빈 줄로 둡니다: 최나무');
    await p.press('copyledger');
    expect(p.copied[1].split('\r\n')).toEqual(['이하늘\t2\t10\t10\t\t\t', '최나무\t\t\t\t\t\t', '김보기\t4\t30.67\t\t6.67\t4.17\t']);
    expect(p.text()).toContain('복사했습니다. 급여대장의 첫 이름 칸을 누르고 붙여 넣으세요.');
  });

  it('복사가 막힌 브라우저에서는 글을 보여 준다', async () => {
    const p = load({ clipboard: false });
    await p.pick(FILE);
    await p.press('copypeople');
    await settle(20);
    expect(p.text()).toContain('아래 글을 길게 눌러 모두 고른 다음 복사하세요.');
    expect(p.all('textarea.copy', p.result).find(x => !x.hidden).value).toContain('김보기\t4\t30.67');
  });

  it('앞 달 파일을 더 넣으면 달을 걸친 주가 이어진다', async () => {
    const p = load();
    const week = [['김보기', '2026-12-01'], ['김보기', '2026-12-02'], ['김보기', '2026-12-03'], ['김보기', '2026-12-04'], ['김보기', '2026-12-05']].map(x => [...x, '09:00', '17:00']);
    const more = Array.from({ length: 20 }, (_, i) => ['김보기', `2026-12-${String(i + 7).padStart(2, '0')}`, '09:00', '10:00']);
    await p.pick(['12월.xlsx', book([ROWS[0], ...week, ...more])]);
    expect(p.people()[0][3]).toBe('0시간');
    expect(p.text()).toContain('첫 주에 든 11월 30일 월요일의 기록이 없습니다.');
    await p.press('plus');
    await p.pick(['11월.xlsx', book([ROWS[0], ['김보기', '2026-11-30', '09:00', '17:00']])]);
    expect(p.people()[0]).toEqual(['김보기', '25일', '60시간 (60)', '8시간', '0시간']);
    expect(p.text()).not.toContain('첫 주에 든');
    expect(p.text()).toContain('11월.xlsx');
  });

  it('신청 단추를 누르면 규칙과 사람 수만 옮긴다', async () => {
    const p = load();
    await p.pick(FILE);
    p.result.querySelector('.fixit a.btn').addEventListener('click', event => event.preventDefault());
    p.result.querySelector('.fixit a.btn').click();
    p.handed = true;
    const text = p.window.sessionStorage.getItem(HANDED);
    expect(text).toContain('한 달에 2명');
    expect(text).not.toMatch(/김보기|이하늘|09:00|출퇴근\.xlsx/);
  });
});

describe('읽지 못할 때', () => {
  it('기록이 없는 파일이면 무엇을 넣어야 하는지 알린다', async () => {
    const p = load();
    await p.pick(['거래처.xlsx', make({ 명단: { rows: [['상호', '대표', '전화'], ['별빛상사', '김보기', '010-0000-0001'], ['하늘공방', '이하늘', '010-0000-0002']] } })]);
    expect(p.title()).toBe('출퇴근 기록을 찾지 못했습니다');
    expect(p.text()).toContain('이름과 날짜, 출근과 퇴근 시각이 적힌 표를 넣어 주세요.');
    expect(p.keys()).toContain('other');
  });
  it('붙여 넣은 글에 숫자가 없으면 알린다', async () => {
    const p = load();
    await p.paste('김보기 이하늘');
    expect(p.text()).toContain('날짜와 시각이 보이지 않습니다.');
    await p.paste(ROWS.map(x => x.join('\t')).join('\n'));
    expect(p.people().map(x => x[2])).toEqual(['30시간 40분 (30.67)', '10시간 (10)']);
    expect(p.text()).toContain('붙여 넣은 기록');
  });
  it('새 파일이 깨졌으면 하던 것을 그대로 둔다', async () => {
    const p = load();
    await p.pick(FILE);
    await p.press('plus');
    await p.pick(['깨진 것.xlsx', new Uint8Array([80, 75, 3, 4, 1, 2, 3])]);
    expect(p.people()).toHaveLength(2);
    expect(p.text()).toContain('앞에서 읽은 것은 그대로 두었습니다.');
  });
});
