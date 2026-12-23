// 서류를 종이로 그려서 보여 주고 보낸다
import { fileName, isIPhone, save, send } from '../core/send.js';
import { back, button, go, h, refresh, replace, toast } from '../core/ui.js';
import { matches } from './calc.js';
import { clean } from './doc.js';
import { fileOn, titleOn } from './look.js';
import { paint } from './paint.js';
import { gone, home, link, screen, titleOf, whereSaved, withJosa } from './parts.js';
import { loadImage } from './photo.js';
import { shrinking } from './photos.js';
import { allOf, asks, formOf, isSigned, nameOf, newId, now, rowOf, setSent, us, whole } from './state.js';
import { ask } from './us.js';
import { remove } from './write.js';

let made = {}; // 마지막으로 그린 종이. 크게 보고 돌아왔을 때 다시 그리지 않는다
export const drawn = id => Boolean(made.key?.startsWith(`${id} `)); // 그것이 이 서류의 종이인지

// key 는 무엇을 그린 것인지. 내용이 바뀌면 key 도 달라야 한다. urls 에 그림 주소가 한 장씩 쌓이고, 다 되면 ready 가 { pngs, pdf } 를 준다
function make(key, form, values) {
  if (made.key !== key) {
    made.urls?.forEach(url => URL.revokeObjectURL(url));
    const self = made = { key, urls: [], tight: [] };
    self.ready = paint(form, values, {
      onTight: text => self.tight.push(text),
      onPage(png) {
        if (made === self) {
          self.urls.push(URL.createObjectURL(png));
          self.onPage?.(self.urls[self.urls.length - 1], self.urls.length);
        }
      },
    });
    self.ready.catch(() => { // 다시 들어오면 새로 그려 본다
      made = made === self ? {} : made;
    });
  }
  return made;
}

// 종이 그림. 그려지는 대로 한 장씩 나오고, 누르면 크게 보인다. view.ready 는 파일이 다 만들어졌을 때
export function papers(key, form, values) {
  const self = make(key, form, values);
  const title = titleOn(form, values);
  const waiting = () => h('p', '서류를 그리고 있습니다');
  let wait = waiting();
  const view = Object.assign(h('div.papers', wait), { ready: self.ready });
  const add = (src, n) => { // 기다리던 자리에 그림이 들어가고, 다음 장이 들어갈 자리를 그 아래에 새로 둔다
    const next = waiting();
    wait.replaceWith(button('button', h('img', { src, alt: `${title} ${n}장. 누르면 크게 보입니다` }), () => go('zoom')), next);
    wait = next;
  };
  self.urls.forEach((src, i) => add(src, i + 1));
  self.onPage = add;
  self.ready.then(() => {
    wait.remove();
    if (self.tight.length) {
      view.prepend(h('p.notice', `글이 길어 칸에 다 들어가지 않았습니다. 짧게 고쳐 주세요: ${self.tight.join(', ')}`));
    }
  }, ({ message }) => {
    view.replaceChildren(h('p', message), button('button.btn.line', '다시 그리기', refresh));
  });
  return view;
}

export function zoom() {
  if (!made.urls?.length) { // 크게 보던 중에 새로 고쳤다
    back();
    return h('div');
  }
  return screen('크게 보기', h('div.pan', { tabIndex: 0 }, made.urls.map(src => h('img', { src, alt: '' }))));
}

function dataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

// 아래에 늘 보이는 보내기 단추. picture 는 papers() 가 준 것, title 은 파일의 이름, done 은 보내거나 저장한 뒤에 보일 것을 준다
// 큰 단추는 그림으로 보내기다. 여러 장으로 나오는 양식은 PDF 를 큰 단추로 둔다(정의의 send)
// 공유창은 누른 바로 그때만 열려서, 파일을 미리 만들어 두고 단추를 켠다
function sender(picture, title, done = () => '') {
  const say = h('div', { role: 'status' });
  const buttons = h('div.acts');
  let files = {};
  async function tell(result, how, kind) {
    if (result === 'closed') { // 공유창을 그냥 닫았으면 아무 말도 하지 않는다
      return;
    }
    if (result === 'hold') { // 앱 안 브라우저는 그림이 화면에 글자로 들어 있어야 길게 눌러 저장된다
      buttons.hidden = true;
      say.replaceChildren(h('p', '이 앱 안에서는 보내거나 저장할 수 없습니다. 위의 그림을 길게 눌러 저장하세요.'));
      const images = await Promise.all(files.png.map(async file => loadImage(await dataUrl(file))));
      picture.replaceChildren(...images.map(img => Object.assign(img, { alt: title }))); // 다 뜬 그림으로 바꾼다. 덜 뜬 것으로 바꾸면 화면이 짧아져서 맨 위로 올라간다
      picture.scrollIntoView();
      return;
    }
    const where = whereSaved(result, files.one === files.png);
    const next = how === send ? `여기서는 바로 보낼 수 없어서 ${where} 카카오톡에서 받는 사람을 열고 ${kind === 'png' && !isIPhone() ? '사진' : '파일'}을 골라 보내세요.` : where;
    say.replaceChildren(h('p', result === 'sent' ? '보낸 곳에 파일이 왔는지 확인하세요.' : next), done(result));
    say.scrollIntoView({ block: 'nearest' }); // 낮은 화면에서는 단추가 떠 있지 않아 말이 화면 밖일 수 있다
  }
  const act = (look, text, how, kind) => button(look, text, () => how(files[kind]).then(result => tell(result, how, kind)), { disabled: true });
  const ways = [['그림으로 보내기', 'png'], ['PDF로 보내기', 'pdf']];
  const [first, second] = now.form.send === 'PDF' ? ways.reverse() : ways;
  buttons.append(
    act('button.btn', first[0], send, first[1]),
    act('button.btn.line', second[0], send, second[1]),
    act('button.btn.line', '휴대폰에 저장', save, 'one'));
  picture.ready.then(({ pngs, pdf }) => {
    const png = pngs.map((blob, i) => new File([blob], `${title}${pngs.length > 1 ? ` ${i + 1}` : ''}.png`, { type: 'image/png' }));
    const one = new File([pdf], `${title}.pdf`, { type: 'application/pdf' });
    files = { png, pdf: [one], one: png.length > 1 ? [one] : png };
    buttons.querySelectorAll('button').forEach((el) => {
      el.disabled = false;
    });
  }, () => {});
  return h('div.dock', say, buttons);
}

