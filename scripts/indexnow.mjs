// 새로 올렸거나 고친 쪽을 네이버와 빙에 알린다(IndexNow). 사이트에 올라간 다음에 한 번만 돌린다. 구글은 이것을 받지 않는다.
// 쓰는 법: node scripts/indexnow.mjs /guide /guide/how-to-write-quote   (주소를 안 적으면 사이트맵에서 바꾼 날이 가장 최근인 것만)
import process from 'node:process';
import { INDEXNOW_KEY, SITE } from '../pages/config.mjs';

const host = new URL(SITE).host;
const keyLocation = `${SITE}/${INDEXNOW_KEY}.txt`;

async function latest() {
  const xml = await (await fetch(`${SITE}/sitemap.xml`)).text();
  const list = [...xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map(m => ({ url: m[1], day: m[2] }));
  const day = list.map(x => x.day).sort().at(-1);
  return list.filter(x => x.day === day).map(x => x.url);
}

const asked = process.argv.slice(2);
const urlList = asked.length ? asked.map(p => new URL(p, SITE).href) : await latest();

const key = await (await fetch(keyLocation)).text();
if (key.trim() !== INDEXNOW_KEY) {
  throw new Error(`열쇠 파일이 사이트에 없습니다: ${keyLocation}`);
}
for (const url of urlList) {
  const { status } = await fetch(url, { redirect: 'manual' });
  if (status !== 200) {
    throw new Error(`열리지 않는 주소입니다(${status}): ${url}`);
  }
}
console.log(urlList.join('\n'));
for (const to of ['https://searchadvisor.naver.com/indexnow', 'https://api.indexnow.org/indexnow']) {
  const answer = await fetch(to, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation, urlList }) });
  console.log(to, answer.status, (await answer.text()).slice(0, 200));
}
