// 급여대장을 넣고, 읽은 것을 보고, 계산방법을 채우고, 직원마다 한 장씩 보내거나 받는 화면. 파일에서 온 글은 모두 글자로만 넣는다
import '../phone/core/count.js';
import { HANDED } from '../ask/rules.js';
import { dropping } from '../check/drop.js';
import { rowsOf } from '../deposit/paste.js';
import { hire } from '../deposit/run.js';
import { korean, today } from '../phone/core/day.js';
import { josa } from '../phone/core/josa.js';
import { canShare, save as keep, send } from '../phone/core/send.js';
import { button, h } from '../phone/core/ui.js';
import { moveOut, take } from '../rescue/shown.js';
import { bornIn, hours, unnumbered } from './amount.js';
import { apartOf, memosOf } from './apart.js';
import { byRow, carried, kinOf, renumber } from './carry.js';
import { countText, timeText } from './count.js';
import { callOf, itemsOf, lacksOf, slipOf, totalOf, twinsOf, unclear } from './desk.js';
import { flat, labelOf, spaced } from './labels.js';
import { allOf, fileOf, oneOf, picturesOf } from './make.js';
import { isOurs, nameItem, packsOf, rivalsOf } from './pay.js';
import { clean, empty, finder, forget, isLasting, isOnce, isOther, load, save, turnTo } from './store.js';
import { addedText, closed, comma, leftText, listing, lumpText, monthText, monthly, movedText, offText, paidText, short, title, titleOf, totalText, trustText, won } from './words.js';

const FEW = 30; // 사람이 이보다 많으면 접어 둔다
const WAIT = 220; // 적는 동안에는 그리지 않고 기다린다
const PAST = 16; // 앞에서 적던 대장은 이만큼만
const PASTED = '붙여 넣은 표';
const ONE_FILE = '파일은 한 번에 하나만 읽습니다. 먼저 놓인 파일을 읽었습니다.';
const $ = id => document.getElementById(id);
const option = (value, words, now) => h('option', { value, selected: value === now }, words);
const isLocked = x => ['password', 'wrong'].includes(x?.info?.shut);
const byTouch = () => matchMedia('(hover: none)').matches;
const cut = (text, n = 28) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);
const fileName = name => short(unnumbered(name)); // 파일 이름에 주민등록번호를 적어 둔 것도 있다
const toNumber = text => [hours(text)].find(n => n > 0); // '12.5', '12:30', '12시간 30분', '20일'
// 칸의 뜻으로 고를 수 있는 것
const MEANINGS = [
  ['earn', '지급 항목'], ['cut', '공제 항목'], ['sum.earn', '지급액 계'], ['sum.cut', '공제액 계'], ['sum.net', '실지급액'],
  ['work.hours', '일한 시간'], ['work.days', '일한 날수'], ['rate.hour', '시급'], ['rate.day', '일급'],
  ['who.id', '사번'], ['who.birth', '생년월일'], ['who.dept', '부서'], ['who.rank', '직급'],
  ['firm', '회사가 내는 돈'], ['skip', '명세서에 넣지 않기'],
];
const TOLD = {
  sent: '보낸 곳에 명세서가 들어갔는지 보세요.',
  kept: '‘파일에 저장’을 고르셨으면 파일 앱에 있습니다.',
  saved: '내려받았습니다. 다운로드 폴더에 있습니다.',
  hold: '이 앱 안에서는 파일을 보내거나 받을 수 없습니다. 위의 그림을 길게 눌러 저장하시거나, 오른쪽 위 메뉴에서 다른 브라우저로 열어 주세요.',
};
function asUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

