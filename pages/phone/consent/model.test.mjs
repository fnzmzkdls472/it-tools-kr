// 동의서의 자료와 셈
import { describe, expect, it } from 'vitest';
import { drawing, pack, tooSmall, unpack } from '../core/ink.js';
import { INFOS, KINDS } from './kinds.js';
import { MANY, MAX, PART, addMonths, again, blankAnswers, byGuard, clean, cleanForm, empty, endOf, fileOf, frozen, isLent, keepSheet, lacks, nameOf, newForm, newItem, newestFirst, overdue, picks, refused, risky, sealed, search, signerOf, tidySheets, untilOf, yeses } from './model.js';

const SHOP = { shop: '보기 애견미용', tel: '02-123-4567', about: '' };
const SIGN = { w: 300, h: 200, ink: 'oBoBgBgB' };
const SEAL = { sheet: 's1', day: '2027-01-07', time: '14:20', sign: SIGN };
const kinds = Object.keys(KINDS);

// 꼭 답할 것에만 답한다: 적는 칸은 이름대로, 물음은 '아니요', 동의는 모두 '예'
function answered(form, some = {}) {
  const now = blankAnswers();
  const VALUE = { text: '김보기', phone: '010-0000-0000', day: '2027-01-07', long: '글' };
  form.fill.filter(({ must }) => must).forEach(one => (now.fill[one.id] = one.how === 'many' ? [one.options[0]] : picks(one) ? one.options[0] : VALUE[one.how]));
  form.ask.forEach(({ id }) => (now.ask[id] = { yes: false }));
  form.agree.forEach(({ id }) => (now.agree[id] = true));
  form.info.forEach(({ id }) => (now.info[id] = true));
  now.kid = form.guard === 'ask' ? false : null;
  return { ...now, ...some };
}
const says = (form, answers) => lacks(form, answers).map(([part, , say]) => `${part}: ${say}`);
const idOf = (form, part, words) => form[part].find(one => (one.name ?? one.text).startsWith(words)).id;

