// 길이가 든 칸(쉰 시간, 외출 시간, 일한 시간)을 분으로 읽는다
import { clean } from './date.js';
import { excelTime } from './digits.js';
import { timesIn } from './time.js';

const DAY = 1440;
const COUNTS = { 한: 1, 두: 2, 세: 3, 네: 4 };
// '(60)', '30分', '한 시간 반', '반시간' 을 흔한 꼴로
const usual = text => text.replace(/^\(([^()]*)\)$/, '$1').replace(/分/g, '분').replace(/時間/g, '시간').replace(/(^|[^가-힣])(한|두|세|네)\s*(?=시간)/g, (all, a, b) => a + COUNTS[b]).replace(/(^|[^가-힣])반\s*시간/g, '$130분').trim();
// unit 은 'min' 'hour' 'clock' 또는 모르면 ''. most 는 단위를 모르는 수를 분으로 볼 가장 작은 값. 비었으면 null, 못 읽으면 NaN. 구간이면 { spans: [[앞, 뒤]] }
export function lengthIn(given, known = '', most = 0) {
  if (typeof given === 'number') {
    const unit = known || (!most ? '' : given < most ? 'hour' : 'min');
    return unit === 'hour' ? Math.round(given * 60) : unit === 'min' ? Math.round(given) : given < 1 && given > 0 && unit === 'clock' ? Math.round(given * DAY) : Number.NaN;
  }
  const text = usual(clean(given));
  if (!text || /^[-~:=.\s_/―]+$/.test(text) || /^null$/i.test(text)) {
    return null;
  }
  if (/^-\d{1,3}:\d\d/.test(text)) { // 자정을 넘긴 날을 그대로 빼서 '-14:50' 이 된 것
    return null;
  }
  if (/^(?:(?:휴게|휴식|점심)\s*(?:시간)?\s*)?(?:없음|무|x|안\s?쉼|못\s?쉼|미사용|0분|0시간)$/i.test(text)) {
    return 0;
  }
  const [, one, times] = text.match(/^(\d[^x×*]*?)\s*(?:[x×*]\s*|\s)([1-9])\s*(?:회|번)?$/i) ?? []; // '30분 x 2', '30분 2회'
  const parts = times && !/^\d+$/.test(one) ? Array(Number(times)).fill(one) : text.split(/\s*[+]\s*/); // '60+30'
  if (parts.length > 1 && parts.every(x => /^\d/.test(x))) {
    const list = parts.map(x => lengthIn(x, known, most));
    return list.every(x => typeof x === 'number') ? list.reduce((n, x) => n + x, 0) : Number.NaN;
  }
  const excel = excelTime(text);
  if (!Number.isNaN(excel)) {
    return excel;
  }
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    return lengthIn(Number(text), known, most);
  }
  const colon = text.match(/^(\d{1,3}):(\d\d)(?::\d\d)?$/);
  if (colon) {
    return Number(colon[1]) * 60 + Number(colon[2]);
  }
  const x = timesIn(text, /^\d{1,2}(?:\.5)?\s*[~-]\s*\d{1,2}(?:\.5)?$/.test(text)); // '12-13'
  const span = x.spans[0] ?? x.rest[0];
  if (span?.[0] && span[1]) {
    return { spans: [...x.spans, ...x.rest].filter(y => y[0] && y[1]).map(([a, b]) => [a.t, b.t < a.t ? b.t + DAY : b.t]) };
  }
  return x.vague ? Number.NaN : x.len ?? x.brk ?? x.sum ?? x.gone ?? Number.NaN; // '한 시간쯤' 은 짐작하지 않는다
}
