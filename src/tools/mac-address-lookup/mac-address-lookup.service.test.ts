import { describe, expect, it } from 'vitest';
import { MOST, colons, lookUp, noteOf, readAddresses, readVendors } from './mac-address-lookup.service';
import { koreanName } from './makers';
import list from './vendors.txt?raw';

const vendors = readVendors(list);

describe('붙여 넣은 글에서 MAC 주소 찾기', () => {
  it('어떻게 적어도 읽는다', () => {
    for (const text of ['64:e5:99:12:34:56', '64-E5-99-12-34-56', '64e5.9912.3456', '64E599-123456', '64E599123456', ' 64 e5 99 12 34 56 ', 'MAC: 64:E5:99:12:34:56 (포스기)']) {
      expect(readAddresses(text).full, text).toEqual(['64E599123456']);
    }
  });

  it('공유기에서 복사한 목록에서 주소만 골라낸다', () => {
    const text = `번호 IP 주소 MAC 주소 이름 남은 시간
1 192.168.0.2 64:E5:99:12:34:56 pos 01:20:33
2 192.168.0.3 00-26-37-12-34-56 galaxy 202612251234
3 192.168.0.4 64:e5:99:12:34:56 pos fe80::1c2b:3d4e`;
    expect(readAddresses(text)).toEqual({ full: ['64E599123456', '002637123456'], part: '', cut: 0 });
  });

  it('적다가 만 앞자리를 따로 알려 준다', () => {
    expect(readAddresses('64:E5:99')).toEqual({ full: [], part: '64E599', cut: 0 });
    expect(readAddresses('64 e5')).toEqual({ full: [], part: '64E5', cut: 0 });
    expect(readAddresses('')).toEqual({ full: [], part: '', cut: 0 });
    expect(readAddresses('포스기 주소')).toEqual({ full: [], part: '', cut: 0 });
    expect(readAddresses('64:G5:99:12:34:56')).toEqual({ full: [], part: '', cut: 0 });
  });

  it('너무 많으면 앞의 것만 보여 주고 뺀 수를 알려 준다', () => {
    const many = Array.from({ length: MOST + 7 }, (_, index) => `64:E5:99:12:${index.toString(16).padStart(4, '0').replace(/(..)(..)/, '$1:$2')}`).join('\n');
    expect(readAddresses(many).full).toHaveLength(MOST);
    expect(readAddresses(many).cut).toBe(7);
  });
});

describe('만든 회사 찾기', () => {
  const kindOf = (digits: string) => lookUp(digits, vendors).kind;

  it('앞의 여섯 자리로 찾는다', () => {
    expect(lookUp('64E599123456', vendors)).toEqual({ digits: '64E599123456', kind: 'found', firm: { name: 'EFM Networks', country: '대한민국', code: '64E599' } });
    expect(lookUp('64E599', vendors).firm?.name).toBe('EFM Networks');
    expect(vendors.day).toMatch(/^20\d\d-\d\d-\d\d$/);
  });

  it('작은 회사는 일곱 자리나 아홉 자리까지 본다', () => {
    const small = readVendors(['2026-12-25\t시험', '대한민국\t일본', 'IEEE Registration Authority\t\tA0BB3E', '일곱 자리 회사\t0\tA0BB3E1', '아홉 자리 회사\t1\tA0BB3E2AA', 'Private\t\t0050C2', ''].join('\n'));
    expect(lookUp('A0BB3E1AAAAA', small).firm).toEqual({ name: '일곱 자리 회사', country: '대한민국', code: 'A0BB3E1' });
    expect(lookUp('A0BB3E2AAFFF', small).firm).toEqual({ name: '아홉 자리 회사', country: '일본', code: 'A0BB3E2AA' });
    expect(lookUp('A0BB3E2ABFFF', small).kind).toBe('shared');
    expect(noteOf(lookUp('A0BB3E', small))).toContain('끝까지 적으면');
    expect(noteOf(lookUp('A0BB3E2ABFFF', small))).toContain('목록에 없습니다');
    expect(lookUp('0050C2123456', small).kind).toBe('hidden');
  });

  it('회사가 없을 때 까닭을 말해 준다', () => {
    expect(kindOf('FFFFFFFFFFFF')).toBe('every');
    expect(kindOf('01005E000001')).toBe('group');
    expect(kindOf('3333000000FB')).toBe('group');
    expect(['5A3C91123456', '5E3C91123456', '523C91123456', '563C91123456'].map(kindOf)).toEqual(['made', 'made', 'made', 'made']);
    expect(noteOf({ digits: '5A3C91123456', kind: 'made' })).toContain('지어낸 주소');
  });

  it('목록의 번호가 모두 읽힌다', () => {
    const lines = list.split('\n').slice(2).filter(Boolean);
    expect(lines.length).toBeGreaterThan(30000);
    for (const line of lines.filter((_, index) => index % 97 === 0)) {
      const [name, , codes] = line.split('\t');
      for (const code of codes.split(' ')) {
        expect(code).toMatch(/^(?:[0-9A-F]{6}|[0-9A-F]{7}|[0-9A-F]{9})$/);
        expect(vendors.find(code)?.name).toBe(name);
      }
    }
  });

  it('자주 보는 회사는 한국어로도 알려 준다', () => {
    expect(koreanName('Samsung Electronics Co.,Ltd')).toBe('삼성전자');
    expect(koreanName('SAMSUNG ELECTRO-MECHANICS(THAILAND)')).toBe('삼성전기');
    expect(koreanName('Apple, Inc.')).toBe('애플');
    expect(koreanName('TP-LINK TECHNOLOGIES CO.,LTD.')).toContain('티피링크');
    expect(koreanName('Intel Corporate')).toContain('인텔');
    expect(['Applephone Ltd', 'SONOS Co., Ltd.', 'MURATA MACHINERY, LTD.', 'McKay Brothers LLC', ''].map(koreanName)).toEqual(['', '', '', '', '']);
  });

  it('주소를 두 자리씩 갈라 적는다', () => {
    expect(colons('64E599123456')).toBe('64:E5:99:12:34:56');
    expect(colons('64E5991')).toBe('64:E5:99:1');
  });
});
