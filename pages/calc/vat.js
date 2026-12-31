// 부가세 어림 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { full, weekday } from '../phone/core/day.js';
import { $, keepChoices, keepWords, letterButtons, moneyField, today, won } from './shared.js';
import { CARD_MOST, JOBS, LIMIT, TERM, about, cut, general, generalBoxes, said, simple, simpleBoxes } from './vat-calc.js';

const kinds = [$('general'), $('simple')];
const lists = [$('s-job'), $('s-opened')];
const keep = keepChoices([...kinds, ...lists]);
const money = id => moneyField($(id), $(`${id}-say`), LIMIT, run, n => (n >= 1e4 ? said(n) : ''));
const fields = {
  general: { sales: money('g-sales'), card: money('g-card'), cost: money('g-cost'), notice: money('g-notice'), food: money('g-food') },
  simple: { sales: money('s-sales'), card: money('s-card'), cost: money('s-cost'), paid: money('s-paid') },
};
const split = { invoice: money('g-invoice'), paper: money('g-paper') }; // 신고서의 칸을 나눌 때만 쓴다. 낼 돈은 바뀌지 않는다
const clear = letterButtons({ sendButton: $('send'), copyButton: $('copy'), said: $('said'), area: $('by-hand') }, () => $('letter').textContent);

const FILE = 'https://too-liz.com/calc/vat';
const until = `${full(TERM.due)} (${weekday(TERM.due)})`;

// 큰 글씨와 그 아래의 말. [이름, 금액, 말들]. 빈 말은 뺀다
function answer(sum, n, isSimple) {
  const due = cut(sum.due);
  const file = '그래도 신고는 하셔야 합니다.';
  if (sum.tax < 0) {
    return ['돌려받을 수 있는 돈', about(-due), [
      '산 것에 든 부가세가 더 많습니다. 금액은 신고한 뒤에 정해집니다.',
      n.cost > n.sales && '산 것이 매출보다 많습니다. 0을 빠뜨리지 않았는지 한 번 더 보세요.',
      '7월 뒤에 부가세를 이미 돌려받으셨으면 이 금액은 맞지 않습니다.',
    ]];
  }
  if (sum.free) {
    return ['이번에 낼 부가세', '0원', [
      `<b>낼 돈이 없습니다.</b> ${n.opened ? `1년 치로 늘린 매출 ${won(sum.year)}이` : '1년 매출이'} 4,800만 원보다 적기 때문입니다. ${file}`,
      !n.opened && `${TERM.year}년에 문을 여셨거나 7월에 간이과세자로 바뀌셨으면 바로 위에서 그 달을 골라 주세요. 낼 돈이 나올 수 있습니다.`,
      n.paid > 0 && '7월에 내신 돈은 어떻게 되는지 신고할 때 확인하세요.',
    ]];
  }
  if (due < 0) {
    return ['이번에 낼 부가세', '0원', [
      `<b>더 낼 돈이 없습니다.</b> ${isSimple ? '7월에 나온 부가세가' : '예정고지서 금액이'} 이번 세금보다 ${about(-due)} 많습니다. 돌려받을 돈이 있는지는 신고할 때 나옵니다. ${file}`,
    ]];
  }
  if (!due) {
    return ['이번에 낼 부가세', '0원', [`<b>낼 돈이 없습니다.</b> ${file}`]];
  }
  const each = Math.round((sum.due + sum.notice) / n.sales * 1e6);
  return ['이번에 낼 부가세', about(due), [each >= 1000 && `매출 100만 원마다 ${about(each)}꼴입니다.`]];
}

