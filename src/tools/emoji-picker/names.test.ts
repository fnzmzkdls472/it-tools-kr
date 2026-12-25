import { describe, expect, it } from 'vitest';
import emojiUnicodeData from 'unicode-emoji-json';
import names from './names.txt?raw';

describe('이모지의 한국어 이름', () => {
  const lines = names.trimEnd().split('\n').map(line => line.split('\t'));

  it('화면에 나오는 이모지마다 한국어 이름이 있다', () => {
    const korean = new Map(lines.map(([emoji, name]) => [emoji, name]));
    expect(Object.keys(emojiUnicodeData).filter(emoji => !korean.get(emoji))).toEqual([]);
    expect(korean.get('🎂')).toBe('생일 케이크');
  });

  it('줄마다 이모지, 이름, 찾을 낱말의 세 칸이다', () => {
    expect(lines.filter(line => line.length !== 3)).toEqual([]);
    expect(lines.filter(([, name]) => !/[가-힣0-9]/.test(name)).map(([, name]) => name)).toEqual(['DNA']);
  });
});
