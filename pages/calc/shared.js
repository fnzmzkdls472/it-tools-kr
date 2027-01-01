// 계산 쪽들이 같이 쓰는 칸과 단추. 가벼워야 해서 phone/core/ui.js 는 쓰지 않고, 금액 읽기와 날짜와 복사만 core 에서 가져온다
import { date, full, isDay, parts, weekday } from '../phone/core/day.js';
import { comma, read } from '../phone/core/money.js';
import { copy } from '../phone/core/send.js';

export const $ = id => document.getElementById(id);
export const won = n => `${comma(n)}원`;

// '4,800만 원보다', '1월 25일까지', '3분의 2를', '1.3%를', '126)에' 의 사이에서 줄이 갈라지지 않게 싼다. 꺾쇠 안의 주소는 건드리지 않는다
export const keepWords = html => html.replace(/<[^>]*>|\d+년 \d+월|\d+월 \d+일[가-힣]*|\d+분의 \d+[가-힣]*|[\d,]+만 [\d,]*원[가-힣]*|[\d.]+%[가-힣]*|[\d가-힣.]+\)[가-힣]+/g, x => (x.startsWith('<') ? x : `<span class="keep">${x}</span>`));

// 한국의 오늘. 휴대폰이 다른 나라 시간이어도 한국 날짜가 나온다. 한국은 늘 세계 표준시보다 9시간 빠르다
export const today = (now = Date.now()) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);

// 사람이 적은 금액. 빈칸은 0, 금액이 아니면 NaN. 다른 글자가 섞이면 짐작하지 않는다
// 숫자 사이의 빈칸('3 500000')과 만이나 천 없이 찍은 점('400.000')도 무슨 뜻인지 알 수 없어 읽지 않는다
export function readAmount(text) {
  const s = text.normalize('NFKC').trim().replace(/^[₩\\]/, '').replace(/정$/, '');
  const unsure = /\d\s+\d/.test(s) || (s.includes('.') && !/[십백천만억]/.test(s));
  const n = unsure ? Number.NaN : read(s) ?? 0;
  return Number.isInteger(n) && n >= 0 ? n : Number.NaN;
}

// 고르는 칸(날짜, 단추, 네모)을 화면에 계산해 둔 그대로 지킨다. moneyField 보다 먼저 만들고, 돌려주는 함수는 계산할 때마다 부른다
// 뒤로 가기로 다시 열면 금액은 예시로 돌아가는데, 전에 고른 것은 브라우저가 말없이 되살린다. 크롬은 pageshow 바로 앞, 사파리는 스크립트보다 먼저다
// 칸에 autocomplete="off" 를 적어 막지 않는다. 사파리는 그렇게 적은 칸을 다른 쪽에 잠깐 다녀와도 비워서, 남아 있는 금액과 어긋난다
export function keepChoices(inputs) {
  let seen = inputs.map(({ defaultValue: value = '', defaultChecked: checked }) => ({ value, checked })); // 목록에는 처음 값이 따로 없다. 첫 줄(빈 값)로 둔다
  const back = () => inputs.forEach((input, i) => Object.assign(input, seen[i]));
  back();
  window.addEventListener('pageshow', back);
  return () => {
    seen = inputs.map(({ value, checked }) => ({ value, checked }));
  };
}

// 날짜 칸을 누르고 적을 때의 움직임. 아래의 두 가지 날짜 칸이 같이 쓴다
function watchDay(input, change, old = false) {
  input.addEventListener('input', change);
  input.addEventListener('blur', () => { // 해를 두 자리(27)로 적으면 0027년이 된다. 2027년으로 읽는다. 옛 날을 적는 칸이면 98은 1998년이다
    if (/^00\d\d-/.test(input.value)) {
      input.value = `${old && input.value > '0050' ? 19 : 20}${input.value.slice(2)}`;
      change();
    }
  });
  input.addEventListener('click', () => { // 컴퓨터에서는 달력 그림을 눌러야만 달력이 열려서 대신 열어 준다
    if (matchMedia('(pointer: fine)').matches) {
      input.showPicker?.();
    }
  });
}

const isOld = text => /^19[5-9]\d-/.test(text) && date(...parts(text)) === text;

function showDay(input, shown, old = false) {
  const day = isDay(input.value) || (old && isOld(input.value)) ? input.value : '';
  shown.textContent = day ? `${full(day)} (${weekday(day)})` : '날짜 고르기';
  return day;
}

// 비어 있는 채로 시작하는 날짜 칸. 돌려주는 함수는 고른 날을 준다. 안 골랐거나 덜 적었으면 '' 이다
// old 를 주면 1950년부터 고를 수 있다. 입사일처럼 오래된 날을 적는 칸이다
export function emptyDay(input, shown, change, old = false) {
  watchDay(input, change, old);
  return () => showDay(input, shown, old);
}

