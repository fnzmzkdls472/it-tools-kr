// 자판의 '다음' 을 누르면 다음 글 칸으로 가고, 마지막 칸이면 자판을 닫는다
export function chain(view) {
  view.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing || !event.target.matches('input[type=text], input[type=tel]')) {
      return;
    }
    event.preventDefault();
    const stops = [...view.querySelectorAll('input[type=text], input[type=tel], textarea')].filter(input => input.offsetParent);
    const next = stops[stops.indexOf(event.target) + 1];
    next ? next.focus() : event.target.blur();
  });
  return view;
}
