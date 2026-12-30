// 판매 그림 열 장을 다시 그립니다. 숫자는 예시가 든 파일에서 읽어 numbers.json에 담아 둔 것입니다.
// 글꼴: npm pack pretendard 로 받아 풀고, 그 안의 dist/web/static/woff2 폴더를 알려 줍니다.
//   PRETENDARD=<폴더> NODE_PATH=$(npm root -g) node market/kmong-menu-cost/pictures.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const D = require('./numbers.json');
const F = process.env.PRETENDARD;
const face = [['Regular', 400], ['Medium', 500], ['SemiBold', 600], ['Bold', 700], ['ExtraBold', 800], ['Black', 900]]
  .map(([n, w]) => `@font-face{font-family:P;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(`${F}/Pretendard-${n}.woff2`).toString('base64')})}`).join('');
const n0 = x => typeof x === 'number' ? Math.round(x).toLocaleString('ko-KR') : (x ?? '');
const n1 = x => x.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const n2 = x => x.toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = x => typeof x === 'number' ? `${(x * 100).toFixed(1)}%` : '';
const base = `${face}*{box-sizing:border-box;margin:0;padding:0}body{width:652px;height:488px;font-family:P;color:#1f2933;overflow:hidden;position:relative;word-break:keep-all;-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}`;
const main = `<style>${base}
body{background-color:#1f6b4f;background-image:linear-gradient(rgba(255,255,255,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.08) 1px,transparent 1px);background-size:81.5px 30.5px}
.t{position:absolute;left:52px;top:50px;color:#fff;font-weight:800;font-size:52px;line-height:1;letter-spacing:-.035em}
.b{position:absolute;left:50px;top:112px;background:#ffe98f;color:#17302a;font-weight:900;font-size:66px;line-height:1;letter-spacing:-.045em;padding:13px 18px 15px}
.b:after{content:"";position:absolute;right:-7px;bottom:-7px;width:15px;height:15px;background:#fff;border:3px solid #1f6b4f}
.s{position:absolute;left:52px;top:220px;color:#fff;font-weight:700;font-size:27px;line-height:32px;letter-spacing:-.02em}
.c{position:absolute;left:50px;right:50px;top:266px;background:#fff;border-radius:6px;padding:9px 10px 7px;box-shadow:0 14px 34px rgba(4,30,20,.35)}
.r{display:grid;grid-template-columns:1fr 128px 118px 150px;border-bottom:1px solid #d6e0db;padding:5px 14px;font-weight:600;font-size:23px;line-height:30px}.r:last-child{border:0}.r *{font-style:normal;text-align:right}.r :first-child{text-align:left}
.r.h{background:#1f6b4f;color:#fff;font-weight:700;font-size:17px;line-height:22px;border:0;padding:7px 14px}.r b{font-weight:800;color:#1f6b4f}
</style><div class="t">${D.name} 하나 팔면</div><div class="b">얼마 남을까요?</div><div class="s">음식점·카페 메뉴 원가 엑셀</div>
<div class="c"><div class="r h"><span>예시 (원)</span><span>판매가</span><span>원가</span><span>남는 돈</span></div>${['매장', '포장', '배달'].map((w, i) => `<div class="r"><span>${w}</span><i>${n0(D.ways[0][i + 1])}</i><i>${n0(D.ways[2][i + 1])}</i><b>${n0(D.ways[5][i + 1])}</b></div>`).join('')}</div>`;
// 표: cols [글, 너비, 맞춤], rows [[글, 모양]…]. 모양 y 적는 칸, g 셈한 칸, l 이름 칸, w 살필 칸, ok 괜찮은 칸, b 굵게
const table = (cols, rows, { size = 17, pad = 6, top = '', end = '' } = {}) => `<table style="font-size:${size}px"><colgroup>${cols.map(([, w]) => `<col style="width:${w}px">`).join('')}</colgroup>${top}<tr class="h">${cols.map(([t]) => `<th>${t}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(([t, k = ''], i) => `<td class="${k}" style="padding:${pad}px 9px;text-align:${cols[i][2] ?? 'right'}">${t}</td>`).join('')}</tr>`).join('')}${end}</table>`;
const shot = (n, no, h, p, body, note = '지어낸 가게의 숫자입니다', top = 142) => [n, `<style>${base}
body{background:#e6f1eb}
.no{position:absolute;left:40px;top:34px;width:34px;height:34px;border-radius:50%;background:#1f6b4f;color:#fff;font-weight:800;font-size:19px;display:grid;place-items:center}
h1{position:absolute;left:86px;top:32px;font-size:30px;line-height:38px;font-weight:800;letter-spacing:-.03em}
p{position:absolute;left:40px;right:40px;top:80px;font-size:18.5px;line-height:27px;font-weight:500;color:#33463e}
.w{position:absolute;left:40px;right:40px;top:${top}px;bottom:42px;display:flex;align-items:center;justify-content:center}
table{border-collapse:collapse;table-layout:fixed;width:572px;background:#fff;box-shadow:0 0 0 7px #fff,0 5px 22px 7px rgba(20,70,50,.2);font-weight:500;line-height:1.25}
td,th{border:1px solid #cfd8d4;white-space:nowrap;overflow:hidden}.h th{background:#1f6b4f;color:#fff;font-weight:700;padding:7px 4px;white-space:normal;font-size:.9em;line-height:1.2}
.g0 th{background:#dcebe4;color:#144a37;font-weight:700;padding:5px 4px;font-size:.9em}
.y{background:#fff8d6}.g{background:#edf5f1}.l{background:#eef1f4;color:#5b6773}.w0{background:#fff3d6;color:#8a5a00;font-weight:700}.ok{background:#e6f4ec;color:#1b7f4b;font-weight:700}.b{font-weight:800}
small{position:absolute;right:40px;bottom:13px;font-size:14px;color:#5b6773;font-weight:500}
</style><div class="no">${no}</div><h1>${h}</h1><p>${p}</p><div class="w">${body}</div><small>${note}</small>`];
const list = (n, h, items, no, foot = '') => [n, `<style>${base}
body{background:#e6f1eb;padding:34px 40px}h1{font-size:30px;font-weight:800;letter-spacing:-.03em;margin-bottom:16px}
ul{list-style:none;background:#fff;border-radius:6px;padding:8px 22px}li{position:relative;padding:14px 0 14px 34px;font-size:20px;line-height:27px;font-weight:500;border-bottom:1px solid #dfe9e4}li:last-child{border:0}
li:before{content:"";position:absolute;left:3px;top:22px;${no ? 'width:15px;height:3px;top:27px;background:#b23a3a' : 'width:14px;height:7px;border:solid #1f6b4f;border-width:0 0 3px 3px;transform:rotate(-45deg)'}}
p{margin-top:16px;font-size:17px;line-height:26px;color:#33463e;font-weight:500}</style><h1>${h}</h1><ul>${items.map(i => `<li>${i}</li>`).join('')}</ul><p>${foot}</p>`];

