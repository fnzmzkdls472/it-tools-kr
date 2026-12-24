// @vitest-environment node
// 안내 글 '카톡·문자로 택배 주문을 받을 때 보내는 글': 손님이 그 양식을 채워 돌려주면 도구가 그대로 읽는지, 바꿀 곳과 그림과 가는 길이 맞는지 본다
import { Buffer } from 'node:buffer';
import { existsSync, readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import guide, { FORMS } from '../../guide/order-text-for-parcels.mjs';
import { GUIDES } from '../../guides.mjs';
import { gather } from './gather.js';
import { askText, withoutForm } from './model.js';

const PRODUCTS = [{ name: '감귤 5kg', also: '' }, { name: '감귤 10kg', also: '' }];
const plain = text => text.replace(/\[\[((?:\[[^\]]*\]|[^\]])*)\]\]/g, '$1');
// 손님이 칸마다 적은 모습. 적지 않은 칸은 빈 채로 돌아온다
function filled(text, values) {
  return text.split('\n').map((line) => {
    const key = Object.keys(values).find(name => line.startsWith(name));
    return key ? `${line.trimEnd()} ${values[key]}` : line;
  }).join('\n');
}
const ONE = { '상품과 개수:': '감귤 5kg 2박스', '받는 분:': '김보기', '받는 분 전화번호:': '010-0000-0001', '주소(': '서울 중구 세종대로 110 3층', '배송 메시지:': '문 앞에 놓아 주세요' };
const TWO = { '상품과 개수:': '감귤 10kg 1박스', '받는 분:': '이보기', '받는 분 전화번호:': '010-0000-0002', '주소(': '부산 연제구 중앙대로 1001' };
const FROM = { '보내는 분:': '박보기', '보내는 분 전화번호:': '010-0000-0003' };
const short = x => ({ name: x.name, phone: x.phone, address: x.address, items: x.items.map(({ name, qty }) => [name, qty]), note: x.note, from: [x.from.name, x.from.phone], doubts: x.doubts, left: x.left });
const read = (text, products = PRODUCTS) => gather(withoutForm(text), { products }).orders.map(short);
const same = (one, two) => two.replaceAll('-', '') === one.replaceAll('-', '');

const dom = new JSDOM(`<main>${guide.blocks.map(b => `<section${b.id ? ` id="${b.id}"` : ''}><h2>${b.h2}</h2>${b.html}</section>`).join('')}${guide.faq.map(([q, a]) => `<details><summary>${q}</summary>${a}</details>`).join('')}</main>`);
const page = dom.window.document;
const says = [...page.querySelectorAll('.says li')];

describe('손님에게 보내는 주문 양식', () => {
  it('채워서 돌려준 글을 그대로 읽는다. 고르실 것에 적은 값은 주문이 아니다', () => {
    for (const frame of ['', '[김손님] [오전 9:10] ', '2027년 1월 20일 오전 9:10, 김손님 : ']) {
      for (const products of [PRODUCTS, []]) {
        const [got, ...more] = read(frame + filled(plain(FORMS.basic[1]), ONE), products);
        expect(more).toEqual([]);
        expect(got).toMatchObject({ name: '김보기', address: '서울 중구 세종대로 110 3층', items: [['감귤 5kg', 2]], note: '문 앞에 놓아 주세요', from: ['', ''], doubts: [], left: [] });
        expect(same(got.phone, '010-0000-0001')).toBe(true);
      }
    }
  });
  it('선물은 보내는 분까지 읽는다. 한 분에 한 번씩 적은 것은 저마다 다른 주문이다', () => {
    const form = plain(FORMS.gift[1]);
    const again = form.slice(form.indexOf('상품과 개수'));
    for (const text of [`${filled(form, { ...ONE, ...FROM })}\n\n${filled(again, { ...TWO, ...FROM })}`, `${filled(form, { ...ONE, ...FROM })}\n\n${filled(form, { ...TWO, ...FROM })}`]) {
      const got = read(text);
      expect(got.map(x => [x.name, x.address, x.items])).toEqual([['김보기', '서울 중구 세종대로 110 3층', [['감귤 5kg', 2]]], ['이보기', '부산 연제구 중앙대로 1001', [['감귤 10kg', 1]]]]);
      expect(got.map(x => x.from[0])).toEqual(['박보기', '박보기']);
      expect(got.map(x => [...x.doubts, ...x.left])).toEqual([[], []]);
    }
  });
  it('빈칸 이름은 도구에서 복사하는 양식과 같다', () => {
    const labels = text => text.split('\n').filter(line => /: ?$/.test(line)).map(line => line.trim());
    const tool = labels(askText({ name: '보기농장', products: PRODUCTS }));
    expect([...labels(plain(FORMS.basic[1])), ...labels(plain(FORMS.gift[1])).slice(-2)]).toEqual(tool);
    expect(labels(plain(FORMS.gift[1]))).toEqual(tool);
  });
});

