// 원장님이 누르는 대로 눌러 본다. 그림과 모양은 브라우저에서 따로 본다
import { readFileSync } from 'node:fs';
import { Blob, Buffer, File } from 'node:buffer';
import { TextDecoder, TextEncoder } from 'node:util';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { make } from '../../check/make.mjs';
import { openZip } from '../../check/zip.js';
import { xls } from '../../office/xls-write.js';
import { replace, setShared } from '../core/ui.js';
import { empty, newKid } from './model.js';
import { store } from './state.js';

vi.stubGlobal('TextDecoder', TextDecoder);
vi.stubGlobal('TextEncoder', TextEncoder);
const sent = vi.hoisted(() => ({ result: 'saved', share: false, files: [], copied: '', drawn: 0 }));
vi.mock('../core/send.js', async real => ({
  ...await real(),
  canShare: () => sent.share,
  send: (files) => {
    sent.files = files;
    return Promise.resolve(sent.result);
  },
  save: (files) => {
    sent.files = files;
    return Promise.resolve('saved');
  },
  copy: (text) => {
    sent.copied = text;
    return Promise.resolve(true);
  },
}));
// 그리는 일은 하지 않고 몇 쪽인지만 센다
vi.mock('../core/pdf.js', async () => {
  const { Blob } = await import('node:buffer');
  return {
    print: (plan, onPage) => {
      const pages = plan({});
      sent.drawn += pages.length;
      onPage?.(new Blob(['png']), pages.length, pages.length);
      return Promise.resolve({ pngs: pages.map(() => new Blob(['png'])), pdf: new Blob([`${pages.length}쪽`]), each: () => pages.map((_, i) => new Blob([`${i + 1}번째`])) });
    },
  };
});

let coming = 0;
for (const name of ['back', 'go']) {
  const real = history[name].bind(history);
  history[name] = (...steps) => {
    coming++;
    real(...steps);
  };
}
addEventListener('popstate', () => (coming = 0));
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function settle(times = 100) {
  await wait(20);
  if (coming > 0 && times > 0) {
    await settle(times - 1);
  }
}
async function until(look, times = 200) {
  if (!look() && times > 0) {
    await wait(20);
    await until(look, times - 1);
  }
}
const app = () => document.querySelector('#app');
const clear = text => text.replaceAll('\u00A0', ' ');
const text = () => clear(app().textContent);
const title = () => clear(document.querySelector('.bar h1')?.firstChild.textContent ?? '목록');
const said = () => clear(document.querySelector('.toast p')?.textContent ?? '');
const status = () => clear([...document.querySelectorAll('.say[role=status]')].map(x => x.textContent).join(' '));
const seen = el => !el.closest('[hidden]') && !el.disabled;
function isOpen(el) {
  return [...(function* parents(x) {
    for (let up = x.closest('details'); up; up = up.parentElement.closest('details')) {
      yield up;
    }
  }(el))].every(x => x.open || el.closest('summary')?.parentElement === x);
}
const words = el => clear(el.textContent);
const buttons = () => [...document.querySelectorAll('button, a.btn, .choice label, label.check, summary')].filter(x => seen(x) && isOpen(x));
// 단추의 글이나 그 앞부분으로 찾아 누른다
async function tap(...many) {
  for (const one of many) {
    const all = buttons();
    const found = all.find(el => words(el) === one) ?? all.find(el => words(el).startsWith(one)) ?? all.find(el => words(el).includes(one));
    if (!found) {
      throw new Error(`단추가 없습니다: ${one}\n${all.map(words).join(' | ')}`);
    }
    found.tagName === 'SUMMARY' ? (found.parentElement.open = !found.parentElement.open) : (found.querySelector('input:not([type=file])') ?? found).click();
    await settle();
  }
}
const box = label => [...document.querySelectorAll('.field')].filter(isOpen).find(row => clear(row.querySelector('label')?.textContent ?? '').startsWith(label)).querySelector('input, textarea, select');
function put(input, value) {
  input.focus();
  input.value = value;
  input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  input.blur();
}
const type = (label, value) => put(box(label), value);
async function paste(words) {
  const area = document.querySelector('.t-box');
  area.value = words;
  const event = new Event('input', { bubbles: true });
  event.inputType = 'insertFromPaste';
  area.dispatchEvent(event);
  await settle();
}
async function choose(name, bytes) {
  const input = document.querySelector('input[aria-label="엑셀 파일 고르기"]');
  Object.defineProperty(input, 'files', { value: [new File([bytes], name)], configurable: true });
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await until(() => !/파일을 읽고 있습니다/.test(status()));
}
async function goBack() {
  history.back();
  await settle();
}
const kids = () => store.data.kids;
const sums = (y = 2026) => kids().map(x => [x.name, (x.years[y]?.won ?? []).reduce((a, b) => a + b, 0) + (x.years[y]?.extra ?? []).reduce((a, b) => a + b.won, 0)]);
const lines = () => [...document.querySelectorAll('.t-list .line')].filter(isOpen).map(x => [clear(x.querySelector('.mine').textContent), clear(x.querySelector('.sums').textContent)]);
const wrong = () => clear(document.querySelector('.wrong .hint')?.textContent ?? '');

