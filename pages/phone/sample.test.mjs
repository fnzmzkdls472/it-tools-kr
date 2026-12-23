// 본보기 쪽의 그림이 있는지, 글에 적은 돈이 떡집 양식과 맞는지 본다
import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { calc } from './form/calc.js';
import { build } from './form/form.js';
import cake from './forms/rice-cake.js';
import { sample } from './sample.mjs';

const html = sample({ script: '', css: '' });

it('쓰던 종이 그림이 있고, 쪽에 적은 크기와 같다', () => {
  const [, name, ...size] = html.match(/<img src="\/s\/img\/([^"]+)" width="(\d+)" height="(\d+)"/);
  const file = ['../assets/img/', './forms/'].map(place => new URL(place + name, import.meta.url)).find(url => existsSync(url)); // 사이트에 붙이면 앞의 폴더로 옮긴다
  const png = readFileSync(file);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual(size.map(Number));
});

it('손으로 적은 합계에 모자란 돈을 더하면 양식의 합계가 된다', () => {
  const [, wrong, short] = html.match(/<b>([\d,]+)원<\/b>으로 적었습니다\. ([\d,]+)원이 모자랍니다/);
  const won = text => Number(text.replace(/,/g, ''));
  const form = build(cake);
  expect(won(wrong) + won(short)).toBe(calc(form, form.example)['합계']);
});
