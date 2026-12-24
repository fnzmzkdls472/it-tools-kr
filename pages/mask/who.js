// 파일에서 찾은 것(session.js 의 info)을 한 줄로 줄인다. 화면(panel.js, cover.js)과 신청을 받는 연장(scripts/ask.mjs)이 함께 쓴다
export const NAMES = { name: '이름', firm: '거래처와 가게 이름', phone: '전화번호', rrn: '주민등록번호', address: '주소', mail: '메일', account: '계좌번호', card: '카드번호', bizno: '사업자등록번호', birth: '생년월일', car: '차량번호', memo: '비밀번호' };
export const LIST = 3; // 서로 다른 것이 이만큼 있으면 여러 사람을 모아 적은 것으로 본다
const SECRET = ['rrn', 'card']; // 하나만 있어도 가릴 것
export const many = x => x.seen.length >= LIST || SECRET.includes(x.kind);

// names: 들어 있는 것, sure: 여러 사람을 모아 적은 파일이다(가게 것만 적힌 양식이 아니다)
export function who(info) {
  return {
    names: info.groups.length ? Array.from(new Set(info.groups.map(x => NAMES[x.kind]))) : info.mixed.count ? ['전화번호나 메일'] : [],
    sure: info.groups.some(many) || info.mixed.count >= LIST,
    done: info.done.length > 0, // 이미 가린 파일이다
  };
}