const M = Array.from({ length: 12 }, (_, i) => `${i + 1}월`);
const all = n => M.map(() => n);
const table = rows => rows.map(cells => cells.join('\t')).join('\n');
const LEDGER = [['번호', '이름', '학년', '보호자', '수강료', ...M], [1, '김보기', '초1', '김어른', '150,000', ...all('150,000')], [2, '이하늘', '초2', '이어른', '150,000', '', '', ...all('150,000').slice(2)], [3, '박구름', '초5', '박어른', '160,000', ...all('160,000')], [4, '정바다', '7세', '', '130,000', ...all('130,000').slice(1), '확인요']];
const SHOP = { name: '하늘태권도장', number: '123-45-67891', owner: '김대표', phone: '02-123-4567', address: '서울시 보기구 보기로 12' };
const one = (name, won = all(150000), more = {}, year = {}) => newKid({ name, fee: 150000, years: { 2026: { won, extra: [], look: [], sent: '', saved: false, ...year } }, ...more });

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-12T10:00:00'));
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', query => ({ matches: sent.wide && /fine/.test(query) }));
  vi.stubGlobal('Blob', Blob);
  vi.stubGlobal('File', File);
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  HTMLCanvasElement.prototype.getContext = () => ({ measureText: () => ({ width: 10 }) });
  document.body.innerHTML = '<button data-start>바로 시작하기</button><div id="app"></div><div class="about"><a href="/custom">값과 순서 보기</a></div>';
  history.replaceState(null, '', '/phone/tuition-certificate');
  await import('./app.js');
});
afterAll(() => vi.useRealTimers());
// 저장된 것을 바꾸고 첫 화면으로
async function start(...list) {
  Object.assign(sent, { result: 'saved', share: false, files: [], copied: '', wide: false });
  setShared({ year: 0, on: '' });
  store.change(now => Object.assign(now, empty(), list.length ? { shop: { ...SHOP }, kind: 'sport', kids: list } : {}), 0);
  replace('home');
  await settle();
}
beforeEach(() => start());

