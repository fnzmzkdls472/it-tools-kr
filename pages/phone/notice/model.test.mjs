import { describe, expect, it } from 'vitest';
import { weekday } from '../core/day.js';
import { COLORS, FONTS, SIZES } from './looks.js';
import { ICONS } from './icons.js';
import { CARE, GROUPS, LOOK, MANY, MAX, WHATS, WHY, clausesOf, clean, costOf, costsIn, empty, fresh, ganji, holidayOf, isOff, lastDay, leadOf, leadsOf, lookOf, message, posterOf, rowsOf, scenesOf, senderOf, titleOf, weekWord, weeksOf, wifiText } from './model.js';
import { SCENES } from './scenes.js';

const TODAY = '2026-12-23';
const make = (what, more = {}, data = empty()) => ({ id: 'a', what, wrote: 1, look: lookOf(what, data), ...fresh(what, TODAY, data), ...more });
const show = (note, more = {}) => posterOf(note, { shop: '보기카페', foot: true, ...more });
const strip = note => show(note).main.days.map(({ n, week, say, gap }) => gap ?? `${n}${week}${say}`).join(' ');

describe('고를 것들', () => {
  it('모두 한 번씩 고르는 화면에 있고, 그림과 모양이 진짜로 있다', () => {
    expect(GROUPS.flatMap(([, keys]) => keys).sort()).toEqual(Object.keys(WHATS).sort());
    for (const { icon, sign, look = {} } of Object.values(WHATS)) {
      expect([icon, sign].filter(Boolean).length).toBeGreaterThan(0);
      expect([icon, sign].filter(Boolean).every(name => name in ICONS)).toBe(true);
      expect([(look.color ?? 'cream') in COLORS, (look.font ?? 'jua') in FONTS, (look.size ?? 'square') in SIZES]).toEqual([true, true, true]);
    }
  });

  it('채워 둔 말은 적을 수 있는 길이 안이다', () => {
    for (const { title = '', text } of Object.values(WHATS)) {
      expect([title.length <= MAX.title, text.length <= MAX.text]).toEqual([true, true]);
    }
  });

  it('처음 만들 때 오류 없이 채워지고, 그대로 저장했다 읽어도 같다', () => {
    for (const what of Object.keys(WHATS)) {
      const note = make(what);
      expect(clean({ ...empty(), notes: [note] }).notes).toEqual([note]);
      expect(show(note).title).not.toBe('');
      expect(message(note, '보기카페')).toContain(WHATS[what].kind === 'greet' ? '보기카페 드림' : what === 'policy' ? '보기카페에서는' : '[보기카페]');
    }
  });
});

