// 처음 온 사람이 누르는 대로 눌러 본다. 그린 모습과 받은 PDF 의 모습은 브라우저에서 따로 본다
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { blanks } from '../../blanks.mjs';
import { PAPERS } from '../../papers.mjs';
import { fakeCanvas } from '../core/fake-canvas.mjs';

const sent = vi.hoisted(() => ({ result: 'sent', files: null, how: '' }));
vi.mock('../core/send.js', async real => ({
  ...await real(),
  send: (files) => {
    Object.assign(sent, { files, how: 'send' });
    return Promise.resolve(sent.result);
  },
  save: (files) => {
    Object.assign(sent, { files, how: 'save' });
    return Promise.resolve('saved');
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
async function settle(times = 100) {
  await new Promise(resolve => setTimeout(resolve, 20));
  if (coming > 0 && times > 0) {
    await settle(times - 1);
  }
}

const app = () => document.querySelector('#app');
const text = () => app().textContent.replaceAll('\u00A0', ' ');
const title = () => document.querySelector('.bar h1')?.textContent ?? '목록';
const said = () => document.querySelector('.dock [role=status]').textContent;
const labels = () => [...document.querySelectorAll('.field label')].map(el => el.textContent);
const box = label => [...document.querySelectorAll('.field')].find(row => row.querySelector('label').textContent === label).querySelector('input, textarea');
const saved = () => JSON.parse(localStorage.getItem('too-liz.papers')).data;
function type(label, value) {
  const input = box(label);
  input.focus();
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.blur();
}
async function tap(words) {
  const found = [...document.querySelectorAll('button, a.btn')].find(el => el.textContent === words || el.getAttribute('aria-label') === words);
  if (!found) {
    throw new Error(`단추가 없습니다: ${words}`);
  }
  found.click();
  await settle();
}
async function pick(key) {
  document.querySelector(`[data-paper=${key}]`).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  await settle();
}
function bytes(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result));
    reader.readAsArrayBuffer(file);
  });
}
const fileOf = key => new Uint8Array(readFileSync(new URL(`../../assets/files/${PAPERS[key].file}`, import.meta.url)));
const words = str => Buffer.from(str, 'utf16le').swap16().toString('hex').toUpperCase();

const net = { down: false, asked: [] };
beforeAll(async () => {
  history.replaceState(null, '', '/forms');
  localStorage.setItem('too-liz.claim', JSON.stringify({ v: 1, data: { shop: { name: '보기세탁소', phone: '02-123-4567', place: '' } } }));
  document.body.innerHTML = blanks({ script: '', css: '' }).match(/<main[\s\S]*<\/main>/)[0];
  window.scrollTo = () => {};
  HTMLCanvasElement.prototype.getContext = function () {
    return Object.assign(fakeCanvas(), {
      save() {},
      restore() {},
      translate() {},
      drawImage() {},
      getImageData: (x, y, width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4).fill(255) }),
    });
  };
  vi.stubGlobal('Image', class {
    naturalWidth = 1654;
    naturalHeight = 2339;
    get src() {
      return this.url;
    }

    set src(url) {
      this.url = url;
      net.asked.push(url);
      setTimeout(() => this.onload());
    }
  });
  vi.stubGlobal('fetch', async (url) => {
    net.asked.push(url);
    if (net.down) {
      throw new TypeError('Failed to fetch');
    }
    const file = readFileSync(new URL(`../../assets/files/${url.match(/([\w-]+\.pdf)/)[1]}`, import.meta.url));
    return { ok: true, arrayBuffer: () => Promise.resolve(new Uint8Array(file).buffer) };
  });
  await import('./app.js');
});
beforeEach(async () => {
  Object.assign(sent, { result: 'sent', files: null, how: '' });
  net.down = false;
  for (let i = 0; i < 5 && title() !== '목록'; i++) {
    history.back();
    await settle();
  }
});

