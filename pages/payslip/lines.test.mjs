// 급여대장의 줄이 누구의 것이고, 나란히 적힌 칸이 어느 달의 것인지 알아보기
import { describe, expect, it } from 'vitest';
import { packsOf } from './pay.js';

const TITLE = ['별빛상사 2026년 12월 급여대장'];
const sheet = (rows, more = {}) => ({ name: '12월', state: 'visible', hidden: [], merges: [], rows, ...more });
const packs = (rows, more) => packsOf([sheet(rows, more)], { today: '2026-12-28' });
const read = (rows, more) => packs([TITLE, ...rows], more)[0];
const nets = pack => pack.people.map(x => [x.name, x.made.net, x.state]);
const asked = pack => pack.asks.map(x => [x.text, x.what]);

describe('더한 줄처럼 보이는 사람', () => {
  const HEAD = ['성명', '강사료', '소득세', '지방소득세', '공제합계', '실지급액'];
  const line = (name, won) => [name, won, won * 0.03, won * 0.003, won * 0.033, won * 0.967];
  const lessons = (name, more = []) => read([HEAD, line('김보기', 800000), line('이하늘', 1200000), line(name, 2000000), ...more]);
  it('금액이 위의 분들을 더한 것과 같아도, 부서처럼 끝나는 사람 이름은 말없이 빼지 않고 묻는다', () => {
    ['박은실', '홍길동', '김은조', '이상직', '남궁은실'].forEach((name) => {
      const pack = lessons(name);
      expect([nets(pack).pop(), asked(pack), pack.total]).toEqual([[name, 1934000, 'ok'], [[name, 'line']], undefined]);
    });
  });
  it('하는 일이나 동네를 적은 줄은 묻지 않고 더한 줄로 본다', () => {
    ['전산실', '조리조', '정규직', '방배동', '종로점', '조리부'].forEach((name) => {
      const pack = lessons(name);
      expect([nets(pack).map(x => x[0]), asked(pack), pack.total.text]).toEqual([['김보기', '이하늘'], [], name]);
    });
  });
  it('대장에 합계 줄이 있으면 묻지 않고 그것으로 가린다', () => {
    const [person, sum] = [lessons('박은실', [line('합계', 4000000)]), lessons('박은실', [line('최나무', 900000), line('합계', 2900000)])];
    expect([person, sum].map(x => [x.people.map(y => y.name), asked(x), x.total.ok])).toEqual([[['김보기', '이하늘', '박은실'], [], true], [['김보기', '이하늘', '최나무'], [], true]]);
  });
});