describe('값', () => {
  const items = rows => rows.map(([name, was, will]) => ({ name, was, will }));
  const cafe = make('price', { from: '2027-01-01', items: items([['아메리카노', 3000, 3500], ['쑥 라떼', '', 6000]]) });
  const menu = make('menu', { items: items([['커피', '', ''], ['아메리카노', '', 3500], ['얼음물', '', 0]]) });

  it('적은 값을 숫자로 읽는다', () => {
    expect(['3,500', '3500원', '1만 5천', 0, ' ', ''].map(costOf)).toEqual([3500, 3500, 15000, 0, '', '']);
    expect(['삼천원쯤', '-500', '3500.5', '99999999999', null].map(costOf)).toEqual([Number.NaN, Number.NaN, Number.NaN, Number.NaN, '']);
  });

  it('가격 변경: 지금 값과 바뀌는 값이 그림과 글에 들어간다', () => {
    expect(show(cafe)).toMatchObject({ title: '가격 변경 안내', lead: '1월 1일(금)부터 바뀝니다', main: { type: 'prices', rows: [['아메리카노', '3,000원', '3,500원'], ['쑥 라떼', '', '6,000원']] } });
    expect(message(cafe, '보기카페')).toContain('1월 1일(금)부터 바뀝니다.\n아메리카노: 3,000원 → 3,500원\n쑥 라떼: 6,000원');
    expect(show({ ...cafe, from: '' }).lead).toBe('');
  });

  it('가격표: 값이 없는 줄은 작은 제목이고 0원은 무료다. 날짜는 적지 않는다', () => {
    expect(show(menu)).toMatchObject({ title: '가격표', lead: '', main: { rows: [['커피', '', ''], ['아메리카노', '', '3,500원'], ['얼음물', '', '무료']] } });
    expect(message(menu, '보기카페')).toContain('[커피]\n아메리카노: 3,500원\n얼음물: 무료');
  });

  it('회원권 요금표: 보증보험에 들었는지도 그림과 글에 들어간다', () => {
    const club = (safe, cover = '') => make('club', { items: items([['그룹 수업', '', ''], ['30회(3개월)', '', 660000], ['락커 1개월', '', 10000]]), safe, cover });
    expect(show(club('no'))).toMatchObject({ title: '이용요금과 환불 기준', text: `${WHATS.club.text}\n보증보험에는 들지 않았습니다.`, main: { rows: [['그룹 수업', '', ''], ['30회(3개월)', '', '660,000원'], ['락커 1개월', '', '10,000원']] } });
    expect(message(club('yes', '보기보험, 300만원'), '보기필라테스').split('\n')).toEqual(['[보기필라테스] 이용요금과 환불 기준', '[그룹 수업]', '30회(3개월): 660,000원', '락커 1개월: 10,000원', ...WHATS.club.text.split('\n'), '보증보험: 보기보험, 300만원']);
    expect([club('skip'), club('')].map(note => show(note).text)).toEqual([WHATS.club.text, WHATS.club.text]);
    const data = { ...empty(), notes: [club('yes', '보기보험, 300만원')] };
    expect(fresh('club', '2027-05-20', data)).toMatchObject({ safe: 'yes', cover: '보기보험, 300만원', items: data.notes[0].items });
    expect(clean({ ...data, notes: [{ ...data.notes[0], safe: 'x', cover: 3 }] }).notes[0]).toMatchObject({ safe: '', cover: '' });
    expect('safe' in clean({ ...data, notes: [{ ...menu, safe: 'yes' }] }).notes[0]).toBe(false);
  });

  it('다 적은 줄만 남긴다', () => {
    const rows = items([[' 아메리카노 ', '3,000', '3,500'], ['라떼', '4,000', ''], ['', '', '500'], ['케이크', 'ㅁ', '7,000'], ['', '', '']]);
    expect(costsIn(rows)).toEqual(items([['아메리카노', 3000, 3500], ['케이크', '', 7000]]));
    expect(costsIn(rows, true)).toEqual(items([['아메리카노', '', 3500], ['라떼', '', ''], ['케이크', '', 7000]]));
    expect([costsIn(Array(99).fill(rows[0])).length, costsIn(Array(99).fill(rows[0]), true).length]).toEqual([MANY.items, MANY.menu]);
  });

  it('다음에 만들 때는 마지막에 적은 값이 지금 값으로 채워진다', () => {
    const data = { ...empty(), notes: [{ ...menu, id: 'm' }, make('price', { items: items([['아메리카노', 3500, 4000], ['쑥 라떼', '', 6000]]) })] };
    const again = data => fresh('price', '2027-05-20', data);
    expect(again(data)).toMatchObject({ from: '2027-06-01', items: items([['아메리카노', 4000, ''], ['얼음물', 0, ''], ['쑥 라떼', 6000, '']]) });
    expect(fresh('menu', TODAY, data)).toMatchObject({ from: '', items: items([['커피', '', ''], ['아메리카노', '', 4000], ['얼음물', '', 0], ['쑥 라떼', '', 6000]]) });
    expect(again({ ...data, notes: [...data.notes, make('menu', { items: items([['녹차', '', 3000]]) })] }).items).toEqual(items([['녹차', 3000, '']])); // 가격표를 새로 만들면 처음부터다
    expect(again(empty()).items).toEqual([]);
  });

  it('글만 있던 예전 가격 변경 안내문도 그대로 읽는다', () => {
    const old = { id: 'o', what: 'price', wrote: 5, look: { ...LOOK }, title: '가격 변경 안내', text: '재료값이 올라 1월 1일부터 일부 메뉴의 값이 바뀝니다.' };
    const [note] = clean({ ...empty(), notes: [old] }).notes;
    expect(note).toEqual({ ...old, from: '', items: [] });
    expect(show(note)).toMatchObject({ title: old.title, lead: '', main: null, text: old.text });
    expect(message(note, '보기카페')).toBe(`[보기카페] 가격 변경 안내\n${old.text}`);
  });
});

