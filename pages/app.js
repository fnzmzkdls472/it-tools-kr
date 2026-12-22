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
    const run = function () {
      const digits = amount.value.replace(/\D/g, '').slice(0, 13);
      const n = Number(digits);
      const included = $('input[name=kind]:checked').value === 'in';
      const supply = included ? Math.round(n / 1.1) : n;
      const vat = included ? n - supply : Math.round(n / 10);
      // 가운데를 고치는 동안에는 쉼표를 다시 찍지 않는다. 찍으면 커서가 맨 뒤로 가서 다음 숫자가 엉뚱한 곳에 들어간다. 칸을 벗어날 때 맞춘다.
      if (document.activeElement !== amount || amount.selectionEnd === amount.value.length) {
        amount.value = digits ? won(n) : '';
      }
      $('#o-supply').textContent = `${won(supply)}원`;
      $('#o-vat').textContent = `${won(vat)}원`;
      $('#o-total').textContent = `${won(supply + vat)}원`;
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
      if (!/\d/.test(amount.value)) {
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
