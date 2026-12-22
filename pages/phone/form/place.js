// 칸의 종류마다 화면에 놓을 것. get() 은 지금 값, put(값) 은 저장하기. id 는 서류이고, 우리 정보의 칸이면 없다
// 놓은 것에는 say(할 말, 빨갛게) 가 있고, 셈이 바뀔 때마다 부를 update(모든 값) 이 있기도 하다
import { matches } from './calc.js';
import { make } from './field.js';
import { fixedList, lineList } from './lines.js';
import { imageField, photoField, sealField } from './photos.js';
import { us } from './state.js';

const KINDS = {
  rows: (field, get, put, id) => (field.fixed ? fixedList(field, get, put) : lineList(field, id)),
  photo: (field, get, put, id) => photoField(field, id, get, put),
  image: (field, get, put) => imageField(field, get(), put),
  seal: (field, get, put) => sealField(field, get(), put, () => us()['대표자'] || us()['상호'] || ''), // 이런 이름의 칸이 있으면 도장에 새길 이름으로 먼저 넣어 준다
};

export const place = (field, get, put, id) => (KINDS[field.type] ?? ((_, get, put) => make(field, get(), put)))(field, get, put, id);

// 지금 보일 칸만 보이고, 셈한 값을 새로 적는다
export function update(fields, rows, all) {
  fields.forEach(({ name, when, quiet }) => {
    const row = rows.get(name);
    row.hidden = Boolean(quiet) || !matches(when, all);
    row.update?.(all);
  });
}