describe('명단 넣기', () => {
  it('붙여 넣고 하는 일을 고르면 아이마다 한 해가 되어 목록에 들어가고, 되돌리면 그대로 다시 고칠 수 있다', async () => {
    await tap('명단으로 만들기');
    expect(title()).toBe('명단 넣기');
    await paste(table(LEDGER));
    expect(status()).toContain('아이 4명을 찾았습니다.');
    expect(text()).toContain('읽지 못한 칸이 있습니다: 12월의 \'확인요\'. 낸 돈이면 적어 주세요.');
    await tap('체육시설');
    expect(text()).toContain('공제 대상 나이를 넘은 아이 1명은 뺐습니다: 박구름.');
    await tap('3명 목록에 넣기');
    expect([title(), said()]).toEqual(['목록', '3명을 목록에 넣었습니다.']);
    expect(sums()).toEqual([['김보기', 1800000], ['이하늘', 1500000], ['정바다', 1430000]]);
    expect(lines()).toEqual([['김보기', '1,800,000'], ['이하늘', '1,500,000'], ['정바다', '1,430,000']]);
    expect(JSON.stringify({ ...localStorage })).not.toMatch(/초1|7세/); // 나이는 저장하지 않는다
    await tap('되돌리기');
    expect(kids()).toEqual([]);
    await tap('명단으로 만들기');
    expect(document.querySelector('.t-box').value).toContain('김보기');
  });

  it('붙여 넣은 글은 넣기 전에도 저장하지 않는다. 다른 화면에 다녀와도 그대로 있다', async () => {
    await start(one('다른아이'));
    await tap('명단 넣기');
    await paste(table([['이름', '생년월일', ...M], ['김보기', '2018-03-05', ...all(150000)]]));
    expect(status()).toContain('아이 1명을 찾았습니다.');
    await goBack();
    expect(title()).toBe('목록');
    expect(JSON.stringify({ ...localStorage })).not.toMatch(/2018-03-05|김보기/);
    await tap('명단 넣기');
    expect(document.querySelector('.t-box').value).toContain('2018-03-05');
    await paste('');
  });

  it('나이가 넘은 아이는 고르면 넣을 수 있다', async () => {
    await start(one('다른아이'));
    await tap('명단 넣기');
    await paste(table(LEDGER));
    await tap('나이가 넘은 아이도 넣기');
    await tap('4명 목록에 넣기');
    expect(kids()).toHaveLength(5);
  });

  it('이름만 있는 명단은 한 달 수강료와 낸 달을 묻는다. 적는 동안 칸이 사라지지 않는다', async () => {
    await tap('명단으로 만들기');
    expect(buttons().map(words)).toContain('명단 없이 한 명씩 적기');
    await paste('강하나, 강두리');
    await tap('예능 학원');
    const fee = box('한 달 수강료');
    fee.focus();
    ['1', '12', '120', '1200', '12000', '120000'].forEach((value) => {
      fee.value = value;
      fee.dispatchEvent(new Event('input', { bubbles: true }));
      expect(document.activeElement).toBe(fee);
      expect(fee.isConnected).toBe(true);
    });
    type('낸 달', '3');
    await tap('2명 목록에 넣기');
    expect(sums()).toEqual([['강하나', 1200000], ['강두리', 1200000]]);
  });

  it('한 달치 명단은 달마다 똑같다고 고를 수 있다', async () => {
    await start(one('다른아이'));
    await tap('명단 넣기');
    await paste(table([['2026년 3월 수납'], ['이름', '금액'], ['김보기', '150,000']]));
    expect(status()).toContain('3월 한 달 명단으로 읽었습니다.');
    expect(text()).toContain('3월 한 달 것');
    await tap('달마다 똑같음');
    expect(text()).toContain('1월~12월');
    await tap('3월 한 달 것');
    await tap('1명 목록에 넣기');
    expect(sums()[1]).toEqual(['김보기', 150000]);
  });

  it('이미 있는 아이는 고치기 전의 금액을 보여 주고, 똑같으면 넣지 않는다', async () => {
    await start(one('김보기'), one('이하늘'));
    await tap('명단 넣기');
    await paste(table([['이름', ...M], ['김보기', ...all(150000)], ['이하늘', ...all(160000)]]));
    expect(text()).toContain('지금 목록에는 1월~12월, 1,800,000원');
    expect(text()).toContain('1명은 이미 똑같이 들어 있습니다.');
    await tap('1명 고치기');
    expect(said()).toContain('1명을 고쳤습니다.');
    expect(sums()).toEqual([['김보기', 1800000], ['이하늘', 1920000]]);
  });

  it('읽을 것이 없으면 그렇다고 알려 준다', async () => {
    await tap('명단으로 만들기');
    await paste('안녕하세요 반갑습니다');
    expect(status()).toContain('이름과 금액을 찾지 못했습니다.');
  });
});

