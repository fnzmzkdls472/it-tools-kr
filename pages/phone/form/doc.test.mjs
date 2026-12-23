import { describe, expect, it } from 'vitest';
import { blank, clean, copy, mine, missing, newLine, sign, signed, unsign } from './doc.js';
import { build } from './form.js';
import { tiny } from './tiny.mjs';

const NOW = new Date(2026, 11, 22, 15, 5);
const ME = [{ name: '상호', type: 'text', must: true }, { name: '문구', type: 'text', start: '확인했습니다' }];
const FIELDS = [
  { name: '번호', type: 'serial', start: '2026-0009' },
  { name: '날', type: 'date', start: 'today' },
  { name: '때', type: 'time', start: 'now' },
  { name: '건물', type: 'text', start: 'last' },
  { name: '방법', type: 'pick', options: ['배달', '찾아감'], start: '찾아감' },
  { name: '주소', type: 'text', must: true, when: { 방법: '배달' } },
  { name: '품목', type: 'rows', max: 9, must: true, cols: [{ name: '이름', type: 'text', must: true }, { name: '수량', type: 'number', start: 1 }, { name: '값', type: 'money' }, { name: '금액', times: ['수량', '값'] }] },
  { name: '합계', add: ['품목.금액'] },
  { name: '사진', type: 'photo' },
  { name: '서명', type: 'sign' },
];
const form = build(tiny(FIELDS, [], { me: ME }));
const DRAWING = { w: 300, strokes: [[1, 2, 3, 4]] };

describe('새 서류', () => {
  it('처음 값이 들어 있다. 번호는 하나 커지고, 지난번 값을 이어 쓴다', () => {
    expect(blank(form, {}, NOW)).toEqual({ 번호: '2026-0009', 날: '2026-12-22', 때: '15:05', 건물: '', 방법: '찾아감', 주소: '', 품목: [], 사진: [], 서명: null });
    expect(blank(form, { 번호: '2026-0009', 건물: '보기빌딩' }, NOW)).toMatchObject({ 번호: '2026-0010', 건물: '보기빌딩' });
    expect(blank(form, { 번호: 'A99호' }, NOW)['번호']).toBe('A100호');
    expect(newLine(form.map['품목'])).toEqual({ 이름: '', 수량: 1, 값: null });
  });

  it('몇 달 뒤로 시작하는 날짜는 같은 날이고, 그 달에 없는 날이면 그달의 마지막 날이다', () => {
    const next = start => blank(build(tiny([{ name: '다음 점검', type: 'date', start }])), {}, new Date(2027, 0, 31))['다음 점검'];
    expect(['12달 뒤', '1달 뒤', '3달 뒤', '13달 뒤'].map(next)).toEqual(['2028-01-31', '2027-02-28', '2027-04-30', '2028-02-29']);
  });

  it('줄이 정해진 표는 줄마다 칸의 처음 값이 들어 있다', () => {
    const list = build(tiny([{ name: '점검', type: 'rows', cols: [{ name: '항목', type: 'text' }, { name: '결과', type: 'pick', options: ['양호', '불량'], start: '양호' }], fixed: [['항목', '결과'], ['소화기'], ['유도등']] }]));
    expect(blank(list)['점검']).toEqual([{ 항목: '소화기', 결과: '양호' }, { 항목: '유도등', 결과: '양호' }]);
    expect(clean(list)['점검']).toEqual([{ 항목: '소화기', 결과: '' }, { 항목: '유도등', 결과: '' }]); // 빈 종이
  });

  it('오늘에서 며칠이나 몇 달 뒤로 시작하는 날짜. 그달에 없는 날이면 마지막 날이다', () => {
    const last = ['14일 뒤', '12달 뒤', '1달 뒤', '13달 뒤'].map((start, i) => ({ name: `날${i}`, type: 'date', start }));
    expect(Object.values(blank(build(tiny(last)), {}, new Date(2027, 0, 31)))).toEqual(['2027-02-14', '2028-01-31', '2027-02-28', '2028-02-29']);
  });

  it('새 서류의 목록을 고쳐도 정의와 앞 서류는 그대로다', () => {
    const days = build(tiny([{ name: '요일', type: 'many', options: ['월', '화'], start: ['월'] }, { name: '도구', type: 'many', options: ['솔', '빗'], start: 'last' }]));
    const last = { 도구: ['솔'] };
    const doc = blank(days, last);
    doc['요일'].push('화');
    doc['도구'].push('빗');
    expect(blank(days, last)).toEqual({ 요일: ['월'], 도구: ['솔'] });
  });

  it('우리 정보는 아직 적은 적이 없는 칸에만 처음 값을 넣는다', () => {
    expect(mine(form)).toEqual({ 상호: '', 문구: '확인했습니다' });
    expect(mine(form, { 상호: '예시떡집', 문구: '' })).toEqual({ 상호: '예시떡집', 문구: '' });
  });

  it('빈 종이에는 처음 값도 없다', () => {
    expect(clean(form)).toMatchObject({ 날: '', 방법: '', 품목: [], 서명: null });
  });
});

