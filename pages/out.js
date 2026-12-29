/* global wayOut */
// 스레드나 카카오톡 같은 앱 안에서 연 창에서는 파일 단추를 눌러도 말없이 받아지지 않는다. 그래서 휴대폰의 브라우저로 내보내 거기서 받게 한다
// 파일을 받는 쪽에 inapp.js 와 함께 들어간다(lib.mjs 의 OUT). /forms 의 양식 카드(data-paper)는 제 화면에서 따로 한다
const files = Array.from(document.querySelectorAll('a[href^="/s/files/"]:not([data-paper])'));
const way = wayOut();
const here = location.origin + location.pathname;
const asked = /[?&]get=(\d+)/.exec(location.search); // 앱 안에서 누른 파일이 몇 번째인지
const make = function (tag, text, cls) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (cls) {
    el.className = cls;
  }
  return el;
};

// 파일 단추 아래에 한 줄 적는다
const tell = function (link, kids) {
  const box = make('div', '', 'outway');
  kids.forEach(kid => box.appendChild(kid));
  const get = link.closest('.get'); // 엑셀 쪽의 파일 단추 둘을 담은 자리
  const after = get ? Array.from(get.querySelectorAll('a.btn')).pop() : link.closest('.slips, .paper, .papers, p, li');
  (after || link).insertAdjacentElement('afterend', box);
};

const copyButton = function (text) {
  const button = make('button', text);
  button.type = 'button';
  const done = function () {
    button.textContent = `주소를 복사했습니다. ${/Android/.test(navigator.userAgent) ? '크롬이나 삼성 인터넷을' : '사파리를'} 열고 주소 칸에 붙여 넣으세요.`;
  };
  // 새 방법이 막힌 앱에서는 옛 방법으로 하고, 그것도 안 되면 주소를 보여 주어 길게 눌러 복사하게 한다
  const old = function () {
    const area = make('textarea', here);
    area.readOnly = true;
    area.rows = 2;
    button.insertAdjacentElement('afterend', area);
    area.select();
    area.setSelectionRange(0, here.length);
    if (document.execCommand('copy')) {
      area.remove();
      done();
    }
    else {
      button.textContent = '아래 주소를 길게 눌러 복사하세요.';
    }
  };
  button.addEventListener('click', () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(here).then(done, old);
    }
    else {
      old();
    }
  });
  return button;
};

if (files.length && way) {
  // 엑셀은 이 쪽을 밖에서 열고 거기서 받는다. 그래야 파일 이름이 한글로 남는다. 바로 보이는 PDF 는 그 주소를 연다
  const open = /Android/.test(navigator.userAgent) ? '크롬이나 삼성 인터넷' : '사파리';
  if (way.sure) {
    files.forEach((link, i) => {
      link.href = way.to(link.hasAttribute('download') ? `${here}?get=${i + 1}` : link.href);
      link.removeAttribute('download');
    });
  }
  const chrome = !way.sure && way.to && make('a', way.open, 'btn line');
  if (chrome) {
    chrome.href = way.to(here);
  }
  tell(files[0], [
    make('b', `${way.here} 안에서는 파일이 받아지지 않을 수 있습니다. `),
    make('span', way.sure ? `그래서 누르면 ${open} 같은 브라우저가 열리고, 거기서 받을 수 있습니다.` : `그러면 ${way.place}에서 여세요.`),
    ...(chrome ? [chrome] : []),
    copyButton(way.to ? '열리지 않으면 주소 복사하기' : '주소 복사하기'),
  ]);
}
else if (asked && files[asked[1] - 1]) {
  // 앱 밖으로 나왔으니 아까 누른 파일을 이어서 받는다. 주소의 표시는 지워서, 이 창을 다시 열 때 또 받지 않게 한다
  const link = files[asked[1] - 1];
  history.replaceState(history.state, '', location.pathname + location.hash);
  tell(link, [make('b', '이제 받아집니다. '), make('span', '저절로 받아지지 않으면 위 단추를 누르세요.')]);
  window.addEventListener('load', () => {
    link.scrollIntoView({ block: 'center' });
    link.click();
  });
}
