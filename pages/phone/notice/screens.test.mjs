// 가게 주인이 누르는 대로 눌러 본다. 그림의 모양과 보내기는 브라우저에서 따로 본다
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { go, replace } from '../core/ui.js';
import { WHATS, empty } from './model.js';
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
const title = () => (document.querySelector('.bar h1') ? plain(document.querySelector('.bar h1')) : '첫 화면');
const said = () => document.querySelector('.toast p')?.textContent;
const wrong = () => [...document.querySelectorAll('.wrong .hint, .wrongs')].map(el => el.textContent).filter(Boolean).join(' / ');
const seen = el => !el.closest('[hidden]') && !el.disabled;
async function press(el) {
  (el.querySelector('input') ?? el).click();
  await settle();
}
// 단추의 글이나 그 앞부분으로 찾아 누른다. 고르는 칸은 화면에서처럼 위에 덮인 투명한 칸을 누른다
async function tap(...many) {
  for (const words of many) {
    const all = [...document.querySelectorAll('#app button, #app label, .toast button')].filter(seen);
    const found = all.find(el => plain(el) === words) ?? all.find(el => plain(el).startsWith(words));
    if (!found) {
      throw new Error(`단추가 없습니다: ${words}\n${all.map(plain).join(' | ')}`);
    }
    await press(found);
  }
}
const row = label => [...document.querySelectorAll('.field')].find(el => plain(el.querySelector('label, .label')).startsWith(label));
const box = label => row(label).querySelector('input, textarea');
function put(input, value) {
  input.focus();
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.blur();
}
const type = (label, value) => put(box(label), value);
const week = (nth, day) => press([...document.querySelectorAll('.weekly')][nth].querySelector(`[aria-label="${day}요일"]`));
const date = words => press([...document.querySelectorAll('.cal button')].find(el => el.getAttribute('aria-label').startsWith(words)));
const offs = () => [...document.querySelectorAll('.cal .off b')].map(plain).join(' ');
const list = () => [...document.querySelectorAll('.made')].map(plain);
const picked = label => plain(row(label).querySelector('input:checked').closest('label'));
const notes = () => store.data.notes;
async function goBack() {
  history.back();
  await settle();
}

let fonts;
beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('requestAnimationFrame', run => run());
  vi.stubGlobal('Path2D', class {});
  vi.stubGlobal('FontFace', class {
    load() {
      return fonts ? Promise.resolve(this) : Promise.reject(new Error('없음'));
    }
  });
  document.fonts = { add() {} };
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  HTMLCanvasElement.prototype.getContext = () => {
    const fake = fakeCanvas();
    return new Proxy(fake, { get: (it, key) => (key in it ? it[key] : () => {}) });
  };
  document.body.innerHTML = '<button data-start>바로 시작하기</button><div id="app"></div><div class="about"><button id="sample" data-make="stop" data-color="pink" data-font="plain">임시 휴무</button><button id="phrase" data-make="seol">설날</button><button id="scene" data-make="lunar" data-scene="pouch" data-font="batang">설날 인사</button><a id="rule" href="/guide/new-year-greetings-for-shops#rule">인사 문자</a></div>';
  history.replaceState(null, '', '/phone/shop-notice');
  vi.setSystemTime(new Date('2026-12-23T10:00:00'));
  await import('./app.js');
});
afterAll(() => vi.useRealTimers());

