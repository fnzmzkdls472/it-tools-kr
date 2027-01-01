<<<<<<< HEAD
// 이 쪽을 연 것과 사는 단추를 누른 것을 센다. 숫자만 보내고, 보내지 못해도 화면은 그대로다(count.js)
=======
// 이 쪽을 연 것과 맛보기, 사는 단추를 누른 것을 센다. 숫자만 보내고, 보내지 못해도 화면은 그대로다(count.js)
>>>>>>> origin/main
(function () {
  const item = location.pathname.replace(/\/$/, '').split('/').pop();
  const test = navigator.webdriver || new URLSearchParams(location.search).has('t') ? ' test' : '';
  const tell = function (what) {
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/count', `${item} ${what}${test}`);
    }
  };
  const press = function (event) {
    // 가운데 단추로 새 창에 여는 것까지. 오른쪽 단추는 아니다
<<<<<<< HEAD
    if (event.button !== 2 && event.target.closest('a[data-buy]')) {
      tell('buy');
=======
    const link = event.button !== 2 && event.target.closest('a[data-buy],a[download]');
    if (link) {
      tell(link.hasAttribute('download') ? 'trial' : 'buy');
>>>>>>> origin/main
    }
  };
  document.addEventListener('click', press);
  document.addEventListener('auxclick', press);
  // 브라우저가 미리 그려 둔 것은 실제로 보일 때 센다
  if (document.prerendering) {
    document.addEventListener('prerenderingchange', () => tell('view'), { once: true });
  }
  else {
    tell('view');
  }
})();
