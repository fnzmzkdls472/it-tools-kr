import { PDFDocument, degrees } from 'pdf-lib';

// 휴대폰 사진은 눕혀서 저장하고 "세워서 보라"는 표시(EXIF 방향)를 따로 적어 둔다. 그 값을 읽는다.
function getJpgOrientation(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 2;
  while (pos + 10 < view.byteLength && view.getUint8(pos) === 0xFF && view.getUint8(pos + 1) !== 0xDA) {
    const size = view.getUint16(pos + 2);
    if (view.getUint8(pos + 1) === 0xE1 && view.getUint32(pos + 4) === 0x45786966) {
      const tiff = pos + 10;
      const little = view.getUint16(tiff) === 0x4949;
      const dir = tiff + view.getUint32(tiff + 4, little);
      const count = view.getUint16(dir, little);
      for (let i = 0; i < count; i++) {
        const entry = dir + 2 + i * 12;
        if (view.getUint16(entry, little) === 0x0112) {
          return view.getUint16(entry + 8, little);
        }
      }
      return 1;
    }
    pos += 2 + size;
  }
  return 1;
}

const TURN: Record<number, number> = { 3: 180, 6: 90, 8: 270 };

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지를 불러올 수 없습니다.'));
    img.src = src;
  });
}

// JPG/PNG가 아닌 포맷(webp, gif, bmp 등)은 캔버스로 PNG 변환
async function convertToPng(file: File): Promise<Uint8Array> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('캔버스를 사용할 수 없습니다.');
    }
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) {
      throw new Error('이미지 변환에 실패했습니다.');
    }
    return new Uint8Array(await blob.arrayBuffer());
  }
  finally {
    URL.revokeObjectURL(url);
  }
}

export async function imagesToPdf(files: File[]): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();

  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());

    let image;
    let turn = 0;
    if (file.type === 'image/jpeg' || file.type === 'image/jpg') {
      image = await pdfDoc.embedJpg(bytes);
      try {
        turn = TURN[getJpgOrientation(bytes)] ?? 0;
      }
      catch {
        turn = 0; // 방향 표시를 못 읽으면 그대로 넣는다
      }
    }
    else if (file.type === 'image/png') {
      image = await pdfDoc.embedPng(bytes);
    }
    else {
      // webp, gif, bmp 등 → PNG로 변환 후 삽입
      image = await pdfDoc.embedPng(await convertToPng(file));
    }

    // 각 이미지를 원본 크기의 한 페이지로
    const page = pdfDoc.addPage([image.width, image.height]);
    page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
    if (turn) {
      page.setRotation(degrees(turn));
    }
  }

  return pdfDoc.save();
}
