// 사장님이 누르는 대로 눌러 본다. 모양은 브라우저에서 따로 본다
import { readFileSync } from 'node:fs';
import { Blob, Buffer, File } from 'node:buffer';
import { TextDecoder, TextEncoder } from 'node:util';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { basicForm, formKey } from '../../ship/form.js';
import { readFile } from '../../ship/read.js';
import * as forms from '../../ship/store.js';
import { replace } from '../core/ui.js';
import { empty, newOrder } from './model.js';
import { store } from './state.js';

vi.stubGlobal('TextDecoder', TextDecoder);
vi.stubGlobal('TextEncoder', TextEncoder);
const sent = vi.hoisted(() => ({ result: 'saved', share: false, files: [], copied: '' }));
vi.mock('../core/send.js', async real => ({
  ...await real(),
  canShare: () => sent.share,
  send: (files) => {
    sent.files = files;
    return Promise.resolve(sent.result);
  },
  save: (files) => {
    sent.files = files;
    return Promise.resolve(sent.result);
  },
  copy: (text) => {
    sent.copied = text;
    return Promise.resolve(true);
  },
}));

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
// 파일을 읽고 만드는 일은 조금 걸린다
async function until(look, times = 200) {
  if (!look() && times > 0) {
    await wait(20);
    await until(look, times - 1);
  }
}
const app = () => document.querySelector('#app');
const clear = text => text.replaceAll('\u00A0', ' ');
const text = () => clear(app().textContent);
const title = () => clear(document.querySelector('.bar h1')?.firstChild.textContent ?? '주문 목록');
const said = () => clear(document.querySelector('.toast p')?.textContent ?? '');
const status = () => clear(document.querySelector('.say[role=status]')?.textContent ?? '');
const seen = el => !el.closest('[hidden]') && !el.disabled;
function isOpen(el) {
  return [...(function* parents(x) {
    for (let up = x.closest('details'); up; up = up.parentElement.closest('details')) {
      yield up;
    }
  }(el))].every(x => x.open || el.closest('summary')?.parentElement === x);
}
// 단추의 글이나 그 앞부분으로 찾아 누른다
async function tap(...many) {
  for (const words of many) {
    const all = [...document.querySelectorAll('button, a.btn, .choice label, label.check, summary')].filter(x => seen(x) && isOpen(x));
    const of = el => clear(el.textContent);
    const found = all.find(el => of(el) === words) ?? all.find(el => of(el).startsWith(words)) ?? all.find(el => of(el).includes(words));
    if (!found) {
      throw new Error(`단추가 없습니다: ${words}\n${all.map(of).join(' | ')}`);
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
  const area = document.querySelector('.p-box');
  area.value = words;
  const event = new Event('input', { bubbles: true });
  event.inputType = 'insertFromPaste';
  area.dispatchEvent(event);
  await settle();
}
async function choose(label, name, bytes) {
  const input = [...document.querySelectorAll('input[type=file]')].find(x => x.getAttribute('aria-label') === label);
  Object.defineProperty(input, 'files', { value: [new File([bytes], name)], configurable: true });
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await settle();
}
const sample = name => readFileSync(new URL(`../../assets/files/${name}`, import.meta.url));
const orders = () => store.data.orders;
const lines = () => [...document.querySelectorAll('.p-line')].map(x => clear(x.querySelector('b').textContent));
async function goBack() {
  history.back();
  await settle();
}
const chip = words => [...document.querySelectorAll('.known button')].find(x => clear(x.textContent) === words);
async function sheetOf() {
  const [one] = sent.files;
  const { sheets } = await readFile(new Uint8Array(await one.arrayBuffer()), { name: one.name });
  return { name: one.name, rows: sheets[0].rows };
}

const ONE = '김보기 010-0000-0001\n서울 중구 세종대로 110 3층\n감귤 5kg 2박스\n문앞에 놔주세요';
const TWO = '이보기 / 01000000002 / 부산 연제구 중앙대로 1001 / 한라봉 3kg 1박스';
const LESS = '박보기\n대전 서구 둔산로 100 보기아파트\n감귤 10kg';

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-20T10:00:00'));
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('Blob', Blob);
  vi.stubGlobal('File', File);
  document.body.innerHTML = '<button data-start>바로 시작하기</button><div id="app"></div><div class="about"><a href="/custom">맞춤 제작</a></div>';
  history.replaceState(null, '', '/phone/parcel-orders');
  await import('./app.js');
});
afterAll(() => vi.useRealTimers());

