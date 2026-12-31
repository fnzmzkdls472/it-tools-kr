// 크몽 판매 글을 채우는 작은 도구. 따로 띄운 크롬 창(9333)의 크몽 쪽만 만진다.
//   node kmong.mjs look                       지금 화면에 무엇이 있는지
//   node kmong.mjs do "go /my-gigs" "click 12" "fill 4 @제목" "files 9 1-main.png"   차례로 하고 마지막 화면을 보여 준다
//   node kmong.mjs register [초]               창을 띄우고 로그인을 기다렸다가 새 글을 끝까지 채워 임시 저장한 뒤, 다시 열어 listing.md 와 맞춰 본다
//   node kmong.mjs send --submit              다시 맞춰 보고 모두 같으면 제출한다
//   node kmong.mjs swap <번호> <주소의 ? 뒤> --submit   심사를 기다리는 글을 거두어 파는 파일만 바꾸고 다시 제출한다
//   node kmong.mjs clean                      띄운 창을 닫고 이 폴더를 지운다
// @제목 처럼 쓰면 files/listing.md 의 그 칸을 넣는다. 제출하는 단추는 --submit 을 붙여야 눌린다.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = dirname(fileURLToPath(import.meta.url));
const OURS = process.env.KMONG_TEST ? /^http:\/\/127\.0\.0\.1:/ : /^https:\/\/([a-z-]+\.)?kmong\.com\//;
const HOME = process.env.KMONG_TEST || 'https://kmong.com';
const PORT = `http://127.0.0.1:${process.env.KMONG_PORT || 9333}`;
// 만든 글의 주소. 창이 닫혔어도 같은 글을 이어서 채우거나 제출한다.
const DRAFT = join(HERE, 'draft.txt');
const EDIT = /\/my-gigs\/edit\/\d+/;
const OPENS = ['register', 'send', 'swap'];
const LAST = /제출|판매\s*시작|승인\s*요청|심사\s*요청|등록\s*완료|탈퇴|삭제|결제|구매하기|출금/;
const args = process.argv.slice(2);
const submit = args.includes('--submit');
const [verb = 'look', ...rest] = args.filter(a => a !== '--submit');
const say = text => process.stdout.write(`${text}\n`);
const hide = text => text.replace(/\d[\d-]{7,}\d/g, '(긴 숫자 가림)').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '(메일 가림)');