describe('안내 글', () => {
  it('글마다 복사 단추가 있고, 바꿀 곳의 표시가 글자로 남지 않는다', () => {
    expect(says.length).toBe(20);
    says.forEach((li) => {
      expect([li.querySelectorAll('b').length, li.querySelectorAll('p').length, li.querySelectorAll('button[data-copy]').length]).toEqual([1, 1, 1]);
      expect(li.textContent).not.toMatch(/\[\[|\]\]|undefined/);
    });
    // 가게 이름 앞뒤의 꺾쇠는 노란 표시 안에 남는다
    expect(says[0].querySelector('mark').textContent).toBe('[보기농장]');
    expect(says[0].querySelector('p').innerHTML.replace(/<br>/g, '\n').replace(/<\/?mark>/g, '')).toBe(plain(FORMS.basic[1]));
  });
  it('더한 값이 맞는다', () => {
    const [, goods, ship, all] = says.find(li => li.querySelector('b').textContent === '입금을 부탁할 때').textContent.match(/([\d,]+)원에 택배비 ([\d,]+)원을 더해 모두 ([\d,]+)원/).map(x => Number(String(x).replaceAll(',', '')));
    expect(goods + ship).toBe(all);
    const island = says.find(li => li.querySelector('b').textContent === '제주나 섬으로 보낼 때').textContent.match(/([\d,]+)원이 더 듭니다\. 더해서 ([\d,]+)원/).slice(1).map(x => Number(x.replaceAll(',', '')));
    expect(all + island[0]).toBe(island[1]);
    // 명절 공지의 택배비도 같은 값이다
    expect(page.querySelector('#season').textContent).toContain(`택배비 ${ship.toLocaleString('ko-KR')}원, 제주와 섬은 ${(ship + island[0]).toLocaleString('ko-KR')}원`);
  });
  it('적은 날짜와 요일이 맞고, 설날 앞뒤의 차례가 맞는다', () => {
    const days = [...page.querySelector('main').textContent.matchAll(/(\d+)월 (\d+)일 ([월화수목금토일])요일/g)].map(([, month, day, week]) => [new Date(Date.UTC(2027, month - 1, day)), week]);
    expect(days.length).toBeGreaterThan(4);
    days.forEach(([day, week]) => expect('일월화수목금토'[day.getUTCDay()]).toBe(week));
    const season = [...page.querySelector('#season').textContent.matchAll(/(\d+)월 (\d+)일/g)].map(([, month, day]) => month * 100 + Number(day));
    expect(season).toEqual([129, 201, 210]);
    expect(page.querySelector('#season').textContent).toContain('2월 1일 월요일부터 3일 수요일까지');
  });
  it('가는 길과 그림이 있다', () => {
    [...page.querySelectorAll('a[href^="#"]')].forEach(a => expect(page.getElementById(a.getAttribute('href').slice(1)), a.outerHTML).toBeTruthy());
    const guides = new Set(GUIDES.map(g => `/guide/${g.slug}`));
    [...page.querySelectorAll('a[href^="/guide/"]')].forEach(a => expect(guides.has(a.getAttribute('href').split('#')[0]), a.outerHTML).toBe(true));
    const pictures = [...page.querySelectorAll('img')];
    expect(pictures.length).toBe(2);
    pictures.forEach((img) => {
      const file = new URL(`../../assets/${img.getAttribute('src')}`, import.meta.url);
      expect(existsSync(file)).toBe(true);
      const bytes = readFileSync(file);
      // webp(VP8L)의 머리에 적힌 크기: 두 배로 찍은 그림이다
      const bits = Buffer.from(bytes).readUInt32LE(21);
      expect([(bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1]).toEqual([2 * img.getAttribute('width'), 2 * img.getAttribute('height')]);
    });
    expect(GUIDES.find(g => g.slug === guide.slug)).toMatchObject({ phone: '/phone/parcel-orders', og: 'parcel-orders' });
  });
});
