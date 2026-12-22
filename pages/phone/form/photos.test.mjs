import { describe, expect, it } from 'vitest';
import { photoField, shrinking } from './photos.js';

async function pick(row) {
  const input = row.querySelector('input');
  Object.defineProperty(input, 'files', { value: [new File(['그림이 아님'], '사진.jpg', { type: 'image/jpeg' })] });
  input.dispatchEvent(new Event('change'));
  await new Promise(resolve => setTimeout(resolve));
}

describe('사진 칸', () => {
  it('고르는 사이에 서류가 지워졌으면 그만둔다. 멈춘 채로 남으면 다른 서류도 열리지 않는다', async () => {
    let photos = [];
    const row = photoField({ name: '사진', label: '사진', max: 2 }, 'a', () => photos, () => {});
    photos = undefined;
    await pick(row);
    expect(shrinking()).toBe(null);
    expect(row.querySelector('.acts').hidden).toBe(false);
  });
});
