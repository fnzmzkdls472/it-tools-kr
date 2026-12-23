// 빈 양식에서 가게 이름이나 전화번호를 미리 찍을 수 있는 자리. 양식의 태그에 표시해 두면, 만들 때 재어서 pages/papers-own.json 에 적는다.
// 찍는 일은 휴대폰에서 한다(pages/phone/papers). 양식의 모양은 바뀌지 않는다.
// what: name 가게 이름, tel 전화번호, addr 주소, owner 대표자, bizno 사업자등록번호, permit 그 밖의 등록번호, mail 전자우편, all 이름과 전화번호와 주소.
//       한 자리에 둘을 함께 찍을 때는 'name owner' 처럼 띄어 적는다
// more: pt 글자 크기, keep 칸에 찍힌 말(인)을 남길지, low 아래로 넓힐 높이(mm), wide 너비(mm)
export const own = (what, more = {}) => ` data-own="${what}"${Object.entries(more).map(([key, value]) => ` data-${key}="${value}"`).join('')}`;

// 양식에는 아무것도 그리지 않고 자리만 잡아 두는 곳. 안내문의 맨 아래 가운데에 쓴다
export const room = (what, style, more) => `<i${own(what, more)} data-room style="position:absolute;border:0;${style}"></i>`;

// 브라우저 안에서 돈다. 표시해 둔 자리를 mm 로 잰다. 쪽의 왼쪽 위가 0 이다
export function places() {
  const MM = 25.4 / 96;
  const round = n => Math.round(n * MM * 100) / 100;
  return [...document.querySelectorAll('.page')].flatMap((page, at) => {
    const base = page.getBoundingClientRect();
    return [...page.querySelectorAll('[data-own]')].map((el) => {
      const { own: what, pt, keep, low, wide, room, look } = el.dataset;
      const style = getComputedStyle(el);
      const size = pt ? pt * 96 / 72 : Number.parseFloat(style.fontSize);
      let { left, top, right, bottom } = el.getBoundingClientRect();
      const line = el.tagName === 'I' && room === undefined; // 밑줄이다. 그 위에 찍는다
      if (line) {
        bottom -= Number.parseFloat(style.borderBottomWidth) + 1;
        top = bottom - size * 1.4;
      }
      else if (el.tagName === 'DIV') { // 표 밖에 찍힌 말이다. 그 말을 덮고 찍는다
        left -= 1;
      }
      else if (room === undefined) { // 표의 칸이다. 테두리 안쪽에 찍는다
        left += Math.max(Number.parseFloat(style.paddingLeft), 4);
        right -= 3;
        top += 2;
        bottom -= 2;
      }
      if (keep !== undefined) { // 오른쪽 끝에 찍힌 말의 앞까지만 쓴다
        const words = document.createRange();
        words.selectNodeContents(el);
        right = words.getBoundingClientRect().left - 4;
      }
      bottom += (low ?? 0) / MM;
      right = wide ? left + wide / MM : right;
      return {
        page: at,
        what,
        x: round(left - base.left),
        y: round(top - base.top),
        w: round(right - left),
        h: round(bottom - top),
        size: round(size),
        ...(line || room !== undefined ? { mid: true } : {}), // 가운데에 맞춘다
        ...(look ? { look } : {}),
      };
    });
  });
}
