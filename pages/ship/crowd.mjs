// 시험에서만 부른다. 사람과 주문과 송장을 많이 지어내서, 송장번호가 엉뚱한 분께 붙는 일이 없는지 센다.
// 이름이 같은 사람, 전화가 같은 식구, 두 주소로 보내는 사람, 나눠 보낸 상자, 어제 보낸 송장을 섞는다
import { attach, tracksOf } from './match.js';
import { ordersOf, parcels, sort } from './orders.js';
import { tableOf } from './table.js';

const pad = (n, size) => String(n).padStart(size, '0');
const SUR = Array.from('김이박최정강조윤장임');
const GIVEN = ['민수', '지영', '하나', '두리', '세찬', '서연', '도윤', '현우', '수', '은지'];
const TOWNS = [['서울 강남구', '테헤란로', '역삼동'], ['서울 강남구', '논현로', '논현동'], ['서울 마포구', '양화로', '서교동'], ['경기 성남시 분당구', '판교역로', '백현동'], ['부산 해운대구', '해운대로', '우동'], ['제주 제주시', '노형로', '노형동'], ['대전 유성구', '대덕대로', '도룡동']];
const LONG = { 서울: '서울특별시', 경기: '경기도', 부산: '부산광역시', 제주: '제주특별자치도', 대전: '대전광역시' };
const HEAD = ['상품주문번호', '주문번호', '구매자명', '수취인명', '상품명', '옵션정보', '수량', '수취인연락처1', '통합배송지', '우편번호', '배송메세지'];
const table = rows => tableOf([{ name: 'Sheet1', state: 'visible', rows }]);
const star = name => name.length < 3 ? `${name[0]}*` : `${name[0]}${'*'.repeat(name.length - 2)}${name.slice(-1)}`;
const address = (x, long) => `${long ? x.town.replace(/^\S+/, a => LONG[a] ?? a) : x.town} ${x.road} ${x.no} (${x.dong}) ${x.unit}`;

// 택배사가 돌려주는 파일의 모양. 칸이 많은 것부터 이름만 든 것까지
const STYLES = {
  다있음: { head: ['운송장번호', '받는분성명', '받는분전화번호', '받는분주소(전체, 분할)', '고객주문번호', '품목명', '집하일자', '보내는분성명'], row: x => [x.track, x.name, x.phone, x.address, x.id, x.item, x.day, '귤나라'] },
  번호없음: { head: ['운송장번호', '받는분성명', '받는분전화번호', '받는분주소', '품목명', '보내는분성명'], row: x => [x.track, x.name, x.phone, x.address, x.item, '귤나라'] },
  전화만: { head: ['등기번호', '받는분', '받는분 전화번호'], row: x => [x.track, x.name, x.phone] },
  동까지: { head: ['운송장번호', '수하인명', '수하인주소', '상품명', '집하일자'], row: x => [x.track, x.name, x.near, x.item, x.day] },
  가림: { head: ['운송장번호', '수하인명', '수하인전화번호', '수하인주소', '배달여부'], row: x => [x.track, star(x.name), x.phone.replace(/^(\d{3}-?)\d{4}/, '$1****'), x.near, ''] },
  시군구까지: { head: ['운송장번호', '수하인명', '수하인주소', '상품명'], row: x => [x.track, x.name, x.near.split(' ').slice(0, 2).join(' '), x.item] },
  이름만: { head: ['송장번호', '받는분', '보내는분성명'], row: x => [x.track, x.name, '귤나라'] },
};