beforeEach(async () => {
  store.change(data => Object.assign(data, empty()), 0);
  Object.keys(store.drafts).forEach(name => store.setDraft(name, null));
  localStorage.removeItem('too-liz.ship');
  Object.assign(sent, { result: 'saved', share: false, files: [], copied: '' });
  document.querySelector('.toast')?.remove();
  replace('home');
  await settle();
});
// 글을 넣어 목록까지 간다
async function start(...letters) {
  await tap('주문 글 넣');
  await paste(letters.join('\n\n'));
  await tap(`${letters.length}건 목록에 넣기`);
}

describe('처음 온 사람', () => {
  it('예시 셋을 눌러 보고, 읽은 것을 칸마다 나누어 본다', async () => {
    expect(document.documentElement.classList.contains('used')).toBe(false);
    expect(text()).toContain('받는 분김보기전화010-0000-0001주소서울 중구 세종대로 110 3층상품감귤 5kg 2개메시지문 앞에 놔주세요');
    await tap('두 곳에 선물');
    expect(document.querySelectorAll('.p-card').length).toBe(2);
    expect(document.querySelector('.p-why')).toBe(null);
    await tap('카톡 대화');
    expect(text()).toContain('받는 분정보기전화010-0000-0005주소울산 남구 중앙로 201상품감귤 5kg 3개');
    expect([...document.querySelectorAll('.p-why li')].map(x => x.textContent)).toEqual(['받는 분의 전화번호가 없습니다.']); // 빠진 것도 알려 준다는 것을 보인다
  });

  it('주문 글이 아니면 그렇다고 하고, 넣는 단추를 내지 않는다', async () => {
    await tap('주문 글 넣어 보기');
    await paste('안녕하세요 오늘 문 여시나요?');
    expect(status()).toBe('주문을 찾지 못했습니다. 이름, 전화번호, 주소, 상품이 적힌 글을 넣어 주세요.');
    expect([...document.querySelectorAll('.dock button')].map(x => x.textContent)).toEqual(['글 없이 직접 적기']);
  });
});