describe('엑셀 파일', () => {
  const sheets = { 초등부: { rows: [['이름', '학년', ...M], ['김보기', '초1', ...all(150000)]] }, 중등부: { rows: [['이름', '학년', ...M], ['이하늘', '초2', ...all(200000)]] }, 숨김: { rows: [['이름', ...M], ['안보임', ...all(1)]], state: 'hidden' } };

  it('시트마다 읽고, 읽을 시트를 고를 수 있다. 숨긴 시트는 읽지 않는다', async () => {
    await start(one('다른아이'));
    await tap('명단 넣기');
    await choose('수강료장부.xlsx', make(sheets));
    expect(text()).toContain('수강료장부.xlsx');
    expect(status()).toContain('아이 2명을 찾았습니다.');
    expect(document.querySelector('.t-box').hidden).toBe(true);
    await tap('읽을 시트 고르기 (2개)', '중등부');
    expect(status()).toContain('아이 1명을 찾았습니다.');
    await tap('1명 목록에 넣기');
    expect(sums()[1]).toEqual(['김보기', 1800000]);
    await tap('명단 넣기');
    expect(text()).not.toContain('수강료장부.xlsx'); // 넣은 파일은 다시 나오지 않는다
  });

  it('옛 엑셀(.xls)과 CSV 도 읽는다', async () => {
    await start(one('다른아이'));
    await tap('명단 넣기');
    const rows = [['납부일', '이름', '내용', '금액'], ['2026-01-05', '김보기', '수강료', 150000], ['2026-02-05', '김보기', '수강료', 150000], ['2026-02-05', '김보기', '교재비', 30000]];
    await choose('수납.xls', Buffer.concat([xls([{ name: '수납', rows, head: 1 }])].flat(3).map(x => Buffer.from(x))));
    expect(status()).toContain('낼 때마다 한 줄씩 적은 장부로 읽고');
    expect(text()).toContain('수강료가 아니라서 뺀 것: 교재비 1줄 30,000원.');
    await tap('빼기');
    await choose('수납.csv', new TextEncoder().encode(rows.map(x => x.join(',')).join('\r\n')));
    await tap('1명 목록에 넣기');
    expect(sums()[1]).toEqual(['김보기', 300000]);
  });

  it('비밀번호가 걸린 파일은 비밀번호를 묻고, 틀리면 다시 묻는다. 비밀번호는 저장하지 않는다', async () => {
    await tap('명단으로 만들기');
    await choose('잠긴파일.xlsx', readFileSync(new URL('../../assets/files/orders-smart.xlsx', import.meta.url)));
    expect(text()).toContain('비밀번호가 걸린 파일입니다.');
    type('비밀번호', '0000');
    await tap('열기');
    await until(() => wrong());
    expect(wrong()).toBe('비밀번호가 맞지 않습니다.');
    type('비밀번호', '1234');
    await tap('열기');
    await until(() => /찾/.test(status()));
    expect(text()).not.toContain('비밀번호가 걸린 파일입니다.');
    expect(JSON.stringify({ ...localStorage })).not.toContain('1234');
  }, 40000);

  it('엑셀이 아니거나 빈 파일이면 까닭을 말한다', async () => {
    await tap('명단으로 만들기');
    await choose('사진.jpg', new Uint8Array([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1]));
    expect(status().length).toBeGreaterThan(10);
    expect(status()).not.toMatch(/undefined|찾았습니다/);
    await choose('빈파일.xlsx', new Uint8Array(0));
    expect(status()).toBe('속이 비어 있는 파일입니다. 다른 파일을 골라 주세요.');
  });
});

