// 파일이 느리거나 큰 까닭, 그리고 값이 저절로 바뀌지 않는 까닭
import { ROWS } from '../formula.js';

const ALWAYS = /^(?:OFFSET|INDIRECT|NOW|TODAY|RAND|RANDBETWEEN|RANDARRAY|CELL|INFO)$/; // 아무 칸이나 고쳐도 다시 셈하는 함수
const SLOW = 1e8; // 한 번 셈할 때 이만큼 칸을 훑으면 기다리게 된다

// 묶음 안의 파일이 무엇인지
const KINDS = [
  ['pictures', /^xl\/media\//], ['pivots', /^xl\/pivotCache\//], ['links', /^xl\/externalLinks\//], ['objects', /^xl\/(?:drawings|ctrlProps|activeX|embeddings)\//],
  ['sheets', /^xl\/worksheets\//], ['words', /^xl\/sharedStrings\./], ['styles', /^xl\/styles\./], ['model', /^xl\/model\//], ['macros', /^xl\/vbaProject/],
];

export async function heavy({ book, trace, only, formulas, spot }, rest) {
  const found = [];
  const add = (id, rank, places, more = {}) => places.length && found.push({ id, rank, count: places.length, places, ...more });
  book.manual && found.push({ id: 'manual', rank: 3, count: 1, places: [] });
  book.asShown && found.push({ id: 'asshown', rank: 1, count: 1, places: [] });
  const showing = book.sheets.filter(s => s.showsFormulas).map(s => ({ sheet: s.index }));
  add('showing', 2, showing);

  // 끝난 뒤로도 모양이 든 빈 줄, 눈에 안 보이는 개체, 잘게 쪼개진 조건부 서식
  add('blanks', 2, book.sheets.filter(s => s.tail >= 5000 || (s.farRow - s.lastRow >= 1000 && s.tailRows >= 1000)).map(s => ({ sheet: s.index, last: s.lastRow, far: s.farRow, cells: s.tail, size: s.size })));
  add('objects', 2, book.sheets.filter(s => s.objects.unseen >= 10 || s.objects.all >= 300).map(s => ({ sheet: s.index, ...s.objects })));
  add('rules', 2, book.sheets.map(s => ({ sheet: s.index, many: s.rules.reduce((n, x) => n + Math.max(x.count, 1), 0) })).filter(x => x.many >= 100));

  // 셈할 때마다 훑는 칸의 수
  const [cost, always] = [new Map(), new Map()];
  const height = area => Math.max(0, Math.min(area.r2, book.sheets[area.sheet].lastRow) - area.r1 + 1);
  await formulas(rest, (sheet, i, one, s) => {
    const calls = trace.callsOf(one);
    calls.some(x => ALWAYS.test(x.name)) && always.set(`${sheet}|${s.formula[i]}`, { sheet, i, many: (always.get(`${sheet}|${s.formula[i]}`)?.many ?? 0) + 1, name: calls.find(x => ALWAYS.test(x.name)).name });
    let work = 0;
    for (const { name, args } of calls) {
      if ((name === 'VLOOKUP' && args.length > 3) || (name === 'MATCH' && args.length > 2)) {
        const area = only(sheet, i, args[1]);
        work += area ? height(area) / 2 : 0;
      }
      else if (/^(?:SUM|COUNT|AVERAGE)IFS?$/.test(name)) {
        const areas = args.map(arg => only(sheet, i, arg)).filter(area => area && area.r2 - area.r1 > 1);
        work += areas.reduce((n, area) => n + height(area), 0);
      }
      else if (name === 'SUMPRODUCT') {
        // SUMPRODUCT 는 열 전체를 주면 빈칸까지 백만 줄을 모두 센다
        args.flat().filter(x => x.kind === 'ref' && !x.one).forEach((x) => {
          work += x.all === 'cols' ? ROWS : Math.abs(x.r2 - x.r1) + 1;
        });
      }
      else if (name === 'SUM') {
        const areas = args.map(arg => only(sheet, i, arg)).filter(Boolean);
        work += areas.reduce((n, area) => n + height(area) * Math.min(area.c2 - area.c1 + 1, 50), 0);
      }
    }
    if (work) {
      const key = `${sheet}|${s.formula[i]}`;
      cost.has(key) || cost.set(key, { sheet, i, many: 0, work: 0 });
      const x = cost.get(key);
      x.many += 1;
      x.work += work;
    }
  });
  const total = Array.from(cost.values()).reduce((n, x) => n + x.work, 0);
  if (total >= SLOW) {
    const worst = Array.from(cost.values()).sort((a, b) => b.work - a.work).filter(x => x.work > total / 20).slice(0, 5);
    add('slow', 2, worst.map(x => spot(x.sheet, x.i, { many: x.many, work: x.work })), { total });
  }
  const moving = Array.from(always.values());
  const many = moving.reduce((n, x) => n + x.many, 0);
  many >= 300 && add('always', many >= 3000 ? 2 : 1, moving.sort((a, b) => b.many - a.many).slice(0, 5).map(x => spot(x.sheet, x.i, { many: x.many, name: x.name })), { total: many });

  book.styles.named >= 500 && found.push({ id: 'styles', rank: 2, count: book.styles.named, places: [] });
  const broken = book.names.filter(x => /#REF!/.test(x.text) && !/^_xlnm/i.test(x.name));
  broken.length && found.push({ id: 'names', rank: broken.length >= 50 ? 2 : 1, count: broken.length, places: [], list: broken.slice(0, 30).map(({ name, text, hidden }) => ({ name, text, hidden })) });

  // 무엇이 자리를 차지하는지
  const sizes = new Map();
  book.files.forEach(({ name, packed }) => {
    const [kind] = KINDS.find(([, test]) => test.test(name)) ?? ['rest'];
    sizes.set(kind, (sizes.get(kind) ?? 0) + packed);
  });
  const sheets = book.sheets.map(s => ({ sheet: s.index, size: s.size })).sort((a, b) => b.size - a.size).slice(0, 3);
  found.push({ id: 'size', rank: 0, count: 1, places: [], total: book.size, parts: Array.from(sizes).sort((a, b) => b[1] - a[1]).map(([kind, size]) => ({ kind, size })), sheets });
  return found;
}
