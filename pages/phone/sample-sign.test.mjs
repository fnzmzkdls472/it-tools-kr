// 회원가입서 본보기: 쪽에 적은 그림의 크기, 그리고 건네고 서명해서 종이가 나오고 다시 해 보는 데까지
import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, expect, it, vi } from 'vitest';
import { held, isSigned, now } from './form/state.js';
import { sampleSign } from './sample-sign.mjs';

vi.mock('./form/paint.js', () => ({
  paint: (form, values, { onPage }) => Promise.resolve().then(() => {
    onPage(new Blob(['png']));
    return { pngs: [new Blob(['png'])], pdf: new Blob(['pdf']) };
  }),
}));

// 뒤로 가기는 조금 뒤에 된다. 불렀으면 그것이 올 때까지(길어도 2초) 기다린다
let coming = 0;
for (const name of ['back', 'go', 'forward']) {
  const real = history[name].bind(history);
  history[name] = (...steps) => {
    coming++;
    real(...steps);
  };
}
addEventListener('popstate', () => (coming = 0));
async function settle(times = 100) {
  await new Promise(resolve => setTimeout(resolve, 15));
  if (coming > 0 && times > 0) {
    await settle(times - 1);
  }
}
const app = () => document.querySelector('#app');
const text = () => app().textContent.replaceAll('\u00A0', ' ');
const title = () => app().querySelector('h1')?.textContent;
const signed = () => isSigned(now.keep.docs.get('sample'));
async function tap(...many) {
  for (const words of many) {
    const found = [...app().querySelectorAll('button')].find(el => !el.closest('[hidden]') && !el.disabled && el.textContent.startsWith(words));
    expect(found, words).toBeTruthy();
    found.click();
    await settle();
  }
}
async function draw() {
  const board = app().querySelector('.board svg');
  board.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 200 });
  board.setPointerCapture = () => {};
  [['pointerdown', 40, 40], ['pointermove', 120, 60], ['pointermove', 220, 160], ['pointerup', 220, 160]].forEach(([name, clientX, clientY]) =>
    board.dispatchEvent(Object.assign(new Event(name, { cancelable: true }), { pointerId: 1, clientX, clientY })));
}

beforeAll(async () => {
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('requestAnimationFrame', run => run());
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  document.body.innerHTML = '<div id="app"></div>';
  history.replaceState(null, '', '/custom/sign');
  await import('./form/run-sign.js');
  await settle();
});

it('손으로 적은 종이 그림이 있고, 쪽에 적은 크기와 같다', () => {
  const [, name, ...size] = sampleSign({ script: '', css: '' }).match(/<img src="\/s\/img\/([^"]+)" width="(\d+)" height="(\d+)"/);
  const file = ['../assets/img/', './forms/'].map(place => new URL(place + name, import.meta.url)).find(url => existsSync(url)); // 사이트에 붙이면 앞의 폴더로 옮긴다
  const png = readFileSync(file);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual(size.map(Number));
});

it('직원이 고른 것을 건네면 손님이 읽고 서명하고, 돌려받으면 서명한 종이가 나온다', async () => {
  expect([text().includes('660,000원'), text().includes('손님이 적을 것만')]).toEqual([true, true]);
  await tap('손님 화면 열어 보기');
  expect([title(), Boolean(held()), text().includes('소그룹 레슨 30회, 모두 660,000원입니다.'), text().includes('담당')]).toEqual(['회원가입서', true, true, false]);
  await tap('다 적었습니다', '회원 서명하기');
  await draw();
  await tap('서명 넣기');
  expect([title(), signed()]).toEqual(['서명을 받았습니다', true]);
  await tap('직원은 여기를');
  expect([title(), Boolean(held()), signed()]).toEqual(['4. 종이 한 장으로 나옵니다', false, true]);
  expect(app().querySelectorAll('.papers img')).toHaveLength(1);
});

it('다시 해 보기를 누르면 서명만 지워지고, 앞으로 가기로는 빈 종이가 나오지 않는다', async () => {
  await tap('처음부터 다시 해 보기');
  await settle();
  expect([signed(), text().includes('손님 화면 열어 보기'), text().includes('660,000원')]).toEqual([false, true, true]);
  history.forward();
  await settle();
  await settle();
  expect(text()).toContain('손님 화면 열어 보기');
});

it('적은 것을 이 기기에 남기지 않는다', () => {
  expect(Object.keys(localStorage)).toEqual([]);
});
