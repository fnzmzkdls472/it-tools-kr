// 맞춤 제작 신청 칸(/custom#ask). 모양은 ask.mjs 에 있고, 여기서는 사진 고르기와 보내기를 맡는다.
import { wayOut } from '../phone/core/send.js';
import { h } from '../phone/core/ui.js';
import { keepLink } from './keep.js';
import { picker } from './pick.js';
import { AGREED, HANDED, MAX_SAY, contactOf, newKey } from './rules.js';
import { Refused, remember, sendAsk, sendFile, sentBefore } from './send.js';

const form = document.getElementById('ask-form');
const place = document.getElementById('ask-files');
const said = document.getElementById('ask-said');
const go = form.querySelector('[type=submit]');
const label = go.textContent;
const pick = picker({ onchange: () => calm(place) });
const way = wayOut(); // 스레드나 카카오톡 같은 앱 안에서 연 창인지
let key = newKey(); // 다시 눌러도 같은 신청이 되게, 보낼 때까지 바꾸지 않는다

place.append(pick.box);
if (way) {
  place.append(h('p.fine', `${way.here} 안에서 사진을 고를 수 없으면 `, way.to
    ? [h('a', { href: way.to(`${location.origin}${location.pathname}#ask`) }, way.open), '를 눌러 주세요.']
    : `${way.place}에서 ${location.host}${location.pathname}을 열어 주세요.`));
}

function tell(text, bad = false) {
  said.textContent = text;
  said.className = bad ? 'said no' : 'said';
}

const box = name => form.querySelector(`[data-box=${name}]`);
const wayIs = () => form.elements.way.value;

function calm(where) {
  const one = where.closest('[data-box]') ?? where;
  one.classList.remove('wrong');
  const why = one.querySelector('.why');
  if (why) {
    why.textContent = '';
  }
}
function wrong(name, text) {
  const one = box(name);
  one.classList.add('wrong');
  one.querySelector('.why').textContent = text;
  return one;
}

// 문자로 받을지 메일로 받을지에 따라 칸 하나만 보인다. 자판이 그에 맞게 올라온다
function drawWay() {
  for (const input of form.querySelectorAll('[data-way]')) {
    const on = input.dataset.way === wayIs();
    input.hidden = !on;
    input.disabled = !on;
  }
}
form.addEventListener('change', (event) => {
  if (event.target.name === 'way') {
    drawWay();
  }
  calm(event.target);
});
form.addEventListener('input', event => calm(event.target));

// 비거나 잘못 적은 칸을 모두 알리고, 맨 위의 것으로 데려간다
function check() {
  const bad = [];
  const say = form.elements.say.value.trim();
  const to = form.querySelector('[data-way]:not([hidden])').value;
  const contact = contactOf(to);
  if (!pick.files.length && !say) {
    bad.push(wrong('files', '양식 사진이나 파일을 하나 골라 주세요. 없으면 아래에 글로 적어 주셔도 됩니다.'));
  }
  if (!contact || contact.by !== wayIs()) {
    bad.push(wrong('to', wayIs() === 'phone' ? '휴대폰 번호를 010부터 끝까지 적어 주세요.' : '메일 주소를 다시 봐 주세요. 예: shop@example.com'));
  }
  if (!form.elements.agree.checked) {
    bad.push(wrong('agree', '동의하셔야 만들어 드릴 수 있습니다. 읽어 보고 눌러 주세요.'));
  }
  if (bad.length) {
    bad[0].scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    bad[0].querySelector('input:not([type=file]):not([hidden]), label')?.focus({ preventScroll: true });
    return null;
  }
  return { want: form.elements.want.value, say, to: contact.to, agreed: AGREED };
}

function trouble(error) {
  if (error instanceof Refused && error.why === 'agreed') {
    return '그사이에 화면이 바뀌었습니다. 이 화면을 새로 고친 뒤 다시 보내 주세요.';
  }
  if (error instanceof Refused && error.why === 'closed') {
    return '지금은 여기로 받을 수 없습니다. 아래의 메일로 보내 주세요.';
  }
  return '보내지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요. 적으신 것은 그대로 있습니다. 계속 안 되면 아래의 메일로 보내 주세요.';
}