const ING = ['닭다리살', '양파', '대파', '간장', '우유', '원두', '덮밥 용기'].filter(x => !D.up.includes(x));
const ing = table([['이름', 112, 'left'], ['산 값<br>(원)', 78], ['산 양', 54], ['단위', 46, 'center'], ['버리는 몫<br>(%)', 76], ['부가세', 62, 'center'], ['하나의 값<br>(원)', 88], ['하나는', 56, 'center']],
  ING.map(k => D.ing[k]).map(([name, paid, amount, unit, waste, vat, each, one]) => [[name, 'y'], [n0(paid), 'y'], [String(amount), 'y'], [unit, 'y'], [waste ?? '', 'y'], [vat, 'y'], [n2(each), 'g b'], [one, 'g']]), { pad: 7 });
const lines = table([['재료', 210, 'left'], ['쓰는 양', 110], ['단위', 82, 'center'], ['값 (원)', 170]], D.lines.map(([a, b, c, d]) => [[a, 'y'], [n0(b), 'y'], [c, 'g'], [n1(d), 'g']]), { pad: 2.6, end: `<tr class="g0"><th style="text-align:left;padding-left:9px">한 그릇 원가</th><th colspan="3" style="text-align:right;padding-right:9px">매장 ${n0(D.ways[2][1])}원, 포장과 배달 ${n0(D.ways[2][2])}원</th></tr>` });
const W0 = ['판매가', '− 부가세', '− 원가 (재료·포장재)', '− 카드·배달앱 수수료', '− 배달비와 그 밖', '남는 돈', '원가율'];
const ways = table([['', 236, 'center'], ['매장', 112], ['포장', 112], ['배달', 112]], D.ways.map((r, i) => [[W0[i], `l${i > 4 ? ' b' : ''}`], ...r.slice(1).map(x => i === 6 ? [pct(x), x > D.goal[0] / 100 ? 'w0' : 'g b'] : [n0(x), `g${i === 5 ? ' b' : ''}`])]), { size: 19, pad: 5 });
const ALL = ['제육덮밥', '치킨마요덮밥', '콩나물국밥', '닭곰탕', '제육 한 접시', '공깃밥', '아메리카노', '카페라떼'];
const high = x => typeof x === 'number' && x * 100 > D.goal[0];
const all = table([['메뉴', 116, 'left'], ['판매가', 78], ['원가율', 75], ['남는 돈', 82], ['판매가', 78], ['원가율', 75], ['남는 돈', 68]],
  ALL.map(k => D.all[k]).map(([name, p, , s, l, p2, , s2, l2]) => [[name, 'b'], [n0(p), 'g'], [pct(s), high(s) ? 'w0' : 'g'], [n0(l), 'g b'], [n0(p2), 'g'], [pct(s2), high(s2) ? 'w0' : 'g'], [n0(l2), 'g b']]), { pad: 2.7, top: '<tr class="g0"><th></th><th colspan="3">매장</th><th colspan="3">배달</th></tr>' });
