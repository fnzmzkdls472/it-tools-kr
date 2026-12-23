import { describe, expect, it } from 'vitest';
import { calc } from './calc.js';
import { build } from './form.js';
import { fill, hangul } from './look.js';
import { tiny } from './tiny.mjs';

const run = (fields, values) => calc(build(tiny(fields)), values);
const rows = cols => ({ name: '품목', type: 'rows', max: 9, cols });
const PRICE = [{ name: '수량', type: 'number' }, { name: '단가', type: 'money' }, { name: '금액', times: ['수량', '단가'] }];

describe('셈', () => {
  it('곱하고, 줄을 더하고, 뺀다', () => {
    const all = run([
      rows(PRICE),
      { name: '깎은 돈', type: 'money' },
      { name: '합계', add: ['품목.금액', 3000] },
      { name: '남은 돈', less: ['합계', '깎은 돈', 1000] },
    ], { '품목': [{ 수량: 0.5, 단가: 110000 }, { 수량: 3, 단가: 18000 }], '깎은 돈': 9000 });
    expect(all['품목'].map(line => line['금액'])).toEqual([55000, 54000]);
    expect([all['품목.금액'], all['품목.수량'], all['합계'], all['남은 돈']]).toEqual([109000, 3.5, 112000, 102000]);
  });

  it('줄마다 든 사진은 차례로 이어진다', () => {
    const fields = [{ name: '지출', type: 'rows', max: 9, cols: [{ name: '쓴 곳', type: 'text' }, { name: '영수증', type: 'photo' }] }];
    const line = (...영수증) => ({ '쓴 곳': '보기상회', 영수증 });
    expect(run(fields, { 지출: [line('가', '나'), line(), line('다')] })['지출.영수증']).toEqual(['가', '나', '다']);
    expect(run(fields, { 지출: [] })['지출.영수증']).toEqual([]);
  });

  it('적지 않은 것은 0 이 아니라 빈칸이다', () => {
    const fields = [rows(PRICE), { name: '계약금', type: 'money' }, { name: '합계', add: ['품목.금액'] }, { name: '남은 돈', less: ['합계', '계약금'] }];
    const blank = run(fields, { 품목: [{ 수량: null, 단가: 1000 }], 계약금: null });
    expect([blank['품목'][0]['금액'], blank['합계'], blank['남은 돈']]).toEqual([null, null, null]);
    expect(run(fields, { 품목: [{ 수량: 2, 단가: 1000 }], 계약금: null })['남은 돈']).toBe(2000);
    expect(run(fields, { 품목: [{ 수량: 0, 단가: 1000 }], 계약금: null })['합계']).toBe(0);
  });

  it('부가세를 네 가지로 셈한다', () => {
    const tax = vat => ['supply', 'tax', 'total'].map(op => run([{ name: '금액', type: 'money' }, { name: '값', [op]: '금액', vat }], { 금액: 21909 })['값']);
    expect(tax('별도')).toEqual([21909, 2190, 24099]);
    expect(tax('포함')).toEqual([19918, 1991, 21909]);
    expect(tax('없음')).toEqual([21909, null, 21909]);
    const mixed = run([rows([
      { name: '금액', type: 'money' },
      { name: '과세', type: 'pick', options: ['과세', '면세'] },
      { name: '세액', tax: '금액', vat: '별도', free: { 과세: '면세' } },
    ])], { 품목: [{ 금액: 10005, 과세: '과세' }, { 금액: 30000, 과세: '면세' }] });
    expect(mixed['품목'].map(line => line['세액'])).toEqual([1000, 0]);
    expect(mixed['품목.세액']).toBe(1000);
  });

  it('부가세 방식을 칸에서 고를 수 있고, 원 미만을 버리거나 반올림한다', () => {
    const fields = won => [
      { name: '방식', type: 'pick', options: ['별도', '포함', '없음'] },
      { name: '금액', type: 'money' },
      { name: '세액', tax: '금액', vat: '방식', won },
      { name: '절반', times: ['금액', 0.5], won },
    ];
    expect(run(fields(), { 방식: '별도', 금액: 10005 })).toMatchObject({ 세액: 1000, 절반: 5003 });
    expect(run(fields('반올림'), { 방식: '별도', 금액: 10005 })).toMatchObject({ 세액: 1001, 절반: 5003 });
    expect(run(fields('버림'), { 방식: '포함', 금액: 10005 })).toMatchObject({ 세액: 909, 절반: 5002 });
    expect(run(fields(), { 방식: '', 금액: 10005 })['세액']).toBe(null);
  });

  it('숨은 칸은 적혀 있어도 셈과 종이에 넣지 않는다', () => {
    const fields = [
      { name: '받는 법', type: 'pick', options: ['배달', '찾아감'] },
      { name: '주소', type: 'text', when: { '받는 법': '배달' } },
      { name: '배달비', type: 'money', when: { '받는 법': '배달' } },
      { name: '떡값', type: 'money' },
      { name: '합계', add: ['떡값', '배달비'] },
    ];
    const values = { '받는 법': '배달', '주소': '보기동', '배달비': 3000, '떡값': 20000 };
    expect(run(fields, values)).toMatchObject({ 주소: '보기동', 합계: 23000 });
    expect(run(fields, { ...values, '받는 법': '찾아감' })).toMatchObject({ 주소: '', 합계: 20000 });
  });

  it('조건에 제 이름을 쓰면, 그렇게 적혀 있는 동안에는 숨지 않는다', () => {
    const fields = [rows([{ name: '과세', type: 'pick', options: ['과세', '면세'], when: [{ 켬: true }, { 과세: '면세' }] }])];
    const picked = 켬 => run([{ name: '켬', type: 'pick', options: ['예'] }, ...fields], { 켬, 품목: [{ 과세: '과세' }, { 과세: '면세' }] })['품목'].map(line => line['과세']);
    expect([picked('예'), picked('')]).toEqual([['과세', '면세'], ['', '면세']]);
  });

  it('수량끼리 셈한 것은 돈이 아니라 소수다', () => {
    const form = build(tiny([rows([{ name: '가로', type: 'number' }, { name: '세로', type: 'number' }, { name: '넓이', times: ['가로', '세로'] }])]));
    const size = (가로, 세로) => calc(form, { 품목: [{ 가로, 세로 }] })['품목'][0]['넓이'];
    expect(size(1.2, 0.35)).toBe(0.42);
    expect([size(24.09, 19.65), size(5.455, 8.1), size(1.005, 0.5)]).toEqual([473.369, 44.186, 0.503]); // 넷째 자리가 5 여도 올린다
  });
});