// → { 모양: { 줄, 붙임, 틀림, 확인할것, 남의것, 못붙임, 물음, 주문에없음 } }
// 틀림 = 보라고 하지도 않고 다른 상자의 번호를 적은 줄. 남의것 = 보라고 한 줄까지 쳐서, 다른 사람의 번호를 적은 줄
export function crowd(seed, runs, tell = () => {}) {
  let now = seed;
  const random = () => {
    now = (now * 1103515245 + 12345) % 2147483648;
    return now / 2147483648;
  };
  const pick = list => list[Math.floor(random() * list.length)];
  const total = {};
  for (let run = 0; run < runs; run++) {
    const people = Array.from({ length: 60 }, () => {
      const [town, road, dong] = pick(TOWNS);
      return { town, road, dong, no: 1 + Math.floor(random() * 300), name: pick(SUR) + pick(GIVEN), phone: `010-${pad(Math.floor(random() * 9000) + 1000, 4)}-${pad(Math.floor(random() * 10000), 4)}`, unit: `${101 + Math.floor(random() * 9)}동 ${100 + Math.floor(random() * 1900)}호` };
    });
    people.forEach((x, i) => {
      const before = people[i - 1];
      if (i && random() < 0.05) { // 한집에 사는 식구. 이름만 다르다
        const { name } = x;
        Object.assign(x, before, { name });
      }
      if (i && random() < 0.04) { // 두 주소로 보내는 분
        Object.assign(x, { name: before.name, phone: before.phone });
      }
    });
    const [rows, truth] = [[HEAD], []]; // truth: 줄마다 받는 사람
    people.slice(0, 45).forEach((x, i) => Array.from({ length: random() < 0.25 ? 2 : 1 }).forEach(() => {
      truth.push(x);
      rows.push([`20261224${pad(truth.length, 8)}`, `20261224${pad(500 + i, 8)}`, x.name, x.name, pick(['감귤 5kg', '한라봉 3kg', '천혜향 2kg']), '', 1 + Math.floor(random() * 3), x.phone, address(x, random() < 0.5), '06234', '']);
    }));
    const lines = sort(ordersOf(table(rows)).lines);
    const boxes = parcels(lines);
    const right = new Map(); // 송장번호 → 어느 상자의 것인지
    Object.entries(STYLES).forEach(([style, { head, row }]) => {
      const made = [];
      const add = (x, { box, owner, id, item, day = '2026-12-24' }) => {
        const track = `5${pad(run, 3)}${pad(made.length + 1, 8)}`;
        right.set(track, { box, owner });
        made.push(row({ ...x, track, id, item, day, near: `${owner.town} ${owner.dong}`, phone: random() < 0.3 ? x.phone.replaceAll('-', '') : x.phone }));
      };
      boxes.forEach((box) => {
        const owner = truth[lines.indexOf(box.lines[0])];
        add(box, { box, owner, id: box.order, item: box.items.map(x => x.item).join(', ') });
        box.lines.length > 1 && random() < 0.2 && add(box, { box, owner, id: '', item: box.items[box.items.length - 1].item });
      });
      people.slice(40).forEach((x, i) => add({ ...x, address: address(x) }, { owner: x, id: `20261223${pad(i, 8)}`, item: '감귤 5kg', day: '2026-12-23' }));
      made.sort(() => random() - 0.5);

      const got = attach(lines, tracksOf(table([head, ...made])));
      const sum = total[style] ??= { 줄: 0, 붙임: 0, 틀림: 0, 확인할것: 0, 남의것: 0, 못붙임: 0, 물음: 0, 주문에없음: 0 };
      const shaky = new Set([...got.many.filter(x => x.guessed).map(x => x.who), ...got.asks.flatMap(x => x.who)].flatMap(p => got.people[p].at));
      lines.forEach((line, i) => {
        const track = got.numbers[i];
        sum.줄 += 1;
        sum[track ? '붙임' : '못붙임'] += 1;
        sum.확인할것 += track && shaky.has(i) ? 1 : 0;
        sum.남의것 += track && ['name', 'phone'].some(x => right.get(track).owner[x] !== truth[i][x]) ? 1 : 0;
        if (track && !shaky.has(i) && !right.get(track).box?.lines.includes(line)) {
          sum.틀림 += 1;
          tell(style, truth[i], right.get(track).owner);
        }
      });
      sum.물음 += got.asks.length;
      sum.주문에없음 += got.lonely.length;
    });
  }
  return total;
}