const ASK = ['제육덮밥', '치킨마요덮밥', '닭곰탕', '제육 한 접시', '공깃밥', '아메리카노', '카페라떼'];
const ask = table([['메뉴', 144, 'left'], ['지금<br>판매가', 107], ['받아야 할<br>판매가', 107], ['더 받을<br>돈', 107], ['그때<br>남는 돈', 107]],
  ASK.map(k => D.ask[k]).map(([name, , , now, want, more, left]) => [[name, 'b'], [n0(now), 'g'], [n0(want), more > 0 ? 'w0' : 'ok'], [n0(more), more > 0 ? 'w0' : 'ok'], [n0(left), 'g']]), { pad: 5 });
const THEN = ['제육 한 접시', '제육덮밥', '달걀볶음밥', '아메리카노', '카페라떼', '치킨마요덮밥', '콩나물국밥'];
const then = table([['메뉴', 144, 'left'], ['전에<br>남던 돈', 107], ['지금<br>남는 돈', 107], ['달라진<br>돈', 107], ['전만큼<br>남기려면', 107]],
  THEN.map(k => D.then[k]).map(([name, was, now, gap, need]) => [[name, 'b'], [n0(was), 'g'], [n0(now), 'g b'], [n0(gap), gap < 0 ? 'w0' : 'g'], [n0(need), 'g']]), { pad: 5 });
