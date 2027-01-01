// 좁은 화면 아래에 붙는 사는 단추. 쪽 안의 사는 단추가 보이는 동안에는 숨긴다. 같은 단추가 둘 보이지 않게 한다
(function () {
  const bar = document.querySelector('.buybar');
  if (!bar || !('IntersectionObserver' in window)) {
    return;
  }
  const seen = new Set();
  const watch = new IntersectionObserver((list) => {
    list.forEach(({ target, isIntersecting }) => seen[isIntersecting ? 'add' : 'delete'](target));
    bar.hidden = seen.size > 0;
  });
  document.querySelectorAll('a[data-buy]').forEach((a) => {
    if (!bar.contains(a)) {
      watch.observe(a);
    }
  });
})();