beforeEach(async () => {
  fonts = true;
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
  replace('home');
  await settle();
}

// 글씨는 한 번 받으면 다시 받지 않으므로 이것을 맨 앞에서 본다
describe('글씨 받기', () => {
  it('못 받으면 휴대폰 글씨로 그렸다고 알리고, 다시 열면 또 받아 본다', async () => {
    fonts = false;
    await tap('화장실', '그림 만들기');
    const words = '글씨를 받지 못해서 휴대폰 글씨로 그렸습니다. 인터넷이 되는 곳에서 다시 열어 보세요.';
    expect(text()).toContain(words);
    await tap('반듯하게');
    expect(text()).not.toContain(words);
    fonts = true;
    await tap('둥글게');
    expect(text()).not.toContain(words);
  });
});

describe('휴무 달력', () => {
  it('처음 온 사람이 쉬는 요일과 날짜를 눌러 만들고, 보내고, 다음 달 것까지 만든다', async () => {
    document.querySelector('[data-start]').click();
    await settle();
    expect(title()).toBe('무엇을 만들까요?');
    await tap('휴무 달력');
    expect([title(), text().includes('2027년 1월'), offs()]).toEqual(['1월 휴무 안내', true, '']); // 20일이 지났으니 다음 달이다
    type('가게 이름', '보기카페');
    await week(0, '월');
    expect(offs()).toBe('4 11 18 25');
    await date('1월 1일(금)');
    await date('1월 25일(월)');
    expect(offs()).toBe('1 4 11 18');
    await tap('그림 만들기');
    expect(title()).toBe('1월 휴무 안내');
    expect(notes()).toMatchObject([{ what: 'month', month: '2027-01', weekly: [1], flips: ['2027-01-01', '2027-01-25'], look: { color: 'cream', font: 'jua', size: 'square' } }]);
    expect(store.data).toMatchObject({ shop: '보기카페', weekly: [1] });
    await tap('그림으로 보내기');
    expect(sent.files.map(({ name, type }) => [name, type])).toEqual([['보기카페 1월 휴무 안내 네모.png', 'image/png']]);
    await tap('글로 복사하기');
    expect(sent.copied).toBe('[보기카페] 1월 휴무 안내\n쉬는 날: 매주 월요일, 1일(금)\n문을 여는 날: 25일(월)\n이용에 참고해 주세요.');
    await tap('2월 것 만들기');
    expect([title(), offs(), box('가게 이름').value]).toEqual(['2월 휴무 안내', '1 8 15 22', '보기카페']);
    await tap('그림 만들기');
    await goBack();
    await goBack();
    expect([title(), list()]).toEqual(['첫 화면', ['2월 휴무 안내매주 월요일 쉽니다.12월 23일에 만듦', '1월 휴무 안내매주 월요일, 1일(금) 쉽니다. 25일(월)은 엽니다.12월 23일에 만듦']]);
  });

  it('쉬는 요일을 바꾸면 하루씩 눌러 둔 그 요일의 것은 거꾸로 뒤집히지 않는다', async () => {
    await tap('휴무 달력');
    await date('1월 14일(목)');
    await week(0, '목');
    expect(offs()).toBe('7 14 21 28');
    await week(0, '목');
    expect(offs()).toBe('');
  });

  it('달을 옮기면 그 달의 것만 저장된다', async () => {
    await tap('휴무 달력');
    await date('1월 14일(목)');
    await tap('›');
    expect([title(), offs()]).toEqual(['1월 휴무 안내', '']);
    await date('2월 15일(월)');
    await tap('그림 만들기');
    expect(notes()[0]).toMatchObject({ month: '2027-02', flips: ['2027-02-15'] });
    expect(title()).toBe('2월 휴무 안내');
  });

  it('시간이 다른 날은 날짜와 시간을 모두 적어야 하고, 쉬는 날을 고르면 여는 날이 된다', async () => {
    await tap('휴무 달력');
    await week(0, '일');
    await tap('＋ 시간이 다른 날');
    const [days, say] = document.querySelector('.different').children;
    put(say, '18시까지');
    await tap('그림 만들기');
    expect(wrong()).toBe('날짜를 고르세요. 필요 없으면 빼세요.');
    days.value = '2027-01-24';
    days.dispatchEvent(new Event('change', { bubbles: true }));
    expect([wrong(), offs()]).toEqual(['', '3 10 17 31']);
    await tap('그림 만들기');
    expect(notes()[0]).toMatchObject({ weekly: [0], flips: ['2027-01-24'], says: [{ day: '2027-01-24', say: '18시까지' }] });
  });
});

describe('며칠 쉬기', () => {
  it('설날은 연휴가 채워져 있고, 하루로 바꿀 수 있다', async () => {
    await tap('설날');
    expect([box('쉬는 첫날').value, box('마지막 날').value, text().includes('4일 동안 쉬고, 2월 10일(수)부터 엽니다.')]).toEqual(['2027-02-06', '2027-02-09', true]);
    await tap('설날 하루');
    expect(text()).toContain('1일 동안 쉬고, 2월 8일(월)부터 엽니다.');
    await tap('연휴 내내');
    type('여는 시각', '10:00');
    await tap('그림 만들기');
    expect(notes()[0]).toMatchObject({ what: 'seol', from: '2027-02-06', to: '2027-02-09', at: '10:00', look: { color: 'red', font: 'batang' } });
  });

  it('다시 여는 날이 매주 쉬는 요일이면 알려 주고, 눌러서 하루 더 쉰다', async () => {
    await open(data => (data.weekly = [1]));
    await tap('설날', '설날 하루');
    expect(text()).toContain('월요일은 매주 쉬는 날입니다. 2월 8일까지 쉬기');
    await tap('2월 8일까지 쉬기');
    expect([box('마지막 날').value, text().includes('2일 동안 쉬고, 2월 9일(화)부터 엽니다.')]).toEqual(['2027-02-08', true]);
  });

  it('첫날을 뒤로 옮기면 마지막 날이 따라가고, 마지막 날이 앞이면 저장하지 않는다', async () => {
    await tap('임시 휴무');
    expect([box('쉬는 첫날').value, box('마지막 날').value]).toEqual(['2026-12-24', '2026-12-24']);
    type('쉬는 첫날', '2027-01-14');
    expect(box('마지막 날').value).toBe('2027-01-14');
    type('마지막 날', '2027-01-10');
    await tap('그림 만들기');
    expect([wrong(), notes().length]).toEqual(['첫날보다 앞입니다. 다시 고르세요.', 0]);
  });

  it('언제 열지 모르면 마지막 날과 시각은 묻지 않는다', async () => {
    await tap('내부 공사', '언제 다시 열지 아직 모릅니다');
    expect([row('마지막 날').hidden, row('여는 시각').hidden, text().includes('12월 24일(목)부터 쉰다고 적습니다.')]).toEqual([true, true, true]);
    await tap('그림 만들기');
    expect(notes()[0]).toMatchObject({ from: '2026-12-24', to: '', at: '' });
  });
});

describe('영업시간', () => {
  it('요일은 한 묶음에만 있고, 다 고르지 않으면 쉬는 날이 된다', async () => {
    await tap('영업시간');
    await week(1, '금');
    expect([...document.querySelectorAll('.weekly')].map(el => [...el.querySelectorAll('[aria-pressed=true]')].map(plain).join(''))).toEqual(['월화수목', '금토일']);
    await week(0, '월');
    expect(text()).toContain('고르지 않은 요일(월)은 \'쉽니다\'로 나옵니다.');
    type('쉬는 시간 시작', '15:00');
    await tap('그림 만들기');
    expect(wrong()).toBe('쉬는 시간은 시작과 끝을 모두 고르세요.');
    type('쉬는 시간 끝', '16:30');
    await tap('그림 만들기', '글로 복사하기');
    expect(sent.copied).toBe('영업시간 안내\n화 ~ 목 11:00 ~ 21:00\n금 ~ 일 11:00 ~ 21:00\n월요일 쉽니다\n브레이크타임 15:00 ~ 16:30\n공휴일에는 시간이 달라질 수 있습니다.');
  });

  it('묶음을 더하면 남은 요일이 들어가고, 빈 묶음은 저장하지 않는다', async () => {
    await tap('영업시간');
    await week(1, '일');
    await tap('＋ 시간이 다른 요일');
    expect(document.querySelectorAll('.weekly')).toHaveLength(3);
    await week(2, '일');
    await tap('그림 만들기');
    expect(wrong()).toBe('요일을 하나는 고르세요. 필요 없으면 이 묶음을 빼세요.');
    await press([...document.querySelectorAll('.span')][2].querySelector('.drop:last-child'));
    await tap('그림 만들기');
    expect(notes()[0].lines.map(({ days }) => days)).toEqual([[1, 2, 3, 4, 5], [6]]);
  });
});

describe('CCTV 와 와이파이', () => {
  it('안내판은 연락처가 없으면 만들지 않고, A4 PDF 로 보낸다', async () => {
    await tap('CCTV', '그림 만들기');
    expect(wrong()).toBe('연락받을 전화번호를 적으세요. 법에서 꼭 적으라고 한 것입니다.');
    type('관리책임자 연락처', '02-123-4567');
    await tap('범죄 예방', '시설 안전', '그림 만들기');
    expect(wrong()).toBe('하나는 고르세요.');
    await tap('화재 예방', '범죄 예방', '그림 만들기');
    expect(notes()[0]).toMatchObject({ why: ['범죄 예방', '화재 예방'], tel: '02-123-4567' });
    await tap('A4 PDF로 보내기');
    expect(sent.files.map(({ name, type }) => [name, type])).toEqual([['CCTV 촬영 중.pdf', 'application/pdf']]);
  });

  it('방침은 빈칸을 차례대로 알려 주고, 만든 다음 안내판으로 이어진다', async () => {
    const need = ['비워 둘 수 없습니다.', '비워 둘 수 없습니다.', '연락받을 전화번호를 적으세요. 법에서 꼭 적으라고 한 것입니다.', '하고 있는 것을 하나는 누르세요.', '며칠 동안 보관하는지 숫자로 적으세요.', ''];
    await tap('CCTV 방침');
    type('보관 기간', '');
    const got = [];
    for (const fill of [() => type('대수와 위치', '매장 안 2대'), () => type('관리책임자', '홍길동'), () => type('관리책임자 연락처', '02-123-4567'), () => type('보관 기간', '14'), () => tap('녹화기와 앱에', '영상을 보여 주거나'), () => {}]) {
      await tap('방침 만들기');
      got.push(wrong());
      await fill();
    }
    expect(got).toEqual([need[0], need[1], need[2], need[4], need[3], need[5]]);
    expect(notes()[0]).toMatchObject({ what: 'policy', cams: '매장 안 2대', boss: '홍길동', team: '따로 두지 않음', days: 14, care: ['lock', 'log'], from: '2026-12-23' });
    expect([title(), document.querySelectorAll('.looks .field').length]).toEqual(['CCTV 운영·관리 방침', 1]); // 색도 글씨도 고르지 않는다
    await tap('글로 복사하기');
    expect(sent.copied).toContain('보관 기간: 찍은 날부터 14일');
    await tap('A4 PDF로 보내기');
    expect(sent.files.map(({ name, type }) => [name, type])).toEqual([['CCTV 운영·관리 방침.pdf', 'application/pdf']]);
    await tap('CCTV 안내판도 만들기');
    expect([title(), box('관리책임자 연락처').value]).toEqual(['CCTV 촬영 중', '02-123-4567']);
    await tap('그림 만들기', '운영·관리 방침 보기');
    expect(title()).toBe('CCTV 운영·관리 방침');
  });

  it('와이파이는 이름이 있어야 하고, 짧은 비밀번호는 다시 묻는다', async () => {
    await tap('와이파이', '그림 만들기');
    expect(wrong()).toBe('와이파이 이름을 적으세요.');
    type('와이파이 이름', 'bogi_cafe_5G');
    type('비밀번호', 'coffee');
    await tap('그림 만들기');
    expect(wrong()).toBe('와이파이 비밀번호는 8자부터입니다. 빠진 글자가 있는지 보세요.');
    type('비밀번호', '');
    await tap('빼기', '그림 만들기');
    expect(notes()[0]).toMatchObject({ ssid: 'bogi_cafe_5G', pass: '', qr: false });
  });
});

describe('만든 것 다루기', () => {
  it('색과 글씨와 크기를 고르면 다음 안내문도 그 모양으로 시작한다', async () => {
    await tap('재료 소진', '그림 만들기', '분홍', '굵게', '세로');
    expect([picked('색'), picked('글씨'), picked('크기'), notes()[0].look, store.data.look]).toEqual(['분홍', '굵게', '세로', { color: 'pink', font: 'black', size: 'tall' }, { color: 'pink', font: 'black', size: 'tall' }]);
    await tap('휴대폰에 저장');
    expect(sent.files[0].name).toBe('오늘 영업을 마칩니다 세로.png');
    await goBack();
    await tap('＋ 안내문 만들기', '주차', '그림 만들기');
    expect(notes()[1].look).toEqual({ color: 'pink', font: 'black', size: 'square' });
    await tap('빼기'); // 작은 글씨
    expect(store.data.foot).toBe(false);
  });

  it('명절에 고른 모양은 다음 안내문까지 따라가지 않는다', async () => {
    await tap('설날', '그림 만들기', '흑백');
    expect([notes()[0].look.color, store.data.look.color]).toEqual(['gray', 'cream']);
  });

  it('진한 색을 A4 로 고르면 잉크 이야기를 한다', async () => {
    await tap('재료 소진', '그림 만들기', '까망', 'A4');
    expect(text()).toContain('바탕이 진한 색은 잉크가 많이 듭니다. 종이로 뽑을 때는 하양이나 흑백이 좋습니다.');
    await tap('하양');
    expect(text()).not.toContain('잉크');
  });

  it('고친 것은 되돌릴 수 있고, 지운 것도 되돌릴 수 있다', async () => {
    await tap('직접 쓰기', '그림 만들기');
    expect(wrong()).toBe('제목이나 알릴 말을 적으세요.');
    type('제목', '  케이크   예약 ');
    await tap('그림 만들기', '고치기');
    type('제목', '케이크 예약 받습니다');
    await tap('저장');
    expect([title(), said()]).toEqual(['케이크 예약 받습니다', '고쳤습니다. 그림을 다시 보내세요.']);
    await tap('되돌리기');
    expect(notes()[0].title).toBe('케이크 예약');
    await tap('이 안내문 지우기');
    expect([title(), notes().length, said()]).toEqual(['첫 화면', 0, '케이크 예약 안내문을 지웠습니다.']);
    await tap('되돌리기');
    expect(list()).toEqual(['케이크 예약12월 23일에 만듦']);
  });

  it('적다 말고 나가면 남아 있고, 처음부터 다시 적을 수 있다', async () => {
    await tap('주차');
    type('제목', '주차는 옆 건물에');
    await goBack();
    await tap('주차');
    expect([box('제목').value, text().includes('적다 만 것입니다.')]).toEqual(['주차는 옆 건물에', true]);
    await tap('처음부터');
    expect([box('제목').value, text().includes('적다 만 것입니다.')]).toEqual(['주차 안내', false]);
  });

  it('목록에서 고른 다음 뒤로 가면 목록이다', async () => {
    await tap('재료 소진', '그림 만들기');
    await goBack();
    await tap('＋ 안내문 만들기', '주차', '그림 만들기');
    expect(title()).toBe('주차 안내');
    await goBack();
    expect([title(), list().length]).toEqual(['첫 화면', 2]);
  });
});

describe('쪽에서 바로 시작하기', () => {
  it('본보기 그림을 누르면 그 색과 글씨로, 문구를 누르면 정해 둔 모양으로 만들어진다', async () => {
    document.querySelector('#sample').click();
    await settle();
    expect(title()).toBe('임시 휴무 안내');
    await tap('그림 만들기');
    expect(notes()[0].look).toEqual({ color: 'pink', font: 'plain', size: 'square' });
    document.querySelector('#phrase').click();
    await settle();
    await tap('그림 만들기');
    expect(notes()[1].look).toEqual({ ...WHATS.seol.look, size: 'square' });
  });
});

describe('인사 그림', () => {
  const choices = label => [...row(label).querySelectorAll('label')].map(plain);

  it('가게 이름만 적어도 그림이 되고, 그림을 바꾸면 남는다', async () => {
    await tap('새해 인사');
    expect([title(), box('보내는 사람').placeholder, box('인사말').value]).toEqual(['새해 복 많이 받으세요', '예: 초록세탁소 드림', WHATS.hello.text]);
    type('가게 이름', '초록세탁소');
    expect(box('보내는 사람').placeholder).toBe('초록세탁소 드림');
    await tap('그림 만들기');
    expect(notes()[0]).toMatchObject({ what: 'hello', scene: 'sunrise', year: 2027, lead: 'all', to: '', by: '', look: { font: 'batang', size: 'square' } });
    expect([choices('그림'), text().includes('색')]).toEqual([['해돋이', '양 가족', '복주머니', '매화', '눈 오는 밤'], false]);
    await tap('양 가족');
    expect(notes()[0].scene).toBe('sheep');
    await tap('글로 복사하기');
    expect(sent.copied).toBe(`새해 복 많이 받으세요.\n${WHATS.hello.text}\n초록세탁소 드림`);
    await tap('그림으로 보내기');
    expect(sent.files.map(({ name }) => name)).toEqual(['초록세탁소 새해 복 많이 받으세요 네모.png']);
  });

  it('받는 분만 바꿔 여러 장을 만들고, 한 번 뒤로 가면 목록이다', async () => {
    await tap('새해 인사');
    type('가게 이름', '초록세탁소');
    type('인사말', '새해에도 잘 부탁드립니다.');
    await tap('2027년 새해', '그림 만들기', '매화');
    for (const name of ['보기상사 사장님께', '오름설비 사장님께']) {
      await tap('받는 분만 바꿔서');
      expect([box('받는 분').value, box('인사말').value, picked('맨 윗줄')]).toEqual(['', '새해에도 잘 부탁드립니다.', '2027년 새해']);
      type('받는 분', name);
      await tap('그림 만들기');
    }
    expect(notes().map(({ to, scene }) => [to, scene])).toEqual([['', 'plum'], ['보기상사 사장님께', 'plum'], ['오름설비 사장님께', 'plum']]);
    await tap('그림으로 보내기');
    expect(sent.files[0].name).toBe('초록세탁소 새해 복 많이 받으세요 오름설비 사장님께 네모.png');
    await goBack();
    expect([list().length, list()[0].includes('오름설비 사장님께')]).toEqual([3, true]);
  });

  it('진한 그림을 A4 로 고르면 잉크 이야기를 하고, 지운 그림은 되돌릴 수 있다', async () => {
    await tap('설날 인사', '그림 만들기', 'A4');
    expect(text()).toContain('바탕이 진한 그림은 잉크가 많이 듭니다.');
    await tap('매화');
    expect(text()).not.toContain('잉크');
    await tap('이 그림 지우기');
    expect([notes().length, said()]).toEqual([0, '인사 그림을 지웠습니다.']);
    await tap('되돌리기');
    expect(notes().length).toBe(1);
  });

  it('받는 분을 바꾸려던 그림이 지워졌으면 알린다', async () => {
    go('write', { what: 'hello', like: 'x' });
    await settle();
    expect(document.querySelector('.field')).toBeNull();
  });

  it('쪽 안의 그림을 누르면 그 그림으로, 문자 이야기를 누르면 안내 글로 간다', async () => {
    document.querySelector('#scene').click();
    await settle();
    await tap('그림 만들기');
    expect(notes()[0]).toMatchObject({ what: 'lunar', scene: 'pouch', look: { font: 'batang' } });
    let went = 0;
    document.querySelector('#rule').addEventListener('click', (e) => {
      e.preventDefault();
      went++;
    }, { once: true });
    await tap('손님들께 문자로 보내려면');
    expect(went).toBe(1);
  });
});

describe('문구 고르기', () => {
  it('누른 문구가 덧붙일 말에 들어가고, 고쳐서 쓸 수 있다', async () => {
    await tap('설날');
    const words = () => document.querySelector('.words');
    expect(plain(words())).toContain('고향 가시는 길 조심히');
    words().open = true;
    await tap('고향 가시는 길');
    expect(words().open).toBe(false);
    expect(box('덧붙일 말').value).toBe('고향 가시는 길 조심히 다녀오시고, 건강한 모습으로 다시 뵙겠습니다.');
    await tap('그림 만들기');
    expect(notes()[0].text).toBe('고향 가시는 길 조심히 다녀오시고, 건강한 모습으로 다시 뵙겠습니다.');
  });
  it('줄을 바꾼 문구는 줄이 그대로 들어가고, 고를 것이 없으면 나오지 않는다', async () => {
    await tap('재료 소진', '오늘 준비한 것을');
    expect(box('알릴 말').value).toBe('오늘 준비한 것을 모두 팔았습니다. 찾아 주셔서 고맙습니다.\n내일 오전 11시에 다시 열겠습니다.');
    await open();
    await tap('가게 이전');
    expect(document.querySelector('.words')).toBeNull();
  });
});

describe('값', () => {
  const lines = () => [...document.querySelectorAll('.cost')];
  const values = () => lines().map(line => [...line.querySelectorAll('input')].map(({ value }) => value).join('|'));
  // nth 번째 줄의 칸을 차례로 채운다
  const fill = (nth, ...said) => said.forEach((value, i) => value === null || put(lines()[nth].querySelectorAll('input')[i], value));
  const act = (nth, words) => press([...lines()[nth].querySelectorAll('button')].find(el => plain(el) === words));

  it('가격 변경: 지금 값과 바뀌는 값을 적으면 그대로 표가 된다', async () => {
    await tap('가격 변경');
    expect([title(), values(), box('바뀌는 날').value]).toEqual(['가격 변경 안내', ['||', '||', '||'], '2027-01-01']);
    fill(0, '아메리카노', '3000', '3500');
    fill(1, '쑥 라떼', '', '6천');
    fill(2, '카페라떼', '4000', ''); // 값이 그대로라 빠진다
    expect(values()).toEqual(['아메리카노|3,000|3,500', '쑥 라떼||6,000', '카페라떼|4,000|']);
    await tap('그림 만들기');
    expect(notes()[0]).toMatchObject({ what: 'price', from: '2027-01-01', items: [{ name: '아메리카노', was: 3000, will: 3500 }, { name: '쑥 라떼', was: '', will: 6000 }] });
    await tap('글로 복사하기');
    expect(sent.copied).toContain('아메리카노: 3,000원 → 3,500원');
  });

  it('줄을 넣고, 빼고, 위로 옮긴다', async () => {
    await tap('가격표');
    expect(lines().map(plain)).toEqual(['↑빼기', '↑빼기', '↑빼기']);
    fill(0, '커피', '');
    fill(1, '카페라떼', '4500');
    fill(2, '아메리카노', '3500');
    await act(2, '↑');
    expect(values()).toEqual(['커피|', '아메리카노|3,500', '카페라떼|4,500']);
    expect(lines()[0].querySelector('.up').disabled).toBe(true);
    await tap('＋ 품목 더 넣기');
    expect(document.activeElement).toBe(lines()[3].querySelector('input'));
    fill(3, '녹차', '4000');
    await act(1, '빼기');
    expect(values()).toEqual(['커피|', '카페라떼|4,500', '녹차|4,000']);
    await tap('그림 만들기');
    expect(notes()[0].items.map(({ name, will }) => `${name}${will}`)).toEqual(['커피', '카페라떼4500', '녹차4000']);
    expect(notes()[0].from).toBe('');
  });

  it('한꺼번에 올리고 되돌린다', async () => {
    await tap('가격 변경', '500원씩');
    expect(said()).toBe('지금 값을 먼저 적으세요.');
    fill(0, '아메리카노', '3000');
    fill(1, '카페라떼', '4500', '4700');
    await tap('500원씩');
    expect([values(), said()]).toEqual([['아메리카노|3,000|3,500', '카페라떼|4,500|5,000', '||'], '바뀌는 값 2개를 채웠습니다.']);
    await tap('되돌리기');
    expect(values()).toEqual(['아메리카노|3,000|', '카페라떼|4,500|4,700', '||']);
    await tap('10%씩');
    expect(values()).toEqual(['아메리카노|3,000|3,300', '카페라떼|4,500|5,000', '||']); // 4,950원은 5,000원으로
    await tap('5%씩');
    expect(values()[1]).toBe('카페라떼|4,500|4,700');
  });

  it('잘못 적은 줄 바로 아래에 알린다', async () => {
    await tap('가격 변경');
    const told = () => [document.querySelector('.wrongs').previousElementSibling === lines().find(line => line.contains(document.activeElement)), wrong()];
    fill(0, '아메리카노', '3000', '삼천오백쯤');
    await tap('그림 만들기');
    expect(told()).toEqual([true, '숫자로 적으세요. 예: 3,500']);
    fill(0, '', '3000', '3500');
    await tap('그림 만들기');
    expect(told()).toEqual([true, '이름을 적으세요. 필요 없는 줄은 빼세요.']);
    fill(0, '아메리카노', '3000', '');
    await tap('그림 만들기');
    expect(told()).toEqual([true, '바뀌는 값을 적으세요.']);
    await act(0, '빼기');
    expect(wrong()).toBe('');
    await tap('그림 만들기'); // 품목이 하나도 없으면 글만 있는 안내문이다
    expect(notes()[0].items).toEqual([]);
    await open();
    await tap('가격표', '그림 만들기');
    expect(told()).toEqual([true, '하나는 적으세요.']);
    fill(0, '커피', '');
    await tap('그림 만들기');
    expect(told()).toEqual([true, '값을 하나는 적으세요.']);
  });

  it('가격표를 만들어 두면 가격 변경에 지금 값이 채워진다. 고칠 때는 적은 그대로다', async () => {
    await tap('가격표');
    fill(0, '커피', '');
    fill(1, '아메리카노', '3500');
    await tap('그림 만들기');
    await goBack();
    await tap('＋ 안내문 만들기', '가격 변경');
    expect([values(), text().includes('전에 적은 값을 채워 두었습니다.')]).toEqual([['아메리카노|3,500|'], true]);
    fill(0, null, null, '4000');
    await tap('그림 만들기', '고치기');
    expect([values(), text().includes('전에 적은 값을 채워 두었습니다.')]).toEqual([['아메리카노|3,500|4,000'], false]);
    await goBack();
    await tap('바뀐 값으로 가격표 만들기');
    expect([title(), values()]).toEqual(['가격표', ['커피|', '아메리카노|4,000']]);
    await tap('그림 만들기');
    expect(text()).not.toContain('바뀐 값으로');
  });

  it('회원권 요금표는 보증보험에 들었는지 골라야 하고, 값이 바뀌면 이것을 새로 만든다', async () => {
    const pickOne = words => press([...document.querySelectorAll('label')].find(el => plain(el) === words).querySelector('input'));
    await tap('회원권 요금표');
    expect([title(), row('보장 내용').hidden, box('덧붙일 말').value.includes('위약금')]).toEqual(['이용요금과 환불 기준', true, true]);
    fill(0, '그룹 수업 30회', '660000');
    await tap('그림 만들기');
    expect(row('보증보험').textContent).toContain('하나를 고르세요.');
    await pickOne('들었음');
    expect(row('보장 내용').hidden).toBe(false);
    await tap('그림 만들기');
    expect(row('보장 내용').textContent).toContain('보장하는 곳과 기간, 금액을 적으세요.');
    put(box('보장 내용'), '보기보험, 300만원');
    await tap('그림 만들기');
    expect(notes()[0]).toMatchObject({ what: 'club', safe: 'yes', cover: '보기보험, 300만원', items: [{ name: '그룹 수업 30회', was: '', will: 660000 }] });
    await tap('고치기');
    await pickOne('들지 않았음');
    await tap('저장');
    expect(notes()[0]).toMatchObject({ safe: 'no', cover: '' });
    await goBack();
    await tap('＋ 안내문 만들기', '가격 변경');
    fill(0, null, null, '700000');
    await tap('그림 만들기', '바뀐 값으로 회원권 요금표 만들기');
    expect([title(), values()]).toEqual(['이용요금과 환불 기준', ['그룹 수업 30회|700,000']]);
    await tap('그림 만들기'); // 보증보험은 전에 고른 대로 이어진다
    expect(notes().map(({ what }) => what)).toEqual(['club', 'price', 'club']);
  });

  it('아무것도 적지 않고 나가면 적다 만 것이 남지 않고, 적다 만 것은 이어서 적는다', async () => {
    await tap('가격 변경');
    await goBack();
    expect(store.drafts).toEqual({});
    await tap('가격 변경');
    fill(0, '아메리카노', '3000', '35');
    await goBack();
    await tap('가격 변경');
    expect([values()[0], text().includes('적다 만 것입니다.')]).toEqual(['아메리카노|3,000|35', true]);
  });

  it('교습비 변경은 만 원씩 올리고, 과정이라고 적는다', async () => {
    await tap('학원비 변경');
    expect([title(), text().includes('＋ 과정 더 넣기'), lines()[0].querySelector('input').placeholder]).toEqual(['교습비 변경 안내', true, '예: 초등 수학']);
    fill(0, '초등 수학 주 3회', '220000');
    await tap('20,000원씩');
    expect(values()[0]).toBe('초등 수학 주 3회|220,000|240,000');
  });
});

// 화면을 처음부터 다시 여는 것이라 맨 끝에서 본다
describe('안내 글에서 바로 오기', () => {
  it('주소 끝에 적힌 것을 만드는 화면에서 시작하고, 모르는 것이면 첫 화면이다', async () => {
    for (const [hash, where] of [['#policy', 'CCTV 운영·관리 방침'], ['#toString', '첫 화면'], ['#lunar-1-plum', '즐거운 설 보내세요'], ['#stop-4', '임시 휴무 안내']]) {
      vi.resetModules();
      history.replaceState(null, '', `/phone/shop-notice${hash}`);
      await import('./app.js');
      await settle();
      expect([title(), location.hash]).toEqual([where, '']);
    }
    expect(box('덧붙일 말').value).toBe('재료가 제때 들어오지 않아 쉽니다. 제대로 준비해서 다시 열겠습니다.');
  });
});
