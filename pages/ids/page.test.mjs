// @vitest-environment node
// 손님이 여는 쪽(/excel/numbers)을 그대로 띄우고, 명단을 넣고, 눌러서 받는다. 이름과 번호는 모두 지어낸 것이다
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { HANDED } from '../ask/rules.js';
import { make, open } from '../check/make.mjs';
import { readFile } from '../ship/read.js';
import { after, before, book, load, plain, settle } from './stage.mjs';

beforeAll(before);
afterEach(after);

const rowsOf = async (file, at = 0) => (await readFile(file.bytes, { name: file.name, rest: async () => {} })).sheets[at].rows;
const SHOPS = [['상호', '대표', '사업자등록번호'], ['별빛상사', '김보기', '000-12-34560'], ['하늘공방', '이하늘', '000-12-34561'], ['구름식품', '박구름', '000-12-3456'], ['나무제과', '최나무', '']];
const STAFF = [['성명', '주민등록번호', '지급액'], ['김보기', '900101-1234567', 100], ['이하늘', '901332-2345678', 200], ['박구름', '210101-3000000', 300], ['최나무', '900101-5234567', 400]];

describe('본보기', () => {
  it('다시 볼 줄을 까닭마다 모아 보이고, 결과를 적은 파일을 준다', async () => {
    const p = load();
    await p.sample();
    expect(p.title()).toBe('번호 21개 가운데 4개를 다시 보세요');
    expect(p.groups()).toEqual([
      ['자릿수가 모자랍니다', '1줄', ['10줄 가을인쇄 003-41-000810자리여야 하는데 9자리']],
      ['숫자가 아닌 글자가 섞여 있습니다', '1줄', ['13줄 송아리디자인 O01-21-00110섞인 글자: O']],
      ['검사 숫자가 맞지 않습니다', '2줄', ['6줄 나무제과 002-31-00348', '22줄 솔바람카페 001-24-00202']],
      ['같은 번호가 여러 줄에 있습니다', '1가지', ['4줄하늘공방 15줄노을조명']],
      ['번호가 비어 있습니다', '1줄', ['17줄 새벽택배']],
    ]);
    expect(plain(p.result.querySelector('.k-num mark').textContent)).toBe('O');
    const file = await p.take();
    expect([file.name, file.type]).toEqual(['거래처 명단 (번호 검사).xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    const rows = await rowsOf(file);
    const at = rows[1].indexOf('검사 결과');
    expect(at).toBeGreaterThan(2);
    expect([rows[2][at], rows[3][at], rows[5][at], rows[16][at]]).toEqual(['맞음', '맞음, 같은 번호가 모두 2번 적혀 있음', '확인: 검사 숫자가 맞지 않습니다. 사업자등록증과 견주어 보세요', '비어 있음']);
    expect([p.asked.length, p.window.sessionStorage.length]).toEqual([1, 0]);
    p.result.querySelector('.fixit a.btn').addEventListener('click', event => event.preventDefault());
    p.result.querySelector('.fixit a.btn').click(); // 본보기에서 본 것은 신청 칸에 옮기지 않는다
  });
});

describe('손님의 명단', () => {
  it('다시 볼 것만 보이고, 원래 칸은 그대로 둔 파일을 준다', async () => {
    const p = load();
    await p.pick('거래처.xlsx', book(SHOPS));
    expect(p.title()).toBe('번호 3개 가운데 2개를 다시 보세요');
    expect(p.text()).toContain('‘사업자등록번호’ 칸');
    expect(p.text()).toContain('2줄부터 5줄까지 보았습니다. 맞음 1, 다시 볼 것 2, 비어 있는 줄 1.');
    expect(p.text()).not.toContain('별빛상사');
    await p.press('howdash');
    const rows = await rowsOf(await p.take());
    expect(rows.map(x => x.slice(0, 3))).toEqual(SHOPS);
    expect(rows.map(x => [x[3] ?? '', x[4]])).toEqual([['사업자등록번호(하이픈을 넣은 것)', '검사 결과'], ['000-12-34560', '맞음'], ['000-12-34561', '확인: 검사 숫자가 맞지 않습니다. 사업자등록증과 견주어 보세요'], ['000-12-3456', '확인: 자릿수가 모자랍니다 (10자리여야 하는데 9자리)'], ['', '비어 있음']]);
    await p.press('howbare');
    expect((await rowsOf(await p.take())).map(x => x[3] ?? '')).toEqual(['사업자등록번호(숫자만 남긴 것)', '0001234560', '0001234561', '000-12-3456', '']);
    expect(p.asked).toEqual([]);
  });

  it('주민등록번호의 뒷자리를 화면에 보이지 않고, 바른 번호여도 걸릴 수 있다고 알린다', async () => {
    const p = load();
    await p.pick('직원.xlsx', book(STAFF));
    expect(p.groups().map(([name, n, rows]) => [name, n, rows.length])).toEqual([['없는 날짜입니다', '1줄', 1], ['검사 숫자가 맞지 않습니다', '1줄', 1], ['외국인등록번호의 검사 숫자가 맞지 않습니다', '1줄', 1]]);
    expect(p.text()).toContain('900101-1******');
    expect(p.text()).toContain('똑같으면 그대로 두세요');
    expect(p.text()).toContain('1줄은 2020년 10월 5일부터 태어난 분의 번호입니다.');
    const rows = await rowsOf(await p.take());
    expect(rows.slice(1).map(x => x[3])).toEqual(['확인: 검사 숫자가 맞지 않습니다. 등본과 똑같으면 그대로 두세요', '확인: 없는 날짜입니다', '날짜와 자릿수 맞음(검사 숫자가 없는 번호)', '확인: 검사 숫자가 맞지 않습니다. 외국인등록증과 똑같으면 그대로 두세요']);
    p.result.querySelector('.fixit a.btn').addEventListener('click', event => event.preventDefault());
    p.result.querySelector('.fixit a.btn').click();
    p.handed = true;
    const told = p.window.sessionStorage.getItem(HANDED);
    expect(told).toContain('주민등록번호 4줄(다시 볼 것 3)');
    expect(told).not.toMatch(/김보기|이하늘|\d{6}/);
  });

  it('칸이 여럿이면 저마다 보고, 결과도 저마다 적는다. 찾지 못한 칸은 골라서 본다', async () => {
    const p = load();
    const rows = [['상호', '사업자등록번호', '법인등록번호', '관리번호'], ['별빛', '000-12-34560', '000011-0000007', '0001234560'], ['하늘', '000-12-34561', '000011-0000001', '0001234561'], ['구름', '000-81-00009', '', '0008100009']];
    await p.pick('거래처.xlsx', make({ 서울: { rows }, 부산: { rows: rows.map(x => x.slice(0, 2)) } }));
    expect(p.all('.k-part h3', p.result).map(x => plain(x.textContent))).toEqual(['‘서울’ 시트의 ‘사업자등록번호’ 칸', '‘서울’ 시트의 ‘법인등록번호’ 칸', '‘부산’ 시트의 ‘사업자등록번호’ 칸']);
    const add = p.all('option', p.by('add')).find(x => x.textContent.includes('관리번호') && x.textContent.includes('사업자등록번호'));
    await p.choose('add', add.value);
    await p.press('addgo');
    expect(p.all('.k-part h3', p.result)).toHaveLength(4);
    const file = await p.take();
    expect((await rowsOf(file))[0]).toEqual(['상호', '사업자등록번호', '법인등록번호', '관리번호', '검사 결과(사업자등록번호)', '검사 결과(법인등록번호)', '검사 결과(관리번호)']);
    expect((await rowsOf(file, 1))[0]).toEqual(['상호', '사업자등록번호', '검사 결과(사업자등록번호)']);
    await p.choose(p.keys().find(x => x.startsWith('kind')), 'skip');
    expect(p.all('.k-part h3', p.result)).toHaveLength(3);
  });

  it('줄이 많으면 열두 줄만 먼저 보인다', async () => {
    const p = load();
    await p.pick('거래처.xlsx', book([['상호', '사업자등록번호'], ...Array.from({ length: 30 }, (_, i) => [`가게${i + 1}`, `000-13-${String(10000 + i * 10)}`]).filter(([, x]) => x)]));
    const more = p.keys().find(x => x.endsWith('biz') && !x.startsWith('kind'));
    const lines = () => p.all('.k-why tr', p.result).length;
    const few = lines();
    expect(few).toBe(12);
    await p.press(more);
    expect(lines()).toBeGreaterThan(20);
  });

  it('숨긴 줄에 있는 번호는 숨긴 줄이라고 알린다', async () => {
    const p = load();
    await p.pick('거래처.xlsx', book(SHOPS, { hidden: [3] }));
    expect(p.text()).toContain('3줄숨긴 줄');
  });
});

describe('붙여 넣기', () => {
  it('번호만 붙여 넣어도 보고, 결과 칸만 복사할 수 있다', async () => {
    const p = load();
    await p.paste('000-12-34560\n000-12-34561\n\n000-81-00009');
    expect(p.title()).toBe('번호 3개 가운데 1개를 다시 보세요');
    await p.press(p.keys().find(x => x.startsWith('copy')));
    expect(p.copied[0].split('\r\n').filter(Boolean)).toEqual(['맞음', '확인: 검사 숫자가 맞지 않습니다. 사업자등록증과 견주어 보세요', '맞음']);
    expect(p.text()).toContain('복사했습니다.');
    const file = await p.take();
    expect(file.name).toBe('번호 명단 (번호 검사).xlsx');
    expect((await rowsOf(file)).map(x => x[0]).filter(Boolean)).toEqual(['000-12-34560', '000-12-34561', '000-81-00009']);
  });

  it('번호가 없는 글은 받지 않고, 고치러 돌아갈 수 있다', async () => {
    const p = load();
    await p.paste('안녕하세요');
    expect(p.text()).toContain('번호가 보이지 않습니다.');
    await p.paste('상호\t사업자등록번호\n별빛상사\t0001234560');
    expect(p.title()).toBe('번호 1개가 모두 규칙에 맞습니다');
    await p.press('again');
    expect(p.by('pasted').value).toBe('상호\t사업자등록번호\n별빛상사\t0001234560');
  });

  it('저절로 복사되지 않으면 글을 보여 준다', async () => {
    const p = load({ clipboard: false });
    await p.paste('000-12-34560\n000-12-34561');
    await p.press(p.keys().find(x => x.startsWith('copy')));
    await settle(20);
    expect(p.result.querySelector('textarea.copy').hidden).toBe(false);
  });
});

describe('읽지 못하는 파일', () => {
  it('하던 것을 지우지 않고 까닭을 알린다', async () => {
    const p = load();
    await p.pick('사진.jpg', new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3]));
    expect(p.result.hidden).toBe(true);
    expect(p.said()).toContain('사진.jpg');
    await p.pick('거래처.xlsx', book(SHOPS));
    await p.pick('사진.jpg', new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3]));
    expect(p.text()).toContain('앞에서 읽은 것은 그대로 두었습니다.');
    expect(p.title()).toBe('번호 3개 가운데 2개를 다시 보세요');
    await p.press('clear');
    expect(p.result.hidden).toBe(true);
  });

  it('번호가 없는 파일이면 어떻게 할지 알린다', async () => {
    const p = load();
    await p.pick('매출.xlsx', book([['날짜', '금액'], ['2026-12-01', 1000]]));
    expect(p.title()).toBe('번호가 든 칸을 찾지 못했습니다');
    expect(p.text()).toContain('번호 하나를 여러 칸에 나누어 적으셨으면 한 칸에 이어 적어 넣어 주세요.');
  });

  it('비밀번호가 걸린 파일은 비밀번호를 묻는다', async () => {
    const p = load();
    await p.pick('주문.xlsx', open('orders-smart.xlsx'));
    expect(p.title()).toBe('비밀번호를 적어 주세요');
    const enter = () => {
      p.by('word').value = '0';
      p.result.querySelector('form').dispatchEvent(new p.window.Event('submit', { bubbles: true, cancelable: true }));
    };
    const from = Date.now();
    enter();
    await p.until(() => p.text().includes('비밀번호가 맞지 않습니다.'));
    const took = Date.now() - from;
    enter(); // 여는 사이에 붙여 넣기 화면을 열면, 다 연 다음에도 적던 글이 그대로 있다
    p.document.getElementById('paste').click();
    p.by('pasted').value = '000-12-34560';
    await settle(took * 2 + 200);
    expect(p.by('pasted')?.value).toBe('000-12-34560');
  }, 60000); // 비밀번호를 십만 번 섞어 보는 파일이라, 컴퓨터가 바쁘면 오래 걸린다
});

describe('휴대폰', () => {
  it('만든 다음 보내기를 누르면 파일이 건네진다', async () => {
    const p = load({ touch: true, share: true });
    await p.pick('거래처.xlsx', book(SHOPS));
    await p.press('make');
    await p.until(() => p.all('.s-spot button', p.result).length > 0);
    p.all('.s-spot button', p.result)[0].click();
    await p.until(() => p.shared.length === 1);
    expect(p.shared[0].name).toBe('거래처 (번호 검사).xlsx');
  });
});
