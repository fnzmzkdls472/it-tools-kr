// 사신 파일을 받는 화면(/get/열쇠). 잠근 파일을 받아 이 화면 안에서 열고, 원래 이름으로 저장한다. 모양은 get.mjs 에 있다.
import { button, h } from '../phone/core/ui.js';
import { canShare, copy, isIPhone, save, wayOut } from '../phone/core/send.js';
import { hasPay, infoOf, keyIn, load } from './seal.js';

const root = document.getElementById('get');
const MAIL = root.dataset.mail;
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const mail = subject => h('a', { href: `mailto:${MAIL}?subject=${encodeURIComponent(subject)}` }, MAIL);
const mega = size => `${(size / 1024 / 1024).toFixed(1)}MB`;

function tell(title, ...kids) {
  root.replaceChildren(h('h1', title), ...kids.map(kid => typeof kid === 'string' ? h('p', kid) : kid));
}

// 주소를 컴퓨터로 보낸다. 공유창이 없으면 복사한다
function sender(look, text) {
  const said = h('p.said', { role: 'status' });
  const area = h('textarea.letter', { readOnly: true, rows: 2, hidden: true });
  const url = location.origin + location.pathname;
  const go = button(look, text, async () => {
    if (navigator.share) {
      try {
        await navigator.share({ url });
        return;
      }
      catch (error) {
        if (error.name === 'AbortError') {
          return;
        }
      }
    }
    said.textContent = await copy(url, area) ? '주소를 복사했습니다. 카톡이나 메일에 붙여 넣어 나에게 보내세요.' : '아래 주소를 길게 눌러 복사하세요.';
  });
  return [go, said, area];
}

// 파일 하나. 아이폰은 받은 다음에 한 번 더 눌러야 저장할 곳을 고르는 창이 열린다
function row(key, file, n) {
  const said = h('p.said', { role: 'status' });
  const first = `${file.label} 받기 (${mega(file.size)})`;
  let ready; // 받아서 연 파일
  let busy = false;
  const go = button(n === 1 ? 'button.btn' : 'button.btn.line', first, async () => {
    if (busy) {
      return;
    }
    if (!ready) {
      busy = true;
      said.textContent = '받고 있습니다.';
      try {
        ready = new File([await load(key, n)], file.name, { type: XLSX });
      }
      catch ({ code }) {
        said.textContent = code === 'gone' ? '파일을 찾지 못했습니다. 이 화면을 새로 고쳐 주세요.' : '받다가 끊겼습니다. 인터넷이 되는지 보고 다시 눌러 주세요.';
        return;
      }
      finally {
        busy = false;
      }
      if (isIPhone() && canShare([ready])) {
        go.textContent = `${file.label} 저장하기`;
        said.textContent = '다 받았습니다. 한 번 더 누르고 파일에 저장을 고르세요.';
        return;
      }
    }
    const done = await save([ready]);
    said.textContent = {
      saved: `${file.name} 을 받았습니다. 다운로드 폴더에 있습니다.`,
      kept: '저장했습니다.',
      hold: '이 앱 안에서는 파일이 저장되지 않습니다. 위에 적은 대로 밖에서 열어 주세요.',
    }[done] ?? '';
  });
  return h('div', go, h('p', file.say), said);
}

// 카카오톡 같은 앱 안에서 열었을 때
function outside() {
  const way = wayOut();
  if (!way) {
    return '';
  }
  return h('div.outway',
    h('b', `${way.here} 안에서는 파일이 받아지지 않을 수 있습니다. `),
    way.to ? '아래 단추로 밖에서 여세요.' : `주소를 복사해 ${way.place}에서 여세요.`,
    way.to && h('a.btn.line', { href: way.to(location.origin + location.pathname) }, way.open),
    ...sender('button', '주소 복사하거나 보내기'));
}

function draw(key, { name, files, steps, changes }) {
  document.title = `${name} | too-liz`;
  tell(name,
    h('p.lead', '사 주셔서 고맙습니다. 파일은 컴퓨터의 엑셀에서 여세요.'),
    outside(),
    h('div.get',
      h('div.on-phone', ...sender('button.btn', '이 주소를 컴퓨터로 보내기'), h('p', '카카오톡에서 나에게 보내면 컴퓨터에서 열어 받을 수 있습니다.')),
      files.map((file, i) => row(key, file, i + 1)),
      hasPay({ files }) && h('div', h('a.btn.line', { href: `/phone/payroll#${key}` }, '휴대폰 급여대장 열기'), h('p', '휴대폰에서 급여를 계산하고 명세서를 보내는 도구입니다. 여기에서 열면 직원을 20명까지 적으실 수 있습니다.'))),
    h('p.tip', h('b', '이 주소를 즐겨찾기에 넣어 두세요. '), '고친 파일을 내면 여기에서 다시 받으실 수 있습니다. 주소에 열쇠가 들어 있으니 다른 사람에게는 보내지 마세요.'),
    h('h2', '처음 여실 때'),
    h('ol.steps', steps.map(step => h('li', h('span', step)))),
    h('h2', '고친 것'),
    h('ul.ticks', changes.map(([day, text]) => h('li', h('b', `${day} `), text))),
    h('h2', '잘 안 되면'),
    h('p', '열리지 않거나 적은 것과 다르면 메일로 알려 주세요. 쓰시다 막힌 곳이나 써 보신 말씀도 반갑게 받습니다. ', mail(`${name}에 대해`), hasPay({ files }) ? ' 직원의 이름과 계좌는 지우고 보내 주세요.' : ' 알리고 싶지 않은 내용은 지우고 보내 주세요.'));
}

async function start() {
  const key = keyIn(location.pathname);
  if (!key) {
    tell('사신 파일 받기', '결제하신 뒤에 받으신 주소로 열어야 파일이 보입니다. 주소를 처음부터 끝까지 그대로 눌러 주세요.', h('p', '주소를 잃어버리셨으면 메일을 보내 주세요. ', mail('파일 받는 주소를 잃어버렸습니다')));
    return;
  }
  try {
    draw(key, await infoOf(key));
  }
  catch (error) {
    if (error.code === 'gone') {
      tell('파일을 찾지 못했습니다', '주소의 뒷부분이 잘렸거나 다릅니다. 받으신 주소를 처음부터 끝까지 그대로 눌러 주세요.', h('p', '그래도 안 되면 메일을 보내 주세요. ', mail('파일 받는 주소가 열리지 않습니다')));
      return;
    }
    tell('불러오지 못했습니다', '인터넷이 되는지 보고 다시 열어 주세요.', button('button.btn', '다시 열기', start));
  }
}

start();
