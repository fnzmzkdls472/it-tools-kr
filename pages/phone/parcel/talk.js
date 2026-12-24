// 붙여 넣은 글에서 카톡 대화의 틀(이름, 시각, 날짜 줄)을 걷어내고 누가 무엇을 썼는지만 남긴다
import { tidy } from '../../ship/people.js';

const PC = /^\[([^\]]{1,40})\] \[(오전|오후) (\d{1,2}):(\d\d)\] ?(.*)$/;
const PHONE = /^(\d{4})[.년]\s*(\d{1,2})[.월]\s*(\d{1,2})[.일]?,?\s+(오전|오후)?\s*(\d{1,2}):(\d\d),\s*([^:]{1,60}?)\s*:\s?(.*)$/;
const DAY = /^[-\s]*(\d{4})[.년]\s*(\d{1,2})[.월]\s*(\d{1,2})[.일]?\s*[월화수목금토일]요일[-\s]*$/;
const STAMP = /^(?:\d{4}[.년]\s*)?\d{1,2}[.월]\s*\d{1,2}[.일]?,?\s+(?:오전|오후)\s*\d{1,2}:\d\d$/; // 시각만 적힌 줄
const MAC = /(\d{4}-\d\d-\d\d) (\d\d:\d\d):\d\d,"((?:[^"]|"")*)","((?:[^"]|"")*)"/g; // 맥에서 내보낸 표
export const MYSELF = '회원님'; // 안드로이드에서 내보낸 대화는 스스로를 이렇게 적는다
const ROOM = /^(.+?) 님과 카카오톡 대화$/;
const HEAD = /^(?:저장한 날짜|Date Saved)\s*:|카카오톡 대화$/;
const NOTICE = /님(?:이|을|께서)\s?(?:들어왔|나갔|초대|내보냈)|^(?:삭제된 메시지입니다\.?|채팅방 관리자가 메시지를 가렸습니다\.?|메시지가 삭제되었습니다\.?)$/;
const PICTURE = /^(?:사진(?:\s?\d+장)?|<사진[^>]*>|\[사진\]|동영상|이모티콘|\(이모티콘\)|음성메시지|파일:.*)$/;

const two = n => String(n).padStart(2, '0');
const dayOf = (y, m, d) => `${y}-${two(m)}-${two(d)}`;
const timeOf = (half, h, m) => `${two(half ? (Number(h) % 12) + (half === '오후' ? 12 : 0) : h)}:${m}`;

// 글 → { messages: [{ who, day, time, text, picture }], room, framed: 카톡에서 내보낸 모양인지 }. 틀이 없으면 who 가 빈 글 하나다
export function talkOf(text) {
  const messages = [];
  let [day, room, framed] = ['', '', false];
  let last;
  const add = (who, at, time, first) => {
    last = { who: tidy(who), day: at, time, lines: [first] };
    messages.push(last);
    framed = true;
  };
  const whole = String(text).replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
  const table = /^Date,User,Message\n/.test(whole);
  table && Array.from(whole.matchAll(MAC), x => add(x[3].replace(/""/g, '"'), x[1], x[2], x[4].replace(/""/g, '"')));
  (table ? [] : whole.split('\n')).forEach((bare) => {
    const pc = PC.exec(bare);
    const phone = !pc && PHONE.exec(bare);
    const date = !pc && !phone && DAY.exec(bare.trim());
    if (pc) {
      add(pc[1], day, timeOf(pc[2], pc[3], pc[4]), pc[5]);
    }
    else if (phone) {
      day = dayOf(phone[1], phone[2], phone[3]);
      add(phone[7], day, timeOf(phone[4], phone[5], phone[6]), phone[8]);
    }
    else if (date) {
      day = dayOf(date[1], date[2], date[3]);
      last = undefined;
    }
    else if (STAMP.test(bare.trim())) {
      last = framed ? undefined : last;
    }
    else if (ROOM.test(bare.trim()) || HEAD.test(bare.trim())) {
      room = ROOM.exec(bare.trim())?.[1] ?? room;
    }
    else if (NOTICE.test(bare.trim())) {
      last = undefined;
    }
    else if (last) {
      last.lines.push(bare);
    }
    else if (!framed || bare.trim()) {
      last = { who: '', day, time: '', lines: [bare] };
      messages.push(last);
    }
  });
  return {
    messages: messages.map(({ lines, ...x }) => {
      const whole = lines.join('\n').trim();
      return { ...x, text: PICTURE.test(whole) ? '' : whole, picture: PICTURE.test(whole) && /사진/.test(whole) };
    }).filter(x => x.text || x.picture),
    room: tidy(room),
    framed,
  };
}

// 대화에 나온 이름들. 많이 쓴 차례
export function namesOf({ messages }) {
  const count = new Map();
  messages.forEach(({ who }) => who && count.set(who, (count.get(who) ?? 0) + 1));
  return Array.from(count).sort((a, b) => b[1] - a[1]).map(([name]) => name);
}

const minutes = ({ day, time }) => time ? Date.parse(`${day || '2000-01-01'}T${time}:00Z`) / 60000 : Number.NaN;
const APART = 180; // 세 시간 넘게 사이가 뜨면 다른 주문으로 본다

// 한 사람이 이어서 쓴 글을 한 덩어리로 묶는다. 가게가 쓴 글(me)은 뺀다. 사이에 다른 사람의 글이 끼어도 된다
export function speeches({ messages }, me = '') {
  const open = new Map();
  const list = [];
  messages.filter(x => !me || x.who !== me).forEach((x) => {
    const old = open.get(x.who);
    const far = old && (old.day !== x.day || minutes(x) - old.at > APART);
    if (!old || far) {
      const one = { who: x.who, day: x.day, at: minutes(x), texts: [], pictures: 0 };
      open.set(x.who, one);
      list.push(one);
    }
    const one = open.get(x.who);
    one.at = minutes(x);
    x.text ? one.texts.push(x.text) : (one.pictures += 1);
  });
  return list;
}
