// 파일에서 찾은 것을 보여 주고 무엇을 바꿀지 고르는 판. 무료 쪽(/excel/mask)과 신청 칸, 신청 열기가 함께 쓴다.
// 파일에서 온 글은 모두 글자로만 넣는다(태그로 읽지 않는다)
import { josa } from '../phone/core/josa.js';
import { button, h } from '../phone/core/ui.js';

const NAMES = { name: '이름', firm: '거래처와 가게 이름', phone: '전화번호', rrn: '주민등록번호', address: '주소', mail: '메일', account: '계좌번호', card: '카드번호', bizno: '사업자등록번호', birth: '생년월일', car: '차량번호', memo: '비밀번호' };
const MOST = 30; // 더 가릴 말은 이만큼까지
const LIST = 3; // 서로 다른 것이 이만큼 있으면 여러 사람을 모아 적은 것으로 본다
const SECRET = ['rrn', 'card']; // 하나만 있어도 가릴 것
const comma = n => n.toLocaleString('ko-KR');
const short = (text, size = 26) => text.length > size ? `${text.slice(0, size - 1)}…` : text;
const listed = (names, most = 3) => `${names.slice(0, most).map(x => short(x, 14)).join(', ')}${names.length > most ? ` 외 ${names.length - most}` : ''}`;
const bigger = file => file.length > 0;
const many = x => x.seen.length >= LIST || SECRET.includes(x.kind);

// 한 줄로 알릴 것. names: 들어 있는 것, sure: 여러 사람을 모아 적은 파일이다(가게 것만 적힌 양식이 아니다)
export function who(info) {
  return {
    names: info.groups.length ? Array.from(new Set(info.groups.map(x => NAMES[x.kind]))) : info.mixed.count ? ['전화번호나 메일'] : [],
    sure: info.groups.some(many) || info.mixed.count >= LIST,
    done: info.done.length > 0, // 이미 가린 파일이다
  };
}

// 여기서 들여다보지 못하는 것. 보내기 전에 알아야 한다
export function cannot(info) {
  return [
    info.macros && '매크로(VBA)가 든 파일입니다. 매크로 안에 적힌 이름은 보지 못합니다. 매크로가 필요 없으면 엑셀에서 .xlsx로 저장한 뒤 다시 고르세요.',
    info.inside > 0 && `파일 안에 다른 파일이 ${info.inside}개 들어 있습니다. 그 속은 보지 못합니다. 엑셀에서 지우고 다시 고르시는 편이 안전합니다.`,
    info.model && '데이터 모델(파워 피벗)이 든 파일입니다. 그 속에 있는 자료는 바꾸지 못하니 이 파일은 보내지 마세요.',
    info.outside && '바깥 자료와 이어진 파일입니다. 서버 이름이나 계정이 남아 있을 수 있습니다.',
  ].filter(Boolean);
}

