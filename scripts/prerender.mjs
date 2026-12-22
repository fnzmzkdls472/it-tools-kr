import http from 'node:http';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
import { buildPages } from './pages.mjs';

const currentDir = dirname(fileURLToPath(import.meta.url));
const distDir = join(currentDir, '..', 'dist');
const toolsDir = join(currentDir, '..', 'src', 'tools');

if (!existsSync(distDir)) {
  throw new Error('dist 디렉터리가 없습니다. 먼저 vite build를 실행하세요.');
}

// 1. 프리렌더할 라우트 수집 (도구 모음 첫 화면 + 소개 + 모든 도구). 사이트 첫 화면(/)은 pages/ 가 만든다.
const routes = ['/tools', '/about', '/privacy'];
for (const entry of await readdir(toolsDir, { withFileTypes: true })) {
  if (!entry.isDirectory()) {
    continue;
  }
  try {
    const content = await readFile(join(toolsDir, entry.name, 'index.ts'), 'utf-8');
    const match = content.match(/path:\s*['"`](\/[^'"`]+)['"`]/);
    if (match) {
      routes.push(match[1]);
    }
  }
  catch {
    // index.ts 없는 디렉터리는 건너뜀
  }
}

// 2. dist 를 정적 서빙 (없는 경로는 index.html 로 SPA 폴백)
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

const shell = await readFile(join(distDir, 'index.html')); // 렌더하는 동안 바뀌지 않게 붙잡아 둔다
const server = http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
  let filePath = join(distDir, urlPath);
  if (urlPath.endsWith('/')) {
    filePath = join(filePath, 'index.html');
  }
  // 확장자 없는 경로(=라우트)는 SPA 폴백
  if (!extname(filePath) || !existsSync(filePath)) {
    filePath = join(distDir, 'index.html');
  }
  try {
    const data = filePath === join(distDir, 'index.html') ? shell : await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] ?? 'application/octet-stream' });
    res.end(data);
  }
  catch {
    res.writeHead(404);
    res.end('not found');
  }
});

await new Promise(resolve => server.listen(0, resolve));
const { port } = server.address();
console.log(`프리렌더 서버 시작 (port ${port}), 라우트 ${routes.length}개`);

// 3. 헤드리스 브라우저로 각 라우트 렌더 → 정적 HTML 저장
const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});

// 주소 끝에 / 가 붙어 다시 옮겨 가는 일이 없게 '이름.html' 로 저장한다.
// (이름/index.html 로 두면 Cloudflare 가 /이름 을 /이름/ 으로 돌려보내서, 검색 엔진에 알려 준 주소와 어긋난다)
let done = 0;
async function render(route, tries = 2) {
  const page = await browser.newPage();
  try {
    await page.goto(`http://localhost:${port}${route}`, { waitUntil: 'networkidle2', timeout: 30000 });
    await page.waitForSelector('#app > *', { timeout: 15000 }).catch(() => {});
    // head 의 useHead 적용이 끝나도록 짧게 대기
    await new Promise(resolve => setTimeout(resolve, 300));

    const html = await page.content();
    const outFile = join(distDir, `${route}.html`);
    await mkdir(dirname(outFile), { recursive: true });
    await writeFile(outFile, html);
    done += 1;
  }
  catch (err) {
    console.error(`프리렌더 실패: ${route} - ${err.message}`);
    if (tries > 1) {
      await render(route, tries - 1);
    }
  }
  finally {
    await page.close();
  }
}

// 세 쪽씩 나란히 만든다.
const queue = [...routes];
await Promise.all(Array.from({ length: 3 }, async () => {
  while (queue.length > 0) {
    await render(queue.shift());
  }
}));

await browser.close();
server.close();
console.log(`프리렌더 완료: ${done}/${routes.length} 페이지`);
if (done < routes.length) {
  throw new Error('만들지 못한 쪽이 있어 멈춥니다. 빠진 쪽이 있는 채로 올리지 않기 위해서입니다.');
}

// 4. 첫 화면, 무료 엑셀, 없는 쪽 안내, 사이트맵을 만든다.
await buildPages(routes);