describe('미리 적어 둔 동의서', () => {
  it('어느 업종이나 칸의 길이와 수를 넘지 않고, 저장했다 읽어도 그대로다', () => {
    for (const kind of kinds) {
      const form = newForm(kind);
      PART.forEach(part => expect([kind, part, form[part].length <= MANY[part]]).toEqual([kind, part, true]));
      expect(cleanForm(JSON.parse(JSON.stringify(form)))).toEqual(form);
      const ids = PART.flatMap(part => form[part].map(({ id }) => id));
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('통하지 않는 말이나 받으면 안 되는 말이 없다', () => {
    const words = kinds.flatMap((kind) => {
      const form = newForm(kind);
      return PART.flatMap(part => form[part].flatMap(one => [one.name, one.text, one.more, one.why, one.what, one.no])).filter(Boolean);
    });
    expect(words.length).toBeGreaterThan(100);
    expect(words.filter(risky)).toEqual([]);
  });

  it('건강을 묻는 업종은 건강 정보 동의를 따로 받는다', () => {
    expect(kinds.filter(kind => newForm(kind).info.some(({ sort }) => sort === 'health'))).toEqual(['beauty', 'gym', 'class']);
  });

  it('맨 앞의 적는 칸이 서명할 사람의 이름이다', () => {
    for (const kind of kinds) {
      const [first] = newForm(kind).fill;
      expect([kind, first.how, first.must]).toEqual([kind, 'text', true]);
    }
  });
});

describe('적으면 안 되는 말', () => {
  it('까닭을 알려 준다', () => {
    ['사고가 나도 가게는 책임지지 않습니다.', '모든 책임을 묻지 않겠습니다', '업체는 면책됩니다', '이의를 제기하지 않습니다', '민형사상 이의 없음'].forEach(text => expect([text, risky(text).includes('제7조')]).toEqual([text, true]));
    ['환불 불가', '환불이 되지 않습니다', '중도 해지는 안 됩니다', '당일 취소 불가'].forEach(text => expect([text, risky(text).includes('제31조')]).toEqual([text, true]));
    expect(risky('법적 조치를 하지 않는다')).toContain('제14조');
    expect(risky('주민등록번호')).toContain('제24조의2');
  });

  it('괜찮은 말은 그냥 둔다', () => {
    ['다치면 바로 알려 드립니다.', '환불은 계약서에 따로 적습니다.', '책임자에게 말씀해 주세요.', '취소하시려면 하루 전에 알려 주세요.', '생년월일', ''].forEach(text => expect([text, risky(text)]).toEqual([text, '']));
  });
});

describe('손님이 적는 것', () => {
  it('빠뜨린 것을 화면에 나오는 차례로 알려 준다', () => {
    const form = frozen(newForm('beauty'), SHOP);
    const all = says(form, blankAnswers());
    expect(all.slice(0, 4)).toEqual(['fill: 적어 주세요.', 'fill: 적어 주세요.', 'fill: 골라 주세요.', 'ask: 예나 아니요를 눌러 주세요.']);
    expect(all.length).toBe(3 + 5 + 3 + 2);
    expect(all.slice(-2)).toEqual(['info: 하나를 골라 주세요.', 'info: 하나를 골라 주세요.']);
    expect(says(form, answered(form))).toEqual([]);
  });

  it('\'예\'라고 하면 더 묻는 것도 적어야 한다. 더 물을 것이 없으면 그것으로 된다', () => {
    const form = frozen(newForm('beauty'), SHOP);
    const [allergy, baby] = [idOf(form, 'ask', '접착제'), idOf(form, 'ask', '임신')];
    const now = answered(form);
    now.ask[allergy] = { yes: true, more: ' ' };
    now.ask[baby] = { yes: true };
    expect(says(form, now)).toEqual(['ask: 무엇인지 적어 주세요.']);
    now.ask[allergy].more = '금속';
    expect(says(form, now)).toEqual([]);
  });

  it('골라도 되는 것은 거절해도 서명할 수 있지만, 확인은 꼭 눌러야 한다', () => {
    const form = frozen(newForm('pet'), SHOP);
    const now = answered(form);
    form.agree.filter(({ must }) => !must).forEach(({ id }) => (now.agree[id] = false));
    form.info.forEach(({ id }) => (now.info[id] = false));
    expect(says(form, now)).toEqual([]);
    now.agree[idOf(form, 'agree', '알아 두실')] = false; // 눌렀다가 다시 눌러 뺐다
    expect(says(form, now)).toEqual(['agree: 읽고 눌러 주세요.']);
  });

  it('건강 정보에 동의하지 않으면 여쭤본 것은 비워도 되고, 적었어도 남기지 않는다', () => {
    const form = frozen(newForm('gym'), SHOP);
    const now = answered(form);
    const [first] = form.ask;
    now.ask = { [first.id]: { yes: true, more: '허리' } };
    now.info[idOf(form, 'info', '건강')] = false;
    expect(says(form, now)).toEqual([]);
    const doc = sealed(form, now, SEAL);
    expect(doc.ask).toEqual({});
    expect(JSON.stringify(doc)).not.toContain('허리');
    expect(refused(doc, form)).toEqual(['건강 정보']);
  });

  it('미성년자면 보호자를 적어야 하고, 아니면 묻지 않은 것으로 남는다', () => {
    const form = frozen(newForm('class'), SHOP);
    expect(says(form, answered(form, { kid: null }))).toEqual(['guard: 하나를 골라 주세요.']);
    const kid = answered(form, { kid: true });
    expect(says(form, kid)).toEqual(['guard: 보호자 이름을 적어 주세요.', 'guard: 어떤 사이인지 적어 주세요.', 'guard: 전화번호를 적어 주세요.']);
    kid.guard = { name: ' 김보기 ', tie: '어머니', tel: '010-0000-0000' };
    expect(says(form, kid)).toEqual([]);
    expect(sealed(form, kid, SEAL).guard).toEqual({ name: '김보기', tie: '어머니', tel: '010-0000-0000' });
    expect(sealed(form, { ...kid, kid: false }, SEAL).guard).toBeNull(); // 적었다가 '아니요' 로 바꾼 것은 남기지 않는다
    expect([{ guard: 'must' }, { guard: 'no' }].map(one => byGuard(one, { kid: false }))).toEqual([true, false]);
  });

  it('\'아니요\'로 바꾼 물음에 적었던 말은 남기지 않는다', () => {
    const form = frozen(newForm('pet'), SHOP);
    const now = answered(form);
    const [{ id }] = form.ask;
    now.ask[id] = { yes: false, more: '귀' };
    expect(sealed(form, now, SEAL).ask[id]).toEqual({ yes: false, more: '' });
    expect(yeses(sealed(form, now, SEAL), form)).toEqual([]);
  });

  it('적다 만 줄은 손님에게 보이지 않는다', () => {
    const form = newForm('own');
    form.fill.push(newItem('fill'), { ...newItem('fill'), name: '고를 것이 없는 칸', how: 'pick' });
    form.note.push(newItem('note'), { ...newItem('note'), text: '알려 드릴 것' });
    const now = frozen(form, SHOP);
    expect([now.fill.length, now.note.length, now.shop, now.tel]).toEqual([2, 1, SHOP.shop, SHOP.tel]);
    now.fill[0].name = '바꿈';
    expect(form.fill[0].name).toBe('이름'); // 원래 것과 따로다
  });
});

describe('다시 받기', () => {
  it('적은 칸만 옮기고 날짜와 물음과 동의는 비운다', () => {
    const form = newForm('photo');
    const sheet = frozen(form, SHOP);
    const now = answered(sheet, { kid: true, guard: { name: '김보기', tie: '어머니', tel: '010-0000-0000' } });
    now.fill[idOf(sheet, 'fill', '써도 되는 곳')] = ['블로그', '홈페이지'];
    now.fill[idOf(sheet, 'fill', '찍은 날')] = '2027-01-01';
    const doc = sealed(sheet, now, SEAL);
    const next = newForm('photo'); // 새로 만든 같은 동의서. 칸의 번호가 다르다
    const places = next.fill.find(({ name }) => name === '써도 되는 곳');
    places.options = places.options.filter(word => word !== '홈페이지');
    const moved = again(frozen(next, SHOP), doc, sheet);
    expect(next.fill.map(({ id }) => moved.fill[id])).toEqual(['김보기', '010-0000-0000', undefined, undefined, ['블로그'], '나와도 됩니다', '1년']);
    expect([moved.ask, moved.agree, moved.info, moved.kid, moved.guard.name]).toEqual([{}, {}, {}, true, '김보기']);
  });
});

describe('받은 동의서', () => {
  const make = (kind, some = {}, seal = {}) => {
    const sheet = frozen(newForm(kind), SHOP);
    const now = answered(sheet);
    Object.entries(some).forEach(([name, value]) => (now.fill[idOf(sheet, 'fill', name)] = value));
    return [sealed(sheet, now, { ...SEAL, ...seal }), sheet];
  };

  it('이름은 꼭 적는 짧은 글 칸에서 앞의 둘이고, 서명한 사람은 맨 앞이다', () => {
    const pet = make('pet', { '보호자 이름': ' 김보기 ', '반려견 이름': '콩이', '견종': '푸들' });
    expect([nameOf(...pet), signerOf(...pet), fileOf(...pet)]).toEqual(['김보기, 콩이', '김보기', '애견 미용 동의서 김보기, 콩이 2027년 1월 7일']);
    const [doc, sheet] = make('own');
    expect(nameOf({ ...doc, fill: {} }, sheet)).toBe('이름 없음');
  });

  it('개인정보를 두는 기간은 따로 적지 않았으면 동의서의 보관 기간이다', () => {
    const texts = [6, 12, 36].map(keep => untilOf({ until: '' }, { keep, fill: [] }));
    expect(texts).toEqual(['서명한 날부터 6개월', '서명한 날부터 1년', '서명한 날부터 3년']);
    expect(untilOf(INFOS.ad(), { keep: 12, fill: [] })).toBe('받지 않겠다고 하실 때까지');
  });

  it('애견 호텔 계약서는 데려가는 날부터 2년 동안 둔다', () => {
    const till = (day) => {
      const [doc, sheet] = make('hotel', { '데려가는 날': day });
      return [endOf(doc, sheet), untilOf({ until: '' }, sheet)];
    };
    expect(['2027-03-05', '2027-01-07', '2026-12-30', '', undefined].map(till)).toEqual(['2029-03-05', '2029-01-07', '2029-01-07', '2029-01-07', '2029-01-07'].map(day => [day, '데려가는 날부터 2년']));
  });

  it('달을 더하면 그달에 없는 날은 마지막 날이 된다', () => {
    expect([['2027-01-31', 1], ['2028-01-31', 1], ['2027-08-31', 6], ['2027-12-15', 12], ['2028-02-29', 36]].map(([day, n]) => addMonths(day, n))).toEqual(['2027-02-28', '2028-02-29', '2028-02-29', '2028-12-15', '2031-02-28']);
  });

  it('보관 기간이 지난 다음 날부터 지울 때가 된 것이다', () => {
    const [doc, sheet] = make('pet');
    const data = { docs: [doc], sheets: { s1: sheet } };
    expect(endOf(doc, sheet)).toBe('2028-01-07');
    expect(['2028-01-07', '2028-01-08'].map(now => overdue(data, now).length)).toEqual([0, 1]);
  });

  it('사진은 손님이 고른 쓰는 기간이 먼저다. 보관 기간보다 길 수는 없다', () => {
    const [doc, sheet] = make('photo', { '쓰는 기간': '1년' });
    expect([sheet.keep, endOf(doc, sheet), isLent(doc, sheet)]).toEqual([60, '2028-01-07', true]);
    const id = idOf(sheet, 'fill', '쓰는 기간');
    const till = (word, keep = 60) => endOf({ ...doc, fill: { ...doc.fill, [id]: word } }, { ...sheet, keep });
    expect([till('6개월'), till('3년'), till('5년', 12), till('행사 때까지'), till(undefined)]).toEqual(['2027-07-07', '2030-01-07', '2028-01-07', '2032-01-07', '2032-01-07']);
    expect(isLent(...make('pet'))).toBe(false);
  });

  it('이름과 전화번호, 제목으로 찾는다', () => {
    const [[a, sheet], [b, other]] = [make('pet', { '보호자 이름': '김보기', '전화번호': '010-1234-0000' }), make('class', { '참가하는 분': '이보기' }, { sheet: 's2' })];
    b.guard = { name: '박보기', tie: '아버지', tel: '010-9999-0000' };
    const data = { docs: [a, b], sheets: { s1: sheet, s2: other } };
    const found = words => search(data, words).map(({ sheet }) => sheet).join();
    expect(['', ' 김보기 ', '1234', '01012340000', '010-1234', '박보기', '9999', '체험', '없는 사람', '99'].map(found)).toEqual(['s1,s2', 's1', 's1', 's1', 's1', 's2', 's2', 's2', '', 's2']);
  });

  it('새로 받은 것이 앞이다. 같은 때면 나중에 받은 것이 앞이다', () => {
    const docs = [['a', '2027-01-07', '10:00'], ['b', '2027-01-08', '09:00'], ['c', '2027-01-07', '14:00'], ['d', '2027-01-07', '14:00']].map(([id, day, time]) => ({ id, day, time }));
    expect(newestFirst(docs).map(({ id }) => id)).toEqual(['b', 'd', 'c', 'a']);
  });

  it('같은 동의서는 한 벌만 남기고, 문장이나 가게 이름을 고치면 따로 남긴다', () => {
    const form = newForm('pet');
    const sheets = {};
    const [one, two] = [keepSheet(sheets, frozen(form, SHOP)), keepSheet(sheets, frozen(form, SHOP))];
    const three = keepSheet(sheets, frozen(form, { ...SHOP, tel: '02-000-0000' }));
    expect([one === two, one === three, Object.keys(sheets).length]).toEqual([true, false, 2]);
    const data = { sheets, docs: [{ sheet: three }] };
    tidySheets(data);
    expect(Object.keys(data.sheets)).toEqual([three]);
  });
});

describe('저장된 것 읽기', () => {
  function filled() {
    const data = { ...empty(), ...SHOP };
    for (const kind of kinds) {
      const form = newForm(kind);
      const sheet = frozen(form, SHOP);
      data.forms.push(form);
      data.docs.push(sealed(sheet, answered(sheet), { ...SEAL, sheet: keepSheet(data.sheets, sheet) }));
    }
    return data;
  }

  it('제대로 저장된 것은 그대로 읽는다', () => {
    const data = filled();
    expect(clean(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });

  it('망가진 것은 버리고 나머지를 살린다', () => {
    const data = JSON.parse(JSON.stringify(filled()));
    const [first, second, third, fourth, fifth] = data.docs;
    first.sheet = '없는 것';
    second.day = '2027-13-01';
    third.sign = null;
    fourth.sign = { w: 300, h: 200, ink: '<b>' };
    fifth.time = '25:00';
    data.docs.push(null, 7, { ...data.docs[5] });
    data.forms.push('글', { id: 3, title: 7, fill: [{ name: 'ㄱ'.repeat(99), how: '이상한 것' }, null], guard: 'x', keep: 5 });
    const read = clean(data);
    expect(read.docs.length).toBe(kinds.length - 4);
    expect(read.docs[0]).toEqual({ ...fifth, time: '' });
    expect(Object.keys(read.sheets).length).toBe(read.docs.length); // 쓰지 않는 동의서는 함께 버린다
    const last = read.forms[read.forms.length - 1];
    expect([last.title, last.kind, last.guard, last.keep, last.fill.length, last.fill[0].name.length, last.fill[0].how]).toEqual(['동의서', 'own', 'no', 12, 1, MAX.name, 'text']);
  });

  it('아무것도 아닌 것이면 빈 자료가 된다', () => {
    expect([{}, { docs: 3, forms: '글', sheets: [1, null], shop: {} }].map(clean)).toEqual([empty(), empty()]);
  });
});

describe('서명 담기', () => {
  const drawn = { w: 346, h: 240, strokes: [Array.from({ length: 240 }, (_, i) => (i % 2 ? 120 + 70 * Math.sin(i / 9) : 20 + i * 1.25)), [300.4, 20.2, 120, 200.7], [50, 60, 50.5, 60]] };
  const far = ([x, y], line) => Math.min(...line.map((_, i) => (i % 2 ? Number.POSITIVE_INFINITY : Math.hypot(line[i] - x, line[i + 1] - y))));

  it('작아지지만 모양은 그대로다', () => {
    const kept = pack(drawn);
    expect(JSON.stringify(kept).length).toBeLessThan(JSON.stringify(drawn).length / 4);
    const back = unpack(kept);
    expect([back.w, back.h, back.strokes.length]).toEqual([346, 240, 3]);
    drawn.strokes.forEach((line, n) => line.forEach((_, i) => i % 2 === 0 && expect(far([line[i], line[i + 1]], back.strokes[n])).toBeLessThan(3.8)));
    expect(back.strokes[1]).toEqual([300, 20, 120, 201]);
    expect(tooSmall(back)).toBe(false);
  });

  it('점 하나만 찍은 획도 길이가 있다. 길이가 없으면 종이에 나오지 않는다', () => {
    const dots = [[50, 60, 50.5, 60], [50.4, 60, 50.9, 60], [50.6, 60, 51.1, 60], [0, 0, 0.5, 0]].map(line => unpack(pack({ w: 300, h: 200, strokes: [line] })).strokes[0]);
    dots.forEach(line => expect([line.length, line[2] - line[0], line[3] - line[1]]).toEqual([4, 1, 0]));
    expect(drawing(unpack(pack(drawn))).querySelectorAll('path').length).toBe(3);
  });

  it('판 밖으로 나간 획도 담는다', () => {
    const line = [5, 5, -340, -120, 900, 1300, 5, 6];
    expect(unpack(pack({ w: 300, h: 200, strokes: [line] })).strokes).toEqual([line]);
  });
});
