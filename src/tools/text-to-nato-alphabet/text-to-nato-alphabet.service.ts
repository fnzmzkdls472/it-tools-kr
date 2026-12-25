import type { Saying } from './text-to-nato-alphabet.constants';
import { consonants, counts, letters, numbers, pairs, signs, vowels } from './text-to-nato-alphabet.constants';

export type Way = 'korean' | 'english';

const FIRST = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const MIDDLE = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const LAST = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

const byChar = (list: Saying[]) => new Map(list.map(saying => [saying[0], saying]));
const words = byChar([...letters, ...consonants, ...vowels]);
const digits = { korean: byChar(counts), english: byChar(numbers) };

// '김'을 'ㄱㅣㅁ'으로 나눈다
export function lettersOf(char: string): string[] {
  const order = char.charCodeAt(0) - 0xAC00;
  const parts = order >= 0 && order < 11172
    ? [FIRST[Math.floor(order / 588)], MIDDLE[Math.floor(order % 588 / 28)], LAST[order % 28]].filter(Boolean)
    : [char];
  return parts.flatMap(part => [...pairs[part] ?? part]);
}

export function spell(text: string, way: Way = 'korean'): Saying[] {
  return [...text.normalize('NFC').trim().replace(/\s+/g, ' ')]
    .flatMap(lettersOf)
    .map((char) => {
      const big = char.toUpperCase();
      return words.get(big) ?? digits[way].get(char) ?? [char, signs[char] ?? char, ''] as const;
    });
}

export const inKorean = (sayings: Saying[]) => sayings.map(([, said]) => said).join(', ');
export const inEnglish = (sayings: Saying[]) => sayings.map(([, said, word]) => word || said).join(' ');