// 날짜 칸. 브라우저마다 날짜를 다르게 보여 주어서, 우리말로 적고(shown) 그 위에 투명한 날짜 칸(input)을 둔다
// 손님이 고르기 전과 지운 뒤에는 한국의 오늘이다. 밤 12시를 넘겨 다시 보아도 그날로 맞는다
// 돌려주는 함수에는 손님이 적은 금액을 넣는다(없으면 0). { day: 고른 날(덜 적었으면 ''), moved: 그 금액을 적어 둔 사이에 날이 저절로 바뀌었는지 } 를 준다
export function dayField(input, shown, change) {
  let auto = ''; // 저절로 넣은 날. 칸에 든 것이 이 날이면 손님이 고르지 않은 것이다
  let left = 0; // 적어 둔 채로 날이 바뀐 금액. 날을 고르거나 금액을 새로 적으면 0 이다
  watchDay(input, () => {
    left = 0;
    change();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      change();
    }
  });
  return (amount) => {
    if (left !== amount) {
      left = 0;
    }
    // 컴퓨터에서 자판으로 고치면 잠깐 없는 날(2월 31일)이 되기도 한다. 지운 것이 아니니 마저 적게 둔다
    const empty = !input.value && !input.validity.badInput;
    if (empty || input.value === auto) {
      const now = today();
      if (now !== auto) {
        auto = now;
        left = amount; // 처음 열 때는 적은 금액이 없어서 0 이다
      }
      input.value = auto;
    }
    return { day: showDay(input, shown), moved: left > 0 };
  };
}

// 자판의 완료(엔터)를 누르면 자판을 내린다. 그래야 자판에 가린 것이 보인다
export function closeOnEnter(input) {
  input.addEventListener('keydown', ({ key }) => key === 'Enter' && input.blur());
}

// 금액 칸. 처음 적혀 있는 금액은 예시다. 누르면 비우고, 아무것도 적지 않고 나가면 되돌린다(첫 화면의 부가세 칸과 같다)
// 빈칸으로 시작하는 칸도 있다. 그 칸에는 0 을 적을 수 있다
// 예시는 칸의 처음 값(defaultValue)이다. 쪽에서 바꿀 수도 있다(최저시급이 다른 해로 넘어갈 때)
// say 는 칸 아래의 한 줄이다. 못 읽었으면 그렇다고 알리고, 글자로 적었으면 얼마로 읽었는지 보여 준다. 늘 다르게 보여 주려면 tell 에 적는다
// 돌려주는 함수는 { amount: 적은 금액이나 예시, own: 손님이 적은 금액인지, bad: 못 쓰는 금액인지 } 를 준다
export function moneyField(input, say, limit, change, tell = (n, letters) => letters ? `${won(n)}으로 읽었습니다.` : '') {
  let typed = false;

  input.addEventListener('focus', () => {
    if (!typed) {
      input.value = '';
      return;
    }
    setTimeout(() => { // 적은 금액이 있으면 통째로 골라 둔다. 바로 적으면 새 금액이 된다
      if (document.activeElement === input) {
        input.setSelectionRange(0, input.value.length);
      }
    });
  });
  input.addEventListener('input', (event) => {
    typed = true;
    const n = readAmount(input.value);
    if (event.isComposing && Number.isNaN(n)) {
      return; // 한글을 한 글자씩 만드는 동안에는 아직 틀렸다고 하지 않는다
    }
    // 맨 뒤에 숫자를 이어 적을 때만 쉼표를 찍는다. 가운데를 고칠 때 찍으면 커서가 맨 뒤로 간다
    if (/^[\d,]+$/.test(input.value) && input.selectionEnd === input.value.length && n < 1e15) {
      input.value = comma(n);
    }
    change();
  });
  input.addEventListener('compositionend', change);
  // 답은 적는 동안 이미 나와 있으니 나갈 때 다시 그리지 않는다. 칸 아래의 한 줄이 사라지면 누르려던 단추가 비켜난다
  input.addEventListener('blur', () => {
    const n = readAmount(input.value);
    const zero = n === 0 && !input.defaultValue && input.value.trim() !== '';
    if (zero || (n > 0 && n < limit)) {
      input.value = comma(n);
    }
    else if (n === 0) {
      typed = false;
      input.value = input.defaultValue;
    }
  });
  closeOnEnter(input);
  window.addEventListener('pageshow', () => { // 뒤로 가기로 돌아오면 브라우저가 전에 적은 것을 되살려 두기도 한다
    typed = typed || input.value !== input.defaultValue;
    change();
  });

  return () => {
    const n = typed ? readAmount(input.value) : 0;
    const bad = !(n < limit);
    const letters = n > 0 && /[^\d,]/.test(input.value);
    const example = input.defaultValue;
    say.textContent = Number.isNaN(n)
      ? '금액만 적어 주세요. 예: 500,000'
      : bad ? `${limit < 1e8 ? `${limit / 1e4}만` : `${limit / 1e8}억`} 원보다 적은 금액을 적어 주세요.` : tell(n, letters);
    say.classList.toggle('bad', bad);
    return { amount: n || readAmount(example), own: !bad && (n > 0 || (!example && input.value.trim() !== '')), bad };
  };
}