describe('휴무 달력', () => {
  const january = more => make('month', { month: '2027-01', weekly: [1], flips: [], says: [], ...more });

  it('20일부터는 다음 달 것을 만든다', () => {
    expect([fresh('month', '2026-12-19', empty()).month, fresh('month', '2026-12-20', empty()).month]).toEqual(['2026-12', '2027-01']);
  });

  it('쉬는 요일에서 누른 날만 거꾸로다', () => {
    const note = january({ flips: ['2027-01-01', '2027-01-25'] });
    expect(['2027-01-01', '2027-01-04', '2027-01-05', '2027-01-25'].map(day => isOff(note, day))).toEqual([true, true, false, false]);
    expect(show(note).lead).toBe('매주 월요일, 1일(금) 쉽니다. 25일(월)은 엽니다.');
  });

  it('쉬는 날이 없거나 너무 많을 때의 말', () => {
    expect(show(january({ weekly: [] })).lead).toBe('쉬는 날 없이 엽니다.');
    expect(show(january({ weekly: [], flips: ['2027-01-14'] })).lead).toBe('14일(목) 쉽니다.');
    expect(show(january({ weekly: [0, 1] })).lead).toBe('매주 월, 일요일 쉽니다.');
    expect(show(january({ flips: ['05', '06', '07', '08', '12', '13'].map(d => `2027-01-${d}`) })).lead).toBe('색칠한 날은 쉽니다.');
  });

  it('달력의 칸: 앞뒤는 비고, 시간이 다른 날은 여는 날에만 적힌다', () => {
    const rows = weeksOf(january({ says: [{ day: '2027-01-24', say: '18시까지' }, { day: '2027-01-04', say: '15시까지' }] }));
    expect([rows.length, rows.every(row => row.length === 7), rows.flat().filter(Boolean).length]).toEqual([6, true, 31]);
    expect(rows[0].map(one => one?.n ?? 0)).toEqual([0, 0, 0, 0, 0, 1, 2]);
    expect([rows[4][0].say, rows[1][1].say, rows[1][1].off]).toEqual(['18시까지', '', true]);
    expect([rows[0][5].tone, rows[0][6].tone, rows[1][0].tone, rows[1][2].tone]).toEqual(['sun', 'sat', 'sun', '']); // 1일은 새해라 빨갛다
  });

  it('달마다 날 수가 맞다', () => {
    expect(['2027-01', '2027-02', '2027-04', '2027-12', '2028-02'].map(lastDay)).toEqual([31, 28, 30, 31, 29]);
  });

  it('글로 복사하면 쉬는 날과 여는 날과 시간이 다른 날이 줄마다 있다', () => {
    expect(message(january({ flips: ['2027-01-14', '2027-01-25'], says: [{ day: '2027-01-24', say: '18시까지' }] }), '보기카페')).toBe([
      '[보기카페] 1월 휴무 안내', '쉬는 날: 매주 월요일, 14일(목)', '문을 여는 날: 25일(월)', '시간이 다른 날: 24일(일) 18시까지', '이용에 참고해 주세요.',
    ].join('\n'));
    expect(message(january({ weekly: [], text: '' }), '')).toBe('1월 휴무 안내\n쉬는 날 없이 엽니다.');
  });
});

