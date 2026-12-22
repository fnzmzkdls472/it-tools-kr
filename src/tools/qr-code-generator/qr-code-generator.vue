<script setup lang="ts">
import type { QRCodeErrorCorrectionLevel } from 'qrcode';
import { useQRCode } from './useQRCode';
import { useDownloadFileFromBase64 } from '@/composable/downloadBase64';

const foreground = ref('#000000ff');
const background = ref('#ffffffff');
const errorCorrectionLevel = ref<QRCodeErrorCorrectionLevel>('medium');

const errorCorrectionLevels = [
  { label: '낮음', value: 'low' },
  { label: '보통', value: 'medium' },
  { label: '높음', value: 'quartile' },
  { label: '아주 높음', value: 'high' },
];

const text = ref('https://too-liz.com');
const { qrcode } = useQRCode({
  text,
  color: {
    background,
    foreground,
  },
  errorCorrectionLevel,
  options: { width: 1024 },
});

const { download } = useDownloadFileFromBase64({ source: qrcode, filename: 'qr-code.png' });
</script>

<template>
  <c-card>
    <n-grid x-gap="12" y-gap="12" cols="1 600:3">
      <n-gi span="2">
        <c-input-text
          v-model:value="text"
          label-position="left"
          label-width="130px"
          label-align="right"
          label="넣을 글"
          multiline
          rows="1"
          autosize
          placeholder="인터넷 주소나 글을 적으세요"
          mb-6
        />
        <n-form label-width="130" label-placement="left">
          <n-form-item label="무늬 색">
            <n-color-picker v-model:value="foreground" :modes="['hex']" />
          </n-form-item>
          <n-form-item label="바탕 색">
            <n-color-picker v-model:value="background" :modes="['hex']" />
          </n-form-item>
          <c-select
            v-model:value="errorCorrectionLevel"
            label="가려져도 읽히는 정도"
            label-position="left"
            label-width="130px"
            label-align="right"
            :options="errorCorrectionLevels"
          />
        </n-form>
      </n-gi>
      <n-gi>
        <div flex flex-col items-center gap-3>
          <n-image v-if="qrcode" :src="qrcode" alt="만든 QR 코드" width="200" />
          <div v-else op-70>
            글이 없거나 너무 깁니다.
          </div>
          <c-button :disabled="!qrcode" @click="download">
            그림으로 받기
          </c-button>
        </div>
      </n-gi>
    </n-grid>
  </c-card>
</template>
