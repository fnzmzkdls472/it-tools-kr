// 적은 서류를 이 휴대폰(IndexedDB)에 저장하고, 자료 파일로 내보내고 불러온다. 무슨 양식인지는 모른다.
// 서류 하나는 { id, v: 양식의 판, made: 처음 쓴 때, at: 마지막으로 고친 때, values: { 칸: 값 }, sent: 보낸 날 }
// 사진은 커서 따로 둔다. 목록을 볼 때마다 모두 꺼내거나, 글자 하나를 적을 때마다 다시 저장하지 않으려는 것이다.
import { disk, memory } from './box.js';

const NEAR = 3; // 사진까지 꺼내 둘 서류의 수
const PIECE = 1 << 20; // 자료 파일을 한 번에 읽을 만큼
const APP = 'too-liz.form';
const FILE = 1; // 자료 파일의 판

const isPicture = value => [value].flat().some(one => typeof one === 'string' && one.startsWith('data:image/'));
const hasPicture = line => Boolean(line) && typeof line === 'object' && Object.values(line).some(isPicture);
// 적은 값을 [글과 숫자, 사진] 으로 나눈다. 줄 표의 줄에 든 사진은 줄의 차례대로 [{ 칸: 사진 }, {}, …] 이다
function split(values) {
  const [light, heavy] = [{}, {}];
  for (const [name, value] of Object.entries(values)) {
    if (isPicture(value)) {
      heavy[name] = value;
    }
    else if (Array.isArray(value) && value.some(hasPicture)) {
      const lines = value.map(split);
      [light[name], heavy[name]] = [0, 1].map(i => lines.map(line => line[i]));
    }
    else {
      light[name] = value;
    }
  }
  return [light, heavy];
}
// 나눈 것을 다시 합친다. 사진을 아직 꺼내지 않았으면 글과 숫자만 나온다
function join(light, heavy = {}) {
  const lines = Object.entries(heavy).filter(([, value]) => !isPicture(value)).map(([name, list]) => [name, (light[name] ?? []).map((line, i) => ({ ...line, ...list[i] }))]);
  return { ...light, ...heavy, ...Object.fromEntries(lines) };
}
const isThing = one => Boolean(one) && typeof one === 'object';
const same = (a, b) => a === b || (isThing(a) && isThing(b) && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key => same(a[key], b[key])));

const wrong = text => new Error(`${text} 지금 있는 서류는 그대로입니다.`);
const BROKEN = '파일이 망가져서 읽을 수 없습니다. 다른 날 보관한 파일을 골라 주세요.';
const OTHER = '여기서 보관한 파일이 아닙니다. 다른 파일을 골라 주세요.';

// 파일을 한 줄씩 읽는다. 사진이 많으면 파일이 커서, 한꺼번에 읽으면 휴대폰이 버티지 못한다
async function* linesOf(file) {
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let rest = '';
  for (let at = 0; at < file.size; at += PIECE) {
    const piece = await file.slice(at, at + PIECE).arrayBuffer().catch(() => { // 클라우드에만 있는 파일은 여기서 막히기도 한다
      throw wrong('파일을 읽지 못했습니다. 파일을 휴대폰에 저장한 다음 다시 골라 주세요.');
    });
    let text;
    try {
      text = decoder.decode(piece, { stream: true });
    }
    catch { // 컴퓨터에서 다른 글자(cp949)로 다시 저장했거나, 글이 아닌 파일이다
      throw wrong(at || new TextDecoder().decode(piece).includes(APP) ? BROKEN : OTHER);
    }
    const lines = (rest + text).split('\n');
    rest = lines.pop();
    yield * lines;
  }
  yield rest;
}

// 자료 파일의 자료들. 먼저 파일의 머리({ form, count, us, … }), 그다음 서류가 하나씩 나온다
async function* read(file) {
  let head = false;
  for await (const line of linesOf(file)) {
    if (!line.startsWith('{')) { // 첫 줄은 사람이 읽는 말, 끝줄은 빈 줄이다
      continue;
    }
    let one;
    try {
      one = JSON.parse(line);
    }
    catch {
      throw wrong(head || line.includes(`"app":"${APP}"`) ? BROKEN : OTHER);
    }
    if (!head && one.app !== APP) {
      break;
    }
    head = true;
    yield one;
  }
  if (!head) {
    throw wrong(OTHER);
  }
}

const isDoc = ({ id, made, at, values, sent }) => typeof id === 'string' && [made, at].every(Number.isFinite) && values && typeof values === 'object' && (!sent || typeof sent.day === 'string');

