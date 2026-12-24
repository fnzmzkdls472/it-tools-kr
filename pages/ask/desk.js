// 운영자가 신청 하나를 열어 보는 화면(/desk#열쇠). 알림 메일에 든 주소로만 열린다.
// 여기서 하는 일: 사진에 남은 손님 정보를 가리고, AI 도구에 넣어도 되는지 정하고, 답이 올라가면 보낸 분께 문자나 메일로 알린다
import { button, h } from '../phone/core/ui.js';
import { copy, save } from '../phone/core/send.js';
import { cover as coverExcel, look as examine, isExcel } from '../mask/cover.js';
import { hide } from './mask.js';
import { recordOf } from './record.js';
import { DAYS, WANTS, isPhoto } from './rules.js';
import { Refused, dropFile, readAsk, readFile, release, sendFile, sendSay } from './send.js';

const root = document.getElementById('desk');
const AGAIN = '보내 주신 파일에 손님 정보가 남아 있어서 지웠습니다. 손님 이름, 전화번호, 주소, 주민등록번호를 지우거나 지어낸 것으로 바꿔서 여기에 다시 보내 주세요. 칸의 자리와 줄 수가 같으면 만들 수 있습니다. 사진과 엑셀(.xlsx)은 여기서 고르신 뒤에 가리기를 누르시면 됩니다.';

const two = n => String(n).padStart(2, '0');
const timeOf = at => (d => `${d.getMonth() + 1}월 ${d.getDate()}일 ${two(d.getHours())}:${two(d.getMinutes())}`)(new Date(at));
const tell = (title, ...kids) => root.replaceChildren(h('h1', title), ...kids.filter(Boolean).map(kid => typeof kid === 'string' ? h('p', kid) : kid));

let me; // 이 신청을 여는 열쇠
let ask; // 불러온 신청
let left; // 남아 있는 파일의 이름표
let hidden; // 가린 파일의 이름표
const bare = new Map(); // 여러 사람을 모아 적은 엑셀인데 아직 가리지 않은 것: 이름표 → 파일 이름
const reading = new Set(); // 아직 살펴보지 못한 엑셀의 이름표
let calm = () => {}; // 가리고 나면 '아직 가리지 않은 엑셀이 있습니다'를 지운다
const got = new Map(); // 받은 파일. 화면을 다시 그릴 때 또 받지 않는다

