// 넣은 파일과 정한 것을 받아 화면에 보일 것을 모두 셈한다. 화면은 모른다
import { chosen as withPicks } from './columns.js';
import { fill, missing } from './form.js';
import { attach, tracksOf } from './match.js';
import { doubts, ordersOf, packing, parcels, shortKey, sort } from './orders.js';
import { fillUpload, smartForm, uploadOf } from './upload.js';

export const sheetOf = file => file.info?.tables?.[file.sheet ?? 0]; // 지금 읽고 있는 시트
export const roleOf = file => file.role ?? sheetOf(file)?.role;
export const tableOf = file => withPicks(sheetOf(file), file.picks);
export const typed = file => ({ file: file.name, type: file.info.type, csv: file.info.csv });

const first = (columns, what) => columns.filter(x => x.what === what).sort((a, b) => b.rank - a.rank || a.i - b.i)[0]?.i;

// files: [{ id, name, info, sheet: 사람이 바꾼 시트, role: 사람이 바꾼 종류, picks: 사람이 바꾼 칸 }], back: 빼 둔 것 가운데 다시 넣을 주문 줄, form: 쓸 택배 양식,
// answers: { 송장 줄: 받는 분 }, fixed: { 주문 줄: 송장번호 }
export function reckon({ files, back = new Set(), form, shorts = {}, answers = {}, fixed = {}, courier = '' }, { today }) {
  const by = role => files.filter(x => sheetOf(x) && roleOf(x) === role).map(file => ({ file, table: tableOf(file), id: `${file.id}.${file.sheet ?? 0}` }));
  const orders = by('orders');
  const all = sort(orders.flatMap(({ table, id }) => ordersOf(table, id).lines)).map(x => ({ ...x, key: `${x.file}:${x.at}` }));
  const live = all.filter(x => !x.aside || back.has(x.key));
  const aside = all.filter(x => x.aside);

  const boxes = parcels(live, { together: form?.together ?? true });
  const names = new Map();
  live.forEach(x => names.set(shortKey(x), (names.get(shortKey(x)) ?? 0) + 1));

  const tracks = by('tracks').flatMap(({ table, id }) => tracksOf(table, id)).map(x => ({ ...x, key: `${x.file}:${x.at}` }));
  const name = courier || tracks.find(x => x.courier)?.courier || '';
  let got;
  if (tracks.length && live.length) {
    got = attach(live, tracks, Object.fromEntries(tracks.flatMap((x, t) => x.key in answers ? [[t, answers[x.key]]] : [])));
    got.numbers = got.numbers.map((x, i) => fixed[live[i].key] ?? x);
    const waiting = new Set([...got.asks.flatMap(x => x.who), ...got.many.map(x => x.who)].flatMap(p => got.people[p].at)); // 사람에게 묻고 있는 줄
    got.left = got.left.filter(i => !got.numbers[i] && !waiting.has(i));
  }
  const uploads = by('upload').map(({ file, table }) => uploadOf(table, typed(file)));

  return {
    orders: orders.map(({ file, table, id }) => {
      const lines = live.flatMap((x, i) => x.file === id ? [i] : []);
      return { file, table, lines, done: lines.filter(i => got?.numbers[i]), smart: first(table.columns, 'line') !== undefined };
    }),
    live,
    aside,
    boxes,
    doubts: doubts(boxes),
    packing: packing(live, shorts),
    names: Array.from(names, ([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count),
    rows: form && fill(form, boxes, { shorts, today }),
    missing: form ? missing(form) : [],
    tracks,
    got,
    courier: name,
    uploads,
  };
}

// 받은 파일에 적어 넣을 칸들. [[줄, 칸, 글], …]
export function cellsOf({ table, done }, { live, got, courier }) {
  const { columns, head } = table;
  const [track, by] = [first(columns, 'track'), first(columns, 'courier')];
  const size = columns.length;
  const cells = [];
  const name = (at, text) => head >= 0 && cells.push([head, at, text]);
  const [courierAt, trackAt] = [by ?? (courier && track === undefined ? size : undefined), track ?? (by === undefined && courier ? size + 1 : size)];
  if (track === undefined) {
    by === undefined && courier && name(courierAt, '택배사');
    name(trackAt, '송장번호');
  }
  done.forEach((i) => {
    const line = live[i];
    courier && !line.courier && courierAt !== undefined && cells.push([line.at, courierAt, courier]);
    cells.push([line.at, trackAt, got.numbers[i]]);
  });
  return cells;
}

// 쇼핑몰에 한꺼번에 올리는 파일. 넣은 양식이 없으면 스마트스토어의 네 칸으로 만든다
export function uploadRows({ done }, { live, got, courier, uploads }) {
  const form = uploads[uploads.length - 1] ?? smartForm();
  return { form, rows: fillUpload(form, done.map(i => ({ line: live[i], track: got.numbers[i] })), { courier }) };
}
