// 사진. 접수증에는 번호만 적고, 사진은 이 휴대폰의 다른 자리(IndexedDB)에 둔다. 글보다 훨씬 커서 한데 둘 수 없다
import { newId } from '../core/id.js';
import { disk, memory } from '../form/box.js';
import { loadImage, shrink } from '../form/photo.js';

const LONG = 1000; // 긴 쪽의 점 수. 흠을 크게 볼 수 있을 만큼
const DAY = 864e5;
let box; // 여는 중이거나 연 자리
let blocked = false;

function open() {
  return box ??= disk('too-liz.claim').catch(() => {
    blocked = true;
    return memory();
  });
}

// 창을 닫으면 사진이 사라지는 브라우저인지. 사진을 한 장 넣어 본 다음에 안다
export const isBlocked = () => blocked;

// 고른 파일을 줄여서 넣고 번호를 돌려준다
export async function addPhoto(file) {
  const src = await shrink(file, LONG);
  const id = newId();
  try {
    await (await open()).write([['pictures', id, src]]);
  }
  catch {
    throw new Error('사진을 넣을 자리가 모자랍니다. 지난 접수증을 지운 다음 다시 넣어 주세요.');
  }
  return id;
}

// 사진의 주소. 이 휴대폰에 없으면 '' 이다
export const srcOf = async id => (await (await open()).get('pictures', id).catch(() => '')) ?? '';

// 그림에 넣을 수 있게 연 사진들. 이 휴대폰에 없는 것은 건너뛴다
export async function imagesOf(ids) {
  const found = await Promise.all(ids.map(async id => loadImage(await srcOf(id)).catch(() => null)));
  return found.filter(Boolean);
}

// 어느 접수증에도 없는 사진을 지운다. 방금 뺀 것은 되돌릴 수 있게 하루 동안 그대로 둔다. 번호의 앞이 넣은 때다
export async function sweep(used, now = Date.now()) {
  const place = await open();
  const left = (await place.keys('pictures')).filter(id => !used.has(id) && Number.parseInt(id, 36) < now - DAY);
  if (left.length) {
    await place.write(left.map(id => ['pictures', id]));
  }
}
