// 붙여 넣은 글에서 MAC 주소를 찾고, 앞자리로 만든 회사를 찾는다.
// 공유기 화면에서 복사한 목록을 통째로 붙여 넣어도 되게 한 줄에 여러 가지가 섞여 있어도 읽는다

export interface Firm {
  name: string
  country: string
  code: string // 회사를 찾은 앞자리
}

export interface Vendors {
  day: string
  find: (digits: string) => Firm | undefined
}

export interface Reading {
  full: string[] // 열두 자리를 모두 적은 주소
  part: string // 주소가 하나도 없을 때, 적다가 만 앞자리
  cut: number // 너무 많아 보여 주지 않은 주소의 수
}

export type Kind = 'found' | 'hidden' | 'shared' | 'made' | 'group' | 'every' | 'unknown';

export interface Answer {
  digits: string
  kind: Kind
  firm?: Firm
}

export const MOST = 200;

const isHex = (text: string) => /^[0-9a-f]+$/i.test(text);

// 00:1a:2b:3c:4d:5e, 00-1A-…, 001a.2b3c.4d5e, 001A2B-3C4D5E
function isAddress(token: string) {
  const parts = token.split(/[:.-]/);
  const sizes = parts.map(part => part.length).join();
  return parts.every(isHex) && ['2,2,2,2,2,2', '4,4,4', '6,6'].includes(sizes);
}

export function readAddresses(text: string): Reading {
  const spaced = text.match(/\b[0-9a-f]{2}(?: [0-9a-f]{2}){5}\b/gi) ?? [];
  const tokens = text.match(/[0-9a-z]+(?:[:.-][0-9a-z]+)*/gi) ?? [];
  const marked = [...tokens.filter(isAddress), ...spaced];
  // 가르는 표시 없이 이어 적은 열두 자리는 전화번호나 날짜일 수도 있어서, 다른 주소가 없을 때만 주소로 본다
  const plain = tokens.filter(token => token.length === 12 && isHex(token));
  const all = [...new Set((marked.length > 0 ? marked : plain).map(token => token.replace(/[^0-9a-f]/gi, '').toUpperCase()))];
  const rest = text.replace(/[\s:.-]/g, '').toUpperCase();
  return {
    full: all.slice(0, MOST),
    part: all.length === 0 && rest.length <= 16 && isHex(rest) ? rest : '',
    cut: Math.max(0, all.length - MOST),
  };
}

export function readVendors(text: string): Vendors {
  const [head, places, ...lines] = text.split('\n');
  const countries = places.split('\t');
  const firms = new Map<string, Omit<Firm, 'code'>>();
  for (const line of lines) {
    const [name, country, codes] = line.split('\t');
    if (codes) {
      const firm = { name, country: country ? countries[Number(country)] : '' };
      codes.split(' ').forEach(code => firms.set(code, firm));
    }
  }
  return {
    day: head.split('\t')[0],
    // 작은 회사는 일곱 자리나 아홉 자리까지 봐야 갈린다. 긴 것부터 찾는다
    find(digits) {
      const code = [9, 7, 6].map(size => digits.slice(0, size)).find((start, index) => start.length === [9, 7, 6][index] && firms.has(start));
      return code ? { ...firms.get(code)!, code } : undefined;
    },
  };
}

export function lookUp(digits: string, vendors: Vendors): Answer {
  const firm = vendors.find(digits);
  if (/^F{12}$/.test(digits)) {
    return { digits, kind: 'every' };
  }
  if (firm) {
    if (firm.name === 'Private') {
      return { digits, kind: 'hidden' };
    }
    return firm.name === 'IEEE Registration Authority' ? { digits, kind: 'shared' } : { digits, kind: 'found', firm };
  }
  // 첫 두 자리 가운데 끝의 두 칸: 하나는 여러 기기에 보내는 주소, 하나는 기기가 지어낸 주소라는 표시다
  const mark = Number.parseInt(digits[1] ?? '0', 16);
  if (mark % 2 === 1) {
    return { digits, kind: 'group' };
  }
  return { digits, kind: Math.floor(mark / 2) % 2 === 1 ? 'made' : 'unknown' };
}

export const colons = (digits: string) => digits.match(/.{1,2}/g)?.join(':') ?? '';

export function noteOf({ digits, kind }: Answer) {
  return {
    found: '',
    hidden: '회사가 이름을 알리지 않은 번호입니다.',
    shared: digits.length < 9
      ? '작은 회사 여러 곳이 나눠 쓰는 번호입니다. 주소를 끝까지 적으면 회사가 나올 수 있습니다.'
      : '작은 회사 여러 곳이 나눠 쓰는 번호인데, 어느 회사인지는 목록에 없습니다.',
    made: '기기가 스스로 지어낸 주소입니다. 요즘 휴대폰은 와이파이에 붙을 때 이런 주소를 쓰므로 만든 회사를 알 수 없습니다.',
    group: '기기 하나의 주소가 아니라 여러 기기에 한꺼번에 보낼 때 쓰는 주소입니다.',
    every: '기기 하나의 주소가 아니라 모든 기기에 보낼 때 쓰는 주소입니다.',
    unknown: '목록에 없는 번호입니다. 잘못 옮겨 적은 글자가 있는지 보세요.',
  }[kind];
}
