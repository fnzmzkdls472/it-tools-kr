// 줄과 사람에 붙는 번호. 한꺼번에 여러 개를 만들어도 겹치지 않게 하나씩 올라가는 수를 넣는다
let made = 0;
export const newId = () => [Date.now(), made++, Math.floor(Math.random() * 1e6)].map(n => n.toString(36)).join('-');
