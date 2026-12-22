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

    const draw = function (index) {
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
    // 뒤로 가기로 돌아오면 브라우저가 전에 고른 거래처를 되살려 둔다
    const chosen = $('input[name=cust]:checked');
    if (chosen && chosen.value !== '0') {
      draw(Number(chosen.value));
    }
  }

  // 부가세 계산. 부가가치세 계산기(/korean-vat-calculator)와 같은 규칙으로 반올림한다
  const amount = $('#amount');
  if (amount) {
    const run = function () {
      const digits = amount.value.replace(/\D/g, '').slice(0, 13);
      const n = Number(digits);
      const included = $('input[name=kind]:checked').value === 'in';
      const supply = included ? Math.round(n / 1.1) : n;
      const vat = included ? n - supply : Math.round(n / 10);
      amount.value = digits ? won(n) : '';
      $('#o-supply').textContent = `${won(supply)}원`;
      $('#o-vat').textContent = `${won(vat)}원`;
      $('#o-total').textContent = `${won(supply + vat)}원`;
    };
    amount.addEventListener('input', run);
    each('input[name=kind]', input => input.addEventListener('change', run));
    run();
  }

  // 컴퓨터로 보내기: 휴대폰에서는 공유 창을 열고, 없으면 주소를 복사한다
  each('[data-share]', (button) => {
    button.addEventListener('click', () => {
      const url = location.origin + location.pathname;
      if (navigator.share) {
        navigator.share({ title: document.title, url }).catch(() => {});
      }
      else if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(
          () => {
            button.textContent = '주소를 복사했습니다';
          },
          () => {
            button.textContent = url;
          },
        );
      }
      else {
        button.textContent = url;
      }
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
