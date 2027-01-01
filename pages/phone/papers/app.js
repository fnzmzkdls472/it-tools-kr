// 빈 양식 모음(/forms). 가게 이름을 한 번 적어 두고, 고른 양식의 PDF 에 찍어서 받는다
// 양식의 목록은 쪽(pages/blanks.mjs)에 HTML 로 있다. 여기서는 그 카드에 적힌 것(data-*)을 읽어 쓴다
import '../core/count.js';
import { frame, whereSaved } from '../core/local.js';
import { fileName, save, send, wayOut } from '../core/send.js';
import { button, field, go, h, longInput, refresh, start, textInput } from '../core/ui.js';
import { letters } from '../notice/letters.js';
import PLACES from '../../papers-own.json';
import { FIELDS, MAX, labelOf, neededBy } from './model.js';
import { stamped } from './place.js';
import { borrow, store } from './state.js';
import { closeUp, load, whole } from './view.js';

const cards = new Map([...document.querySelectorAll('[data-paper]')].map((card) => {
  const { paper: key, ...about } = card.dataset;
  return [key, { ...about, url: card.getAttribute('href'), name: card.querySelector('b').textContent, places: PLACES[about.file].places }];
}));
// 적는 것이 이름과 번호뿐이라, 다른 앱 안에서 열었을 때 적은 것을 옮겨 가라고 하지 않는다(used)
const { alarm, worried, screen, moveOut } = frame({ store, used: () => false, spare: '다른 도구에 쌓인 것' });
const borrowed = borrow();

// 한 번 받은 것은 이 창에서 다시 받지 않는다. 못 받았으면 다음에 다시 받는다
const got = new Map();
function once(url, get) {
  if (!got.has(url)) {
    got.set(url, get(url).catch((error) => {
      got.delete(url);
      throw error;
    }));
  }
  return got.get(url);
}
const bytesOf = url => once(url, () => fetch(url).then(answer => (answer.ok ? answer.arrayBuffer() : Promise.reject(answer.status))).then(buffer => new Uint8Array(buffer)));
const pictureOf = url => once(url, load);

// 가게 정보 한 칸. 적는 대로 저장하고, 적은 다음에는 읽기 좋게 끊어 준다. look(key): 그 칸이 찍힌 모습을 보인다, changed: 적은 것이 바뀌면 부른다
function own(paper, key, look, changed) {
  const { long, props, tidy } = FIELDS[key];
  const row = field(labelOf(paper, key), (long ? longInput : textInput)(store.data[key], { maxLength: MAX[key], ...props }));
  const { input } = row;
  function put(value) {
    if (value !== store.data[key]) {
      store.change(data => (data[key] = value), 0);
      changed();
      look(key);
    }
  }
  input.addEventListener('focus', () => look(key));
  input.addEventListener('input', () => put(input.value.replace(/\s+/g, ' ').trim()));
  input.addEventListener('blur', () => {
    if (tidy) {
      input.value = tidy(input.value);
      put(input.value);
    }
  });
  return row;
}

// 그림이 오면 보인다. 설날 안내문처럼 글씨를 따로 받아야 하는 양식은 글씨가 온 다음 한 번 더 그린다
function fill(paper, views) {
  pictureOf(paper.big).then(async (sheet) => {
    views.forEach(view => view.show(sheet));
    if (paper.places.some(({ look }) => look) && await letters('batang')) {
      views.forEach(view => view.show(sheet));
    }
  }, () => {});
}

// ---- 첫 화면. 양식 목록은 쪽에 있어서, 여기에는 알릴 것만 있다
const list = () => h('section.screen.front', alarm(), moveOut());

// ---- 양식 하나. 적고, 보고, 받는다
const row = (href, name, small) => h('a.link', { href }, h('b', name), small && h('small', small));

