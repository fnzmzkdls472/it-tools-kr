(function () {
  function won(n) {
    return Math.round(n).toLocaleString('ko-KR');
  }
  function $(selector, root) {
    return (root || document).querySelector(selector);
  }
  function each(selector, run) {
    document.querySelectorAll(selector).forEach(run);
  }

  // 눌러 보는 거래명세서
  const data = $('#demo-data');
  if (data) {
    const demo = JSON.parse(data.textContent);
    const sheet = $('#sheet');
    const body = $('tbody', sheet);

    const addCell = function (row, text, cls) {
      const cell = document.createElement('td');
      cell.textContent = text;
      if (cls) {
        cell.className = cls;
      }
      row.appendChild(cell);
      return cell;
    };

    let shown = 0;
    const draw = function (index) {
      shown = index;
      const customer = demo.customers[index];
      const rest = customer.lines.length - demo.show;
      $('[data-f=name]', sheet).textContent = `${customer.name} 귀하`;
      body.textContent = '';
      customer.lines.slice(0, demo.show).forEach((line) => {
        const row = document.createElement('tr');
        addCell(row, line.d, 'num');
        addCell(row, line.i);
        addCell(row, won(line.q), 'r');
        addCell(row, won(line.p), 'r wide');
        addCell(row, won(line.s), 'r');
        addCell(row, won(line.t), 'r wide');
        body.appendChild(row);
      });
      const last = document.createElement('tr');
      last.className = 'more';
      addCell(last, rest > 0 ? `그 밖에 ${rest}줄이 더 있습니다` : '여기까지입니다').colSpan = 6;
      body.appendChild(last);
      ['supply', 'tax', 'total', 'before', 'paid', 'due'].forEach((key) => {
        $(`[data-f=${key}]`, sheet).textContent = `${won(customer[key])}원`;
      });
      // 움직임을 처음부터 다시 보이려면 클래스를 뗀 상태가 한 번 그려져야 한다
      sheet.classList.remove('print');
      sheet.getBoundingClientRect();
      sheet.classList.add('print');
    };

    each('input[name=cust]', (input) => {
      input.addEventListener('change', () => draw(Number(input.value)));
    });
    // 뒤로 가기로 돌아오면 브라우저가 전에 고른 거래처를 되살려 둔다. 되살리는 때가 브라우저마다 달라 다 뜬 뒤에 맞춘다.
    window.addEventListener('pageshow', () => {
      const index = Number($('input[name=cust]:checked').value);
      if (index !== shown) {
        draw(index);
      }
    });
  }

  // 부가세 계산. 부가가치세 계산기(/korean-vat-calculator)와 같은 규칙으로 반올림한다
  const amount = $('#amount');
  if (amount) {
    const example = amount.value;
    let typed = false; // 손님이 자기 금액을 적었는지
    // "110만", "1억 2,000만", "3만 5천", "이백만원"처럼 적어도 읽는다. 계산기 쪽의 parseAmount 와 같은 규칙이다. 하나를 고치면 둘 다 고친다
    const part = function (text) {
      const m = text.match(/^(?:([\d.]*)천)?(?:([\d.]*)백)?(?:([\d.]*)십)?([\d.]+)?$/);
      const count = v => v === undefined ? 0 : Number(v || 1);
      return m ? count(m[1]) * 1000 + count(m[2]) * 100 + count(m[3]) * 10 + Number(m[4] || 0) : Number.NaN;
    };
    const read = function (raw) {
      // 전각 숫자("５０만")는 보통 숫자로 바꾸고, "400.000"의 점은 쉼표로 본다. 원에는 소수가 없다
      const text = raw.normalize('NFKC').replace(/^\s*\d{1,3}(?:\.\d{3})+\s*원?\s*$/, all => all.replace(/\./g, ''));
      // 다른 수가 섞이면("1월 50만원") 어느 것이 금액인지 알 수 없어 읽지 않는다
      if (/\d(?:(?![억만천백십원정])[\uAC00-\uD7A3%/:]|\s*[^\d.,억만천백십원\s][^]*\d)/.test(text)) {
        return 0;
      }
      const m = text
        .replace(/([억만천백십]\s*)?([일이삼사오육칠팔구])(?=\s*(?:([억만천백십원])|$))/g, (all, before = '', digit, after) => before || after ? `${before}${'일이삼사오육칠팔구'.indexOf(digit) + 1}` : all)
        .replace(/[^0-9.억만천백십원-]/g, '')
        .replace(/^원+|[.-]+$/g, '')
        .replace(/억(?!\d{5})(?:([\d.천백십]+)|([\d.천백십]*[천백십])원)$/, '억$1$2만')
        .match(/^(?:([^억만원]*)억)?(?:([^억만원]*)만(?!\d{5}))?([^억만원]*)원?$/);
      const count = v => v === undefined ? 0 : part(v || '1');
      return m ? Math.min(Math.round(count(m[1]) * 1e8 + count(m[2]) * 1e4 + part(m[3])) || 0, 9999999999999) : 0;
    };
    const run = function () {
      const n = read(amount.value);
      const included = $('input[name=kind]:checked').value === 'in';
      const supply = included ? Math.round(n / 1.1) : n;
      const vat = included ? n - supply : Math.round(n / 10);
      // 가운데를 고치는 동안에는 쉼표를 다시 찍지 않는다. 찍으면 커서가 맨 뒤로 가서 다음 숫자가 엉뚱한 곳에 들어간다. 칸을 벗어날 때 맞춘다.
      // 숫자와 쉼표 말고 다른 글자("만", "천", 점)를 적는 동안에도 그대로 둔다.
      // 못 읽은 글은 지우지 않는다. 손님이 보고 고칠 수 있게 남긴다
      const odd = !n && /[1-9]/.test(amount.value) && /[^\d,\s]/.test(amount.value);
      if (!odd && (document.activeElement !== amount || (/^[\d,]+$/.test(amount.value) && amount.selectionEnd === amount.value.length))) {
        amount.value = n || /\d/.test(amount.value) ? won(n) : '';
      }
      $('#o-supply').textContent = odd ? '금액만 적어 주세요' : `${won(supply)}원`;
      $('#o-vat').textContent = odd ? '-' : `${won(vat)}원`;
      $('#o-total').textContent = odd ? '-' : `${won(supply + vat)}원`;
    };
    amount.addEventListener('input', () => {
      typed = true;
      run();
    });
    // 처음 적혀 있는 금액은 예시다. 누르면 비우고, 아무것도 적지 않고 나가면 되돌린다.
    // 이미 적은 금액이 있으면 통째로 골라 둔다. 바로 적으면 새 금액이 되고, 한 번 더 누르면 가운데를 고칠 수 있다.
    amount.addEventListener('focus', () => {
      if (!typed) {
        amount.value = '';
        return;
      }
      setTimeout(() => {
        if (document.activeElement === amount) {
          amount.setSelectionRange(0, amount.value.length);
        }
      });
    });
    amount.addEventListener('blur', () => {
      if (!read(amount.value) && !/\d/.test(amount.value)) {
        typed = false;
        amount.value = example;
      }
      run();
    });
    each('input[name=kind]', input => input.addEventListener('change', run));
    window.addEventListener('pageshow', () => {
      typed = typed || amount.value !== example;
      run();
    });
  }

  // 컴퓨터로 보내기: 휴대폰에서는 공유 창을 열고, 안 되면 주소를 복사하고, 그것도 안 되면 주소를 보여 준다
  each('[data-share]', (button) => {
    const url = location.origin + location.pathname;
    const show = function () {
      button.textContent = url;
      if (button.nextElementSibling) {
        button.nextElementSibling.textContent = '위 주소를 컴퓨터에서 여세요.';
      }
    };
    const copy = function () {
      if (!navigator.clipboard) {
        show();
        return;
      }
      navigator.clipboard.writeText(url).then(() => {
        button.textContent = '주소를 복사했습니다';
      }, show);
    };
    button.addEventListener('click', () => {
      if (!navigator.share) {
        copy();
        return;
      }
      navigator.share({ title: document.title, url }).catch((error) => {
        if (error.name !== 'AbortError') {
          copy();
        }
      });
    });
  });

  // 안내 글의 문구 복사. 막혀 있으면 글을 골라 두고, 그것도 안 되면 길게 눌러 복사하라고 알린다
  each('[data-copy]', (button) => {
    const words = $('p', button.closest('li'));
    const name = button.textContent;
    const say = function (text) {
      button.textContent = text;
      setTimeout(() => {
        button.textContent = name;
      }, 2500);
    };
    const pick = function () {
      const range = document.createRange();
      range.selectNodeContents(words);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      say(document.execCommand('copy') ? '복사했습니다' : '글을 길게 눌러 복사하세요');
    };
    button.addEventListener('click', () => {
      if (!navigator.clipboard) {
        pick();
        return;
      }
      navigator.clipboard.writeText(words.innerText.replace(/\u00A0/g, ' ')).then(() => say('복사했습니다'), pick);
    });
  });

  // 카카오톡 안에서 열면 파일이 받아지지 않는 일이 있어, 다른 브라우저로 여는 단추를 보인다
  if (/KAKAOTALK/i.test(navigator.userAgent)) {
    each('.kakao', (notice) => {
      notice.style.display = 'block';
      const link = $('a', notice);
      if (link) {
        link.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}`;
      }
    });
  }
})();
