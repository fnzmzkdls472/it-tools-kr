// 안내 글의 문자와 날짜가 도구에서 나오는 것과 같은지 본다
import { describe, expect, it } from 'vitest';
import forms from '../../guide/laundry-and-repair-receipt-forms.mjs';
import guide, { LAST, TOLD } from '../../guide/unclaimed-laundry-notice.mjs';
import { TRADES, empty, isLong, lastText, newTicket, readyText } from './model.js';

const shop = { ...empty().shop, trade: 'wash', name: '보기세탁소', phone: '02-123-4567' };
const ticket = { ...newTicket(), no: '37', items: [{ name: '코트', work: '드라이', qty: 1, price: 18000 }], ready: TOLD, told: TOLD };
const html = guide.blocks.map(b => b.html).join('\n');
const texts = [...html.matchAll(/<li><p>(.*?)<\/p><div>/g)].map(([, text]) => text.replaceAll('<br>', '\n').replace(/<\/?mark>/g, ''));

describe('찾아가지 않는 세탁물 안내 글', () => {
  it('다 됐을 때와 마지막으로 알릴 때의 글이 도구의 글과 같다', () => {
    expect(texts).toContain(readyText(ticket, shop));
    expect(texts).toContain(lastText(ticket, shop, LAST));
  });

  it('30일이 지났다고 적은 날부터 도구도 오래된 것으로 본다', () => {
    expect([isLong(ticket, '2027-03-18'), LAST, isLong(ticket, LAST)]).toEqual([false, '2027-03-19', true]);
    expect(html).toContain('4월 3일부터');
    expect(html).toContain('2월 24일부터');
  });
});

describe('인수증과 접수증 안내 글', () => {
  it('인수증에 적으라고 한 말이 세탁소의 정해 둔 말에 들어 있다', () => {
    const [, words] = forms.blocks[0].html.match(/'(세탁업 표준약관[^']*)'라고 적어/);
    expect(TRADES.wash.rules.startsWith(words)).toBe(true);
  });
});
