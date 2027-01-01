// 물건 하나를 팔 때의 마진과 마진율, 바라는 마진율에 맞는 판매가. 칸의 움직임은 margin.js, 글은 margin.mjs 에 있다
// 근거: 부가가치세법 제29조 제7항(받은 돈의 110분의 100이 공급가액), 제38조(산 것에 든 부가세를 뺌), 제63조와 시행령 제111조(간이과세 소매업, 음식점업은 15% × 10%), 제69조(한 해 4,800만 원 미만은 내지 않음)
// 마진율은 '부가세를 뺀 판매가에서 마진의 몫'이다. 사 온 값에도 부가세가 들어 있으면 (판매가 - 원가) ÷ 판매가 와 같다
import { VAT, near } from '../menu/cost.js';

const cost = ({ paid, ship = 0, taxed = true, tax = 'plain' }) => (tax === 'plain' ? paid / (taxed ? 1.1 : 1) + ship / 1.1 : paid + ship);
const net = (price, tax) => (tax === 'plain' ? price / 1.1 : price);

// fee: 판매가에서 떼는 수수료 %(부가세를 넣은 것). 일반과세자는 거기에 든 부가세도 돌려받는다
export function margin({ price, fee = 0, tax = 'plain', ...bought }) {
  const base = net(price, tax);
  const spent = cost({ tax, ...bought });
  const cut = base * fee / 100;
  const own = tax === 'easy' ? price * VAT.easy : 0;
  const left = base - spent - cut - own;
  return { price, left: near(left), rate: left / base, on: left / spent, vat: near(price - base + own), spent: near(spent), cut: near(cut) };
}

// 마진율 want % 가 되는 가장 낮은 판매가. step 원 단위로 올린다. 수수료와 마진율을 더해 100%가 넘으면 null
export function priceOf({ want, fee = 0, tax = 'plain', step = 10, ...bought }) {
  const part = 1 - want / 100 - fee / 100 - (tax === 'easy' ? VAT.easy : 0);
  if (part <= 1e-9) {
    return null;
  }
  const price = cost({ tax, ...bought }) / part * (tax === 'plain' ? 1.1 : 1);
  return Math.ceil(price / step - 1e-6) * step;
}
