// 급여 안내 글 넷(주휴수당, 알바 월급, 5명 미만, 설날에 일한 수당)이 함께 쓰는 수와 글. 시급과 요율은 numbers.js 에서 가져온다. 해마다 12월에 YEAR 를 고친다
// 셈은 모두 여기에서 한다. 글에 적힌 금액은 wage.test.mjs 가 다른 길로 다시 셈해 맞춰 본다
// 근거: 근로기준법 제18조(주 15시간), 제55조, 시행령 제30조, 별표 1(4명 이하에 적용하는 것), 별표 2(짧게 일하는 사람의 하루 시간), 대법원 2025-08-14 선고 2022다291153(주 5일이 안 되면 5로 나눈다)
import { SHELF } from '../config.mjs';
import { YEARS } from './numbers.js';

export const YEAR = 2027;
export const WAGE = YEARS[YEAR].wage; // 올해 최저시급
export const LAST = YEARS[YEAR - 1].wage; // 지난해 최저시급
export const FULL = WAGE * 209; // 주 40시간의 한 달. 209시간은 고용노동부가 한 달 금액을 알릴 때 쓰는 시간이다
const MONTH = [365, 84]; // 한 달은 평균 365 ÷ 7 ÷ 12 주

export const won = n => `${n.toLocaleString('ko-KR')}원`;
export const law = (path, text) => `<a href="https://www.law.go.kr/법령/${path}">${text}</a>`;
export const RULING = '<a href="https://www.law.go.kr/LSW/precInfoP.do?precSeq=608507">대법원 2022다291153</a>';
export const answer = (id, text) => `<a href="https://www.moel.go.kr/minwon/fastcounsel/fastcounselView.do?inetDcssMngId=${id}">${text}</a>`;

export const restHours = hours => (hours < 15 ? 0 : Math.min(hours, 40) / 5); // 주휴로 셀 시간
export const restPay = (hours, wage = WAGE) => (hours < 15 ? 0 : Math.min(hours, 40) * wage / 5);
export const weekPay = (hours, wage = WAGE) => hours * wage + restPay(hours, wage);
export const monthPay = (hours, wage = WAGE) => (hours === 40 ? wage * 209 : Math.ceil(weekPay(hours, wage) * MONTH[0] / MONTH[1])); // 한 달 평균. 1원 미만은 올린다

// 직원에게서 떼는 것. 10원 아래는 버린다. told: 공단에 신고한 한 달 급여, paid: 그달에 준 급여, tax: 간이세액표에서 찾은 소득세
const ten = n => Math.floor(Math.round(n * 1000) / 10000) * 10; // 소수를 곱해 생긴 끝수를 먼저 없앤다
export const RATES = Object.fromEntries(['pension', 'health', 'care', 'job', 'boss'].map(key => [key, YEARS[YEAR][key][0] * 100 / YEARS[YEAR][key][1]])); // 퍼센트. care 는 건강보험료에 곱한다. boss 는 고용보험의 사장님 몫(150명 미만)
export function cuts(told, paid = told, tax = 0) {
  const pension = ten(Math.floor(told / 1000) * 1000 * RATES.pension / 100);
  const health = ten(told * RATES.health / 100);
  const care = ten(health * RATES.care / 100);
  const job = ten(paid * RATES.job / 100);
  const local = ten(tax / 10);
  const sum = pension + health + care + job + tax + local;
  return { pension, health, care, job, tax, local, sum, net: paid - sum, boss: pension + health + care + ten(paid * RATES.boss / 100) };
}

export function table(head, rows, note = '', right = 1) { // right 번째 칸부터는 오른쪽으로 붙인다(숫자). 큰 금액이 셋이나 넷이면 좁은 휴대폰에서도 들어가게 좁힌다
  const side = i => (i >= right ? ' class="r"' : '');
  const wide = head.length === 4 && rows[0].filter(x => /\d,\d{3},?\d*원/.test(x)).length >= 3;
  return `<figure><table${wide ? ' class="wons"' : ''}>
<thead><tr>${head.map((x, i) => `<th${side(i)}>${x}</th>`).join('')}</tr></thead>
<tbody>
${rows.map(row => `<tr>${row.map((x, i) => `<td${side(i)}>${x}</td>`).join('')}</tr>`).join('\n')}
</tbody>
</table>${note && `<figcaption>${note}</figcaption>`}</figure>`;
}

// 파는 급여 엑셀로 가는 자리. 파는 동안에만 나온다. 무료인 것들 사이에 있으니 값을 함께 적는다
export function box({ title, text, img, size: [width, height], alt, note }) {
  return SHELF
    ? `<div class="probe">
<div><p><b>${title}</b></p>
<p>${text}</p>
<p>저희가 파는 파일이고 ${won(SHELF.price)}입니다. 두 사람의 1월까지 적어 볼 수 있는 맛보기 파일은 무료입니다.</p>
<p class="go"><a class="btn" href="${SHELF.path}">급여 엑셀과 맛보기 보기</a></p></div>
<figure><img src="img/${img}" width="${width}" height="${height}" alt="${alt}" loading="lazy"><figcaption>${note}</figcaption></figure>
</div>`
    : '';
}

// 표를 옮겨 담은 정사각형 그림. 휴대폰에 저장해 두거나 보내기 좋게 표 아래에 둔다. 그림 속의 수는 여기서 고쳐지지 않으니, 해가 바뀌면 그림을 새 이름으로 다시 만들고 나서 DRAWN 을 고친다
export const DRAWN = 2027;
export const card = (img, alt) => `<figure class="seen whole" style="max-width:440px"><img src="img/${img}" width="1080" height="1080" alt="${alt}" loading="lazy"><figcaption>휴대폰에서 길게 누르면 저장하거나 보낼 수 있습니다.</figcaption></figure>`;

export const ASK = '<p>이 글은 노무 상담이 아닙니다. 우리 가게에 어떻게 맞는지는 고용노동부(국번 없이 1350)에 물어보세요.</p>';