// 신고서에 적을 칸. 나누어 적은 금액이 맞지 않으면 칸 대신 까닭을 보여 준다
function form(n, sum, isSimple) {
  $('split').hidden = isSimple;
  const got = isSimple ? [] : Object.entries(split).map(([name, read]) => [name, read()]);
  const extra = Object.fromEntries(got.map(([name, { amount }]) => [name, amount]));
  const wrong = got.some(([, { bad }]) => bad)
    ? '금액을 다시 적어 주세요.'
    : extra.invoice + n.card > n.sales
      ? '세금계산서를 끊은 것과 카드로 받은 것을 더하면 매출보다 많습니다. 세금계산서를 끊고 카드로 받은 것은 세금계산서 쪽에만 넣어 보세요.'
      : extra.paper > n.cost ? '카드로 산 것이 산 것 모두보다 많습니다. 두 칸을 다시 보세요.' : '';
  $('boxes-wrong').textContent = wrong;
  $('boxes-wrong').hidden = !wrong;
  $('boxes').hidden = Boolean(wrong);
  const rows = wrong ? [] : isSimple ? simpleBoxes(n, sum) : generalBoxes({ ...n, ...extra }, sum);
  $('boxes').innerHTML = rows.map(([no, name, amount, tax]) => `<dt><span><b class="keep">(${no})</b> ${name}</span></dt><dd>${[amount !== null && `금액 ${won(amount)}`, tax !== null && `세액 ${won(tax)}`].filter(Boolean).join('<br>')}</dd>`).join('');
  $('boxes-help').innerHTML = [
    isSimple && sum.free && '낼 돈이 없는 가게도 매출은 적어서 신고합니다.',
    isSimple && '3쪽의 명세에는 매출을 세금계산서, 카드와 현금영수증, 그 밖으로 나누어 적습니다.',
    !isSimple && !n.card && '카드나 현금영수증으로 받은 것이 있으면 그만큼은 (4)가 아니라 (3)에 적습니다.',
    !isSimple && n.cost > 0 && '냉장고나 공사비처럼 오래 쓰는 것은 일반매입이 아니라 고정자산매입입니다. 세금계산서는 (12), 카드는 (45)에 나누어 적으세요.',
    !isSimple && extra.paper > 0 && '카드로 산 것은 신용카드매출전표등 수령명세서도 함께 냅니다.',
    n.food > 0 && '식재료는 의제매입세액 공제신고서도 함께 냅니다.',
    !isSimple && '끝수 때문에 몇 원은 다를 수 있습니다.',
  ].filter(Boolean).map(line => `<p>${keepWords(line)}</p>`).join('');
}

