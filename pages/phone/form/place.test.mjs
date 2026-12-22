import { expect, it } from 'vitest';
import { calc } from './calc.js';
import { build } from './form.js';
import { place, update } from './place.js';
import { tiny } from './tiny.mjs';

it('조건이 맞지 않는 칸과, 셈에만 쓰는 칸(quiet)은 적는 화면에 보이지 않는다', () => {
  const form = build(tiny([
    { name: '값', type: 'money' },
    { name: '까닭', type: 'text', when: { 값: false } },
    { name: '두 배', times: ['값', 2], quiet: true },
    { name: '합계', add: ['두 배', 1000] },
  ]));
  const rows = new Map(form.fields.map(field => [field.name, place(field, () => '', () => {})]));
  update(form.fields, rows, calc(form, { 값: 5000 }));
  expect([...rows.values()].map(row => row.hidden)).toEqual([false, true, true, false]);
  expect(rows.get('합계').textContent).toBe('합계11,000원');
});