describe('아이 적기', () => {
  it('수강료를 적고 달을 누르면 그 달에 들어가고, 수강료를 고치면 따라 바뀐다. 따로 고친 달은 그대로다', async () => {
    await tap('한 명만 만들기');
    expect(title()).toBe('아이 적기');
    await tap('3월');
    expect(wrong()).toBe('한 달 수강료를 먼저 적어 주세요.');
    type('아이 이름', '김보기');
    type('한 달 수강료', '150000');
    await tap('3월');
    expect(kids()[0].years[2026].won).toEqual(M.map((_, i) => (i === 2 ? 150000 : 0)));
    await tap('3월부터 12월까지 모두');
    await tap('달마다 금액이 다르면');
    type('5월', '100000');
    type('한 달 수강료', '160000');
    expect(kids()[0].years[2026].won).toEqual(M.map((_, i) => (i < 2 ? 0 : i === 4 ? 100000 : 160000)));
    expect(text()).toContain('1,540,000원');
    await tap('5월');
    expect(kids()[0].years[2026].won[4]).toBe(0);
  });

  it('한 해 합계만 적으면 달마다 고른 것이 지워지고, 달을 고르면 합계가 지워진다', async () => {
    await start(one('김보기'));
    replace('kid', { id: kids()[0].id });
    await tap('낸 달을 모르고 합계만 알면');
    type('한 해 수강료', '1700000');
    expect(sums()).toEqual([['김보기', 1700000]]);
    await tap('1월');
    expect(said()).toContain('한 해 합계로 적은 것은 지우고 달마다 적었습니다.');
    expect(sums()).toEqual([['김보기', 150000]]);
  });

  it('다음 아이는 빈칸에서 시작하고, 앞의 아이와 똑같이 넣을 수 있다. 이름 없이 넘어가지 않는다', async () => {
    await start(one('김보기'));
    replace('kid', { id: kids()[0].id });
    await tap('다음 아이 적기');
    expect(box('아이 이름').value).toBe('');
    await tap('다음 아이 적기');
    expect(wrong()).toBe('아이 이름을 적으세요.');
    type('아이 이름', '이하늘');
    await tap('앞의 아이와 똑같이');
    expect(sums()).toEqual([['김보기', 1800000], ['이하늘', 1800000]]);
    expect(kids()[0].years[2026].won).not.toBe(kids()[1].years[2026].won);
    await tap('다음 아이 적기');
    replace('home');
    await settle();
    expect(kids()).toHaveLength(2); // 적지 않은 아이는 남지 않는다
  });

  it('지우면 되돌릴 수 있고, 금액을 고치면 보냈다는 표시가 지워진다', async () => {
    await start(one('김보기', all(150000), {}, { sent: '2027-01-10' }), one('이하늘'));
    await tap('이하늘', '이 아이 고치기', '이 아이 지우기');
    expect(kids().map(x => x.name)).toEqual(['김보기']);
    await tap('되돌리기');
    expect(kids().map(x => x.name)).toEqual(['김보기', '이하늘']);
    replace('kid', { id: kids()[0].id });
    await settle();
    expect(text()).toContain('1월 10일에 보냄.');
    await tap('12월');
    expect(kids()[0].years[2026].sent).toBe('');
  });

  it('명단에서 헷갈린 것은 확인하면 사라진다', async () => {
    await start(one('김보기', all(150000), {}, { look: ['장부에 적힌 합계는 1,700,000원입니다.'] }), one('이하늘'));
    expect(text()).toContain('살펴볼 것 1가지');
    await tap('김보기', '보고 고치기');
    expect(text()).toContain('장부에 적힌 합계는 1,700,000원입니다.');
    await tap('확인했습니다');
    expect(kids()[0].years[2026].look).toEqual([]);
  });
});

