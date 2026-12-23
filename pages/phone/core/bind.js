// 나눈 쪽에 머리와 쪽 번호를 얹어 A4 서류로 묶는다. 표는 table.js 로 만든다. 무슨 서류인지는 모른다
import { A4 } from './paper.js';
import { SUB } from './stack.js';
import { flow, paint } from './table.js';

const HOME = 'https://too-liz.com';
export const [LEFT, TOP] = [13, 12];
export const WIDE = A4.w - LEFT * 2;
export const FOOT = 17; // 맨 아래에서 이만큼은 쪽 번호 자리다
export const FLAT = { w: A4.h, h: A4.w }; // 눕힌 A4
export const [SIDE, BROAD] = [12, FLAT.w - 24];

// open: 첫 쪽의 제목 { height, draw(붓) }, name: 다음 쪽의 머리에 적을 말, path: 작은 글씨를 누르면 열릴 곳
// foot: 작은 글씨를 넣을지, photo(번호): 사진을 여는 약속. 사진이 든 쪽은 그릴 때 연다
export function bind(blocks, { sheet = A4, left = LEFT, wide = WIDE, open, name, foot, path, photo }) {
  const pages = flow(blocks, page => TOP + (page ? 8 : open.height), sheet.h - FOOT);
  return {
    height: Number.POSITIVE_INFINITY,
    sheet,
    pages: pages.map((list, number) => async (brush) => {
      const ids = list.flatMap(({ photos = [] }) => photos);
      const found = new Map(await Promise.all(ids.map(async id => [id, await photo(id)])));
      number ? brush.text(name, left, TOP - 1, wide - 20, 6, { size: 9, color: SUB, pad: 0 }) : open.draw(brush);
      paint(brush, list, left, wide, found);
      const at = sheet.h - 12;
      pages.length > 1 && brush.text(`${number + 1} / ${pages.length}`, left, at, wide, 5, { size: 9, color: SUB, align: 'center', pad: 0 });
      foot && brush.text('too-liz.com에서 만든 서류입니다', left, at, wide, 5, { size: 8.5, color: SUB, align: 'right', pad: 0, link: HOME + path });
    }),
  };
}