describe('글 넣기', () => {
  it('붙여 넣으면 나뉘어 보이고, 누르면 목록에 들어간다. 되돌리면 글까지 돌아온다', async () => {
    await start(ONE, TWO, LESS);
    expect(title()).toBe('주문 목록');
    expect(said()).toBe('3건을 목록에 넣었습니다.');
    expect(orders().map(x => [x.no, x.name, x.wrote])).toEqual([['0120-001', '김보기', '2027-01-20'], ['0120-002', '이보기', '2027-01-20'], ['0120-003', '박보기', '2027-01-20']]);
    expect(text()).toContain('살펴볼 주문1건');
    expect(text()).toContain('보낼 주문2건');
    expect(lines()).toEqual(['박보기', '이보기', '김보기']);
    expect(document.documentElement.classList.contains('used')).toBe(true);
    await tap('되돌리기');
    expect(orders()).toEqual([]);
    await tap('주문 글 넣');
    expect(document.querySelector('.p-box').value).toContain('이보기');
    expect(status()).toContain('주문 3건을 읽었습니다.');
  });

  it('한 분만 적은 보내는 분은 그 주문에만 넣고, 누르면 모두에게 넣는다', async () => {
    await tap('주문 글 넣어 보기');
    await paste([ONE, TWO, '받는분: 최보기 010-0000-0004 제주시 문연로 6 감귤 10kg 1박스\n보내는분 정보기 010-0000-0005'].join('\n\n'));
    expect(text()).toContain('보내는 분(정보기 010-0000-0005)은 최보기 님 주문에만 넣었습니다.');
    const givers = () => [...document.querySelectorAll('.p-card')].filter(x => x.textContent.includes('정보기')).length;
    expect([givers(), document.querySelector('.p-why')]).toEqual([1, null]);
    await tap('모두에게 넣기');
    expect(givers()).toBe(3);
    expect(text()).not.toContain('주문에만 넣었습니다');
    await tap('3건 목록에 넣기');
    expect(orders().map(x => x.from.name)).toEqual(['정보기', '정보기', '정보기']);
  });

  it('이미 넣은 글은 빼고, 원하면 그래도 넣는다', async () => {
    await start(ONE);
    await tap('주문 글 넣기');
    await paste(`${ONE}\n\n${TWO}`);
    expect(status()).toBe('주문 1건을 읽었습니다. 맞는지 보세요.');
    expect(text()).toContain('이미 넣은 주문 1건은 뺐습니다: 김보기');
    await tap('그래도 넣기');
    expect(status()).toContain('주문 2건을 읽었습니다.');
    await tap('2건 목록에 넣기');
    expect(orders().length).toBe(3);
    await tap('주문 글 넣기');
    await paste(ONE);
    expect(status()).toBe('모두 이미 넣은 주문입니다.');
  });

  it('같은 대화를 다시 넣으면 새로 온 글만큼 그 주문을 고친다', async () => {
    const chat = `[별이맘] [오전 9:12] ${ONE}`;
    await start(chat);
    await tap('주문 글 넣기');
    await paste(`${chat}\n[별이맘] [오전 9:30] 주소 바뀌었어요 세종 한누리대로 2130`);
    expect(status()).toBe('전에 넣은 주문에 새 글이 이어져 있습니다.');
    expect(text()).toContain('목록에 있는 주문 1건은 새로 온 글까지 읽어서 이렇게 고칩니다.');
    expect(document.querySelector('.p-card').textContent).toContain('세종 한누리대로 2130');
    await tap('고치지 않고 새 주문으로 넣기');
    expect(status()).toBe('주문 1건을 읽었습니다. 맞는지 보세요.');
    await tap('고치지 않고 새 주문으로 넣기', '1건 고치기');
    expect(said()).toBe('1건을 고쳤습니다.');
    expect(orders()).toMatchObject([{ no: '0120-001', address: '세종 한누리대로 2130', was: { address: '서울 중구 세종대로 110 3층' } }]);
    await tap('되돌리기');
    expect(orders()).toMatchObject([{ address: '서울 중구 세종대로 110 3층', was: {} }]);
  });

  it('카톡 대화를 통째로 넣으면 사장님의 글을 빼고, 며칠 치를 읽을지 고른다', async () => {
    const chat = [
      '--------------- 2027년 1월 18일 월요일 ---------------', '[정보기] [오전 9:12] 감귤 10kg 하나요 정보기 010-0000-0005 울산 남구 중앙로 201', '[보기농장] [오전 9:20] 네 접수했습니다',
      '--------------- 2027년 1월 20일 수요일 ---------------', '[강보기] [오전 9:13] 한라봉 3kg 하나요', '[보기농장] [오전 9:14] 성함과 주소 부탁드려요. 저희는 010-0000-0009입니다', '[강보기] [오전 9:15] 강보기 / 010-0000-0006 / 세종 한누리대로 2130',
    ].join('\n');
    await tap('주문 글 넣어 보기');
    await paste(chat);
    type('사장님', '보기농장');
    await settle();
    expect(status()).toBe('주문 1건을 읽었습니다. 맞는지 보세요.');
    expect(text()).toContain('1월 20일에 온 글만');
    await tap('모두');
    expect(status()).toContain('주문 2건을 읽었습니다.');
    await tap('2건 목록에 넣기');
    expect(orders().map(x => [x.name, x.day, x.who])).toEqual([['정보기', '2027-01-18', '정보기'], ['강보기', '2027-01-20', '강보기']]);
    expect(store.data.shop.me).toBe('보기농장'); // 다음에는 묻지 않아도 안다
  });

  it('카톡에서 내보낸 파일을 고를 수 있다', async () => {
    await tap('주문 글 넣어 보기', '카톡 대화를 통째로 넣기');
    await choose('대화 파일 고르기', 'KakaoTalk.txt', Buffer.from(`보기 님과 카카오톡 대화\n\n2027년 1월 20일 오전 9:12, 김보기 : ${ONE.replace(/\n/g, ' ')}\n`));
    await until(() => status().startsWith('주문'));
    expect(status()).toContain('주문 1건을 읽었습니다.');
    expect(text()).toContain('KakaoTalk.txt');
    await tap('빼기');
    expect(status()).toBe('');
  });

  it('글 없이 직접 적을 수 있고, 아무것도 적지 않으면 남지 않는다', async () => {
    await tap('주문 글 넣어 보기', '글 없이 직접 적기');
    expect(title()).toBe('주문 직접 적기');
    await goBack();
    if (title() !== '주문 목록') {
      await goBack();
    }
    expect(orders()).toEqual([]);
    expect(document.documentElement.classList.contains('used')).toBe(false);
    await tap('주문 글 넣어 보기', '글 없이 직접 적기');
    type('받는 분', '윤보기');
    type('전화', '01000000007');
    type('주소', '경기 수원시 팔달구 효원로 241');
    await tap('＋ 상품 더하기');
    expect(title()).toBe('주문 직접 적기');
    expect(document.querySelector('.p-why-list')).toBe(null); // 적는 중에는 빠졌다고 알리지 않는다
    put(document.querySelector('.p-items input'), '감귤 5kg');
    await tap('＋');
    await tap('다 적었습니다');
    expect(orders()).toMatchObject([{ name: '윤보기', phone: '010-0000-0007', address: '경기 수원시 팔달구 효원로 241', items: [{ name: '감귤 5kg', qty: 2 }] }]);
    expect(text()).toContain('보낼 주문1건');
  });
});