async function open() {
  const door = location.hash.match(/^#([\w-]{43})/)?.[1];
  if (!door) {
    tell('신청 열기', '알림 메일에 든 주소를 눌러서 여세요. 주소가 잘렸으면 메일에서 다시 눌러 주세요.');
    return;
  }
  me = { 'x-door': door };
  tell('신청 열기', '불러오고 있습니다.');
  try {
    ask = await readAsk(me);
    [got, bare, reading].forEach(x => x.clear());
    left = new Set(ask.left);
    hidden = new Set(ask.hidden);
    draw();
  }
  catch (error) {
    if (error instanceof Refused && error.status < 500) {
      tell('볼 것이 없습니다', '보낸 분이 지웠거나, 기한이 지나 저절로 지워진 신청입니다.');
      return;
    }
    tell('불러오지 못했습니다', '인터넷이 되는지 보고 다시 눌러 주세요.', button('button.btn', '다시 열기', open));
  }
}

// 단추 하나를 누르고 끝날 때까지 다시 눌리지 않게 한다. 안 되면 까닭을 그 아래에 적는다
function doing(press, said, work) {
  return async () => {
    if (press().disabled) {
      return;
    }
    press().disabled = true;
    try {
      await work();
    }
    catch {
      said.textContent = '되지 않았습니다. 인터넷이 되는지 보고 다시 눌러 주세요.';
    }
    finally {
      press().disabled = false;
    }
  };
}

// 받은 적이 있으면 다시 받지 않는다
function take(tag) {
  if (!got.has(tag)) {
    got.set(tag, readFile(me, tag));
    got.get(tag).catch(() => got.delete(tag));
  }
  return got.get(tag);
}

// 보낸 파일 하나. 사진은 바로 보이고, 엑셀은 무엇이 들어 있는지 알려 준다. 둘 다 가리거나 지울 수 있다
function fileView(file) {
  const { tag, type } = file;
  let { name } = file;
  const photo = isPhoto(type);
  const excel = !photo && isExcel(name);
  const said = h('p.said', { role: 'status' });
  const place = h('div', h('p.fine', '불러오는 중'));
  const box = h('div.sent-file', h('p.by', h('b', name), h('small', hidden.has(tag) ? '가렸습니다' : '')), place, said);
  if (!left.has(tag)) {
    place.replaceChildren(h('p.fine', '지운 파일입니다.'));
    return box;
  }
  let blob, job;
  const acts = h('div.acts');
  const told = h('p.x-told', { role: 'status' });
  // 엑셀은 받자마자 살펴서, 이름이나 번호가 들어 있으면 알린다
  async function read() {
    job = examine(blob);
    const { sure, text } = await job.told;
    told.textContent = hidden.has(tag) ? '' : text;
    told.className = sure ? 'x-told x-sure' : 'x-told';
    sure && !hidden.has(tag) && !ask.open?.seen.includes(tag) ? bare.set(tag, name) : bare.delete(tag);
    reading.delete(tag);
  }
  function show() {
    const url = photo && URL.createObjectURL(blob);
    place.replaceChildren(...[photo && h('a.shot', { href: url, target: '_blank' }, h('img', { src: url, alt: name })), excel && told, acts].filter(Boolean));
  }
  const cover = button('button.btn.line', '가리기', doing(() => cover, said, async () => {
    const made = await (photo ? hide(blob) : coverExcel(name, job));
    if (made) {
      said.textContent = '바꾸고 있습니다.';
      name = made.name ?? name;
      await sendFile(me, { tag, name, type: photo ? 'image/jpeg' : made.type, blob: made });
      blob = made;
      got.set(tag, Promise.resolve(made));
      hidden.add(tag);
      bare.delete(tag);
      calm();
      box.querySelector('b').textContent = name;
      box.querySelector('small').textContent = '가렸습니다';
      if (ask.open) { // 이미 넘긴 뒤에 더 가렸으면, 가린 것만 읽게 다시 적는다
        await release(me, { seen: ask.open.seen, hidden: [...hidden] });
      }
      said.textContent = `가린 ${photo ? '사진으로' : '파일로'} 바꿨습니다. 먼저 것은 없어졌습니다.`;
      show();
      excel && await read();
    }
  }));
  const look = button('button.btn.line', '열어 보기', () => save([new File([blob], name, { type })]));
  const sure = button('button.btn.red', '지우고 적기', doing(() => sure, said, async () => {
    await dropFile(me, tag);
    await sendSay(me, { files: [], say: AGAIN });
    await open();
  }));
  const drop = button('button.btn.line', '지우기', () => place.replaceChildren(
    h('p', '이 파일을 지우고, 보낸 분께 아래처럼 적을까요?'),
    h('p.quote', AGAIN),
    h('div.acts', button('button.btn.line', '그만두기', show), sure)));
  acts.append(...[(photo || excel) && cover, !photo && look, drop].filter(Boolean));
  excel && reading.add(tag);
  take(tag).then((file) => {
    blob = file;
    show();
    excel && read();
  }).catch(() => {
    reading.delete(tag);
    place.replaceChildren(h('p.fine', '불러오지 못했습니다. 이 화면을 새로 고쳐 주세요.'));
  });
  return box;
}

function sayView({ at, by, say, files }) {
  return h(`li${by === 'us' ? '.us' : ''}`,
    h('p.by', h('b', by === 'us' ? '저희 답' : '보낸 분'), h('small', timeOf(at))),
    say && h('p.words', say),
    by === 'us' ? h('p.fine', files.map(f => f.name).join(', ')) : files.map(fileView));
}

// 보낸 분께 알리는 글. 누르면 문자나 메일 앱에 적혀 있다
function telling() {
  const { number, key, contact: { by, to } } = ask;
  const text = `too-liz입니다. 신청 ${number}의 답을 올렸습니다. 아래를 누르면 보입니다.\n${location.origin}/ask#${key}`;
  const href = by === 'phone' ? `sms:${to.replace(/-/g, '')}?&body=${encodeURIComponent(text)}` : `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(`신청 ${number}의 답을 올렸습니다`)}&body=${encodeURIComponent(text)}`;
  const area = h('textarea.letter', { hidden: true, readOnly: true, rows: 4 });
  const said = h('p.said', { role: 'status' });
  const name = by === 'phone' ? '문자' : '메일';
  return h('div.todo',
    h('h2', `보낸 분께 ${name}로 알려 주세요`),
    h('p', `누르면 ${name} 앱에 글이 적혀 있습니다. 보내기만 누르시면 됩니다.`),
    h('a.btn', { href }, `${name} 보내기`),
    button('button.quit', '글만 복사하기', async () => {
      said.textContent = await copy(text, area) ? '복사했습니다.' : '아래 글을 꾹 눌러 복사해 주세요.';
    }), said, area);
}

// 주문이 된 신청을 남긴다. 파일은 미리 만들어 둔다. 그래야 단추를 누른 그 자리에서 공유창이 열린다
function keeping() {
  let file;
  const go = button('button.btn.line', '준비하고 있습니다', () => save([file]));
  go.disabled = true;
  recordOf(ask, take).then((made) => {
    file = made;
    go.disabled = false;
    go.textContent = '주문 기록 저장하기';
  }).catch(() => {
    go.textContent = '만들지 못했습니다. 새로 고쳐 주세요.';
  });
  return h('div.keeping',
    h('h2', '주문이 되면 남겨 두세요'),
    h('p', `오간 글과 저희가 보낸 파일, 답 받을 곳을 파일 하나에 담습니다. 법으로 5년 남겨야 하는데, 이 신청은 마지막 글에서 ${DAYS}일 뒤에 지워집니다. 누른 다음 메일을 골라 나에게 보내 두세요.`),
    go);
}

// 아직 넘기지 않았거나, 넘긴 뒤에 새 파일이 왔다
function passing(fresh) {
  const said = h('p.said', { role: 'status' });
  let [warned, waited] = [false, false];
  calm = () => {
    warned = false;
    said.textContent = '';
  };
  const go = button('button.btn', '다 봤습니다', doing(() => go, said, async () => {
    if (reading.size && !waited) {
      waited = true;
      said.textContent = '엑셀에 이름이나 번호가 있는지 아직 보고 있습니다. 조금 뒤에 다시 눌러 주세요.';
      return;
    }
    const still = [...bare].filter(([tag]) => left.has(tag)).map(([, name]) => name);
    if (still.length && !warned) {
      warned = true;
      said.textContent = `아직 가리지 않은 엑셀이 있습니다: ${still.join(', ')}. 위에서 가리기를 눌러 주세요. 손님 것이 아니면 한 번 더 누르세요.`;
      return;
    }
    const seen = [...left];
    const { at } = await release(me, { seen, hidden: [...hidden] });
    ask.open = { at, seen, hidden: [...hidden] };
    draw();
    scrollTo(0, 0);
  }));
  return h('div.todo',
    h('h2', fresh ? '새로 온 파일을 봐 주세요' : '먼저 봐 주세요'),
    h('p', '그 가게 손님의 이름, 전화번호, 주소, 주민등록번호가 적혀 있으면 가리기를 눌러 주세요. 사진은 문지르고, 엑셀은 찾아 놓은 것을 보고 바꾸면 됩니다. 가게 이름과 가게 번호는 그대로 두셔도 됩니다. 다 보시면 아래를 누르세요. 그때부터 AI 도구가 읽을 수 있습니다.'),
    go, said);
}

function draw() {
  const { number, at, want, contact, says, open: passed } = ask;
  const waiting = [...left].some(tag => !passed?.seen.includes(tag));
  const answered = says.at(-1)?.by === 'us';
  tell(`신청 ${number}`,
    `${timeOf(at)}에 왔습니다. 받고 싶은 것은 ${WANTS[want]}, 답 받을 곳은 ${contact.to}입니다.`,
    answered && telling(),
    !answered && passed && !waiting && h('div.todo', h('h2', '넘겼습니다'), h('p', 'Claude와의 대화에 "신청 왔어"라고 적어 주세요. 답을 써서 보여 드립니다.')),
    h('ol.talk', says.map(sayView)),
    (!passed || waiting) && passing(Boolean(passed)),
    says.some(s => s.by === 'us') && keeping());
  // 볼 것이 위에 있고 단추가 아래에 있다. 처음 온 분께 무엇을 할지 위에서 한 줄로 알린다
  if (!passed || waiting) {
    root.querySelector('h1').after(h('p.tip', '아래의 글과 사진을 보고, 맨 아래의 "다 봤습니다"를 눌러 주세요.'));
  }
}

addEventListener('hashchange', open);
open();
