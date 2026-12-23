// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { page } from './leave.mjs';
import { openPage } from './open.js';

const TODAY = '2027-05-18';
let html;
beforeAll(async () => {
  html = await page();
});

function open(cells = {}, picks = [], options) {
  const p = openPage(html, '/calc/annual-leave', TODAY, options);
  picks.forEach(id => p.check(id));
  for (const [id, value] of Object.entries(cells)) {
    p.write(id, value);
    p.$(id).blur();
  }
  return p;
}
const lines = (p, id = 'lines') => [...p.$(id).children].map(x => x.textContent.replaceAll('\u00A0', ' '));
const why = p => [...p.$('why').children].map(x => x.textContent.replaceAll('\u00A0', ' '));
const rows = p => [...p.$('grants').children].map(x => `${x.className}|${[...x.children].map(td => td.textContent.replaceAll('\u00A0', ' ')).join('|')}`);
const FULL = { hire: '2024-03-04', used: '3.5' };

describe('지금 남은 연차', () => {
  it('처음에는 입사일을 물어보고 예시를 보인다', () => {
    const p = open();
    expect(p.say('wait')).toBe('입사일을 골라 주세요.');
    expect([p.say('hire-text'), p.say('at-text')]).toEqual(['날짜 고르기', '2027년 5월 18일 (화)']);
    expect(['example', 'out', 'mine', 'basis-help'].map(p.seen)).toEqual([true, false, false, false]);
    expect(p.noise).toEqual([]);
  });

  it('입사일만 골라도 생긴 연차와 없어지는 날이 나온다', () => {
    const p = open({ hire: '2024-03-04' });
    expect([p.say('top-name'), p.say('o-top'), p.say('o-when')]).toEqual(['지금까지 생긴 연차', '16일', '2028년 3월 3일까지']);
    expect(lines(p)).toEqual(['생긴 연차3년을 채워 15일 + 1일', '16일', '다음에 생기는 연차2028년 3월 4일에', '16일']);
    expect(p.$('used-help').textContent.replaceAll('\u00A0', ' ')).toBe('2027년 3월 4일부터 쓴 날만 적으세요. 반차는 0.5입니다.');
    expect(rows(p)).toEqual([
      'gone|2024년 4월 4일부터 달마다|1일씩 11번|2025년 3월 3일',
      'gone|2025년 3월 4일|15일|2026년 3월 3일',
      'gone|2026년 3월 4일|15일|2027년 3월 3일',
      'now|2027년 3월 4일|16일|2028년 3월 3일',
      '|2028년 3월 4일|16일|2029년 3월 3일',
      '|2029년 3월 4일|17일|2030년 3월 3일',
    ]);
  });

  it('쓴 날과 월급을 적으면 남은 날과 돈이 나오고, 보낼 글이 만들어진다', async () => {
    const p = open({ ...FULL, month: '3000000' });
    expect([p.say('top-name'), p.say('o-top')]).toEqual(['남은 연차', '12.5일']);
    expect(lines(p).slice(2)).toEqual(['쓴 연차', '3.5일', '남은 연차', '12.5일', '하루치 통상임금3,000,000원 ÷ 209시간 × 8시간', '114,833원', '남은 연차를 돈으로 주면', '1,435,407원', '다음에 생기는 연차2028년 3월 4일에', '16일']);
    await p.press('copy');
    expect(p.clipboard).toEqual([[
      '연차 계산입니다.',
      '',
      '입사일: 2024년 3월 4일',
      '계산한 날: 2027년 5월 18일',
      '연차를 세는 기준: 입사일',
      '연차 기간: 2027년 3월 4일부터 2028년 3월 3일까지',
      '생긴 연차: 16일',
      '쓴 연차: 3.5일',
      '남은 연차: 12.5일',
      '남은 연차를 돈으로 주면: 3,000,000원 ÷ 209시간 × 8시간 × 12.5일 = 1,435,407원',
      '다음에 생기는 연차: 2028년 3월 4일에 16일',
      '',
      '근로기준법 제60조로 계산했습니다. 회사 규칙이 더 좋으면 그것을 따릅니다.',
      'https://too-liz.com/calc/annual-leave',
    ].join('\n')]);
  });

  it('사용 촉진을 언제 하는지 나온다. 첫해는 두 번으로 나뉜다', () => {
    expect(lines(open({ hire: '2025-01-01' }), 'push-lines')).toEqual(['1차 통지', '2027년 7월 1일 ~ 10일', '2차 통지', '2027년 10월 31일까지']);
    expect(lines(open({ hire: '2027-01-01' }), 'push-lines')).toEqual([
      '1차 통지1년이 되기 석 달 전까지 생긴 것',
      '2027년 10월 1일 ~ 10일',
      '2차 통지1년이 되기 석 달 전까지 생긴 것',
      '2027년 11월 30일까지',
      '1차 통지그 뒤에 생긴 것',
      '2027년 12월 1일 ~ 5일',
      '2차 통지그 뒤에 생긴 것',
      '2027년 12월 21일까지',
    ]);
    expect(lines(open({ hire: '2025-06-25' }), 'push-lines')).toEqual(['1차 통지지났습니다', '2026년 12월 25일 ~ 2027년 1월 3일', '2차 통지지났습니다', '2027년 4월 24일까지']);
    expect(lines(open({ hire: '2025-07-25' }), 'push-lines')[1]).toBe('2027년 1월 25일 ~ 2월 3일');
  });

  it('더 쓴 날은 당겨 쓴 것이라고 말하고 돈을 셈하지 않는다', () => {
    const p = open({ hire: '2027-01-04', used: '6', month: '3000000' });
    expect([p.say('o-top'), why(p)[0]]).toEqual(['-2일', '생긴 날보다 2일 더 썼습니다. 미리 당겨 쓴 것입니다.']);
    expect(p.say('letter')).not.toContain('원');
  });
});