function make({ key }) {
  const paper = cards.get(key);
  const { places, name, note, url } = paper;
  const needed = neededBy(places);
  const way = wayOut();
  const front = places.filter(({ page }) => page === 0);
  const page = whole(front, `${name}의 첫 쪽`);
  const near = needed.length > 0 && closeUp(front, `적은 것이 ${name}에 찍힌 모습`);
  const views = [near, page].filter(Boolean);
  const draw = at => views.forEach(view => view.draw(store.data, at));
  draw(needed[0]);
  fill(paper, views);

  const say = h('div', { role: 'status' });
  const tell = text => say.replaceChildren(h('p', text));
  let bytes;
  const ready = () => bytesOf(url).then(got => (bytes = got));
  ready().catch(() => {});
  // 공유창은 누른 바로 그때만 열려서, 양식을 미리 받아 두고 누르면 그 자리에서 찍는다
  const take = give => () => {
    if (!bytes) {
      tell('양식을 받고 있습니다. 잠시 뒤에 다시 누르세요.');
      ready().then(() => tell('다 받았습니다. 이제 누르세요.'), () => tell('양식을 받지 못했습니다. 인터넷 연결을 보고 다시 누르세요.'));
      return;
    }
    const title = fileName(needed.length && store.data.name ? `${store.data.name} ${name}` : `${name} 빈 양식`);
    give(new File([stamped(bytes, places, store.data)], `${title}.pdf`, { type: 'application/pdf' }));
  };
  const out = give => take(file => give([file]).then((result) => {
    if (result === 'hold') {
      tell('이 앱 안에서는 받을 수 없습니다. 위에 적힌 대로 다른 브라우저에서 여세요.');
    }
    else if (result !== 'closed') {
      tell(result === 'sent' ? '보낸 곳에 PDF가 들어갔는지 확인하세요.' : whereSaved(result));
    }
  }));
  const print = take(file => open(URL.createObjectURL(file))); // 컴퓨터에서는 새 창의 PDF 보기에서 바로 인쇄한다

  return screen(name, '', moveOut(`#${key}`), h('div.both',
    h('div.half',
      near,
      needed.length
        ? [
            h('div.block', needed.map(one => own(key, one, draw, () => say.replaceChildren()))),
            h('p.small', borrowed && '다른 도구에 적어 두신 것을 가져왔습니다. ', '적지 않은 칸은 비어 있어서, 손으로 적거나 도장을 찍으면 됩니다. 적은 것은 다른 양식에도 그대로 들어갑니다.'),
          ]
        : h('p.say', '이 양식에는 가게 이름을 적는 칸이 없습니다. 그대로 받아 쓰세요.')),
    h('div.half',
      h('p.small', note),
      button('button.turn', page, () => go('zoom', { key }), { 'aria-label': `${name} 크게 보기` }),
      h('div.more',
        row(paper.how, '쓰는 법 보기', paper.title),
        paper.tool && row(paper.tool, '종이 없이 휴대폰에서 적기', paper.toolname),
        needed.length > 0 && row(way?.sure ? way.to(new URL(url, location.href).href) : url, '이름 없이 빈 양식 그대로 받기'),
        paper.custom && row(paper.custom, '쓰던 양식이 따로 있나요?', '사진으로 보내 주시면 휴대폰 서류로 만들어 드립니다'))),
    h('div.dock', say, h('div.acts',
      button('button.btn.on-phone', 'PDF로 보내기', out(send)),
      button('button.btn.line.on-phone', '휴대폰에 저장', out(save)),
      button('button.btn.on-pc', 'PDF로 받기', out(save)),
      button('button.btn.line.on-pc', '열어서 인쇄하기', print)))));
}

// ---- 종이 한 장을 크게 본다
function zoom({ key }) {
  const paper = cards.get(key);
  const page = whole(paper.places.filter(({ page }) => page === 0), `${paper.name}의 첫 쪽`);
  page.draw(store.data);
  fill(paper, [page]);
  return screen('크게 보기', '', h('div.pan', { tabIndex: 0 }, page));
}

const asked = location.hash.slice(1); // start() 가 주소에서 # 뒤를 지우므로 먼저 읽는다
const seen = history.state?.params?.key;
if (seen && !cards.has(seen)) { // 새로 고쳤는데 보던 양식이 그사이 없어졌다
  history.replaceState(null, '');
}
start({ root: document.getElementById('app'), first: 'list', screens: { list, make, zoom } });
store.watch(refresh, worried);

function choose(key) {
  go('make', { key });
  history.replaceState(history.state, '', `#${key}`); // 이 양식의 주소를 복사해 갈 수 있게 한다
}
document.querySelector('.about').addEventListener('click', (event) => {
  const card = event.target.closest('[data-paper]');
  if (card && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    event.preventDefault();
    choose(card.dataset.paper);
  }
});
if (history.state.screen === 'list' && asked) {
  if (cards.has(asked)) {
    choose(asked);
  }
  else {
    document.getElementById(asked)?.scrollIntoView();
  }
}