const SAY = { '처음': '적는 순서와 남은 일', '설정': '부가세, 수수료, 배달비', '재료': '산 값과 산 양', '미리 만드는 것': '육수, 소스, 시럽', '메뉴': '쓰는 양과 판매가', '모아 보기': '모든 메뉴를 한 표로', '값 정하기': '받아야 할 판매가', '전과 지금': '재료값이 바뀐 뒤 남는 돈', '쓰는 법': '적는 법, 계산하는 방법' };
const YEL = ['설정', '재료', '미리 만드는 것', '메뉴'];
const sheets = ['8-sheets', `<style>${base}
body{background:#e6f1eb;padding:32px 40px}.no{position:absolute;left:40px;top:34px;width:34px;height:34px;border-radius:50%;background:#1f6b4f;color:#fff;font-weight:800;font-size:19px;display:grid;place-items:center}
h1{padding-left:46px;font-size:30px;line-height:38px;font-weight:800;letter-spacing:-.03em}p{margin:10px 0 16px;font-size:18.5px;line-height:27px;font-weight:500;color:#33463e}
ol{list-style:none;display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:column;grid-template-rows:repeat(5,54px);gap:8px 12px}
li{background:#fff;border-radius:5px;display:grid;grid-template-columns:30px 1fr;align-items:center;padding:0 12px;line-height:1.25}
li i{font-style:normal;font-weight:700;color:#7b8c84;font-size:15px}li b{font-size:19px;font-weight:800;color:#1f6b4f;letter-spacing:-.02em}li span{display:block;font-size:15.5px;font-weight:500;color:#33463e}
li.y{background:#fff3c4}</style><div class="no">7</div><h1>시트 아홉 가지가 이어집니다</h1><p>노란 네 곳에 적으면 나머지는 저절로 나옵니다. 다른 칸은 잠겨 있어서 수식이 지워지지 않습니다.</p><ol>${D.sheets.map((s, i) => `<li${YEL.includes(s) ? ' class="y"' : ''}><i>${i + 1}</i><div><b>${s}</b><span>${SAY[s]}</span></div></li>`).join('')}</ol>`];
const some = '지어낸 가게의 숫자입니다. 칸 몇 개만 옮긴 그림입니다';
const pages = [
  ['1-main', main],
  shot('2-ingredients', 1, '산 값을 적으면 1g 값이 나옵니다', '노란 칸에만 적습니다. 껍질이나 기름처럼 손질하고 버리는 몫도 계산합니다.', ing, some, 116),
  shot('3-menu', 2, '한 그릇의 원가가 나옵니다', '재료를 고르고 쓰는 양을 적습니다. 용기는 포장과 배달에만 들어갑니다.', lines, some, 114),
  shot('4-ways', 3, '파는 곳마다 남는 돈이 다릅니다', '같은 제육덮밥을 매장, 포장, 배달로 팔 때입니다. 부가세와 수수료, 배달비를 빼고 계산합니다.', ways, '지어낸 가게의 숫자입니다. 남는 돈은 인건비와 월세를 내기 전입니다'),
  shot('5-all', 4, '모든 메뉴를 한 표로 봅니다', '바라는 원가율보다 높은 칸에는 색이 들어갑니다.<br>남는 돈이 적은 메뉴부터 볼 수도 있습니다.', all, some),
  shot('6-price', 5, '받아야 할 판매가가 나옵니다', '바라는 원가율이나 남길 돈을 적습니다. 이 그림은 포장으로 팔 때입니다.<br>원가율 30%에 맞췄고, 커피는 2,500원이 남게 맞췄습니다.', ask, some),
  shot('7-then', 6, '재료값이 오르면 새 값만 적습니다', `${D.up.map(x => x.split(' ')[0]).join(', ')} 값이 오른 예입니다. 메뉴마다 얼마가 줄었고 얼마를 받아야 전만큼 남는지 나옵니다.`, then, some),
  sheets,
  list('9-does', '이런 것까지 계산합니다', ['손질하고 버리는 껍질, 뼈, 기름', '육수, 소스, 시럽처럼 미리 만들어 쓰는 것', '일반과세자, 간이과세자, 부가세를 안 내는 가게', '카드와 배달앱 수수료, 가게가 내는 배달비', '함께 시킨 메뉴끼리 나눠 내는 배달비'], false, '재료 300개, 미리 만드는 것 40가지, 메뉴 100개까지 적습니다.'),
  list('10-not', '이런 것은 하지 않습니다', ['인건비, 월세, 전기·가스 요금은 빼지 않습니다', '재고 관리와 매출 장부, 포스 연결은 하지 않습니다', '배달앱 수수료 요율은 들어 있지 않습니다', '원가율이 몇 %면 알맞은지 정해 드리지 않습니다'], true, '컴퓨터의 엑셀이 필요합니다. 윈도 컴퓨터의 엑셀에서 확인했습니다. 맥, 한셀, 구글 시트, 휴대폰에서는 확인하지 않았습니다.'),
];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 652, height: 488 }, deviceScaleFactor: 2 });
  for (const [n, h] of pages) {
    await p.setContent(`<!doctype html><meta charset="utf-8"><body>${h}</body>`); await p.evaluate(() => document.fonts.ready);
    const over = await p.evaluate(() => { const o = []; for (const e of document.querySelectorAll('h1,p,li,small,.t,.b,.s,table,ul')) { const r = e.getBoundingClientRect(); if (r.right > 652 || r.bottom > 488 || r.left < 0) o.push([e.tagName, e.className, Math.round(r.right), Math.round(r.bottom)]); } for (const e of document.querySelectorAll('td,th,h1,li span,li b')) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') o.push(['cut', e.textContent, e.scrollWidth, e.clientWidth]); const w = document.querySelector('.w'), i = w && w.querySelector('table'); if (i) { const a = w.getBoundingClientRect(), c = i.getBoundingClientRect(); if (c.top - 7 < a.top || c.bottom + 7 > a.bottom) o.push(['table past its place', Math.round(a.top - c.top), Math.round(c.bottom - a.bottom)]); } const q = document.querySelector('p'); if (q && q.getBoundingClientRect().height > 60 && w) o.push(['three lines', q.textContent]); return o; });
    await p.screenshot({ path: `${__dirname}/${n}.png` }); console.log(n, over.length ? JSON.stringify(over) : 'fits');
  }
  await b.close();
})();
