// 쓰던 엑셀 파일을 골라서 쓰는 도구 넷. 첫 화면, 무료 엑셀 쪽, 서로의 아래쪽에 같은 이름으로 나온다
const TOOLS = [
  ['/excel/check', '틀린 칸과 느린 까닭 찾기'],
  ['/excel/repair', '안 열리는 엑셀 파일 살리기'],
  ['/excel/csv', 'CSV 한글 깨짐 고치기'],
  ['/excel/mask', '보내기 전에 이름과 번호 가리기'],
];

// own: 지금 보고 있는 쪽의 주소(저를 가리키지 않는다). wide: 컴퓨터에서 두 줄로 늘어놓는다
export function excelTools(own, wide) {
  return `<div class="links"${wide ? '' : ' style="grid-template-columns:1fr"'}>${TOOLS.filter(([path]) => path !== own).map(([path, name]) => `<a href="${path}">${name}</a>`).join('')}</div>`;
}