// name: 저장할 이름. 양식마다 달라야 서류가 섞이지 않는다. hold: 저장하지 않고 들고만 있을지. tell: trouble 이 바뀌면 부를 것
export async function openKeep(name, { hold = false, tell } = {}) {
  const failed = new Map(); // 자리가 없어 아직 저장하지 못한 것. 다음에 저장할 때 함께 다시 해 본다
  const pictures = new Map(); // 꺼내 둔 사진
  let docs = new Map(); // 사진을 뺀 서류들
  let rest = {}; // 우리 정보처럼 서류가 아닌 것
  let trouble = ''; // 'blocked' 저장이 막힘, 'full' 자리가 없음
  let seen = null; // 마지막으로 본 표시. 이것과 다르면 다른 창에서 고친 것이다
  let turned = () => {}; // 다른 창에서 고친 것을 다시 읽었을 때 부를 것
  let box;

  const peek = () => {
    try {
      return localStorage.getItem(name);
    }
    catch {
      return null;
    }
  };

  const now = { docs: id => docs.get(id), pictures: id => pictures.get(id), rest: key => rest[key] };

  // 휴대폰에 있는 것을 다시 읽는다. 아직 저장하지 못한 것은 지금 것을 지킨다
  async function pull() {
    const was = peek(); // 읽는 사이에 다른 창이 또 고치면 다음에 다시 읽게, 읽기 전에 본다
    const [saved, more] = [await box.all('docs'), await box.all('rest')];
    const near = [...pictures.keys()].filter(id => !failed.has(`pictures ${id}`));
    const again = await Promise.all(near.map(id => box.get('pictures', id)));
    near.forEach((id, i) => pictures.set(id, again[i] ?? {}));
    const mine = want => [...failed.values()].filter(([store]) => store === want).map(([, key]) => [key, now[want](key)]);
    docs = new Map([...saved, ...mine('docs')]);
    docs.forEach((doc, id) => doc || docs.delete(id)); // 휴대폰에서 아직 지우지 못한 것
    rest = Object.fromEntries([...more, ...mine('rest')]);
    seen = was;
  }

  async function catchUp() {
    if (peek() !== seen) {
      await pull();
      turned();
    }
  }

  try {
    box = hold ? memory() : await disk(name);
    await pull();
  }
  catch {
    trouble = 'blocked';
    box = memory();
  }

  // 다른 창과 쪽의 첫머리가 보는 표시. 서류가 몇 장인지와 언제 저장했는지만 적는다
  function mark() {
    if (hold || trouble === 'blocked') {
      return;
    }
    try {
      localStorage.setItem(name, `${docs.size} ${Date.now()}`);
    }
    catch {}
    seen = peek();
  }

  // 저장한다. 지우는 것을 먼저 따로 한다. 자리가 꽉 찼을 때 한꺼번에 하면, 넣지 못하는 것에 걸려 지우지도 못한다
  async function write(...list) {
    const left = new Map([...failed, ...list.map(one => [one.join(' '), one])]);
    failed.clear();
    const was = trouble;
    const save = async (part) => {
      if (part.length) {
        await box.write(part.map(([store, key]) => [store, key, now[store](key)]));
        part.forEach(one => left.delete(one.join(' ')));
        mark();
      }
    };
    try {
      await save([...left.values()].filter(([store, key]) => now[store](key) === undefined));
      await save([...left.values()]);
      trouble = trouble === 'full' ? '' : trouble;
    }
    catch {
      left.forEach((one, key) => failed.set(key, one));
      trouble = 'full';
    }
    if (trouble !== was) {
      tell?.();
    }
  }

  // 사진까지 꺼내 둔다. 화면을 그리기 전에 부른다
  // 가려진 창에서도 부른다. 늦게 줄어든 사진을 넣을 때, 그 사이에 다른 창에서 받은 서명을 옛 것으로 덮으면 안 된다
  async function open(id) {
    await catchUp();
    const own = pictures.get(id) ?? await box.get('pictures', id) ?? {};
    pictures.delete(id);
    pictures.set(id, own);
    [...pictures.keys()].slice(0, -NEAR).filter(old => !failed.has(`pictures ${old}`)).forEach(old => pictures.delete(old));
  }

  function put(doc) {
    const [light, heavy] = split(doc.values);
    const still = pictures.has(doc.id) && same(pictures.get(doc.id), heavy);
    if (!docs.size && !hold) { // 처음 저장할 때, 자료를 함부로 지우지 말아 달라고 브라우저에 부탁한다
      navigator.storage?.persist?.().catch(() => {});
    }
    docs.set(doc.id, { ...doc, values: light });
    pictures.set(doc.id, heavy);
    return write(['docs', doc.id], ...(still ? [] : [['pictures', doc.id]]));
  }

  function remove(id) {
    docs.delete(id);
    pictures.delete(id);
    return write(['docs', id], ['pictures', id]);
  }

  function set(key, value) {
    rest[key] = value;
    return write(['rest', key]);
  }

  // 자료 파일로 만들 글. 첫 줄은 사람이 읽는 말(guide), 그 아래는 한 줄에 자료 하나. title 은 양식의 이름, more 는 함께 담을 것
  async function pack({ guide, title, ...more }) {
    const parts = [`\uFEFF${guide}\n${JSON.stringify({ app: APP, file: FILE, form: name, title, count: docs.size, ...more })}\n`];
    for (const doc of docs.values()) { // 한 장씩 덩어리로 바꿔야 글자로 들고 있는 동안의 메모리가 쌓이지 않는다
      const values = join(doc.values, pictures.get(doc.id) ?? await box.get('pictures', doc.id));
      parts.push(new Blob([`${JSON.stringify({ ...doc, values })}\n`]));
    }
    return parts;
  }

  // 자료 파일의 서류를 지금 것에 더한다. 같은 서류가 있으면 나중에 고친 것을 남긴다. 돌려주는 값은 새로 들어온 장 수
  async function load(file) {
    const isNew = one => !(docs.get(one.id)?.at >= one.at);
    let head;
    let count = 0;
    let fresh = 0;
    for await (const one of read(file)) { // 먼저 끝까지 읽어 보고, 온전할 때만 넣는다
      if (!head) {
        head = one;
        if (head.form !== name) {
          throw wrong(`다른 양식(${head.title})에서 보관한 파일입니다. 그 양식의 화면에서 불러와 주세요.`);
        }
        if (head.file > FILE) {
          throw wrong('더 새 판에서 보관한 파일입니다. 이 화면을 새로 고친 다음 다시 불러와 주세요.');
        }
        continue;
      }
      count += isDoc(one) ? 1 : Number.NaN;
      fresh += isNew(one) ? 1 : 0;
    }
    if (count !== head.count) {
      throw wrong(BROKEN);
    }

    const us = Object.fromEntries(Object.entries(head.us ?? {}).filter(([key]) => ['', null].includes(rest.us?.[key] ?? null))); // 우리 정보는 비어 있던 칸만 채운다
    const full = wrong('휴대폰에 자리가 모자라 불러오지 못했습니다.');
    if (fresh) { // 같은 파일을 또 고른 것이면, 앞에 불러온 것을 뺄 수 있게 그대로 둔다
      const old = (await box.all('before')).map(([key]) => ['before', key]);
      await box.write([...old, ['before', 'us', us]]).catch(() => {
        throw full;
      });
      rest.loaded = Date.now();
    }
    try {
      for await (const one of read(file)) {
        if (one.app || !isNew(one)) {
          continue;
        }
        const old = docs.get(one.id);
        const before = old && { ...old, values: join(old.values, await box.get('pictures', one.id)) };
        const [values, heavy] = split(one.values);
        await box.write([['docs', one.id, { ...one, values }], ['pictures', one.id, heavy], ['before', one.id, { at: one.at, before }]]);
        docs.set(one.id, { ...one, values });
        pictures.delete(one.id);
      }
    }
    catch {
      await restore();
      throw full;
    }
    Object.assign(rest, { us: { ...rest.us, ...us }, forms: { ...head.forms, ...rest.forms } });
    await write(['rest', 'us'], ['rest', 'forms'], ['rest', 'loaded']);
    return fresh;
  }

  // 불러오기 전으로 되돌린다. 불러온 뒤에 고친 것은 남긴다. 휴대폰마다 시계가 달라서, 불러온 때가 아니라 불러온 것과 같은지로 가린다
  // 더해진 것을 먼저 지운다. 자리가 모자라 불러오다 만 것이면, 그래야 나머지를 되돌릴 자리가 난다
  async function restore() {
    const old = await box.all('before');
    for (const [key, one] of old.sort(([, a], [, b]) => Boolean(a.before) - Boolean(b.before))) {
      if (key === 'us') {
        await set('us', Object.fromEntries(Object.entries(rest.us ?? {}).filter(([name, value]) => value !== one[name])));
      }
      else if (docs.get(key)?.at === one.at) {
        await (one.before ? put(one.before) : remove(key));
      }
    }
    await set('loaded', undefined);
    await box.write(old.map(([key]) => ['before', key]));
  }

  return {
    get docs() {
      return docs;
    },
    get rest() {
      return rest;
    },
    get trouble() {
      return trouble;
    },
    open,
    isOpen: id => pictures.has(id),
    whole: id => join(docs.get(id).values, pictures.get(id)),
    put,
    remove,
    set,
    pack,
    load,
    restore,
    // 다른 창에서 고쳤으면 다시 읽고 run 을 부른다
    watch(run) {
      turned = run;
      const look = () => document.visibilityState === 'visible' && catchUp();
      addEventListener('pageshow', look);
      addEventListener('focus', look);
      document.addEventListener('visibilitychange', look);
    },
  };
}
