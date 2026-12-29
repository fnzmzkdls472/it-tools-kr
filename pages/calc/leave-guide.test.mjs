// 연차 안내 글, 인쇄할 양식, 엑셀 쪽에 적은 날짜와 금액이 계산기와 같은지 본다. 손으로 적은 숫자라 계산기를 고치면 따로 논다
import { describe, expect, it } from 'vitest';
import guide from '../guide/annual-leave-for-small-companies.mjs';
import schedule from '../guide/how-to-make-staff-schedule.mjs';
import january from '../guide/january-2027-changes.mjs';
import { FILES } from '../files.mjs';
import { PAPERS } from '../papers.mjs';
import { leaveAll, leaveNotice, leaveOne, leaveRequest } from '../../scripts/blank-leave.mjs';
import { after, leave, pay, pools, push, yearly } from './leave-calc.js';

const plain = html => html.replaceAll('\u00A0', ' ').replace(/<br>|<\/(?:td|th|tr|li|p|h\d|div)>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const html = guide.blocks.map(block => block.html).join('\n');
const text = plain([guide.lead, html, ...guide.faq.flat()].join('\n'));
const file = FILES.find(({ key }) => key === 'leave');
const words = plain([file.desc, file.lead, ...file.steps, ...file.does, ...file.not, ...file.faq.flat()].join('\n'));
const forms = [leaveRequest, leaveNotice, leaveOne, leaveAll].map(make => plain(make()));

const day = at => `${Number(at.slice(5, 7))}월 ${Number(at.slice(8))}일`;
const span = ({ from, to }) => `${day(from)}부터 ${from.slice(0, 7) === to.slice(0, 7) ? `${Number(to.slice(8))}일` : day(to)}까지`;

describe('연차 안내 글', () => {
  // 1월 1일에 들어온 사람의 첫해와 그다음 해
  const [first, next] = pools({ hire: '2026-01-01' }, '2027-01-01');
  const [three, one] = push({}, first);
  const [year] = push({}, next);

  it('사용 촉진 통지서를 주는 때가 계산기, 양식의 마지막 쪽과 같다', () => {
    const table = plain(html.slice(html.indexOf('이때 줍니다'), html.indexOf('입사일로 세는 회사는')));
    expect([year, three, one].map(span)).toEqual(['7월 1일부터 10일까지', '10월 1일부터 10일까지', '12월 1일부터 5일까지']);
    [year, three, one].forEach((round) => {
      expect(table).toContain(span(round));
      expect(table).toContain(`${day(round.until)}까지`);
      expect(forms[1]).toContain(`1차 ${span(round)} 2차 ${day(round.until)}까지`);
    });
  });

  it('연차수당 표의 금액이 계산기와 같다', () => {
    const rows = [...html.matchAll(/<tr><td class="r">([\d,]+)원<\/td><td class="r">([\d,]+)원<\/td><td class="r">([\d,]+)원<\/td><\/tr>/g)].map(([, ...cells]) => cells.map(cell => Number(cell.replaceAll(',', ''))));
    expect(rows).toHaveLength(3);
    rows.forEach(([month, a, b]) => expect(pay({ month }, 5)).toMatchObject({ base: 209, one: a, sum: b }));
    expect(text).toContain('209시간');
  });

  it('며칠이 생기는지가 계산기와 같다', () => {
    expect(first.some).toHaveLength(11);
    expect([yearly(1), yearly(2), yearly(3), yearly(4), yearly(5), yearly(40)]).toEqual([15, 15, 16, 16, 17, 25]);
    ['모두 11일', '3년을 채운 날부터 두 해마다 1일씩 더해 25일까지', '달마다 생긴 11일입니다. 15일은 1년을 채운 다음 날에도'].forEach(line => expect(text).toContain(line));
    expect(text).toContain('60시간, 그 사람의 하루로 15일');
    const half = { hire: '2026-01-01', hours: { day: 4, week: 20 } };
    expect(pools(half, '2027-01-01')[1].some[0][1]).toBe(60);
    expect(leave(half, '2027-01-01').got).toBe(15);
  });

  it('사유를 꼭 적으라고 하지 않고, 확정됐는지 모르는 것은 그렇다고 적는다', () => {
    expect(text).toContain('왜 쉬는지는 적지 않아도 됩니다');
    expect(forms[0].match(/.{4}(?:사유|까닭)/g)).toEqual(['바꾸는 까닭']); // 회사가 날을 바꿀 때 적는 칸뿐이다
    [text, words, plain(january.faq.flat().join('\n'))].forEach((page) => {
      expect(page).toMatch(/6월 10일/);
      expect(page).toMatch(/확정됐다는 발표는 아직 찾지 못했습니다/);
    });
  });

  it('지킬 수 없는 말을 하지 않는다', () => {
    [text, words, ...forms].forEach(page => expect(page).not.toMatch(/법적 효력|과태료를 (?:막|피)|수당을 (?:아끼|줄이)|하루만 늦어도/));
  });

  it('양식 네 가지의 쪽 수가 적은 대로다', () => {
    const pages = [leaveRequest, leaveNotice, leaveOne, leaveAll].map(make => make().split('class="page').length - 1 + (make().split('class="wide').length - 1));
    expect(pages).toEqual([2, 5, 1, 1]);
    expect(guide.paperNote).toContain('휴가 신청서는 두 쪽, 사용 촉진 통지서는 다섯 쪽');
    ['dayoff', 'push', 'leave', 'leaves'].forEach(key => expect(PAPERS[key].note).toBeTruthy());
  });
});

describe('연차로 이어지는 길', () => {
  it('엑셀 쪽의 날 수가 맞는다', () => {
    const who = { hire: '2026-07-01', fiscal: true };
    const { part } = pools(who, '2027-01-01')[1];
    expect(words).toContain(`7월 1일에 들어왔으면 ${Math.round(15 * part.days / part.all * 100) / 100}일`);
    expect(after(who.hire, 12)).toBe('2027-07-01');
  });

  it('근무표 글과 새해 글에서 연차로 갈 수 있다', () => {
    [schedule, january].forEach(({ faq }) => expect(faq.flat().join('')).toContain('/guide/annual-leave-for-small-companies'));
    expect(html).toContain('href="/calc/annual-leave"');
    expect(html).toContain('href="/excel/annual-leave"');
  });
});
