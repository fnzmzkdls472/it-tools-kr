// 이 휴대폰에 저장된 접수증과 가게 정보
import { openStore } from '../core/store.js';
import { clean, empty } from './model.js';
import { sweep } from './photos.js';

export const store = openStore({
  key: 'too-liz.claim',
  version: 1,
  guide: 'too-liz.com 휴대폰 세탁·수리 접수증에 적은 것을 보관하는 글입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 것이 사라졌을 때, too-liz.com/phone/claim-ticket 에서 \'전에 쓰던 자료 불러오기\'로 다시 넣습니다. 사진은 들어 있지 않습니다.',
  empty,
  clean,
});

export const ticketOf = id => store.data.tickets.find(ticket => ticket.id === id);

// 접수증 하나를 넣거나 고친다. 돌려주는 것은 되돌리는 함수
export function putTicket(ticket) {
  const old = ticketOf(ticket.id);
  store.change(({ tickets }) => {
    const at = tickets.findIndex(({ id }) => id === ticket.id);
    tickets.splice(at < 0 ? tickets.length : at, 1, ticket);
  });
  return () => (old ? putTicket(old) : dropTicket(ticket.id));
}

// 몇 가지만 고친다. 다른 창에서 지웠으면 아무 일도 하지 않는다
export function edit(id, values, count = 1) {
  const old = ticketOf(id);
  if (!old) {
    return () => {};
  }
  const before = Object.fromEntries(Object.keys(values).map(key => [key, old[key]]));
  store.change(data => Object.assign(data.tickets.find(ticket => ticket.id === id) ?? {}, values), count);
  return () => edit(id, before, count);
}

export function dropTicket(id) {
  const at = store.data.tickets.findIndex(ticket => ticket.id === id);
  const old = store.data.tickets[at];
  store.change(data => (data.tickets = data.tickets.filter(ticket => ticket.id !== id)));
  return () => old && store.change(({ tickets }) => tickets.splice(at, 0, old));
}

// 찾아간 지 오래된 것을 모두 지운다. before 보다 앞서 찾아간 것이다
export function dropBefore(before) {
  const old = store.data.tickets;
  store.change(data => (data.tickets = data.tickets.filter(({ out }) => !out || out >= before)));
  return () => store.change(data => (data.tickets = [...old.filter(({ id }) => !data.tickets.some(ticket => ticket.id === id)), ...data.tickets]));
}

// 쓰이지 않는 사진을 치운다. 자료를 제대로 읽었을 때만 한다. 읽지 못했으면 어느 사진이 쓰이는지 알 수 없다
export async function tidy() {
  if (store.trouble || store.broken) {
    return;
  }
  const boxes = [store.data, ...store.olds.map(({ box }) => box?.data)];
  const kept = [...boxes.flatMap(data => data?.tickets ?? []), ...Object.values(store.drafts)].flatMap(({ photos }) => photos ?? []);
  await sweep(new Set(kept)).catch(() => {}); // 다음에 열 때 다시 한다
}
