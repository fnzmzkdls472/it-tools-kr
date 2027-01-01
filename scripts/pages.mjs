// 사이트 첫 화면과 무료 엑셀 쪽을 만든다. 글은 pages/ 폴더에 있다.
// 빌드할 때는 prerender.mjs 가 마지막에 부른다. 혼자 돌리면(node scripts/pages.mjs) dist 에 이 쪽들만 다시 만든다.
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CALCS } from '../pages/calcs.mjs';
import { BUSINESS, CHANGED, FORMS, INDEXNOW_KEY, ON_SALE, SHELVES, SITE, TOOLS_CHANGED } from '../pages/config.mjs';
import { FILES } from '../pages/files.mjs';
import { PHONES } from '../pages/phones.mjs';
import { GUIDES } from '../pages/guides.mjs';
import { home } from '../pages/home.mjs';
import { excel } from '../pages/excel.mjs';
import { excelCheck } from '../pages/excel-check.mjs';
import { excelCompare } from '../pages/excel-compare.mjs';
import { excelDeposits } from '../pages/excel-deposit.mjs';
import { excelPayslips } from '../pages/excel-payslip.mjs';
import { excelHours } from '../pages/excel-hours.mjs';
import { excelMask } from '../pages/excel-mask.mjs';
import { excelNumbers } from '../pages/excel-numbers.mjs';
import { excelCsv, excelRepair } from '../pages/excel-rescue.mjs';
import { excelOrders, excelTracking } from '../pages/excel-ship.mjs';
import { guide, guideList, guidePath, story } from '../pages/guide.mjs';
import { notFound } from '../pages/other.mjs';
import { esc, whoScript } from '../pages/lib.mjs';
import { inOrder } from '../pages/moved.mjs';
import { staffPay } from '../pages/shelf.mjs';
import { customerBook } from '../pages/shelf/customer-book.mjs';
import { getPage } from '../pages/shelf/get.mjs';
import { menuCost } from '../pages/shelf/menu-cost.mjs';
import { onlineShop } from '../pages/shelf/online-shop.mjs';
import { rentBook } from '../pages/shelf/rent-book.mjs';
import { shopProfit } from '../pages/shelf/shop-profit.mjs';
import { siteBook } from '../pages/shelf/site-book.mjs';
import { tradeBook } from '../pages/shelf/trade-book.mjs';
import { placeForms } from './forms.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const toolsDir = join(root, 'src', 'tools');

