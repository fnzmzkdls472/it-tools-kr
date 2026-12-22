// 견적서와 거래명세서(/phone/quote)
import quote from '../forms/quote.js';
import { run } from './app.js';
import { build } from './form.js';
import { openKeep } from './keep.js';
import { showTrouble } from './parts.js';

const PATHS = { sheet: '/sheet' }; // 서류를 만든 횟수를 세려고 이 화면만 주소를 바꾼다. 무엇을 적었는지는 담지 않는다

openKeep('too-liz.form.quote', { tell: showTrouble }).then(keep => run({
  def: quote,
  form: build(quote),
  keep,
  url: location.origin + location.pathname.replace(PATHS.sheet, ''),
  paths: PATHS,
}));