describe('며칠 쉬기', () => {
  it('명절은 이어진 빨간 날까지 채워진다', () => {
    expect([holidayOf('새해 첫날', TODAY), holidayOf('설날', TODAY), holidayOf('추석', TODAY), holidayOf('성탄절', TODAY)]).toEqual([
      { from: '2027-01-01', to: '2027-01-01' }, { from: '2027-02-06', to: '2027-02-09' }, { from: '2027-09-14', to: '2027-09-16' }, { from: '2026-12-25', to: '2026-12-25' },
    ]);
    expect(holidayOf('설날', '2027-02-08')).toBe(null); // 지났고, 다음 해 것은 아직 모른다
    expect(fresh('seol', '2027-03-02', empty())).toMatchObject({ from: '2027-03-03', to: '2027-03-03' });
  });

  it('쉬는 날들과 다시 여는 날을 적는다', () => {
    const seol = make('seol', { at: '10:00' });
    expect([show(seol).lead, show(seol).more]).toEqual(['2월 6일(토) ~ 2월 9일(화)', '2월 10일(수) 오전 10시부터 문을 엽니다']);
    expect(strip(seol)).toBe('6토휴무 7일휴무 8월휴무 9화휴무 10수영업');
    expect(message(seol, '')).toBe('설날 휴무 안내\n2월 6일(토) ~ 2월 9일(화).\n2월 10일(수) 오전 10시부터 문을 엽니다.\n새해 복 많이 받으시고, 가족과 함께 따뜻한 설 보내세요.');
  });

  it('하루, 달을 넘길 때, 엿새가 넘을 때', () => {
    expect(show(make('stop', { from: '2027-01-14', to: '2027-01-14' })).lead).toBe('1월 14일(목) 하루 쉽니다');
    expect(strip(make('stop', { from: '2027-01-30', to: '2027-02-01' }))).toBe('30토휴무 31일휴무 2/1월휴무 2화영업');
    expect(strip(make('stop', { from: '2027-01-28', to: '2027-01-31' }))).toBe('28목휴무 29금휴무 30토휴무 31일휴무 2/1월영업');
    expect(strip(make('summer', { from: '2027-07-26', to: '2027-07-30' }))).toBe('26월휴무 27화휴무 28수휴무 29목휴무 30금휴무 31토영업');
    expect(strip(make('summer', { from: '2027-07-26', to: '2027-08-01' }))).toBe('26월휴무 7일 동안 8/1일휴무 2월영업');
    expect(strip(make('summer', { from: '2027-07-26', to: '2027-08-08' }))).toBe('26월휴무 14일 동안 8/8일휴무 9월영업');
  });

  it('언제 열지 모르면 날짜를 지어내지 않는다', () => {
    const note = make('works', { from: '2027-01-05', to: '' });
    expect([show(note).lead, show(note).more, show(note).main]).toEqual(['1월 5일(화)부터 당분간 쉽니다', '다시 여는 날은 정해지는 대로 알려 드리겠습니다', null]);
  });

  it('여는 시각을 말로', () => {
    const more = at => show(make('stop', { from: '2027-01-14', to: '2027-01-14', at })).more;
    expect(['', '00:30', '05:00', '09:00', '12:00', '12:30', '18:00'].map(more).map(str => str.replace('1월 15일(금)', '').replace('부터 문을 엽니다', '').trim())).toEqual(['', '밤 12시 30분', '새벽 5시', '오전 9시', '낮 12시', '낮 12시 30분', '오후 6시']);
  });
});

