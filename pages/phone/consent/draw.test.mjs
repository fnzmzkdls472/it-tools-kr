// 동의서 종이. 손님이 읽고 적은 것이 하나도 빠지지 않고, 잘리거나 겹치지 않는지
import { describe, expect, it } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { A4, paper } from '../core/paper.js';
import { BLUE } from '../core/stack.js';
import { consent } from './draw.js';
import { KINDS } from './kinds.js';
import { MANY, MAX, PART, PARTS, blankAnswers, frozen, newForm, newItem, picks, sealed } from './model.js';

const SHOP = { shop: '보기 애견미용', tel: '02-123-4567', about: '서울시 보기구 보기로 1, 등록 제2027-0001호' };
const SIGN = { w: 300, h: 200, ink: 'oBoBgBgB.0B0BgBgB' }; // 두 획
const kinds = Object.keys(KINDS);
const plain = text => text.replaceAll('\u00A0', ' ');

// 쪽마다 { all 글 전부, texts 글의 자리, ticks 표시한 네모의 수, pens 서명의 획 수 }
function look(form, doc, foot = true) {
  const { height, pages } = consent(paper(fakeCanvas(), 1000), form, doc, foot);
  expect(height).toBe(Number.POSITIVE_INFINITY); // 늘 A4 로 나눈다
  return pages.map((draw) => {
    const fake = fakeCanvas();
    const pens = [];
    const ctx = new Proxy(fake, {
      get: (it, key) => (key === 'stroke' ? () => pens.push(it.strokeStyle) : key in it ? it[key] : () => {}),
    });
    const brush = paper(ctx, 1654);
    draw(brush);
    const mm = A4.w / 1654;
    const texts = fake.drawn.filter(({ str }) => str.trim()).map(({ str, x, y, width, size, max, align }) => {
      const wide = Math.min(width, max);
      const left = { left: x, center: x - wide / 2, right: x - wide }[align];
      return { str: plain(str), left: left * mm, right: (left + wide) * mm, top: (y - size * 0.75) * mm, bottom: (y + size * 0.1) * mm, pressed: width > max + 0.5 };
    });
    return { texts, all: texts.map(({ str }) => str).join(' '), links: brush.links, ticks: pens.filter(color => color === BLUE).length, pens: pens.filter(color => color !== BLUE).length };
  });
}
const solid = text => plain(text).replace(/\s/g, '');
const outside = ({ texts }) => texts.filter(({ left, right, top, bottom, pressed }) => pressed || left < 14 || right > A4.w - 14 || top < 8 || bottom > A4.h - 6).map(({ str }) => str);
const crossed = ({ texts }) => texts.flatMap((a, i) => texts.slice(i + 1).filter(b => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).map(b => `${a.str} × ${b.str}`));

// 모든 칸을 채운 손님. VALUE 는 칸의 꼴마다 적을 말
const VALUE = { text: '김보기', phone: '010-0000-0000', day: '2027-01-07', long: '아침저녁 사료 60 g' };
function signed(form, { more = '왼쪽 뒷다리', kid = null, value = VALUE, info = true } = {}) {
  const now = { ...blankAnswers(), kid, guard: { name: '박보기', tie: '어머니', tel: '010-1111-0000' } };
  form.fill.forEach(one => (now.fill[one.id] = one.how === 'many' ? one.options : picks(one) ? one.options[1] : value[one.how]));
  form.ask.forEach(({ id }, i) => (now.ask[id] = { yes: i % 2 === 0, more: i % 2 ? '' : more }));
  form.agree.forEach(({ id, must }) => (now.agree[id] = must));
  form.info.forEach(({ id }) => (now.info[id] = info));
  return { ...sealed(form, now, { sheet: 's', day: '2027-01-07', time: '14:20', sign: SIGN }), memo: '가게만 보는 메모' };
}
// 종이에 있어야 할 말
const wordsOf = form => [form.title, form.shop, form.tel, form.about, form.close, ...PART.filter(part => part !== 'fill' && form[part].length).map(part => PARTS[part][1]), ...form.fill.flatMap(({ name, options = [] }) => [name, ...options]), ...form.ask.map(({ text }) => text), ...form.note.map(({ text }) => text), ...form.agree.map(({ text }) => text), ...form.info.flatMap(({ name, why, what, no }) => [name, why, what, no])].filter(Boolean);
const missing = (pages, words) => words.filter(word => !solid(pages.map(({ all }) => all).join('')).includes(solid(word)));

