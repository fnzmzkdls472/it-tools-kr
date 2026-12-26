// @vitest-environment node
// 만든 뒤에 고친 것들: 번호를 옮겨 적는 자리, 두 번 누르기, 이름에 든 번호, 옛 엑셀. 이름과 번호는 모두 지어낸 것이다
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { make } from '../check/make.mjs';
import { xls } from '../office/xls-write.js';
import { readFile } from '../ship/read.js';
import { after, before, book, load, settle } from './stage.mjs';

beforeAll(before);
afterEach(after);

const read = async file => (await readFile(file.bytes, { name: file.name, rest: async () => {} })).sheets;
const SHOPS = [['상호', '사업자등록번호'], ['별빛상사', '000-12-34560'], ['하늘공방', '000-12-34561']];
const told = p => p.all('.s-spot p', p.result).map(x => x.textContent.replaceAll('\u00A0', ' '));
// 손가락이나 마우스로 누른 것
async function tap(p, key, x = 100, y = 100) {
  p.by(key).dispatchEvent(new p.window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: y }));
  await settle(30);
}

describe('결과를 적은 자리', () => {
  it('몇째 열부터 적었는지 알린다. 숨긴 열은 건너뛴다', async () => {
    const p = load();
    await p.pick('거래처.xlsx', book(SHOPS, { head: '<cols><col min="3" max="4" hidden="1"/></cols>' }));
    const file = await p.take();
    expect(told(p)).toContain('결과는 E열부터 적었습니다.');
    const [{ rows, tucked }] = await read(file);
    expect([rows.map(x => x[4]), tucked]).toEqual([['검사 결과', '맞음', '확인: 검사 숫자가 맞지 않습니다. 사업자등록증과 견주어 보세요'], [2, 3]]);
  });

  it('오른쪽을 끝까지 숨긴 파일이면 펼쳐야 보인다고 알린다', async () => {
    const p = load();
    await p.pick('거래처.xlsx', book(SHOPS, { head: '<cols><col min="3" max="16384" hidden="1"/></cols>' }));
    await p.take();
    expect(told(p)).toContain('결과는 C열(숨긴 열이라 펼쳐야 보입니다)부터 적었습니다.');
  });

  it('시트가 여럿이면 시트마다 알린다', async () => {
    const p = load();
    await p.pick('거래처.xlsx', make({ 서울: { rows: SHOPS }, 부산: { rows: SHOPS.map(x => [...x, '비고']) } }));
    await p.take();
    expect(told(p)).toContain('결과는 ‘서울’ 시트의 C열, ‘부산’ 시트의 D열부터 적었습니다.');
  });

  it('받은 파일을 다시 넣으면 적어 준 칸을 번호 칸으로 세지 않는다', async () => {
    const p = load();
    await p.pick('거래처.xlsx', book(SHOPS));
    await p.press('howdash');
    const { bytes, name } = await p.take();
    await p.pick(name, bytes);
    expect([p.title(), p.all('.k-part', p.result).length]).toEqual(['번호 2개 가운데 1개를 다시 보세요', 1]);
    expect(p.by('add')).toBeFalsy();
  });
});