describe('1월 1일에 맞추는 회사', () => {
  it('들어온 다음 해에는 두 가지 연차가 함께 있고 끝나는 날이 다르다', () => {
    const p = open({ hire: '2026-09-14' }, ['january']);
    expect([p.seen('basis-help'), p.say('o-top'), p.say('o-when')]).toEqual([true, '12.5일', '9월 13일, 12월 31일까지']);
    expect(why(p)).toEqual([
      '달마다 생긴 연차는 2027년 9월 13일까지, 1월 1일에 생긴 연차는 12월 31일까지 씁니다.',
      '들어온 해에 다닌 날만큼 준 연차는 반날(0.5일) 자리로 올렸습니다.',
    ]);
    expect(lines(p)[0]).toBe('생긴 연차한 달에 1일씩 8번, 15일 × 109일 ÷ 365일');
    expect(rows(p).slice(0, 2)).toEqual(['now|2026년 10월 14일부터 달마다|1일씩 11번|2027년 9월 13일', 'now|2027년 1월 1일|4.5일|2027년 12월 31일']);
    expect(lines(p, 'push-lines').filter((_, i) => i % 2 === 0)).toEqual(['1차 통지1년이 되기 석 달 전까지 생긴 것', '1차 통지1월 1일에 생긴 것', '2차 통지1년이 되기 석 달 전까지 생긴 것', '1차 통지그 뒤에 생긴 것', '2차 통지그 뒤에 생긴 것', '2차 통지1월 1일에 생긴 것']); // 닥치는 차례
  });

  it('1년이 지나면 달마다 생긴 것이 끝났다고 말한다', () => {
    const p = open({ hire: '2026-03-02' }, ['january']);
    expect([p.say('o-top'), p.say('o-when')]).toEqual(['13일', '2027년 12월 31일까지']); // 15 × 305 ÷ 365 = 12.53
    expect(why(p)[0]).toBe('달마다 생긴 연차는 2027년 3월 1일에 끝났습니다. 1월 1일에 생긴 것만 남았습니다.');
    expect(p.$('used-help').textContent.replaceAll('\u00A0', ' ')).toBe('2027년 3월 2일부터 쓴 날만 적으세요. 반차는 0.5입니다. 그 전에 11일보다 많이 썼으면 넘은 만큼 더하세요.');
  });
});