describe('영업시간', () => {
  const open = more => make('hours', { lines: [{ days: [2, 3, 4], from: '11:00', to: '21:00' }, { days: [5, 6, 0], from: '11:00', to: '00:00' }], ...more });

  it('요일을 짧은 말로', () => {
    expect([[1, 2, 3, 4, 5, 6, 0], [1, 2, 3, 4, 5], [6, 0], [2, 3, 4, 5], [5, 6, 0], [1, 3, 5], [1, 2], [0]].map(weekWord)).toEqual(['매일', '평일', '주말', '화 ~ 금', '금 ~ 일', '월, 수, 금', '월, 화', '일요일']);
  });

  it('고르지 않은 요일은 쉬는 날로 나온다', () => {
    expect(rowsOf(open({ rest: ['15:00', '16:30'], last: '20:30' }))).toEqual([['화 ~ 목', '11:00 ~ 21:00'], ['금 ~ 일', '11:00 ~ 24:00'], ['월요일', '쉽니다', 'off'], ['브레이크타임', '15:00 ~ 16:30'], ['마지막 주문', '20:30']]);
    expect(rowsOf(open({ way: 'ko', last: '20:30' })).map(([, value]) => value)).toEqual(['오전 11시 ~ 오후 9시', '오전 11시 ~ 밤 12시', '쉽니다', '오후 8시 30분']);
  });

  it('하루 종일 여는 가게와 새벽까지 여는 가게', () => {
    expect(rowsOf(open({ lines: [{ days: [0, 1, 2, 3, 4, 5, 6], from: '00:00', to: '00:00' }] }))).toEqual([['매일', '24시간']]);
    expect(rowsOf(open({ lines: [{ days: [0, 1, 2, 3, 4, 5, 6], from: '18:00', to: '02:00' }], way: 'ko' }))).toEqual([['매일', '오후 6시 ~ 새벽 2시']]);
  });

  it('쉬는 요일을 아는 가게면 그 요일을 빼고 시작하고, 전에 만든 것이 있으면 이어 쓴다', () => {
    expect(fresh('hours', TODAY, { ...empty(), weekly: [1] }).lines.map(({ days }) => days)).toEqual([[2, 3, 4, 5], [6, 0]]);
    expect(fresh('hours', TODAY, { ...empty(), weekly: [6, 0] }).lines.map(({ days }) => days)).toEqual([[1, 2, 3, 4, 5]]);
    const last = open({ last: '20:30' });
    expect(fresh('hours', TODAY, { ...empty(), notes: [last] })).toMatchObject({ lines: last.lines, last: '20:30' });
  });
});

describe('CCTV 와 와이파이', () => {
  it('안내판에 법에서 적으라고 한 것이 모두 있다', () => {
    const note = make('cctv', { tel: '02-123-4567' });
    expect(rowsOf(note)).toEqual([['설치 목적', '범죄 예방, 시설 안전'], ['설치 장소', '매장 안'], ['촬영 범위', '매장 안 전체, 계산대, 출입문'], ['촬영 시간', '24시간'], ['관리책임자 연락처', '02-123-4567']]);
    expect([show(note).title, show(note).lead, note.look.size]).toEqual(['CCTV 촬영 중', '범죄 예방, 시설 안전을 위해 촬영하고 있습니다', 'a4']);
  });

  it('관리를 맡긴 회사는 있을 때만 안내판과 방침에 적힌다', () => {
    expect(rowsOf(make('cctv', { firm: '보기보안 1588-0000' })).at(-1)).toEqual(['관리를 맡은 곳', '보기보안 1588-0000']);
    expect(message(make('policy', { firm: '보기보안 1588-0000' }), '')).toContain('관리를 맡은 곳: 보기보안 1588-0000');
    expect([message(make('cctv'), ''), message(make('policy'), '')].filter(words => words.includes('관리를 맡은 곳'))).toEqual([]);
  });

  it('카메라가 읽는 글: 뜻이 있는 글자 앞에는 \\ 가 붙는다', () => {
    expect(wifiText({ ssid: 'bogi_cafe_5G', pass: 'coffee1234' })).toBe('WIFI:T:WPA;S:bogi_cafe_5G;P:coffee1234;;');
    expect(wifiText({ ssid: '카페;"보기"', pass: 'a:b,c\\d1' })).toBe('WIFI:T:WPA;S:카페\\;\\"보기\\";P:a\\:b\\,c\\\\d1;;');
    expect(wifiText({ ssid: '손님용', pass: '' })).toBe('WIFI:T:nopass;S:손님용;;');
  });

  it('비밀번호가 없으면 없다고 적고, QR 을 빼면 표만 나온다', () => {
    const note = make('wifi', { ssid: '손님용' });
    expect(show(note).main).toMatchObject({ type: 'qr', rows: [['이름', '손님용'], ['비밀번호', '없음']] });
    expect(show({ ...note, qr: false }).main.type).toBe('table');
  });
});

