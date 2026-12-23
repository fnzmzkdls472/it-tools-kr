// 안내문의 모양: 색 여덟 가지, 글씨 네 가지, 크기 세 가지
import { WIDE } from './brush.js';

// bg 바탕, ink 글, sub 작은 글, accent 돋보이는 것, card 표를 올리는 종이(cardInk, cardSub, line 은 그 위의 글과 줄),
// mark 쉬는 날(markInk 는 그 위의 글), sun 과 sat 은 달력의 빨간 날과 토요일, dress 는 꾸밈
export const COLORS = {
  cream: { name: '크림', bg: '#FBF3E4', ink: '#3F2A1D', sub: '#7D6250', accent: '#C04A32', card: '#FFFFFF', cardInk: '#3F2A1D', cardSub: '#7D6250', line: '#EADBC3', mark: '#C04A32', markInk: '#FFFFFF', sun: '#C93A2B', sat: '#2C62B8', dress: 'awning' },
  white: { name: '하양', bg: '#FFFFFF', ink: '#1B1B1F', sub: '#5F5F6B', accent: '#CC2F26', card: '#FFFFFF', cardInk: '#1B1B1F', cardSub: '#5F5F6B', line: '#DCDCE3', mark: '#CC2F26', markInk: '#FFFFFF', sun: '#CC2F26', sat: '#2C62B8', dress: 'frame' },
  green: { name: '초록', bg: '#1F4D3A', ink: '#FAF3DF', sub: '#C9DACD', accent: '#F2C14E', card: '#FAF3DF', cardInk: '#1F3B2E', cardSub: '#5C7466', line: '#DDD3B5', mark: '#1F4D3A', markInk: '#F2C14E', sun: '#C0392B', sat: '#2A5CA8', dress: 'inner' },
  sky: { name: '하늘', bg: '#CFE6FA', ink: '#143257', sub: '#44658C', accent: '#D94F36', card: '#FFFFFF', cardInk: '#143257', cardSub: '#4C6A8E', line: '#D5E3F2', mark: '#D94F36', markInk: '#FFFFFF', sun: '#C93A2B', sat: '#2C62B8', dress: 'clouds' },
  pink: { name: '분홍', bg: '#FADADF', ink: '#5B1E2D', sub: '#8C4A5B', accent: '#C5364F', card: '#FFFFFF', cardInk: '#5B1E2D', cardSub: '#8C4A5B', line: '#F3D3D8', mark: '#C5364F', markInk: '#FFFFFF', sun: '#C93A2B', sat: '#2C62B8', dress: 'dots' },
  black: { name: '까망', bg: '#17181C', ink: '#FFFFFF', sub: '#B4B6C0', accent: '#F7D046', card: '#26282F', cardInk: '#FFFFFF', cardSub: '#B4B6C0', line: '#43464F', mark: '#F7D046', markInk: '#17181C', sun: '#FF8F80', sat: '#9CC0FF', dress: 'rule' },
  gray: { name: '흑백', bg: '#FFFFFF', ink: '#1B1B1F', sub: '#5F5F6B', accent: '#3A3A42', card: '#FFFFFF', cardInk: '#1B1B1F', cardSub: '#5F5F6B', line: '#CFCFD6', mark: '#3A3A42', markInk: '#FFFFFF', sun: '#5F5F6B', sat: '#5F5F6B', dress: 'thin' },
  red: { name: '빨강', bg: '#A8231C', ink: '#FFF3DC', sub: '#F6D2BF', accent: '#F6CF6B', card: '#FFF6E5', cardInk: '#5A1712', cardSub: '#8A4A3F', line: '#EBD6B5', mark: '#A8231C', markInk: '#FFF3DC', sun: '#C0392B', sat: '#2A5CA8', dress: 'moon' },
};

// 글씨. file 이 있으면 그것을 고를 때 받는다. faces 는 brush.js 를 보라
const phone = { body: ['', 400], bold: ['', 700] };
export const FONTS = {
  jua: { name: '둥글게', file: 'round.woff2', faces: { head: ['TL Round', 400], body: ['TL Round', 400], bold: ['TL Round', 400] } },
  black: { name: '굵게', file: 'thick.woff2', faces: { head: ['TL Thick', 400], ...phone } },
  batang: { name: '단정하게', file: 'batang.woff2', faces: { head: ['TL Batang', 400], body: ['TL Batang', 400], bold: ['TL Batang', 400] } },
  plain: { name: '반듯하게', faces: { head: ['', 800], ...phone } },
};

// 크기. high 는 너비를 1080 으로 볼 때의 높이, top 과 bottom 은 비워 둘 곳(인스타그램 스토리는 위아래가 단추에 가린다)
export const SIZES = {
  square: { name: '네모', line: '인스타그램, 네이버, 카카오톡에 올릴 때', high: 1080, top: 64, bottom: 56 },
  tall: { name: '세로', line: '인스타그램 스토리에 올릴 때', high: 1920, top: 230, bottom: 230 },
  a4: { name: 'A4', line: '종이로 뽑아 문에 붙일 때', high: WIDE * 297 / 210, top: 96, bottom: 84 },
};
