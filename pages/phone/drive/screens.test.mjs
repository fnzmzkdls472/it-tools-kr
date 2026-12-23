// 차를 쓰는 사람이 누르는 대로 눌러 본다. 그리기와 보내기, 모양은 브라우저에서 따로 본다
import { Blob as NodeBlob } from 'node:buffer';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { replace } from '../core/ui.js';
import { look } from './board.js';
import { example } from './example.js';
import { empty } from './model.js';
import { store } from './state.js';

vi.mock('../core/pdf.js', () => ({ print: plan => Promise.resolve({ pngs: plan({}).map(() => new Blob(['png'])), pdf: new Blob(['pdf']) }) }));
const sent = vi.hoisted(() => ({ files: [], copied: '' }));
vi.mock('../core/send.js', async real => ({
  ...await real(),
  send: (files) => {
    sent.files = files;
    return Promise.resolve('sent');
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
const plain = el => el.textContent.replaceAll('\u00A0', ' ');
const text = () => plain(document.querySelector('#app'));
const title = () => (document.querySelector('.bar h1') ? plain(document.querySelector('.bar h1')) : '운행 목록');
const said = () => document.querySelector('.toast p') && plain(document.querySelector('.toast p'));
const wrong = () => [...document.querySelectorAll('.wrong .hint, .wrongs')].map(plain).filter(Boolean).join(' / ');
const seen = el => !el.closest('[hidden]') && !el.disabled;
// 단추의 글이나 그 앞부분으로 찾아 누른다
async function tap(...many) {
  for (const words of many) {
    const all = [...document.querySelectorAll('button, .choice label')].filter(seen);
    const found = all.find(el => plain(el) === words) ?? all.find(el => plain(el).startsWith(words)) ?? all.find(el => (el.getAttribute('aria-label') ?? '').includes(words));
    if (!found) {
      throw new Error(`단추가 없습니다: ${words}\n${all.map(plain).join(' | ')}`);
    }
    (found.querySelector('input') ?? found).click();
    await settle();
  }
}
const row = label => [...document.querySelectorAll('.field')].filter(seen).find(el => el.querySelector('label') && plain(el.querySelector('label')).startsWith(label) && el.querySelector('input:not([type=radio])'));
const box = label => row(label).querySelector('input:not([type=radio])');
function put(input, value) {
  input.focus();
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.blur();
}
const type = (...pairs) => pairs.forEach(([label, value]) => put(box(label), value));
const total = () => plain(document.querySelector('.total dd'));
const often = () => [...document.querySelectorAll('h2 + .known button')].filter(seen).map(plain);
const list = () => [...document.querySelectorAll('.trip')].map(el => el.getAttribute('aria-label').replaceAll('\u00A0', ' '));
const trips = () => [...store.data.trips].sort((a, b) => (a.from - b.from)).map(({ day, from, to, go, work, by, memo }) => [day.slice(5), from, to, go, work, by, memo].join(' ').trim());
async function goBack() {
  history.back();
  await settle();
}
const at = time => vi.setSystemTime(new Date(time));

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('requestAnimationFrame', run => run());
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  HTMLCanvasElement.prototype.getContext = () => fakeCanvas(); // 글자 너비를 재는 데 쓴다
  document.body.innerHTML = '<button data-start>바로 시작하기</button><div id="app"></div><div class="about"></div>';
  history.replaceState(null, '', '/phone/vehicle-log');
  at('2027-01-12T19:10:00');
  await import('./app.js');
});
afterAll(() => vi.useRealTimers());

beforeEach(async () => {
  at('2027-01-12T19:10:00');
  Object.keys(store.drafts).forEach(name => store.setDraft(name, null));
  document.querySelector('.toast')?.remove();
  Object.assign(sent, { files: [], copied: '' });
  await open();
});
// 자료를 비우고 change 로 채운 다음 첫 화면을 연다
async function open(change) {
  store.change((data) => {
    Object.assign(data, empty());
    change?.(data);
  });
  look({ day: '2027-01-12', car: '' }); // 앞의 시험에서 넘겨 보던 달과 차를 잊는다
  replace('home');
  await settle();
}
const CAR = { id: 'c1', plate: '00가 0000', kind: '승용차', start: 100 };
const trip = (id, day, from, to, more) => ({ id, car: 'c1', day: `2027-01-${day}`, wrote: Number(day), who: '김하늘', from, to, go: 0, work: to - from, by: 'odo', memo: '', ...more });
const own = (...some) => open(data => Object.assign(data, { cars: [CAR], trips: some }));

describe('처음 온 사람', () => {
  it('차를 적고 첫 운행을 적으면 목록에 나온다', async () => {
    expect(text()).toContain('예시입니다. 눌러 보세요');
    document.querySelector('[data-start]').click();
    await settle();
    expect(title()).toBe('먼저 차를 적어 주세요');
    await tap('다음: 운행 적기');
    expect(wrong()).toBe('자동차 번호를 적으세요.');
    type(['자동차 번호', ' 00가  0000 '], ['지금 계기판', '숫자']);
    await tap('다음: 운행 적기');
    expect(wrong()).toBe('계기판의 숫자를 적으세요. 모르면 비워 두세요.');
    type(['지금 계기판', '45120']);
    await tap('다음: 운행 적기');
    expect([title(), box('주행 전').value, store.data.cars[0].plate, store.data.cars[0].start]).toEqual(['운행 적기', '45,120', '00가 0000', 45120]);
    type(['주행 후', '45158'], ['쓴 사람', '김하늘'], ['비고', '보기상사 납품']);
    expect(total()).toBe('38 km');
    await tap('업무', '저장');
    expect([title(), said(), list()]).toEqual(['운행 목록', '38 km를 적었습니다.', ['1월 12일 (화), 보기상사 납품, 김하늘, 38 km, 업무 38 km']]);
    expect(text()).toContain('지금 계기판 45,158 km');
    await tap('되돌리기');
    expect(list()).toEqual([]);
  });

  it('계기판을 모르면 비워 두고, 운행을 적을 때 적는다', async () => {
    await tap('바로 시작하기');
    type(['자동차 번호', '00가 0000']);
    await tap('다음: 운행 적기');
    expect([box('주행 전').value, store.data.cars[0].start]).toEqual(['', null]);
    type(['주행 후', '200']);
    await tap('업무', '저장');
    expect(wrong()).toContain('떠날 때 계기판을 적으세요.');
    type(['주행 전', '150']);
    await tap('저장');
    expect(trips()).toEqual(['01-12 150 200 0 50 odo']);
  });
});

describe('운행 적기', () => {
  it('지난번에 끝난 계기판과 늘 쓰는 사람이 채워져 있다', async () => {
    await own(trip('a', '07', 100, 138));
    await tap('＋ 운행 적기');
    expect([box('주행 전').value, box('쓴 사람').value]).toEqual(['138', '김하늘']);
    expect(text()).toContain('지난번(1월 7일)에 적은 계기판입니다. 다르면 고치세요.');
  });

  it('빠지거나 이상한 것은 저장하지 않고 그 칸에 알린다', async () => {
    await own(trip('a', '07', 100, 138));
    await tap('＋ 운행 적기', '저장');
    expect(wrong()).toBe('도착해서 본 계기판을 숫자로 적으세요.');
    type(['주행 후', '138']);
    await tap('저장');
    expect(wrong()).toBe('주행 전(138)보다 커야 합니다. 숫자를 다시 보세요.');
    type(['주행 후', '176']);
    await tap('저장');
    expect(wrong()).toBe('무슨 일로 탔는지 고르세요.');
    await tap('나눠 적기', '저장');
    expect(wrong()).toBe('일로 달린 거리를 적으세요. 없으면 위에서 \'개인\'을 고르세요.');
    type(['업무', '30'], ['출퇴근', '10']);
    await tap('저장');
    expect(wrong()).toBe('모두 더하면 달린 거리 38 km보다 깁니다.');
    type(['출퇴근', '5']);
    expect(plain(document.querySelector('.rest'))).toBe('나머지 3 km는 개인이 쓴 거리입니다.');
    await tap('저장');
    expect(trips()).toEqual(['01-07 100 138 0 38 odo', '01-12 138 176 5 30 odo']);
  });

  it('아주 먼 거리는 한 번 더 눌러야 저장한다', async () => {
    await own(trip('a', '07', 100, 138));
    await tap('＋ 운행 적기', '업무');
    type(['주행 후', '1760']);
    await tap('저장');
    expect([wrong(), trips().length]).toEqual(['달린 거리가 1,622 km입니다. 맞으면 저장을 한 번 더 누르세요.', 1]);
    await tap('저장');
    expect(trips()).toEqual(['01-07 100 138 0 38 odo', '01-12 138 1760 0 1622 odo']);
  });

  it('자주 적는 운행을 누르면 거리와 쓴 일이 들어간다. 적는 법은 다음에도 계기판 그대로다', async () => {
    await own(trip('a', '07', 100, 138, { memo: '보기상사 납품' }), trip('b', '08', 138, 162, { work: 0, go: 24, memo: '출퇴근' }), trip('c', '11', 162, 200, { memo: '보기상사 납품' }));
    await tap('＋ 운행 적기');
    expect(often()).toEqual(['보기상사 납품업무 38 km', '출퇴근출퇴근 24 km']);
    await tap('출퇴근출퇴근 24 km');
    expect([box('달린 거리').value, box('비고').value, total()]).toEqual(['24', '출퇴근', '224 km']);
    await tap('저장');
    expect(trips().at(-1)).toBe('01-12 200 224 24 0 km 출퇴근');
    expect(store.data.by).toBe('odo');
    await tap('＋ 운행 적기', '거리');
    type(['달린 거리', '10.5']);
    await tap('개인', '저장');
    expect([trips().at(-1), store.data.by]).toEqual(['01-12 224 234.5 0 0 km', 'km']); // 손으로 고른 적는 법은 다음에도 쓴다
  });

  it('빠뜨린 날을 넣으면 이어지는 운행을 맞추고, 한 번에 되돌린다', async () => {
    await own(trip('a', '07', 100, 138), trip('b', '08', 138, 162, { by: 'km' }), trip('c', '11', 162, 200, { by: 'km' }));
    const old = trips();
    await tap('＋ 운행 적기', '거리');
    put(document.querySelector('input[type=date]'), '2027-01-07');
    expect(box('주행 전').value).toBe('138');
    type(['달린 거리', '10']);
    await tap('개인', '저장');
    expect(said()).toBe('10 km를 적었습니다. 이어지는 운행 2개의 계기판도 맞췄습니다.');
    expect(trips()).toEqual(['01-07 100 138 0 38 odo', '01-07 138 148 0 0 km', '01-08 148 172 0 24 km', '01-11 172 210 0 38 km']);
    await tap('되돌리기');
    expect(trips()).toEqual(old);
  });

  it('적다 만 것은 다시 열어도 남아 있고, 비울 수 있다', async () => {
    await own(trip('a', '07', 100, 138));
    await tap('＋ 운행 적기');
    type(['주행 후', '150'], ['비고', '은행']);
    await goBack();
    await tap('＋ 운행 적기');
    expect([box('주행 후').value, box('비고').value]).toEqual(['150', '은행']);
    await tap('비우기');
    expect([box('주행 후').value, box('비고').value]).toEqual(['', '']);
  });

  it('고치고 지운다', async () => {
    await own(trip('a', '07', 100, 138, { memo: '납품' }), trip('b', '08', 138, 162, { by: 'km', memo: '은행' }));
    await tap('납품');
    expect([title(), box('주행 후').value]).toEqual(['운행 고치기', '138']);
    type(['주행 후', '140']);
    await tap('저장');
    expect([said(), trips()]).toEqual(['40 km를 고쳤습니다. 이어지는 운행 1개의 계기판도 맞췄습니다.', ['01-07 100 140 0 40 odo 납품', '01-08 140 164 0 24 km 은행']]);
    await tap('납품', '이 운행 지우기');
    expect([said(), trips()]).toEqual(['40 km를 지웠습니다. 이어지는 운행 1개의 계기판도 맞췄습니다.', ['01-08 100 124 0 24 km 은행']]);
    await tap('되돌리기');
    expect(trips()).toEqual(['01-07 100 140 0 40 odo 납품', '01-08 140 164 0 24 km 은행']);
  });
});

describe('운행 목록', () => {
  it('이어지지 않는 곳을 알리고, 누르면 개인 용무로 채운다', async () => {
    await own(trip('a', '07', 100, 138), trip('b', '08', 150, 162));
    expect(plain(document.querySelector('.hole'))).toBe('여기에 적지 않은 12 km가 있습니다.개인 용무로 넣기');
    await tap('개인 용무로 넣기');
    expect([trips(), document.querySelector('.hole')]).toEqual([['01-07 100 138 0 38 odo', '01-08 138 150 0 0 odo 개인 용무', '01-08 150 162 0 12 odo'], null]);
    await tap('되돌리기');
    expect(trips().length).toBe(2);
  });

  it('계기판이 겹치면 넣기 단추 없이 알리기만 한다', async () => {
    await own(trip('a', '07', 100, 138), trip('b', '08', 130, 162));
    expect(plain(document.querySelector('.hole'))).toContain('앞 운행과 계기판이 8 km 겹칩니다.');
    expect(document.querySelector('.hole button')).toBeNull();
  });

  it('달을 넘기며 본다. 다른 달이 있으면 한 해의 합계도 나온다', async () => {
    await own({ ...trip('a', '07', 100, 138), day: '2026-12-30' }, trip('b', '08', 138, 162, { work: 12 }));
    expect([list().length, document.querySelectorAll('.result').length, text().includes('50%')]).toEqual([1, 1, true]);
    await tap('한 달 전');
    expect(list()).toEqual(['12월 30일 (수), 김하늘, 38 km, 업무 38 km']);
    await tap('한 달 전');
    expect(text()).toContain('이달에 적은 운행이 없습니다.');
  });

  it('차가 여러 대면 골라서 보고, 마지막에 적은 차가 먼저 나온다', async () => {
    await open(data => Object.assign(data, { cars: [CAR, { ...CAR, id: 'c2', plate: '00나 1111', start: null }], trips: [trip('a', '07', 100, 138), { ...trip('b', '08', 5, 9), car: 'c2' }] }));
    expect(list()).toEqual(['1월 8일 (금), 김하늘, 4 km, 업무 4 km']);
    await tap('00가 0000');
    expect(list()).toEqual(['1월 7일 (목), 김하늘, 38 km, 업무 38 km']);
    await tap('＋ 운행 적기');
    expect(box('주행 전').value).toBe('138');
    await tap('00나 1111');
    expect(box('주행 전').value).toBe('9');
  });
});

describe('회사와 차', () => {
  it('적는 대로 저장하고, 사업자등록번호에 줄을 넣는다', async () => {
    await own(trip('a', '07', 100, 138));
    await tap('회사와 차');
    type(['회사 이름', '보기상사'], ['사업자 등록번호', '0000000000'], ['결재 칸', '담당, 대표']);
    expect(box('사업자 등록번호').value).toBe('000-00-00000');
    expect(text()).toContain('서류 오른쪽 위에 담당, 대표 칸이 나옵니다.');
    await tap('운행일지', '빼기');
    const { name, no, sign, title: kind, foot } = store.data;
    expect([name, no, sign, kind, foot]).toEqual(['보기상사', '000-00-00000', '담당, 대표', 'log', false]);
  });

  it('차를 더하고, 운행이 있는 차를 지우면 운행도 함께 지우고, 되돌린다', async () => {
    await own(trip('a', '07', 100, 138));
    await tap('회사와 차', '＋ 차 더하기');
    type(['자동차 번호', '00나 1111']);
    await tap('저장');
    expect([title(), said(), store.data.cars.length]).toEqual(['회사와 차', '00나 1111, 차를 더했습니다.', 2]);
    await tap('00가 0000');
    expect(row('지금 계기판')).toBeUndefined(); // 운행이 있으면 계기판은 운행에서 나온다
    await tap('이 차 지우기');
    expect([said(), store.data.cars.length, trips().length]).toEqual(['00가 0000 승용차, 운행 1개와 함께 지웠습니다.', 1, 0]);
    await tap('되돌리기');
    expect([store.data.cars.length, trips().length]).toEqual([2, 1]);
  });
});

describe('서류', () => {
  beforeEach(() => open(data => Object.assign(data, structuredClone(example))));

  it('한 달, 한 해, 고른 날짜로 만들어 보낸다', async () => {
    await tap('1월 서류 만들기');
    expect([title(), location.pathname]).toEqual(['00가 0000 승용차(가솔린)업무용승용차 운행기록부', '/phone/vehicle-log/sheet']);
    expect(text()).toContain('1,074 km');
    await tap('A4 PDF로 보내기');
    expect(sent.files.map(({ name }) => name)).toEqual(['00가 0000 업무용승용차 운행기록부 2027년 1월.pdf']);
    await tap('합계만 글로 복사하기');
    expect(sent.copied.replaceAll('\u00A0', ' ')).toContain('업무사용비율 91.7%');
    await tap('한 해');
    expect(plain(document.querySelector('.month p'))).toBe('2027년');
    await tap('날짜 고르기');
    const [from, to] = document.querySelectorAll('input[type=date]');
    expect([from.value, to.value]).toEqual(['2027-01-01', '2027-12-31']);
    put(from, '2027-01-05');
    put(to, '2027-01-05');
    await tap('이 기간으로 보기');
    expect(plain(document.querySelector('.result'))).toBe('총 주행62 km업무용62 km업무사용비율100%');
    await tap('한 달', '앞의 달');
    expect(text()).toContain('2026년 12월에 적은 운행이 없습니다.');
    await goBack();
    expect([title(), location.pathname]).toEqual(['운행 목록', '/phone/vehicle-log']);
  });

  it('엑셀 파일로 보낸다', async () => {
    const real = globalThis.Blob;
    vi.stubGlobal('Blob', NodeBlob);
    vi.stubGlobal('File', class extends NodeBlob {
      constructor(parts, name, options) {
        super(parts, options);
        this.name = name;
      }
    });
    await tap('1월 서류 만들기', '엑셀 파일로 보내기');
    vi.stubGlobal('Blob', real);
    const [file] = sent.files;
    expect([file.name, file.type]).toEqual(['00가 0000 업무용승용차 운행기록부 2027년 1월.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    expect((await file.text()).slice(0, 2)).toBe('PK');
    expect(text()).toContain('보낸 곳에 파일이 들어갔는지 확인하세요.');
  });

  it('회사 이름이 없거나 계기판이 끊겼으면 알리고, 목록에서 그곳을 보여 준다', async () => {
    await own(trip('a', '07', 100, 138), trip('b', '08', 150, 162));
    await tap('1월 서류 만들기');
    expect(text()).toContain('회사 이름이 없습니다.');
    expect(text()).toContain('계기판이 이어지지 않는 곳이 1군데 있습니다.');
    await tap('목록에서 보기');
    expect([title(), document.querySelectorAll('.hole').length]).toEqual(['운행 목록', 1]);
  });
});

describe('보관하기', () => {
  it('복사한 글을 다시 넣으면 그대로 돌아온다', async () => {
    await open(data => Object.assign(data, structuredClone(example)));
    const kept = structuredClone(store.data);
    await tap('적은 것 보관하기', '적은 것 복사하기');
    const { copied } = sent;
    expect(copied).toContain('차량 운행일지');
    await open();
    await tap('전에 쓰던 자료 불러오기');
    put(document.querySelector('textarea'), copied);
    await settle();
    expect([said().startsWith('차 1대, 운행 27개를 불러왔습니다.'), title(), { ...store.data }]).toEqual([true, '운행 목록', kept]);
  });
});