describe('빈 양식 모음의 화면', () => {
  it('카드를 누르면 그 양식의 화면이 열리고, 다른 도구에 적어 둔 가게 이름이 들어 있다', async () => {
    await pick('laundry');
    expect(title()).toBe('세탁물 인수증');
    expect(location.hash).toBe('#laundry');
    expect(labels()).toEqual(['가게 이름', '전화번호', '주소']);
    expect(box('가게 이름').value).toBe('보기세탁소');
    expect(box('전화번호').value).toBe('02-123-4567');
    expect(text()).toContain('다른 도구에 적어 두신 것을 가져왔습니다.');
    expect(document.documentElement.classList.contains('inner')).toBe(true); // 목록과 머리글을 가린다
    history.back();
    await settle();
    expect(title()).toBe('목록');
    expect(location.hash).toBe('');
    expect(document.documentElement.classList.contains('inner')).toBe(false);
  });

  it('적는 대로 저장하고, 가게 이름을 붙인 파일로 보낸다. 받은 양식 뒤에 적은 글이 붙는다', async () => {
    await pick('laundry');
    type('가게 이름', '  보기  크리닝 ');
    type('전화번호', '01012345678');
    type('주소', '보기로 12');
    expect(saved()).toMatchObject({ name: '보기 크리닝', tel: '010-1234-5678', addr: '보기로 12' });
    expect(box('전화번호').value).toBe('010-1234-5678');
    await tap('PDF로 보내기');
    expect(sent.how).toBe('send');
    expect(sent.files[0].name).toBe('보기 크리닝 세탁물 인수증.pdf');
    expect(sent.files[0].type).toBe('application/pdf');
    expect(said()).toBe('보낸 곳에 PDF가 들어갔는지 확인하세요.');
    const own = await bytes(sent.files[0]);
    const blank = fileOf('laundry');
    expect(own.subarray(0, blank.length)).toEqual(blank);
    const added = Buffer.from(own.subarray(blank.length)).toString('latin1');
    expect(added).toContain(words('보기 크리닝'));
    expect(added).toContain(words('010-1234-5678'));
    expect(added).toContain(words('보기로 12'));

    type('가게 이름', '보기세탁소');
    expect(said()).toBe(''); // 고쳤으면 앞에 보낸 것은 옛것이다
    await tap('휴대폰에 저장');
    expect(sent.how).toBe('save');
    expect(sent.files[0].name).toBe('보기세탁소 세탁물 인수증.pdf');
    expect(said()).toContain('저장했습니다.');
  });

  it('비워 두면 빈 양식 그대로 나온다', async () => {
    await pick('photo');
    type('가게 이름', '');
    for (const label of labels()) {
      type(label, '');
    }
    await tap('휴대폰에 저장');
    expect(sent.files[0].name).toBe('초상권 동의서 빈 양식.pdf');
    expect(await bytes(sent.files[0])).toEqual(fileOf('photo'));
    history.back();
    await settle();
    await pick('laundry');
    expect(box('가게 이름').value).toBe('');
    type('가게 이름', '보기세탁소');
  });

  it('이름을 적을 자리가 없는 양식은 칸 없이 그대로 받는다', async () => {
    await pick('till');
    expect(labels()).toEqual([]);
    expect(text()).toContain('이 양식에는 가게 이름을 적는 칸이 없습니다.');
    expect(text()).not.toContain('이름 없이 빈 양식 그대로 받기');
    await tap('휴대폰에 저장');
    expect(sent.files[0].name).toBe('마감 정산표 빈 양식.pdf');
    expect(await bytes(sent.files[0])).toEqual(fileOf('till'));
  });

  it('인터넷이 끊겨 양식을 못 받았으면 알리고, 다시 누르면 받는다', async () => {
    net.down = true;
    await pick('month');
    await tap('PDF로 보내기');
    expect(sent.files).toBe(null);
    expect(said()).toBe('양식을 받지 못했습니다. 인터넷 연결을 보고 다시 누르세요.');
    net.down = false;
    await tap('PDF로 보내기');
    expect(said()).toBe('다 받았습니다. 이제 누르세요.');
    await tap('PDF로 보내기');
    expect(sent.files[0].name).toBe('보기세탁소 한 달 마감 장부.pdf');
  });

  it('공유창을 닫으면 아무 말도 하지 않고, 받을 수 없는 앱 안이면 다른 브라우저로 가라고 한다', async () => {
    await pick('laundry');
    sent.result = 'closed';
    await tap('PDF로 보내기');
    expect(said()).toBe('');
    sent.result = 'hold';
    await tap('PDF로 보내기');
    expect(said()).toBe('이 앱 안에서는 받을 수 없습니다. 위에 적힌 대로 다른 브라우저에서 여세요.');
  });

  it('종이를 누르면 크게 보이고, 뒤로 가면 적던 화면이다', async () => {
    await pick('laundry');
    await tap('세탁물 인수증 크게 보기');
    expect(title()).toBe('크게 보기');
    expect(document.querySelectorAll('canvas.whole')).toHaveLength(1);
    history.back();
    await settle();
    expect(title()).toBe('세탁물 인수증');
  });

  it('같은 양식을 다시 열어도 그림과 파일을 또 받지 않는다', async () => {
    await pick('laundry');
    history.back();
    await settle();
    net.asked.length = 0;
    await pick('laundry');
    expect(net.asked).toEqual([]);
  });

  it('새 창으로 열려는 것은 막지 않는다', async () => {
    const card = document.querySelector('[data-paper=rice]');
    const href = card.getAttribute('href');
    card.removeAttribute('href'); // jsdom 은 다른 쪽을 열지 못한다. href 가 없으면 지금 쪽으로 가려 하므로 끝에서 기다린다
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
    card.dispatchEvent(event);
    card.setAttribute('href', href);
    await settle();
    expect(event.defaultPrevented).toBe(false);
    expect(title()).toBe('목록');
  });

  it('주소 끝에 양식의 이름이 있으면 바로 그 양식이 열린다', async () => {
    vi.resetModules();
    history.replaceState(null, '', '/forms#academy');
    await import('./app.js');
    await settle();
    expect(title()).toBe('수강신청서');
    expect(location.hash).toBe('#academy');
    expect(labels()).toContain('학원 이름');
    expect(box('학원 이름').value).toBe('보기세탁소');
  });
});