describe('동의서 종이', () => {
  it('어느 업종이나 받은 것이 한 쪽에 들어가고, 손님이 읽은 말이 모두 있다', () => {
    for (const kind of kinds) {
      const form = frozen(newForm(kind), SHOP);
      const doc = signed(form);
      const pages = look(form, doc);
      expect([kind, pages.length, pages.flatMap(outside), pages.flatMap(crossed), missing(pages, wordsOf(form))]).toEqual([kind, 1, [], [], []]);
      const [{ all, ticks, pens }] = pages;
      expect(all).toContain('2027년 1월 7일 오후 2시 20분');
      expect(all).not.toContain('가게만 보는 메모');
      const chosen = form.fill.reduce((sum, one) => sum + (one.how === 'many' ? one.options.length : picks(one) ? 1 : 0), 0);
      expect([kind, ticks, pens]).toEqual([kind, chosen + form.ask.length + form.agree.length + form.info.length, 2]);
    }
  });

  it('빈 종이는 표시도 서명도 없고, 손으로 적을 자리가 있다', () => {
    for (const kind of kinds) {
      const form = frozen(newForm(kind), SHOP);
      const pages = look(form, null);
      expect([kind, pages.flatMap(outside), pages.flatMap(crossed), missing(pages, wordsOf(form)), pages.reduce((sum, { ticks, pens }) => sum + ticks + pens, 0)]).toEqual([kind, [], [], [], 0]);
      const last = pages[pages.length - 1].all;
      expect(last).toContain('20 년 월 일 이름');
      expect(last.includes('보호자 이름 사이 전화')).toBe(form.guard === 'ask');
      form.ask.filter(({ more }) => more).forEach(({ more }) => expect(pages.some(({ all }) => all.includes(more.replace(' 적어 주세요', ':')))).toBe(true));
    }
  });

  it('보호자가 서명하면 보호자의 이름과 사이와 전화번호가 서명 옆에 있다', () => {
    const form = frozen(newForm('class'), SHOP);
    expect(look(form, signed(form, { kid: true }))[0].all).toContain('보호자 박보기 (어머니) 010-1111-0000');
    const [alone] = look(form, signed(form, { kid: false }));
    expect(alone.all).not.toContain('박보기');
    expect(alone.all).toContain('2027년 1월 7일 오후 2시 20분 김보기');
    const must = frozen({ ...newForm('class'), guard: 'must' }, SHOP);
    expect(look(must, null).pop().all.match(/\(서명\)/g).length).toBe(1); // 늘 보호자가 서명하면 서명할 곳은 하나다
    expect(look(form, null).pop().all.match(/\(서명\)/g).length).toBe(2);
  });

  it('건강 정보에 동의하지 않았으면 답이 없다고 적는다', () => {
    const form = frozen(newForm('gym'), SHOP);
    const [{ all }] = look(form, signed(form, { info: false }));
    expect(all).toContain('건강 정보에 동의하지 않으셔서 답을 남기지 않았습니다.');
    expect(all).not.toContain(form.ask[0].text);
    expect(all).not.toContain('왼쪽 뒷다리');
  });

  it('작은 글씨는 누르면 도구가 열리고, 빼면 없다', () => {
    const form = frozen(newForm('own'), { shop: '', tel: '', about: '' });
    const [on, off] = [true, false].map(foot => look(form, null, foot)[0]);
    expect([on.all.includes('too-liz.com에서 만든 서류입니다'), on.links.map(link => link[4])]).toEqual([true, ['https://too-liz.com/phone/consent-form?from=doc']]);
    expect([off.all.includes('too-liz.com'), off.links]).toEqual([false, []]);
  });

  it('칸마다 끝까지 적고 줄을 끝까지 늘려도 빠지거나 잘리거나 겹치는 글이 없다', () => {
    const long = (n, i = 0) => `${i + 1}번 ${'반려견이 많이 힘들어하면 쉬었다 하거나 멈추고 바로 연락드립니다 '.repeat(20)}`.slice(0, n).trim();
    const form = newForm('own');
    const fill = (part, make) => (form[part] = Array.from({ length: MANY[part] }, (_, i) => ({ ...newItem(part), ...make(i) })));
    const HOW = ['text', 'phone', 'long', 'day', 'pick', 'many'];
    fill('fill', i => ({ name: long(MAX.name, i), how: HOW[i % 6], options: Array.from({ length: MANY.options }, (_, k) => long(MAX.option, k)) }));
    fill('ask', i => ({ text: long(MAX.text, i), more: long(MAX.more, i) }));
    fill('note', i => ({ text: long(MAX.text, i + 20) }));
    fill('agree', i => ({ text: long(MAX.text, i + 40), must: i % 2 === 0 }));
    fill('info', i => ({ name: long(MAX.name, i + 60), why: long(MAX.why, i), what: long(MAX.what, i), until: long(MAX.until, i), no: long(MAX.no, i) }));
    const sheet = frozen({ ...form, title: long(MAX.title), close: long(MAX.close), guard: 'ask' }, { shop: long(MAX.shop), tel: '02-123-4567', about: long(MAX.about) });
    const value = { text: long(MAX.value), phone: '010-0000-0000', day: '2027-01-07', long: long(MAX.long) };
    for (const doc of [signed(sheet, { more: long(MAX.long), kid: true, value }), null]) {
      const pages = look(sheet, doc);
      expect(pages.length).toBeGreaterThan(3);
      expect([pages.flatMap(outside), pages.flatMap(crossed), missing(pages, wordsOf(sheet))]).toEqual([[], [], []]);
      pages.forEach(({ all }, i) => expect(all).toContain(`${i + 1} / ${pages.length}`));
      // 묶음의 제목이 쪽의 맨 아래에 혼자 남지 않는다
      for (const [part, first] of [['ask', sheet.ask[0].text], ['note', sheet.note[0].text], ['agree', sheet.agree[0].text], ['info', sheet.info[0].name]]) {
        const page = pages.findIndex(({ texts }) => texts.some(({ str }) => str === PARTS[part][1]));
        expect([part, solid(pages[page].all).includes(solid(first))]).toEqual([part, true]);
      }
    }
  });
});