// 도구의 주소와, 예전 주소에서 옮겨 온 것들
async function readTools() {
  const tools = [];
  for (const entry of await readdir(toolsDir, { withFileTypes: true })) {
    const file = join(toolsDir, entry.name, 'index.ts');
    if (!entry.isDirectory() || !existsSync(file)) {
      continue;
    }
    const text = await readFile(file, 'utf-8');
    const path = text.match(/path:\s*['"`](\/[^'"`]+)['"`]/)?.[1];
    if (path) {
      const old = text.match(/redirectFrom:\s*\[([^\]]*)\]/)?.[1] ?? '';
      tools.push({ path, old: [...old.matchAll(/['"`](\/[^'"`]+)['"`]/g)].map(m => m[1]) });
    }
  }
  return tools;
}

const when = g => g.changed ?? g.date;
const SHOWN = JSON.parse(await readFile(new URL('../src/shown-tools.json', import.meta.url), 'utf-8'));

function sitemap(paths) {
  const days = { ...Object.fromEntries(SHOWN.map(x => [x, TOOLS_CHANGED])), ...CHANGED, ...Object.fromEntries(GUIDES.map(g => [guidePath(g), when(g)])), '/guide': GUIDES.map(when).sort().at(-1) };
  const urls = paths.map(p => `  <url>\n    <loc>${SITE}${p}</loc>${days[p] ? `\n    <lastmod>${days[p]}</lastmod>` : ''}\n  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

// 네이버 서치어드바이저가 새 글을 알아보는 데 쓴다. 새로 쓰거나 고친 글이 앞에 오고, 글은 통째로 담는다
// (https://searchadvisor.naver.com/guide/request-feed: '각 item의 본문은 일부가 아닌 모든 내용')
function rss() {
  const newest = [...GUIDES].sort((a, b) => when(b).localeCompare(when(a)));
  const items = newest.map(g => `<item><title>${esc(g.title)}</title><link>${SITE}${guidePath(g)}</link><guid>${SITE}${guidePath(g)}</guid><description><![CDATA[${story(g).replaceAll(']]>', ']]&gt;')}]]></description><pubDate>${new Date(`${g.date}T00:00:00+09:00`).toUTCString()}</pubDate></item>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>too-liz 안내 글</title><link>${SITE}/guide</link><description>작은 가게에서 자주 막히는 것을 채운 예시로 보여 줍니다.</description><language>ko</language>\n${items.join('\n')}\n</channel></rss>\n`;
}

const HEADERS = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/fonts/*
  Cache-Control: public, max-age=31536000, immutable
/s/font/*
  Cache-Control: public, max-age=31536000, immutable
/s/figlet/*
  Cache-Control: public, max-age=31536000, immutable
/s/img/*
  Cache-Control: public, max-age=86400
/s/files/*
  Cache-Control: public, max-age=0, must-revalidate
  X-Robots-Tag: noindex
/s/files/fire-check.ics
  Content-Type: text/calendar; charset=utf-8
/sw.js
  Cache-Control: public, max-age=0, must-revalidate
/f/*
  ! Referrer-Policy
  Referrer-Policy: no-referrer
  Cache-Control: public, max-age=86400, no-transform
  X-Robots-Tag: noindex
${['/ask', '/ask/', '/desk', '/desk/', '/get', '/get/*'].map(path => `${path}
  ! Referrer-Policy
  Referrer-Policy: no-referrer
  Cache-Control: public, max-age=0, must-revalidate, no-transform
  X-Robots-Tag: noindex
`).join('')}${['/post', '/post/'].map(path => `${path}
  X-Robots-Tag: noindex
`).join('')}/s/f/*
  ! Referrer-Policy
  Referrer-Policy: no-referrer
  Cache-Control: public, max-age=0, must-revalidate, no-transform
  X-Robots-Tag: noindex
`;

export async function pages() {
  const list = [['index.html', home()], ['404.html', notFound()], ...FILES.map(f => [`${f.path.slice(1)}.html`, excel(f)])];
  for (const f of [...PHONES, ...CALCS]) {
    list.push([`${f.path.slice(1)}.html`, await f.page()]);
  }
  if (GUIDES.length) {
    list.push(['guide.html', guideList()], ...GUIDES.map(g => [`${guidePath(g).slice(1)}.html`, guide(g)]));
  }
  const phone = await import('../pages/phone/build.mjs');
  list.push(['forms.html', await phone.blanksPage()]);
  list.push(['excel/check.html', await excelCheck()]);
  list.push(['excel/mask.html', await excelMask()]);
  list.push(['excel/repair.html', await excelRepair()]);
  list.push(['excel/csv.html', await excelCsv()]);
  list.push(['excel/orders.html', await excelOrders()]);
  list.push(['excel/tracking.html', await excelTracking()]);
  list.push(['excel/compare.html', await excelCompare()]);
  list.push(['excel/deposits.html', await excelDeposits()]);
  list.push(['excel/payslips.html', await excelPayslips()]);
  list.push(['excel/numbers.html', await excelNumbers()]);
  list.push(['excel/work-hours.html', await excelHours()]);
  list.push(['f.html', await phone.openPage()]); // 맞춤 제작한 양식을 여는 쪽. 번호가 달라도 이것 하나다. 새로 맡지 않을 때에도 손님 양식은 열려야 한다
  list.push(['get.html', await getPage()]); // 사신 파일을 받는 쪽. 열쇠가 달라도 이것 하나다. 파는 일을 그만두어도 사신 분은 다시 받을 수 있어야 한다
  const shelf = { '/excel/staff-pay': staffPay, '/excel/menu-cost': menuCost, '/excel/trade-book': tradeBook, '/excel/shop-profit': shopProfit, '/excel/online-shop': onlineShop, '/excel/rent-book': rentBook, '/excel/customer-book': customerBook, '/excel/site-book': siteBook };
  SHELVES.forEach(item => list.push([`${item.path.slice(1)}.html`, shelf[item.path](item)])); // 팔지 않는 동안에는 검색에 나오지 않고 사이트맵에도 없다
  if (BUSINESS) {
    const { custom } = await import('../pages/custom.mjs');
    const { customExcel } = await import('../pages/custom-excel.mjs');
    const { askPage, deskPage } = await import('../pages/ask/ask.mjs');
    const { terms } = await import('../pages/terms.mjs');
    const { postPage } = await import('../pages/post/post.mjs');
    list.push(['custom.html', await custom()], ['terms.html', terms()], ['custom/phone.html', await phone.samplePage()], ['custom/sign.html', await phone.signPage()], ['custom/excel.html', await customExcel()]);
    list.push(['ask.html', await askPage()], ['desk.html', await deskPage()]); // 주소에 열쇠가 있어야 볼 것이 있는 쪽. 사이트맵에는 넣지 않는다
    list.push(['post.html', await postPage()]); // 운영하는 사람이 블로그에 올릴 글을 꺼내는 쪽. 어디에서도 잇지 않고 사이트맵에도 넣지 않는다
  }
  return list;
}

// 영상에 크게 적어 손으로 치게 하는 짧은 주소. 대문자로 치거나 끝에 / 를 붙여도 열린다. 나중에 가는 곳을 바꿀 수 있게 302 로 보내고, 온 횟수는 from 표시로 센다(lib.mjs 의 CAME)
function short(name, to) {
  return [...name].reduce((all, c) => all.flatMap(x => [x + c, x + c.toUpperCase()]), ['/'])
    .flatMap(path => [path, `${path}/`]).map(path => `${path} ${to}?from=${name} 302`);
}

export async function buildPages(toolRoutes = []) {
  const tools = await readTools();
  await cp(join(root, 'pages', 'assets'), join(dist, 's'), { recursive: true });
  await cp(join(root, 'pages', 'sw.js'), join(dist, 'sw.js'));
  const list = await pages();
  for (const [name, html] of list) {
    const file = join(dist, name);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html);
  }
  if (BUSINESS) {
    await writeFile(join(dist, 's', 'who.js'), whoScript());
  }

  // 사이트맵: 새 쪽이 먼저, 그다음 도구
  const own = ['/', ...PHONES.map(f => f.path), ...FILES.map(f => f.path), '/excel/check', '/excel/mask', '/excel/repair', '/excel/csv', '/excel/orders', '/excel/tracking', '/excel/compare', '/excel/deposits', '/excel/payslips', '/excel/work-hours', '/excel/numbers', ...ON_SALE.map(item => item.path), ...CALCS.map(f => f.path), '/forms', ...(BUSINESS ? ['/custom', '/custom/phone', '/custom/sign', '/custom/excel', '/terms'] : []), ...(GUIDES.length ? ['/guide', ...GUIDES.map(guidePath)] : [])];
  const rest = toolRoutes.length ? toolRoutes : ['/tools', '/about', '/privacy', ...tools.map(t => t.path)];
  const listed = [...own, ...rest.filter(path => SHOWN.includes(path))]; // 검색에서 뺀 옛 도구(src/shop-links.ts)는 사이트맵에도 적지 않는다
  await writeFile(join(dist, 'sitemap.xml'), sitemap(listed));
  if (GUIDES.length) {
    await writeFile(join(dist, 'rss.xml'), rss());
  }

  // 예전 주소로 들어온 사람은 지금 주소로 보낸다. 모르는 주소는 404.html 이 맡는다.
  // 200 줄은 지우면 안 된다. 예전 사이트가 /이름 을 /이름/ 으로 영구 이동시켜서, 왔던 손님의 브라우저는 지금도 / 를 붙여 온다.
  // 이것을 다시 /이름 으로 돌려보내면 끝없이 돌아 쪽이 열리지 않는다. 그래서 / 가 붙은 주소에서도 같은 화면을 그대로 내준다.
  const moved = [
    ...short('pay', '/calc/part-time-pay'),
    '/f/* /f 200',
    '/get/* /get 200',
    ...SHELVES.map(({ path }) => `${path}/ ${path} 200`),
    ...(BUSINESS ? ['/ask/ /ask 200', '/desk/ /desk 200', '/post/ /post 200'] : []),
    '/excel /#files 301',
    '/excel/ /#files 301',
    '/calc /#calc 301',
    '/calc/ /#calc 301',
    ...(PHONES.length ? ['/phone /#phone 301', '/phone/ /#phone 301'] : []),
    '/forms/ /forms 200',
    '/excel/check/ /excel/check 200',
    '/excel/mask/ /excel/mask 200',
    '/excel/repair/ /excel/repair 200',
    '/excel/csv/ /excel/csv 200',
    '/excel/orders/ /excel/orders 200',
    '/excel/tracking/ /excel/tracking 200',
    '/excel/compare/ /excel/compare 200',
    '/excel/deposits/ /excel/deposits 200',
    '/excel/payslips/ /excel/payslips 200',
    '/excel/numbers/ /excel/numbers 200',
    '/excel/work-hours/ /excel/work-hours 200',
    ...(GUIDES.length ? ['/guide/ /guide 200', ...GUIDES.map(g => `${guidePath(g)}/ ${guidePath(g)} 200`)] : []),
    ...CALCS.map(f => `${f.path}/ ${f.path} 200`),
    ...PHONES.map(f => `${f.path}/* ${f.path} 200`), // 도구 안에서 화면을 옮긴 주소로 바로 들어와도 열리게
    ...tools.flatMap(t => t.old.flatMap(o => [`${o} ${t.path} 301`, `${o}/ ${t.path} 301`])),
    ...rest.map(p => `${p}/ ${p} 200`),
  ];
  await writeFile(join(dist, '_redirects'), `${inOrder(moved).join('\n')}\n`);
  await writeFile(join(dist, '_headers'), HEADERS);
  // 맞춤 제작 신청을 받는 곳(functions/api/ask)만 서버에서 돈다. 나머지는 모두 만들어 둔 파일을 그대로 내준다
  await writeFile(join(dist, '_routes.json'), `${JSON.stringify({ version: 1, include: ['/api/*'], exclude: [] })}\n`);
  await writeFile(join(dist, `${INDEXNOW_KEY}.txt`), INDEXNOW_KEY);

  if (FORMS) {
    const { count, over } = placeForms(FORMS, dist);
    console.log(`맞춤 양식 ${count}개${over.length ? `, 기한이 지난 것: ${over.join(', ')}` : ''}`);
  }

  // 글꼴 파일에 없는 글자가 있으면 알려 준다(그 글자만 휴대폰 기본 글꼴로 보인다)
  const known = new Set((await Promise.all(['font-chars.txt', 'font-chars-more.txt'].map(name => readFile(join(root, 'pages', name), 'utf-8').catch(() => '')))).join(''));
  const plain = list.map(([path, html]) => [path, html.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, '')]);
  const broken = plain.filter(([, html]) => /undefined|\bNaN\b|\[object /.test(html)).map(([path]) => path);
  if (broken.length) { // 빠뜨린 값이 글자로 찍힌 채 올라가지 않게 여기서 멈춘다
    throw new Error(`빠진 값이 글자로 나온 쪽: ${broken.join(', ')}`);
  }
  // 검색 엔진에 주는 묻고 답하기는 태그를 읽지 않는 글이다. &lsquo; 같은 것이 그대로 나가면 안 된다
  const coded = list.filter(([, html]) => html.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g)?.some(ld => /&(?:\w+|#\d+);/.test(ld))).map(([path]) => path);
  if (coded.length) {
    throw new Error(`묻고 답하기에 태그용 글자가 남은 쪽: ${coded.join(', ')}`);
  }
  const shown = plain.map(([, html]) => html).join('');
  const drawn = list.map(([, html]) => html).join('').match(/[가-힣]/g); // 스크립트가 나중에 보여 주는 글
  const missing = [...new Set([...shown, ...drawn, ...Object.values(BUSINESS ?? {}).join('')])].filter(c => c > '~' && c.trim() && !known.has(c));
  if (missing.length) {
    console.warn(`글꼴에 없는 글자 ${missing.length}개: ${missing.join('')}\n  scripts/pages-font.sh 를 돌려 글꼴을 다시 만드세요.`);
  }
  console.log(`새 화면 ${list.length}쪽, 사이트맵 ${listed.length}개 주소`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (process.argv.includes('--chars')) {
    const sources = (await readdir(join(root, 'pages'), { recursive: true })).filter(name => /\.m?js$|\.json$/.test(name) && !/\.test\.mjs$/.test(name));
    // 휴대폰 서류와 맞춤 제작에만 나오는 글자는 따로 담는다(--chars more). 그래야 첫 화면과 안내 글이 가볍다
    const later = name => /^(?:phone[\\/]|ask[\\/]|check[\\/]|mask[\\/]|rescue[\\/]|office[\\/]|ship[\\/]|deposit[\\/]|payslip[\\/]|ids[\\/]|clock[\\/]|post[\\/]|shelf[\\/]|excel-(?:check|mask|rescue|ship|deposit|payslip|numbers|hours)\.mjs|custom(?:-excel)?\.mjs|shelf\.mjs|terms\.mjs)/.test(name);
    const read = async names => new Set((await Promise.all(names.map(name => readFile(join(root, 'pages', name), 'utf-8')))).join(''));
    const first = await read(sources.filter(name => !later(name)));
    const more = [...await read(sources.filter(later))].filter(c => !first.has(c) && c > '~');
    process.stdout.write((process.argv.includes('more') ? more : [...first]).filter(c => c >= ' ').sort().join(''));
  }
  else {
    await buildPages();
  }
}
