// 안전 서류 넷: 적을 것이 다 나오는지, 길게 적어도 잘리거나 빠지는 글이 없는지, 종이 밖으로 나가지 않는지
import { beforeAll, describe, expect, it } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { A4, paper } from '../core/paper.js';
import { hoursPaper, meetPaper, monthPaper, riskPaper } from './draw.js';
import { crew, diner, meet, sheet } from './example.js';
import { CHECKS, GRADES, MANY, MAX, WAYS, empty, newItem, newMeet, newSheet } from './model.js';

const nothing = () => {};
// 획을 긋는 일은 그냥 넘기고, 사진은 자리를 적어 둔다
function canvas() {
  const ctx = Object.assign(fakeCanvas(), { pictures: [], strokes: 0 });
  Object.assign(ctx, {
    drawImage: (img, ...at) => ctx.pictures.push([img.name, ...at.map(Math.round)]),
    stroke: () => ctx.strokes++,
  });
  return new Proxy(ctx, { get: (own, key) => (key in own ? own[key] : nothing) });
}
const photo = id => Promise.resolve(id === 'none' ? null : { name: id, width: 800, height: 560 });
const flat = text => text.replaceAll('\u00A0', ' ');
async function look(make) {
  const { height, sheet: size = A4, pages } = make(paper(canvas(), 1000, A4));
  expect(height).toBe(Number.POSITIVE_INFINITY); // 늘 A4 로 나눈다
  const wide = Math.round(1654 * size.w / A4.w);
  return Promise.all(pages.map(async (draw) => {
    const ctx = canvas();
    await draw(paper(ctx, wide, size));
    const mm = size.w / wide;
    return {
      all: flat(ctx.drawn.map(({ str }) => str).filter(Boolean).join(' ')),
      over: ctx.drawn.filter(({ width, max, y }) => width > max + 0.5 || y < 0 || y * mm > size.h - 5).map(({ str }) => str),
      strokes: ctx.strokes,
      pictures: ctx.pictures,
      link: ctx.drawn.some(({ str }) => str.includes('too-liz.com')),
    };
  }));
}
const joined = pages => pages.map(({ all }) => all).join(' ').replace(/\s/g, '');
const fill = (text, most) => text.repeat(40).slice(0, most);
const site = { ...empty().site, name: fill('가나다라건설 주식회사 ', MAX.site), grades: { high: fill('크게 다치거나 숨질 수 있어 바로 멈춤. ', MAX.mean), mid: fill('병원에 갈 만큼 다칠 수 있어 날을 정함. ', MAX.mean), low: '' } };
const people = Array.from({ length: 27 }, (_, i) => ({ name: i % 5 === 3 ? '알렉산더 그레이엄 벨 주니어' : `사람${i + 1}`, here: i % 6 !== 5, ink: i % 6 !== 5 && i % 4 ? meet.people[0].ink : null }));
const long = {
  ...newMeet(),
  day: '2027-01-29',
  from: '07:30',
  to: '08:42',
  place: fill('지하 이층 기계실과 옥상 냉각탑 옆 ', MAX.place),
  lead: fill('이름이 아주 긴 사람 현장소장 ', MAX.lead),
  work: fill('천장에 석고보드를 붙이고 전등선을 옮긴 다음 ', MAX.work),
  risks: Array.from({ length: MANY.risks }, () => ({ what: fill('이동식 사다리에서 떨어지거나 미끄러져 다침 ', MAX.what), how: fill('평평한 바닥에 세우고 다른 사람이 꼭 잡아 주기 ', MAX.how) })),
  checks: Object.keys(CHECKS),
  talk: fill('사다리 하나가 흔들려서 새것으로 바꾸기로 했습니다. ', MAX.talk),
  people,
  photos: ['ladder', 'none', 'ladder'],
};
let plain; // 예시 하루치
beforeAll(async () => {
  plain = await look(p => meetPaper(p, meet, crew.site, photo));
});

