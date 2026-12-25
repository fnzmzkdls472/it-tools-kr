// 명단 넣기: 엑셀에서 복사한 장부나 파일을 넣으면 아이마다 달마다 낸 돈으로 나뉘어 보이고, 단추를 누르면 목록에 들어간다
import { readFile } from '../../ship/read.js';
import { comma, read } from '../core/money.js';
import { inHand, pasteBox } from '../core/pasting.js';
import { back, button, check, choice, field, form, h, numberInput, replace, textInput } from '../core/ui.js';
import { sumOf, whenText } from './model.js';
import { beforeWriting, called, cells, mine, screen, tell, won } from './parts.js';
import { mix } from './mix.js';
import { roster, sheetsFrom } from './roster.js';
import { kindChoice } from './shop.js';
import { addKid, lastYear, putList, setYear, store, year } from './state.js';
import { doubtText, howText, shutText, whoText } from './why.js';

const MOST = 60; // 미리 보일 줄
const BIG = 3e7; // 이보다 큰 파일은 수강료 장부가 아니다

// 목록에 넣기 전까지 이 창에만 있는 것. 다른 화면에 갔다 와도 남는다
// file: { name, sheets }, off: 읽지 않을 시트의 이름들, month: 한 달 명단이면 그 달, how: roster 에 줄 것, pick: mix 에 줄 것
const fresh = () => ({ file: null, off: [], month: 0, how: { from: 1, to: 12 }, pick: { join: [], old: false, all: false } });
let now = fresh();
const held = inHand(); // 붙여 넣은 글에는 아이들의 생년월일이 들어 있을 수 있어서 저장하지 않는다
let first = false; // 하는 일을 여기서 처음 고르면, 고른 다음에도 고칠 수 있게 그대로 보인다

const some = (list, most = 8) => `${list.slice(0, most).join(', ')}${list.length > most ? ` 밖에 ${comma(list.length - most)}명` : ''}`;