describe('본떠 쓰기', () => {
  const lines = [{ 이름: '떡', 수량: 2, 값: 1000 }];
  const old = { 번호: '2026-0003', 날: '2026-11-01', 때: '09:00', 건물: '보기빌딩', 방법: '배달', 주소: '예시시 1', 품목: lines, 사진: ['data:image/png;base64,AA=='], 서명: { ...DRAWING, at: '2026-11-01T09:00' } };

  it('적은 것은 따라오고 날짜, 번호, 사진, 서명은 새로 한다', () => {
    expect(copy(form, old, { 번호: '2026-0009', 건물: '다른 건물' }, NOW)).toEqual({ 번호: '2026-0010', 날: '2026-12-22', 때: '15:05', 건물: '보기빌딩', 방법: '배달', 주소: '예시시 1', 품목: lines, 사진: [], 서명: null });
  });

  it('once 인 칸은 새 서류처럼 비워 둔다', () => {
    const paid = build(tiny([{ name: '고객', type: 'text' }, { name: '받은 돈', type: 'money', once: true }, { name: '받는 법', type: 'pick', options: ['현금', '이체'], start: '이체', once: true }]));
    expect(copy(paid, { '고객': '이보기', '받은 돈': 50000, '받는 법': '현금' })).toEqual({ '고객': '이보기', '받은 돈': null, '받는 법': '이체' });
  });

  it('줄 표 안의 once 칸도 줄마다 새 서류처럼 비운다. 다른 칸과 앞 서류는 그대로다', () => {
    const goods = build(tiny([{ name: '물건', type: 'rows', max: 9, cols: [{ name: '품목', type: 'text' }, { name: '일련번호', type: 'text', once: true }, { name: '상태', type: 'pick', options: ['새것', '중고'], start: '새것', once: true }] }]));
    const doc = { 물건: [{ 품목: '정수기', 일련번호: 'A-1', 상태: '중고' }, { 품목: '필터', 일련번호: 'B-2', 상태: '새것' }] };
    expect(copy(goods, doc)).toEqual({ 물건: [{ 품목: '정수기', 일련번호: '', 상태: '새것' }, { 품목: '필터', 일련번호: '', 상태: '새것' }] });
    expect(doc['물건'][0]['일련번호']).toBe('A-1');
  });

  it('줄마다 든 사진도 새로 한다', () => {
    const spent = build(tiny([{ name: '지출', type: 'rows', max: 9, cols: [{ name: '영수증', type: 'photo' }, { name: '쓴 곳', type: 'text' }] }]));
    const doc = { 지출: [{ '영수증': ['data:image/png;base64,AA=='], '쓴 곳': '보기주차장' }] };
    expect(copy(spent, doc)).toEqual({ 지출: [{ '영수증': [], '쓴 곳': '보기주차장' }] });
    expect(doc['지출'][0]['영수증']).toHaveLength(1);
    expect(clean(spent, { 지출: [{ 영수증: ['https://example.com/a.png', doc['지출'][0]['영수증'][0]] }] })['지출'][0]['영수증']).toHaveLength(1); // 바깥 그림은 버린다
  });

  it('본뜬 서류의 줄을 고쳐도 앞 서류는 그대로다', () => {
    copy(form, old, {}, NOW)['품목'][0]['값'] = 1;
    expect(old['품목'][0]['값']).toBe(1000);
  });
});

describe('빠진 칸', () => {
  it('화면에 보이는 꼭 적을 칸만, 위에서 아래로 알린다', () => {
    const doc = blank(form, {}, NOW);
    expect(missing(form, { ...mine(form), ...doc })).toEqual([{ name: '상호', label: '상호', mine: true }, { name: '품목', label: '품목', mine: false }]);
    const lines = [{ 이름: '떡', 수량: 1, 값: 1000 }, { 이름: '', 수량: 1, 값: null }];
    expect(missing(form, { 상호: '예시떡집', ...doc, 방법: '배달', 품목: lines })).toEqual([
      { name: '주소', label: '주소', mine: false },
      { name: '품목', label: '품목 2째 줄 이름', mine: false, line: 1, col: '이름' },
    ]);
    expect(missing(form, { 상호: '예시떡집', ...doc, 품목: lines.slice(0, 1) })).toEqual([]);
  });
});