describe('CCTV 운영·관리 방침', () => {
  const policy = more => make('policy', { cams: '매장 안 2대', boss: '홍길동, 대표', tel: '02-123-4567', care: ['log', 'lock'].sort(), ...more });

  it('시행령에서 적으라고 한 여덟 가지가 차례대로 있고, 비어 있는 것이 없다', () => {
    const clauses = clausesOf(policy());
    expect(clauses.map(([name]) => name)).toEqual(['설치 근거와 목적', '설치 대수와 위치, 촬영 범위', '관리책임자와 영상을 볼 수 있는 사람', '촬영 시간, 보관 기간과 장소, 처리 방법', '영상을 확인하는 방법과 장소', '영상을 보여 달라는 요구가 있을 때', '영상을 지키는 방법', '그 밖에 지키는 것']);
    expect(clauses.every(([, lines]) => lines.length && lines.every(line => line.trim()))).toBe(true);
    expect(clauses.flat(2).join(' ')).not.toMatch(/undefined|NaN|: *$/);
    const words = message(policy(), '보기카페');
    for (const one of ['매장 안 2대', '홍길동, 대표 (연락처 02-123-4567)', '찍은 날부터 30일', '매장 안 녹화기', '담당 부서: 따로 두지 않음', '2026년 12월 23일부터']) {
      expect(words).toContain(one);
    }
    expect(words.match(/^\d\. /gm)).toHaveLength(8);
  });

  it('근거는 고른 목적에 맞는 호만 적는다', () => {
    const ground = why => clausesOf(policy({ why }))[0][1][0].match(/제1항 (.*)에 따라/)[1];
    expect([[WHY[0]], [WHY[1]], [WHY[2], WHY[1]], WHY].map(ground)).toEqual(['제2호', '제3호', '제3호', '제2호와 제3호']);
  });

  it('지키는 방법은 하고 있다고 누른 것만 적는다', () => {
    const kept = care => clausesOf(policy({ care }))[6][1];
    expect(kept(['away'])).toEqual([CARE.away[1]]);
    expect(kept(['log', 'lock'])).toEqual([CARE.lock[1], CARE.log[1]]);
  });

  it('안내판과 방침은 같은 것을 두 번 묻지 않는다', () => {
    const sign = make('cctv', { tel: '02-123-4567', range: '계산대', firm: '보기보안', where: '입구', text: '안내판에만 적은 말' });
    const next = fresh('policy', TODAY, { ...empty(), notes: [make('stop'), sign] });
    expect(next).toMatchObject({ tel: '02-123-4567', range: '계산대', firm: '보기보안', where: '입구', cams: '', days: 30, text: '' });
    const whole = policy({ range: '창고', days: 14, text: '방침에만 적은 말' });
    expect(fresh('cctv', TODAY, { ...empty(), notes: [whole] })).toMatchObject({ range: '창고', tel: '02-123-4567', text: '' });
    expect(fresh('cctv', TODAY, { ...empty(), notes: [whole] })).not.toHaveProperty('days');
    // 같은 것을 또 만들면 전에 적은 것을 이어 쓰되, 시행하는 날은 새로 만드는 날이다
    expect(fresh('policy', '2027-01-04', { ...empty(), notes: [whole, sign] })).toMatchObject({ range: '창고', days: 14, cams: '매장 안 2대', from: '2027-01-04' });
  });
});

