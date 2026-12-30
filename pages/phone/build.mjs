// 휴대폰 도구의 자바스크립트를 하나로 묶어 쪽을 만든다.
// 혼자 돌리면(node pages/phone/build.mjs <폴더>) 그 폴더에 시험용 쪽을 만든다.
import { cp, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { blanks } from '../blanks.mjs';
import { BUSINESS } from '../config.mjs';
import { checklist } from './checklist.mjs';
import { claimTicket } from './claim-ticket.mjs';
import { closingReport } from './closing-report.mjs';
import { consentForm } from './consent-form.mjs';
import { deliveryReceipt } from './delivery-receipt.mjs';
import { expenseReport } from './expense-report.mjs';
import { fireCheck } from './fire-check.mjs';
import { open } from './open.mjs';
import { orderForm } from './order-form.mjs';
import { parcelOrders } from './parcel-orders.mjs';
import { payroll } from './payroll.mjs';
import { quote } from './quote.mjs';
import { riskAssessment } from './risk-assessment.mjs';
import { shopNotice } from './shop-notice.mjs';
import { staffSchedule } from './staff-schedule.mjs';
import { statement } from './statement.mjs';
import { tbmLog } from './tbm-log.mjs';
import { tuitionCertificate } from './tuition-certificate.mjs';
import { vehicleLog } from './vehicle-log.mjs';
import { workReport } from './work-report.mjs';

// esbuild 는 vite 안에 든 것을 쓴다
const require = createRequire(import.meta.url);
const esbuild = createRequire(require.resolve('vite'))('esbuild');
const here = name => fileURLToPath(new URL(name, import.meta.url));

// 자바스크립트나 CSS 를 HTML 안에 넣을 수 있게 하나로 묶고 줄인다
export async function bundle(file) {
  const { outputFiles } = await esbuild.build({
    entryPoints: [here(file)],
    bundle: true,
    minify: true,
    write: false,
    format: 'iife',
    target: ['ios15', 'chrome100'],
    charset: 'utf8',
    external: ['/s/*'],
  });
  return outputFiles[0].text.trim().replace(/<\/(script|style)/gi, '<\\/$1');
}

// 쪽 하나씩. 사이트에 붙일 때 pages/phones.mjs 와 scripts/pages.mjs 가 부른다
export async function statementPage() {
  return statement({ script: await bundle('statement/app.js'), css: await bundle('phone.css') });
}
export async function reportPage() {
  return workReport({ script: await bundle('form/run-report.js'), css: await bundle('form/form.css') });
}
export async function quotePage() {
  return quote({ script: await bundle('form/run-quote.js'), css: await bundle('form/form.css') });
}
export async function receiptPage() {
  return deliveryReceipt({ script: await bundle('form/run-receipt.js'), css: await bundle('form/form.css') });
}
export async function expensePage() {
  return expenseReport({ script: await bundle('form/run-expense.js'), css: await bundle('form/form.css') });
}
export async function schedulePage() {
  return staffSchedule({ script: await bundle('schedule/app.js'), css: await bundle('schedule/schedule.css') });
}
export async function orderPage() {
  return orderForm({ script: await bundle('order/app.js'), css: await bundle('order/order.css') });
}
export async function claimPage() {
  return claimTicket({ script: await bundle('claim/app.js'), css: await bundle('claim/claim.css') });
}
export async function closingPage() {
  return closingReport({ script: await bundle('closing/app.js'), css: await bundle('closing/closing.css') });
}
export async function noticePage() {
  return shopNotice({ script: await bundle('notice/app.js'), css: await bundle('notice/notice.css') });
}
export async function drivePage() {
  return vehicleLog({ script: await bundle('drive/app.js'), css: await bundle('drive/drive.css') });
}
export async function consentPage() {
  return consentForm({ script: await bundle('consent/app.js'), css: await bundle('consent/consent.css') });
}
export async function checkPage() {
  return checklist({ script: await bundle('checklist/app.js'), css: await bundle('checklist/checklist.css') });
}
export async function parcelPage() {
  return parcelOrders({ script: await bundle('parcel/app.js'), css: await bundle('parcel/parcel.css') });
}
export async function firePage() {
  return fireCheck({ script: await bundle('fire/app.js'), css: await bundle('fire/fire.css') });
}
export async function tuitionPage() {
  return tuitionCertificate({ script: await bundle('tuition/app.js'), css: await bundle('tuition/tuition.css') });
}
export async function payrollPage() {
  return payroll({ script: await bundle('payroll/app.js'), css: await bundle('payroll/payroll.css') });
}
// 안전 서류 두 쪽은 도구 하나를 함께 쓴다. 첫 화면만 다르다
const safety = async () => ({ script: await bundle('safety/app.js'), css: await bundle('safety/safety.css') });
export async function tbmPage() {
  return tbmLog(await safety());
}
export async function riskPage() {
  return riskAssessment(await safety());
}
// 빈 양식 모음(/forms). 양식마다 가게 이름을 찍는 화면이 들어 있다
export async function blanksPage() {
  return blanks({ script: await bundle('papers/app.js'), css: await bundle('papers/papers.css') });
}
// 손님의 잠근 양식을 여는 쪽. /f/번호 가 모두 이 쪽이다
export async function openPage() {
  return open({ script: await bundle('form/run-open.js'), css: await bundle('../style.css') + await bundle('form/form.css') });
}
// 눌러 보는 본보기의 글(sample.mjs)은 맞춤 제작을 열 때 함께 넣는다. 그 전에는 파일이 없어도 된다
export async function samplePage() {
  const { sample } = await import('./sample.mjs');
  return sample({ script: await bundle('form/run-sample.js'), css: await bundle('form/form.css') });
}
export async function signPage() {
  const { sampleSign } = await import('./sample-sign.mjs');
  return sampleSign({ script: await bundle('form/run-sign.js'), css: await bundle('form/form.css') });
}

// 만들 쪽의 [파일 이름, HTML]. 명세서 화면의 주소(/sheet)로 바로 들어와도 같은 쪽이 열린다
// 눌러 보는 본보기(custom/phone, custom/sign)는 돈을 받고 맡는 일이 열렸을 때만 만든다
export async function phonePages(selling = Boolean(BUSINESS)) {
  const html = await statementPage();
  const report = await reportPage();
  const quotes = await quotePage();
  const receipt = await receiptPage();
  const expense = await expensePage();
  const schedule = await schedulePage();
  const order = await orderPage();
  const claim = await claimPage();
  const closing = await closingPage();
  const notice = await noticePage();
  const drive = await drivePage();
  const consent = await consentPage();
  const tbm = await tbmPage();
  const risk = await riskPage();
  const check = await checkPage();
  const fire = await firePage();
  const parcel = await parcelPage();
  const tuition = await tuitionPage();
  const pay = await payrollPage();
  return [
    ['phone/monthly-statement.html', html],
    ['phone/monthly-statement/sheet.html', html],
    ['phone/work-report.html', report],
    ['phone/work-report/sheet.html', report],
    ['phone/quote.html', quotes],
    ['phone/quote/sheet.html', quotes],
    ['phone/delivery-receipt.html', receipt],
    ['phone/delivery-receipt/sheet.html', receipt],
    ['phone/expense-report.html', expense],
    ['phone/expense-report/sheet.html', expense],
    ['phone/staff-schedule.html', schedule],
    ['phone/staff-schedule/sheet.html', schedule],
    ['phone/order-form.html', order],
    ['phone/order-form/sheet.html', order],
    ['phone/claim-ticket.html', claim],
    ['phone/claim-ticket/sheet.html', claim],
    ['phone/closing-report.html', closing],
    ['phone/closing-report/sheet.html', closing],
    ['phone/shop-notice.html', notice],
    ['phone/shop-notice/sheet.html', notice],
    ['phone/vehicle-log.html', drive],
    ['phone/vehicle-log/sheet.html', drive],
    ['phone/consent-form.html', consent],
    ['phone/consent-form/sheet.html', consent],
    ['phone/tbm-log.html', tbm],
    ['phone/tbm-log/sheet.html', tbm],
    ['phone/risk-assessment.html', risk],
    ['phone/risk-assessment/sheet.html', risk],
    ['phone/checklist.html', check],
    ['phone/checklist/sheet.html', check],
    ['phone/fire-check.html', fire],
    ['phone/fire-check/sheet.html', fire],
    ['phone/parcel-orders.html', parcel],
    ['phone/parcel-orders/sheet.html', parcel],
    ['phone/tuition-certificate.html', tuition],
    ['phone/tuition-certificate/sheet.html', tuition],
    ['phone/payroll.html', pay],
    ['phone/payroll/sheet.html', pay],
    ['forms.html', await blanksPage()],
    ['f.html', await openPage()],
    ...(selling ? [['custom/phone.html', await samplePage()], ['custom/sign.html', await signPage()]] : []),
  ];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [,, out] = process.argv;
  if (!out) {
    throw new Error('쪽을 만들 폴더를 적으세요: node pages/phone/build.mjs <폴더>');
  }
  for (const [name, html] of await phonePages(true)) {
    await mkdir(dirname(join(out, name)), { recursive: true });
    await writeFile(join(out, name), html);
    process.stdout.write(`${name} ${Math.round(html.length / 1024)}KB\n`);
  }
  await cp(here('../assets'), join(out, 's'), { recursive: true });
  // 본보기의 쓰던 종이 그림. 사이트에 붙이면서 pages/assets/img 로 옮겼으면 위에서 이미 들어갔다
  await cp(here('forms/order-before.png'), join(out, 's/img/order-before.png')).catch(() => {});
  for (const icon of ['favicon.ico', 'apple-touch-icon.png']) {
    await cp(here(`../../public/${icon}`), join(out, icon));
  }
}