describe('화면', () => {
  it('같은 자리를 바로 다시 누른 것은 버린다. 조금 뒤에 누르거나 다른 자리를 누르면 듣는다', async () => {
    const p = load();
    await p.pick('거래처.xlsx', book(SHOPS));
    let count = 0;
    p.document.addEventListener('click', event => event.target.dataset?.key === 'howdash' && (count += 1));
    await tap(p, 'howdash');
    await tap(p, 'howdash');
    expect(count).toBe(1);
    await tap(p, 'howdash', 160, 160);
    await settle(420);
    await tap(p, 'howdash', 160, 160);
    expect(count).toBe(3);
  });

  it('파일 이름이나 시트 이름에 주민등록번호가 있으면 뒷자리를 가린다. 받는 파일의 이름은 그대로다', async () => {
    const p = load();
    await p.pick('김보기 900101-1234567.xlsx', make({ '900101-1234567': { rows: [['성명', '주민등록번호'], ['김보기', '901332-1234567']] }, '안내': { rows: [['분기마다 봅니다']] } }));
    expect(p.text()).toContain('김보기 900101-1******.xlsx');
    expect(p.text()).toContain('‘900101-1******’ 시트');
    expect((await p.take()).name).toBe('김보기 900101-1234567 (번호 검사).xlsx');
  });

  it('이름 칸에 번호를 함께 적은 명단에서도 뒷자리가 보이지 않는다', async () => {
    const p = load();
    await p.pick('직원.xlsx', book([['성명', '주민등록번호'], ['김보기(900101-1234567)', '900101-1234567'], ['이하늘', '901332-1234567']]));
    expect(p.text()).toContain('김보기(900101-1******)');
  });

  it('여러 파일을 함께 넣으면 하나만 읽었다고 알린다', async () => {
    const p = load();
    const [input] = p.all('#file');
    const file = name => Object.assign(new Blob([book(SHOPS)]), { name });
    Object.defineProperty(input, 'files', { configurable: true, value: [file('가.xlsx'), file('나.xlsx'), file('다.xlsx')] });
    input.dispatchEvent(new p.window.Event('change', { bubbles: true }));
    await p.until(() => !p.result.hidden);
    expect(p.said()).toBe('한 번에 한 파일만 봅니다. ‘가.xlsx’만 읽었고, 나머지 2개는 읽지 않았습니다. 하나씩 넣어 주세요.');
  });

  it('옛 엑셀은 값만 옮긴 새 파일로 준다고 알린다', async () => {
    const p = load();
    await p.pick('거래처.xls', xls([{ name: '명단', rows: SHOPS }]));
    expect(p.text()).toContain('값만 옮긴 새 엑셀 파일로 드립니다.');
    const file = await p.take();
    expect(file.name).toBe('거래처 (번호 검사).xlsx');
    expect((await read(file))[0].rows[1]).toEqual(['별빛상사', '000-12-34560', '맞음']);
  });

  it('끝자리만 바꾼 번호를 여러 칸에 적고 한 칸만 남겨 보아도, 맞는지 틀린지 답하지 않는다', async () => {
    const p = load();
    await p.pick('직원.xlsx', book([['성명', '주민등록번호 1', '주민등록번호 2', '주민등록번호 3'], ['김보기', '900101-1234565', '900101-1234566', '900101-1234567']]));
    for (const key of p.keys().filter(x => x.startsWith('kind')).slice(1)) {
      await p.choose(key, 'skip');
    }
    expect(p.all('.k-part', p.result)).toHaveLength(1);
    expect(p.groups().map(([name]) => name)).toEqual(['시험 삼아 적은 번호 같습니다']);
  });

  it('한 시트에 같은 제목의 칸이 둘이면 몇째 열인지도 적는다', async () => {
    const p = load();
    await p.pick('강사.xlsx', book([['성명', '주민등록번호', '보호자', '주민등록번호'], ['김보기', '900101-1234567', '이하늘', '901332-1234567'], ['박구름', '901332-2234567', '최나무', '901332-2234567']]));
    expect(p.all('.k-part h3', p.result).map(x => x.textContent)).toEqual(['‘주민등록번호’ 칸(B열)', '‘주민등록번호’ 칸(D열)']);
    expect(p.keys().filter(x => x.startsWith('copy')).map(x => p.by(x).textContent)).toEqual(['‘주민등록번호’ 칸(B열)의 결과만 복사하기', '‘주민등록번호’ 칸(D열)의 결과만 복사하기']);
  });

  it('번호 칸에 적은 긴 글은 좁은 화면에서 줄을 바꾼다', async () => {
    const p = load();
    await p.pick('거래처.xlsx', book([...SHOPS, ['구름식품', '사업자등록증을 다시 받아서 적기로 함']]));
    expect(p.all('.k-num.k-long', p.result).map(x => x.textContent)).toEqual(['사업자등록증을 다시 받아서 적기로 함']);
  });

  it('파일을 읽는 사이에 붙여 넣기 화면을 열면, 다 읽은 다음에도 적던 글이 그대로 있다', async () => {
    const p = load();
    const [input] = p.all('#file');
    Object.defineProperty(input, 'files', { configurable: true, value: [Object.assign(new Blob([book(SHOPS)]), { name: '거래처.xlsx' })] });
    input.dispatchEvent(new p.window.Event('change', { bubbles: true }));
    expect(p.said()).toContain('읽고 있습니다.');
    p.document.getElementById('paste').click();
    p.by('pasted').value = '000-81-00009';
    await settle(500);
    expect([p.by('pasted')?.value, p.said(), p.all('#drop.busy').length]).toEqual(['000-81-00009', '', 0]);
    await p.paste('000-81-00009');
    expect(p.title()).toBe('번호 1개가 모두 규칙에 맞습니다');
  });

  it('모두 가린 번호이면 맞다고도 틀렸다고도 하지 않는다', async () => {
    const p = load();
    await p.pick('직원.xlsx', book([['성명', '주민등록번호'], ['김보기', '900101-1******'], ['이하늘', '910202-2******']]));
    expect(p.title()).toBe('번호 2개는 규칙으로 볼 수 없습니다');
  });
});