describe('그만둘 때', () => {
  it('연차수당이 먼저 보이고 14일 안이라고 알려 준다', () => {
    const p = open({ ...FULL, month: '3000000' }, ['quit']);
    expect([p.say('at-name'), p.say('top-name'), p.say('o-top'), p.say('o-when')]).toEqual(['마지막 근무일', '연차수당', '1,435,407원', '그만둔 날부터 14일 안']);
    expect(p.seen('push')).toBe(false);
    expect(lines(p).join()).not.toContain('다음에 생기는');
    expect(rows(p)).toHaveLength(4);
    expect(why(p)).toEqual(['2027년 3월 4일보다 먼저 생긴 연차는 여기에 없습니다. 못 쓰고 돈으로도 못 받은 것이 있으면 따로 받습니다.']);
    expect(p.say('letter')).toContain('못 쓴 연차는 그만둔 날부터 14일 안에 수당으로 줍니다(근로기준법 제36조).');
  });

  it('1년을 하루 앞두고 그만두면 15일이 생기지 않는다고 알려 준다', () => {
    const p = open({ hire: '2026-05-19' }, ['quit']);
    expect([p.say('top-name'), p.say('o-top')]).toEqual(['남은 연차', '11일']);
    expect(why(p)).toEqual(['쓴 연차를 적지 않아서 모두 남은 것으로 계산했습니다.', '5월 18일까지만 일하면 다음 연차 15일은 생기지 않습니다. 생기는 날에도 다니고 있어야 합니다.']);
    expect(open({ hire: '2026-05-18' }, ['quit']).say('o-top')).toBe('15일');
  });

  it('1월 1일로 준 것이 입사일로 센 것보다 적으면 모자란 만큼 더한다', () => {
    const p = open({ ...FULL, month: '3000000' }, ['quit', 'january']);
    // 1월 1일: 11 + 12.5(15 × 303 ÷ 366 = 12.42) + 15 + 15 = 53.5, 입사일: 11 + 15 + 15 + 16 = 57
    expect(why(p)).toContain('1월 1일로 모두 53.5일, 입사일로 세면 57일입니다. 모자란 3.5일도 수당으로 줍니다.');
    expect([p.say('o-top'), lines(p).slice(2, 8)]).toEqual(['1,722,488원', ['쓴 연차', '3.5일', '입사일로 세면 더 줄 날', '3.5일', '남은 연차', '15일']]);
  });

  it('1월 1일로 준 것이 더 많으면 회사 규칙을 보라고 한다', () => {
    const p = openPage(html, '/calc/annual-leave', '2028-02-10');
    p.check('quit');
    p.check('january');
    p.write('hire', '2026-07-01');
    // 1월 1일: 11 + 8(15 × 184 ÷ 365) + 15 = 34, 입사일: 11 + 15 = 26
    expect(why(p)).toContain('1월 1일로 준 것이 입사일로 센 것보다 8일 많습니다. 회사 규칙에 \'그만둘 때 입사일로 다시 센다\'는 말이 없으면 그대로 둡니다.');
  });
});

describe('적은 것을 읽기', () => {
  it('짧게 일하면 시간으로 세고 시급으로 계산한다. 하루 시간만 적으면 닷새로 본다', () => {
    const p = open({ hire: '2024-04-01', used: '2', dh: '4', hour: '10700' });
    expect(lines(p).slice(0, 2)).toEqual(['생긴 연차64시간 ÷ 하루 4시간', '16일']);
    expect(p.say('letter')).toContain('남은 연차를 돈으로 주면: 10,700원 × 4시간 × 14일 = 599,200원');
    p.write('wh', '14');
    expect([p.say('wait'), p.seen('out'), p.seen('mine'), p.seen('example')]).toEqual(['한 주 15시간보다 적게 일하면 법으로 정한 연차가 없습니다.', false, false, true]);
  });

  it.each([['3.5일', '3.5', '12.5일'], ['０.５', '0.5', '15.5일'], ['.25', '0.25', '15.75일'], ['0', '0', '16일']])('쓴 연차 %s 는 %s', (text, shown, left) => {
    const p = open({ hire: '2024-03-04', used: text });
    expect([p.$('used').value, p.say('o-top')]).toEqual([shown, left]);
  });

  it('숫자가 아니면 다시 적어 달라고 한다', () => {
    const p = open({ hire: '2024-03-04', used: '세 번' });
    expect([p.say('used-say'), p.say('wait'), p.seen('out')]).toEqual(['숫자만 적어 주세요. 예: 3.5', '숫자를 다시 적어 주세요.', false]);
  });

  it('옛 입사일도 되고, 해를 두 자리로 적어도 읽는다', () => {
    expect(open({ hire: '1998-06-30' }).say('o-top')).toBe('25일');
    const two = open({ hire: '0098-06-30' });
    expect([two.$('hire').value, two.say('o-top')]).toEqual(['1998-06-30', '25일']);
    const near = open({ hire: '0024-03-04' });
    expect([near.$('hire').value, near.say('o-top')]).toEqual(['2024-03-04', '16일']);
    expect(open({ hire: '1948-01-01' }).say('wait')).toBe('입사일을 골라 주세요.');
  });

  it('입사일이 볼 날보다 뒤면 두 날을 다시 보라고 한다', () => {
    expect(open({ hire: '2027-05-19' }).say('wait')).toBe('입사일이 볼 날보다 뒤입니다. 두 날을 다시 보세요.');
    expect(open({ hire: '2027-05-19' }, ['quit']).say('wait')).toBe('마지막 근무일이 입사일보다 앞섭니다. 두 날을 다시 보세요.');
    expect(open({ hire: '2027-05-18' }).say('o-top')).toBe('0일');
  });
});
