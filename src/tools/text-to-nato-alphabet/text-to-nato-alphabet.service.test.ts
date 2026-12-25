import { describe, expect, it } from 'vitest';
import { consonants, counts, letters, numbers, pairs, vowels } from './text-to-nato-alphabet.constants';
import { inEnglish, inKorean, lettersOf, spell } from './text-to-nato-alphabet.service';

describe('글자를 불러 주는 말로 바꾸기', () => {
  it('영문과 숫자, 기호를 섞어 적어도 된다', () => {
    expect(inKorean(spell('sm-G991N'))).toBe('시에라, 마이크, 하이픈, 골프, 아홉, 아홉, 하나, 노벰버');
    expect(inKorean(spell('G91', 'english'))).toBe('골프, 나이너, 원');
    expect(inEnglish(spell('G91', 'english'))).toBe('Golf Nine One');
    expect(inKorean(spell('a@b.kr'))).toBe('알파, 골뱅이, 브라보, 점, 킬로, 로미오');
  });

  it('한글은 자음과 모음으로 나누어 부른다', () => {
    expect(lettersOf('김')).toEqual(['ㄱ', 'ㅣ', 'ㅁ']);
    expect(inKorean(spell('김하늘'))).toBe('기러기, 이순신, 미나리, 한강, 아버지, 나포리, 은방울, 로오마');
    expect(inKorean(spell('12가'))).toBe('하나, 둘, 기러기, 아버지');
    expect(lettersOf('닭')).toEqual(['ㄷ', 'ㅏ', 'ㄹ', 'ㄱ']);
    expect(lettersOf('왜')).toEqual(['ㅇ', 'ㅗ', 'ㅐ']);
    expect(lettersOf('힣')).toEqual(['ㅎ', 'ㅣ', 'ㅎ']);
    expect(lettersOf('가')).toEqual(['ㄱ', 'ㅏ']);
  });

  it('조합형으로 들어온 한글도 읽는다', () => {
    expect(inKorean(spell('김'.normalize('NFD')))).toBe('기러기, 이순신, 미나리');
  });

  it('빈칸은 하나로 줄이고 모르는 글자는 그대로 둔다', () => {
    expect(inKorean(spell('  A \n B  '))).toBe('알파, 띄고, 브라보');
    expect(inKorean(spell('A漢'))).toBe('알파, 漢');
    expect(spell('   ')).toEqual([]);
  });

  it('현대 한글의 모든 글자를 표의 낱말로 부를 수 있다', () => {
    const known = new Set([...consonants, ...vowels].map(([char]) => char));
    for (let code = 0xAC00; code <= 0xD7A3; code++) {
      const parts = lettersOf(String.fromCharCode(code));
      expect(parts.every(part => known.has(part)), String.fromCharCode(code)).toBe(true);
    }
    expect(Object.values(pairs).every(pair => [...pair].every(char => known.has(char)))).toBe(true);
  });

  it('표에 빠진 것이 없다', () => {
    expect(letters.map(([char]) => char).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    expect(letters.every(([char, , word]) => word.startsWith(char))).toBe(true);
    expect([numbers, counts].map(list => list.map(([char]) => char).join(''))).toEqual(['0123456789', '0123456789']);
    expect([consonants.length, vowels.length]).toEqual([19, 18]);
  });
});
