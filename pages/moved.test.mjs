import { describe, expect, it } from 'vitest';
import { MOST, inOrder } from './moved.mjs';

// Cloudflare 가 이 파일을 읽는 방법을 그대로 옮긴 것(workers-sdk 의 parseRedirects)
function read(lines) {
  let [plain, open, simple] = [0, 0, true];
  const kept = [];
  for (const line of lines) {
    if (simple && !/[*:]/.test(line.split(' ')[0])) {
      plain += 1;
      if (plain <= 2000) {
        kept.push(line);
      }
    }
    else {
      simple = false;
      open += 1;
      if (open > 100) {
        break;
      }
      kept.push(line);
    }
  }
  return kept;
}

describe('옛 주소를 보내는 목록', () => {
  const tools = Array.from({ length: 140 }, (_, i) => `/tool-${i}/ /tool-${i} 200`);
  const phones = ['/phone/quote/* /phone/quote 200', '/phone/order/* /phone/order 200'];

  it('* 가 든 줄이 앞에 있으면 뒤의 줄이 버려진다', () => {
    expect(read(['/f/* /f 200', ...tools])).toHaveLength(100);
  });
  it('* 가 든 줄을 맨 뒤로 보내면 버려지는 줄이 없다', () => {
    const lines = inOrder(['/f/* /f 200', ...tools.slice(0, 5), ...phones, ...tools.slice(5)]);
    expect(lines).toEqual([...tools, '/f/* /f 200', ...phones]);
    expect(read(lines)).toEqual(lines);
  });
  it('한도를 넘으면 만들다가 멈춘다', () => {
    const many = Array.from({ length: MOST.open + 1 }, (_, i) => `/a-${i}/* /a 200`);
    expect(() => inOrder(many)).toThrow('너무 깁니다');
  });
});
