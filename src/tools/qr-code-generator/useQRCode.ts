import { type MaybeRef, get } from '@vueuse/core';
import QRCode, { type QRCodeErrorCorrectionLevel, type QRCodeToDataURLOptions } from 'qrcode';
import { isRef, ref, watch } from 'vue';

export function useQRCode({
  text,
  color: { background, foreground },
  errorCorrectionLevel,
  options,
}: {
  text: MaybeRef<string>
  color: { foreground: MaybeRef<string>; background: MaybeRef<string> }
  errorCorrectionLevel?: MaybeRef<QRCodeErrorCorrectionLevel>
  options?: QRCodeToDataURLOptions
}) {
  const qrcode = ref('');

  watch(
    [text, background, foreground, errorCorrectionLevel].filter(isRef),
    async () => {
      const value = get(text).trim();
      try {
        qrcode.value = value === ''
          ? ''
          : await QRCode.toDataURL(value, {
            color: {
              dark: get(foreground),
              light: get(background),
              ...options?.color,
            },
            errorCorrectionLevel: get(errorCorrectionLevel) ?? 'M',
            ...options,
          });
      }
      catch {
        qrcode.value = ''; // 글이 너무 길면 만들 수 없다
      }
    },
    { immediate: true },
  );

  return { qrcode };
}