function run() {
  const kind = kinds.find(x => x.checked)?.id;
  const isSimple = kind === 'simple';
  const job = JOBS.find(({ rate }) => rate === Number($('s-job').value));
  $('kind-help').hidden = Boolean(kind);
  $('general-ask').hidden = kind !== 'general';
  $('simple-ask').hidden = !isSimple;
  const late = today() > TERM.due;
  $('late').hidden = !late;
  $('when').hidden = $('file').hidden = late;
  $('s-job-say').innerHTML = job ? keepWords(`${job.all}. 비율은 ${job.rate}%입니다.`) : '';

  const got = Object.entries(fields[kind] ?? {}).map(([name, read]) => [name, read()]);
  const n = Object.fromEntries(got.map(([name, { amount }]) => [name, amount]));
  n.opened = Number($('s-opened').value);
  const bad = got.some(([, x]) => x.bad);
  const wait = !kind
    ? '위에서 어느 쪽인지 고르면 적을 칸이 나옵니다.'
    : bad
      ? '금액을 다시 적어 주세요.'
      : isSimple && !job
        ? '하시는 일을 골라 주세요.'
        : !got[0][1].own
            ? '매출을 적으면 낼 돈이 여기에 나옵니다.'
            : n.card > n.sales ? '카드와 현금영수증이 매출보다 많습니다. 두 칸을 다시 보세요.' : '';
  $('wait').textContent = wait;
  $('wait').hidden = !wait;
  $('out').hidden = $('mine').hidden = Boolean(wait);
  $('example').hidden = !wait;
  keep();
  if (wait) {
    return;
  }

  const sum = isSimple ? simple({ ...n, rate: job.rate }) : general(n);
  const [name, big, words] = answer(sum, n, isSimple);
  $('l-top').textContent = name;
  $('o-top').textContent = big;
  $('why').innerHTML = [
    ...words,
    sum.foodCut && '식재료가 매출에 견주어 많아 한도까지만 넣었습니다.',
    sum.cardCut && sum.tax >= 0 && (sum.card < CARD_MOST ? '카드 몫은 이번 세금까지만 뺍니다.' : '카드 몫은 한 해 1,000만 원까지만 뺍니다.'),
    !isSimple && n.card > 3e8 && '상반기까지 더한 카드 매출이 약 7억 6,900만 원을 넘으면 낼 돈이 이보다 많습니다.',
    isSimple && n.opened === 7 && '7월에 일반과세자에서 바뀌셨으면 그때 가지고 있던 물건 때문에 낼 돈이 더 있을 수 있습니다.',
    isSimple && job.rate === 40 && '보증금을 받고 부동산을 빌려주시면 낼 돈이 이보다 많습니다.',
  ].filter(Boolean).map(line => `<p>${keepWords(line)}</p>`).join('');
  $('why').hidden = !$('why').innerHTML;

  // 0원인 줄은 보이지 않는다. 답이 돌려받을 돈이면 맨 아래 줄은 0보다 작다
  const lines = sum.free
    ? []
    : [
        [isSimple ? `매출의 ${job.rate / 10}%` : '매출에 든 부가세', sum.out],
        [isSimple ? '산 것의 0.5%' : '산 것에 든 부가세', -sum.paid],
        ['식재료 몫', -(sum.meal ?? 0)],
        ['카드와 현금영수증 몫', -sum.card],
        [isSimple ? '7월에 나온 부가세' : `${TERM.notice}에 온 예정고지서`, -sum.notice],
      ].filter(([, amount], i) => !i || amount);
  $('lines').innerHTML = lines.map(([label, amount]) => `<dt>${label}</dt><dd>${won(amount)}</dd>`).join('')
    + (lines.length > 1 ? `<dt><b>${cut(sum.due) < 0 ? '남는 돈' : '어림한 금액'}</b></dt><dd>${won(Math.abs(cut(sum.due)))}</dd>` : '');
  $('lines').hidden = !lines.length;

  form({ ...n, rate: job?.rate }, sum, isSimple);

  const letter = [
    `${name} (어림): ${big}`,
    sum.tax >= 0 && !late && `${until}까지 신고하고 냅니다.`,
    '',
    isSimple ? `간이과세자, ${job.name}` : `일반과세자, ${TERM.half}`,
    ...[['매출', n.sales], ['카드와 현금영수증', n.card], ['부가세를 내고 산 것', n.cost], ['부가세 없이 산 식재료', n.food], [`${TERM.notice}에 온 예정고지서`, n.notice], ['7월에 나온 부가세', n.paid]]
      .filter(([label, amount]) => amount || label === '매출').map(([label, amount]) => `${label}: ${won(amount)}`),
    '',
    '실제 신고 금액과 다를 수 있습니다.',
    FILE,
  ].filter(line => line !== false).join('\n');
  if (letter !== $('letter').textContent) {
    $('letter').textContent = letter;
    clear();
  }
}

for (const input of [...kinds, ...lists]) {
  input.addEventListener('change', run);
}
// 4,800만 원이 안 되는 간이과세자는 문을 연 달에 따라 답이 달라진다. 매출을 다 적었을 때 그 칸을 펼쳐 둔다
$('s-sales').addEventListener('blur', () => {
  $('s-more').open ||= $('out').hidden === false && $('o-top').textContent === '0원' && !$('s-opened').value;
});
document.addEventListener('visibilitychange', () => !document.hidden && run());
run();
