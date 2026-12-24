// @vitest-environment node
// 한글 저장 방식을 알아보고, 이미 깨진 채 저장된 글을 되돌린다
import { describe, expect, it } from 'vitest';
import { HOLE, fromKorean, read, toKorean, unmix, unmixAll } from './letters.js';

const utf8 = text => new TextEncoder().encode(text);
const old = text => toKorean(text).bytes;
const LINES = '주문번호,받는 분,주소\r\n1001,홍길동,서울시 강남구 예시로 12\r\n1002,김예시,똠방각하 펲시콜라 뷁\r\n';
// 앞에 표시를 달아 이어 붙인다
function pair(text, big = false) {
  return Uint8Array.from(Array.from(text).flatMap((x) => {
    const n = x.charCodeAt(0);
    return big ? [n >> 8, n & 0xFF] : [n & 0xFF, n >> 8];
  }));
}

describe('바이트를 글로', () => {
  it('UTF-8, CP949, UTF-16을 가려 읽는다', () => {
    expect(read(utf8(LINES))).toEqual({ text: LINES, code: 'utf-8', bom: false, lost: 0, mixed: false, plain: false });
    expect(read(utf8(`\uFEFF${LINES}`))).toMatchObject({ text: LINES, code: 'utf-8', bom: true });
    expect(read(old(LINES))).toMatchObject({ text: LINES, code: 'cp949', bom: false, lost: 0 });
    expect(read(pair(`\uFEFF${LINES}`))).toMatchObject({ text: LINES, code: 'utf-16le', bom: true });
    expect(read(pair(`\uFEFF${LINES}`, true))).toMatchObject({ text: LINES, code: 'utf-16be', bom: true });
    expect(read(pair('order,name\r\n1001,hong\r\n'))).toMatchObject({ text: 'order,name\r\n1001,hong\r\n', code: 'utf-16le', bom: false });
    expect(read(utf8('order,name\r\n1001,hong\r\n'))).toMatchObject({ plain: true });
  });

  it('끝이 잘려 글자 하나가 반만 남아도 방식을 틀리지 않는다', () => {
    expect(read(utf8('주문번호,받는 분').subarray(0, 14)).code).toBe('utf-8');
  });

  it('줄마다 방식이 다르면 줄마다 읽는다', () => {
    const both = new Uint8Array([...utf8('주문번호,받는 분\n1001,홍길동\n'), ...old('1002,김예시\n')]);
    expect(read(both)).toMatchObject({ text: '주문번호,받는 분\n1001,홍길동\n1002,김예시\n', mixed: true, lost: 0 });
  });

  it('일본어와 중국어 파일을 한글로 우기지 않는다', () => {
    const japan = Uint8Array.of(0x8E, 0x73, 0x92, 0xAC, 0x2C, 0x83, 0x86, 0x81, 0x5B, 0x83, 0x55, 0x81, 0x5B, 0x0A, 0x82, 0xB1, 0x82, 0xF1, 0x82, 0xC9, 0x82, 0xBF, 0x82, 0xCD, 0x0A);
    expect(read(japan)).toMatchObject({ text: '市町,ユーザー\nこんにちは\n', code: 'shift_jis' });
  });

  it('고른 방식으로 읽는다', () => {
    expect(read(utf8('한글'), 'cp949').text).toBe(fromKorean(utf8('한글')));
    expect(read(old('한글'), 'cp949').text).toBe('한글');
  });
});

describe('옛 방식(CP949)으로', () => {
  it('흔히 쓰지 않는 글자까지 오간다', () => {
    const text = '똠방각하 뷁 쌰 펲 €®·…‘’“” ㈜①②㎡℃ 金';
    const { bytes, lost } = toKorean(text);
    expect(lost).toBe(0);
    expect(fromKorean(bytes)).toBe(text);
  });

  it('없는 글자는 물음표로 적고 몇 자인지 센다', () => {
    const { bytes, lost } = toKorean('감사합니다 🙂 ñ');
    expect(lost).toBe(2);
    expect(fromKorean(bytes)).toBe('감사합니다 ? ?');
  });
});

describe('깨진 채 저장된 글', () => {
  const west = bytes => new TextDecoder('windows-1252').decode(bytes);

  it('서유럽 글자로 잘못 읽은 것은 모두 되돌린다', () => {
    expect(unmix(west(utf8('주문번호')))).toMatchObject({ text: '주문번호', lost: 0 });
    expect(unmix(west(old('주문번호')))).toMatchObject({ text: '주문번호', lost: 0 });
  });

  it('CP949로 잘못 읽고 저장한 것은 남은 만큼 되찾고, 사라진 자리는 □로 적는다', () => {
    const spoilt = fromKorean(utf8(LINES)).replaceAll('\uFFFD', '?');
    const { text, found, lost } = unmixAll(spoilt);
    expect(found).toBeGreaterThan(5);
    expect(lost).toBeGreaterThan(5);
    const [was, now] = [LINES, text].map(x => x.split('\r\n'));
    expect(now[0]).toMatch(/^[주문번호받는분소 ,□]+$/);
    expect(now).toHaveLength(was.length);
    expect(now[1]).toMatch(/^1001,/);
    // 되찾은 글자는 모두 원래 있던 글자다
    Array.from(text.replaceAll(HOLE, '')).forEach(char => expect(LINES).toContain(char));
  });

  it('멀쩡한 글은 건드리지 않는다', () => {
    ['한글입니다', '서울시 강남구 예시로 12, 2층', 'café 라떼', '1,200원', '金 三順', 'Ñandú'].forEach(text => expect(unmix(text), text).toBeUndefined());
    expect(unmixAll(LINES)).toBeUndefined();
  });
});
