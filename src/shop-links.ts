import list from './shop-links.json';
import shown from './shown-tools.json';

// 검색에 남겨 두는 옛 쪽(shown-tools.json). 가게에서 쓰는 도구와, 검색으로 들어오는 분이 있는 도구만 남긴다.
// 나머지 개발자용 도구는 그대로 쓸 수 있지만 검색에는 내보내지 않는다. 네이버는 사이트의 글이 한 주제로 모여 있는지를 본다
// (https://searchadvisor.naver.com/guide/content-basic). scripts/pages.mjs 의 사이트맵도 같은 목록을 읽는다
export const inSearch = (path: string) => shown.includes(path);

export const shopGroups = list.groups;

export const shopPaid = list.paid;

export const shopSold = list.sold;

const MOST = 6;

// 쪽마다 안내 글을 여섯씩, 서로 다른 것을 보인다. 검색에 남는 쪽이 앞 차례라서 그 쪽들만으로도 모든 글이 이어진다
export function guidesFor(path: string, all: string[] = []) {
  const order = [...shown, ...all.filter(other => !shown.includes(other))];
  const start = Math.max(order.indexOf(path), 0) * MOST;
  return Array.from({ length: MOST }, (_, k) => list.guides[(start + k) % list.guides.length]);
}