export function paste() {
  first ||= !store.data.kind;
  const [asks, result, dock] = [h('div'), h('div'), h('div.dock')];
  const status = h('p.say', { role: 'status' });
  const area = pasteBox({
    store: held,
    draft: 'paste',
    most: Number.POSITIVE_INFINITY,
    look: () => {
      now = { ...fresh(), file: now.file };
      look();
    },
    label: '명단',
    shape: 'textarea.t-box',
    hint: '여기를 길게 눌러 붙여 넣으세요\n예: 김보기 15만원 3월~12월',
    none: '복사한 글이 없습니다. 엑셀에서 이름과 금액이 있는 칸들을 골라 복사해 오세요.',
  });
  const about = h('p.small', '수납 장부나 명단에서 아이 이름과 낸 돈이 있는 칸들을 복사해 오세요. 넣은 명단은 이 휴대폰 밖으로 나가지 않습니다. 생년월일은 나이를 가리는 데만 쓰고 저장하지 않습니다.');
  let asked = '';

  const set = (values) => {
    now.how = { ...now.how, ...values };
    look();
  };
  const pick = (values) => {
    now.pick = { ...now.pick, ...values };
    look();
  };

  // ---- 명단만 보고는 알 수 없는 것을 묻는다. 물을 것이 달라졌을 때만 새로 그려서, 적던 칸이 사라지지 않게 한다
  function ask(got) {
    const { how } = now;
    const y = year();
    now.month = got.month ?? now.month;
    const years = [...new Set([y, ...got.years])].filter(x => x <= lastYear() && x > lastYear() - 6).sort((a, b) => b - a);
    const lump = how.span === 'year';
    const bare = got.kids.some(x => x.doubts.some(({ kind }) => kind === 'fee' || (kind === 'none' && ['fee', 'names'].includes(got.how))));
    const needs = {
      sheets: now.file?.sheets.length > 1,
      years: got.years.length > 0 && (years.length > 1 || !got.years.includes(y)) && years,
      month: now.month > 0,
      span: got.how === 'fee',
      fee: got.how === 'names' || bare || how.fee > 0,
      period: ['fee', 'names'].includes(got.how) && !lump,
      unit: got.unit > 1 || how.unit > 0,
      turn: got.turn || Boolean(how.turn),
      gap: got.carried > 0 || Boolean(how.gap),
    };
    const sign = JSON.stringify([needs, now.month, now.file?.name]);
    if (sign === asked) {
      return;
    }
    asked = sign;
    const select = (key, label) => h('select', { 'aria-label': label, 'onchange': event => set({ [key]: Number(event.target.value) }) }, Array.from({ length: 12 }, (_, i) => h('option', { value: `${i + 1}`, selected: how[key] === i + 1 }, `${i + 1}월`)));
    const fee = needs.fee && field('한 달 수강료', numberInput(how.fee ? comma(how.fee) : '', {
      inputmode: 'numeric',
      placeholder: '예: 150,000',
      oninput(event) {
        const n = read(event.target.value);
        set({ fee: n > 0 ? Math.round(n) : 0 });
      },
    }), { hint: '금액이 적혀 있지 않은 아이에게 넣습니다.' });
    const rows = [
      needs.years && choice('어느 해', years.map(x => [x, `${x}년`]), y, (x) => {
        setYear(x);
        look();
      }),
      needs.span && choice('적힌 금액', [['', '한 달 수강료'], ['year', '한 해에 낸 돈']], how.span ?? '', span => set({ span })),
      needs.month && choice('이 명단은', [[false, `${now.month}월 한 달 것`], [true, '달마다 똑같음']], Boolean(how.flat), flat => set({ flat })),
      needs.unit && choice('금액의 단위', [[1000, '천 원'], [10000, '만 원'], [1, '원']], got.unit, unit => set({ unit })),
      fee,
      needs.period && field('낸 달', select('from', '첫 달'), { side: [h('span.t-to', '부터'), select('to', '마지막 달'), h('span.t-to', '까지')] }),
      needs.turn && choice('12월 뒤의 1월, 2월', [['', '이듬해 것'], ['same', '같은 해 것']], how.turn ?? '', turn => set({ turn })),
      needs.gap && choice('날짜가 빈 줄', [['', '윗줄과 같은 날'], ['skip', '빼기']], how.gap ?? '', gap => set({ gap })),
    ].filter(Boolean);
    const sheets = needs.sheets && h('details.t-more', { open: now.off.length > 0 }, h('summary', `읽을 시트 고르기 (${now.file.sheets.length}개)`), h('div.block.t-choose', now.file.sheets.map(({ name }) => check(mine(name), !now.off.includes(name), (on) => {
      now.off = on ? now.off.filter(x => x !== name) : [...now.off, name];
      look();
    }))));
    asks.replaceChildren(...[sheets, rows.length > 0 && h('div.block.t-asks', rows)].filter(Boolean));
  }

  // ---- 읽은 것
  const tick = (text, on, change) => h('div.block.t-choose', check(text, on, change));
  const twins = list => new Set(list.map(x => x.who.name).filter((name, i, all) => all.indexOf(name) !== i));
  function lines(title, list, look = 'div.block.list') {
    const [head, names, y] = [h('p.t-head', h('b', title), h('em', `${comma(list.length)}명`)), twins(list), year()];
    return h(look, head,
      ...list.slice(0, MOST).map((x) => {
        const kid = { ...x.who, years: { [y]: x.year } };
        const old = x.was && sumOf({ years: { [y]: x.was } }, y);
        return h('div.line', cells(called(x.who, names), [
          ['small', whenText(kid, y)],
          old > 0 && ['small', `지금 목록에는 ${whenText({ years: { [y]: x.was } }, y)}, ${won(old)}`],
          ...x.doubts.map(z => ['small.minus', doubtText(z)]),
        ], comma(sumOf(kid, y))));
      }),
      list.length > MOST && h('p.t-none', `밖에 ${comma(list.length - MOST)}명`));
  }
  function draw(got) {
    const all = mix(got, store.data.kids, year(), now.pick);
    const [odd, plain] = [all.list.filter(x => x.doubts.length), all.list.filter(x => !x.doubts.length)];
    const same = [...new Set(got.kids.filter(x => x.doubts.some(({ kind }) => kind === 'same')).map(x => x.name))].filter(name => !now.pick.join.includes(name));
    const [add, fix] = [all.list.filter(x => !x.id).length, all.list.filter(x => x.id).length];
    status.textContent = got.kids.length ? `아이 ${comma(got.kids.length)}명을 찾았습니다. ${howText(got)}` : '이름과 금액을 찾지 못했습니다. 아이 이름이 있는 칸과 낸 돈이 있는 칸을 함께 넣어 주세요.';
    const early = whoText(year(), store.data.kind);
    result.replaceChildren(...[
      odd.length > 0 && lines('살펴볼 아이', odd, 'div.block.list.t-odd'),
      ...same.slice(0, 6).map(name => h('p.t-note', `이름이 같은 ${name} 어린이가 둘로 나뉘었습니다. `, button('button', '한 아이로 합치기', () => pick({ join: [...now.pick.join, name] })))),
      plain.some(x => !x.id) && lines('넣을 아이', plain.filter(x => !x.id)),
      plain.some(x => x.id) && lines('고칠 아이', plain.filter(x => x.id)),
      fix > 0 && h('p.t-note', '이미 목록에 있는 아이는 이 명단에 있는 달만 고칩니다.'),
      all.kept > 0 && h('p.t-note', `${comma(all.kept)}명은 이미 똑같이 들어 있습니다.`),
      all.old.length > 0 && h('div.t-note', h('p', `공제 대상 나이를 넘은 아이 ${comma(all.old.length)}명은 뺐습니다: `, mine(some(all.old)), '. ', early)),
      (all.old.length > 0 || now.pick.old) && tick('나이가 넘은 아이도 넣기', now.pick.old, old => pick({ old })),
      all.cut.length > 0 && h('p.t-note', `그해에 입학한 아이 ${comma(all.cut.length)}명은 입학하기 전인 1월과 2월에 낸 것만 넣었습니다: `, mine(some(all.cut))),
      (all.cut.length > 0 || now.pick.all) && tick('입학한 뒤에 낸 것도 넣기', now.pick.all, on => pick({ all: on })),
      all.none.length > 0 && h('p.t-note', `낸 돈이 없는 아이 ${comma(all.none.length)}명은 넣지 않습니다: `, mine(some(all.none))),
      got.left.length > 0 && h('p.t-note', `수강료가 아니라서 뺀 것: ${got.left.map(x => `${x.what} ${comma(x.count)}줄${x.won ? ` ${won(x.won)}` : ''}`).join(', ')}.`),
      got.noday > 0 && h('p.t-note', `낸 날짜가 없는 줄 ${comma(got.noday)}개는 뺐습니다.`),
      got.carried > 0 && h('p.t-note', `날짜가 비어 있는 줄 ${comma(got.carried)}개는 바로 윗줄과 같은 날로 보았습니다.`),
      got.wrong.length > 0 && h('div.notice', h('p', `장부의 합계와 읽은 것이 다른 달이 있습니다. ${got.wrong.slice(0, 6).map(x => `${x.month}월은 장부에 ${won(x.told)}, 읽은 것은 ${won(x.got)}`).join('. ')}.`)),
      got.lost.length > 0 && h('details.careful', { open: got.lost.length < 4 }, h('summary', `이름을 읽지 못한 줄 ${comma(got.lost.length)}개`), h('ul.t-lost', got.lost.slice(0, 50).map(x => h('li', mine(x))))),
      got.kids.length > 0 && !got.aged && h('p.t-note', `명단에 학년이나 생년월일이 없어서 나이는 가리지 못했습니다. ${early}`),
    ].filter(Boolean));
    const words = !fix ? `${comma(add)}명 목록에 넣기` : add ? `${comma(add)}명 넣고 ${comma(fix)}명 고치기` : `${comma(fix)}명 고치기`;
    dock.replaceChildren(all.list.length ? button('button.btn', words, () => put(all.list, add, fix)) : button('button.btn.line', '명단 없이 한 명씩 적기', write));
  }

  function look() {
    const text = area.box.value;
    const sheets = now.file ? now.file.sheets.filter(x => !now.off.includes(x.name)) : text.trim() ? sheetsFrom(text) : [];
    about.hidden = Boolean(now.file || sheets.length); // 넣은 다음에는 읽은 것이 바로 보이게 한다
    area.box.classList.toggle('t-in', sheets.length > 0);
    if (!sheets.length && !now.file) {
      status.textContent = '';
      asked = '';
      [asks, result].forEach(x => x.replaceChildren());
      dock.replaceChildren(button('button.btn.line', '명단 없이 한 명씩 적기', write));
      return;
    }
    const got = roster(sheets, { year: year(), kind: store.data.kind, ...now.how });
    ask(got);
    draw(got);
  }

  function put(list, add, fix) {
    const [before, text] = [now, area.box.value];
    const undo = putList(list, year());
    area.stop();
    held.setDraft('paste');
    now = fresh();
    first = false;
    back();
    tell([add && `${comma(add)}명을 목록에 넣었습니다.`, fix && `${comma(fix)}명을 고쳤습니다.`].filter(Boolean).join(' '), () => {
      undo();
      now = before;
      held.setDraft('paste', !before.file && { text });
    });
  }
  function write() {
    replace('kid', { id: addKid() });
  }

  // ---- 엑셀 파일
  const picker = h('input', { type: 'file', accept: '.xlsx,.xls,.xlsm,.csv,.tsv,.txt' });
  picker.setAttribute('aria-label', '엑셀 파일 고르기');
  picker.addEventListener('change', () => {
    const [one] = picker.files;
    one && open(one).then(() => (picker.value = ''));
  });
  const ways = h('div.t-ways', area.button, h('label.btn.line', '엑셀 파일 고르기', picker));
  const [name, lock] = [h('p.small'), h('div')];
  async function open(one, password) {
    status.textContent = '파일을 읽고 있습니다.';
    [asks, result, lock].forEach(x => x.replaceChildren());
    asked = '';
    try {
      if (one.size > BIG) {
        throw new Error('big');
      }
      const { sheets } = await readFile(new Uint8Array(await one.arrayBuffer()), { name: one.name, password });
      const seen = sheets.filter(x => x.state === 'visible' && x.rows.some(cells => cells.some(x => String(x).trim())));
      now = { ...fresh(), file: { name: one.name, sheets: seen.map(x => ({ name: x.name, rows: x.rows })) } };
      showFile();
      look();
    }
    catch ({ message: why }) {
      if (why !== 'password' && why !== 'wrong') {
        status.textContent = shutText(why);
        return;
      }
      status.textContent = '';
      const row = field('비밀번호', textInput('', { autocapitalize: 'off', spellcheck: false }), { hint: '이 휴대폰 안에서만 쓰고 저장하지 않습니다.' });
      lock.replaceChildren(form(() => open(one, row.input.value), h('p.say', '비밀번호가 걸린 파일입니다. 파일을 열 때 쓰시는 비밀번호를 적으세요.'), h('div.block', row), h('button.btn', { type: 'submit' }, '열기')));
      why === 'wrong' && row.say('비밀번호가 맞지 않습니다.', true);
    }
  }
  function showFile() {
    name.replaceChildren(...now.file
      ? [h('b', mine(now.file.name)), ' ', button('button', '빼기', () => {
          now = fresh();
          asked = '';
          showFile();
          look();
        })]
      : []);
    [area.box, area.say, ways].forEach(x => (x.hidden = Boolean(now.file)));
  }

  const view = screen('명단 넣기', '',
    !store.data.kids.length && beforeWriting(),
    first && h('div.block.t-kind', kindChoice(() => look())),
    area.box, ways, area.say, name, lock,
    about,
    status, asks, result,
    dock);
  view.leave = area.leave;
  showFile();
  look();
  return view;
}
