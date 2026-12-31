import { existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { TERM } from '../calc/vat-calc.js';
import { page as calculator } from '../calc/vat.mjs';
import { guide, guidePath } from '../guide.mjs';
import { GUIDES } from '../guides.mjs';
import { BOUGHT, SOLD } from './delivery-app-vat.mjs';

const PATH = '/guide/delivery-app-vat';
const g = GUIDES.find(x => guidePath(x) === PATH);
const { document } = new JSDOM(guide(g)).window;
const plain = text => text.replace(/\s+/g, ' ').trim();
const main = plain(document.querySelector('main, article').textContent);
const tables = [...document.querySelectorAll('article table')].map(x => [...x.querySelectorAll('tbody tr')].map(tr => [...tr.cells].map(td => plain(td.textContent))));

describe('배달앱 부가세 안내 글', () => {
  it('지어낸 분식집의 금액은 손으로 셈한 것과 같다', () => {
    // 카드 22,000,000 + 앱의 카드 27,500,000 = 49,500,000. 현금영수증 3,300,000 을 더하면 52,800,000
    // 앱의 기타 1,320,000 + 현금 880,000 = 2,200,000. 모두 55,000,000
    expect(tables[1].map(x => x.slice(1))).toEqual([['22,000,000', '(3)'], ['3,300,000', '(3)'], ['16,500,000', '(3)'], ['1,100,000', '(4)'], ['8,800,000', '(3)'], ['2,200,000', '(3)'], ['220,000', '(4)'], ['880,000', '(4)'], ['55,000,000', '']]);
    expect(tables[2]).toEqual([
      ['(3) 과세 신용카드·현금영수증 발행분', '48,000,000', '4,800,000'],
      ['(4) 과세 기타(정규영수증 외 매출분)', '2,000,000', '200,000'],
      ['(9) 매출 합계', '50,000,000', '5,000,000'],
    ]);
    // 5,000,000 - 2,000,000 - 300,000 - 720,000 - 5,000 - 686,400 = 1,288,600
    expect(tables[4]).toEqual([
      ['(9) 매출 합계', '50,000,000', '5,000,000'],
      ['(10) 세금계산서 수취분 일반매입', '20,000,000', '2,000,000'],
      ['(15) 그 밖의 공제매입세액', '11,720,000', '1,020,000'],
      ['(19) 그 밖의 경감·공제세액', '', '5,000'],
      ['(20) 신용카드매출전표등 발행공제 등', '52,800,000', '686,400'],
      ['(30) 납부할 세액', '', '1,288,600'],
    ]);
    for (const text of ['2,530만 원입니다', '2,882만 원과 현금 88만 원이 빠집니다', '5,280만 원의 1.3%인 686,400원', '신용카드 49,500,000원, 현금영수증 3,300,000원으로', '부가세 300,000원과 식재료의 109분의 9인 720,000원']) {
      expect(main).toContain(text);
    }
    expect([SOLD.apps.length, BOUGHT.food]).toEqual([4, 8720000]);
  });

  it('수수료의 보기도 맞다', () => {
    expect(tables[3]).toEqual([['매출', '1,100,000', '100,000'], ['산 것', '220,000', '20,000']]);
    expect(1100000 - 220000).toBe(880000);
  });

  it('홈택스에 있는 것과 없는 것을 나누어 적는다', () => {
    expect(tables[0].map(x => x[1])).toEqual(['없음', '있음', '없음', '있음', '현금영수증을 끊은 것만']);
    expect(tables[0].map(x => /\((\d)\)/.exec(x[2])?.[1])).toEqual(['3', undefined, '4', undefined, '4']);
  });

  it('신고하는 날은 계산기와 같고, 계산기와 서로 이어진다', async () => {
    expect(TERM.due).toBe('2027-01-25'); // 다음 신고 때는 글의 제목과 앱의 메뉴 이름, 서식의 칸 번호도 다시 본다
    expect(main).toContain('1월 25일(월)까지');
    expect([...document.querySelectorAll('article a[href="/calc/vat"]')].length).toBeGreaterThan(1);
    const html = await calculator();
    expect(html).toContain(`href="${PATH}"`);
    const [, id] = /href="\/guide\/delivery-app-vat#([a-z]+)"/.exec(html);
    expect(document.getElementById(id).tagName).toBe('H2');
  });

  it('그림이 있고, 그림의 설명에 적은 금액이 글에도 있다', () => {
    const pictures = [...document.querySelectorAll('figure.seen img')];
    expect(pictures.map(x => existsSync(new URL(`../assets/img/${/([\w-]+)\.\w+\.webp|([\w-]+)\.webp/.exec(x.getAttribute('src')).slice(1).find(Boolean)}.webp`, import.meta.url)))).toEqual([true, true]);
    const amounts = pictures.flatMap(x => x.alt.match(/\d[\d,]{5,}/g) ?? []);
    expect(amounts.length).toBeGreaterThan(3);
    expect(amounts.filter(x => !main.includes(x))).toEqual([]);
    expect(existsSync(new URL(`../assets/img/og-${g.og}.png`, import.meta.url))).toBe(true);
  });

  it('바깥 링크는 배달의민족, 요기요, 국세청, 법령뿐이고, 쓰지 않기로 한 말이 없다', () => {
    const hosts = new Set([...document.querySelectorAll('article .text a[href^="http"]')].map(a => new URL(a.href).host));
    expect([...hosts].sort()).toEqual(['ceo.baemin.com', 'partner.yogiyo.co.kr', 'www.law.go.kr', 'www.nts.go.kr']);
    expect(main).not.toMatch(/유일|하나뿐|완벽|100%|과태료|벌금|징역|불법|탈세|절세|틀림없|걱정 없|대신 신고해|신고 대행|안 해도 됩니다|안 내도|최저가|할인가|순이익|[\u2018\u2019\u201C\u201D\u2013\u2014\u2026]|undefined|NaN/);
    expect(main).toContain('too-liz는 신고를 대신하지 않습니다');
    expect(main).toContain('국번 없이 126');
    expect(main).toContain('지어낸');
  });
});
