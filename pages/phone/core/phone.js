// 전화번호. 적은 글 그대로 다룬다
export const digits = text => text.replace(/\D/g, '');

// 숫자만 적어도 010-1234-5678 꼴로 바꾼다. 모르는 꼴이면 적은 대로 둔다
export function phoneText(text) {
  const found = text.replace(/[\s-]/g, '').match(/^(?:(1\d{3})|(010)(\d{4})|(02|05\d\d|0(?!10)\d\d)(\d{3,4}))(\d{4})$/);
  return found ? found.slice(1).filter(Boolean).join('-') : text.trim();
}
export const isMobile = phone => /^(?:010\d{8}|01[16-9]\d{7,8})$/.test(digits(phone));
const isShort = phone => digits(phone).startsWith('010') && !isMobile(phone); // 010 번호인데 숫자가 모자라거나 남는다
export const doubt = phone => (isShort(phone) ? '010 번호는 숫자가 모두 11개입니다. 다시 보세요.' : ''); // 칸을 떠날 때 보일 말. 막지는 않는다
