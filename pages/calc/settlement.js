// 직원 연말정산 계산 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { moveDay } from '../phone/core/day.js';
import { won } from '../wage/words.js';
import { $, countField, dayField, keepWords, letterButtons, moneyField, openFilled, today } from './shared.js';
import { differ, monthly, tens, yearTax } from './settle-calc.js';
import { does, letterOf, restOf, size, stepsOf } from './settle-words.js';

const PAGE = 'https://too-liz.com/calc/year-end-settlement';
const FROM = 2026; // 이 해부터 계산한다
const PART = 100000; // 2월에 더 뗄 소득세가 이보다 많으면 석 달에 나누어 뗄 수 있다(소득세법 제137조 제4항)

const last = dayField($('last'), $('last-text'), run); // 고르지 않으면 오늘이다
const many = countField($('many'), $('many-say'), 13, run);
const [family, kids] = ['family', 'kids'].map(id => countField($(id), $(`${id}-say`), 21, run));
const cells = Object.fromEntries([['month', 1e8], ['end', 1e8], ['tax', 1e8], ['local', 1e8], ['sum', 1e9], ['sum-tax', 1e8], ['sum-local', 1e8], ['pension', 1e8], ['dues', 1e8], ['old', 1e9], ['old-tax', 1e9], ['old-local', 1e8]]
  .map(([id, most]) => [id, moneyField($(id), $(`${id}-say`), most, run)]));
const clear = letterButtons({ sendButton: $('send'), copyButton: $('copy'), said: $('said'), area: $('by-hand') }, () => $('letter').textContent);

const small = text => (text ? `<small>${keepWords(text)}</small>` : '');
const pairs = list => list.map(([name, how, value]) => `<dt><span>${name}${small(how)}</span></dt><dd>${value}</dd>`).join('');
const table = list => list.map(([name, how, value, all]) => `<tr${all ? ' class="all"' : ''}><td>${name}${small(how)}</td><td>${value}</td></tr>`).join('');

// 자녀세액공제를 받는 자녀가 태어난 해. 2017년에 태어난 아이는 아동수당을 이어서 받아서, 13세가 되는 2030년부터 받는다
const born = year => `${year - 20}년부터 ${Math.max(2016, year - 13)}년까지`;

