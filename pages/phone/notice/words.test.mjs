import { describe, expect, it } from 'vitest';
import guide from '../../guide/closing-notice-for-shops.mjs';
import { MAX, WHATS } from './model.js';
import { askedFor, wordsOf } from './words.js';

const all = Object.keys(WHATS).flatMap(what => wordsOf(what).map(text => [what, text]));

describe('골라 쓰는 문구', () => {
  it('칸에 다 들어가고, 한 안내문 안에서 겹치지 않는다', () => {
    expect(all.length).toBeGreaterThan(40);
    expect(all.filter(([, text]) => text.length > MAX.text || /^\s|\n\s*$/.test(text))).toEqual([]);
    expect(all.length).toBe(new Set(all.map(one => one.join())).size);
  });
  it('쉬는 날과 다시 여는 날은 화면에서 따로 적으므로 문구에 없다', () => {
    const off = all.filter(([what]) => ['off', 'month'].includes(WHATS[what].kind));
    expect(off.filter(([, text]) => /\d/.test(text))).toEqual([]);
  });
  it('정해 둔 말이 맨 앞이고, 말이 없는 것은 비어 있다', () => {
    expect(wordsOf('seol')[0]).toBe(WHATS.seol.text);
    expect([wordsOf('cctv'), wordsOf('free')]).toEqual([[], []]);
  });
});

describe('주소 끝에 적힌 것', () => {
  it('안내문과 문구를 찾는다. 없는 번호면 문구는 그대로 둔다', () => {
    expect(askedFor('#cctv')).toEqual({ what: 'cctv' });
    expect(askedFor('#seol-2')).toEqual({ what: 'seol', say: wordsOf('seol')[2] });
    expect(askedFor('#seol-0')).toEqual({ what: 'seol', say: WHATS.seol.text });
    expect(askedFor('#seol-99')).toEqual({ what: 'seol' });
  });
  it('모르는 것이면 없다', () => {
    expect(['', '#', '#toString', '#constructor-1', '#seol-2-3', '#가나'].map(askedFor)).toEqual([null, null, null, null, null, null]);
  });

  it('안내 글의 그림으로 만들기는 바로 앞에 적힌 문구로 열린다', () => {
    const rows = guide.blocks.flatMap(b => [...b.html.matchAll(/<li><p>(.*?)<\/p>.*?shop-notice(#[a-z]+-\d+)"/g)]);
    expect(rows.length).toBe(Number(guide.lead.match(/문구도 (\d+)가지/)[1]));
    rows.forEach(([, html, hash]) => {
      const { say } = askedFor(hash);
      expect(html.replaceAll('<br>', '\n').endsWith(say), hash).toBe(true);
    });
  });
});