describe('글 속의 칸', () => {
  const { map } = build(tiny([
    { name: '날', type: 'date' },
    { name: '때', type: 'time' },
    { name: '돈', type: 'money' },
    { name: '방법', type: 'pick', options: ['현금', '카드'] },
    { name: '딸린 것', type: 'many', options: ['충전기', '상자'] },
    { name: '서명', type: 'sign' },
    { name: '이름', type: 'text' },
  ]));
  const all = { '날': '2026-01-05', '때': '14:05', '돈': 1234567, '방법': '카드', '딸린 것': ['상자'], '서명': { at: '2026-01-05T09:00' }, '이름': '' };
  const say = (text, more) => fill(text, map, { ...all, ...more });

  it('날짜와 시각', () => {
    expect(say('{날}')).toBe('2026년 1월 5일');
    expect(say('{날:YY.MM.DD (W)}')).toBe('26.01.05 (월)');
    expect(say('{때} / {때:HH:mm}')).toBe('오후 2시 5분 / 14:05');
    expect(say('{때}', { 때: '00:30' })).toBe('오전 12시 30분');
    expect(say('{때}', { 때: '10:00' })).toBe('오전 10시');
    expect(say('{때:HH시 mm분}', { 때: '09:00' })).toBe('09시');
    expect(say('{서명}')).toBe('2026년 1월 5일 오전 9시');
  });

  it('돈', () => {
    expect(say('{돈} {돈:#원} {돈:0}')).toBe('1,234,567 1,234,567원 1234567');
    expect(say('{돈:일금 한글원정}')).toBe('일금 백이십삼만사천오백육십칠원정');
    expect(say('{돈:#원;돌려드릴 돈 #원}', { 돈: -5000 })).toBe('돌려드릴 돈 5,000원');
    expect(say('{돈:#원}', { 돈: null })).toBe('');
    expect(say('{돈:#원}', { 돈: 0 })).toBe('0원');
  });

  it('고른 것과 빈칸', () => {
    expect(say('{방법} {방법=현금}{방법=카드}')).toBe('카드 ○');
    expect(say('{방법=현금:■□} 현금 {방법=카드:■□} 카드')).toBe('□ 현금 ■ 카드');
    expect(say('{딸린 것:□}')).toBe('□\u00A0충전기  ■\u00A0상자');
    expect(say('{이름|(이름)}')).toBe('(이름)');
    expect(say('{방법:□}', { 방법: '' })).toBe('□\u00A0현금  □\u00A0카드');
  });

  it('금액을 한글로', () => {
    const right = { 0: '영', 10: '십', 1100: '천백', 10000: '일만', 110000: '십일만', 301000: '삼십만천', 100000000: '일억', 1010010001: '십억천일만일' };
    for (const [n, word] of Object.entries(right)) {
      expect(hangul(Number(n))).toBe(word);
    }
    expect(hangul(-5000)).toBe('마이너스 오천');
    expect([hangul(1234.5), hangul(0.4), hangul(1e16)]).toEqual(['천이백삼십사', '영', '일경']);
  });
});