describe('작업 전 안전회의 일지', () => {
  it('예시는 한 쪽이고, 적은 것과 온 사람의 서명과 사진이 모두 나온다', () => {
    expect(plain.length).toBe(1);
    const [{ all, over, strokes, pictures }] = plain;
    expect(over).toEqual([]);
    expect(all).toContain('작업 전 안전회의 일지 TBM');
    expect(all).toContain('사업장 보기인테리어 날짜 2027년 1월 5일 화요일 장소 2층 201호 시각 07:30 ~ 07:43 (13분) 진행한 사람 김보기 반장 모인 사람 5명 가운데 4명');
    expect(all).toContain('오늘 할 일 거실 천장에 석고보드 붙이기, 전등선 옮기기');
    expect(all).toContain('1 이동식 사다리에서 떨어짐');
    expect(all).toContain('사다리 하나가 흔들려 새것으로 바꿨습니다.');
    expect(all).toContain('정구름 빠짐');
    Object.values(CHECKS).forEach(text => expect(all).toContain(text));
    expect(strokes).toBe(4 * 2 + 4); // 서명 넷(획이 둘씩)과 확인 표시 넷
    expect(pictures.length).toBe(1);
    expect(all).not.toContain('고쳤습니다');
    expect(all).not.toContain('1 / 1');
    expect(all).toContain('too-liz.com에서 만든 서류입니다');
  });

  it('가장 길게 적어도 잘리는 글이 없고, 다음 쪽에 무슨 일지인지와 쪽 번호가 나온다', async () => {
    const pages = await look(p => meetPaper(p, { ...long, fixed: '2027-01-30' }, site, photo));
    expect(pages.flatMap(({ over }) => over)).toEqual([]);
    expect(pages.length).toBeGreaterThan(1);
    const all = joined(pages);
    for (const text of [site.name, long.place, long.lead, long.work, long.talk, long.risks[0].what, long.risks[0].how, '27명 가운데 23명', '사람27', '서명을 받은 뒤 2027년 1월 30일에 내용을 고쳤습니다.', '사진이 이 휴대폰에 없습니다']) {
      expect(all).toContain(text.replace(/\s/g, ''));
    }
    expect(all.split(long.risks[0].what.replace(/\s/g, '')).length - 1).toBe(MANY.risks);
    pages.forEach((page, i) => {
      expect(page.all).toContain(`${i + 1} / ${pages.length}`);
      expect(page.all.replace(/\s/g, '').startsWith('작업전안전회의일지,2027년1월29일')).toBe(i > 0);
    });
    expect(pages.reduce((sum, { pictures }) => sum + pictures.length, 0)).toBe(2);
  });

  it('거의 비어 있어도 만들고, 작은 글씨를 뺄 수 있다', async () => {
    const [page, ...more] = await look(p => meetPaper(p, { ...newMeet(), day: '2027-01-05', from: '07:30', to: '07:31', work: '청소', people: [{ name: '김보기', here: true, ink: null }] }, { ...empty().site, foot: false }, photo));
    expect([more.length, page.over, page.link]).toEqual([0, [], false]);
    expect(page.all).toContain('김보기');
    expect(page.all).not.toMatch(/undefined|NaN|null/);
  });
});

describe('한 달 기록과 모인 시간', () => {
  it('한 달에 모인 날이 모두 있고 시간을 더한다', async () => {
    const pages = await look(p => monthPaper(p, crew, '2027-01'));
    expect([pages.length, pages[0].over]).toEqual([1, []]);
    expect(pages[0].all).toContain('5일 (화) 2층 201호 07:30 07:43 13 김보기 반장 4 / 5');
    expect(pages[0].all).toContain('한 달 합계 5번 모여 57분');
  });

  it('날마다 두 번씩 모여도 쪽을 나누고, 빠지는 날이 없다', async () => {
    const meets = Array.from({ length: 62 }, (_, i) => ({ ...(i % 9 === 4 ? long : crew.meets[i % 5]), id: `${i}`, day: `2027-01-${String(1 + i % 31).padStart(2, '0')}`, from: i < 31 ? '07:30' : '13:00', to: i < 31 ? '07:40' : '13:05', people }));
    const pages = await look(p => monthPaper(p, { site, meets, sheets: [] }, '2027-01'));
    expect(pages.flatMap(({ over }) => over)).toEqual([]);
    expect(pages.length).toBeGreaterThan(2);
    const all = pages.map(page => page.all).join(' ');
    expect(all.match(/\d+일 \([일월화수목금토]\)/g).length).toBe(62);
    expect(all).toContain('62번 모여 7시간 45분');
    pages.forEach(page => expect(page.all).toContain('할 일과 조심할 것'));
  });

  it('사람마다 온 회의의 시간만 더하고, 빠진 횟수를 적는다', async () => {
    const [{ all, over }] = await look(p => hoursPaper(p, crew, '2027-1'));
    expect(over).toEqual([]);
    expect(all).toContain('김보기 57분 5번 57분');
    expect(all).toContain('정구름 44분 4번 빠짐 1 44분');
    const many = { site, sheets: [], meets: [{ ...long, people: Array.from({ length: 60 }, (_, i) => ({ name: `알렉산더 그레이엄 벨 ${i}`, here: true, ink: null })) }] };
    const pages = await look(p => hoursPaper(p, many, '2027-1'));
    expect(pages.flatMap(page => page.over)).toEqual([]);
    expect(pages.map(page => page.all).join(' ').match(/1시간 12분/g).length).toBe(60);
  });
});

