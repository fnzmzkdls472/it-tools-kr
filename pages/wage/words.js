// 셈한 한 달을 글로 적는다: 급여가 나온 셈, 그 주의 주휴수당이 붙거나 붙지 않는 까닭, 급여명세서, 카톡으로 보낼 글. 화면은 모른다
import { full, korean, weekday } from '../phone/core/day.js';
import { comma } from '../phone/core/money.js';
import { restOf, timeText } from './month.js';
import { HEALTH, YEARS, pensionAt } from './numbers.js';

export const FREE_MEAL = 200000; // 한 달에 이만큼까지는 식대에 세금이 붙지 않는다(소득세법 시행령 제17조의2)

export const won = n => (n < 0 ? `-${comma(-n)}원` : `${comma(n)}원`);
export const nameOf = month => `${Number(month.slice(5, 7))}월`;
export const monthOf = month => `${Number(month.slice(0, 4))}년 ${nameOf(month)}`;
export const dayName = day => `${korean(day)} (${weekday(day)})`;
export const percent = ([times, by]) => `${Number((times / by * 100).toFixed(3))}%`;
const add = list => list.reduce((a, b) => a + b, 0);
// 이달에만 더 주거나 뺄 돈. 금액 하나이거나, 이름을 적은 것들 [{ what, won }] 이다
const named = (x, what) => (Array.isArray(x) ? x : [{ what, won: x }]).filter(one => one.won > 0).map(one => ({ ...one, what: one.what || what }));

// 마지막 급여에 넣은 연말정산. 뗀 돈으로 적으니 돌려주는 것은 0보다 작다
// 급여에 넣은 연말정산을 하나로 더한 것. 2월에 그만두는 분은 지난해 것(yearly)과 올해 것(settle)이 함께 있을 수 있다. 없으면 undefined
export const againOf = ({ settle, yearly }) => (settle && yearly ? { tax: settle.tax + yearly.tax, local: settle.local + yearly.local, sum: settle.sum + yearly.sum } : settle ?? yearly ?? undefined);
const again = ({ tax, local }) => [['연말정산 소득세', tax], ['연말정산 지방소득세', local]].filter(([, n]) => n);

// 급여가 나온 셈. [이름, 어떻게 나왔는지, 금액, 합계인지]
// way: 'hour' 시급, 'month' 월급, 'sum' 금액을 직접 적음. part: 달의 일부만 다녔으면 [다닌 날, 그달의 날]. fix: 고지서 금액으로 고친 것 { pension: 금액 }
// settle: 그만두는 달의 급여에 넣은 연말정산 { tax, local, sum } (돌려주는 것은 0보다 작다). yearly 는 2월 급여에 넣은 지난해 것이고 모양이 같다. 휴대폰 급여대장에만 있다
export function linesOf({ month, year, way = 'hour', items, sums, meal, monthly, part, plus, minus, gross, taxed, told, out, fix = {}, settle: leaving, yearly, kind, rate, late, age = 0, family, net }) {
  const settle = againOf({ settle: leaving, yearly });
  const rates = YEARS[year];
  const { least, most } = pensionAt(month);
  const cut = (key, name, how) => out[key] > 0 && [name, key in fix ? '고지서 금액으로 고친 것' : how, -out[key]];
  const tax = kind === 'free'
    ? [cut('tax', '소득세', `급여의 ${rate}%`), cut('local', '지방소득세', '소득세의 10%')]
    : out.tax || out.local
      ? [cut('tax', '소득세', `간이세액표, 가족 ${family}명`), cut('local', '지방소득세', '소득세의 10%')]
      : kind !== 'none' && taxed > 0 ? [['소득세', '이 급여에서는 떼지 않습니다', 0]] : [];
  const base = { hour: ['일한 몫', how => `${sums.days}일, ${how}`], month: ['월급', how => how], sum: ['급여', () => ''] }[way];
  return [
    ...items.map(({ key, name, won: n, way: how }) => key === 'base' ? [base[0], base[1](how), n] : [name, how, n]),
    meal > 0 && ['식대', [part && `${won(monthly)} × ${part[0]}일 ÷ ${part[1]}일`, meal > FREE_MEAL ? `${won(FREE_MEAL)}까지는 떼지 않고, 넘은 돈은 급여에 더해 계산합니다` : '보험료와 세금을 떼지 않습니다'].filter(Boolean).join('. '), meal],
    ...named(plus, '그 밖에 더 줄 돈').map(x => [x.what, '', x.won]),
    [`${nameOf(month)} 급여`, '', gross, true],
    cut('pension', '국민연금', `${told < least ? `하한 ${won(least)}` : told > most ? `상한 ${won(most)}` : `신고한 급여 ${won(told)}`}의 ${percent(rates.pension)}`),
    kind === 'all' && age >= 60 && !out.pension && ['국민연금', '만 60세가 넘은 분에게서는 떼지 않습니다', 0],
    cut('health', '건강보험', { [HEALTH[year].least]: '가장 적게 내는 금액(하한)입니다', [HEALTH[year].most]: '가장 많이 내는 금액(상한)입니다' }[out.health] ?? `신고한 급여의 ${percent(rates.health)}`),
    cut('care', '장기요양보험', `건강보험료의 ${percent(rates.care)}`),
    late && kind === 'all' && !out.pension && !out.health && [age < 60 ? '국민연금, 건강보험' : '건강보험', '1일이 지나서 처음 나온 달에는 떼지 않습니다', 0],
    cut('job', '고용보험', `${meal ? '식대를 뺀 ' : ''}이달 급여의 ${percent(rates.job)}`),
    (kind === 'all' || kind === 'job') && age >= 65 && !out.job && ['고용보험', '65세가 넘어서 새로 온 분에게서는 떼지 않습니다', 0],
    ...tax,
    ...settle ? again(settle).map(([name, n]) => [name, n > 0 ? '그동안 뗀 세금이 낼 세금보다 적어서 더 뗍니다' : '그동안 뗀 세금이 낼 세금보다 많아서 돌려줍니다', -n]) : [],
    settle && !settle.tax && !settle.local && ['연말정산', '더 떼거나 돌려줄 세금이 없습니다', 0],
    ...named(minus, '미리 준 돈').map(x => [x.what, '', -x.won]),
    [`${nameOf(month)} 실수령액`, '', net, true],
  ].filter(Boolean);
}