// info: session.js 가 준 것. ways: 별표로 가리는 길도 고를 수 있는지. own: 양식을 맡기는 자리라서, 가게 것으로 보이는 것은 끈 채로 따로 묻는다
// 돌려주는 값: { view, plan(파일 이름) → 고른 것, empty: 아무것도 고르지 않았는지 }
export function panel(info, { ways = true, own = false, change = () => {} } = {}) {
  const few = x => own && !many(x);
  const state = { star: false, loose: !own || info.mixed.count >= LIST, tabs: true, notes: false, pictures: info.pictures.count > 0 };
  const on = new Set(info.groups.filter(x => !few(x)).map(x => x.id));
  const said = new Set(info.said.filter(([, , , shop]) => !(own && shop)).map(([name]) => name));
  const extra = [];
  const redraw = []; // 방법을 바꾸면 보기 글을 다시 적는다

  const example = (seen, most = 2) => {
    const box = h('span.x-seen');
    const draw = () => box.replaceChildren(...seen.slice(0, most).map(([old, fake, star]) => h('span', h('span', old), h('i', { 'aria-label': '에서' }, '→'), h('b', state.star ? star : fake))));
    redraw.push(draw);
    draw();
    return box;
  };
  const row = ({ title, note, seen = [], most, checked, pick }, ...more) => {
    const box = h('input', {
      type: 'checkbox',
      checked,
      onchange: () => {
        pick(box.checked);
        change();
      },
    });
    return Object.assign(h('li', h('label', box, h('span.x-what', h('b', title), note && h('small', note), seen.length > 0 && example(seen, most))), ...more), { box });
  };

  // ---- 바꿀 것. 같은 종류끼리 한 줄로 묶고, 열이 여럿이면 하나씩 끌 수 있게 한다
  const byKind = (groups) => {
    const kinds = new Map();
    groups.forEach(x => kinds.set(x.kind, [...kinds.get(x.kind) ?? [], x]));
    return Array.from(kinds, kindRow);
  };
  function kindRow([kind, list]) {
    const seen = Array.from(new Map(list.flatMap(x => x.seen).map(x => [x[0], x])).values());
    const chips = list.length > 1 && list.map((x) => {
      const chip = button('button', '', () => {
        on.has(x.id) ? on.delete(x.id) : on.add(x.id);
        show();
        change();
      }, { 'aria-pressed': String(on.has(x.id)) });
      chip.append(h('span', short(x.title, 20)), h('small', comma(x.count)));
      return chip;
    });
    const line = row({
      title: NAMES[kind],
      note: `${comma(list.reduce((n, x) => n + x.count, 0))}칸${chips || list[0].title === NAMES[kind] ? '' : ` · ${short(list[0].title, 20)}`}`,
      seen,
      checked: on.has(list[0].id),
      pick: (checked) => {
        list.forEach(x => checked ? on.add(x.id) : on.delete(x.id));
        show();
      },
    }, chips && h('div.x-chips', { 'role': 'group', 'aria-label': `${NAMES[kind]}이 든 열` }, chips));
    function show() {
      const some = list.filter(x => on.has(x.id)).length;
      line.box.checked = some > 0;
      line.box.indeterminate = some > 0 && some < list.length;
      chips && chips.forEach((chip, i) => chip.setAttribute('aria-pressed', String(on.has(list[i].id))));
    }
    return line;
  }
  const rows = byKind(info.groups.filter(x => !few(x)));
  const mine = byKind(info.groups.filter(few)); // 가게 것일 수도 있는 것
  info.mixed.count > 0 && (state.loose ? rows : mine).push(row({ title: '글 속에 섞인 번호와 메일', note: `${comma(info.mixed.count)}칸`, seen: info.mixed.seen, most: 1, checked: state.loose, pick: checked => state.loose = checked }));
  info.tabs.length > 0 && rows.push(row({ title: '시트 이름', note: `${comma(info.tabs.length)}장`, seen: info.tabs, checked: true, pick: checked => state.tabs = checked }));
  if (info.pictures.count > 0) {
    const urls = info.pictures.some.filter(x => bigger(x.bytes)).map(({ type, bytes }) => URL.createObjectURL(new Blob([bytes], { type })));
    rows.push(row({ title: '그림', note: `${comma(info.pictures.count)}장 · 회색 칸으로 바꿉니다. 로고처럼 보여도 되는 그림뿐이면 끄세요.`, checked: true, pick: checked => state.pictures = checked },
      urls.length > 0 && h('div.x-pics', urls.map(src => h('img', { src, alt: '', loading: 'lazy' })))));
  }

  // ---- 글 속에 나온 이름과 사람이 더 적는 말
  const words = h('div.x-chips');
  const chip = (name, kept, press) => {
    const one = button('button', '', press, { 'aria-pressed': String(kept) });
    one.append(h('span', short(name, 20)));
    return one;
  };
  const input = h('input', { 'type': 'text', 'autocomplete': 'off', 'enterkeyhint': 'done', 'maxLength': 40, 'aria-label': '더 가릴 말', 'placeholder': '예: 우리 가게 이름, 별명' });
  const note = h('p.x-say', { role: 'status' });
  const add = () => {
    const text = input.value.trim();
    const letters = text.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
    if (!text) {
      input.focus();
      return;
    }
    if (letters < 2) {
      note.textContent = '두 글자가 넘는 말만 가릴 수 있습니다.';
      return;
    }
    if (extra.length >= MOST) {
      note.textContent = `${MOST}개까지 적을 수 있습니다.`;
      return;
    }
    extra.includes(text) || extra.push(text);
    note.textContent = `${josa(`‘${short(text)}’`, '을', '를')} 가릴 말에 넣었습니다.`;
    input.value = '';
    draw();
    change();
  };
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing) { // 한글을 적는 중의 Enter 는 글자를 끝내는 것이다
      event.preventDefault();
      add();
    }
  });
  function draw() {
    words.replaceChildren(
      ...info.said.map(([name]) => chip(name, said.has(name), () => {
        said.has(name) ? said.delete(name) : said.add(name);
        draw();
        change();
      })),
      ...extra.map(name => chip(name, true, () => {
        extra.splice(extra.indexOf(name), 1);
        note.textContent = '';
        draw();
        change();
      })),
    );
  }
  draw();

  // ---- 그대로 두는 열
  const left = x => row({ title: x.title, note: `${comma(x.count)}칸 · ${listed(x.sheets, 2)}`, seen: x.seen, checked: false, pick: checked => checked ? on.add(x.id) : on.delete(x.id) });
  const notes = info.others.filter(x => x.note).map(left);
  info.notes && notes.push(row({ title: '칸에 붙은 메모', note: '글을 통째로 바꿉니다. 끄면 메모 속의 이름과 번호만 바꿉니다.', checked: false, pick: checked => state.notes = checked }));
  const plain = info.others.filter(x => !x.note).map(left);

  const way = (star, title, text, sample) => h('label', h('input', {
    type: 'radio',
    name: 'x-way',
    checked: state.star === star,
    onchange: () => {
      state.star = star;
      redraw.forEach(fn => fn());
      change();
    },
  }), h('span', h('b', title), h('span', sample), h('small', text)));
  const none = !rows.length && !mine.length && !info.said.length;
  const view = h('div.x-panel',
    none && !info.done.length && h('p.x-none', '이름이나 번호를 찾지 못했습니다. 아래에서 가릴 열을 고르거나 가릴 말을 적어 주세요.'),
    info.done.length > 0 && h('p', `${josa(info.done.map(x => NAMES[x]).join(', '), '은', '는')} 이미 가려져 있어서 그대로 둡니다.`),
    info.hidden.length > 0 && h('p', `숨긴 시트 ${info.hidden.length}장(${listed(info.hidden)})도 함께 바꿉니다.`),
    ways && h('div.x-ways', { 'role': 'radiogroup', 'aria-label': '바꾸는 방법' },
      way(false, '지어낸 것으로 바꾸기', '파일을 맡기거나 연습 자료로 쓸 때. 찾는 식과 합계가 그대로 맞습니다.', '홍길동 → 김가나'),
      way(true, '별표로 가리기', '보여 주거나 붙여 둘 때. 서로 다른 이름이 똑같이 가려지면 이름으로 찾는 식이 틀릴 수 있습니다.', '홍길동 → 홍*동')),
    rows.length > 0 && h('h3', '바꿀 것'),
    rows.length > 0 && h('ul.x-rows', rows),
    mine.length > 0 && h('h3', '누구 것인지 봐 주세요'),
    mine.length > 0 && h('p', '손님 것이면 켜 주세요. 가게 것이면 그대로 두세요. 양식을 만들 때 씁니다.'),
    mine.length > 0 && h('ul.x-rows', mine),
    h('h3', info.said.length ? '글 속에 나온 이름' : '더 가릴 말'),
    h('p', info.said.length ? '파란 것이 바뀝니다. 누르면 켜지고 꺼집니다. 빠진 이름이나 별명은 적어 넣으세요.' : '위에 없는 이름이나 별명, 가게 이름이 있으면 적어 넣으세요. 파일 어디에 있든 바꿉니다.'),
    words,
    h('div.x-add', input, button('button.btn.line', '넣기', add)),
    note,
    notes.length > 0 && h('h3', '적힌 말을 보고 고르세요'),
    notes.length > 0 && h('p', '이름과 번호는 위에서 바뀝니다. 나머지 말에도 누구인지 드러나는 것이 있으면 켜 주세요.'),
    notes.length > 0 && h('ul.x-rows', notes),
    plain.length > 0 && h('details.x-more', h('summary', `그대로 두는 열 ${plain.length}개 보기`), h('p', '이름이 들어 있는데 여기에 있으면 켜 주세요.'), h('ul.x-rows', plain)),
    cannot(info).map(text => h('p.x-warn', text)));

  return {
    view,
    plan: name => ({ name, ...state, on: Array.from(on), said: Array.from(said), extra: extra.slice() }),
    empty: () => !on.size && !said.size && !extra.length && !(state.loose && info.mixed.count) && !(state.tabs && info.tabs.length) && !(state.pictures && info.pictures.count) && !state.notes,
  };
}
