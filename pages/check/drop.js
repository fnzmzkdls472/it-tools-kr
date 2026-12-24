// 파일을 끌어다 놓기. 칸을 조금 벗어나 놓아도 받는다. 받지 않으면 브라우저가 파일을 열어 버린다
export function dropping(drop, take) {
  let depth = 0;
  const over = on => drop.classList.toggle('over', on);
  const files = event => Array.from(event.dataTransfer?.types ?? []).includes('Files');
  document.addEventListener('dragenter', (event) => {
    if (files(event)) {
      depth += 1;
      over(true);
    }
  });
  document.addEventListener('dragleave', (event) => {
    if (files(event)) {
      depth -= 1;
      depth > 0 || over(false);
    }
  });
  document.addEventListener('dragover', event => files(event) && event.preventDefault());
  document.addEventListener('drop', (event) => {
    if (files(event)) {
      event.preventDefault();
      depth = 0;
      over(false);
      take(event.dataTransfer.files[0]);
    }
  });
}
