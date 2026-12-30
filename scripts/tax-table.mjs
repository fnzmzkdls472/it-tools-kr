// 근로소득 간이세액표를 pages/wage/tax-table.js 로 옮긴다. 표가 바뀌면 새 표를 아래의 모양으로 적은 JSON 을 주고 다시 돌린다
// node scripts/tax-table.mjs <세액표.json> 2026-03-01 > pages/wage/tax-table.js
// JSON: { rows: [[월급여 이상, 미만, 가족 1명의 세액, …, 11명의 세액], …], top: [1,000만 원인 줄의 세액 열하나] }. 금액은 모두 원이다
import { readFileSync } from 'node:fs';
import process from 'node:process';

const [,, file, since] = process.argv;
const { rows, top } = JSON.parse(readFileSync(file, 'utf-8'));
if (!/^\d{4}-\d\d-\d\d$/.test(since) || top.length !== 11 || rows.some((row, i) => row.length !== 13 || row.some(n => !Number.isInteger(n)) || row.slice(2).some(n => n % 10) || (i && row[0] !== rows[i - 1][1]))) {
  throw new Error('세액표의 모양이 다릅니다');
}

// 몇 원부터 몇 원씩 한 줄인지
const steps = rows.reduce((list, [low, high]) => (list.length && list[list.length - 1][1] === high - low ? list : [...list, [low, high - low]]), []);
function column(k) {
  const grown = rows.map((row, i) => (row[k] - (i ? rows[i - 1][k] : 0)) / 10);
  if (grown.some(n => n < 0)) {
    throw new Error('급여가 많은데 세액이 줄어든 줄이 있습니다');
  }
  const runs = grown.reduce((list, n) => {
    const last = list[list.length - 1];
    last?.[0] === n ? last[1]++ : list.push([n, 1]);
    return list;
  }, []);
  return runs.map(([n, times]) => n.toString(36) + (times > 1 ? `*${times.toString(36)}` : '')).join(' ');
}

process.stdout.write(`// 근로소득 간이세액표(소득세법 시행령 별표 2). scripts/tax-table.mjs 가 만든 것이라 손으로 고치지 않는다
export const SINCE = '${since}'; // 이 날부터 쓰는 표
export const STEPS = ${JSON.stringify(steps).replace(/,/g, ', ')}; // [몇 원부터, 몇 원씩 한 줄인지]. 그 아래는 세금이 없다
export const END = ${rows[rows.length - 1][1]}; // 여기부터는 TOP 에 비율을 곱한 것을 더한다
export const TOP = ${JSON.stringify(top).replace(/,/g, ', ')}; // 월급여가 END 일 때의 세액. 공제대상 가족 1명부터 11명까지
// 가족 1명부터 11명까지. 바로 윗줄보다 얼마나 늘었는지(10원)를 36진수로 적고, 같은 것이 이어지면 '값*번' 으로 줄였다
export const WRITTEN = \`${Array.from({ length: 11 }, (_, k) => column(k + 2)).join('\n')}\`;
`);