describe('위험성평가표', () => {
  it('눕힌 A4 한 장에 시행규칙이 적으라고 한 것이 모두 있다', async () => {
    const make = p => riskPaper(p, sheet, diner);
    expect(make(paper(canvas(), 1000, A4)).sheet).toEqual({ w: 297, h: 210 });
    const pages = await look(make);
    expect([pages.length, pages[0].over]).toEqual([1, []]);
    const [{ all }] = pages;
    expect(all).toContain('작업(공정) 주방 평가한 날 2027년 1월 5일 종류 최초평가 정기평가 수시평가 함께한 사람 이하늘 (주방장), 박바다 (홀) 담당자 김보기 (대표) 알린 날 2027년 1월 6일');
    Object.values(WAYS).forEach(text => expect(all).toContain(text));
    for (const name of ['위험 요인', '지금 하고 있는 조치', '위험성', '줄일 대책', '맡은 사람', '언제까지', '끝낸 날', '고친 뒤', '위험성을 나누는 기준']) {
      expect(all).toContain(name);
    }
    expect(all).toContain('이하늘 27.01.08 27.01.07 하');
    Object.values(GRADES).forEach(([, mean]) => expect(all.replace(/\s/g, '')).toContain(mean.replace(/\s/g, '')));
  });

  it('가장 길고 많이 적어도 잘리지 않고, 다음 쪽에도 표 머리가 나온다', async () => {
    const item = { ...newItem(), work: fill('지하 이층 기계실과 옥상 냉각탑 ', MAX.spot), risk: fill('이동식 사다리에서 떨어지거나 미끄러져 다침 ', MAX.what), now: fill('평평한 바닥에 세우고 꼭 잡아 주기 ', MAX.how), grade: 'high', plan: fill('자루가 긴 도구로 바닥에 서서 하기 ', MAX.how), who: fill('알렉산더 그레이엄 ', MAX.name), due: '2027-01-08', done: '2027-01-09', after: 'mid' };
    const big = { ...newSheet(), title: fill('천장 석고보드 붙이기 ', MAX.title), kind: 'now', day: '2027-01-05', lead: fill('김보기 (대표) ', MAX.lead), with: fill('이하늘 (주방장), 박바다 (홀), ', MAX.with), told: '2027-01-06', ways: Object.keys(WAYS), items: Array.from({ length: MANY.items }, (_, i) => (i % 3 ? { ...newItem(), risk: `넘어짐 ${i}` } : item)) };
    const pages = await look(p => riskPaper(p, big, site));
    expect(pages.flatMap(({ over }) => over)).toEqual([]);
    const all = joined(pages);
    for (const text of [big.title, big.lead, big.with, item.work, item.risk, item.now, item.plan, item.who, site.grades.high, site.name, `넘어짐 ${MANY.items - 2}`]) {
      expect(all).toContain(text.replace(/\s/g, ''));
    }
    expect(all.split(item.plan.replace(/\s/g, '')).length - 1).toBe(Math.ceil(MANY.items / 3));
    pages.slice(0, -1).forEach(page => expect(page.all).toContain('지금 하고 있는 조치'));
  });

  it('아직 아무것도 정하지 않은 표도 그린다', async () => {
    const [{ all, over }] = await look(p => riskPaper(p, { ...newSheet(), title: '매장', items: [{ ...newItem(), risk: '넘어짐' }] }, empty().site));
    expect(over).toEqual([]);
    expect(all).toContain('넘어짐');
    expect(all).not.toMatch(/undefined|NaN|null/);
  });
});