describe('주문 살펴보기', () => {
  it('까닭을 보고 고치면 줄이 그어지고, 확인하면 다음 주문으로 간다', async () => {
    await start(LESS, '강보기 010-0000-0006\n감귤 5kg 1박스', ONE);
    await tap('강보기');
    expect([...document.querySelectorAll('.p-why-list li')].map(x => clear(x.textContent))).toEqual(['주소가 없습니다.']);
    type('주소', '세종 한누리대로 2130');
    expect(document.querySelector('.p-why-list li').className).toBe('p-solved');
    await tap('확인하고 다음 (1건 남음)');
    expect(title()).toBe('박보기');
    await tap('확인했습니다');
    expect(title()).toBe('주문 목록');
    expect(text()).toContain('보낼 주문3건');
    expect(text()).not.toContain('살펴볼 주문');
    expect(text()).toContain('전화 없음'); // 확인했어도 빠진 것은 줄에 남긴다
  });

  it('상품을 고치고 빼는 동안 방금 바꾼 개수를 잃지 않는다', async () => {
    await start(`${ONE}\n한라봉 3kg 1박스`);
    await tap('김보기');
    await tap('＋');
    expect(orders()[0].items.map(x => x.qty)).toEqual([3, 1]);
    const [, second] = document.querySelectorAll('.p-items .drop');
    second.click();
    await settle();
    expect(orders()[0].items.map(x => [x.name, x.qty])).toEqual([['감귤 5kg', 3]]);
  });

  it('나중에 온 전화번호와 주소를 붙인다', async () => {
    await start('강보기 감귤 5kg 1박스 부탁드려요');
    await tap('강보기', '이 주문에 글 더 붙이기');
    await paste('010-0000-0006\n세종 한누리대로 2130');
    expect(status()).toBe('이렇게 됩니다.');
    await tap('이 주문에 붙이기');
    expect(said()).toBe('붙였습니다.');
    expect(orders()).toMatchObject([{ name: '강보기', phone: '010-0000-0006', address: '세종 한누리대로 2130', items: [{ name: '감귤 5kg', qty: 1 }] }]);
  });

  it('지난번 주소로 보내 달라고 하면 전에 받은 곳을 눌러서 넣는다', async () => {
    await start(ONE);
    store.change(data => (data.orders[0].sent = '2027-01-10'), 0);
    await tap('주문 글 넣기');
    await paste('감귤 5kg 하나 지난번 주소로 보내주세요 김보기 010-0000-0001');
    await tap('1건 목록에 넣기');
    await tap('김보기');
    expect(text()).toContain('지난번 주소로 보내 달라고 하셨습니다.');
    await tap('김보기 010-0000-0001서울 중구 세종대로 110 3층');
    expect(orders()[1].address).toBe('서울 중구 세종대로 110 3층');
    expect(document.querySelector('.p-why-list')).toBe(null);
  });

  it('고쳐 보낸 주소를 넣고, 앞의 주소로 되돌릴 수 있다', async () => {
    await start(`${ONE}\n주소 잘못 보냈어요 세종 한누리대로 2130`);
    expect(text()).toContain('고친 주소');
    await tap('김보기');
    expect(text()).toContain('주소를 나중에 고쳐 보내신 것 같아서 뒤의 것으로 넣었습니다. 앞에 적으신 주소: ‘서울 중구 세종대로 110 3층’');
    await tap('앞의 주소로 되돌리기');
    expect([box('주소').value, orders()[0].doubts]).toEqual(['서울 중구 세종대로 110 3층', []]);
  });

  it('이름 없이 온 글은 어느 분의 주문인지 골라서 합친다', async () => {
    await start(ONE, TWO);
    await tap('주문 글 넣기');
    await paste('주소 바뀌었어요 세종 한누리대로 2130');
    await tap('1건 목록에 넣기', '이름 없음');
    const select = box('다른 주문과 합치기');
    expect([...select.options].map(x => clear(x.textContent))).toEqual(['어느 분의 주문인가요', '이보기, 한라봉 3kg 1개', '김보기, 감귤 5kg 2개']);
    put(select, orders()[0].id);
    await settle();
    expect(said()).toBe('합쳤습니다.');
    expect(orders().map(x => [x.name, x.address, x.doubts])).toEqual([['이보기', '부산 연제구 중앙대로 1001', []], ['김보기', '세종 한누리대로 2130', ['newaddr']]]);
    await tap('되돌리기');
    expect(orders().map(x => x.name)).toEqual(['김보기', '이보기', '']);
  });

  it('나중에 온 주소나 취소한다는 말만 넣어도 그분의 주문에 들어가고, 되돌리면 처음대로다', async () => {
    await start('강보기 010-0000-0006 감귤 5kg 1박스', '이보기 / 01000000002 / 부산 연제구 중앙대로 1001 / 한라봉 3kg 1박스');
    const before = orders().map(x => [x.name, x.address, x.doubts]);
    await tap('주문 글 넣기');
    await paste('010-0000-0006 세종 한누리대로 2130');
    await tap('1건 고치기');
    expect(said()).toBe('1건을 고쳤습니다.');
    expect(orders().map(x => [x.name, x.address])).toEqual([['강보기', '세종 한누리대로 2130'], ['이보기', '부산 연제구 중앙대로 1001']]);
    await tap('되돌리기');
    expect(orders().map(x => [x.name, x.address, x.doubts])).toEqual(before);
    await tap('주문 글 넣기');
    await paste('[별이맘] [오후 1:12] 한 박스만 취소할게요');
    expect(text()).toContain('바꾸거나 취소한다는 글입니다. 누구의 주문인지 찾아서 고쳐 주세요.');
    expect(text()).toContain('별이맘: 한 박스만 취소할게요');
    expect(document.querySelector('.dock').textContent).toBe('글 없이 직접 적기');
  });

  it('지우면 목록에서 빠지고, 되돌리면 제자리로 온다', async () => {
    await start(ONE, TWO);
    await tap('김보기', '이 주문 지우기');
    expect([lines(), said()]).toEqual([['이보기'], '김보기 주문을 지웠습니다.']);
    await tap('되돌리기');
    expect(orders().map(x => x.name)).toEqual(['김보기', '이보기']);
  });

  it('같은 분의 나뉜 주문을 합친다', async () => {
    await start('강보기 010-0000-0006 감귤 5kg 1박스', '이보기 / 01000000002 / 부산 연제구 중앙대로 1001 / 한라봉 3kg 1박스');
    await tap('주문 글 넣기');
    await paste('강보기 세종 한누리대로 2130');
    expect(text()).toContain('목록에 있는 주문 1건은 새로 온 글까지 읽어서 이렇게 고칩니다.');
    await tap('고치지 않고 새 주문으로 넣기', '1건 목록에 넣기');
    await tap('강보기');
    expect(text()).toContain('같은 분의 다른 주문이 있습니다');
    await tap('한 주문으로 합치기');
    expect(orders().map(x => [x.name, x.phone, x.address])).toContainEqual(['강보기', '010-0000-0006', '세종 한누리대로 2130']);
    expect(orders().length).toBe(2);
    await tap('되돌리기');
    expect(orders().length).toBe(3);
  });
});

