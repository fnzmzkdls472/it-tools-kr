// 화면에 보일 말. 조사와 숫자가 맞는지, 이름과 금액이 새지 않는지
import { describe, expect, it } from 'vitest';
import { addedText, closed, listing, lumpText, monthText, monthly, movedText, offText, title, titleOf, totalText, won } from './words.js';

describe('말', () => {
  it('제목과 달', () => {
    expect([title({ month: '2026-12' }, 6), title({ month: '2026-12', bonus: true }, 1200), title({ month: '' }, 3)]).toEqual(['12월 급여대장에서 6명을 읽었습니다', '12월 상여에서 1,200명을 읽었습니다', '급여대장에서 3명을 읽었습니다']);
    expect([monthText('2026-03'), monthText(''), won(-128400)]).toEqual(['2026년 3월', '', '-128,400원']);
    expect([titleOf({ month: '2026-12', kind: '' }), titleOf({ month: '2026-12', kind: '상여' }), titleOf({ month: '', kind: '' })]).toEqual(['2026년 12월 임금명세서', '2026년 12월 상여 임금명세서', '임금명세서']);
  });
  it('합계 줄과 견준 말', () => {
    expect(totalText({ ok: true, what: 'net', won: 14094570, text: '합계', count: 1 })).toBe('대장의 ‘합계’에 적힌 실지급액 14,094,570원과 같습니다.');
    expect(totalText({ ok: true, what: 'gross', won: 1, text: '소계', count: 3 })).toBe('대장에 적힌 합계 3곳의 지급액 계와 모두 같습니다.');
    expect(totalText({ ok: false, what: 'net', won: 7871890, made: 5332270, text: '이름 없는 줄' })).toBe('대장의 합계 줄에는 실지급액이 7,871,890원인데, 읽은 분들을 더하면 5,332,270원입니다. 빠지거나 두 번 들어간 분이 없는지 보아 주세요.');
    expect(totalText({ ok: false, what: 'cuts', won: 10, made: 5, text: '계' })).toContain('공제액 계가 10원인데');
  });
  it('합계 밖의 항목을 더하거나 뺐다고 알리는 말', () => {
    const [earn, minus] = [{ side: 'earn', text: '상여금', won: 500000 }, { side: 'cut', text: '기숙사비', won: 100000 }];
    const net = { ok: true, what: 'net', won: 14094570 };
    expect(addedText([earn], net)).toBe('대장의 합계에 적힌 실지급액 14,094,570원에 ‘상여금’ 500,000원을 더했습니다.');
    expect(addedText([minus], net)).toBe('대장의 합계에 적힌 실지급액 14,094,570원에서 ‘기숙사비’ 100,000원을 뺐습니다.');
    expect(addedText([earn, minus], net)).toBe('대장의 합계에 적힌 실지급액 14,094,570원에 ‘상여금’ 500,000원을 더하고 ‘기숙사비’ 100,000원을 뺐습니다.');
    expect(addedText([earn], { ...net, what: 'gross' })).toContain('지급액 계 14,094,570원에 ‘상여금’');
    expect([addedText([minus], { ...net, what: 'gross' }), addedText([minus], { ...net, ok: false }), addedText([minus], undefined)]).toEqual(Array(3).fill('대장의 합계에 들어 있지 않은 ‘기숙사비’ 100,000원을 뺐습니다.'));
  });
  it('맞지 않는 까닭', () => {
    expect(offText({ off: [{ what: 'gross', there: 2822250, here: 2772250 }] })).toBe('지급 항목을 더하면 2,772,250원인데 대장의 지급액 계는 2,822,250원입니다.');
  });
  it('짐작해서 정한 칸과 뭉쳐 적은 칸', () => {
    expect(movedText([{ role: 'earn', text: '위생' }, { role: 'cut', text: '신협' }])).toBe('이름만으로 알 수 없는 칸은 합계와 맞춰 보고 정했습니다. ‘위생’을 지급으로, ‘신협’을 공제로 보았습니다. ');
    expect(lumpText(['4대보험', '세금'])).toMatch(/^‘4대보험’, ‘세금’은 여러 가지를/);
  });
  it('많으면 줄여서 센다', () => {
    expect(listing(['가', '나', '다', '라'], n => `${n}명`, 3)).toBe('가, 나, 다, 그 밖에 1명');
  });
  it('못 여는 까닭마다 할 말이 있다', () => {
    ['password', 'pdf', 'picture', 'blank', 'long', 'xls', 'page', 'empty', 'zip', '모르는 까닭'].forEach(why => expect(closed(why), why).toMatch(/[.요]$/));
  });
  it('신청 칸으로 넘기는 글에는 개수만 있다', () => {
    const text = monthly({ people: 12, items: 5, cuts: 7 });
    expect(text).toContain('직원 12명, 지급 항목 5가지, 공제 항목 7가지');
    expect(text).not.toMatch(/\d원|님/);
  });
});
