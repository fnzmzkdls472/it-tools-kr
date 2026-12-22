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

// 처음 적혀 있는 주소는 예시다. 누르면 비우고, 아무것도 적지 않고 나가면 되돌린다. 그대로 두면 손님이 넣은 주소와 섞인다
const example = 'https://too-liz.com';
const text = ref(example);
function clearExample() {
  if (text.value === example) {
    text.value = '';
  }
}
function restoreExample() {
  if (!text.value.trim()) {
    text.value = example;
  }
}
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

const description = `
## 자주 묻는 질문

**QR코드에 끝나는 날이 있나요?** 없습니다. 적은 주소가 QR코드 안에 그대로 들어갑니다. 그 주소가 없어지면 그때는 열리지 않습니다.

**인쇄해도 되나요?** 네. 가로와 세로가 1,024픽셀인 그림으로 받습니다. 인쇄하기 전에 휴대폰으로 한 번 찍어 보세요.
`;
</script>

<template>
  <div>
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
            @focusin="clearExample"
            @focusout="restoreExample"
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
              {{ text.trim() ? '글이 너무 깁니다. 줄여 주세요.' : '적으면 여기에 QR코드가 나옵니다.' }}
            </div>
            <c-button :disabled="!qrcode" @click="download">
              그림으로 받기
            </c-button>
          </div>
        </n-gi>
      </n-grid>
    </c-card>

    <c-markdown :markdown="description" mt-8 />
  </div>
</template>
