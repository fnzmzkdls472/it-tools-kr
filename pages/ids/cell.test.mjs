// 칸에 적힌 여러 모양에서 번호를 꺼낸다. 번호는 모두 지어낸 것이다
import { describe, expect, it } from 'vitest';
import { frontless, numberIn, shape } from './cell.js';

describe('번호 꺼내기', () => {
  it.each([
    ['000-12-34560', '0001234560'],
    ['0001234560', '0001234560'],
    [' 000 12 34560 ', '0001234560'],
    ['000.12.34560', '0001234560'],
    ['000–12–34560', '0001234560'], // 다른 줄표
    ['０００－１２－３４５６０', '0001234560'], // 전각
    ['\u200B000-12-34560\uFEFF', '0001234560'], // 안 보이는 글자
    ['\'000-12-34560', '0001234560'],
    ['900101-1234567', '9001011234567'],
    ['000-12-34560 (본점)', '0001234560'],
    ['사업자번호: 000-12-34560', '0001234560'],
    [1234560, '1234560'],
    [9001011234567, '9001011234567'],
  ])('%s', (value, digits) => {
    expect(numberIn(value)).toEqual({ digits });
  });

  it('빈칸과 줄표만 적은 칸은 비어 있는 것이다', () => {
    ['', ' ', '-', '--', '. .', undefined, null, 0].forEach(x => expect(numberIn(x), String(x)).toEqual({ digits: '', state: 'blank' }));
  });

  it('숫자로 잘못 적기 쉬운 글자를 알아본다', () => {
    expect(numberIn('O00-12-34560')).toEqual({ digits: '0001234560', state: 'letter', letters: ['O'] });
    expect(numberIn('00O-l2-3456O')).toEqual({ digits: '0001234560', state: 'letter', letters: ['O', 'l'] });
    expect(numberIn('Oil')).toEqual({ digits: '', state: 'text' });
  });

  it('날짜는 번호가 아니다', () => {
    ['2027-01-04', '2027.1.4', '2027. 1. 4.', '2027/01/04 09:30', '1990-01-01'].forEach(x => expect(numberIn(x), x).toEqual({ digits: '', state: 'text' }));
    expect(numberIn('201-81-00009').digits).toBe('2018100009');
  });

  it('가린 번호, 줄어든 숫자, 둘이 든 칸, 글을 가린다', () => {
    expect(['900101-1******', '900101-*******', '000-**-34560', '900101-1xxxxxx'].map(x => numberIn(x).state)).toEqual(['mask', 'mask', 'mask', 'mask']);
    expect(['8.00E+12', '9.00101E+12', '9E+12'].map(x => numberIn(x).state)).toEqual(['lost', 'lost', 'lost']);
    expect(numberIn('000-12-34560\n000-81-00009').state).toBe('many');
    expect(['000-12-34560, 000-81-00009', '000-12-34560/000-81-00009', '0001234560  0008100009'].map(x => numberIn(x).state)).toEqual(['many', 'many', 'many']);
    expect(numberIn('000-12-34560\n0001234560')).toEqual({ digits: '0001234560' }); // 같은 번호를 두 번 적었다
    expect(numberIn('000-12-34560 / 02-123-4567')).toEqual({ digits: '0001234560' });
    expect(numberIn('900101 / 1234567')).toEqual({ digits: '9001011234567' });
    expect(['미등록', '신규(발급 중)', '해당 없음', true].map(x => numberIn(x).state)).toEqual(['text', 'text', 'text', 'text']);
    expect([-5, 1.5, 1e20].map(x => numberIn(x).state)).toEqual(['text', 'text', 'text']);
  });
});

describe('앞자리의 0', () => {
  it('하이픈이 있어서 0을 넣을 자리를 알 때만 넣는다', () => {
    expect(['30405-3234567', ' 101 - 3234567 ', '900101-1234567', '304053234567', '30405-323456', '30-3234567', 304053234567, ''].map(frontless)).toEqual(['0304053234567', '0001013234567', '', '', '', '', '', '']);
  });
});

describe('모양', () => {
  it('하이픈을 넣고, 화면에서는 주민등록번호의 뒷자리를 가린다', () => {
    expect(shape('biz', '0001234560')).toBe('000-12-34560');
    expect(shape('person', '9001011234567')).toBe('900101-1234567');
    expect(shape('person', '9001011234567', true)).toBe('900101-1******');
    expect(shape('firm', '0000110000001', true)).toBe('000011-0000001');
  });

  it('자릿수가 다른 것은 있는 만큼만 보인다', () => {
    expect([shape('biz', '000123456'), shape('person', '90010112345', true), shape('person', '900101', true)]).toEqual(['000123456', '900101-1****', '900101']);
  });
});
