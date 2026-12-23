// 칸이 여럿인 계산 쪽(부가세 어림, 환불금)이 같이 쓰는 칸. 모양은 vat.css 와 refund.css, 움직임은 shared.js 에 있다
import { keepWords as keep } from './shared.js';

// 금액 칸 하나. help 는 칸 위에 늘 보이는 짧은 말이다
export const money = (id, name, help, example) => `<div class="field"><label for="${id}">${name}</label><p class="help" id="${id}-help">${keep(help)}</p><span class="cell"><input id="${id}" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" placeholder="예: ${example}" aria-describedby="${id}-help ${id}-say"></span><p class="say" id="${id}-say" role="status"></p></div>`;

// 횟수나 날수 칸 하나. unit 은 칸 안의 오른쪽에 늘 보인다. keys 는 소수점이 있는 자판을 띄울 때 'decimal' 을 준다
export const count = (id, name, unit, help, example, keys = 'numeric') => `<div class="field" id="${id}-field"><label for="${id}">${name}</label><p class="help" id="${id}-help">${keep(help)}</p><span class="cell unit"><input id="${id}" type="text" inputmode="${keys}" enterkeyhint="done" autocomplete="off" placeholder="예: ${example}" aria-describedby="${id}-help ${id}-say"><i>${unit}</i></span><p class="say" id="${id}-say" role="status"></p></div>`;

// 날짜 칸 하나. 우리말로 적은 날짜 위에 투명한 날짜 칸을 둔다. more 는 칸 아래에 둘 단추들, first 는 고를 수 있는 첫날이다
export const day = (id, name, help, more = '', first = '2020-01-01') => `<div class="field"><label for="${id}">${name}</label><p class="help" id="${id}-help">${keep(help)}</p><span class="cell date"><b id="${id}-text" aria-hidden="true"></b><input id="${id}" type="date" min="${first}" max="2099-12-31" aria-describedby="${id}-help"></span>${more}</div>`;
