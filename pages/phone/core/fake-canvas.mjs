// 시험할 때만 쓴다. 글자 너비를 어림하는 가짜 캔버스. 그린 글을 모아 둔다
export function fakeCanvas() {
  const drawn = [];
  return {
    drawn,
    font: '',
    measureText(str) {
      const size = Number.parseFloat(this.font.split(' ')[1]);
      return { width: [...str].reduce((sum, c) => sum + (c > '\u1100' ? 0.92 : ' ,.'.includes(c) ? 0.28 : 0.56) * size, 0) };
    },
    fillRect() {},
    fillText(str, x, y, max) {
      drawn.push({ str, x, y, max, width: this.measureText(str).width, size: Number.parseFloat(this.font.split(' ')[1]), align: this.textAlign, color: this.fillStyle });
    },
  };
}
