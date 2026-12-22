import http from 'node:http';
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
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
if (!shell.includes('<div id="app"></div>')) {
  throw new Error('dist/index.html 이 앱 껍데기가 아닙니다. vite build 부터 다시 하세요.');
}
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
// 미리 그려 둔 화면은 컴퓨터 너비라서, 휴대폰에서는 앱이 뜨기 전까지 옆 메뉴가 화면을 덮는다. 뜨기 전에만 가려 둔다.
// 앱이 뜰 때 #app 안을 새로 그리면서 이 줄도 함께 없어진다.
const FIRST_VIEW = '<style>@media (max-width:700px){.n-layout-sider,.wide-only{display:none!important}}</style>';

// 열쇠를 만드는 도구는 그릴 때 만든 열쇠가 파일에 남는다. 모든 손님이 같은 열쇠를 받지 않게 지운다. 앱이 뜨면 새로 만들어 보여 준다.
function withoutSecrets(route, html) {
  const clean = html.replace(/-----BEGIN [^<]*?-----END [^<]*?KEY-----/g, '');
  return route === '/otp-generator' ? clean.replace(/src="data:image\/png;base64,[^"]*"/g, 'src="data:,"') : clean;
}

let done = 0;
async function render(route, tries = 2) {
  const page = await browser.newPage();
  try {
    await page.goto(`http://localhost:${port}${route}`, { waitUntil: 'networkidle2', timeout: 30000 });
    await page.waitForSelector('#app h1', { timeout: 15000 }); // 도구 하나의 스크립트만 깨져도 알아채게, 제목이 나왔는지 본다
    // head 의 useHead 적용이 끝나도록 짧게 대기
    await new Promise(resolve => setTimeout(resolve, 300));

    const html = withoutSecrets(route, await page.content()).replace(/<div id="app"[^>]*>/, tag => tag + FIRST_VIEW);
    if (!html.includes(FIRST_VIEW)) {
      throw new Error('앱이 들어갈 자리를 찾지 못했습니다');
    }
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
    else {
      throw err;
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

// 4. ASCII 글자 그림 도구가 쓰는 글자 모양. 바깥 사이트에서 받아 오지 않게 함께 올린다.
await cp(join(currentDir, '..', 'node_modules', 'figlet', 'fonts'), join(distDir, 's', 'figlet'), { recursive: true });

// 5. 첫 화면, 무료 엑셀, 없는 쪽 안내, 사이트맵을 만든다.
await buildPages(routes);