describe('증명서', () => {
  it('학원 정보가 없으면 그것부터 묻고, 다 적으면 증명서로 간다', async () => {
    store.change(now => Object.assign(now, { kids: [one('김보기')] }), 0);
    replace('home');
    await settle();
    await tap('김보기');
    expect(title()).toBe('우리 학원');
    await tap('증명서 보기');
    expect(wrong()).toBe('증명서에 나올 상호를 적으세요.');
    type('상호', '하늘태권도장');
    type('사업자 등록번호', '1234567890');
    expect(text()).toContain('숫자가 하나 틀린 것 같습니다.');
    type('사업자 등록번호', '1234567891');
    expect(store.data.shop.number).toBe('123-45-67891');
    await tap('증명서 보기');
    expect(text()).toContain('하나를 고르세요.');
    await tap('체육시설', '증명서 보기');
    expect(title()).toBe('김보기');
    await goBack();
    expect(title()).toBe('목록');
  });

  it('다른 서류에 적어 둔 가게 정보를 한 번 넣어 준다', async () => {
    localStorage.setItem('too-liz.statement', JSON.stringify({ v: 1, data: { me: { name: '보기미술학원', owner: '이대표', number: '000-00-00000', address: '', phone: '02-000-0000' } } }));
    await tap('한 명만 만들기');
    replace('shop');
    await settle();
    expect(store.data.shop).toEqual({ name: '보기미술학원', number: '000-00-00000', owner: '이대표', phone: '02-000-0000', address: '' });
    expect(text()).toContain('다른 서류에 적어 둔 것을 넣었습니다.');
    localStorage.removeItem('too-liz.statement');
  });

  it('보내면 보낸 날이 적히고 다음 아이로 넘어간다. 함께 보낼 말에는 아이 이름이 들어간다', async () => {
    await start(one('김보기'), one('이하늘'));
    sent.result = 'sent';
    await tap('김보기');
    await until(() => !document.querySelector('.dock .btn').disabled);
    await tap('PDF로 보내기');
    expect(sent.files[0].name).toBe('2026년 교육비납입증명서 김보기.pdf');
    expect(kids()[0].years[2026]).toMatchObject({ sent: '2027-01-12', saved: false });
    await tap('함께 보낼 말 복사하기');
    expect(sent.copied).toContain('[하늘태권도장] 김보기 어린이의 2026년');
    await tap('다음 아이: 이하늘');
    expect(title()).toBe('이하늘');
    await until(() => !document.querySelector('.dock .btn').disabled);
    await tap('그림으로 보내기');
    expect(sent.files[0].name).toBe('2026년 교육비납입증명서 이하늘.png');
    expect(text()).toContain('증명서를 모두 보냈거나 저장했습니다.');
    await goBack();
    expect(text()).toContain('2장 보냄');
    expect(text()).toContain('1월 12일에 보냄');
  });

  it('저장만 해도 표시가 남지만, 보냈다는 표시를 저장으로 바꾸지는 않는다', async () => {
    await start(one('김보기', all(150000), {}, { sent: '2027-01-10' }), one('이하늘'));
    await tap('김보기');
    await until(() => !document.querySelector('.dock .btn').disabled);
    await tap('휴대폰에 저장');
    expect(kids()[0].years[2026]).toMatchObject({ sent: '2027-01-10', saved: false });
    await tap('다음 아이: 이하늘');
    await until(() => !document.querySelector('.dock .btn').disabled);
    await tap('휴대폰에 저장');
    expect(kids()[1].years[2026]).toMatchObject({ sent: '2027-01-12', saved: true });
  });

  it('적는 날을 바꾸면 그 날로 다시 그리고, 다른 아이의 증명서에도 이어진다', async () => {
    await start(one('김보기'), one('이하늘'));
    await tap('김보기', '적는 날 바꾸기 (2027년 1월 12일)');
    const day = box('적는 날');
    day.value = '2027-01-15';
    day.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    expect(text()).toContain('적는 날 바꾸기 (2027년 1월 15일)');
    await goBack();
    await tap('이하늘');
    expect(text()).toContain('적는 날 바꾸기 (2027년 1월 15일)');
  });

  it('올해 것은 해가 다 가지 않았다고 알려 준다', async () => {
    await start(newKid({ name: '김보기', fee: 150000, years: { 2027: { won: [150000, ...all(0).slice(1)], extra: [], look: [], sent: '', saved: false } } }));
    await tap('›');
    expect(text()).toContain('2027년에 낸 돈');
    await tap('김보기');
    expect(text()).toContain('아직 2027년이 다 가지 않았습니다.');
    await goBack();
    await tap('‹');
    expect(text()).toContain('2026년에 낸 돈이나 이름이 없는 아이 1명');
  });
});

