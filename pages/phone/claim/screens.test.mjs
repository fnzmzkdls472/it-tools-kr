// 가게 주인이 누르는 대로 눌러 본다. 그리기와 보내기, 모양은 브라우저에서 따로 본다
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { go, replace } from '../core/ui.js';
import { TRADES, empty, newTicket } from './model.js';
import { addPhoto, srcOf, sweep } from './photos.js';
import { store, tidy } from './state.js';

vi.mock('../core/pdf.js', () => ({ print: plan => Promise.resolve({ pngs: plan({}).map(() => new Blob(['png'])), pdf: new Blob(['pdf']) }) }));
vi.mock('../form/photo.js', () => ({
  shrink: file => (file.name === '망가짐' ? Promise.reject(new Error('사진을 열 수 없습니다.')) : Promise.resolve(`data:image/jpeg,${file.name}`)),
  loadImage: src => (src ? Promise.resolve({ src, width: 4, height: 3 }) : Promise.reject(new Error('없음'))),
}));
const sent = vi.hoisted(() => ({ result: 'sent', files: [], copied: '' }));
vi.mock('../core/send.js', async real => ({
  ...await real(),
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

// 뒤로 가기는 조금 뒤에 된다. 컴퓨터가 바쁘면 더 늦으므로, 뒤로 가기를 불렀으면 그것이 올 때까지(길어도 2초) 기다린다
let coming = 0;
for (const name of ['back', 'go']) {
  const real = history[name].bind(history);
  history[name] = (...steps) => {
    coming++;
    real(...steps);
  };
}
addEventListener('popstate', () => (coming = 0));
async function settle(times = 100) {
  await new Promise(resolve => setTimeout(resolve, 20));
  if (coming > 0 && times > 0) {
    await settle(times - 1);
  }
}
const plain = text => text.replaceAll('\u00A0', ' ');
const text = () => plain(document.querySelector('#app').textContent);
const title = () => document.querySelector('.bar h1')?.textContent ?? '맡은 물건';
const said = () => document.querySelector('.toast p')?.textContent;
const wrong = () => [...document.querySelectorAll('.wrong .hint, .wrongs')].map(el => el.textContent).filter(Boolean).join(' / ');
const seen = el => !el.closest('[hidden]') && !el.disabled;
// 단추의 글이나 그 앞부분으로 찾아 누른다. 문자 앱을 여는 단추(a)는 문자를 보내지 않고 표시만 한다
async function tap(...many) {
  for (const words of many) {
    const all = [...document.querySelectorAll('button, a.btn, a.act, .choice label, summary')].filter(seen);
    const found = all.find(el => plain(el.textContent) === words) ?? all.find(el => plain(el.textContent).startsWith(words));
    if (!found) {
      throw new Error(`단추가 없습니다: ${words}\n${all.map(el => el.textContent).join(' | ')}`);
    }
    (found.querySelector('input') ?? found).click();
    await settle();
  }
}
const has = words => [...document.querySelectorAll('button, a.btn, a.act')].filter(seen).some(el => plain(el.textContent).startsWith(words));
const box = label => [...document.querySelectorAll('.field')].find(row => row.querySelector('label')?.textContent.startsWith(label)).querySelector('input, textarea');
function put(input, value) {
  input.focus();
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.blur();
}
const type = (label, value) => put(box(label), value);
const items = () => [...document.querySelectorAll('.item')];
const cells = nth => ['맡은 것', '할 일', '수량', '하나 값'].map(name => items()[nth].querySelector(`[aria-label="${name}"]`));
const writeItem = (nth, ...values) => values.forEach((value, i) => value !== undefined && put(cells(nth)[i], value));
const written = () => items().map((_, i) => cells(i).map(({ value }) => value).join('|'));
const chips = nth => plain([...document.querySelectorAll('.known')][nth].textContent);
async function goBack() {
  history.back();
  await settle();
}
const jobs = () => [...document.querySelectorAll('.jobs')].filter(seen).map(el => [...el.querySelectorAll('.tag')].map(tag => tag.textContent).join(' '));
const groupNames = () => [...document.querySelectorAll('h2.group')].filter(seen).map(el => el.textContent);
async function open(no) {
  [...document.querySelectorAll('.job')].filter(seen).find(el => el.querySelector('.tag').textContent === String(no)).querySelector('button').click();
  await settle();
}
const tickets = () => store.data.tickets;
const last = () => tickets()[tickets().length - 1];
// 문자 앱을 여는 주소에 담긴 글
const sms = words => decodeURIComponent([...document.querySelectorAll('a.btn, a.act')].find(el => el.textContent.startsWith(words)).getAttribute('href'));
async function pickPhotos(...names) {
  const input = document.querySelectorAll('.photo-box input')[1];
  Object.defineProperty(input, 'files', { configurable: true, value: names.map(name => ({ name })) });
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await settle();
  await settle();
}

const TODAY = '2027-02-16'; // 화요일
const ticket = (no, more = {}) => ({ ...newTicket(), id: `t${no}`, no: String(no), day: '2027-02-10', due: TODAY, name: '김민지', phone: '010-0000-0001', items: [{ name: '코트', work: '드라이', qty: 1, price: 18000 }], clear: true, wrote: '2027-02-10', ...more });

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  HTMLCanvasElement.prototype.getContext = () => fakeCanvas();
  document.body.innerHTML = '<button data-start>바로 시작하기</button><div id="app"></div><div class="about"></div>';
  document.body.addEventListener('click', event => event.target.closest('a[href^="sms:"], a[href^="tel:"]') && event.preventDefault());
  history.replaceState(null, '', '/phone/claim-ticket');
  vi.setSystemTime(new Date(`${TODAY}T10:00:00`));
  await import('./app.js');
});
afterAll(() => vi.useRealTimers());

beforeEach(async () => {
  vi.setSystemTime(new Date(`${TODAY}T10:00:00`));
  Object.keys(store.drafts).forEach(name => store.setDraft(name, null));
  document.querySelector('.toast')?.remove();
  Object.assign(sent, { result: 'sent', files: [], copied: '' });
  await shop();
});
// 이 접수증들이 든 가게를 연다
async function shop(list = [], more = {}) {
  store.change((data) => {
    Object.assign(data, empty(), { tickets: list });
    Object.assign(data.shop, list.length ? { trade: 'wash', name: '보기세탁소', phone: '031-000-0000' } : {}, more);
  });
  replace('home');
  await settle();
}

describe('처음 맡기', () => {
  it('빠진 것을 차례로 알리고, 저장하면 접수 번호가 나온다', async () => {
    document.querySelector('[data-start]').click();
    await settle();
    await tap('저장');
    expect(wrong()).toBe('무슨 가게인지 고르세요. 처음 한 번만 묻습니다.');
    await tap('세탁소', '저장');
    expect(wrong()).toBe('맡은 것을 하나는 적으세요.');
    writeItem(0, '코트', '드라이', '1', '18000');
    await tap('있음', '저장');
    expect(wrong()).toBe('어디에 어떤 흠인지 적거나 사진을 찍으세요.');
    type('어떤 흠', '소매에 얼룩');
    await tap('저장');
    expect(wrong()).toBe('손님 이름이나 전화번호를 적으세요.');
    type('전화번호', '01000000001');
    await tap('3일 뒤 (금)', '저장');
    expect(title()).toBe('010-0000-0001접수 번호 1');
    expect(said()).toBe('접수 번호 1번입니다. 번호를 물건에 붙여 두세요.');
    expect(last()).toMatchObject({ no: '1', day: TODAY, due: '2027-02-19', name: '', phone: '010-0000-0001', items: [{ name: '코트', work: '드라이', qty: 1, price: 18000 }], flaw: '소매에 얼룩', clear: false, got: 0, wrote: TODAY });
    expect(store.data.shop.trade).toBe('wash');
    await goBack();
    expect([groupNames(), jobs()]).toEqual([['앞으로 할 것 1'], ['1']]);
    await tap('＋ 물건 맡기');
    expect(text()).not.toContain('무슨 가게'); // 두 번째부터는 묻지 않는다
  });

  it('적은 값이 숫자가 아니면 어느 것인지 짚어 준다', async () => {
    await shop([ticket(1)]);
    await tap('＋ 물건 맡기', '＋ 하나 더 맡기');
    writeItem(0, '바지', '', '영', '3000');
    await tap('저장');
    expect(wrong()).toBe('바지: 수량을 숫자로 적으세요.');
    writeItem(0, undefined, undefined, '2', '조금');
    await tap('저장');
    expect(wrong()).toBe('바지: 값을 숫자로 적으세요. 아직 모르면 비워 두세요.');
    writeItem(0, undefined, undefined, undefined, '999999999');
    await tap('저장');
    expect(wrong()).toBe('바지: 숫자가 너무 큽니다. 다시 보세요.');
    writeItem(0, '', '다림질', '1', '');
    await tap('저장');
    expect(wrong()).toBe('무엇을 맡았는지 적으세요.');
  });

  it('되돌리면 맡은 것이 없던 때로 돌아간다', async () => {
    await shop([ticket(1)]);
    await tap('＋ 물건 맡기', '코트 드라이 18,000');
    type('손님 이름', '박서준');
    await tap('저장', '되돌리기');
    expect(tickets()).toHaveLength(1);
    expect(text()).toContain('지워');
  });
});

describe('눌러서 넣기', () => {
  it('전에 맡은 것을 누를 때마다 하나씩 더해진다', async () => {
    await shop([ticket(1), ticket(2, { items: [{ name: '바지', work: '다림질', qty: 3, price: 3000 }] })]);
    await tap('＋ 물건 맡기');
    expect(written()).toEqual([]);
    await tap('코트 드라이 18,000', '바지 다림질 3,000', '바지 다림질 3,000');
    expect(written()).toEqual(['코트|드라이|1|18,000', '바지|다림질|2|3,000']);
    expect(text()).toContain('2개 × 3,000 = 6,000원');
  });

  it('할 일을 적을 때는 가게에 맞는 할 일이 나오고, 전에 받은 값이 들어간다', async () => {
    await shop([ticket(1)]);
    await tap('＋ 물건 맡기', '＋ 하나 더 맡기');
    writeItem(0, '코트');
    cells(0)[1].focus();
    expect(chips(0)).toBe('할 일입니다. 누르면 채워집니다.드라이물세탁다림질얼룩 빼기기장 줄임');
    await tap('드라이');
    expect(written()).toEqual(['코트|드라이|1|18,000']);
  });

  it('전에 온 손님은 이름 한 글자로 찾아 채운다', async () => {
    await shop([ticket(1), ticket(2, { name: '박서준', phone: '010-0000-0002' })]);
    await tap('＋ 물건 맡기');
    type('손님 이름', '박');
    await tap('박서준 010-0000-0002');
    expect([box('손님 이름').value, box('전화번호').value]).toEqual(['박서준', '010-0000-0002']);
  });

  it('찾는 날을 누르고, 일요일이면 알려 준다', async () => {
    await shop([ticket(1)]);
    await tap('＋ 물건 맡기');
    expect(text()).toContain('비워 두면 인수증에 \'다 되면 연락드리겠습니다\'라고 나옵니다.');
    type('찾는 날', '2027-02-21');
    expect(text()).toContain('일요일입니다.');
    type('찾는 날', '2027-03-01');
    expect(text()).toContain('3·1절입니다.');
    await tap('정하지 않음', '코트 드라이 18,000');
    type('손님 이름', '박서준');
    await tap('18,000원 다 받음', '저장');
    expect(last()).toMatchObject({ due: '', got: 18000 });
    expect(text()).toContain('찾는 날 없음');
  });
});

describe('흠과 사진', () => {
  it('사진은 네 장까지 넣고, 뺄 수 있다. 사진만 있어도 된다', async () => {
    await shop([ticket(1)]);
    await tap('＋ 물건 맡기', '있음', '코트 드라이 18,000');
    await pickPhotos('가', '나', '망가짐');
    expect(document.querySelectorAll('.photo-box img')).toHaveLength(2);
    expect(text()).toContain('사진을 열 수 없습니다.');
    await pickPhotos('다', '라', '마');
    expect([...document.querySelectorAll('.photo-box img')].map(({ src }) => src.slice(-9)).length).toBe(4);
    expect(text()).toContain('4장까지 넣을 수 있습니다. 앞에서부터 2장만 넣었습니다.');
    document.querySelectorAll('.photo-box figure button')[1].click();
    await settle();
    type('손님 이름', '박서준');
    await tap('저장');
    const saved = await Promise.all(last().photos.map(srcOf));
    expect(saved).toEqual(['data:image/jpeg,가', 'data:image/jpeg,다', 'data:image/jpeg,라']);
    await settle();
    expect(document.querySelectorAll('.shots img')).toHaveLength(3);
  });

  it('다른 휴대폰에서 옮겨 와 사진이 없으면 몇 장이 없는지 말한다', async () => {
    await shop([ticket(1, { photos: ['없는 사진', '없는 사진 2'] })]);
    await open(1);
    await settle();
    expect(text()).toContain('사진 2장은 이 휴대폰에 없습니다. 찍은 휴대폰에만 있습니다.');
  });

  it('어느 접수증에도 없는 사진은 하루가 지나면 치운다', async () => {
    const [used, loose] = [await addPhoto({ name: '쓰는 것' }), await addPhoto({ name: '뺀 것' })];
    await shop([ticket(1, { photos: [used] })]);
    await tidy();
    expect(await srcOf(loose)).toBe('data:image/jpeg,뺀 것'); // 방금 뺀 것은 되돌릴 수 있게 둔다
    vi.setSystemTime(new Date('2027-02-18T10:00:00'));
    await tidy();
    expect([await srcOf(used), await srcOf(loose)]).toEqual(['data:image/jpeg,쓰는 것', '']);
    await sweep(new Set());
    expect(await srcOf(used)).toBe('');
  });

  it('흠을 살펴보지 않고 저장하면 접수증 화면에서 알려 준다', async () => {
    await shop([ticket(1, { clear: false })]);
    await open(1);
    expect(text()).toContain('살펴본 것아직 살펴보지 않았습니다');
    await tap('고치기', '없음', '저장');
    expect(last().clear).toBe(true);
    expect(text()).toContain('살펴본 것흠이 없는 것을 확인했습니다');
  });
});

describe('목록과 알리기', () => {
  it('다 됨과 알리기를 차례로 누르면 자리가 옮겨진다', async () => {
    await shop([ticket(1), ticket(2, { due: '2027-02-20' }), ticket(3, { phone: '' })]);
    expect([groupNames(), jobs()]).toEqual([['오늘까지 할 것 2', '앞으로 할 것 1'], ['1 3', '2']]);
    await tap('다 됨');
    expect(said()).toBe('1번이 다 됐습니다. 손님에게 알려 주세요.');
    expect([groupNames(), jobs()]).toEqual([['오늘까지 할 것 1', '손님에게 알릴 것 1', '앞으로 할 것 1'], ['3', '1', '2']]);
    expect(sms('알리기')).toBe('sms:01000000001?&body=[보기세탁소] 맡기신 코트, 다 됐습니다. 찾으러 오세요.\n접수 번호 1\n내실 돈 18,000원\n문의 031-000-0000');
    document.querySelector('a.act').click();
    expect(tickets()[0]).toMatchObject({ ready: TODAY, told: TODAY });
  });

  it('휴대폰 번호가 없으면 알리기가 접수증을 열고, 전화한 다음 표시한다', async () => {
    await shop([ticket(1, { phone: '031-000-0009', ready: TODAY })]);
    await tap('알리기');
    expect(title()).toBe('김민지접수 번호 1');
    expect([has('문자로 알리기'), has('전화하기')]).toEqual([false, true]);
    await tap('알리는 글 복사하기');
    expect(sent.copied).toContain('맡기신 코트, 다 됐습니다.');
    await tap('알렸습니다');
    expect(last().told).toBe(TODAY);
    await tap('안 알린 것으로 하기', '아직 하는 중으로 하기');
    expect(last()).toMatchObject({ told: '', ready: '' });
  });

  it('찾던 말은 접수증을 보고 돌아와도 남고, 드리고 나면 지워진다', async () => {
    await shop([ticket(1, { told: TODAY }), ticket(2, { name: '박서준', phone: '010-0000-0002', spot: '행거 끝' }), ticket(3, { name: '박서준', out: '2027-02-12' })]);
    type('찾기', '서준');
    expect(jobs()).toEqual(['2 3']);
    await open(2);
    await goBack();
    expect([box('찾기').value, jobs()]).toEqual(['서준', ['2 3']]);
    type('찾기', '없는 사람');
    expect(text()).toContain('찾는 것이 없습니다.');
    type('찾기', '서준');
    await open(2);
    await tap('18,000원 받고 드렸습니다');
    expect(said()).toBe('2번, 돈을 받고 드렸습니다.');
    expect([box('찾기').value, tickets()[1].out, tickets()[1].got]).toEqual(['', TODAY, 18000]);
    await tap('되돌리기');
    expect([tickets()[1].out, tickets()[1].got]).toEqual(['', 0]);
  });
});

describe('접수증 한 장', () => {
  it('돈을 받지 않고 드리거나, 돈만 받을 수 있다', async () => {
    await shop([ticket(1, { got: 8000 })]);
    await open(1);
    await tap('드리기만 함');
    expect([said(), last().out, last().got]).toEqual(['1번을 드렸습니다. 남은 돈은 10,000원입니다.', TODAY, 8000]);
    await tap('찾아간 것');
    await open(1);
    expect(has('드렸습니다')).toBe(false);
    await tap('남은 돈 10,000원 받음');
    expect([last().got, has('남은 돈')]).toEqual([18000, false]);
    await tap('아직 안 찾아간 것으로 하기');
    expect([last().out, has('드렸습니다')]).toEqual(['', true]);
  });

  it('값을 모르는 것은 받을 돈을 말하지 않는다', async () => {
    await shop([ticket(1, { items: [{ name: '노트북', work: '점검', qty: 1, price: null }] })]);
    await open(1);
    expect(text()).toContain('값을 적지 않은 것이 있습니다.');
    expect([has('드렸습니다'), has('드리기만 함')]).toEqual([true, false]);
  });

  it('보낸 뒤에 고치면 다시 보내라고 한다. 둔 자리만 바꾼 것은 괜찮다', async () => {
    await shop([ticket(1, { sent: '2027-02-10' })]);
    await open(1);
    type('둔 자리', '행거 끝');
    expect(last()).toMatchObject({ spot: '행거 끝', sent: '2027-02-10' });
    await tap('고치기');
    type('받은 돈', '5000');
    await tap('저장');
    expect([said(), last().sent, last().got]).toEqual(['고쳤습니다. 인수증을 다시 보내세요.', '', 5000]);
    await tap('되돌리기');
    expect(last()).toMatchObject({ sent: '2027-02-10', got: 0 });
  });

  it('같은 손님 것을 또 맡으면 이름과 번호가 채워지고 새 번호가 된다', async () => {
    await shop([ticket(41)]);
    await open(41);
    await tap('같은 손님 것 또 맡기', '코트 드라이 18,000', '저장');
    expect(last()).toMatchObject({ no: '42', name: '김민지', phone: '010-0000-0001', day: TODAY, got: 0, clear: false });
  });

  it('지우면 목록으로 돌아가고, 되돌릴 수 있다. 다른 창에서 지운 것은 그렇다고 말한다', async () => {
    await shop([ticket(1), ticket(2)]);
    await open(1);
    await tap('이 인수증 지우기');
    expect([said(), jobs()]).toEqual(['1번 인수증을 지웠습니다.', ['2']]);
    await tap('되돌리기');
    expect(jobs()).toEqual(['1 2']);
    go('ticket', { id: '없음' });
    await settle();
    expect(text()).toContain('지워');
  });
});

describe('한 달이 넘도록 찾아가지 않는 것', () => {
  const old = more => ticket(1, { due: '2027-01-07', ready: '2027-01-07', told: '2027-01-08', ...more });

  it('세탁소는 2주 안내를 하고, 그 날까지 기다린다', async () => {
    await shop([old()]);
    expect(text()).toContain('알린 지 30일이 넘은 것이 1개 있습니다.');
    await open(1);
    expect(text()).toContain('산 값이 20만 원보다 적은 것만 그렇습니다.');
    expect(sms('2주 안내 문자')).toContain('3월 2일 화요일까지 찾아가지 않으시면 돌려 드릴 책임을 지지 않으며');
    await tap('2주 안내 문자 보내기');
    expect(last().warned).toBe(TODAY);
    replace('ticket', { id: 't1' });
    await settle();
    expect(text()).toContain('2월 16일에 마지막으로 알렸습니다. 3월 2일 화요일까지 기다리세요.');
    vi.setSystemTime(new Date('2027-03-03T10:00:00'));
    replace('ticket', { id: 't1' });
    await settle();
    expect(text()).toContain('기다리기로 한 3월 2일이 지났습니다. 표준약관에 따르면 이제 처분할 수 있습니다.');
    expect(text()).toContain('1372');
  });

  it('비싸게 산 옷이나 세탁소가 아닌 가게에는 2주 안내를 권하지 않는다', async () => {
    await shop([old({ worth: '코트 35만 원, 2025년 11월' })]);
    await open(1);
    expect([has('2주 안내'), text().includes('비싸게 산 옷은 2주 안내만으로 처분할 수 없습니다.')]).toEqual([false, true]);
    await shop([old({ warned: '2027-01-20', worth: '35만 원' })]); // 안내한 뒤에 산 값을 고쳤다
    await open(1);
    expect(text()).not.toContain('이제 처분할 수 있습니다');
    await shop([old()], { trade: 'fix' });
    await open(1);
    expect([has('2주 안내'), text().includes('표준약관'), text().includes('1372 소비자상담센터에 먼저 물어보세요.')]).toEqual([false, false, true]);
  });
});

describe('접수증 보내기', () => {
  it('가게 이름이 없으면 적으라고 하고, 보내면 보낸 날을 적는다', async () => {
    await shop([ticket(7)], { name: '' });
    await open(7);
    await tap('인수증 그림 보내기');
    expect([title(), location.pathname]).toEqual(['인수증 보내기', '/phone/claim-ticket/sheet']);
    expect(text()).toContain('가게 이름이 없습니다.');
    await tap('글로 복사하기');
    expect(sent.copied).toMatch(/^세탁물 인수증 7번\n김민지 님\n/);
    await tap('그림으로 보내기');
    expect([sent.files.map(({ name }) => name), last().sent]).toEqual([['인수증 7 김민지.png'], TODAY]);
  });

  it('보내기를 그만두면 보낸 것으로 하지 않는다', async () => {
    await shop([ticket(7)]);
    await open(7);
    await tap('인수증 그림 보내기');
    sent.result = 'closed';
    await tap('그림으로 보내기');
    expect(last().sent).toBe('');
  });
});

describe('가게 정보와 찾아간 것', () => {
  it('가게를 바꾸면 넣을 말도 바뀌고, 고친 말은 지켜진다', async () => {
    await shop([ticket(1)]);
    await tap('가게 정보');
    expect(box('넣을 말').value).toBe(TRADES.wash.rules);
    await tap('수리점');
    expect([store.data.shop.trade, store.data.shop.rules, box('넣을 말').value]).toEqual(['fix', null, TRADES.fix.rules]);
    type('넣을 말', '우리 가게 말');
    await tap('세탁소');
    expect([store.data.shop.rules, box('넣을 말').value]).toEqual(['우리 가게 말', '우리 가게 말']);
    await tap('처음 글로');
    expect([store.data.shop.rules, box('넣을 말').value, has('처음 글로')]).toEqual([null, TRADES.wash.rules, false]);
    type('여는 시간', '평일 8시~20시');
    expect(store.data.shop.hours).toBe('평일 8시~20시');
  });

  it('찾아간 지 1년이 넘은 것을 한 번에 지운다', async () => {
    await shop([ticket(1, { out: '2026-02-15' }), ticket(2, { out: '2026-02-17' }), ticket(3)]);
    await tap('찾아간 것');
    expect(jobs()).toEqual(['2 1']);
    expect(text()).toContain('2026년 2월 17일에 찾아감');
    await tap('1년 넘은 것 지우기');
    expect([said(), tickets().map(({ no }) => no)]).toEqual(['1개를 지웠습니다.', ['2', '3']]);
    await tap('되돌리기');
    expect(tickets().map(({ no }) => no)).toEqual(['1', '2', '3']);
  });
});

describe('보관하기', () => {
  it('파일에 손님 정보가 들었고 사진은 들지 않았다고 알리며, 그 파일로 되살린다', async () => {
    await shop([ticket(1, { photos: ['사진 번호'] }), ticket(2)]);
    await tap('적은 것 보관하기');
    expect(text()).toContain('사진은 들어 있지 않습니다.');
    const words = store.text();
    expect(words).toMatch(/^too-liz\.com 휴대폰 세탁·수리 접수증에 적은 것을 보관하는 글입니다\./);
    await shop();
    store.load(words);
    expect(tickets().map(({ no, photos }) => [no, photos])).toEqual([['1', ['사진 번호']], ['2', []]]);
  });
});

describe('적다 만 것', () => {
  it('뒤로 갔다 와도 남아 있고, 날이 지나면 찾는 날만 다시 고르게 한다', async () => {
    await shop([ticket(1)]);
    await tap('＋ 물건 맡기', '코트 드라이 18,000', '내일 (수)');
    await pickPhotos('가');
    await goBack();
    vi.setSystemTime(new Date('2027-02-20T10:00:00'));
    await tap('＋ 물건 맡기');
    await settle();
    expect(text()).toContain('적다 만 것입니다.');
    expect([written(), box('찾는 날').value, document.querySelectorAll('.photo-box img').length]).toEqual([['코트|드라이|1|18,000'], '', 1]);
    await tap('비우기');
    expect([written(), text().includes('적다 만 것')]).toEqual([[], false]);
  });

  it('번호를 고치면 다음부터 거기서 이어지고, 같은 번호는 알려 준다', async () => {
    await shop([ticket(1)]);
    await tap('＋ 물건 맡기', '코트 드라이 18,000');
    type('손님 이름', '박서준');
    type('접수 번호', '1');
    expect(text()).toContain('맡고 있는 김민지 손님 것과 번호가 같습니다.');
    type('접수 번호', 'B-100');
    await tap('저장');
    expect(last().no).toBe('B-100');
    await goBack();
    await tap('＋ 물건 맡기');
    expect(text()).toContain('B-101번');
  });
});
