// 사이트의 쪽에 붙은 양식을 연다. 쪽마다 run-*.js 가 정의 하나를 골라 부른다
import { run } from './app.js';
import { build } from './form.js';
import { openKeep } from './keep.js';
import { showTrouble } from './parts.js';

const PATHS = { sheet: '/sheet' }; // 서류를 만든 횟수를 세려고 이 화면만 주소를 바꾼다. 무엇을 적었는지는 담지 않는다

// key: 적은 것을 두는 자리의 이름. page.mjs 에 적는 key 와 같아야 한다. 한 번 올린 뒤에는 바꾸지 않는다
export function start(def, key) {
  openKeep(`too-liz.form.${key}`, { tell: showTrouble }).then(keep => run({
    def,
    form: build(def),
    keep,
    url: location.origin + location.pathname.replace(PATHS.sheet, ''),
    paths: PATHS,
  }));
}