// 그 주의 주휴수당이 왜 붙거나 붙지 않는지
export function whyRest({ why, set, rest, mine, sunday }, { way = 'hour', packed, wage, who: { hours, split } }) {
  if (packed) {
    return `${way === 'month' ? '월급' : '시급'}에 주휴수당이 들어 있어서 따로 더하지 않습니다.`;
  }
  const month = nameOf(sunday);
  const next = mine || !rest ? '' : ` 일요일이 ${month}에 들어서 ${month} 급여에 넣습니다.`;
  if (set !== undefined && why !== 'away') {
    return `${set ? `직접 고르셔서 ${timeText(rest)}치를 더합니다.` : '직접 고르셔서 더하지 않습니다.'}${next}`;
  }
  const all = add(hours);
  const by = hours.filter(Boolean).length > 5 && all <= 2400 ? split : 5;
  const how = !all ? '이 주에 일한 시간 ÷ 5' : all > 2400 ? '40시간을 넘어도 8시간까지' : `${timeText(all)} ÷ ${by}`;
  return {
    away: '다니지 않은 주입니다.',
    none: '나온 날이 없는 주라서 붙지 않습니다.',
    short: '한 주에 15시간이 안 되어 붙지 않습니다.',
    end: '일요일이 되기 전에 그만둔 주에는 안 주어도 됩니다.',
    gone: '결근한 주에는 안 주어도 됩니다. 지각이나 조퇴는 결근이 아닙니다.',
    off: '한 주를 모두 쉬었으면 안 주어도 됩니다.',
    first: '주 중간에 처음 나온 주에는 안 주어도 됩니다.',
  }[why] ?? `${all ? '정한 날에 모두 나온 주라서' : '15시간 넘게 일한 주라서'} ${timeText(rest)}치 ${won(Math.ceil(rest * wage / 60 - 1e-7))}을 더합니다(${how}).${next}`;
}

// 무엇을 떼는지에 붙일 말. isShort: 정한 시간이 한 달에 60시간이 안 되는지
const FEW = '한 달에 60시간이 안 되면 보통 국민연금과 건강보험에는 들지 않습니다.';
export function cutSay(kind, isShort) {
  return ({
    all: isShort ? FEW : '',
    job: isShort ? FEW : '한 달에 60시간 이상 일하기로 한 분은 국민연금과 건강보험에도 듭니다.',
    free: '정한 시간에 나와서 시키는 일을 하면 계약서에 프리랜서라고 적었어도 직원으로 볼 수 있습니다.',
    none: '보험료와 세금을 떼지 않은 금액입니다.',
  })[kind];
}

// 나이를 고르면 그 아래에 붙일 말. age 는 rates.js 의 AGES, kind 는 무엇을 떼는지('all' 이나 'job')
export function ageSay(age, kind) {
  return {
    0: '',
    60: kind === 'all' ? '국민연금을 떼지 않습니다. 60세가 되는 달까지는 떼고, 그다음 달부터입니다.' : '고용보험료는 그대로 뗍니다.',
    65: `${kind === 'all' ? '국민연금과 고용보험료를' : '고용보험료를'} 떼지 않습니다. 고용보험료는 사장님만 ${percent(YEARS[2027].steady)}를 냅니다. 65세 전부터 고용보험에 든 채 이어서 다니는 분은 고르지 마세요.`,
  }[age];
}

