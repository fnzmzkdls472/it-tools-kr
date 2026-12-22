<script setup lang="ts">
import {
  EAPMethods,
  EAPPhase2Methods,
  useWifiQRCode,
} from './useQRCode';
import { useDownloadFileFromBase64 } from '@/composable/downloadBase64';

const foreground = ref('#000000ff');
const background = ref('#ffffffff');

const ssid = ref();
const password = ref();
const eapMethod = ref();
const isHiddenSSID = ref(false);
const eapAnonymous = ref(false);
const eapIdentity = ref();
const eapPhase2Method = ref();

const { qrcode, encryption } = useWifiQRCode({
  ssid,
  password,
  eapMethod,
  isHiddenSSID,
  eapAnonymous,
  eapIdentity,
  eapPhase2Method,
  color: {
    background,
    foreground,
  },
  options: { width: 1024 },
});

const { download } = useDownloadFileFromBase64({ source: qrcode, filename: 'qr-code.png' });

const description = `
## 자주 묻는 질문

**손님에게 비밀번호가 보이나요?** 보일 수 있습니다. QR코드 안에 비밀번호가 그대로 들어갑니다. 손님용 와이파이에만 쓰세요.
`;
</script>

<template>
  <div>
    <c-card>
      <div grid grid-cols-1 gap-12>
        <div>
          <c-select
            v-model:value="encryption"
            mb-4
            label="보안 방식"
            default-value="WPA"
            label-position="left"
            label-width="130px"
            label-align="right"
            :options="[
              {
                label: '비밀번호 없음',
                value: 'nopass',
              },
              {
                label: 'WPA/WPA2',
                value: 'WPA',
              },
              {
                label: 'WEP',
                value: 'WEP',
              },
              {
                label: 'WPA2-EAP',
                value: 'WPA2-EAP',
              },
            ]"
          />
          <div class="mb-6 flex flex-row flex-wrap items-center gap-2">
            <c-input-text
              v-model:value="ssid"
              label-position="left"
              label-width="130px"
              label-align="right"
              label="와이파이 이름"
              rows="1"
              autosize
              placeholder="이름을 적으세요"
              mb-6
            />
            <n-checkbox v-model:checked="isHiddenSSID">
              숨긴 와이파이
            </n-checkbox>
          </div>
          <c-input-text
            v-if="encryption !== 'nopass'"
            v-model:value="password"
            label-position="left"
            label-width="130px"
            label-align="right"
            label="비밀번호"
            rows="1"
            autosize
            type="password"
            placeholder="비밀번호를 적으세요"
            mb-6
          />
          <c-select
            v-if="encryption === 'WPA2-EAP'"
            v-model:value="eapMethod"
            label="EAP 방식"
            label-position="left"
            label-width="130px"
            label-align="right"
            :options="EAPMethods.map((method) => ({ label: method, value: method }))"
            searchable mb-4
          />
          <div v-if="encryption === 'WPA2-EAP'" class="mb-6 flex flex-row items-center gap-2">
            <c-input-text
              v-model:value="eapIdentity"
              label-position="left"
              label-width="130px"
              label-align="right"
              label="사용자 이름"
              rows="1"
              autosize
              placeholder="사용자 이름을 적으세요"
              mb-6
            />
            <n-checkbox v-model:checked="eapAnonymous">
              익명
            </n-checkbox>
          </div>
          <c-select
            v-if="encryption === 'WPA2-EAP'"
            v-model:value="eapPhase2Method"
            label="EAP 2단계 방식"
            label-position="left"
            label-width="130px"
            label-align="right"
            :options="EAPPhase2Methods.map((method) => ({ label: method, value: method }))"
            searchable mb-4
          />
          <n-form label-width="130" label-placement="left">
            <n-form-item label="무늬 색">
              <n-color-picker v-model:value="foreground" :modes="['hex']" />
            </n-form-item>
            <n-form-item label="바탕 색">
              <n-color-picker v-model:value="background" :modes="['hex']" />
            </n-form-item>
          </n-form>
        </div>
        <div v-if="qrcode">
          <div flex flex-col items-center gap-3>
            <img alt="wifi-qrcode" :src="qrcode" width="200">
            <c-button @click="download">
              그림으로 받기
            </c-button>
          </div>
        </div>
      </div>
    </c-card>

    <c-markdown :markdown="description" mt-8 />
  </div>
</template>