// 이 내용으로 다른 서류를 새로 쓰는 단추. 견적서면 '거래명세서로 바꾸기' 이고, 견적서는 그대로 남는다. 앞의 서류로 되돌아가는 단추는 두지 않는다
function turns(id) {
  const { kind, map } = now.form;
  const name = nameOf(id);
  const { options = [] } = map[kind] ?? {};
  return options.slice(options.indexOf(name) + 1).map(as => button('button', `${withJosa(as, '으로', '로')} 바꾸기`, () => {
    go('write', { id: newId(), like: id, as });
    toast(`${withJosa(name, '은', '는')} 목록에 그대로 있습니다.`);
  }));
}

// 서류 화면. 여기서 서명을 받고 보낸다. from 은 적는 화면에서 왔는지
// 상호처럼 꼭 있어야 하는 우리 정보가 비어 있으면, 어디로 들어왔든 그것부터 묻는다
export function sheet(params) {
  const { id, from } = params;
  const values = whole(id);
  if (!values) {
    return gone();
  }
  if (asks(id)) {
    return ask(id, () => replace('sheet', params));
  }
  const doc = now.keep.docs.get(id);
  const form = formOf(doc);
  const all = allOf(id);
  const [day, , sum] = rowOf(id);
  const name = nameOf(id);
  const title = titleOf(id, name);
  if (shrinking()) { // 사진이 다 들어가기 전에 서명을 받으면, 늦게 온 사진은 들어갈 수 없다
    const wait = screen(title, h('p.say', '사진을 줄이고 있습니다. 끝나면 서류가 나옵니다.'));
    shrinking().then(() => wait.isConnected && refresh());
    return wait;
  }
  const picture = papers(`${id} ${now.turn}`, form, { ...us(), ...values });
  const signs = now.closed ? [] : form.fields.filter(field => field.type === 'sign' && matches(field.when, all) && !values[field.name]);
  const must = signs.some(field => field.must);
  const later = form.fields.find(field => field.type === 'money' && !field.op && matches(field.when, all) && !all[field.name]); // '받은 돈' 처럼 서명을 받은 뒤에 생각나는 것
  const empty = form.me.filter(field => !['pick', 'image'].includes(field.type) && matches(field.when, all) && !all[field.name]).map(field => field.label);

  return screen(title,
    h('p.owed', h('small', day), sum && [h('br'), h('b', sum)]),
    h('div.tools',
      !now.closed && [
        button('button', '고치기', () => (from === 'write' ? back() : go('write', { id, from: 'sheet' }))),
        button('button', '본떠 쓰기', () => go('write', { id: newId(), like: id })),
      ],
      button('button', '지우기', () => remove(id)),
      !now.closed && turns(id)),
    signs.length > 0 && h('div.notice.tip',
      h('p', `아래 서류를 보여 주고 서명을 받으세요. ${later ? `${later.label}처럼 ` : ''}더 적을 것이 있으면 먼저 적으세요. 서명을 받은 뒤에 고치면 서명이 지워집니다.`),
      signs.map(({ name, label }) => button('button.btn', `${label} 받기`, () => go('sign', { id, name })))),
    h('p.small', '그림을 누르면 크게 보입니다. 보내기 전에 확인하세요.'),
    picture,
    !now.closed && form.me.length > 0 && !(doc && isSigned(doc)) && h('div.more', link('우리 정보', empty.length ? `비어 있는 칸: ${empty.join(', ')}` : '서류마다 들어가는 것을 고칩니다', () => go('company'))),
    !must && sender(picture, fileName(fileOn(form, all)) || name, (result) => {
      setSent(id, result !== 'sent');
      return h('div.after', button('button', '목록으로', home), button('button', '이 서류 지우기', () => remove(id)));
    }));
}

// 아무것도 적지 않은 종이. 서명이나 글을 손으로 받을 때 쓴다
export function empty() {
  const { form, turn } = now;
  const blank = clean(form, us());
  const picture = papers(`empty ${turn}`, form, blank);
  return screen('빈 종이',
    h('p.say', '뽑아서 손으로 적을 때 쓰세요.', form.me.length > 0 && ' 우리 정보는 적혀 있는 대로 나옵니다.'),
    picture,
    sender(picture, `${fileName(titleOn(form, blank))} 빈 종이`));
}