function run() {
  const [feb, same, filed] = ['february', 'same', 'filed'].map(id => $(id).checked);
  const now = today();
  const { day: to } = last(0);
  const year = feb ? Number(now.slice(0, 4)) - (now.slice(5, 7) < '10' ? 1 : 0) : Number(to.slice(0, 4)); // 10월부터는 다가오는 2월의 것으로 본다
  const until = feb ? 12 : Number(to.slice(5, 7));
  const when = `${year}년`;

  // ---- 칸을 보이고 감추기
  $('last-field').hidden = feb;
  $('about').hidden = !feb;
  $('about').textContent = `${when}에 준 급여를 ${year + 1}년 2월에 계산합니다.`;
  $('same-fields').hidden = !same;
  $('varied-fields').hidden = same;
  $('end-field').hidden = feb;
  $('filed-fields').hidden = !filed;
  $('many').placeholder = String(until);
  $('many-help').textContent = feb ? '적지 않으면 열두 달입니다.' : to ? `적지 않으면 1월부터 ${until}월까지 ${until === 1 ? '한 달' : `${until}달`}입니다.` : '';

  // ---- 적은 것 읽기. 보이지 않는 칸은 보지 않는다
  const read = Object.fromEntries(Object.entries(cells).map(([id, field]) => [id, field()]));
  const seen = id => !$(id).closest('[hidden]');
  const typed = id => (seen(id) && read[id].own ? read[id].amount : undefined);
  const [count, people, children] = [many(), family(), kids()];
  $('kids-box').hidden = !people.n;
  const child = seen('kids') ? children.n : 0;
  const over = child > people.n;
  if (over) {
    $('kids-say').textContent = '공제받을 가족 수보다 많습니다.';
    $('kids-say').classList.add('bad');
  }

  const months = count.own ? count.n : until;
  const end = typed('end');
  const pay = read.month.amount;
  const ready = same ? pay > 0 && months > 0 : read.sum.own;
  const each = !same || !ready ? { won: read.sum.amount, tax: 0, local: 0 } : monthly({ pay, many: months, last: until, end, year });
  const [ownTax, ownLocal] = same ? [typed('tax'), typed('local')] : [typed('sum-tax'), typed('sum-local')];
  const here = { tax: ownTax ?? each.tax, local: ownLocal ?? (ownTax === undefined ? each.local : tens(ownTax / 10)) };
  const old = { won: read.old.amount, tax: read['old-tax'].amount };
  old.local = read['old-local'].own ? read['old-local'].amount : Math.floor(old.tax / 10);
  const ours = { pension: typed('pension') ?? each.pension ?? 0, dues: typed('dues') ?? each.dues ?? 0 };

  const guess = (id, n) => ($(id).placeholder = same && ready && n !== undefined ? `월급대로면 ${won(n)}` : `예: ${{ 'tax': '213,600', 'local': '21,360', 'sum-local': '21,360', 'pension': '712,500', 'dues': '745,080' }[id]}`);
  guess('tax', each.tax);
  guess('local', here.local);
  guess('pension', each.pension);
  guess('dues', each.dues);
  if (!same && ownTax) {
    $('sum-local').placeholder = won(tens(ownTax / 10));
  }
  $('family-help').textContent = `${when}에 번 돈이 ${year < 2027 ? '100만 원(급여만 있으면 500만 원)' : '300만 원(급여만 있으면 750만 원)'}까지인 배우자, 20세까지의 자녀, 60세 이상인 부모님입니다. 본인은 빼세요.`;
  $('kids-help').textContent = `${born(year)} 태어난 자녀입니다.`;

  const early = !old.won && (old.tax > 0 || old.local > 0); // 앞 직장의 세금만 적고 급여는 아직 적지 않았다
  const bad = Object.keys(cells).some(id => seen(id) && read[id].bad) || (same && count.bad) || (filed && (people.bad || (seen('kids') && children.bad) || over)) || ['old', 'old-tax', 'old-local'].some(id => read[id].bad);
  const wait = !feb && !to
    ? '마지막으로 일한 날을 마저 골라 주세요.'
    : year < FROM
      ? `${FROM}년부터 일한 것을 계산합니다. 그 앞의 것은 홈택스에서 계산하세요.`
      : bad
        ? '숫자를 다시 적어 주세요.'
        : same
          ? !pay ? '월급을 적어 주세요.' : !months ? '몇 달치인지 다시 적어 주세요.' : ''
          : !read.sum.own
              ? '모두 더한 급여를 적어 주세요.'
              : ownTax === undefined ? '그동안 뗀 소득세를 적어 주세요. 떼지 않았으면 0을 적으세요.' : '';
  const stop = wait || (early ? '앞 직장의 급여도 적어 주세요.' : '');
  $('wait').textContent = stop;
  $('wait').hidden = !stop;
  $('out').hidden = $('mine').hidden = Boolean(stop);
  $('example').hidden = !stop;
  if (stop) {
    return;
  }

  // ---- 계산
  const paid = each.won + old.won;
  const taken = { tax: here.tax + old.tax, local: here.local + old.local };
  const reckon = (more) => {
    const all = yearTax(paid, more);
    const { tax, local } = differ(all.due, taken);
    return { year: all, tax, local, sum: tax + local };
  };
  const r = reckon(filed ? { family: people.n, kids: child, ...ours } : undefined);
  const { sum } = r;
  const { off, due } = r.year;
  const better = !filed && due > 0 && each.pension > 0 && reckon({ pension: each.pension, dues: each.dues }).sum; // 4대보험료만 적은 신고서를 내면
  const mixed = r.tax * r.local < 0; // 하나는 돌려주고 하나는 더 뗀다

  $('o-name').textContent = does(sum, '돌려줄 세금', '더 뗄 세금');
  $('o-sum').textContent = size(sum);
  for (const [id, name, n] of [['tax', '소득세', r.tax], ['local', '지방소득세', r.local]]) {
    $(`o-${id}-name`).textContent = `${mixed ? does(n, '돌려줄 ', '더 뗄 ') : ''}${name}`;
    $(`o-${id}`).textContent = size(n);
  }

  const into = feb ? '2월분 급여' : '마지막 급여';
  const guessed = same && ownTax === undefined && here.tax > 0; // 뗀 세금을 간이세액표에서 찾았다
  const part = same && !feb && end === undefined && !moveDay(to, 1).endsWith('-01'); // 달의 가운데에서 그만두었는데 마지막 달 급여를 적지 않았다
  const blank = (typed('pension') ?? typed('dues')) === undefined;
  $('why').innerHTML = [
    sum < 0 ? `${into}에 더해서 보내고, 가게가 낼 원천세에서 그만큼 뺍니다.` : sum > 0 ? `${into}에서 빼고, 원천세를 낼 때 함께 냅니다.` : '돌려주거나 더 뗄 세금이 없습니다. 연말정산을 한 것은 그래도 원천세 신고에 적습니다.',
    sum < 0 && !due && '한 해 급여가 적어서 낼 소득세가 없습니다. 뗀 세금을 모두 돌려줍니다.',
    feb && r.tax > PART && '더 뗄 소득세가 10만 원을 넘어서 2월분부터 4월분 급여까지 나누어 뗄 수 있습니다(소득세법 제137조).',
    (guessed || part) && `${[guessed && '그동안 뗀 세금은 간이세액표대로 가족 1명으로 계산했습니다.', part && `${until}월 급여도 한 달 치를 모두 준 것으로 보았습니다.`].filter(Boolean).join(' ')} 다르면 위에서 '마지막 달 급여나 뗀 세금이 다르면'을 눌러 적어 주세요.`,
    old.won > 0 && !read['old-tax'].own && '앞 직장의 결정세액을 적지 않아서 0원으로 계산했습니다. 원천징수영수증을 보고 적어 주세요.',
    better !== false && better < sum && `공제신고서를 받아 4대보험료만 넣어도 ${better > 0 ? `더 뗄 세금이 ${size(better)}으로 줄어듭니다` : better < 0 && sum > 0 ? `더 떼지 않고 ${size(better)}을 돌려줍니다` : better < 0 ? `돌려줄 세금이 ${size(better)}으로 늘어납니다` : '더 뗄 세금이 없습니다'}. 위에서 '직원이 공제신고서를 냈어요'를 눌러 보세요.`,
    filed && blank && same && each.pension > 0 && '4대보험료는 월급대로 모두 뗀 것으로 계산했습니다. 들지 않은 보험이 있거나 금액이 다르면 위에서 적어 주세요.',
    filed && blank && !each.pension && due > 0 && '그동안 뗀 국민연금과 보험료를 적지 않아서 넣지 않았습니다. 적으면 낼 세금이 줄어듭니다.',
    filed && old.won > 0 && due > 0 && '앞 직장에서 뗀 국민연금과 보험료도 공제받습니다. 있으면 두 곳을 더해서 적어 주세요.',
    filed && ours.dues > 0 && !off.dues && due > 0 && '건강·장기요양·고용보험료를 넣는 것보다 표준세액공제가 나아서 표준세액공제로 계산했습니다.',
    same && !feb && months > until && `1월부터 ${until}월까지면 ${until}달입니다. 몇 달치인지 다시 보세요.`,
    !feb && until < 3 && '지난해에도 일했으면 지난해 급여의 연말정산은 따로 합니다. 맨 위에서 \'2월에, 지난해 것\'을 고르세요.',
  ].filter(Boolean).map(line => `<p>${keepWords(line)}</p>`).join('');

  const pays = !same ? '모두 더한 금액' : end === undefined ? `월급 ${won(pay)} × ${months}달` : [months > 1 && `월급 ${won(pay)} × ${months - 1}달`, `마지막 달 ${won(end)}`].filter(Boolean).join(', ');
  const from = `${pays}${old.won ? `, 앞 직장 ${won(old.won)}` : ''}`;
  taken.how = [ownTax !== undefined ? '적은 금액' : end === undefined && here.tax ? `${won(here.tax / months)} × ${months}달` : '간이세액표, 가족 1명', old.tax && `앞 직장의 결정세액 ${won(old.tax)}`].filter(Boolean).join(', ');
  $('lines').innerHTML = pairs([
    [`${when} 급여`, from, won(paid)],
    [`${when} 소득세`, '결정세액', won(due)],
    ['그동안 뗀 소득세', taken.how, won(taken.tax)],
  ]);

  $('report').innerHTML = table([
    [feb ? '연말정산 (A04)' : '중도퇴사 (A02)', '원천세 신고, 사람 수', '1명'],
    ['총지급액', '식대처럼 세금이 안 붙는 돈도 주었으면 더해서 적으세요', won(paid)],
    ['소득세', r.tax < 0 && '돌려준 돈은 빼기로 적습니다. 종이 신고서에는 앞에 △를 붙입니다', won(r.tax)],
    ['지방소득세', r.local < 0 ? '위택스에서 신고합니다. 가감세액(조정액) 칸에 적어서 뺍니다' : '위택스에서 신고합니다', won(r.local)],
  ]);
  $('until').textContent = [
    feb ? '3월 10일까지 신고합니다. 직원이 여럿이면 모두 더해서 적습니다. 지급명세서도 3월 10일까지 냅니다.' : '마지막 급여를 준 달의 다음 달 10일까지 신고합니다. 근로소득 원천징수영수증은 그달 말일까지 직원에게 줍니다.',
    feb && r.tax > PART && '나누어 떼면 신고서에 적는 칸이 달라집니다.',
    '원천세를 반년마다 신고하는 가게는 언제 적는지 126에 물어보세요.',
  ].filter(Boolean).join(' ');
  $('steps').innerHTML = table(stepsOf({ when, paid: from, whole: same ? months === 12 : feb, year: r.year, family: filed ? people.n : 0, taken, tax: r.tax, local: r.local }));

  const used = [off.family > 0 && `가족 ${people.n}명`, off.pension > 0 && '국민연금', off.dues > 0 && '건강·장기요양·고용보험료'].filter(Boolean).join(', ');
  const letter = `${letterOf({
    what: feb ? '연말정산' : '그만두는 달의 연말정산',
    when,
    year: r.year,
    taken,
    tax: r.tax,
    local: r.local,
    into,
    old: old.won,
    rest: restOf(`${year + 1}년 5월`, used),
    last: feb ? [] : [`${when}에 다른 곳에 취직하시면 근로소득 원천징수영수증을 그곳에 내세요.`],
  })}\n\n${PAGE}`;
  if (letter !== $('letter').textContent) {
    $('letter').textContent = letter;
    clear();
  }
}

for (const id of ['leaving', 'february', 'same', 'varied', 'filed']) {
  $(id).addEventListener('change', run);
}
['real', 'other'].forEach(id => openFilled($(id)));
run();