describe('서명', () => {
  const doc = { ...blank(form, {}, NOW), 품목: [{ 이름: '떡', 수량: 2, 값: 1000 }] };
  const done = sign(form, { ...mine(form, { 상호: '예시떡집' }), ...doc }, '서명', DRAWING, NOW);

  it('서명하면 우리 정보까지 그때의 것으로 굳고, 시각이 적힌다', () => {
    expect(signed(doc)).toEqual([]);
    expect(signed(done)).toEqual(['서명']);
    expect(done['서명']).toEqual({ ...DRAWING, at: '2026-12-22T15:05' });
    const later = { ...mine(form, { 상호: '새 이름' }), ...done };
    expect(later).toMatchObject({ 상호: '예시떡집', 문구: '확인했습니다' });
  });

  it('서명을 지우면 나머지는 그대로 두고 지금의 우리 정보를 다시 따른다', () => {
    const undone = unsign(form, done);
    expect(signed(undone)).toEqual([]);
    expect(undone['품목']).toEqual(done['품목']);
    expect({ ...mine(form, { 상호: '새 이름' }), ...undone }['상호']).toBe('새 이름');
  });

  it('서명을 지워도 부가세 방식처럼 셈을 바꾸는 것은 서류의 것으로 남는다', () => {
    const me = [{ name: '상호', type: 'text' }, { name: '부가세', type: 'pick', options: ['별도', '없음'] }, { name: '꼬리말', type: 'pick', options: ['넣기', '빼기'] }];
    const bill = build(tiny([{ name: '값', type: 'money' }, { name: '합계', total: '값', vat: '부가세' }, { name: '서명', type: 'sign' }], [], { me }));
    expect(bill.rules.map(field => field.name)).toEqual(['부가세']);
    expect(bill.ask[0].rules).toEqual(bill.rules);
    const undone = unsign(bill, sign(bill, { 상호: '예시', 부가세: '별도', 꼬리말: '넣기', 값: 1000 }, '서명', DRAWING));
    expect(undone).toEqual({ 부가세: '별도', 값: 1000 });
  });
});

describe('저장했다가 다시 열기', () => {
  it('적은 것이 그대로 나오고, 비어 있는 우리 정보로 지금의 우리 정보를 가리지 않는다', () => {
    const doc = { ...blank(form, {}, NOW), 품목: [{ 이름: '떡', 수량: 2, 값: 1000 }] };
    const again = clean(form, JSON.parse(JSON.stringify(doc)));
    expect(again).toEqual(doc);
    expect({ ...mine(form, { 상호: '예시떡집' }), ...again }['상호']).toBe('예시떡집');
  });
});

describe('판이 바뀐 자료', () => {
  it('새 칸은 비고, 없어진 칸은 버리지 않고, 종류가 바뀐 값은 비운다', () => {
    const old = { 번호: '1', 날: '2026-02-30', 때: '25:00', 방법: '배달', 옛칸: '남김', 품목: [{ 이름: '떡', 수량: '셋', 옛값: 1 }, null], 사진: ['data:image/png;base64,AAAA', 'https://example.com/a.png'], 서명: '글' };
    const now = clean(form, old);
    expect(now).toMatchObject({ 번호: '1', 날: '', 때: '', 건물: '', 방법: '배달', 옛칸: '남김', 서명: null });
    expect(now['품목']).toEqual([{ 이름: '떡', 수량: null, 값: null }]);
    expect(now['사진']).toEqual(['data:image/png;base64,AAAA']);
    expect(clean(form, JSON.parse(JSON.stringify(now)))).toEqual(now);
  });

  it('망가뜨린 서명과 셀 수 없이 큰 수는 버린다', () => {
    const sign = more => clean(form, { 서명: { ...DRAWING, at: '2026-12-22T15:05', ...more } })['서명'];
    expect(sign()).toMatchObject(DRAWING);
    for (const more of [{ at: '어제' }, { w: '300' }, { strokes: ['획'] }, { strokes: [[1, 2, null]] }, { strokes: [Array.from({ length: 2e5 }, () => 1)] }]) {
      expect(sign(more)).toBe(null);
    }
    expect(clean(form, { 품목: [{ 이름: '떡', 수량: 1, 값: 1e300 }] })['품목'][0]['값']).toBe(null);
  });

  it('점검표에 줄이 늘거나 자리를 옮겨도 적은 것이 제 줄로 간다', () => {
    const table = items => build(tiny([{ name: '점검', type: 'rows', cols: [{ name: '항목', type: 'text' }, { name: '결과', type: 'pick', options: ['양호', '불량'] }], fixed: [['항목'], ...items.map(item => [item])] }]));
    const old = { 점검: [{ 항목: '소화기', 결과: '양호' }, { 항목: '유도등', 결과: '불량' }] };
    expect(clean(table(['유도등', '감지기', '소화기']), old)['점검']).toEqual([{ 항목: '유도등', 결과: '불량' }, { 항목: '감지기', 결과: '' }, { 항목: '소화기', 결과: '양호' }]);
    expect(clean(table(['유도등']))['점검']).toEqual([{ 항목: '유도등', 결과: '' }]);
  });
});
