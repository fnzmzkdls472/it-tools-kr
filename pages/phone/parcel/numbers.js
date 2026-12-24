// 송장번호의 주인 찾기. 택배사에서 받은 표나 글에서 번호를 읽어, 아직 번호가 없는 주문에 붙인다
import { attach, isTrack, trackOf } from '../../ship/match.js';
import { nameKey } from '../../ship/people.js';
import { moveDay } from '../core/day.js';
import { itemsText, linesOf } from './model.js';

const PHONE = /0\d{1,3}[-. )]{0,2}[\d*]{3,4}[-. ]?[\d*]{4}(?![\d*])/g; // 별표로 가린 것도
const ORDER = /(?:^|[^\d-])(\d{4}-\d{3,})(?![\d-])/g; // 우리 주문 번호 0120-003
const NUMBER = /\d{4}[ -]\d{4}[ -]\d{4}(?:[ -]\d{1,4})?(?!\d)|\d{3,6}(?:-\d{2,7}){1,3}|\d{9,14}/g;
const isPhoneLike = number => /^(?:01\d|02|0[3-7]\d|050\d|080)/.test(number) && number.length < 13;
const numbersIn = line => [...line.matchAll(NUMBER)].map(([x]) => x).filter(x => trackOf(x).length > 8 && isTrack(trackOf(x)) && !isPhoneLike(trackOf(x))); // 여덟 자리는 대표 전화나 날짜다
const OLD = 60; // 보낸 지 이만큼 지난 주문에는 새 번호를 붙이지 않는다

// 번호를 기다리는 주문: 보냈는데 번호가 없는 것과, 아직 보낸 것으로 하지 않은 것
export const waitingFor = (orders, today) => orders.filter(x => !x.track && (!x.sent || x.sent >= moveDay(today, -OLD)) && x.name);

// 글 → 송장 줄들. 한 줄에 이름과 번호가 함께 있거나, 이름 줄 아래에 번호 줄이 있거나, 그 반대다
export function tracksIn(text, orders) {
  const names = [...new Set(orders.map(x => x.name))].sort((a, b) => b.length - a.length);
  const nameIn = line => names.find(x => nameKey(x).length > 1 && nameKey(line).includes(nameKey(x))) ?? '';
  const rows = text.split('\n').map((line, at) => {
    const found = numbersIn(line);
    const rest = found.reduce((left, x) => left.replace(x, ' '), line);
    const bare = rest.replace(PHONE, ' ');
    return { at, found, name: nameIn(rest), phones: rest.match(PHONE) ?? [], ids: [...bare.matchAll(ORDER)].map(([, x]) => x), rest: bare.replace(ORDER, ' ').replace(/^[\s/,.)]+|[\s/,(]+$/g, '') };
  }).filter(x => x.found.length || x.rest);
  const used = new Set();
  const isFree = x => x && !x.found.length && x.name && !used.has(x);
  return rows.flatMap((x, i) => {
    if (!x.found.length) {
      return [];
    }
    const own = x.name || x.phones.length ? x : [rows[i - 1], rows[i + 1]].find(isFree) ?? x;
    used.add(own);
    return x.found.map(number => ({ file: '글', at: x.at, track: trackOf(number), ids: own.ids.map(y => y.replace('-', '')), name: own.name || own.rest.slice(0, 40), phones: own.phones, address: '', item: '', courier: '', day: '' }));
  });
}

// tracks: 송장 줄들, orders: 모든 주문, chosen: { 송장 자리: 주문의 id('' 이면 아무도 아님) }
// → { found: [[주문 id, 번호]], asks: [{ t, track, who: [주문] }], lonely: [송장 줄] }
// 이미 어느 주문에 적은 번호는 뺀다. 이름만 맞아도 그런 분이 하나뿐이면 붙인다. 넣기 전에 사람이 본다
export function place(tracks, orders, { today, chosen = {} }) {
  const known = new Set(orders.flatMap(x => x.track.split(', ')).map(trackOf));
  const list = waitingFor(orders, today);
  const fresh = tracks.map((x, t) => ({ ...x, t })).filter(x => isTrack(x.track) && !known.has(x.track));
  const lines = list.map(x => ({ ...linesOf([x])[0], item: itemsText(x.items) }));
  const { people, asks, lonely, numbers, many } = attach(lines, fresh);
  const all = new Map(list.map(x => [x.id, []]));
  const give = (id, track) => all.get(id).includes(track) || all.get(id).push(track);
  numbers.forEach((track, i) => track && give(list[i].id, track));
  many.filter(x => x.guessed).forEach(({ who, tracks: some }) => people[who].at.forEach(i => some.forEach(n => give(list[i].id, fresh[n].track)))); // 상자가 둘 이상이다
  const open = [];
  asks.forEach(({ t: n, who }) => {
    const { t, track, name } = fresh[n];
    const some = who.flatMap(p => people[p].at.map(i => list[i]));
    if (t in chosen) {
      all.has(chosen[t]) && give(chosen[t], track);
      return;
    }
    some.length === 1 && name && nameKey(some[0].name) === nameKey(name)
      ? give(some[0].id, track)
      : open.push({ ...fresh[n], who: some });
  });
  return { found: [...all].filter(([, some]) => some.length).map(([id, some]) => [id, some.join(', ')]), asks: open, lonely: lonely.map(n => fresh[n]) };
}
