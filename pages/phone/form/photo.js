// 찍은 사진을 줄인다. 다시 그려서 만들기 때문에 찍은 곳(위치)과 찍은 때 같은 정보는 남지 않는다.
const LONG = 1280; // 긴 쪽의 점 수. 200dpi 로 뽑아도 종이의 4분의 3 너비까지 또렷하다
const QUALITY = 0.8;

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('사진을 열 수 없습니다. 다른 사진을 고르거나 다시 찍어 주세요.'));
    img.src = src;
  });
}

function fitSize(w, h, long = LONG) {
  const scale = Math.min(1, long / Math.max(w, h));
  return [w, h].map(side => Math.max(1, Math.round(side * scale)));
}

// 고르거나 찍은 파일을 서류에 넣을 글자(data:image/jpeg)로 바꾼다. 누워 있는 사진은 브라우저가 바로 세워 준다
// long: 긴 쪽을 몇 점까지 남길지. 로고처럼 작게 들어가는 그림은 더 줄인다
export async function shrink(file, long = LONG) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = fitSize(img.naturalWidth, img.naturalHeight, long);
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#fff'; // 바탕이 비치는 그림이 까맣게 되지 않게
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const text = canvas.toDataURL('image/jpeg', QUALITY);
    canvas.width = canvas.height = 0; // 아이폰은 캔버스 메모리가 작다
    if (!text.startsWith('data:image/')) { // 메모리가 모자라면 오류 없이 빈 그림이 나온다
      throw new Error('사진을 줄이지 못했습니다. 이 사진을 다시 골라 주세요.');
    }
    return text;
  }
  finally {
    URL.revokeObjectURL(url);
  }
}
