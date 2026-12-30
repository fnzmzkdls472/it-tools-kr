// 급여대장에 적을 수 있는 만큼. 출퇴근 기록을 세는 쪽(clock/hand.js)도 보아야 해서 자료의 모양(model.js)과 따로 둔다
export const FIRST = '2026-12'; // 요율과 공휴일이 들어 있는 달
export const LAST = '2027-12';
export const MANY = { people: 20, free: 2, extra: 4 }; // 한 달에 모두 몇 분까지, 그 가운데 값을 치르지 않아도 되는 분, 이달에만 있는 돈은 몇 가지까지