describe('인사', () => {
  it('해의 이름과 띠가 맞다', () => {
    expect([1984, 2023, 2024, 2026, 2027, 2028].map(ganji)).toEqual(['갑자', '계묘', '갑진', '병오', '정미', '무신']);
    expect([2026, 2027, 2028, 2039].map(year => scenesOf({ year }).includes('sheep'))).toEqual([false, true, false, true]);
    expect(scenesOf({ year: 2026 })).toEqual(Object.keys(SCENES).filter(key => !SCENES[key].only));
  });

  it('칠월부터는 오는 해의 인사이고, 연말 인사는 가는 해를 적는다', () => {
    const years = day => ['hello', 'lunar', 'thanks'].map(what => fresh(what, day, empty()).year);
    expect(['2026-12-24', '2027-01-04', '2027-06-30', '2027-07-01'].map(years)).toEqual([[2027, 2027, 2026], [2027, 2027, 2026], [2027, 2027, 2026], [2028, 2028, 2027]]);
  });

  it('맨 윗줄은 해의 이름까지 적거나, 해만 적거나, 뺀다', () => {
    expect(leadsOf(make('hello'))).toEqual([['all', '2027년 정미년 새해'], ['year', '2027년 새해'], ['none', '빼기']]);
    expect(leadsOf(make('lunar'))[0][1]).toBe('2027년 정미년 설날');
    expect(leadsOf(make('thanks'))).toEqual([['all', '2026년을 보내며'], ['none', '빼기']]);
    expect(leadOf(make('hello', { lead: 'none' }))).toBe('');
  });

  it('보내는 사람을 비워 두면 가게 이름이 들어가고, 둘 다 없으면 없다', () => {
    expect([senderOf({ by: '' }, '보기카페'), senderOf({ by: '대표 홍길동 드림' }, '보기카페'), senderOf({ by: '' }, '')]).toEqual(['보기카페 드림', '대표 홍길동 드림', '']);
  });

  it('그림에 들어갈 것과 복사할 글', () => {
    const note = make('hello', { to: '보기상사 사장님께' });
    expect(show(note)).toEqual({ scene: 'sunrise', lead: '2027년 정미년 새해', title: '새해 복 많이 받으세요', to: '보기상사 사장님께', text: WHATS.hello.text, from: '보기카페 드림', foot: 'too-liz.com' });
    expect(message(note, '보기카페')).toBe(`보기상사 사장님께\n새해 복 많이 받으세요.\n${WHATS.hello.text}\n보기카페 드림`);
    expect(message(make('hello', { title: '고맙습니다!', text: '' }), '')).toBe('고맙습니다!');
    expect(show(make('hello'), { foot: false }).foot).toBe('');
  });

  it('다음에 만들 때는 전에 쓴 글과 그림을 이어 쓰되 받는 분은 비어 있고, 해가 바뀌면 띠 그림은 처음 것으로 돌아간다', () => {
    const last = make('hello', { to: '보기상사', by: '대표 드림', title: '고맙습니다', text: '글', lead: 'year', scene: 'sheep' });
    const data = { ...empty(), notes: [last] };
    expect(fresh('hello', '2027-01-04', data)).toEqual({ title: '고맙습니다', text: '글', year: 2027, lead: 'year', to: '', by: '대표 드림', scene: 'sheep' });
    expect(fresh('hello', '2027-12-20', data)).toMatchObject({ year: 2028, scene: 'sunrise', text: '글' });
    expect(fresh('lunar', TODAY, data)).toMatchObject({ scene: 'pouch', text: WHATS.lunar.text, by: '' });
  });

  it('망가진 것은 맞는 꼴로 고친다', () => {
    const [a, b] = clean({ notes: [{ what: 'hello', year: 'x', lead: 'x', to: '가'.repeat(99), by: null, scene: 'toString' }, { what: 'thanks', year: 2026, scene: 'sheep' }] }).notes;
    expect(a).toMatchObject({ year: 2027, lead: 'all', to: '가'.repeat(MAX.name), by: '', scene: 'sunrise' });
    expect(b).toMatchObject({ year: 2026, scene: 'snow' }); // 양 그림은 양의 해에만 있다
  });
});