function done({ number }, by) {
  const keep = keepLink(key, number, '확인 화면의 주소를 나에게 보내 두기');
  const title = h('h3', { tabIndex: -1 }, '잘 받았습니다');
  form.replaceWith(h('div.askform.done',
    title,
    h('p', '신청 번호는 ', h('b.num', number), '입니다. 늦어도 3영업일 안에 ', by === 'phone' ? '문자로' : '메일로', ' 답을 드립니다.'),
    h('p', '보내신 것과 답은 신청 확인 화면에서 다시 보실 수 있습니다. 더 보내실 것이 있거나 지우고 싶으실 때도 거기에서 하시면 됩니다.'),
    way && h('p', `${way.here} 안에서 연 창은 닫으면 다시 찾기 어렵습니다. 아래의 단추로 주소를 보내 두세요.`),
    h('div.acts', h('a.btn', { href: `/ask#${key}` }, '신청 확인 화면 열기'), keep.press),
    keep.said, keep.area,
    h('p.fine', '이 주소로 열면 보내신 것이 보입니다. 다른 분께는 보내지 마세요.')));
  title.focus({ preventScroll: true });
  title.scrollIntoView({ block: 'center' });
}

let sending = false;
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (sending) {
    return;
  }
  if (pick.busy()) {
    tell('사진을 준비하고 있습니다. 조금 뒤에 다시 눌러 주세요.');
    return;
  }
  const body = check();
  if (!body) {
    tell('빨간 칸을 봐 주세요.', true);
    return;
  }
  const bare = pick.bare();
  if (bare) {
    wrong('files', bare).scrollIntoView({ block: 'center' });
    tell('1번의 엑셀을 봐 주세요.', true);
    return;
  }
  sending = true;
  go.setAttribute('aria-disabled', 'true');
  const files = [...pick.files];
  const by = wayIs();
  try {
    for (const [i, item] of files.entries()) {
      tell(files.length > 1 ? `보내고 있습니다(${i + 1}/${files.length}). 이 화면을 닫지 마세요.` : '보내고 있습니다. 이 화면을 닫지 마세요.');
      go.textContent = '보내는 중';
      await sendFile(key, item);
    }
    const answer = await sendAsk(key, { ...body, files });
    remember({ key, number: answer.number, at: answer.at });
    pick.clear();
    done(answer, by);
    key = newKey();
  }
  catch (error) {
    if (error instanceof Refused && error.why === 'to') {
      wrong('to', '답 받을 곳을 다시 봐 주세요.');
    }
    tell(trouble(error), true);
  }
  finally {
    sending = false;
    go.removeAttribute('aria-disabled');
    go.textContent = label;
  }
});

// 전에 이 휴대폰에서 보낸 것이 있으면 다시 볼 길을 준다
const before = sentBefore();
if (before.length) {
  document.getElementById('ask-before').replaceChildren(
    h('b', '전에 보내신 신청'),
    ...before.slice(0, 3).map(a => h('a', { href: `/ask#${a.key}` }, `${a.number} 보기`)));
  document.getElementById('ask-before').hidden = false;
}
drawWay();
// 엑셀 도구(/excel/check, /excel/repair, /excel/csv)에서 오신 분은 거기서 본 것이 이미 적혀 있다. 한 번만 쓰고 지운다
let handed;
try {
  const { say } = form.elements;
  handed = sessionStorage.getItem(HANDED);
  sessionStorage.removeItem(HANDED);
  if (handed && !say.value) {
    say.value = handed.slice(0, MAX_SAY);
  }
}
catch {
  // 저장이 막힌 브라우저에서는 빈 칸으로 둔다
}
form.hidden = false;
document.getElementById('ask-off').hidden = true;
// 무엇을 맡길지 이미 정하고 오신 분께는 설명을 건너뛰고 신청 칸부터 보인다. 열리면서 #ask 로 가는 것이 끝난 뒤에 한다
if (handed) {
  const { say } = form.elements;
  if (say.scrollHeight > say.clientHeight) { // 미리 적은 글이 다 보이게
    say.style.height = `${Math.min(say.scrollHeight + 4, 360)}px`;
  }
  const there = () => setTimeout(() => form.scrollIntoView?.({ behavior: 'instant', block: 'start' }), 60);
  document.readyState === 'complete' ? there() : addEventListener('load', there, { once: true });
}