describe('택배로 보내기', () => {
  it('기본 표로 만들어 받고, 보낸 것으로 하면 목록에서 빠진다', async () => {
    store.change(({ shop }) => Object.assign(shop, { name: '보기농장', phone: '010-0000-0009', address: '제주시 문연로 6' }), 0);
    await start(ONE, TWO, LESS);
    await tap('택배로 보내기 2건');
    expect(text()).toContain('살펴볼 주문 1건은 뺐습니다.');
    await until(() => clear(document.querySelector('.dock').textContent).includes('엑셀 받기'));
    expect(text()).not.toContain('줄마다 똑같이 들어갈 칸입니다'); // 우리 가게에 다 적어 두었다
    await tap('2건 엑셀 받기');
    const { name, rows } = await sheetOf();
    expect(name).toBe('택배 1월 20일 2건.xlsx');
    expect(rows[1].slice(0, 9)).toEqual(['김보기', '010-0000-0001', '', '', '서울 중구 세종대로 110 3층', '감귤 5kg - 2개', 1, '문앞에 놔주세요', '0120-001']);
    expect(rows[2].slice(-3)).toEqual(['보기농장', '010-0000-0009', '제주시 문연로 6']);
    await tap('보낸 것으로 하기');
    expect(said()).toContain('2건을 보낸 것으로 했습니다.');
    expect(orders().map(x => x.sent)).toEqual(['2027-01-20', '2027-01-20', '']);
    expect(text()).toContain('번호가 없는 주문이 2건 있습니다');
  });

  it('비어 있는 보내는 분을 적으면 우리 가게에도 남는다', async () => {
    await start(ONE);
    await tap('택배로 보내기');
    type('보내는 분 이름', '보기농장');
    expect(store.data.shop.name).toBe('보기농장');
    expect(clear(document.querySelector('.v-book').textContent)).toContain('보기농장');
  });

  it('택배사 양식을 한 번 넣으면 그 칸대로 적고 다음에도 기억한다', async () => {
    await start(ONE, TWO);
    await tap('택배로 보내기');
    await choose('택배사 양식 고르기', '어제 올린 파일.xlsx', sample('courier-form.xlsx'));
    await until(() => text().includes('칸대로 적었습니다'));
    expect(text()).toContain('어제 올린 파일');
    await until(() => clear(document.querySelector('.dock').textContent).includes('2건 엑셀 받기'));
    await tap('2건 엑셀 받기');
    const { rows } = await sheetOf();
    const at = rows[0].indexOf('받는분성명');
    expect(rows.slice(1).map(x => x[at])).toEqual(['김보기', '이보기']);
    await goBack();
    await tap('택배로 보내기');
    expect(document.querySelector('.choice input:checked').closest('label').textContent).toBe('어제 올린 파일.xlsx');
    expect(JSON.stringify(forms.load())).not.toMatch(/김보기|이보기|세종대로/); // 손님은 양식과 함께 남기지 않는다
  });

  it('칸에 넣을 것을 바꾸면 표가 바뀌고, 다음에도 그대로다', async () => {
    const form = { ...basicForm(), basic: undefined, file: '우리 양식.xlsx' };
    forms.save(forms.withForm(forms.empty(), JSON.parse(JSON.stringify(form))));
    await start(ONE);
    await tap('택배로 보내기', '칸마다 넣는 것 바꾸기');
    expect(clear(document.querySelector('.v-book').textContent)).toContain('감귤 5kg - 2개');
    put(document.querySelector('select[aria-label="품목명에 넣을 것"]'), 'item');
    await settle();
    expect(clear(document.querySelector('.v-book').textContent)).not.toContain('감귤 5kg - 2개');
    expect(forms.load().forms.find(x => formKey(x) === formKey(form)).columns.find(x => x.name === '품목명').source).toBe('item');
  });

  it('쇼핑몰의 주문 파일이나 읽지 못하는 파일은 양식으로 받지 않는다', async () => {
    await start(ONE);
    await tap('택배로 보내기');
    const pick = async (name, bytes, words) => {
      await choose('택배사 양식 고르기', name, bytes);
      await until(() => text().includes(words));
      expect(text()).toContain(words);
      expect(forms.load().forms).toEqual([]);
    };
    await pick('사진.xlsx', Buffer.from('not an excel file'), '엑셀');
    await pick('주문.xlsx', sample('orders-smart.xlsx'), '비밀번호가 걸린 파일입니다.');
    await pick('쿠팡 주문.xlsx', sample('orders-coupang.xlsx'), '쇼핑몰의 주문 파일 같습니다');
    await tap('택배사 양식이 맞습니다'); // 잘못 알아보았을 때도 막히지 않는다
    expect(text()).toContain('쿠팡 주문.xlsx의 칸대로 적었습니다.');
    expect(forms.load().forms.length).toBe(1);
  });

  it('이번에 보내지 않을 주문을 뺄 수 있다. 다 빼면 만들지 않는다', async () => {
    await start(ONE, TWO);
    await tap('택배로 보내기', '보낼 주문 고르기', '김보기');
    await until(() => clear(document.querySelector('.dock').textContent).includes('1건 엑셀 받기'));
    expect(text()).toContain('주문 1건입니다.');
    await tap('이보기');
    expect(clear(document.querySelector('.dock').textContent)).toBe('보낼 주문을 하나는 골라 주세요.');
    await tap('김보기', '이보기');
  });

  it('같은 분의 주문을 한 상자로 묶고, 풀 수도 있다', async () => {
    await start(ONE, ONE.replace('감귤 5kg 2박스', '한라봉 3kg 1박스'));
    await tap('택배로 보내기');
    expect(text()).toContain('주문 2건을 1상자로 묶었습니다.');
    await tap('같은 분, 같은 주소로');
    expect(text()).toContain('주문 2건입니다.');
    await tap('같은 분, 같은 주소로');
  });

  it('공유할 수 있는 휴대폰에서는 보내기가 먼저다', async () => {
    Object.assign(sent, { share: true, result: 'sent' });
    await start(ONE);
    await tap('택배로 보내기');
    await until(() => clear(document.querySelector('.dock').textContent).includes('1건 보내기'));
    await tap('1건 보내기');
    expect(clear(document.querySelector('.dock').textContent)).toBe('보낼 곳을 고르셨으면 다 된 것입니다.보낸 것으로 하기다시 보내기');
  });

  it('기사님께 보낼 글을 복사한다', async () => {
    await start(ONE);
    await tap('택배로 보내기', '글로 복사하기');
    expect(sent.copied).toContain('택배 1건 (1월 20일)\n\n1. 김보기 010-0000-0001');
  });
});

