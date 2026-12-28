// 성 없이 적은 이름: 놓인 자리로 사람을 찾고, 자리가 아닌 말은 사람으로 삼지 않는다
import { describe, expect, it } from 'vitest';
import { rowsOf } from '../../deposit/paste.js';
import { readAll } from './read.js';

const pad = n => String(n).padStart(2, '0');
const at = n => (n === null ? '?' : `${pad(Math.floor(n / 60))}:${pad(n % 60)}`);
const rowsIn = text => text.trim().split('\n').map(line => line.split('|').map(x => x.trim().replaceAll(' / ', '\n')));
const file = texts => ({ name: '2026년 12월 근무.xlsx', sheets: Object.entries(texts).map(([name, text]) => ({ name, state: 'visible', hidden: [], tucked: [], merges: [], rows: rowsIn(text) })) });
const read = text => readAll([file({ Sheet1: text })], { today: '2027-02-01' });
const paste = text => readAll([{ name: '', sheets: [rowsOf(text.trim().replace(/^ +/gm, ''))] }], { today: '2027-02-01' });
const said = ({ people }) => people.map(({ name, days }) => `${name} ${days.map(x => `${x.date.slice(5)} ${x.shifts.map(y => `${at(y.in)}~${at(y.out)}`).join('+')}${x.off ? '쉬는 날' : ''}`).join(', ')}`);
const THREE = ['보기 12-01 09:00~18:00, 12-02 09:00~18:00', '새봄 12-01 12:00~21:00, 12-03 12:00~21:00', '구름 12-02 10:00~19:00, 12-03 10:00~19:00'];

describe('성 없이 적은 이름', () => {
  it('이름이 옆으로 늘어선 표와 아래로 늘어선 표', () => {
    expect(said(read(`
      날짜 | 보기 | 새봄 | 구름
      12/1(화) | 09:00-18:00 | 12:00-21:00 |
      12/2(수) | 09:00-18:00 | | 10:00-19:00
      12/3(목) | | 12:00-21:00 | 10:00-19:00`)).sort()).toEqual([...THREE].sort());
    expect(said(read(`
       | 12/1(화) | 12/2(수) | 12/3(목)
      보기 | 09:00-18:00 | 09:00-18:00 |
      새봄 | 12:00-21:00 | | 12:00-21:00
      구름 | | 10:00-19:00 | 10:00-19:00`))).toEqual(THREE);
  });
  it('달력 칸 안의 이름과 붙여 넣은 글', () => {
    expect(said(read(`
      일 | 월 | 화 | 수 | 목 | 금 | 토
       | | 1 | 2 | 3 | 4 | 5
       | | 보기 9-18 / 새봄 12-21 | 보기 9-18 / 구름 10-19 | 새봄 12-21 / 구름 10-19 | |
      6 | 7 | 8 | 9 | 10 | 11 | 12`))).toEqual(THREE);
    expect(said(paste(`
      2026년 12월
      12/1 보기 9:00-18:00, 새봄 12:00-21:00
      12/2 보기 9:00-18:00, 구름 10:00-19:00
      12/3 새봄 12:00-21:00, 구름 10:00-19:00`))).toEqual(THREE);
  });
  it('묶음의 제목과 시트 이름', () => {
    const [head, a, b] = ['날짜 | 출근 | 퇴근', '12/1 | 09:00 | 18:00\n12/2 | 09:00 | 18:00', '12/1 | 12:00 | 21:00\n12/3 | 12:00 | 21:00'];
    expect(said(read(`보기 12월 근무\n${head}\n${a}\n\n새봄 12월 근무\n${head}\n${b}`))).toEqual(THREE.slice(0, 2));
    expect(said(readAll([file({ 보기: `${head}\n${a}`, 새봄: `${head}\n${b}` })], { today: '2027-02-01' }))).toEqual(THREE.slice(0, 2));
  });
  it('이름표가 있으면 별명과 부르는 말도 사람이다', () => {
    expect(said(read(`
      이름 | 날짜 | 출근 | 퇴근
      점장 | 12/1 | 09:00 | 18:00
      알바1 | 12/1 | 10:00 | 19:00
      BG | 12/1 | 11:00 | 20:00`)).map(x => x.split(' ')[0])).toEqual(['점장', '알바1', 'BG']);
  });
});

describe('이름이 아닌 말', () => {
  it('결재 칸, 근무 이름, 비고의 말은 사람이 아니다', () => {
    const book = read(`
      김보기 | | | 담당 | 점장 | 대표
      날짜 | 구분 | 출근 | 퇴근 | 비고 |
      12/1 | 오픈 | 09:00 | 18:00 | 본사 교육 |
      12/2 | 마감 | 12:00 | 21:00 | 몸살 |
      12/3 | 오픈 | 09:00 | 18:00 | |`);
    expect(said(book)).toEqual(['김보기 12-01 09:00~18:00, 12-02 12:00~21:00, 12-03 09:00~18:00']);
  });
  it('시트 이름의 데이터, 원본은 사람이 아니고, 앞 파일의 이름이 뒤 파일에 남지 않는다', () => {
    const text = '날짜 | 출근 | 퇴근\n12/1 | 09:00 | 18:00';
    expect(readAll([file({ '원본 데이터': text, '통계': '월 | 시간\n12 | 160' })], { today: '2027-02-01' }).people.map(x => x.name)).toEqual(['']);
    read('이름 | 날짜 | 출근 | 퇴근\n홀서빙 | 12/1 | 09:00 | 18:00\n새봄 | 12/1 | 09:00 | 18:00');
    expect(readAll([file({ 새봄: text })], { today: '2027-02-01' }).people.map(x => x.name)).toEqual(['']);
  });
});
