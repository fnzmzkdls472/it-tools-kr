// 자료 하나를 이 휴대폰(localStorage)에 저장하고, 자료 파일로 내보내고 불러온다. 무슨 자료인지는 모른다.
import { clock, today } from './day.js';

const MANY = 10; // 치워 둔 것을 몇 개까지 둘지
const ROOM = 1e6; // 치워 둔 것이 차지할 글자 수. 저장할 자리는 이 사이트의 다른 도구와 나눠 쓴다

function parse(text) {
  try {
    const x = JSON.parse(text);
    return x && typeof x === 'object' ? x : null;
  }
  catch {
    return null;
  }
}

function peek(name) {
  try {
    return localStorage.getItem(name);
  }
  catch {
    return null;
  }
}

// key: 저장할 이름, version: 자료의 판, guide: 자료 파일의 첫 줄(사람이 읽는 말)
// empty(): 처음 자료, clean(읽은 것): 맞는 꼴로 고친 자료
export function openStore({ key, version, guide, empty, clean }) {
  let box = { v: version, data: empty(), changes: 0, filed: '' }; // 파일로 저장한 뒤 바뀐 횟수, 파일로 저장한 날
  let seen = null; // 휴대폰에서 마지막으로 본 글. 이것과 다르면 다른 창에서 고친 것이다
  let trouble = ''; // 'blocked' 저장이 막힘, 'full' 자리가 없음, 'newer' 더 새 판의 자료가 있음
  let tell = () => {}; // trouble 이 바뀌면 부를 것
  const held = {}; // 휴대폰에 저장하지 못해 이 창에만 있는 것

  function worry(next) {
    if (trouble !== next) {
      trouble = next;
      tell();
    }
  }

  // 휴대폰에 적고, 적은 글을 돌려준다. 적지 못했으면 '' 이다
  function write(name, value) {
    const text = JSON.stringify(value);
    try {
      localStorage.setItem(key + name, text);
      return text;
    }
    catch {
      return '';
    }
  }

  // ---- 따로 치워 둔 것: 통째로 바꾸기 전의 자료 { at, box } 와, 도구가 지우면서 맡긴 것 { at, value }. 새것이 앞이다
  function olds() {
    const list = held.old ?? parse(peek(`${key}.old`));
    return Array.isArray(list) ? list : [];
  }

  function setOlds(list) {
    const some = list.slice(0, MANY);
    while (some.length > 1 && JSON.stringify(some).length > ROOM) {
      some.pop();
    }
    let done = write('.old', some);
    while (!done && some.length > 1) { // 자리가 모자라면 옛것부터 버린다
      some.pop();
      done = write('.old', some);
    }
    held.old = done ? undefined : list;
    return Boolean(done);
  }

  const newOld = what => ({ at: Math.max(Date.now(), (olds()[0]?.at ?? 0) + 1), ...what }); // at 은 때이면서 이름이다

  // 지금 쓰는 것을 적는다. 치워 둔 것보다 먼저라서, 자리가 모자라면 치워 둔 것을 keep 개가 남을 때까지 옛것부터 버리며 다시 해 본다
  function put(name, value, keep = 0) {
    let done = write(name, value);
    if (trouble === 'blocked') {
      return done;
    }
    while (!done && olds().length > keep) {
      setOlds(olds().slice(0, -1));
      done = write(name, value);
    }
    return done;
  }

  // ---- 자료
  // 휴대폰에 있는 것이 달라졌으면 다시 읽는다. 저장하지 못한 것이 있을 때는 지금 것을 지킨다
  function pull() {
    const text = peek(key);
    if (text === null || text === seen || trouble === 'full') {
      return false;
    }
    seen = text;
    const next = parse(text);
    if (!next) { // 망가졌으면 따로 치워 두고 이어서 쓴다
      held.broken = { at: Date.now(), text };
      write('.broken', held.broken);
      return false;
    }
    worry(next.v > version ? 'newer' : '');
    if (!trouble) {
      box = { v: version, data: clean(Object(next.data)), changes: Number(next.changes) || 0, filed: String(next.filed ?? '') };
    }
    return true;
  }

  function push() {
    if (trouble === 'newer') {
      return;
    }
    const text = put('', box);
    if (text) {
      if (seen === null) { // 처음 저장할 때, 자료를 함부로 지우지 말아 달라고 브라우저에 부탁한다
        navigator.storage?.persist?.().catch(() => {});
      }
      seen = text;
    }
    worry(text ? '' : trouble || 'full');
  }

  // 자료를 고치고 저장한다. count 는 '많이 바뀌었다' 를 셀 때 몇 번으로 칠지
  function change(edit, count = 1) {
    pull();
    edit(box.data);
    box.changes += count;
    push();
  }

  // 통째로 바꾼다. 지금 자료를 치워 둔 다음에만 바꾸고, 그럴 자리가 없으면 바꾸지 않는다
  // at: 치워 둔 것 가운데 이제 쓸 것이라 목록에서 뺄 것. 돌려주는 값은 지금 자료를 찾을 때 쓸 at 이고, 남길 것이 없었으면 없다
  function swap(next, at) {
    pull();
    if (trouble === 'newer') {
      throw new Error('이 화면이 옛 판이라 바꿀 수 없습니다. 새로 고친 다음 다시 해 주세요.');
    }
    const before = olds();
    const [mine, theirs, none] = [box.data, next.data, empty()].map(data => JSON.stringify(data));
    const copy = mine === none || mine === theirs ? [] : [newOld({ box })]; // 빈 자료는 남기지 않는다
    const others = before.filter(old => !old.box || (old.at !== at && ![mine, theirs].includes(JSON.stringify(old.box.data)))); // 같은 자료는 한 벌만 둔다
    const text = setOlds([...copy, ...others]) && put('', next, copy.length);
    if (!text && trouble !== 'blocked') {
      setOlds(before);
      throw new Error('저장할 자리가 모자라 바꾸지 못했습니다. 지금 자료는 그대로 있습니다.');
    }
    box = next;
    seen = text || seen;
    worry(text ? '' : trouble);
    return copy[0]?.at;
  }

  // 자료 파일의 글을 읽어 지금 자료와 바꾼다. 잘못된 글이면 까닭을 던지고 지금 자료는 그대로 둔다
  // 돌려주는 값: saved 그 글을 저장한 때, old 앞의 자료를 찾을 때 쓸 at
  function load(text) {
    const next = parse(text.slice(Math.max(0, text.indexOf('{'))));
    if (next?.app !== key) {
      throw new Error(text.includes(`"app":"${key}"`)
        ? '끝까지 들어 있지 않거나 망가져서 읽을 수 없습니다. 다른 날 저장한 파일을 고르거나 다시 복사해 주세요. 지금 자료는 그대로 있습니다.'
        : '이 도구에서 저장한 자료가 아닙니다. 다른 것을 골라 주세요. 지금 자료는 그대로 있습니다.');
    }
    if (next.v > version) {
      throw new Error('더 새 판에서 저장한 자료입니다. 이 화면을 새로 고친 다음 다시 불러와 주세요. 지금 자료는 그대로 있습니다.');
    }
    const old = swap({ v: version, data: clean(Object(next.data)), changes: 0, filed: '' });
    return { saved: String(next.saved ?? ''), old };
  }

  // ---- 저장 단추를 누르기 전의 적다 만 것. 화면을 떠나도, 창을 닫아도 남는다
  const drafts = () => held.draft ?? parse(peek(`${key}.draft`)) ?? {};
  function setDraft(name, value) {
    const { [name]: _, ...rest } = drafts();
    const next = value ? { ...rest, [name]: value } : rest;
    held.draft = put('.draft', next) ? undefined : next;
  }

  // 적고 나서 알면 늦으므로, 저장이 되는지 처음에 한 번 본다
  if (peek(key) === null) {
    if (write('.try', 1)) {
      localStorage.removeItem(`${key}.try`);
    }
    else {
      trouble = 'blocked';
    }
  }
  pull();

  return {
    get data() {
      return box.data;
    },
    get trouble() {
      return trouble;
    },
    get changes() {
      return box.changes;
    },
    get filed() {
      return box.filed;
    },
    get olds() {
      return olds();
    },
    get broken() { // 망가져서 읽지 못한 글 { at, text }
      return held.broken ?? parse(peek(`${key}.broken`));
    },
    change,
    load,
    // 치워 둔 자료로 통째로 바꾼다. 지금 자료가 대신 치워진다
    restore(at) {
      const { box: old } = olds().find(x => x.at === at);
      return swap({ ...old, v: version, data: clean(Object(old.data)) }, at);
    },
    // 지우면서 맡긴다. 돌려주는 값은 찾을 때 쓸 at
    stash(value) {
      const old = newOld({ value });
      setOlds([old, ...olds()]);
      return old.at;
    },
    unstash(at) {
      const list = olds();
      setOlds(list.filter(old => old.at !== at));
      return list.find(old => old.at === at)?.value;
    },
    text: () => `${guide}\n${JSON.stringify({ app: key, v: version, saved: `${today()} ${clock()}`, data: box.data })}\n`,
    setFiled(day) {
      box.filed = day;
      box.changes = 0;
      push();
    },
    get drafts() {
      return drafts();
    },
    setDraft,
    // 다른 창에서 고치면 changed 를, 저장이 되다가 안 되거나 안 되다가 되면 worried 를 부른다
    watch(changed, worried) {
      const look = () => pull() && changed();
      addEventListener('storage', event => event.key === key && look());
      addEventListener('pageshow', look);
      document.addEventListener('visibilitychange', look);
      tell = worried;
    },
  };
}