describe('보낸 다음', () => {
  const done = (id, name, phone, more = {}) => ({ ...newOrder(), id, no: `0120-00${id}`, wrote: '2027-01-20', name, phone, address: '서울 중구 세종대로 110', items: [{ name: '감귤 5kg', qty: 1, doubt: '', many: [] }], sent: '2027-01-20', ...more });
  const have = (...list) => {
    store.change(data => (data.orders = list), 0);
    replace('home');
    return settle();
  };

  it('글로 받은 송장번호를 넣고, 손님에게 알릴 글을 복사한다', async () => {
    await have(done('1', '김보기', '010-0000-0001'), done('2', '이보기', '010-0000-0002'));
    await tap('송장번호 넣기');
    type('택배사', '우체국택배');
    await paste('김보기 1234-5678-9012\n이보기 123456789013\n홍길동 123456789014');
    expect(text()).toContain('2건의 주인을 찾았습니다.');
    expect(text()).toContain('주문을 찾지 못한 번호가 1개 있습니다: 홍길동 1234-5678-9014');
    await tap('2건에 송장번호 넣기');
    expect(orders().map(x => x.track)).toEqual(['123456789012', '123456789013']);
    await tap('송장번호를 알릴 분');
    expect(text()).toContain('2분에게 아직 알리지 않았습니다.');
    await tap('알릴 글 복사');
    expect(sent.copied).toBe('택배를 보냈습니다.\n받는 분: 김보기 님\n보낸 것: 감귤 5kg 1개\n택배사: 우체국택배\n송장번호: 1234-5678-9012');
    expect(orders().map(x => x.told)).toEqual(['2027-01-20', '']);
    const [, sms] = document.querySelectorAll('a.on-phone');
    expect(decodeURIComponent(sms.getAttribute('href'))).toMatch(/^sms:01000000002\?&body=택배를 보냈습니다\./);
  });

  it('선물이면 주문하신 분에게 알린다', async () => {
    await have(done('1', '김보기', '010-0000-0001', { from: { name: '최보기', phone: '010-0000-0004' }, track: '123456789012' }));
    await tap('송장번호를 알릴 분');
    expect(document.querySelector('a.on-phone').getAttribute('href')).toMatch(/^sms:01000000004\?/);
    expect(text()).toContain('주문하신 분 최보기');
  });

  it('같은 이름이 둘이면 어느 분인지 고른다', async () => {
    await have(done('1', '김보기', '010-0000-0001'), done('2', '김보기', '010-0000-0002', { address: '부산 연제구 중앙대로 1001' }));
    await tap('송장번호 넣기');
    await paste('김보기 123456789012');
    expect(text()).toContain('어느 분 것인가요?');
    await tap('김보기 010-0000-0002');
    await tap('1건에 송장번호 넣기');
    expect(orders().map(x => x.track)).toEqual(['', '123456789012']);
  });

  it('택배사에서 받은 파일로 넣고, 거기 적힌 택배사 이름도 기억한다', async () => {
    await have(done('1', '홍길동', '010-0000-1111', { address: '서울 중구 세종대로 110 3층' }));
    await tap('송장번호 넣기');
    await choose('택배사에서 받은 파일 고르기', 'courier-result.xlsx', sample('courier-result.xlsx'));
    await until(() => text().includes('주인을 찾았습니다') || text().includes('찾지 못했습니다'));
    expect(text()).toContain('1건의 주인을 찾았습니다.');
    await tap('1건에 송장번호 넣기');
    expect(orders()[0].track).toMatch(/^\d{10,13}$/);
  });

  it('하나씩 적어도 된다', async () => {
    await have(done('1', '김보기', '010-0000-0001'));
    await tap('송장번호 넣기');
    const row = box('김보기');
    row.value = '1234-5678-9012';
    row.dispatchEvent(new Event('change', { bubbles: true }));
    expect(orders()[0].track).toBe('1234-5678-9012');
    expect(text()).not.toContain('false');
  });

  it('보낸 주문을 엑셀로 받는다. 받은 글과 아직 보내지 않은 주문은 넣지 않는다', async () => {
    await have(done('1', '김보기', '010-0000-0001', { sent: '2026-12-01', track: '123456789012', items: [{ name: '감귤 5kg', qty: 2 }], raw: '받은 글 그대로' }), done('2', '이보기', '010-0000-0002'), { ...newOrder(), id: '3', name: '박보기', address: '세종 한누리대로 2130' });
    await tap('보낸 주문과 찾기');
    await tap('보낸 주문을 엑셀로 받기');
    await until(() => text().includes('보낸 주문 2건을 엑셀에 적었습니다.'));
    await tap('엑셀 받기');
    const { name, rows } = await sheetOf();
    expect(name).toBe('보낸 주문 1월 20일까지.xlsx');
    expect(rows[0].slice(0, 4)).toEqual(['보낸 날', '주문 번호', '받는 분', '전화']);
    expect(rows.slice(1).map(x => [x[0], x[2], x[7], x[12] ?? ''])).toEqual([['2026-12-01', '김보기', '감귤 5kg 2개', '123456789012'], ['2027-01-20', '이보기', '감귤 5kg 1개', '']]);
    expect(JSON.stringify(rows)).not.toMatch(/받은 글 그대로|박보기/);
  });

  it('보낸 주문에서 찾고, 한 달이 넘은 것은 지운다', async () => {
    await have(done('1', '김보기', '010-0000-0001', { sent: '2026-12-01' }), done('2', '이보기', '010-0000-0002'));
    await tap('보낸 주문과 찾기');
    expect(text()).toContain('1월 20일 (수)1건');
    expect(text()).toContain('2026년 12월 1일 (화)1건');
    type('찾기', '0001');
    expect(text()).toContain('찾은 주문1건');
    type('찾기', '');
    await tap('30일 넘은 주문 지우기');
    expect(orders().map(x => x.name)).toEqual(['이보기']);
    await tap('되돌리기');
    expect(orders().length).toBe(2);
  });
});