const whole = text => readAmount(text.replace(/\s*(?:회|번|일|달|개월)\s*$/, ''));

// 반차(0.5)나 하루 7.5시간처럼 소수점이 있는 수. 셋째 자리까지 읽는다. countField 의 kind 로 준다
export function decimal(text) {
  const s = text.normalize('NFKC').trim().replace(/\s*(?:일|시간)$/, '');
  return s === '' ? 0 : /^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(s) ? Number(s) : Number.NaN;
}

// 250만 원을 만 원 단위로 250이라고 적는 분이 많다. 읽은 금액은 그대로 두고, 월급이나 매출로는 너무 적다고 알린다
// moneyField 를 읽은 바로 뒤에 부른다. 셈을 보여 주면 안 될 만큼 적으면 true
export function tooSmall({ amount, own }, say, example) {
  const small = own && amount > 0 && amount < 1e4;
  if (small) {
    say.textContent = `원으로 적어 주세요. ${comma(example / 1e4)}만 원이면 ${comma(example)}입니다.`;
  }
  return small;
}

// 손님이 자기 금액을 적으면, 아직 적지 않은 칸의 예시를 비운다. 그래야 보이는 숫자와 셈이 같다. 적은 것을 지우면 예시가 돌아온다
// 돌려주는 함수에는 손님 것인지와, 칸마다 손님이 적었거나 적는 중인지를 넣는다
export function examplesOf(inputs) {
  const first = inputs.map(input => input.defaultValue);
  return (own, touched) => inputs.forEach((input, i) => {
    const text = own ? '' : first[i];
    if (!touched[i] && input.defaultValue !== text) {
      input.defaultValue = text;
      input.value = text;
      input.placeholder = own ? '0' : '';
    }
  });
}

// 8.001 미만은 8까지, 32 미만은 31까지다. 소수점을 적는 칸의 30 미만은 29.9도 되니 그대로 말한다
function tooMany(most, kind) {
  return kind === whole || most % 1
    ? `${comma(Math.ceil(most) - 1)}까지만 적을 수 있습니다.`
    : `${comma(most)}보다 작은 수를 적어 주세요.`;
}

// 횟수나 날수를 적는 칸. 빈칸으로 시작한다. '30회'처럼 단위를 붙여 적어도 읽는다
// 돌려주는 함수는 { n: 적은 수(빈칸이면 0), own: 적었는지, bad: 못 쓰는 수인지 } 를 준다
export function countField(input, say, most, change, kind = whole) {
  const read = () => kind(input.value);
  input.addEventListener('input', (event) => {
    if (!event.isComposing) {
      change();
    }
  });
  input.addEventListener('compositionend', change);
  input.addEventListener('blur', () => {
    const n = read();
    if (input.value.trim() && n < most) {
      input.value = comma(n);
    }
  });
  closeOnEnter(input);
  window.addEventListener('pageshow', change);
  return () => {
    const n = read();
    const bad = !(n < most);
    say.textContent = Number.isNaN(n) ? `숫자만 적어 주세요. 예: ${kind === whole ? 30 : 3.5}` : bad ? tooMany(most, kind) : '';
    say.classList.toggle('bad', bad);
    return { n: bad ? 0 : n, own: !bad && input.value.trim() !== '', bad };
  };
}

// 접어 둔 칸. 뒤로 가기로 돌아왔을 때 브라우저가 되살린 것이 그 안에 들어 있으면 펴서 보여 준다
export function openFilled(details) {
  window.addEventListener('pageshow', () => {
    details.open ||= [...details.querySelectorAll('input:not([type=checkbox])')].some(input => input.value); // 네모 칸은 고르지 않아도 값이 있다
  });
}

// 글을 보내는 단추와 복사하는 단추. 공유창이 있는 휴대폰에서는 보내기를 앞세우고, 없으면 복사만 둔다
// 돌려주는 함수는 글이 바뀌었을 때 부른다. 앞에 한 말과, 손으로 복사하라고 보여 준 옛 글을 치운다
export function letterButtons({ sendButton, copyButton, said, area }, letter) {
  const put = async () => {
    said.textContent = await copy(letter(), area)
      ? '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.'
      : '여기서는 저절로 복사되지 않습니다. 아래 글을 길게 눌러 모두 고른 다음 복사하세요.';
  };
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    sendButton.hidden = false;
    copyButton.classList.add('line');
  }
  copyButton.addEventListener('click', put);
  let opened = 0; // 보내기를 마지막으로 누른 때
  sendButton.addEventListener('click', async () => {
    const twice = Date.now() - opened < 1500;
    opened = Date.now();
    try {
      await navigator.share({ text: letter() });
    }
    catch (error) {
      // 그냥 닫았거나, 방금 두 번 눌러 공유창이 이미 열려 있으면 할 일이 없다. 나머지는 공유창이 안 되는 곳이다
      if (error.name !== 'AbortError' && !(error.name === 'InvalidStateError' && twice)) {
        await put();
      }
    }
  });
  return () => {
    said.textContent = '';
    area.hidden = true;
  };
}
