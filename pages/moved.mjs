// 옛 주소와 / 가 붙은 주소를 보내는 목록(_redirects)의 차례.
// Cloudflare 는 * 나 : 가 든 줄을 한 번 만나면 그 뒤의 줄을 모두 같은 종류로 세고, 그것이 100줄을 넘으면 나머지를 말없이 버린다.
// 그래서 그런 줄은 맨 뒤에 모은다. 그러면 앞의 줄은 2,000개까지 된다.
export const MOST = { plain: 2000, open: 100 };
const isOpen = line => /[*:]/.test(line.split(' ')[0]);

export function inOrder(lines) {
  const plain = lines.filter(line => !isOpen(line));
  const open = lines.filter(isOpen);
  if (plain.length > MOST.plain || open.length > MOST.open) {
    throw new Error(`_redirects 가 너무 깁니다: ${plain.length}줄과 ${open.length}줄`);
  }
  return [...plain, ...open];
}
