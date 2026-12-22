// 작업확인서(/phone/work-report)
import report from '../forms/work-report.js';
import { run } from './app.js';
import { build } from './form.js';
import { openKeep } from './keep.js';
import { showTrouble } from './parts.js';

const PATHS = { sheet: '/sheet' }; // 서류를 만든 횟수를 세려고 이 화면만 주소를 바꾼다. 무엇을 적었는지는 담지 않는다

openKeep('too-liz.form.work-report', { tell: showTrouble }).then(keep => run({
  def: report,
  form: build(report),
  keep,
  url: location.origin + location.pathname.replace(PATHS.sheet, ''),
  paths: PATHS,
}));