export function start(code) {
  const [drop, input, said, result] = ['drop', 'file', 'said', 'result'].map($);
  let one; // 넣은 파일 { name, bytes, worker, info, sheets, sample, text 붙여 넣은 글 }
  let packs = [];
  let kept = empty(); // 남겨 둔 것 가운데 이 회사의 것. 본보기에는 쓰지 않는다
  let picked; // 고른 묶음. 손님이 골랐으면 { id, sure: true }
  let kinds = {}; // 이번 파일에서 고친 칸의 뜻
  let lines = {}; // 직원인지 더한 줄인지 알려 준 줄. 대장마다 달라서 남기지 않는다
  let past = []; // 앞에서 적던 것. 다른 달이나 다른 파일로 갔다가 돌아오면 이어 쓴다. 맨 앞이 가장 나중 것이고, 화면을 비우면 사라진다
  let offer; // 같은 달의 것인지 몰라서 옮기지 않은 것. 누르면 옮긴다
  let isNamed = () => false; // 이 대장에 있는 분의 이름이 든 글인지
  let head = {}; // 손님이 적은 회사 이름, 지급일, 몇 월분
  let [items, typed, marks] = [{}, {}, {}]; // 항목마다 고른 것, 사람마다 적은 시간이나 글, 이름이 같은 사람을 가르는 말
  let [left, forced, given] = [new Set(), new Set(), new Map()]; // 뺀 사람, 맞지 않아도 만들 사람, 보내거나 받은 사람
  let [at, two, open, wide, exact] = [0, false, false, false, false]; // 보고 있는 사람, 한 장에 두 분씩, 칸 보기를 폈는지, 사람을 모두 폈는지, 원 단위가 맞다고 했는지
  let drafts = {}; // 제목이 빈 칸에 적고 있는 이름
  let wrong = ''; // 새로 고른 파일을 읽지 못한 까닭. 앞에서 읽은 것은 그대로 둔다
  let behind; // 새로 넣은 것을 읽지 못했을 때 하던 대장으로 돌아가는 일
  let now; // 지금 화면에 보이는 것
  let again = false; // 앞에서 적은 것을 옮겨 왔는지
  let [stayed, lost] = [new Set(), []]; // 앞 대장에서 빼신 대로 빼 둔 분과, 뺀 분인데 이 대장의 누구인지 모르는 이름
  let wrote = new Set(); // 이번에 계산방법을 글로 적은 항목. 나머지는 지난번에 적은 글이다
  const hint = h('p.v-say', { role: 'status' }); // 보낸 다음에 할 말

  // 버릇대로 두 번 톡톡 누르면 둘째 누름이 그 자리에 올라온 다른 단추에 닿는다. 다시 그리자마자 같은 자리를 또 누른 것은 없던 일로 한다
  let [turned, last] = [false, { at: 0, x: 0, y: 0 }];
  addEventListener('click', (event) => {
    const { timeStamp: when, clientX: x, clientY: y, detail } = event;
    if (detail && turned && when - last.at < 500 && Math.hypot(x - last.x, y - last.y) < 40) { // 자판이나 코드로 누른 것은 detail 이 0 이다
      event.preventDefault();
      event.stopPropagation();
    }
    else if (detail) {
      last = { at: when, x, y };
      turned = false;
    }
  }, true);
  // 사파리는 단추를 눌러도 초점을 주지 않는다. 초점이 없으면 다시 그릴 때 보던 자리를 잃는다
  result.addEventListener('click', event => event.target.closest('button')?.focus({ preventScroll: true }), true);
  addEventListener('beforeunload', (event) => { // 사람마다 적은 시간이 사라지기 전에 한 번 묻는다
    [{ typed }, ...past].some(x => Object.values(x.typed).some(Boolean)) && event.preventDefault();
  });

  const say = (text, bad = false) => {
    said.replaceChildren(...[text].flat());
    said.classList.toggle('bad', bad);
  };
  const pickFile = () => {
    input.value = '';
    input.click();
  };
  const remember = (change) => {
    if (!one?.sample) {
      kept = clean({ ...kept, from: kept.from || (kept.firm ? '' : now?.pack?.firm ?? ''), ...change });
      save(kept);
    }
  };

  // ---- 지금 고른 것으로 셈한다. 표를 읽는 일은 파일이나 칸의 뜻이 바뀌었을 때만 한다
  let was;
  function read() {
    const all = { ...kept.kinds, ...kinds };
    const key = JSON.stringify([one.id, all, lines]);
    if (was !== key) {
      const before = packs.find(x => x.id === picked?.id);
      packs = packsOf(one.sheets, { file: one.text === undefined ? one.name : '', today: today(), kinds: all, lines });
      isNamed = finder(packs.flatMap(pack => [...pack.people.map(x => x.name), ...pack.empty]));
      was = key;
      const after_ = before && packs.find(x => x.id === before.id);
      if (after_) {
        const to = byRow(before.people, after_.people);
        ({ typed, marks, left, forced, given } = renumber({ typed, marks, left, forced, given }, to));
        at = to.get(at) ?? 0;
      }
    }
  }
  // 지금 적고 있는 것을 담아 둔다. 다른 달이나 다른 대장을 보다가 돌아오면 꺼내 쓴다
  function stash() {
    if (now?.pack && !one.sample) {
      const { pack: { id, month, bonus, firm, payday }, people } = now;
      past = [{ file: one.id, id, month, bonus, firm, payday, people, typed, marks, left, forced, given, at, head, items, wrote }, ...past.filter(x => x.file !== one.id || x.id !== id)].slice(0, PAST);
    }
  }
  // 고른 칸의 뜻 없이 읽은 것
  let plain = {};
  function untouched() {
    if (plain.id !== one.id) {
      plain = { id: one.id, packs: packsOf(one.sheets, { file: one.text === undefined ? one.name : '', today: today() }) };
    }
    return plain.packs;
  }
  const lasting = some => Object.fromEntries(Object.entries(some).map(([label, { text, ...x }]) => [label, text && isLasting(text, isNamed) ? { ...x, text } : x])); // 달마다 같은 글만 남긴 것
  // 묶음을 연다. 앞에서 적던 것이 있으면 이어 쓰고, 다른 회사의 것이면 아무것도 옮기지 않는다. from: 같은 파일에서 보고 있던 묶음
  function enter(first, from) {
    kept = one.sample ? kept : turnTo(kept, first.firm);
    read(); // 회사가 바뀌었으면 그 회사에서 고른 칸의 뜻으로 다시 읽는다
    const nameless = some => Object.fromEntries(Object.entries(some).filter(([label]) => !isNamed(label)));
    const rest = { kinds: nameless(kept.kinds), items: nameless(lasting(kept.items)) };
    if (!one.sample && JSON.stringify([kept.kinds, kept.items]) !== JSON.stringify([rest.kinds, rest.items])) { // 앞서 남은 것에 이 대장에 있는 분의 이름이 들었다
      kept = clean({ ...kept, ...rest });
      save(kept);
      read();
    }
    const pack = packs.find(x => x.id === first.id) ?? packs[0];
    if (!pack) {
      return undefined;
    }
    const { people } = pack;
    const isFar = !from || isOther(from.firm, pack.firm);
    const asides = Object.fromEntries(Array.from(twinsOf(people), x => [x.i, x.aside]).filter(([, x]) => x)); // 대장에 '이하늘(A)', '이하늘(B)' 로 갈라 적은 분
    const mine = past.find(x => x.file === one.id && x.id === pack.id);
    const [old, kin] = mine ? [] : past.map(x => [x, kinOf(x, pack, x.file === one.edited)]).find(([, x]) => x) ?? [];
    const { firm, note } = isFar ? {} : head;
    // 앞 달의 시간이나 금액이 든 글은 다른 달에 쓰지 않는다
    items = isFar ? {} : lasting(items);
    head = { firm: from && flat(from.firm) === flat(pack.firm) ? firm : undefined, note: note && !isOnce(note) ? note : undefined };
    [typed, marks, forced, given, wrote, offer, again, stayed, lost] = [{}, asides, new Set(), new Map(), new Set(), undefined, false, new Set(), []];
    left = new Set(people.filter(x => x.hidden).map(x => x.i));
    if (mine) {
      const to = byRow(mine.people, people);
      ({ typed, marks, left, forced, given } = renumber(mine, to));
      ({ items, wrote } = mine);
      head = { ...mine.head, firm: head.firm ?? mine.head.firm };
      at = to.get(mine.at) ?? 0;
      return pack;
    }
    if (old && !one.sample) {
      const [now_, all_] = [kin === 'same', true].map(isSure => carried(old, pack, isSure));
      ({ typed, left, given, items, head, lost } = now_);
      marks = { ...asides, ...now_.marks };
      offer = JSON.stringify([now_.head, now_.items]) === JSON.stringify([all_.head, all_.items]) ? undefined : all_;
      again = [typed, head, now_.marks].some(x => Object.values(x).some(Boolean));
      stayed = new Set(people.filter(x => left.has(x.i) && !x.hidden).map(x => x.i));
    }
    at = Math.max(0, people.findIndex(x => !left.has(x.i)));
    return pack;
  }
  function work() {
    read();
    if (!packs.length && !one.sample) { // 다른 회사의 대장에서 고른 칸의 뜻 때문에 읽지 못한 것일 수 있다
      kept = turnTo(kept, untouched()[0]?.firm);
      read();
    }
    let pack = packs.find(x => x.id === picked?.id) ?? packs[0];
    if (pack && picked?.id !== pack.id) {
      pack = enter(pack);
      picked = pack && { id: pack.id, sure: false };
    }
    if (!pack) {
      return { pack: undefined, people: [], ready: [], list: [] };
    }
    const { people } = pack;
    const list = itemsOf(people, { items: { ...kept.items, ...items }, typed });
    // 대장에 적힌 이름을 전에 고쳐 적으신 적이 있으면 그 이름을 쓴다. 이름이 없는 대장이면 어느 회사의 것인지 몰라서 비워 두고 알린다
    const own = flat(pack.firm);
    const isMine = Boolean(kept.firm && own) && (own === flat(kept.from) || flat(kept.firm).includes(own));
    const paper = {
      month: head.month ?? pack.month,
      kind: pack.bonus ? '상여' : '',
      payday: head.payday ?? pack.payday,
      firm: head.firm ?? (isMine ? kept.firm : pack.firm),
      note: head.note ?? '',
      foot: true,
      example: Boolean(one.sample),
    };
    const twins = twinsOf(people);
    const same = new Set(unclear(people, marks));
    const rivals = picked.sure ? [] : rivalsOf(packs, pack);
    const clash = head.month === undefined ? pack.clash : undefined;
    const stops = [rivals.length && 'rivals', clash && 'clash', pack.asks.length && 'asks'].filter(Boolean);
    const able = x => !left.has(x.i) && (x.state !== 'off' || forced.has(x.i)) && !same.has(x);
    at = Math.min(at, people.length - 1);
    // 분마다 지급일이 다른 대장도 있다. 몇 분의 것만 적혀 있으면 고른 날은 나머지 분의 것이다
    const paperOf = x => ({ ...paper, payday: pack.payday ? head.payday ?? (x.payday || pack.payday) : x.payday || paper.payday });
    return { pack, people, list, paper, paperOf, twins, same, rivals, clash, stops, able, odd: pack.unit !== undefined && !exact, ready: people.filter(able), slip: x => slipOf(x, paperOf(x), list, marks), call: x => callOf(x, twins, marks) };
  }

  // ---- 맨 위: 몇 명을 읽었고 합계가 맞는지
  const isMade = x => x.state === 'off' && forced.has(x.i); // 대장의 합계가 맞지 않아 항목을 더한 값으로 만드는 분
  const wonOf = (x, key) => x.state === 'off' && !isMade(x) ? x.listed[key] ?? x.made[key] : totalOf(x)[key];
  const sumOf = (people, key) => people.filter(x => !x.hidden).reduce((sum, x) => sum + wonOf(x, key), 0);
  // 한 분이 여러 줄로 적힌 대장에서 어느 줄을 읽을지, 어느 줄을 읽었는지
  const setStrip = what => () => (lines = { ...lines, strip: what });
  const stripText = ({ strip, oneLine }) => `한 분이 여러 줄로 적혀 있어서 ${oneLine || strip.label ? `‘${cut(oneLine ?? strip.label)}’ 줄만 읽었습니다.` : `${strip.labels.map(x => `‘${cut(x, 16)}’`).join(', ')} 줄을 더해 한 장으로 만듭니다.`} `;
  const about = ({ pack, people }) => {
    const roles = pack.tables.flatMap(({ table, proof }) => table.columns.map((x, i) => ({ ...proof.roles[i], text: nameItem(x), unknown: x.unknown, own: proof.roles[i].key, used: proof.rows.some(row => row[i]) })));
    const moved = roles.filter(x => x.used && !x.fixed && (x.unknown || x.moved) && ['earn', 'cut'].includes(x.role) && x.text);
    const lumps = Array.from(new Set(roles.filter(x => x.used && x.role === 'cut' && (x.own === 'four' || /^(?:세금|제세금?|제세공과금|소득세등)$/.test(flat(x.text)))).map(x => x.text)));
    const added = new Map();
    people.filter(x => !x.hidden).forEach(x => ['earn', 'cut'].forEach(side => x[side].filter(y => y.added).forEach(y => added.set(y.label, { text: y.label, side, won: (added.get(y.label)?.won ?? 0) + y.won }))));
    const more = added.size > 0 && addedText(Array.from(added.values()), pack.total);
    const hidden = people.filter(x => x.hidden);
    const near = people.filter(x => x.state === 'near');
    const off = people.filter(x => x.state === 'off' && !forced.has(x.i) && !left.has(x.i));
    const forcedOnes = people.filter(x => isMade(x) && !left.has(x.i));
    const [stay, out] = [true, false].map(is => people.filter(x => left.has(x.i) && !x.hidden && stayed.has(x.i) === is));
    const { left: missed, was: skipped, read: trusted, paid } = apartOf(pack, kinds, kept.kinds);
    const apart = leftText({ veiled: pack.veiled, left: pack.asks.length ? [] : missed, was: skipped }); // 물어보고 있는 칸은 답한 다음에 알린다
    const memos = isOurs(one.sheets) ? memosOf(pack) : [];
    const toCols = () => button('button.s-link', '읽은 칸 보기', () => {
      open = true;
      draw({ to: 'cols' });
    }, { 'data-key': 'tocols' });
    return [
      one.more && h('li', ONE_FILE),
      pack.total && !(more && pack.total.ok && pack.total.count === 1) && h(pack.total.ok ? 'li' : 'li.s-bad', totalText(pack.total)),
      more && h('li', more),
      (pack.oneLine || (pack.strip && !pack.asks.some(x => x.what === 'strip'))) && h('li', stripText(pack), pack.strip && button('button.s-link', '줄 고르기', () => {
        setStrip('?')();
        draw({ to: 'strip' });
      }, { 'data-key': 'tostrip' })),
      !pack.total && people.every(x => x.state === 'bare') && h('li', '합계 칸이 없는 대장이라 항목을 더해 합계를 적었습니다. 맞춰 볼 것이 없으니, 통장으로 보낸 돈과 같은지 한 분 것을 견주어 보세요.'),
      off.length > 0 && h('li.s-bad', `${listing(off.map(x => x.name), n => `${n}명`)}: 대장의 숫자가 서로 맞지 않아서 빼 두었습니다. `, button('button.s-link', '얼마가 다른지 보기', () => {
        at = off[0].i;
        hint.textContent = '';
        draw({ to: 'force' });
      }, { 'data-key': 'tooff' })),
      forcedOnes.length > 0 && h('li', `항목을 더한 값으로 만드는 분: ${listing(forcedOnes.map(x => x.name), n => `${n}명`)}`),
      moved.length > 0 && !pack.asks.length && h('li', movedText(moved), toCols()),
      apart && h('li', apart, toCols()),
      trusted.length > 0 && h('li', trustText(trusted), toCols()),
      paid && h('li', paidText(paid)),
      lumps.length > 0 && h('li.s-bad', lumpText(lumps)),
      pack.swapped && h('li.s-bad', '장기요양보험이 건강보험보다 많게 적힌 분이 많습니다. 두 칸이 바뀌지 않았는지 대장을 보아 주세요.'),
      near.length > 0 && h('li', `${listing(near.map(x => x.name), n => `${n}명`, 3)}: 항목을 더한 값과 합계가 1~3원 다릅니다. 끝수 때문이라서 대장에 적힌 합계를 그대로 적었습니다.`),
      pack.loose.length > 0 && h('li.s-bad', `이름 없이 금액만 적힌 줄이 있어 뺐습니다(${listing(pack.loose.map(x => `${comma(x.at + 1)}번째 줄 ${won(x.won)}`), n => `${n}줄`, 3)}). 직원의 것이면 대장에 이름을 적고 다시 넣어 주세요.`),
      stay.length > 0 && h('li', `앞에서 빼신 대로 빼 둔 분: ${listing(stay.map(x => callOf(x, twinsOf(people), marks)), n => `${n}명`)}. 아래에서 넣으실 수 있습니다.`),
      lost.length > out.length && h('li.s-bad', `앞에서 빼신 분 가운데 이 대장의 누구인지 알 수 없는 분이 있습니다: ${listing(lost, n => `${n}명`)}. 이 대장에도 있으면 아래에서 다시 빼 주세요.`),
      hidden.length > 0 && h('li', `엑셀에서 숨긴 줄에 있어서 빼 둔 분: ${listing(hidden.map(x => x.name), n => `${n}명`)}. 아래에서 넣으실 수 있습니다.`),
      pack.short && h('li.s-bad', `엑셀의 ‘적는 곳’에 고칠 줄이 ${pack.short}개 있어서 그 줄의 직원은 급여대장에 없습니다. 고치신 다음 다시 넣어 주세요.`),
      pack.empty.length > 0 && h('li', `금액이 없어서 뺀 이름: ${listing(pack.empty, n => `${n}명`)}`),
      pack.twice?.length > 0 && h('li', `똑같은 명세서가 두 번 적혀 있어 한 번만 읽었습니다: ${listing(pack.twice, n => `${n}명`)}`),
      memos.length > 0 && h('li', `엑셀의 ‘메모’는 PDF에 옮기지 않습니다(${listing(memos, n => `${n}명`)}). 모두에게 알릴 말이면 ‘명세서 아래에 적을 말’에, 한 분의 셈이면 그 항목을 눌러 ‘글로 적기’에 적어 주세요.`),
      pack.also && h('li', `일한 날과 시간은 ‘${cut(pack.also)}’ 시트에서 가져왔습니다.`),
    ].filter(Boolean);
  };
  const packName = ({ month, sheet, bonus, people }) => [monthText(month) || '달 모름', bonus && '상여', sheet && `‘${cut(sheet, 16)}’ 시트`, `${comma(people.length)}명`].filter(Boolean).join(' · ');
  function choose(id, sure = true) {
    const from = now.pack;
    if (id !== from.id) { // 보고 있던 것을 다시 고르면 적은 것을 그대로 둔다
      stash();
      enter(packs.find(x => x.id === id), from);
    }
    picked = { id, sure };
    draw();
  }
  function packList({ id }) {
    return packs.length > 1 && h('label.s-sheet', h('span', packs.some(x => x.month !== packs[0].month) ? '어느 달 것으로 만들까요?' : '어느 시트로 만들까요?'), h('select', { 'data-key': 'pack', 'onchange': event => choose(event.target.value) }, ...packs.map(x => option(x.id, packName(x), id))));
  }
  function topPart(view) {
    const { pack, people } = view;
    const seen = people.filter(x => !x.hidden);
    const lines = about(view);
    return [
      h('h2', { tabIndex: -1 }, title(pack, seen.length)),
      h('p.v-text', '직원 수와 같은지 먼저 보아 주세요.'),
      h('dl.w-sums', ...[['지급액 계', 'gross'], ['공제액 계', 'cuts'], ['실지급액', 'net']].map(([words, key]) => h('div', h('dt', words), h('dd', won(sumOf(people, key)))))),
      lines.length > 0 && h('ul.s-plain', ...lines),
      packList(pack),
    ];
  }
  const backLink = () => button('button.btn.line', '하던 대장으로 돌아가기', () => behind(), { 'data-key': 'back' });
  // 천 원 단위로 적은 대장으로는 명세서를 만들 수 없다
  function unitPart({ pack }) {
    const [{ name, listed, made }] = pack.people;
    return [
      h('h2', { tabIndex: -1 }, pack.unit ? `금액이 ${pack.unit} 단위로 적혀 있습니다` : '금액이 원 단위가 맞나요?'),
      h('p.v-text', `${pack.unit ? '' : `${name} 님의 한 달 급여가 ${won(listed.net ?? made.net)}으로 적혀 있습니다. 천 원 단위로 적으신 것 같습니다. `}명세서에는 원까지 적어야 하니, 원까지 적은 급여대장을 넣어 주세요.`),
      !pack.unit && button('button.s-link', '원 단위가 맞습니다', () => {
        exact = true;
        behind = undefined;
        draw();
      }, { 'data-key': 'exact' }),
      packList(pack),
      behind && h('div.go', backLink()),
    ].filter(Boolean);
  }

  // ---- 답해 주셔야 만들 수 있는 것
  const pickButton = (words, more, key, go) => button('button.s-pick', [h('b', words), more && h('span', more)], () => {
    go();
    draw();
  }, { 'data-key': key });
  // 적은 글에 주민등록번호가 있으면 칸에서 지우고, 그 칸 아래에서 알린다
  const noNumber = h('span.v-small.s-bad', { role: 'alert' });
  function textOf(box, more = '') {
    const text = unnumbered(box.value);
    if (text === spaced(box.value)) {
      noNumber.remove();
    }
    else {
      box.value = text;
      noNumber.textContent = `주민등록번호는 명세서에 찍지 않습니다.${more}`;
      box.after(noNumber);
    }
    return box.value.trim();
  }
  const ask = (legend, text, ...kids) => h('fieldset.s-ask', h('legend', legend), h('p', text), ...kids);
  function setKind(name, change, isKept = true) {
    kinds = { ...kinds, [name]: { ...kinds[name], ...change } };
    const isBlank = !name.split('|')[1].replace(/#\d+$/, ''); // 제목이 빈 칸은 다음 대장에서 같은 칸인지 알 수 없다
    isKept && !isBlank && !isNamed(name) && remember({ kinds: { ...kept.kinds, [name]: kinds[name] } });
  }
  function lineAsk({ line, text, won: n }) {
    const set = what => () => (lines = { ...lines, [line]: what });
    return ask(`${josa(`‘${cut(text)}’`, '은', '는')} 직원인가요, 더한 줄인가요?`, `적힌 금액이 바로 위에 적힌 분들을 더한 것과 모두 같습니다(실지급액 ${won(n)}).`, h('div', pickButton('직원입니다', '이분의 명세서도 만듭니다', `person${line}`, set('person')), pickButton('위를 더한 줄입니다', '명세서를 만들지 않습니다', `sum${line}`, set('sum'))));
  }
  function stripAsk({ labels }) {
    const names = labels.map(x => `‘${cut(x, 16)}’`);
    return ask('한 분이 여러 줄로 적혀 있습니다', `대장에 ${names.join(', ')} 줄이 따로 있습니다. 한 번에 주셨으면 더하고, 따로 주셨으면 줄마다 만드시면 됩니다.`, h('div',
      pickButton('모두 더해서 한 장으로', '한 분에 한 장씩 나옵니다', 'strip', setStrip('all')),
      ...labels.map((x, i) => pickButton(`${names[i]} 줄만`, '그 줄에 적힌 금액으로만 만듭니다', `strip${i}`, setStrip(x)))));
  }
  function columnAsk(one_) {
    const { name, text, what, role, key, some, count } = one_;
    if (what === 'line') {
      return lineAsk(one_);
    }
    if (what === 'strip') {
      return stripAsk(one_);
    }
    const who = `${some.map(x => `${x.name} ${won(x.won)}`).join(', ')}${count > some.length ? ` 등 ${comma(count)}명` : ''}`;
    if (what === 'gone') { // 지급이나 공제 항목인데 대장의 합계에는 들어 있지 않다
      const isCut = role === 'cut';
      return ask(`${josa(`‘${cut(text)}’`, '은', '는')} 대장의 합계에 들어 있지 않습니다`, `${who}이 적혀 있는데 대장의 ${isCut ? '공제액' : '지급액'} 계에는 더해져 있지 않습니다. ${isCut ? '이 돈도 빼고 주셨나요?' : '이 돈도 함께 주셨나요?'}`, h('div',
        pickButton(isCut ? '빼고 주었습니다' : '함께 주었습니다', isCut ? '공제액 계에 더하고 실지급액에서 뺍니다' : '지급액 계와 실지급액에 더해서 적습니다', `with${name}`, () => setKind(name, { kind: role, key, beyond: true }, false)),
        pickButton(isCut ? '빼지 않았습니다' : '이 명세서에는 적지 않기', isCut ? '명세서에 적지 않습니다' : '따로 주었거나 다른 항목에 이미 들어 있는 돈입니다', `skip${name}`, () => setKind(name, { kind: 'skip', key: '' }, false))));
    }
    if (what === 'name') {
      const box = h('input.s-text', {
        'type': 'text',
        'autocomplete': 'off',
        'maxLength': 20,
        'placeholder': '예: 위험수당',
        'aria-label': '항목 이름',
        'data-key': `name${name}`,
        'value': drafts[name] ?? '',
        'oninput': (event) => {
          textOf(event.target);
          drafts = { ...drafts, [name]: event.target.value };
        },
      });
      const need = h('p.v-say.s-bad', { role: 'status' });
      return ask('제목이 비어 있는 칸은 무슨 돈인가요?', `${who}이 ${role === 'cut' ? '공제' : '지급'} 항목에 들어 있는데 무슨 돈인지 적혀 있지 않습니다. 명세서에 적을 이름을 적어 주세요.`, h('form.w-name', {
        onsubmit: (event) => {
          event.preventDefault();
          if (box.value.trim()) {
            setKind(name, { called: box.value.trim() });
            draw();
          }
          else {
            need.textContent = '명세서에 적을 이름을 적어 주세요.';
            box.focus();
          }
        },
      }, box, h('button.btn.line', { type: 'submit' }, '이 이름으로 적기')), need);
    }
    const set = (kind, key) => () => setKind(name, { kind, key });
    return ask(`${text ? `‘${cut(text)}’ 칸은` : '제목이 비어 있는 칸은'} 더 준 돈인가요, 뺀 돈인가요?`, `${who}이 적혀 있는데, 합계와 맞춰 보아도 어느 쪽인지 알 수 없습니다.`, h('div', pickButton('더 준 돈', '지급 항목으로 적습니다', `earn${name}`, set('earn', 'other')), pickButton('뺀 돈', '공제 항목으로 적습니다', `cut${name}`, set('cut', 'other')), pickButton('명세서에 넣지 않기', '', `skip${name}`, set('skip', ''))));
  }
  const twice = h('p.v-say.s-bad', { role: 'status' }); // 이름이 같은 분들에게 같은 말을 적었을 때
  function asksPart({ pack, people, rivals, clash }) {
    const same = unclear(people, {});
    const some = [
      rivals.length > 0 && ask('어느 것으로 만들까요?', '같은 달을 적은 시트가 더 있습니다. 마지막으로 고친 것을 골라 주세요.', h('div', ...[pack, ...rivals].map(x => pickButton(`‘${cut(x.sheet)}’ 시트`, `${comma(x.people.length)}명, 실지급액 ${won(sumOf(x.people, 'net'))}`, `rival${x.id}`, () => choose(x.id))))),
      clash && ask('몇 월분인가요?', `표에는 ${monthText(pack.month)}, 시트 이름에는 ${monthText(clash)}이라고 적혀 있습니다.`, h('div', ...[pack.month, clash].map(month => pickButton(`${monthText(month)}분`, '', `month${month}`, () => {
        head.month = month;
      })))),
      ...pack.asks.map(columnAsk),
      same.length > 0 && ask('이름이 같은 분이 있습니다', `${same.every(x => x.aside) ? '대장의 이름 옆에 적힌 말로 구별해 두었습니다. 다르게 적으시려면 고쳐 주세요.' : '다른 분이면 명세서에 적을 사번이나 생년월일처럼 구별할 말을 적어 주세요. 적기 전에는 이분들 것은 만들지 않습니다.'} 한 분의 것을 두 줄로 나누어 적으셨으면 대장에서 한 줄로 합친 다음 다시 넣어 주세요.`, h('div.w-same', ...same.map(x => h('label', h('span', `${x.name}${x.aside ? `(${x.aside})` : ''} (실지급액 ${won(x.listed.net ?? x.made.net)})`), h('input.s-text', {
        'type': 'text',
        'autocomplete': 'off',
        'maxLength': 20,
        'value': marks[x.i] ?? '',
        'data-key': `mark${x.i}`,
        'oninput': (event) => {
          marks = { ...marks, [x.i]: textOf(event.target, ' 생년월일이나 사번을 적어 주세요.') };
          later({ skip: ['asks', 'heads', 'ways'] });
        },
      })))), twice),
    ].filter(Boolean);
    return some.length ? [h('div.s-asks', h('h3', '먼저 알려 주세요'), ...some)] : [];
  }

  // ---- 명세서에 적을 회사 이름과 날짜
  const months = (month) => { // 다음 달부터 한 해 남짓 앞까지
    const [y, m] = today().split('-').map(Number);
    const list = Array.from({ length: 15 }, (_, i) => new Date(Date.UTC(y, m - i, 1)).toISOString().slice(0, 7));
    return month && !list.includes(month) ? [month, ...list] : list;
  };
  // 날짜와 달이 이상하면 바로 알린다. 적는 동안에도 바뀌어야 해서 자리를 따로 둔다
  const heed = h('div', { role: 'status' });
  function heeds({ paper, pack, people }) {
    const [y, m] = today().split('-').map(Number);
    const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
    const days = new Map(people.filter(x => x.payday && x.payday !== pack.payday).map(x => [x.name, x.payday]));
    const each = days.size > 0 && listing(Array.from(days, ([name, day]) => `${name} ${korean(day)}`), n => `${n}명`, 3);
    return [
      each && pack.payday && head.payday === undefined && `급여를 준 날이 분마다 다르게 적힌 대장이라 저마다 적힌 날로 찍습니다: ${each}. ‘급여를 준 날’을 고르시면 모두 그 날로 적습니다.`,
      each && !pack.payday && `대장에 준 날이 따로 적힌 분은 그날로 찍습니다: ${each}. 나머지 분은 ‘급여를 준 날’에 고르신 날로 적습니다.`,
      paper.month > next && '아직 오지 않은 달입니다. 몇 월분인지 보아 주세요.',
      paper.payday && paper.month && paper.payday.slice(0, 7) < paper.month && '급여를 준 날이 그달보다 앞입니다. 맞는지 보아 주세요.',
    ].filter(Boolean);
  }
  function headsPart({ paper, pack }) {
    const keepFirm = firm => remember({ firm, from: pack.firm || firm !== kept.firm ? pack.firm : kept.from }); // 이름이 없는 대장에 전에 적은 이름을 썼으면, 그 이름이 어느 대장의 것이었는지는 그대로 둔다
    const swap = (words, firm) => button('button.s-link', words, () => {
      head.firm = firm;
      keepFirm(firm);
      draw();
    }, { 'data-key': 'firmof' });
    const before = kept.firm || (kept.more?.find(x => x.firm)?.firm ?? '');
    const isAsked = head.firm === undefined && before && (!paper.firm || isOther(before, paper.firm));
    const other = isAsked && [`${paper.firm ? '' : '대장에 회사 이름이 없어서 비워 두었습니다. '}전에는 ${josa(`‘${cut(before)}’`, '이라고', '라고')} 적으셨습니다. `, swap(paper.firm ? '그 이름으로 바꾸기' : '그 이름 쓰기', before)];
    // 달이 적혀 있지 않은 대장은 고친 것인지 다음 달 것인지 모른다. 앞에서 적은 것을 말없이 찍지 않고 물어본다
    const more = offer && head.month === undefined && head.payday === undefined
      ? [offer.head.firm && `회사 이름 ‘${cut(offer.head.firm)}’`, offer.head.month && `${monthText(offer.head.month)}분`, offer.head.payday && `준 날 ${korean(offer.head.payday)}`, offer.head.note && '아래에 적을 말', JSON.stringify(offer.items) !== JSON.stringify(items) && '계산방법'].filter(Boolean)
      : [];
    const bring = () => {
      typed = { ...offer.typed, ...typed };
      items = Object.fromEntries(Object.entries({ ...offer.items, ...items }).map(([label, x]) => [label, { ...offer.items[label], ...x }]));
      head = { ...offer.head, ...head };
      given = new Map([...offer.given, ...given]);
      offer = undefined;
      head.firm && keepFirm(head.firm);
      draw();
    };
    const box = (words, el, look = '') => h(`label${look}`, words, el);
    const text = (key, more) => h('input.s-text', {
      'type': 'text',
      'autocomplete': 'off',
      'value': paper[key],
      'maxLength': 120,
      'data-key': key,
      ...more,
      'oninput': (event) => {
        head[key] = textOf(event.target);
        later({ skip: ['heads'] });
      },
      'onchange': () => key === 'firm' && head.firm !== undefined && keepFirm(head.firm),
    });
    return [
      h('h3', '명세서에 적을 것'),
      h('div.s-boxes.w-heads',
        box('회사 이름', text('firm')),
        box('급여를 준 날', h('input.s-text', {
          'type': 'date',
          'value': paper.payday,
          'data-key': 'payday',
          'oninput': (event) => {
            head.payday = event.target.value || undefined; // 지우면 대장에 적힌 날로 돌아간다
            later({ skip: ['heads'] });
          },
        })),
        box('몇 월분', h('select.s-text', {
          'data-key': 'month',
          'onchange': ({ target: { value } }) => {
            const same = pack.month && value !== pack.month ? packs.find(x => x.month === value && x.bonus === pack.bonus) : undefined;
            if (same) { // 그 달의 것이 따로 있으면 금액도 그 달의 것으로 바꾼다
              choose(same.id, false); // 그 달의 시트가 둘이면 어느 것인지 묻는다
              return;
            }
            head.month = value;
            draw();
          },
        }, option('', '고르세요', paper.month || ''), ...months(paper.month).map(x => option(x, monthText(x), paper.month)))),
        box('명세서 아래에 적을 말(없어도 됩니다)', text('note', { placeholder: '예: 궁금한 것은 사무실로 물어보세요' }), '.w-long')),
      more.length > 0 && h('p.v-small', `몇 월분인지 적혀 있지 않은 대장이라 앞에서 적으신 것(${more.join(', ')})을 옮기지 않았습니다. `, button('button.s-link', '같은 달의 대장이니 그대로 쓰기', bring, { 'data-key': 'bring' })),
      other && !(more.length && offer.head.firm) && h('p.v-small', ...other),
      head.month && pack.month && !pack.clash && head.month !== pack.month && h('p.v-small', `대장에는 ${monthText(pack.month)}이라고 적혀 있습니다. 금액은 대장에 적힌 그대로입니다.`),
      heed,
    ];
  }

  // ---- 계산방법
  function setItem(label, change) {
    items = { ...items, [label]: { ...kept.items[label], ...items[label], ...change } };
    const { text, ...rest } = items[label];
    isNamed(label) || remember({ items: { ...kept.items, [label]: text && isLasting(text, isNamed) ? items[label] : rest } }); // 앞서 남은 글을 늘 덮어쓴다. 그러지 않으면 적다 만 글이 남는다
  }
  // 모두에게 찍히는 글에 한 분의 이름이나 한 분에게만 맞는 숫자가 들었으면 알린다
  function allText({ label, text, rows: some }) {
    const given_ = some.filter(x => !typed[`${label}|${x.person.i}|text`]);
    return !text || given_.length < 2
      ? ''
      : isNamed(text)
        ? `직원 이름이 든 글이 ${comma(given_.length)}명 모두의 명세서에 찍힙니다. 한 분의 것이면 아래에서 그분 칸에만 적어 주세요.`
        : isOnce(text) && given_.some(x => x.won !== given_[0].won) ? '금액이 다른 분에게도 이 글이 똑같이 찍힙니다. 분마다 숫자가 다르면 아래에서 그분 칸에 적어 주세요.' : '';
  }
  const rows = new Map(); // '항목|사람' → 셈한 것을 적는 자리
  function tally({ rows: some, lacks, unit, spare }) {
    const isByMonth = x => (x.basis ? x.basis === 'month' : x.guess && !x.person.rate.length); // 대장에 시급이 없어서 월급으로 셈해 본 것
    const byMonth = some.some(isByMonth);
    const n = some.filter(x => x.guess && !isByMonth(x)).length;
    const gap = some.some(x => x.gap) ? ` 금액과 다른 분은 ${unit === '일' ? '날수나' : '시간이나'} 곱하는 값을 고치세요. 주휴수당처럼 함께 넣은 돈이 있으면 ‘글로 적기’를 눌러 적으시면 됩니다.` : '';
    return `${!some.length ? '이 항목의 금액이 적힌 분이 없습니다.' : lacks ? `${comma(some.length)}명 가운데 ${comma(lacks)}명 것이 비어 있습니다.` : spare ? `${comma(some.length - spare)}명 것을 적었습니다. 비워 둔 ${comma(spare)}명은 금액만 찍습니다. 달마다 같은 분이면 그대로 두셔도 됩니다.` : `${comma(some.length)}명 것을 모두 적었습니다.`}${n ? ` ${comma(n)}명 것은 금액을 시급으로 나누어 ${unit === '일' ? '며칠인지' : '몇 시간인지'} 적어 두었습니다. 맞는지 보아 주세요.` : ''}${byMonth ? ' 대장에 시급이 없어 월급을 209시간으로 나눈 값으로 셈해 보았습니다. 맞지 않으면 고쳐 적으세요.' : ''}${gap}`;
  }
  function made({ way, n, gap, other }, { by, unit, vague }) {
    return gap
      ? `${countText(n, unit)} × ${won(gap.rate)}${by === 1 ? '' : ` × ${by}`} = ${won(gap.made)}. 적힌 금액과 다릅니다`
      : `${way || (!n ? '' : vague ? '시간인지 날인지 골라 주세요' : '곱하는 값을 골라 주세요')}${way && other ? ` (대장의 ${unit === '일' ? '일급' : '시급'} ${won(other)}과 다릅니다)` : ''}`;
  }
  const inBox = ({ n }, unit) => n === undefined ? '' : unit === '일' ? String(n) : timeText(n).replace(/시간$/, ''); // '12.5', '12시간 20분'
  function itemBox(item) {
    const { label, how, by, unit, text, rows: some } = item;
    const key = kind => `${kind}|${label}`;
    const turn = (words, to, at_) => button('button.s-link', words, () => {
      setItem(label, to);
      draw(at_ ? { to: key(at_) } : undefined);
    }, { 'data-key': key('how') });
    const count = h('p.v-small', { role: 'status' }, tally(item));
    rows.set(label, count);
    if (how === 'auto') {
      return h('li.w-item', h('h4', label), h('p', `대장에 적힌 숫자를 곱하니 금액이 맞아서 ${comma(some.length)}명 것을 채웠습니다. ${some[0].person.name} 님은 ${some[0].way}입니다.`), turn('다르게 적기', { how: 'hours' }, 'by'));
    }
    const old = h('span.v-small', '지난번에 적으신 글입니다. 이번에도 맞는지 보아 주세요.');
    const cell = (x) => {
      const id = `${label}|${x.person.i}|${how === 'text' ? 'text' : 'n'}`;
      const spot = h('td', { role: 'cell' }, how === 'text' ? '' : made(x, item));
      rows.set(id, spot);
      const box = h('input.s-text', {
        'type': 'text',
        'autocomplete': 'off',
        'maxLength': 80,
        'inputmode': how === 'text' ? 'text' : 'decimal',
        'data-key': id,
        'aria-label': `${x.person.name} ${label} ${how === 'text' ? '계산방법' : unit || '시간이나 날수'}`,
        'value': how === 'text' ? typed[id] ?? '' : inBox(x, unit),
        'placeholder': how === 'text' ? text : '',
        'oninput': (event) => {
          typed = { ...typed, [id]: how === 'text' ? textOf(event.target) || undefined : toNumber(event.target.value) ?? null };
          later({ skip: ['ways'] });
        },
      });
      return h('tr', { role: 'row' }, h('th', { scope: 'row', role: 'rowheader' }, x.person.name, h('small', won(x.won))), h('td', { role: 'cell' }, box), how !== 'text' && spot);
    };
    // 휴대폰에서는 줄을 접어서 보여 준다. 화면을 읽어 주는 프로그램에는 그대로 표로 들리게 role 을 적는다
    const table = h('table.w-table', { role: 'table' }, h('thead', { role: 'rowgroup' }, h('tr', { role: 'row' }, ...['이름', how === 'text' ? '계산방법' : { 일: '며칠', 시간: '몇 시간' }[unit] ?? '시간이나 날수', ...(how === 'text' ? [] : ['명세서에 적힐 말'])].map(x => h('th', { scope: 'col', role: 'columnheader' }, x)))), h('tbody', { role: 'rowgroup' }, ...some.map(cell)));
    const warn = h('p.v-small.s-bad', { role: 'status' }, how === 'text' ? allText(item) : '');
    rows.set(`${label}|warn`, warn);
    return h(`li.w-item${how === 'text' ? '' : '.w-count'}`, h('h4', label),
      how === 'text'
        ? h('label.w-all', h('span', '모두에게 같은 계산방법'), h('input.s-text', {
          'type': 'text',
          'autocomplete': 'off',
          'maxLength': 80,
          'value': text,
          'placeholder': '예: 판매 금액의 3%',
          'data-key': key('text'),
          'oninput': (event) => {
            wrote.add(label);
            old.remove();
            setItem(label, { how: 'text', text: textOf(event.target) });
            later({ skip: ['ways'] });
          },
        }), text && !wrote.has(label) && old)
        : h('div.w-by', h('label', h('span', '곱하는 값'), h('select', {
          'data-key': key('by'),
          'onchange': (event) => {
            setItem(label, { how: 'hours', by: Number(event.target.value) || undefined });
            draw();
          },
        }, option('', '고르세요', by === undefined ? '' : undefined), ...[1.5, 2, 1, 0.5, 2.5].map(x => option(String(x), x === 1 ? '곱하지 않음' : `× ${x}`, by === undefined ? undefined : String(by))))), h('label', h('span', '세는 것'), h('select', {
          'data-key': key('unit'),
          'onchange': (event) => {
            setItem(label, { how: 'hours', unit: event.target.value });
            draw();
          },
        }, !unit && option('', '고르세요', unit), ...['시간', '일'].map(x => option(x, x === '일' ? '날' : x, unit))))),
      how === 'text' && warn,
      count,
      some.length > 0 && (some.length > 12 ? h('details.s-more', { 'data-key': key('more') }, h('summary', `한 분씩 적기 (${comma(some.length)}명)`), table) : table),
      turn(how === 'text' ? '시간이나 날수로 적기' : '글로 적기', { how: how === 'text' ? 'hours' : 'text' }));
  }
  function waysPart({ list: all }) {
    rows.clear();
    const list = all.filter(x => x.label); // 이름을 물어보고 있는 칸은 아직 고를 수 없다
    if (!list.length) {
      return [];
    }
    const some = list.filter(x => x.varies);
    const off = list.filter(x => x.off);
    return [
      h('h3', '달라지는 금액의 계산방법'),
      h('p.v-text', some.length
        ? '파란 항목은 일한 날이나 시간에 따라 달라지는 것으로 골라 두었습니다. 그 항목은 어떻게 셈했는지 명세서에 적습니다. 빠진 것이 있으면 누르고, 달마다 같은 금액이면 다시 눌러 끄세요.'
        : '일한 날이나 시간에 따라 달라지는 항목이 있으면 누르세요. 그 항목은 어떻게 셈했는지 명세서에 적습니다. 달마다 같은 금액이면 누르지 않으셔도 됩니다.'),
      h('div.w-chips', { 'role': 'group', 'aria-label': '달라지는 항목' }, ...list.map(({ label, varies }) => button('button.w-chip', label, () => {
        setItem(label, { varies: !varies });
        draw();
      }, { 'aria-pressed': String(varies), 'data-key': `chip${label}` }))),
      off.length > 0 && h('p.v-small', `꺼 두셔서 계산방법을 적지 않는 항목: ${off.map(x => x.label).join(', ')}. 일한 시간에 따라 달라지는 금액이면 다시 눌러 주세요.`),
      some.length > 0 && h('ul.w-items', ...some.map(itemBox)),
      some.some(x => x.how === 'hours' && !['base', 'weekly', 'annual'].includes(x.key)) && h('p.v-small', '곱하는 값은 실제로 주신 대로 고르세요. 직원이 5명 이상이면 연장과 휴일은 1.5배 이상으로 주는 것이 법입니다. 4명 이하인 곳에는 이 규칙이 적용되지 않습니다. 헷갈리면 고용노동부 1350에 물어보실 수 있습니다.'),
    ];
  }
  // 적는 동안에는 칸을 다시 만들지 않고 셈한 말만 바꾼다
  function freshWays({ list }) {
    list.filter(x => x.varies && x.how !== 'auto').forEach((item) => {
      rows.get(item.label)?.replaceChildren(tally(item));
      item.how === 'text' && rows.get(`${item.label}|warn`)?.replaceChildren(allText(item));
      item.how !== 'text' && item.rows.forEach(x => rows.get(`${item.label}|${x.person.i}|n`)?.replaceChildren(made(x, item)));
    });
  }

  // ---- 한 분의 명세서. 그림을 보여 주고 보낸다. 그림은 다 그려질 때까지 앞의 것을 그대로 둔다
  const sheet = h('div.w-paper');
  const big = button('button.s-link', '크게 보기', () => zoom(), { 'data-key': 'big' });
  function zoom() {
    big.textContent = sheet.classList.toggle('w-big') ? '작게 보기' : '크게 보기';
  }
  sheet.addEventListener('click', event => event.target.closest('img') && zoom());
  const acts = h('div');
  let [key, files, urls, timer] = ['', undefined, [], 0];
  const person = () => now.people[at];
  const signOf = x => JSON.stringify([now.slip(x), now.call(x)]); // 이분의 명세서에 적히는 것 모두
  const isDone = x => Boolean(given.get(x.i)?.one) && given.get(x.i).key === signOf(x); // 한 분씩 보내거나 받았고 그 뒤로 달라진 것이 없다
  const givenWord = (x) => {
    const got = given.get(x.i);
    return !got ? '' : got.key === signOf(x) ? got.word : `고친 뒤 아직 안 ${got.word}`;
  };
  function told(answer, x, sent) {
    hint.textContent = TOLD[answer] ?? '';
    if (answer === 'hold') {
      Promise.all(files.png.map(asUrl)).then(list => sheet.querySelectorAll('img').forEach((img, i) => (img.src = list[i])));
      return;
    }
    if (answer && answer !== 'closed') {
      given.set(x.i, { word: answer === 'sent' ? '보냄' : '받음', key: sent, one: true });
      draw({ skip: ['heads', 'ways'], still: true });
    }
  }
  function actsOf({ people, stops, same, able, ready, call }) {
    const x = person();
    if (stops.length) {
      return [h('p.s-bad', '위의 ‘먼저 알려 주세요’에 답해 주시면 보내실 수 있습니다.')];
    }
    if (!able(x)) {
      return [h('p.s-bad', same.has(x) ? '이름이 같은 분이 있습니다. 위에 구별할 말을 적어 주시면 만듭니다.' : left.has(x.i) ? '뺀 분입니다.' : `숫자가 서로 맞지 않아서 멈추어 두었습니다. ${offText(x)}`),
        !same.has(x) && h('div.go', button('button.btn.line', left.has(x.i) ? '이분도 넣기' : '항목을 더한 값으로 만들기', () => {
          left.has(x.i) ? left.delete(x.i) : forced.add(x.i);
          draw();
        }, { 'data-key': 'force' }))];
    }
    const share = files && canShare([files.pdf]);
    const act = (look, words, how, list, k) => button(look, words, async () => {
      const sent = key;
      files && told(await how(list()), x, sent);
    }, { 'disabled': !files, 'data-key': k });
    const next = ready.find(y => y.i > x.i && !isDone(y)) ?? ready.find(y => !isDone(y) && y !== x);
    const rest = people.filter(y => !able(y) && !left.has(y.i)); // 숫자가 맞지 않거나 이름이 같아서 아직 만들지 못하는 분
    return [
      h('div.go',
        share && act('button.btn', `${x.name} 님 것 보내기`, send, () => [files.pdf], 'send'),
        act(share ? 'button.btn.line' : 'button.btn', share ? '저장하기' : `${x.name} 님 것만 PDF로 받기`, keep, () => [files.pdf], 'keep'),
        act('button.btn.line', '그림으로', share ? send : keep, () => files.png, 'picture')),
      isDone(x) && next && h('div.go', button('button.btn.line', `다음: ${next.name} 님`, () => {
        at = next.i;
        hint.textContent = '';
        draw({ skip: ['heads', 'ways'], to: 'step' });
      }, { 'data-key': 'next' })),
      isDone(x) && !next && people.length > 1 && h('p.v-text', `${comma(ready.length)}명 것을 모두 보내거나 받으셨습니다.${rest.length ? ` 아직 만들지 못한 분: ${listing(rest.map(call), n => `${n}명`)}` : ''}`),
    ];
  }
  function drawActs() {
    acts.replaceChildren(...actsOf(now).filter(Boolean));
  }
  async function paint(slip, x) {
    const mine = key;
    try {
      const { pngs, pdf } = await oneOf(slip);
      if (mine !== key) {
        return;
      }
      const name = titleOf(now.paper);
      files = { pdf: fileOf(pdf, name, now.call(x)), png: picturesOf(pngs, name, now.call(x)) };
      urls.forEach(url => URL.revokeObjectURL(url));
      urls = files.png.map(file => URL.createObjectURL(file));
      sheet.replaceChildren(...urls.map((src, i) => h('img', { src, alt: `${x.name} 님의 ${name}${i ? ` ${i + 1}쪽` : ''}. 지급액 계 ${won(slip.gross)}, 공제액 계 ${won(slip.cuts)}, 실지급액 ${won(slip.net)}` })));
      sheet.classList.remove('w-old');
      drawActs();
    }
    catch {
      if (mine === key) {
        key = '';
        sheet.classList.remove('w-old');
        sheet.replaceChildren(h('p', '명세서를 그리지 못했습니다. 다른 창을 닫고 ', button('button.s-link', '다시 그리기', () => draw())));
      }
    }
  }
  function stale() { // 바뀐 것이 아직 그림에 없다. 옛 것을 보내지 않게 막는다
    [key, files] = ['', undefined];
    clearTimeout(timer);
    sheet.classList.add('w-old');
    acts.querySelectorAll('button').forEach(x => (x.disabled = true));
  }
  function show() {
    const x = person();
    const slip = now.slip(x);
    const next = JSON.stringify([slip, now.call(x)]);
    if (next !== key) {
      stale();
      key = next;
      sheet.childElementCount || sheet.replaceChildren(h('p', '명세서를 그리고 있습니다'));
      timer = setTimeout(() => paint(slip, x), 0);
    }
    drawActs();
  }
  function step(n) { // 이 단추는 같은 자리에서 잇달아 누른다
    at = (at + n + now.people.length) % now.people.length;
    hint.textContent = '';
    draw({ skip: ['heads', 'ways'], still: true });
  }
  const seen = h('div.w-seen');
  function viewPart(view) {
    const { people, paperOf, list } = view;
    const x = person();
    const lacks = lacksOf(x, paperOf(x), list);
    seen.replaceChildren(...[
      h('h3', '직원에게 줄 명세서'),
      people.length > 1 && h('div.w-step', button('button', '‹', () => step(-1), { 'aria-label': '앞 분', 'data-key': 'before' }), h('select', {
        'aria-label': '누구의 명세서',
        'data-key': 'step',
        'onchange': (event) => {
          at = Number(event.target.value);
          hint.textContent = '';
          draw({ skip: ['heads', 'ways'] });
        },
      }, ...people.map(y => option(String(y.i), `${view.call(y)}${given.has(y.i) ? ` (${givenWord(y)})` : ''}`, String(at)))), button('button', '›', () => step(1), { 'aria-label': '다음 분', 'data-key': 'after' })),
      lacks.length > 0 && h('p.w-lack', `비어 있는 것: ${lacks.join(', ')}`),
    ].filter(Boolean));
    show();
    return [seen, sheet, big, acts, hint];
  }

  // ---- 누구 것을 만들지
  function peoplePart({ people, same, able, call, ready }) {
    if (people.length < 2) {
      return [];
    }
    const list = wide ? people : people.slice(0, FEW);
    const line = (x) => {
      const why = same.has(x) ? '이름이 같은 분이 있음' : x.state === 'off' && !forced.has(x.i) ? '숫자가 맞지 않음' : x.state === 'off' ? '항목을 더한 값으로' : '';
      return h('li', h('label', h('input', {
        'type': 'checkbox',
        'checked': able(x),
        'disabled': same.has(x),
        'data-key': `who${x.i}`,
        'onchange': (event) => {
          if (event.target.checked) {
            left.delete(x.i);
            x.state === 'off' && forced.add(x.i);
          }
          else {
            left.add(x.i);
          }
          draw({ skip: ['heads', 'ways'] });
        },
      }), h('span', call(x), h('small', x.dept)), h('b', won(wonOf(x, 'net')))),
      button('button.s-link', '보기', () => {
        at = x.i;
        hint.textContent = '';
        draw({ skip: ['heads', 'ways'], to: 'step' });
      }, { 'aria-label': `${call(x)} 명세서 보기`, 'data-key': `see${x.i}` }),
      (why || given.has(x.i)) && h('small', why && h('span.s-bad', why), why && given.has(x.i) && ' · ', given.has(x.i) && h('span.w-given', givenWord(x))));
    };
    return [
      h('h3', `만들 분 ${comma(ready.length)}명`),
      h('p.v-small', '사장님 자신이나 프리랜서처럼 명세서를 주지 않는 분은 눌러서 빼세요.'),
      h('ul.w-people', ...list.map(line)),
      people.length > list.length && button('button.s-link', `${comma(people.length - list.length)}명 더 보기`, () => {
        wide = true;
        draw({ skip: ['heads', 'ways'] });
      }, { 'data-key': 'wide' }),
    ];
  }

  // ---- 한꺼번에 받기
  const spot = h('div.s-spot');
  let making; // 만들고 있거나 만들어 둔 것 { how: 'each' | 'print', stamp 파일에 들어간 것, made 다 만들었는지 }
  const wayOf = how => (how === 'each' ? how : two ? 'two' : 'join');
  const stampOf = how => JSON.stringify([wayOf(how), titleOf(now.paper), now.ready.map(signOf)]);
  // 만든 뒤에 달라진 것이 있으면 옛 파일이 보내지지 않게 치운다
  function expire() {
    if (!making) {
      return;
    }
    if (!now.stops.length && making.stamp === stampOf(making.how)) {
      spot.querySelectorAll('button').forEach(x => (x.disabled = false));
      return;
    }
    const { made: done } = making;
    making = undefined;
    spot.replaceChildren(h('p.v-say', { role: 'status' }, done ? '바뀐 것이 있습니다. 앞에서 만든 파일에는 고치기 전 것이 들어 있으니 다시 받아 주세요.' : '바뀐 것이 있어서 만들던 것을 멈추었습니다. 다시 받아 주세요.'));
  }
  async function all(what) {
    const before = making && !making.made; // 다른 것을 만들던 가운데 눌렀다
    const mine = making = { how: what, stamp: stampOf(what), made: false };
    const { ready, slip, call, paper } = now;
    const how = wayOf(what);
    const signs = ready.map(signOf);
    const word = h('p.v-say', { role: 'status' }, '만들고 있습니다');
    const stop = button('button.s-link', '그만두기', () => {
      making = undefined;
      spot.replaceChildren();
    });
    spot.replaceChildren(...[before && h('p.v-small', '앞에서 만들던 것은 그만두고 이것을 만듭니다.'), word, stop].filter(Boolean));
    let plan_ = {};
    const isOff = () => making !== mine;
    try {
      const file = await allOf(ready.map(slip), {
        how,
        calls: ready.map(call),
        title: titleOf(paper),
        isOff,
        planned: x => (plan_ = x),
        tell: (n, count) => {
          word.textContent = `${comma(count)}쪽 가운데 ${comma(n)}쪽째 만들고 있습니다`;
        },
      });
      if (isOff()) {
        return;
      }
      mine.made = true;
      spot.replaceChildren(...[
        byTouch() && h('p.v-text', '만들었습니다. 아래를 눌러 옮기거나 저장하세요.'),
        h('p.v-small.s-made', file.name),
        how !== 'each' && h('p.v-small', `종이 ${comma(plan_.sheets)}장입니다.${plan_.alone ? ` ${comma(plan_.alone)}명 것은 적을 것이 많아 한 장에 한 분씩 담았습니다.` : ''} 양면 인쇄를 끄고 뽑으세요. 켜져 있으면 한 장의 앞뒤에 다른 분 것이 찍힙니다.`),
        ...take(file, !byTouch(), {
          word: '내 메일이나 컴퓨터로 옮기기',
          done: () => {
            if (making === mine) {
              ready.forEach((x, i) => given.get(x.i)?.key === signs[i] || given.set(x.i, { word: '받음', key: signs[i], one: false }));
              draw({ skip: ['heads', 'ways', 'get'], still: true });
            }
          },
        }),
      ].filter(Boolean));
    }
    catch {
      isOff() || spot.replaceChildren(h('p.v-say.s-bad', { role: 'status' }, '만들지 못했습니다. 다른 창을 닫고 다시 해 보세요.'));
    }
  }
  function getPart({ ready, stops, list, paperOf }) {
    if (ready.length < 2 || stops.length) {
      return [];
    }
    const touch = byTouch();
    const each = button(`button.btn${touch ? '.line' : ''}`, '한 분에 파일 하나씩 받기', () => all('each'), { 'data-key': 'each' });
    const join = button('button.btn.line', '인쇄할 파일 하나로 받기', () => all('print'), { 'data-key': 'join' });
    const lacks = Array.from(new Set(ready.flatMap(x => lacksOf(x, paperOf(x), list))));
    return [
      h('h3', `${comma(ready.length)}명 것을 한꺼번에 받기`),
      lacks.length > 0 && h('p.s-bad', `아직 비어 있는 것이 있습니다: ${listing(lacks, n => `${n}가지`)}`),
      h('div.go', ...(touch ? [join, each] : [each, join])),
      spot,
      h('label.s-one', h('input', {
        'type': 'checkbox',
        'checked': two,
        'data-key': 'two',
        'onchange': (event) => {
          two = event.target.checked;
          expire();
        },
      }), h('span', '인쇄할 파일은 종이 한 장에 두 분씩 담기(잘라서 나눠 줄 때)')),
      h('p.v-small', '두 파일 모두 여러 분의 급여가 함께 들어 있으니 직원에게 통째로 보내지 마세요. ‘한 분에 파일 하나씩’은 압축 파일(.zip)이고, 풀면 사람마다 PDF가 따로 들어 있습니다.'),
    ];
  }

  // ---- 넣은 파일과 읽은 칸
  const without = (map, names) => Object.fromEntries(Object.entries(map).filter(([name]) => !names.includes(name)));
  const pickedKinds = some => Array.from(new Set(some.flatMap(x => x.tables.flatMap(y => y.names)))).filter(x => kinds[x] ?? kept.kinds[x]); // 이 대장의 칸 가운데 뜻을 고르신 것
  function undoButton(names) { // 다른 대장에서 고른 뜻까지 지우지 않게 이 대장에 있는 칸만 되돌린다
    return button('button.btn.line', '칸의 뜻을 처음대로 되돌리기', () => {
      kinds = without(kinds, names);
      remember({ kinds: without(kept.kinds, names) });
      draw({ to: open ? 'cols' : undefined }); // 다시 고를 자리로 간다
    }, { 'data-key': 'undo' });
  }
  function columnsPart({ pack }) {
    return pack.tables.flatMap(({ table, proof, names }) => {
      const { roles, g, d, n, rows: all } = proof;
      const used = table.columns.map((x, i) => i).filter(i => i !== table.name && (all.some(row => row[i]) || roles[i].role === 'who') && !['name', 'rrn', 'month', 'payday', 'join', 'leave', 'type'].includes(roles[i].key));
      const value = (i) => {
        const { role, key: what } = roles[i];
        return role === 'part' ? 'skip' : { [g]: 'sum.earn', [d]: 'sum.cut', [n]: 'sum.net' }[i] ?? (['work', 'rate', 'who'].includes(role) ? (MEANINGS.some(([x]) => x === `${role}.${what}`) ? `${role}.${what}` : role === 'work' ? 'work.hours' : 'skip') : role);
      };
      const set = (i, to) => {
        const [kind, what] = to.split('.');
        const old = labelOf(table.columns[i].text);
        const isItem = ['earn', 'cut'].includes(kind);
        setKind(names[i], { kind, key: what ?? (old?.kind === kind ? old.key : isItem ? 'other' : ''), beyond: isItem && ['part', 'skip'].includes(roles[i].role) ? true : undefined });
        draw();
      };
      const exampleOf = (i) => { // 주민등록번호는 화면에도 보이지 않는다
        const x = table.people.map(y => y.cells[i]).find(y => y !== '' && y !== undefined) ?? '';
        const text = unnumbered(x);
        return text === (typeof x === 'number' ? String(x) : spaced(x)) ? typeof x === 'number' ? comma(x) : String(x) : text || (roles[i].key === 'birth' && bornIn(x)) || '(보이지 않게 했습니다)';
      };
      const line = (i) => {
        const x = table.columns[i];
        const group = x.groups.length && flat(nameItem(x)) !== flat(x.groups[x.groups.length - 1]) ? x.groups[x.groups.length - 1] : '';
        return h('tr', h('th', { scope: 'row' }, nameItem(x) || '(제목 없음)', group && h('small', cut(String(group)))), h('td', h('select', { 'aria-label': `${nameItem(x)} 칸의 뜻`, 'data-key': `col${names[i]}`, 'onchange': event => set(i, event.target.value) }, ...MEANINGS.map(([k, words]) => option(k, words, value(i))))), h('td', cut(exampleOf(i), 24)));
      };
      return used.length ? [h('table.s-table', h('thead', h('tr', ...['대장의 칸', '읽은 뜻', '첫 분의 값'].map(x => h('th', { scope: 'col' }, x)))), h('tbody', ...used.map(line)))] : [];
    });
  }
  function filePart(view) {
    return [
      h('h3', '넣은 파일'),
      h('ul.s-files', h('li', h('div.s-row', h('b.s-name', fileName(one.name)),
        view.pack && !view.odd && button('button.s-link', open ? '칸 접기' : '읽은 칸 보기', () => {
          open = !open;
          draw();
        }, { 'aria-expanded': String(open), 'data-key': 'cols' }),
        one.text !== undefined && button('button.s-link', '붙여 넣은 표 고치기', () => pasting(one.text), { 'data-key': 'again' }),
        button('button.s-link', '다른 급여대장 넣기', pickFile, { 'data-key': 'other' })),
      wrong && h('p.v-say.s-bad', { role: 'status' }, wrong, ' 앞에서 읽은 것은 그대로 두었습니다.'),
      one.info?.locked && h('p.v-small', '비밀번호를 풀고 읽었습니다.'),
      view.pack && !view.odd && open && h('div.s-fields', h('p.v-small', '대장의 칸을 무엇으로 읽었는지입니다. 틀린 것만 바꿔 주세요. 바꾼 것은 다음 달에도 그대로 씁니다.'), ...columnsPart(view), pickedKinds([view.pack]).length > 0 && undoButton(pickedKinds([view.pack]))))),
    ];
  }

  // ---- 맨 아래
  function footPart({ pack, people, list }) {
    const card = pack && $('fix')?.content.cloneNode(true);
    card && card.querySelector('a.btn').addEventListener('click', () => {
      try {
        const seen = people.filter(x => !x.hidden);
        one?.sample || sessionStorage.setItem(HANDED, monthly({ people: seen.length, items: list.length, cuts: new Set(seen.flatMap(x => x.cut.map(y => y.label))).size }));
      }
      catch {
        // 저장이 막힌 브라우저에서는 신청 칸이 빈 채로 열린다
      }
    });
    const has = JSON.stringify(kept) !== JSON.stringify(empty());
    return [
      h('div.go.s-end', button('button.btn.line', '화면 비우기', reset, { 'data-key': 'clear' })),
      h('p.v-small', '직원 이름과 금액, 일한 시간은 이 화면을 닫으면 사라집니다. 회사 이름과 항목, 칸마다 고르신 것만 다음 달에 다시 묻지 않게 이 브라우저에 남겨 둡니다. 글로 적으신 계산방법은 달마다 같은 것만 남기고, 이름이나 시간, 금액이 든 글은 남기지 않습니다.'),
      has && button('button.s-link', '남긴 것 지우기', () => {
        forget();
        kept = empty();
        [kinds, items, head, past, offer] = [{}, {}, {}, [], undefined];
        draw({ to: 'clear' });
      }, { 'data-key': 'forget' }),
      card,
    ];
  }

  // ---- 그리기. 누르던 자리와 펴 둔 것은 그대로 둔다. skip: 다시 만들지 않을 부분(적고 있는 칸)
  let waiting; // 적는 것이 멈추기를 기다린다
  const PARTS = { top: topPart, asks: asksPart, heads: headsPart, ways: waysPart, view: viewPart, people: peoplePart, get: getPart, file: filePart, foot: footPart };
  const places = Object.fromEntries(Object.keys(PARTS).map(x => [x, h('div')]));
  const frame = h('div.wrap', places.top, places.asks, h('div.w-two', h('div', places.heads, places.ways), places.view), places.people, places.get, places.file, places.foot);
  const find = name => Array.from(result.querySelectorAll('[data-key]')).find(x => x.dataset.key === name);
  function draw({ skip = [], to, still = false } = {}) {
    clearTimeout(waiting);
    const active = document.activeElement?.closest?.('[data-key]');
    const name = active?.dataset.key;
    const top = active?.getBoundingClientRect().top;
    turned = turned || !still;
    now = work();
    if (now.pack && !now.odd) {
      expire();
      const said_ = now.people.filter(x => now.same.has(x) && marks[x.i]).map(x => `${flat(x.name)}|${flat(marks[x.i])}`);
      twice.textContent = new Set(said_).size < said_.length ? '구별할 말이 서로 같습니다. 분마다 다르게 적어 주세요.' : '';
      heed.replaceChildren(...heeds(now).map(x => h('p.v-small', x)));
    }
    const folded = new Set(Array.from(result.querySelectorAll('details[open][data-key]'), x => x.dataset.key));
    if (!now.pack || now.odd) {
      const bad = now.pack ? [] : pickedKinds(untouched()).filter(x => kinds[x]);
      bad.length > 0 && remember({ kinds: without(kept.kinds, bad) }); // 읽지 못하게 만든 뜻은 남기지 않는다. 다음 달 대장도 읽지 못하게 된다
      stale();
      const wasFine = frame.isConnected;
      result.replaceChildren(h('div.wrap', ...(now.odd ? unitPart(now) : lostPart()), ...filePart(now), ...footPart(now).filter(Boolean)));
      result.hidden = false;
      if (wasFine) { // 아래쪽의 칸에서 고르셨으니, 무슨 일인지 적힌 맨 위로 간다
        result.querySelector('h2').focus({ preventScroll: true });
        result.scrollIntoView?.({ block: 'start' });
      }
      return;
    }
    frame.isConnected || result.replaceChildren(frame);
    Object.entries(PARTS).forEach(([x, make]) => skip.includes(x) || places[x].replaceChildren(...make(now).filter(Boolean)));
    skip.includes('ways') && freshWays(now);
    result.querySelectorAll('details[data-key]').forEach((x) => {
      x.open = x.open || folded.has(x.dataset.key);
    });
    result.hidden = false;
    const target = to ? find(to) : name && !active.isConnected ? find(name) : undefined;
    if (target) {
      target.focus({ preventScroll: true });
      to ? (to === 'step' && innerHeight < 500 ? seen : target).scrollIntoView?.({ block: innerHeight < 500 ? 'start' : 'center' }) : scrollBy({ top: target.getBoundingClientRect().top - top, behavior: 'instant' }); // 누른 것이 그 자리에 그대로 있게 한다
    }
  }
  function later(how) { // 적는 동안 기다렸다가 그린다
    stale();
    spot.querySelectorAll('button').forEach(x => (x.disabled = true)); // 한꺼번에 만들어 둔 것도 다시 견주어 볼 때까지 보내지 않는다
    clearTimeout(waiting);
    waiting = setTimeout(() => draw(how), WAIT);
  }

  // ---- 읽지 못한 것
  // 우리 엑셀의 '급여대장' 시트는 달을 골라 보는 것이라, 적은 것이 없는 달이면 비어 있다. 까닭은 그 시트의 맨 윗줄에 적혀 있다
  function blankTips({ rows: [first = []] }) {
    const why = first.find(x => typeof x === 'string' && /다\.\s*('|$|[가-힣])/.test(x)) ?? '';
    const again_ = '저장한 다음 다시 넣어 주세요.';
    return [
      '‘급여대장’ 시트에 직원이 없습니다',
      why && `그 시트에 이렇게 적혀 있습니다: ${why}`,
      ...(/고칠 줄/.test(why)
        ? [`‘적는 곳’ 시트에서 그 줄을 고치고, ${again_}`]
        : [`다른 달의 명세서를 만드시려면 ‘급여대장’ 시트의 왼쪽 위 노란 칸에서 달을 고르고, ${again_}`, `아직 적지 않으셨으면 ‘적는 곳’ 시트에 이름과 금액을 적고, ${again_}`]),
    ];
  }
  function lostPart() {
    const names = pickedKinds(untouched());
    const [what, text, ...tips] = names.length
      ? ['급여대장을 알아보지 못했습니다', '고르신 칸의 뜻대로 읽으면 급여대장이 되지 않습니다. 처음대로 되돌린 다음 다시 골라 주세요.']
      : isOurs(one.sheets)
        ? blankTips(one.sheets.find(x => x.name === '급여대장'))
        : [
            '급여대장을 알아보지 못했습니다',
            '이름과 기본급, 공제, 실지급액이 표로 적힌 엑셀이면 읽습니다. 이렇게 해 보세요.',
            '이름이 적힌 칸의 제목이 ‘성명’이나 ‘이름’인지 보아 주세요.',
            '기본급, 국민연금처럼 항목 이름이 적힌 줄이 표 위에 있어야 합니다.',
            '여러 가지가 섞인 파일이면 급여대장이 든 시트만 따로 저장해서 넣어 주세요.',
          ];
    return [
      h('h2', { tabIndex: -1 }, what),
      one.more && h('p.v-text', ONE_FILE),
      text && h('p.v-text', text),
      tips.length > 0 && h('ul.s-plain', ...tips.map(x => h('li', x))),
      names.length > 0 && h('div.go', undoButton(names)),
      behind && h('div.go', backLink()),
    ].filter(Boolean);
  }
  function lockedPart() {
    const box = h('input.s-text', { 'type': 'text', 'autocomplete': 'off', 'autocapitalize': 'off', 'spellcheck': false, 'aria-label': '비밀번호', 'data-key': 'word' });
    result.replaceChildren(h('div.wrap', h('h2', { tabIndex: -1 }, '비밀번호를 적어 주세요'), h('p.v-text', fileName(one.name)), h('form.s-lock', {
      onsubmit: async (event) => {
        event.preventDefault();
        if (box.value) {
          Object.assign(event.target.querySelector('button'), { disabled: true, textContent: '여는 중' });
          const mine = one;
          await readFile(mine, box.value);
          one === mine && after(); // 여는 동안 그만두었으면 돌아간 자리를 그대로 둔다
        }
      },
    }, h('label', h('span', one.info.shut === 'wrong' ? '비밀번호가 맞지 않습니다. 다시 적어 주세요.' : '파일을 열 때 쓰는 비밀번호입니다. 급여를 맡기신 곳에서 받은 파일이면 그곳에서 알려 준 것입니다. 이 화면 안에서만 쓰고 남기지 않습니다.'), box), h('button.btn', { type: 'submit' }, '열기')), button('button.s-link', behind ? '그만두고 하던 대장으로 돌아가기' : '그만두기', () => (behind ?? reset)(), { 'data-key': 'back' })));
    result.hidden = false;
    box.focus();
  }

  // ---- 파일을 읽는다
  let [turn, count] = [0, 0];
  let reading; // 읽고 있는 파일
  async function readFile(file, password) {
    file.worker?.stop();
    const worker = hire(code, file.bytes, () => {}, { name: file.name, password });
    file.worker = worker;
    file.info = await worker.info.catch(error => ({ shut: error.message === 'big' ? 'big' : 'other' }));
    worker.stop(); // 읽은 다음에는 할 일이 없다
    file.sheets = file.info.sheets;
  }
  function clear() {
    turn += 1;
    one?.worker?.stop();
    making = undefined;
    reading?.worker?.stop();
    clearTimeout(waiting);
    [one, packs, was, picked, kinds, lines, head, items, typed, marks] = [undefined, [], undefined, undefined, {}, {}, {}, {}, {}, {}];
    [again, now, offer, wrote] = [false, undefined, undefined, new Set()];
    [drafts, wrong, reading] = [{}, '', undefined];
    [left, forced, given, at, two, open, wide, exact] = [new Set(), new Set(), new Map(), 0, false, false, false, false];
    stale();
    sheet.replaceChildren();
    spot.replaceChildren();
    hint.textContent = '';
    drop.classList.remove('busy');
  }
  // 지금 화면을 그대로 담아 둔다. 부르면 되돌아온다
  function freeze() {
    const state = { one, packs, was, isNamed, picked, kinds, lines, head, items, typed, marks, left, forced, given, at, two, open, wide, exact, drafts, offer, again, wrote, stayed, lost };
    return () => {
      clear();
      ({ one, packs, was, isNamed, picked, kinds, lines, head, items, typed, marks, left, forced, given, at, two, open, wide, exact, drafts, offer, again, wrote, stayed, lost } = state);
      behind = undefined;
      kept = turnTo(load(), packs.find(x => x.id === picked.id).firm);
      turned = true;
      draw({ still: true });
      say('하던 대장으로 돌아왔습니다.');
      result.scrollIntoView?.({ block: 'start' });
    };
  }
  // 새 대장으로 갈아 끼운다. 하던 것은 담아 두어서, 새것을 읽지 못하면 돌아가고 고친 대장이면 이어 쓴다
  function replace(file) {
    stash();
    const back = now?.pack && !now.odd && !one.sample ? freeze() : behind;
    clear();
    [one, behind] = [file, back];
    after();
  }
  function reset() {
    clear();
    [past, behind] = [[], undefined];
    turned = true;
    result.hidden = true;
    result.replaceChildren();
    greet();
    $('pick').focus();
  }
  // 전에 남긴 것이 있으면 처음부터 알리고, 바로 지울 수 있게 한다
  function greet() {
    kept = load();
    say(JSON.stringify(kept) === JSON.stringify(empty())
      ? ''
      : ['전에 적으신 회사 이름과 항목마다 고르신 것이 이 브라우저에 남아 있습니다. ', button('button', '남긴 것 지우기', () => {
          forget();
          kept = empty();
          say('지웠습니다.');
        })]);
  }
  function after() {
    drop.classList.remove('busy');
    if (isLocked(one)) {
      say('비밀번호가 걸린 파일입니다. 아래에 비밀번호를 적어 주세요.');
      lockedPart();
    }
    else if (one.info.shut) {
      const why = `${fileName(one.name)}: ${closed(one.info.shut)}`;
      if (behind) {
        behind();
        fail(why);
        return;
      }
      say(why, true);
      result.hidden = true;
      result.replaceChildren();
      return;
    }
    else {
      kept = one.sample ? empty() : load();
      draw({ still: true });
      behind = now.pack && !now.odd ? undefined : behind;
      say(now.odd ? '이 대장으로는 명세서를 만들 수 없습니다. 아래를 보아 주세요.' : now.pack ? `읽었습니다. ${again ? '앞에서 적으신 것은 금액이 그대로인 분의 것만 옮겼습니다.' : '아래에 적었습니다.'}` : `${result.querySelector('h2').textContent}. 아래를 보아 주세요.`, !now.pack || now.odd);
      one.more && said.append(` ${ONE_FILE}`);
      result.querySelector('h2').focus({ preventScroll: true });
    }
    result.style.scrollMarginTop = `${Math.max(0, document.querySelector('.top').offsetHeight - 76)}px`; // 좁은 화면에서는 위 띠가 두 줄이다
    result.scrollIntoView?.({ block: 'start' });
  }
  // 새 파일을 읽지 못했다. 하던 것이 있으면 그대로 두고, 누른 자리에서도 까닭이 보이게 한다
  function fail(text) {
    drop.classList.remove('busy');
    say(text, true);
    if (find('other')) {
      wrong = text;
      draw({ still: true });
      wrong = ''; // 다음에 무엇을 누르면 사라진다
      return;
    }
    const { top, bottom } = said.getBoundingClientRect();
    (top < 80 || bottom > innerHeight) && said.scrollIntoView?.({ block: 'center' });
  }
  async function add({ name, load: get, password, sample = false, more = false }) {
    turn += 1;
    reading?.worker?.stop();
    const mine = turn;
    const file = reading = { name, sample, more };
    drop.classList.add('busy');
    say(['읽고 있습니다. ', button('button', '그만두기', () => { // 하던 것은 그대로 둔다
      turn += 1;
      file.worker?.stop();
      drop.classList.remove('busy');
      say('');
    })]);
    const got = await get().catch(() => undefined);
    if (mine !== turn) {
      return;
    }
    if (!got) {
      fail(sample ? '본보기를 받지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.' : '파일을 읽지 못했습니다. 다시 골라 주세요.');
      return;
    }
    count += 1;
    Object.assign(file, { id: count, bytes: new Uint8Array(got) });
    await readFile(file, password);
    if (mine !== turn) {
      return;
    }
    if (file.info.shut && !isLocked(file)) {
      fail(`${fileName(name)}: ${closed(file.info.shut)}${more ? ' 파일은 한 번에 하나씩 넣어 주세요.' : ''}`);
      return;
    }
    replace(file);
  }
  const chosen = list => list.length && add({ name: list[0].name, more: list.length > 1, load: () => new Response(list[0]).arrayBuffer() });

  // ---- 표를 복사해 붙여 넣기
  function pasting(text = '') {
    const box = h('textarea.s-text.w-text', { 'rows': 8, 'spellcheck': false, 'autocomplete': 'off', 'aria-label': PASTED, 'data-key': 'pasted', 'value': text });
    const warn = h('p.v-say.s-bad', { role: 'status' });
    clearTimeout(waiting);
    const back = () => { // 하던 것이 있으면 그 자리로 돌아간다
      if (!one) {
        result.hidden = true;
        result.replaceChildren();
        $('paste').focus();
      }
      else if (isLocked(one)) {
        lockedPart();
      }
      else {
        draw({ to: 'other' });
      }
    };
    result.replaceChildren(h('div.wrap', h('h2', { tabIndex: -1 }, '표를 붙여 넣어 주세요'), h('p.v-text', '엑셀에서 급여대장의 제목 줄부터 합계 줄까지 끌어서 고르고 복사한 다음, 아래 칸에 붙여 넣으세요.'), h('form.w-paste', {
      onsubmit: (event) => {
        event.preventDefault();
        if (one?.text === box.value) { // 고친 것이 없으면 적어 둔 것도 그대로다
          back();
          return;
        }
        const made_ = rowsOf(box.value, 'bank');
        if (made_.rows.length < 2 || made_.rows[0].length < 2) {
          warn.textContent = '표로 보이지 않습니다. 엑셀에서 여러 칸을 함께 골라 복사해 주세요.';
          return;
        }
        count += 1;
        replace({ id: count, name: PASTED, text: box.value, edited: text ? (!now?.pack && one?.edited) || one?.id : undefined, info: {}, sheets: [{ ...made_, name: '', state: 'visible', hidden: [], merges: [] }] });
      },
    }, box, warn, h('div.go', h('button.btn', { type: 'submit' }, '이 표로 만들기'), button('button.btn.line', '그만두기', back)))));
    result.hidden = false;
    box.focus({ preventScroll: true });
    result.scrollIntoView?.({ block: 'start' });
  }

  input.addEventListener('change', () => chosen(input.files));
  $('pick').addEventListener('click', pickFile);
  $('paste').addEventListener('click', () => pasting());
  $('try').addEventListener('click', ({ target: { dataset } }) => {
    const [name, url] = JSON.parse(dataset.files)[0];
    add({ name, sample: true, load: () => fetch(url).then(x => (x.ok ? x.arrayBuffer() : undefined)) });
  });
  dropping(drop, (_, list) => chosen(list));
  drop.prepend(moveOut());
  greet();
  drop.classList.add('ready');
}
