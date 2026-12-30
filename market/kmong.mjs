// 크몽 판매 글을 채우는 작은 도구. 따로 띄운 크롬 창(9333)의 크몽 쪽만 만진다.
//   node kmong.mjs look                       지금 화면에 무엇이 있는지
//   node kmong.mjs do "go /my-gigs" "click 12" "fill 4 @제목" "files 9 1-main.png"   차례로 하고 마지막 화면을 보여 준다
// @제목 처럼 쓰면 files/listing.md 의 그 칸을 넣는다. 제출하는 단추는 --submit 을 붙여야 눌린다.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = dirname(fileURLToPath(import.meta.url));
const OURS = process.env.KMONG_TEST ? /^http:\/\/127\.0\.0\.1:/ : /^https:\/\/([a-z-]+\.)?kmong\.com\//;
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

const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
const find = () => browser.contexts().flatMap(c => c.pages()).filter(p => OURS.test(p.url())).at(-1);
let page = find();
if (!page) {
  throw new Error('크몽 창이 없음');
}
page.setDefaultTimeout(8000);
let from = '';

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
    const pairs = part('자주 묻는 질문').split(/\n\s*\n/).map(b => [b.slice(0, b.indexOf('\n')), b.slice(b.indexOf('\n') + 1)]);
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
  const spot = kind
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
  else if (verb !== 'look') {
    throw new Error(`모르는 일: ${verb}`);
  }
}
catch (error) {
  bad = 1;
  say(`멈춤: ${String(error.message).split('\n')[0]}`);
}
if (verb !== 'shot') {
  await look();
}
process.exit(bad);