const part = name => {
  const all = readFileSync(join(HERE, 'files', 'listing.md'), 'utf8').split(/^## /m).slice(1);
  const hit = all.find(p => p.split('\n', 1)[0].trim() === name);
  if (!hit) {
    throw new Error(`listing.md 에 '${name}' 칸이 없음`);
  }
  return hit.slice(hit.indexOf('\n')).trim();
};

const pause = ms => new Promise(done => setTimeout(done, ms));
const up = () => fetch(`${PORT}/json/version`).then(answer => answer.ok, () => false);
if (OPENS.includes(verb) && !(await up())) {
  const chrome = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const flags = (process.env.CHROME_FLAGS || '').split(' ').filter(Boolean);
  spawn(chrome, [`--remote-debugging-port=${new URL(PORT).port}`, `--user-data-dir=${join(HERE, 'chrome')}`, '--no-first-run', '--no-default-browser-check', '--window-size=1280,900', ...flags, `${HOME}/my-gigs`], { detached: true, stdio: 'ignore' }).unref();
  for (let i = 0; i < 60 && !(await up()); i++) {
    await pause(500);
  }
}

// clean 은 창이 이미 닫혔어도 폴더를 지울 수 있어야 한다.
const browser = verb === 'clean' && !(await up()) ? null : await chromium.connectOverCDP(PORT);
const find = () => (browser?.contexts() ?? []).flatMap(c => c.pages()).filter(p => OURS.test(p.url())).at(-1);
let page = find();
for (let i = 0; OPENS.includes(verb) && !page && i < 40; i++) {
  await pause(500);
  page = find();
}
if (!page && verb !== 'clean') {
  throw new Error('크몽 창이 없음');
}
page?.setDefaultTimeout(8000);
let from = '';
const faqs = () => part('자주 묻는 질문').split(/\n\s*\n/).map(b => [b.slice(0, b.indexOf('\n')), b.slice(b.indexOf('\n') + 1)]);

async function look(limit = 2600) {
  page = find() ?? page;
  const seen = await page.evaluate(() => {
    const shown = e => e.type === 'file' || (e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden');
    const tidy = t => (t ?? '').replace(/\s+/g, ' ').trim();
    document.querySelectorAll('[data-k]').forEach(e => e.removeAttribute('data-k'));
    const boxes = [...document.querySelectorAll('[role="dialog"],[aria-modal="true"]')].filter(e => shown(e) && tidy(e.innerText));
    let n = 0;
    const list = [];
    const links = [];
    for (const e of document.querySelectorAll('input,textarea,select,[contenteditable="true"],button,[role="button"],[role="option"],[role="tab"],[role="radio"],[role="checkbox"],[role="combobox"],[role="menuitem"],a[href],label')) {
      if (!shown(e) || e.closest('footer')) {
        continue;
      }
      const tag = e.tagName.toLowerCase();
      const near = tidy(e.labels?.[0]?.textContent || e.getAttribute('aria-label') || e.placeholder || e.name || '');
      const text = tidy(e.innerText);
      if (tag === 'label' && !text) {
        continue;
      }
      if (tag === 'button' && (text === '삭제' || (e.disabled && !text))) {
        continue;
      }
      e.setAttribute('data-k', ++n);
      const kind = tag === 'input' ? `input:${e.type}` : e.isContentEditable ? 'editor' : e.getAttribute('role') || tag;
      const now = e.type === 'file' ? `${e.multiple ? '여러 개' : '한 개'} ${e.accept}`.slice(0, 60) : 'value' in e && !['password', 'checkbox', 'radio'].includes(e.type) ? tidy(e.value).slice(0, 40) : '';
      const top = boxes.some(d => d.contains(e)) ? '[창] ' : '';
      const line = `${n} ${top}${kind} ${(near || text).slice(0, 60)}${now && now !== near ? ` = ${now}` : ''}${e.maxLength > 0 ? ` (${e.maxLength}자)` : ''}${e.disabled ? ' (막힘)' : ''}${e.checked ? ' (고름)' : ''}`;
      (tag === 'a' ? links : list).push(tag === 'a' ? `${line} -> ${e.getAttribute('href').slice(0, 60)}` : line);
    }
    const body = document.querySelector('main') ?? document.body;
    let all = body.innerText;
    for (const e of body.querySelectorAll('[contenteditable="true"]')) {
      if (e.innerText.length > 200) {
        all = all.replace(e.innerText, `(적은 글 ${e.innerText.length}자)`);
      }
    }
    const notes = [...document.querySelectorAll('[role="alert"],[role="status"],[class*="toast" i]')].map(e => tidy(e.innerText)).filter(Boolean);
    return { list, links, notes: [...new Set(notes)], box: boxes.map(e => tidy(e.innerText.replace(/\n+/g, ' / '))), text: tidy(all.replace(/\n+/g, ' / ')) };
  });
  say(`# ${page.url()}`);
  seen.notes.forEach(t => say(`[알림] ${hide(t).slice(0, 300)}`));
  seen.box.forEach(t => say(`[창] ${hide(t).slice(0, limit)}`));
  const start = from ? Math.max(seen.text.lastIndexOf(from), 0) : 0;
  const first = from ? Math.max(seen.list.findLastIndex(t => t.includes(from)), 0) : 0;
  say(`${hide(seen.text.slice(start)).slice(0, limit)}\n--- 누르거나 적을 수 있는 것`);
  say(hide([...seen.list.slice(first, first + 120), ...(from ? [] : seen.links.slice(0, 45))].join('\n')));
}

async function step(line) {
  const [act, where, ...more] = line.split(' ');
  const value = more.join(' ');
  const text = value.startsWith('@') ? part(value.slice(1)) : value;
  if (act === 'go') {
    const to = new URL(where, page.url());
    if (!OURS.test(to.href)) {
      throw new Error('크몽 밖으로는 가지 않음');
    }
    await page.goto(to.href, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2500);
    return;
  }
  if (act === 'wait') {
    await page.waitForTimeout(Math.min(Number(where), 20000));
    return;
  }
  // 자주 묻는 질문을 모두 넣는다. 칸이 모자라면 '추가'를 눌러 늘린다.
  if (act === 'faq') {
    const pairs = faqs();
    for (const [i, [question, answer]] of pairs.entries()) {
      const ask = page.locator('input[type="text"][maxlength="255"]').nth(i);
      if (!(await ask.count())) {
        await page.getByText('추가', { exact: true }).last().click();
        await page.waitForTimeout(700);
      }
      await ask.fill(question);
      await page.locator(`textarea[name="FAQ.valueData.faqs.${i}.answer"]`).fill(answer);
      await page.waitForTimeout(200);
    }
    say(`질문과 답 ${pairs.length}개를 넣음`);
    return;
  }
  // 긴 화면에서 이 글 뒤만 보여 준다.
  if (act === 'from') {
    from = where.replaceAll('_', ' ');
    return;
  }
  if (act === 'key') {
    await page.keyboard.press(where);
    await page.waitForTimeout(400);
    return;
  }
  // 화면이 새로 그려지면 번호가 풀린다. file:2 는 둘째 파일 칸, area:1 은 적을 수 있는 첫 글 상자, text:1 은 첫 한 줄 칸.
  const kinds = { file: 'input[type="file"]', area: 'textarea:enabled:visible', text: 'input[type="text"]:enabled:visible' };
  const [, kind, nth] = /^(file|area|text):(\d+)$/.exec(where) ?? [];
  const spot = where === 'editor' ? page.locator('[contenteditable="true"]').first() : kind
    ? page.locator(kinds[kind]).nth(Number(nth) - 1)
    : /^\d+$/.test(where) ? page.locator(`[data-k="${where}"]`) : page.getByText(where.replaceAll('_', ' '), { exact: true }).last();
  if (act === 'click') {
    const name = (await spot.innerText().catch(() => '')) || (await spot.getAttribute('aria-label')) || '';
    if (LAST.test(name) && !submit) {
      throw new Error(`'${name.trim().slice(0, 30)}' 은 --submit 없이는 누르지 않음`);
    }
    await spot.click();
    await page.waitForTimeout(1200);
  }
  else if (act === 'toggle') {
    if (!(await spot.evaluate(e => e.matches('input[type="checkbox"],input[type="radio"]')))) {
      throw new Error('toggle 은 켜고 끄는 칸에만 씀');
    }
    await spot.dispatchEvent('click');
    await page.waitForTimeout(1200);
  }
  else if (act === 'pick') {
    await spot.selectOption({ label: text });
  }
  else if (act === 'files') {
    await spot.setInputFiles(more.map(f => join(HERE, 'files', f)));
    await page.waitForTimeout(3000);
  }
  else if (act === 'fill') {
    if (await spot.evaluate(e => e.isContentEditable)) {
      await spot.click();
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.press('Delete');
      for (const [i, row] of text.split('\n').entries()) {
        if (i) {
          await page.keyboard.press('Enter');
        }
        if (row) {
          await page.keyboard.insertText(row);
        }
      }
    }
    else {
      await spot.fill(text);
    }
    await page.waitForTimeout(400);
  }
  else {
    throw new Error(`모르는 일: ${act}`);
  }
}

// ---- 새 글 하나를 처음부터 끝까지
const plain = text => (text ?? '').replace(/\s+/g, '');
const wish = () => ({
  title: part('제목').split('\n')[0],
  text: part('서비스 설명'),
  price: part('가격').match(/^([\d,]+)원/)[1],
  name: part('가격').match(/^가격 제목: (.+)$/m)[1],
  note: part('가격').match(/^가격 설명: (.+)$/m)[1],
  file: part('보내는 파일').match(/^(\S+\.zip)/)[1],
  words: part('검색 키워드').split('\n')[0].split(', '),
  asks: faqs(),
  pictures: [...part('그림 (이 순서로)').matchAll(/^\d+\. (\S+\.png)/gm)].map(m => m[1]),
});
const words = () => page.evaluate(() => (document.querySelector('main') ?? document.body).innerText);
async function until(what, check, seconds = 15) {
  for (let i = 0; i < seconds * 2; i++) {
    if (await check()) {
      return;
    }
    await pause(500);
  }
  throw new Error(`${seconds}초를 기다려도 안 됨: ${what}`);
}
const button = name => page.locator('button,[role="button"],[role="option"]').filter({ hasText: name, visible: true });

// 사람이 로그인할 때까지 기다린다. 로그인하지 않으면 크몽이 /my-gigs 를 첫 화면으로 돌려보낸다.
async function login(seconds = 420) {
  const all = () => browser.contexts().flatMap(c => c.pages()).filter(p => OURS.test(p.url()));
  const inside = () => all().find(p => new URL(p.url()).pathname.startsWith('/my-gigs'));
  const end = Date.now() + seconds * 1000;
  for (let i = 1; !inside(); i++) {
    if (Date.now() > end) {
      throw new Error('로그인을 기다리다 멈춤');
    }
    await pause(3000);
    if (i % 5 === 0 && !inside()) {
      const answer = await browser.contexts()[0].request.get(`${HOME}/my-gigs`, { maxRedirects: 0 }).catch(() => null);
      if (answer?.status() === 200) {
        await pause(3000);
        break;
      }
    }
  }
  page = inside() ?? all().at(-1);
  page.setDefaultTimeout(8000);
}

// 제목과 카테고리를 적어 빈 글을 만든다. 크몽이 권하는 곳이 자료·템플릿 안에 있으면 그대로 따른다.
async function create(want) {
  await page.goto(`${HOME}/my-gigs?statusType=ALL`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await pause(3000);
  const mine = await words();
  say(`내 서비스: ${hide(mine.slice(Math.max(mine.lastIndexOf('서비스 상태 안내'), 0)).replace(/\s*\n\s*/g, ' / ')).slice(0, 420)}`);
  if (plain(mine).includes(plain(want.title))) {
    throw new Error('같은 제목의 글이 이미 있음');
  }
  await page.goto(`${HOME}/my-gigs`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await pause(2500);
  await page.getByText('서비스 등록하기', { exact: true }).last().click();
  await until('등록 화면', () => {
    page = browser.contexts().flatMap(c => c.pages()).find(p => /\/my-gigs\/new/.test(p.url())) ?? page;
    return page.url().includes('/my-gigs/new');
  });
  page.setDefaultTimeout(8000);
  await pause(2500);
  await page.locator('input[type="text"][maxlength="30"]').first().fill(want.title);
  await button(/^\s*1차 카테고리/).first().click();
  await pause(800);
  await button(/^\s*자료·템플릿\s*$/).last().click();
  await pause(1000);
  const advice = button(/^\s*자료·템플릿\s*\S/);
  await until('권하는 카테고리', async () => (await advice.count()) > 0, 6).catch(() => {});
  const seen = (await advice.allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
  say(`크몽이 권하는 곳: ${seen.join(' | ') || '없음'}`);
  const good = seen.findIndex(t => /^자료·템플릿[ >]*(비즈니스 문서[ >]*기업 문서 양식|문서 자료)$/.test(t));
  if (good >= 0) {
    await advice.nth(good).click();
  }
  else {
    await button(/^\s*2차 카테고리/).first().click();
    await pause(800);
    await button(/^\s*비즈니스 문서\s*$/).last().click();
    await pause(1000);
    await page.getByText('기업 문서 양식', { exact: true }).last().click();
  }
  await pause(1200);
  await page.getByText('다음', { exact: true }).last().click();
  await until('내용을 적는 화면', () => EDIT.test(page.url()), 25);
  writeFileSync(DRAFT, page.url());
  say(`만든 글: ${page.url().replace(HOME, '')}`);
}

const FILES = {
  main: 'input[type="file"][accept*="image/png"]:not([accept*="gif"])',
  more: 'input[type="file"][accept*="image/gif"]',
  sold: 'input[type="file"][accept*=".zip"]',
};
const KEYWORD = 'input[type="text"][maxlength="20"]';
const pack = () => page.locator('input[type="checkbox"]').and(page.getByLabel('패키지로 설정')).first();
// 크몽은 저장하면서 파는 파일의 이름을 바꾼다. 그래서 이름이 아니라 파일이 들어 있는지를 본다.
const sold = text => /자료·템플릿 파일[\s\S]*?STANDARD\s+\S+\.zip/.test(text);
const here = names => names.map(f => join(HERE, 'files', f));

// '판매 핵심 정보'는 접혀 있어서 검색 키워드와 자주 묻는 질문이 보이지 않는다.
async function unfold() {
  await page.locator('[contenteditable="true"]').first().waitFor({ timeout: 25000 });
  await pause(2000);
  if (!(await page.locator(KEYWORD).filter({ visible: true }).count())) {
    await page.getByText('작성하면 수익을 높일 수 있어요', { exact: true }).last().click();
    await pause(1500);
  }
}

async function fillAll(want) {
  await unfold();
  await step('fill editor @서비스 설명');
  say('적음: 설명');
  if (await pack().isChecked()) {
    await pack().dispatchEvent('click');
    await until('가격을 한 가지로', async () => !(await pack().isChecked()), 5);
    await pause(800);
  }
  if (!/메인 이미지\s*\(1\/1\)/.test(await words())) {
    await page.locator(FILES.main).first().setInputFiles(here(want.pictures.slice(0, 1)));
    await until('메인 그림', async () => /메인 이미지\s*\(1\/1\)/.test(await words()), 60);
  }
  const count = want.pictures.length - 1;
  const full = new RegExp(`상세 이미지\\s*\\(${count}/9\\)`);
  if (!full.test(await words())) {
    if (!/상세 이미지\s*\(0\/9\)/.test(await words())) {
      throw new Error('상세 그림이 일부만 들어 있음');
    }
    await page.locator(FILES.more).first().setInputFiles(here(want.pictures.slice(1)));
    await until('상세 그림', async () => full.test(await words()), 120);
  }
  say(`넣음: 그림 ${count + 1}장`);
  await page.locator('textarea[name^="PACKAGE_OPTION_GROUP.valueData.packages.0.values.0."]').first().fill(want.name);
  await page.locator('textarea[name^="PACKAGE_OPTION_GROUP.valueData.packages.1.values.0."]').first().fill(want.note);
  await page.locator('input[type="text"]:enabled:visible').first().fill(want.price.replaceAll(',', ''));
  say('적음: 가격');
  if (!sold(await words())) {
    await page.locator(FILES.sold).first().setInputFiles(here([want.file]));
    await until('파는 파일', async () => (await words()).includes(want.file), 90);
  }
  say('넣음: 파는 파일');
  for (const [i, word] of want.words.entries()) {
    if (new RegExp(`검색 키워드\\s*\\([${i + 1}-5]/5\\)`).test(await words())) {
      continue;
    }
    await page.locator(KEYWORD).first().fill(word);
    await page.keyboard.press('Enter');
    await until(`키워드 ${word}`, async () => new RegExp(`검색 키워드\\s*\\(${i + 1}/5\\)`).test(await words()), 6);
  }
  say('적음: 검색 키워드');
  await step('faq');
  await page.getByText('임시 저장하기', { exact: true }).last().click();
  await until('임시 저장', () => page.evaluate(() => document.body.innerText.includes('저장됐어요')), 15);
  say('임시 저장함');
}

// 크몽에 저장된 글을 새로 열어 listing.md 와 한 칸씩 맞춰 본다.
async function compare(want) {
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  await unfold();
  for (let i = 0; i < 12; i++) {
    await page.mouse.wheel(0, 700);
    await pause(250);
  }
  const now = await page.evaluate(() => ({
    text: (document.querySelector('main') ?? document.body).innerText,
    body: document.querySelector('[contenteditable="true"]')?.innerText,
    name: document.querySelector('textarea[name^="PACKAGE_OPTION_GROUP.valueData.packages.0.values.0."]')?.value,
    note: document.querySelector('textarea[name^="PACKAGE_OPTION_GROUP.valueData.packages.1.values.0."]')?.value,
    price: [...document.querySelectorAll('input[type="text"]')].find(e => !e.disabled && e.getClientRects().length && e.maxLength !== 20 && e.maxLength !== 255)?.value,
    asks: [...document.querySelectorAll('input[type="text"][maxlength="255"]')].map((e, i) => [e.value, document.querySelector(`textarea[name="FAQ.valueData.faqs.${i}.answer"]`)?.value]),
    blank: [...document.querySelectorAll('main img')].filter(e => e.complete && !e.naturalWidth).length,
  }));
  const path = now.text.slice(0, now.text.indexOf('변경하기')).split('\n').map(t => t.trim()).filter(Boolean);
  const checks = {
    '제목': now.text.includes(want.title),
    '카테고리': path.includes('자료·템플릿') && (path.includes('기업 문서 양식') || path.includes('문서 자료')),
    '설명': plain(now.body) === plain(want.text),
    '가격 한 가지': !(await pack().isChecked()),
    '가격 제목': now.name === want.name,
    '가격 설명': now.note === want.note,
    '가격': now.price === want.price,
    '메인 그림': /메인 이미지\s*\(1\/1\)/.test(now.text),
    '상세 그림': new RegExp(`상세 이미지\\s*\\(${want.pictures.length - 1}/9\\)`).test(now.text),
    '깨진 그림 없음': now.blank === 0,
    '파는 파일': sold(now.text),
    '검색 키워드': want.words.every(w => now.text.includes(w)) && now.text.includes(`(${want.words.length}/5)`),
    '자주 묻는 질문': JSON.stringify(now.asks) === JSON.stringify(want.asks),
  };
  const wrong = Object.keys(checks).filter(k => !checks[k]);
  say(`맞춰 본 것 ${Object.keys(checks).length}가지 가운데 다른 것: ${wrong.join(', ') || '없음'}`);
  say(`카테고리 ${path.slice(-3).join(' > ')} / 가격 ${now.price}원 / 설명 ${plain(now.body).length}자 / 질문 ${now.asks.length}개`);
  if (wrong.length) {
    say(`크몽에 있는 것: ${JSON.stringify({ ...now, text: undefined, body: undefined, asks: wrong.includes('자주 묻는 질문') ? now.asks : undefined }).slice(0, 900)}`);
  }
  return wrong;
}

async function picture() {
  const box = await page.evaluate(() => {
    const top = text => [...document.querySelectorAll('main *')].filter(e => !e.children.length && e.textContent.trim() === text).map(e => e.getBoundingClientRect().top + scrollY).at(-1);
    return { from: top('메인 이미지'), to: top('판매 핵심 정보'), width: document.documentElement.clientWidth };
  });
  const clip = box.from && box.to > box.from ? { x: 0, y: Math.max(box.from - 60, 0), width: box.width, height: box.to - box.from + 60 } : undefined;
  await page.screenshot({ path: join(HERE, 'shot.jpg'), type: 'jpeg', quality: 70, fullPage: true, clip });
}

async function reopen() {
  await page.goto(readFileSync(DRAFT, 'utf8'), { waitUntil: 'domcontentloaded', timeout: 30000 });
  await until('만들어 둔 글', () => EDIT.test(page.url()), 10);
}

async function send(want) {
  if (!submit) {
    throw new Error('제출은 --submit 없이는 하지 않음');
  }
  if (!EDIT.test(page.url())) {
    await login();
    await reopen();
  }
  if ((await compare(want)).length) {
    throw new Error('listing.md 와 달라서 제출하지 않음');
  }
  await page.getByText('제출하기', { exact: true }).last().click();
  const box = page.locator('[role="dialog"],[aria-modal="true"]').filter({ hasText: '관련 표현은 삭제했어요' }).first();
  await box.waitFor();
  for (const tick of await box.locator('input[type="checkbox"]').all()) {
    if (!(await tick.isChecked())) {
      await tick.dispatchEvent('click');
      await pause(700);
    }
  }
  await box.getByText('제출하기', { exact: true }).last().click();
  await until('제출 완료 화면', () => page.url().includes('/complete'), 25);
  say('제출함');
  await page.goto(`${HOME}/my-gigs?statusType=ALL`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await pause(3500);
  const mine = await words();
  say(`내 서비스: ${hide(mine.slice(Math.max(mine.lastIndexOf('서비스 상태 안내'), 0)).replace(/\s*\n\s*/g, ' / ')).slice(0, 600)}`);
}

// 심사를 기다리는 글을 거두어 파는 파일만 바꾸고 다시 낸다. 다른 글의 단추를 누르지 않게 번호가 하나뿐인 줄에서만 찾는다.
async function swap(want, id, query) {
  if (!submit || !/^\d{5,}$/.test(id ?? '')) {
    throw new Error('swap <번호> <주소의 ? 뒤> --submit 으로만 함');
  }
  page.on('dialog', d => {
    say(`[확인 창] ${d.message()}`);
    d.accept();
  });
  const list = async () => {
    await page.goto(`${HOME}/my-gigs?statusType=ALL`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await pause(3500);
    return page.evaluate(number => {
      const tidy = t => (t ?? '').replace(/\s+/g, ' ').trim();
      const row = e => {
        for (let up = e.parentElement; up; up = up.parentElement) {
          const ids = [...new Set(up.innerText.match(/#\d{5,}/g) ?? [])];
          if (ids.length) {
            return ids.length === 1 && ids[0] === `#${number}`;
          }
        }
        return false;
      };
      const hits = [...document.querySelectorAll('button,a,[role="button"]')].filter(e => tidy(e.innerText) === '제출 취소' && e.getClientRects().length && row(e));
      hits[0]?.setAttribute('data-swap', '1');
      return hits.length;
    }, id);
  };
  if (await list()) {
    await page.locator('[data-swap="1"]').click();
    await pause(1500);
    const box = page.locator('[role="dialog"],[aria-modal="true"]').filter({ visible: true }).last();
    if (await box.count()) {
      const names = (await box.locator('button').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
      say(`[창] ${(await box.innerText()).replace(/\s*\n\s*/g, ' / ').slice(0, 300)}`);
      const yes = [/^제출 ?취소(하기)?$/, /^취소하기$/, /^(네|예)(,|$)/, /^확인$/].map(wanted => names.flatMap((t, i) => (wanted.test(t) ? [i] : []))).find(hit => hit.length === 1);
      if (!yes) {
        throw new Error(`어느 단추가 '제출 취소'인지 모르겠음: ${names.join(' | ')}`);
      }
      await box.locator('button').nth(yes[0]).click();
      await pause(2000);
    }
    if (await list()) {
      throw new Error('제출이 거두어지지 않음');
    }
    say(`제출을 거둠: #${id}`);
  }
  await page.goto(`${HOME}/my-gigs/edit/${id}?${query}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await unfold();
  if (!(await words()).includes(want.title)) {
    throw new Error('연 글의 제목이 listing.md 와 다름');
  }
  const name = async () => (await words()).match(/자료·템플릿 파일[\s\S]*?STANDARD\s+(\S+\.zip)/)?.[1];
  const before = await name();
  if (before) {
    const found = await page.evaluate(css => {
      const input = document.querySelector(css);
      const next = [...document.querySelectorAll('button')].find(b => input.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      const blank = Boolean(next) && !next.innerText.trim() && !next.disabled;
      if (blank) {
        next.setAttribute('data-swap', 'file');
      }
      return blank;
    }, FILES.sold);
    if (!found) {
      throw new Error('전의 파일을 빼는 단추를 찾지 못함');
    }
    await page.locator('[data-swap="file"]').click();
    await pause(1500);
    const box = page.locator('[role="dialog"],[aria-modal="true"]').filter({ visible: true }).last();
    if (await box.count()) {
      say(`[창] ${(await box.innerText()).replace(/\s*\n\s*/g, ' / ').slice(0, 300)}`);
      await box.locator('button').filter({ hasText: /^\s*(삭제|삭제하기|확인|네)\s*$/ }).last().click();
    }
    await until('전의 파일 빼기', async () => !(await name()), 10);
  }
  await page.locator(FILES.sold).first().setInputFiles(here([want.file]));
  await until('새 파일', async () => (await name()) === want.file, 120);
  await page.getByText('임시 저장하기', { exact: true }).last().click();
  await until('임시 저장', () => page.evaluate(() => document.body.innerText.includes('저장됐어요')), 15);
  writeFileSync(DRAFT, page.url());
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  await unfold();
  const after = await name();
  say(`파는 파일: ${before ?? '없음'} -> ${after}`);
  if (!after || after === before) {
    throw new Error('파는 파일이 바뀌지 않음');
  }
  await send(want);
}

// 이 도구가 만든 것만 들어 있을 때 창을 닫고 폴더째 지운다.
async function clean() {
  const made = ['chrome', 'files', 'node_modules', 'kmong.mjs', 'setup.mjs', 'package.json', 'package-lock.json', 'shot.jpg', 'draft.txt'];
  const mine = /^(listing\.md|\d{1,2}-[a-z-]+\.png|메뉴원가표\.zip|직원알바급여_2027\.zip)$/;
  const extra = [
    ...readdirSync(HERE).filter(n => !made.includes(n)),
    ...readdirSync(join(HERE, 'files')).filter(n => !mine.test(n)),
  ];
  const session = await browser?.newBrowserCDPSession();
  await session?.send('Browser.close').catch(() => {});
  await pause(4000);
  if (extra.length || basename(HERE) !== 'kmong') {
    say(`창만 닫음. 폴더에 이 도구가 만들지 않은 것이 있어 지우지 않음: ${extra.join(', ')}`);
    return;
  }
  rmSync(HERE, { recursive: true, force: true, maxRetries: 10, retryDelay: 700 });
  say(`창을 닫음. 폴더가 남아 있나: ${existsSync(HERE) ? '예' : '아니요'}`);
}

let bad = 0;
try {
  if (verb === 'do') {
    for (const line of rest) {
      await step(line);
      say(`됨: ${line.slice(0, 70)}`);
    }
  }
  else if (verb === 'shot') {
    await page.screenshot({ path: join(HERE, 'shot.jpg'), type: 'jpeg', quality: 70, fullPage: rest.includes('full') });
    say('shot.jpg');
  }
  else if (verb === 'register') {
    const want = wish();
    await login(Number(rest[0] || 420));
    say('로그인됨');
    if (!EDIT.test(page.url())) {
      await (existsSync(DRAFT) ? reopen() : create(want));
    }
    await fillAll(want);
    bad = (await compare(want)).length ? 1 : 0;
    await picture();
  }
  else if (verb === 'send') {
    await send(wish());
  }
  else if (verb === 'swap') {
    await login();
    await swap(wish(), rest[0], rest[1] ?? '');
  }
  else if (verb === 'clean') {
    await clean();
  }
  else if (verb !== 'look') {
    throw new Error(`모르는 일: ${verb}`);
  }
}
catch (error) {
  bad = 1;
  say(`멈춤: ${String(error.message).split('\n')[0]}`);
}
if (['look', 'do'].includes(verb) || (bad && verb !== 'shot' && verb !== 'clean')) {
  await look(bad ? 1500 : 2600);
}
process.exit(bad);