describe('제목과 모양', () => {
  it('비워 둔 제목은 정해 둔 것이 나온다', () => {
    expect([titleOf(make('month', { month: '2027-03' })), titleOf(make('seol')), titleOf(make('stop', { title: '하루 쉬어 갑니다' })), titleOf(make('free', { text: '글' }))]).toEqual(['3월 휴무 안내', '설날 휴무 안내', '하루 쉬어 갑니다', '안내']);
  });

  it('명절은 정해 둔 모양으로, 다른 것은 마지막에 쓴 모양으로 시작한다', () => {
    const data = { ...empty(), look: { color: 'pink', font: 'plain', size: 'tall' } };
    expect([lookOf('stop', data), lookOf('seol', data)]).toEqual([{ color: 'pink', font: 'plain', size: 'square' }, { color: 'red', font: 'batang', size: 'square' }]);
    expect(lookOf('seol', { ...data, notes: [make('seol', { look: { color: 'gray', font: 'black', size: 'a4' } })] })).toEqual({ color: 'gray', font: 'black', size: 'a4' });
  });

  it('작은 글씨는 뺄 수 있다', () => {
    expect([show(make('stop')).foot, show(make('stop'), { foot: false }).foot]).toEqual(['안내문 만들기 too-liz.com', '']);
  });
});

describe('망가진 자료', () => {
  it('모르는 것은 빼고 나머지는 맞는 꼴로 고친다', () => {
    const { notes, ...rest } = clean({ shop: '가'.repeat(99), foot: 0, look: { color: 'x' }, weekly: [9, 1, '2'], notes: [null, { what: 'toString' }, { what: 'month', month: '2027-13', weekly: 'x', flips: ['x', '2027-01-02', '2027-01-02'], says: [{ day: '2027-01-02', say: 3 }, 'x'] }, { what: 'off' }, { what: 'stop', from: '2027-01-09', to: '2027-01-02', at: '25:00' }, { what: 'hours' }, { what: 'cctv', why: ['화재 예방', '구경'], tel: 7 }, { what: 'wifi', ssid: 'a'.repeat(99) }] });
    expect(rest).toEqual({ shop: '가'.repeat(MAX.shop), foot: true, look: LOOK, weekly: [1] });
    expect(notes.map(({ what }) => what)).toEqual(['month', 'stop', 'hours', 'cctv', 'wifi']);
    expect(notes[0]).toMatchObject({ month: '2027-01', weekly: [], flips: ['2027-01-02'], says: [{ day: '2027-01-02', say: '' }], title: '', text: '' });
    expect(notes[1]).toMatchObject({ from: '2027-01-09', to: '2027-01-09', at: '' });
    expect(notes[2]).toMatchObject({ lines: [{ days: [], from: '', to: '' }], rest: ['', ''], last: '', way: '24' });
    expect(notes[3]).toMatchObject({ why: ['화재 예방'], tel: '' });
    expect([notes[4].ssid.length, notes[4].qr]).toEqual([MAX.ssid, true]);
    notes.forEach(note => expect(() => [show(note), message(note, '')]).not.toThrow());
    expect(clean({ notes: [{ what: 'policy', days: 0, care: ['x', 'log'], from: '2027-02-30', why: 'x', boss: null }] }).notes[0]).toMatchObject({ days: '', care: ['log'], from: '2027-01-01', why: [], boss: '' });
  });

  it('너무 많으면 옛것부터 빠진다', () => {
    const { notes } = clean({ notes: Array.from({ length: MANY.notes + 3 }, (_, i) => ({ what: 'free', id: String(i) })) });
    expect([notes.length, notes[0].id]).toEqual([MANY.notes, '3']);
  });
});

describe('쪽에 적은 문구', () => {
  it('날짜와 요일이 2027년 달력과 맞다', async () => {
    const { shopNotice } = await import('../shop-notice.mjs');
    const html = shopNotice({ script: '', css: '' });
    const words = html.slice(html.indexOf('휴무 안내 문구</h2>'), html.indexOf('자주 묻는 것'));
    let month = '';
    const all = [...words.matchAll(/(?:(\d+)월 )?(\d+)일\(([일월화수목금토])\)/g)];
    expect(all.length).toBeGreaterThan(9);
    for (const [str, m, d, week] of all) {
      month = m ?? month; // 달이 없으면 앞에 적은 달이다
      expect([str, weekday(`2027-${month.padStart(2, '0')}-${d.padStart(2, '0')}`)]).toEqual([str, week]);
    }
  });
});
