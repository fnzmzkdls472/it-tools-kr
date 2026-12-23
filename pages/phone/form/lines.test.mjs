import { beforeEach, describe, expect, it, vi } from 'vitest';
import { today } from '../core/day.js';
import { go, h, start } from '../core/ui.js';
import { read } from './check.js';
import { openKeep } from './keep.js';
import { line } from './line.js';
import { brief, lineList, nextLine } from './lines.js';
import { photoField } from './photos.js';
import { begin, change, now, whole } from './state.js';
import { tiny } from './tiny.mjs';

// 시험하는 곳에는 그림을 그릴 붓이 없어서, 사진을 줄이고 찍은 날을 읽는 일은 파일 이름으로 대신한다
vi.mock('./photo.js', () => ({ loadImage: vi.fn(), shrink: async ({ name }) => `data:image/jpeg;base64,${name}` }));
vi.mock('./taken.js', () => ({ takenOn: async ({ name }) => ({ old: '2026-12-15', now: today() })[name] ?? '' }));

const def = tiny([{
  name: '지출',
  type: 'rows',
  max: 4,
  cols: [
    { name: '영수증', type: 'photo', max: 1 },
    { name: '쓴 곳', type: 'text', must: true },
    { name: '금액', type: 'money', must: true, once: true },
    { name: '쓴 날', type: 'date', start: 'today', must: true },
    { name: '결제', type: 'pick', options: ['카드', '현금'], start: 'last', must: true },
    { name: '내 돈', times: ['금액'], when: { 결제: '현금' }, quiet: true },
  ],
}], [{ lines: '지출', at: [10, 10], cols: [[50, '쓴 곳', '{쓴 곳}']], row: 8, count: 4 }], { example: { 지출: [] } });
const photo = name => `data:image/jpeg;base64,${name}`;
const own = more => ({ '영수증': [], '쓴 곳': '보기상점', '금액': 5000, '쓴 날': '2026-12-15', '결제': '카드', ...more });
const lines = () => whole('a')['지출'];
const field = () => now.form.map['지출'];

async function pick(root, names) {
  const input = root.querySelector('input[type=file]');
  Object.defineProperty(input, 'files', { value: names.map(name => new File([''], name)), configurable: true });
  input.dispatchEvent(new Event('change'));
  await new Promise(resolve => setTimeout(resolve, 20));
}

beforeEach(async () => {
  vi.stubGlobal('scrollTo', () => {});
  document.body.innerHTML = '<main id="app"></main>';
  start({ root: document.getElementById('app'), first: 'home', screens: { home: () => h('section'), line } });
  Object.assign(now, { def, form: read(def), closed: false, keep: await openKeep('test', { hold: true }) });
  begin('a');
});

describe('목록에 보이는 줄', () => {
  it('이름은 사진이 아닌 첫 칸, 금액은 적은 돈이고, 셈에만 쓰는 칸은 나오지 않는다', () => {
    expect(brief(field().cols, own({ 영수증: [photo('a')], 결제: '현금' }))).toEqual(['보기상점', '5,000', '12월 15일, 현금, 영수증 1장']);
  });
});

describe('새 줄의 처음 값', () => {
  it('last 는 윗줄을, 첫 줄이면 지난 서류의 마지막 줄을 따라간다', () => {
    expect(nextLine(field(), [])['결제']).toBe('');
    begin('b');
    change('b', () => ({ 지출: [own(), own({ 결제: '현금' })] }));
    begin('a');
    expect(nextLine(field(), [])['결제']).toBe('현금');
    expect(nextLine(field(), [own()])).toEqual(own({ '쓴 곳': '', '금액': null, '쓴 날': today() }));
  });
});

describe('사진 여러 장으로 줄 만들기', () => {
  const list = () => lineList(field(), lines, value => change('a', doc => ({ ...doc, 지출: value })), 'a');

  it('사진마다 한 줄이 생긴다. 다른 날 찍은 사진이면 그날이 들어가고, 오늘 찍었거나 모르면 비운다', async () => {
    await pick(list(), ['old', 'now', 'none']);
    expect(lines()).toEqual([['old', '2026-12-15'], ['now', ''], ['none', '']].map(([name, day]) => own({ '영수증': [photo(name)], '쓴 곳': '', '금액': null, '쓴 날': day, '결제': '' })));
    expect(document.querySelector('.toast').textContent).toContain('쓴 날에 사진을 찍은 날을 넣었습니다');
  });

  it('남은 줄보다 많이 고르면 들어갈 만큼만 넣고 알린다', async () => {
    change('a', doc => ({ ...doc, 지출: [own()] }));
    const row = list();
    document.body.append(row);
    await pick(row, ['old', 'old', 'old', 'old']);
    expect(lines()).toHaveLength(4);
    expect(row.textContent).toContain('이 종이에는 4줄까지 들어갑니다. 앞에서부터 3장만 넣었습니다.');
  });
});

describe('줄을 적는 화면', () => {
  const press = text => [...document.querySelectorAll('#app button')].find(el => el.textContent === text).click();
  const fill = (label, value) => {
    const input = [...document.querySelectorAll('#app label, #app .field')].find(el => el.textContent.startsWith(label)).querySelector('input');
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  it('다음 줄로 넘어가면 비어 있던 last 칸에 방금 적은 것이 들어간다. 적혀 있던 것은 그대로다', () => {
    const empty = own({ '쓴 곳': '', '금액': null, '결제': '' });
    change('a', () => ({ 지출: [empty, empty, { ...empty, 결제: '카드' }] }));
    go('line', { id: 'a', name: '지출', i: 0 });
    press('저장하고 다음 줄');
    expect(document.querySelector('#app .wrong').textContent).toContain('쓴 곳'); // 덜 적었으면 넘어가지 않는다
    fill('쓴 곳', '보기상점');
    fill('금액', '5000');
    [...document.querySelectorAll('#app .choice input')][1].click();
    press('저장하고 다음 줄');
    expect(lines().map(one => one['결제'])).toEqual(['현금', '현금', '카드']);
    expect(document.querySelector('#app .shift').textContent).toContain('3줄 가운데 2째');
  });
});

it('한 장만 넣는 사진 칸은 크게 보이고, 넣으면 고르는 단추가 숨는다', async () => {
  let photos = [];
  change('a', () => ({ 지출: [own()] }));
  const row = photoField({ name: '영수증', label: '영수증', max: 1 }, 'a', () => photos, (list) => {
    photos = list;
  });
  expect(row.querySelector('.acts').hidden).toBe(false);
  await pick(row, ['old']);
  expect([photos, row.querySelector('.acts').hidden, row.querySelector('.shots').className]).toEqual([[photo('old')], true, 'shots one']);
});