describe('모두 한 파일로', () => {
  it('한 파일로 받고, 컴퓨터에서는 아이마다 하나씩 압축 파일로 받는다', async () => {
    await start(one('김보기', all(150000), { parent: '김어른' }), one('김보기', all(120000), { parent: '김보호' }), one('이하늘'), one('이하늘'));
    sent.wide = true;
    await tap('모두 한 파일로 4장');
    await until(() => /한 파일로 만들었습니다/.test(text()));
    expect(text()).toContain('이 파일은 학부모에게 보내지 마세요.');
    await tap('한 파일로 받기');
    expect(sent.files[0].name).toBe('2026년 교육비납입증명서 4장.pdf');
    await tap('아이마다 하나씩 받기');
    expect(sent.files[0].name).toBe('2026년 교육비납입증명서 4장.zip');
    const files = await openZip(new Uint8Array(await sent.files[0].arrayBuffer()));
    expect(files.names?.() ?? [...files.keys?.() ?? Object.keys(files)]).toEqual(['김보기(김보호)', '김보기(김어른)', '이하늘', '이하늘 2'].map(x => `2026년 교육비납입증명서 ${x}.pdf`));
  });

  it('안 보낸 아이만 고를 수 있고, 모두 준 것으로 표시하고 되돌릴 수 있다', async () => {
    await start(one('김보기', all(150000), {}, { sent: '2027-01-10' }), one('이하늘'), one('정바다'));
    await tap('모두 한 파일로 3장', '안 보낸 2명');
    await until(() => /2장을 한 파일로 만들었습니다/.test(text()));
    await tap('2명 모두 준 것으로 표시하기');
    expect([title(), said()]).toEqual(['목록', '2명을 준 것으로 표시했습니다.']);
    expect(kids().map(x => x.years[2026].sent)).toEqual(['2027-01-10', '2027-01-12', '2027-01-12']);
    await tap('되돌리기');
    expect(kids().map(x => x.years[2026].sent)).toEqual(['2027-01-10', '', '']);
  });
});

describe('목록과 나머지 화면', () => {
  it('이름이 같은 아이는 보호자 이름을 붙이고, 많으면 이름으로 찾는다', async () => {
    await start(one('김보기', all(150000), { parent: '김어른' }), one('김보기', all(120000), { parent: '김보호' }), ...Array.from({ length: 12 }, (_, i) => one(`이${'가나다라마바사아자차카타'[i]}별`)));
    expect(lines().slice(0, 2).map(x => x[0])).toEqual(['김보기(김보호)', '김보기(김어른)']);
    const find = document.querySelector('[aria-label="이름으로 찾기"]');
    put(find, '이다');
    expect([...document.querySelectorAll('.t-list .line')].filter(x => !x.hidden).map(x => clear(x.querySelector('.mine').textContent))).toEqual(['이다별']);
  });

  it('학부모에게 보낼 말을 복사한다', async () => {
    await start(one('김보기'));
    await tap('학부모에게 보낼 말', '글 복사하기');
    expect(sent.copied).toMatch(/^\[하늘태권도장\] 2026년 연말정산에 쓰실 교육비납입증명서를 신청받습니다\./);
  });

  it('빈 서식은 학원 정보를 넣거나 비운다', async () => {
    await start(one('김보기'));
    await tap('빈 서식 뽑기');
    await until(() => !document.querySelector('.dock .btn').disabled);
    await tap('휴대폰에 저장');
    expect(sent.files[0].name).toBe('교육비납입증명서 빈 서식 하늘태권도장.pdf');
    await tap('비우기');
    await until(() => !document.querySelector('.dock .btn').disabled);
    await tap('휴대폰에 저장');
    expect(sent.files[0].name).toBe('교육비납입증명서 빈 서식.pdf');
    expect(kids()[0].years[2026].sent).toBe('');
  });

  it('도장이나 서명을 고르면 저장되고, 하는 일을 바꾸면 그대로 남는다', async () => {
    await start(one('김보기'));
    await tap('우리 학원', '손가락 서명');
    expect(store.data.seal).toBe('ink');
    expect(buttons().map(words)).toContain('서명하기');
    await tap('예능 학원', '빼기');
    expect([store.data.kind, store.data.foot, store.data.seal]).toEqual(['art', false, 'ink']);
  });

  it('보관한 글에는 아이들이 들어 있고 다시 불러올 수 있다', async () => {
    await start(one('김보기'), one('이하늘'));
    await tap('적은 것 보관하기', '적은 것 복사하기');
    const kept = sent.copied;
    expect(kept).toContain('too-liz.tuition');
    await start();
    expect(kids()).toEqual([]);
    store.load(kept);
    expect(sums()).toEqual([['김보기', 1800000], ['이하늘', 1800000]]);
  });
});
