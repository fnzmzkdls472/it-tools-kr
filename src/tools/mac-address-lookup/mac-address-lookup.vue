<script setup lang="ts">
import type { Vendors } from './mac-address-lookup.service';
import { MOST, colons, lookUp, noteOf, readAddresses, readVendors } from './mac-address-lookup.service';
import { koreanName } from './makers';
import { useCopy } from '@/composable/copy';

const input = ref('');
const vendors = shallowRef<Vendors>();
const failed = ref(false);

const reading = computed(() => readAddresses(input.value));
const wanted = computed(() => reading.value.full.length > 0 ? reading.value.full : [reading.value.part].filter(part => part.length >= 6));

const hint = computed(() => {
  if (input.value.trim() === '' || wanted.value.length > 0) {
    return '';
  }
  return reading.value.part
    ? '앞의 여섯 자리까지는 적어야 회사를 찾을 수 있습니다.'
    : 'MAC 주소를 찾지 못했습니다. 0부터 9까지의 숫자와 A부터 F까지의 글자로 된 12자리입니다.';
});

// 목록은 500KB쯤이다. 주소를 적었을 때 한 번만 받는다
async function open() {
  failed.value = false;
  try {
    const list = await import('./vendors.txt?raw');
    vendors.value = readVendors(list.default);
  }
  catch {
    failed.value = true;
  }
}
watch(wanted, ({ length }) => {
  if (length > 0 && !vendors.value) {
    open();
  }
});

const answers = computed(() => {
  const list = vendors.value;
  return list
    ? wanted.value.map((digits) => {
      const answer = lookUp(digits, list);
      return { ...answer, address: colons(digits), korean: koreanName(answer.firm?.name ?? ''), note: noteOf(answer) };
    })
    : [];
});
const found = computed(() => answers.value.filter(({ firm }) => firm).length);

const copied = computed(() => answers.value.map(({ address, firm, korean, note }) => [address, korean, firm?.name ?? note, firm?.country ?? ''].join('\t')).join('\n'));
const { copy } = useCopy({ source: copied, text: '결과를 복사했습니다' });

const examples = ['64:E5:99:12:34:56', '00-26-37-12-34-56', '5A:3C:91:12:34:56'];

const description = `
## MAC 주소로 무엇을 알 수 있나요?

MAC 주소(맥 주소)는 와이파이나 랜선에 붙는 기기마다 있는 12자리 번호입니다. 앞자리는 국제 기관(IEEE)이 회사마다 나눠 준 것이라서, 그 기기나 안에 든 통신 부품을 **어느 회사가 만들었는지** 알 수 있습니다. 누구의 기기인지, 어디에 있는지는 알 수 없습니다.

통신 부품을 만든 회사가 나올 때도 있습니다. 그래서 기기에 적힌 상표와 다를 수 있습니다.

## 가게 와이파이에 모르는 기기가 붙어 있을 때

1. 공유기 관리 화면에서 붙어 있는 기기의 목록을 찾습니다.
2. 목록을 통째로 복사해서 위 칸에 붙여 넣습니다. 주소만 골라 한꺼번에 찾아 줍니다.
3. 나온 회사를 보고 우리 포스기, 프린터, CCTV, 휴대폰인지 하나씩 맞춰 봅니다.
4. 그래도 모르는 기기가 남으면 와이파이 비밀번호를 바꾸세요. 비밀번호를 바꾸면 모든 기기를 다시 붙여야 합니다.

바꾼 비밀번호는 [와이파이 QR코드](/wifi-qrcode-generator)로 만들어 붙여 두면 손님이 치지 않아도 됩니다.

## 회사가 나오지 않는 휴대폰

요즘 휴대폰은 와이파이마다 주소를 지어내서 씁니다. 가게마다 같은 주소가 보이면 그 사람이 어디를 다녔는지 알 수 있기 때문입니다. 지어낸 주소는 둘째 자리가 **2, 6, A, E** 가운데 하나입니다. 공유기에 주소를 등록해 두고 쓰는 곳에서는 휴대폰에서 이 기능을 끄고 진짜 주소를 등록해야 합니다.

- **아이폰:** 설정에서 Wi-Fi를 누르고, 붙어 있는 와이파이 옆의 정보(i) 단추를 누르면 '비공개 Wi-Fi 주소'가 있습니다. ([Apple 안내](https://support.apple.com/ko-kr/102509))
- **갤럭시:** 붙어 있는 와이파이의 설정에서 'MAC 주소 유형'을 '휴대전화 MAC'으로 바꿉니다. ([삼성전자서비스 안내](https://www.samsungsvc.co.kr/solution/25795))

## 자주 묻는 질문

**적은 주소가 저장되나요?** 아니요. 회사 목록을 이 화면으로 받아 와서 화면 안에서만 찾습니다. 주소는 어디로도 보내지 않습니다.

**목록은 언제 것인가요?** 2026년 12월 25일에 받은 IEEE의 공개 목록입니다. 목록을 정리해 준 곳은 [oui-data](https://github.com/silverwind/oui-data)입니다. 그 뒤에 새로 나눠 준 번호는 나오지 않습니다.
`;
</script>

<template>
  <div>
    <c-input-text
      v-model:value="input"
      label="MAC 주소"
      placeholder="예: 64:E5:99:12:34:56 (여러 개를 한꺼번에 붙여 넣어도 됩니다)"
      rows="2"
      raw-text autosize multiline monospace
      test-id="mac-input"
    />

    <div v-if="hint" mt-2 op-80 data-test-id="mac-hint">
      {{ hint }}
    </div>

    <div v-if="failed" mt-5>
      회사 목록을 받지 못했습니다. 인터넷에 붙어 있는지 보고 다시 눌러 주세요.
      <c-button mt-2 @click="open()">
        다시 받기
      </c-button>
    </div>
    <div v-else-if="wanted.length > 0 && !vendors" mt-5 op-80>
      회사 목록을 받는 중입니다.
    </div>

    <div v-if="answers.length > 0" mt-5 data-test-id="mac-answers">
      <div v-if="answers.length > 1" mb-3>
        주소 {{ answers.length }}개 가운데 {{ found }}개의 회사를 찾았습니다.
        <template v-if="reading.cut > 0">
          한 번에 {{ MOST }}개까지 보여 줍니다. {{ reading.cut }}개는 뺐습니다.
        </template>
      </div>

      <c-card v-for="{ digits, address, firm, korean, note } in answers" :key="digits" mb-3>
        <div font-mono op-80>
          {{ address }}
        </div>
        <template v-if="firm">
          <div mt-1 text-lg font-bold>
            {{ korean || firm.name }}
          </div>
          <div op-80>
            {{ [korean ? firm.name : '', firm.country].filter(Boolean).join(' · ') }}
          </div>
        </template>
        <div v-else mt-1>
          {{ note }}
        </div>
      </c-card>

      <c-button @click="copy()">
        결과 복사하기
      </c-button>
    </div>

    <c-card v-if="input.trim() === ''" title="눌러서 해 보기" mt-5>
      <div flex flex-wrap gap-2>
        <c-button v-for="example in examples" :key="example" font-mono @click="input = example">
          {{ example }}
        </c-button>
      </div>
    </c-card>

    <c-markdown :markdown="description" mt-8 />
  </div>
</template>