describe('우리 가게와 상품', () => {
  it('상품을 적으면 짧게 쓴 주문도 알아보고, 전에 넣은 주문의 이름도 맞춘다', async () => {
    await start('김보기 010-0000-0001 서울 중구 세종대로 110 밀감 5키로 2박스');
    await tap('우리 가게와 상품');
    expect(chip('밀감 5키로')).toBeTruthy();
    await tap('＋ 상품 더하기');
    const [name, also] = document.querySelectorAll('.p-items .item input');
    put(name, '감귤 5kg');
    put(also, '밀감, 귤');
    await tap('보낼 주문 1건의 상품 이름 맞추기');
    expect(orders()[0].items).toMatchObject([{ name: '감귤 5kg', qty: 2 }]);
    await goBack();
    await tap('주문 글 넣기');
    await paste('이보기 010-0000-0002\n부산 연제구 중앙대로 1001\n귤 3박스요');
    expect(text()).toContain('감귤 5kg 3개');
  });

  it('손님에게 보낼 양식에 상품이 함께 나온다', async () => {
    store.change(({ shop }) => Object.assign(shop, { name: '보기농장', products: [{ name: '감귤 5kg', also: '' }] }), 0);
    replace('home');
    await settle();
    await tap('손님에게 보낼 주문 양식', '양식 복사하기');
    expect(sent.copied).toContain('[보기농장] 주문서입니다. 아래에 적어서 보내 주세요.\n\n고르실 것\n- 감귤 5kg\n\n상품과 개수: \n받는 분: ');
  });
});