// 최저임금보다 적으면 할 말. 시급에 주휴수당을 넣어 주기로 했으면 그만큼 높아야 한다
export function lowWage({ wage, year, packed, who: { hours, split } }) {
  const least = YEARS[year].wage;
  const all = add(hours);
  const rest = packed && all >= 900 ? restOf(all, hours.filter(Boolean).length, split) : 0;
  const need = rest ? Math.ceil(least * (all + rest) / all - 1e-7) : least;
  return wage >= need
    ? ''
    : rest
      ? `주휴수당을 넣은 시급이면 ${year}년에는 ${won(need)} 이상이어야 합니다.`
      : `${year}년 최저시급은 ${won(least)}입니다. 1년 이상 계약한 분의 수습 석 달만 ${won(Math.ceil(least * 0.9 - 1e-7))}까지 됩니다(단순노무는 안 됩니다).`;
}

// 급여명세서 한 장에 적을 것(payslip/draw.js 의 모양). who: { name, shop, payday }, foot: 맨 아래 작은 글씨를 누르면 열릴 곳. false 면 넣지 않는다
// 월급이면 one 은 한 시간 몫(통상시급), full 은 월급에 들어 있는 한 달 시간이다
export function slipOf({ month, way = 'hour', items, sums, meal, monthly, part, plus, minus, gross, out, settle: leaving, yearly, net, night, wage, packed, one, full }, { name, shop, payday, foot = '/calc/part-time-pay', example = false }) {
  const settle = againOf({ settle: leaving, yearly });
  const takes = named(minus, '미리 준 돈');
  const extra = items.some(x => x.key !== 'base');
  return {
    month,
    kind: '',
    payday,
    firm: shop,
    facts: [['성명', name], way !== 'sum' && [way === 'month' ? '월급' : '시급', won(wage)]].filter(Boolean),
    earn: [...items.map(x => [x.name, x.won]), ['식대', meal], ...named(plus, '그 밖의 급여').map(x => [x.what, x.won])].filter(([, n]) => n),
    cut: [['국민연금', out.pension], ['건강보험', out.health], ['장기요양보험', out.care], ['고용보험', out.job], ['소득세', out.tax], ['지방소득세', out.local], ...settle ? again(settle) : [], ...takes.map(x => [x.what, x.won])].filter(([, n]) => n),
    gross,
    cuts: out.sum + (settle?.sum ?? 0) + add(takes.map(x => x.won)),
    net,
    work: [['근무일수', sums.days && `${sums.days}일`], ...[['일한 시간', sums.work], ['연장', sums.over], ['더 일한 시간', sums.more], ['야간', night], ['휴일', sums.red1 + sums.red2]].map(([x, n]) => [x, n && timeText(n)])].filter(([, n]) => n).map(x => x.join(' ')),
    ways: [...items.filter(x => x.won && x.way).map(x => [x.name, x.way, x.won]), ...(meal && part ? [['식대', `${won(monthly)} × ${part[0]}일 ÷ ${part[1]}일`, meal]] : [])],
    note: [
      way === 'month' ? extra && `한 시간 몫(통상시급) ${won(one)}은 ${monthly ? '월급과 식대를 더해' : '월급을'} 한 달 ${full}시간으로 나눈 것입니다.` : packed && '시급에 주휴수당이 들어 있습니다.',
      settle?.sum && `그동안 뗀 세금이 낼 세금보다 ${settle.sum < 0 ? `많아서 ${won(-settle.sum)}을 돌려줍니다` : `적어서 ${won(settle.sum)}을 더 뗍니다`}(연말정산).`,
    ].filter(Boolean).join(' '),
    foot,
    example,
  };
}

// 명세서와 같은 것을 글로 적는다. 카톡이나 문자에 붙여 넣는다
export function letterOf({ called = '급여명세서', month, payday, firm, facts: [[, name]], earn, cut, gross, cuts, net, work, ways, note }) {
  const how = new Map(ways.map(([x, way]) => [x, ` (${way})`]));
  return [
    [`${monthOf(month)} ${called}`, `${name} 님${firm && ` · ${firm}`}`, payday && `급여 주는 날: ${full(payday)}`],
    [...earn.map(([x, n]) => `${x} ${won(n)}${how.get(x) ?? ''}`), `지급액 계 ${won(gross)}`],
    [...cut.map(([x, n]) => `${x} ${won(n)}`), `공제액 계 ${won(cuts)}`],
    [`실지급액 ${won(net)}`, work.join(', '), note],
  ].map(part => part.filter(Boolean).join('\n')).join('\n\n');
}
