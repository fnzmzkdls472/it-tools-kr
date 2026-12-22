import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { createHead } from '@vueuse/head';

import shadow from 'vue-shadow-dom';
import { plausible } from './plugins/plausible.plugin';

import 'virtual:uno.css';

import { naive } from './plugins/naive.plugin';

import App from './App.vue';
import router from './router';
import { i18nPlugin } from './plugins/i18n.plugin';

const app = createApp(App);

app.use(createPinia());
app.use(createHead());
app.use(i18nPlugin);
app.use(router);
app.use(naive);
app.use(plausible);
app.use(shadow);

// 쪽이 준비된 다음에 띄운다. 먼저 띄우면 미리 그려 둔 화면이 사라지고 잠깐 빈 화면이 된다.
router.isReady().finally(() => {
  // 미리 그린 칸에 손님이 이미 적은 것이 앱이 뜨면서 지워지지 않게 옮겨 적는다
  const fields = () => Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('#app input:not([type=file]):not([type=checkbox]):not([type=radio]):not([readonly]), #app textarea:not([readonly])'));
  // 뒤로 가기나 새로 고침으로 브라우저가 되살린 글은 옮기지 않는다. 고른 단추는 되살아나지 않아서, 글만 남으면 다른 답이 나온다
  const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  const again = visit?.type === 'back_forward' || visit?.type === 'reload';
  const before = fields().map((el) => {
    const focused = el === document.activeElement;
    return { value: el.value, typed: el.value !== el.defaultValue && (!again || focused), focused, at: el.selectionStart };
  });
  // 읽던 자리도 옮긴다. 옮기지 않으면 아래를 읽던 손님이 맨 위로 튄다
  const boxes = () => Array.from(document.querySelectorAll('#app .n-layout-scroll-container'));
  const tops = boxes().map(el => el.scrollTop);
  app.mount('#app');
  boxes().forEach((el, i) => {
    el.scrollTop = tops[i] ?? 0;
  });
  const now = fields();
  if (now.length !== before.length) {
    return;
  }
  before.forEach((b, i) => {
    if (b.typed) {
      now[i].value = b.value;
      now[i].dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (b.focused) {
      now[i].focus({ preventScroll: true });
      if (!b.typed) {
        now[i].select(); // 눌러만 둔 칸에 앱이 처음 글을 채웠으면 통째로 골라 둔다. 커서가 맨 앞에 있으면 적는 글이 그 앞에 붙는다
      }
      else if (b.at !== null) {
        now[i].setSelectionRange(b.at, b.at);
      }
    }
  });
});
