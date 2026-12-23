import { describe, expect, it } from 'vitest';
import guide from '../../guide/closing-notice-for-shops.mjs';
import greetings from '../../guide/new-year-greetings-for-shops.mjs';
import { weekday } from '../core/day.js';
import { MAX, WHATS, holidayOf, scenesOf } from './model.js';
import { YEAR, askedFor, wordsOf } from './words.js';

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

  it('인사는 문구와 그림을 함께 고를 수 있고, 없는 그림이면 그대로 둔다', () => {
    expect(askedFor('#hello-sheep')).toEqual({ what: 'hello', look: { scene: 'sheep' } });
    expect(askedFor('#lunar-1-plum')).toEqual({ what: 'lunar', say: wordsOf('lunar')[1], look: { scene: 'plum' } });
    expect([askedFor('#hello-horse'), askedFor('#hello-constructor'), askedFor('#seol-sheep')]).toEqual([{ what: 'hello' }, { what: 'hello' }, { what: 'seol' }]);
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

describe('새해 인사말 모음', () => {
  const html = greetings.blocks.map(b => b.html).join('\n');
  const rows = [...html.matchAll(/<li>(?:<b>[^<]*<\/b>)?<p>(.*?)<\/p>.*?shop-notice(#[a-z]+-\d+)"/gs)].map(([, text, hash]) => [text.replaceAll('<br>', '\n').replace(/<\/?mark>/g, ''), hash]);

  it('도구에 있는 인사말이 모두 한 번씩 있고, 적힌 수와 같다', () => {
    const all = ['hello', 'lunar', 'thanks'].flatMap(what => wordsOf(what).map((_, n) => `#${what}-${n}`));
    expect(rows.map(([, hash]) => hash).sort()).toEqual(all.sort());
    expect([greetings.lead, greetings.desc].map(str => Number(str.match(/(\d+)가지/)[1]))).toEqual([all.length, all.length]);
  });

  it('그림으로 만들기는 바로 앞에 적힌 인사말로 열리고, 보내는 사람이 있다', () => {
    rows.forEach(([text, hash]) => {
      const { what, say } = askedFor(hash);
      expect(text.startsWith(`${WHATS[what].title}.\n${say}\n`), hash).toBe(true);
      expect(text, hash).toMatch(/ 드림$/);
    });
  });

  it('위의 그림을 누르면 그 그림으로 열린다', () => {
    const links = [...greetings.top.matchAll(/shop-notice#([a-z]+)-([a-z]+)"/g)];
    expect([...new Set(links.map(([, , scene]) => scene))].sort()).toEqual(scenesOf({ year: YEAR }).sort());
    links.forEach(([, what, scene]) => expect(askedFor(`#${what}-${scene}`)).toEqual({ what, look: { scene } }));
  });

  it('설날과 쉬는 날이 그 해의 달력과 맞다', () => {
    const { from, to } = holidayOf('설날', `${YEAR}-01-01`);
    expect([from, to, weekday(from), weekday(to)]).toEqual(['2027-02-06', '2027-02-09', '토', '화']); // 해를 고치면 글의 표도 다시 읽는다
    expect(html).toContain('2월 6일(토)부터 2월 9일(화)까지');
    expect(html).toContain('2월 7일(일)');
  });
});
