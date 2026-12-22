// 휴대폰에서 바로 쓰는 서류. 다 만들고 확인한 것만 적는다.
// 여기에 적으면 첫 화면, 메뉴, 엑셀 쪽의 안내, 없는 쪽 안내, 사이트맵에 함께 나온다.
// { path, name, line, input, output, excel: 같은 일을 하는 엑셀의 key(없으면 뺀다), page: 쪽을 만드는 함수 }
// page 는 () => import('./phone/이름.mjs').then(m => m.page()) 처럼 그때 불러온다. 위에서 import 하면 lib.mjs 와 서로 물려 멈춘다.
export const PHONES = [];
