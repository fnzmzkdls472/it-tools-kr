<script setup lang="ts">
import type { Saying } from './text-to-nato-alphabet.constants';
import type { Way } from './text-to-nato-alphabet.service';
import { consonants, counts, letters, numbers, vowels } from './text-to-nato-alphabet.constants';
import { inEnglish, inKorean, spell } from './text-to-nato-alphabet.service';
import { useCopy } from '@/composable/copy';

const input = ref('');
const way = ref<Way>('korean');
const ways = [
  { label: '하나, 둘, 삼', value: 'korean' },
  { label: '원, 투, 트리', value: 'english' },
];

const sayings = computed(() => spell(input.value, way.value));
const korean = computed(() => inKorean(sayings.value));
const english = computed(() => inEnglish(sayings.value));
const hasEnglish = computed(() => sayings.value.some(([, , word]) => word));

const { copy: copyKorean } = useCopy({ source: korean, text: '한국어로 복사했습니다' });
const { copy: copyEnglish } = useCopy({ source: english, text: '영어로 복사했습니다' });

const tables: { title: string; note?: string; rows: Saying[] }[] = [
  { title: '영문 A부터 Z까지', rows: letters },
  { title: '숫자를 영어로', rows: numbers },
  { title: '숫자를 한국어로', rows: counts },
  { title: '한글 자음', rows: consonants },
  { title: '한글 모음', rows: vowels },
];

const description = `
## 언제 쓰나요?

전화로는 B와 D와 P, M과 N이 비슷하게 들립니다. 모델 번호, 차량 번호, 메일 주소, 주문 번호를 불러 줄 때 글자 대신 정해 둔 낱말로 부르면 잘못 받아 적는 일이 줄어듭니다. 'B'라고 하는 대신 '브라보의 B'라고 말하면 됩니다.

## 이름이 여러 가지입니다

NATO 음성기호, 포네틱 코드(phonetic code), 통화표, 음성 문자가 모두 같은 것을 가리킵니다. 비행기와 배, 군대, 무전기를 쓰는 곳에서 온 세계가 같은 낱말을 씁니다. Alfa와 Juliett는 바른 철자입니다. 다른 말을 쓰는 사람도 바르게 읽도록 그렇게 적기로 정했습니다. Alpha, Juliet으로 적어도 같은 글자입니다.

한글 자모의 낱말은 「해양경찰청 정보통신 운영규칙」 [별표 6](https://www.law.go.kr/행정규칙/해양경찰청정보통신운영규칙)의 표를 그대로 옮겼습니다. 그래서 '나포리', '로오마', '뻐스', '찦차'처럼 옛 표기가 남아 있습니다. 표에 없는 겹글자(ㅒ, ㅙ, ㅞ와 겹받침)는 두 글자로 나누어 부릅니다.

## 자주 묻는 질문

**적은 글이 저장되나요?** 아니요. 화면 안에서만 바꾸고 어디로도 보내지 않습니다. 그래도 비밀번호는 전화로 불러 주지 않는 것이 좋습니다.

주문 번호나 찾는 날을 전화로 자주 불러 주는 가게라면 [예약 주문서](/phone/order-form)로 확인 그림을 보내는 편이 빠릅니다.
`;
</script>

<template>
  <div>
    <c-input-text
      v-model:value="input"
      label="불러 줄 글자"
      placeholder="예: SM-G991N, 12가 3456, 김하늘"
      clearable
      raw-text
      test-id="nato-input"
    />

    <c-buttons-select v-model:value="way" :options="ways" label="숫자 읽기" mt-3 />

    <template v-if="sayings.length > 0">
      <div mt-5 flex flex-wrap gap-2 data-test-id="nato-sayings">
        <c-card v-for="([char, said, word], index) in sayings" :key="index" class="saying">
          <div text-lg font-bold>
            {{ char === ' ' ? '␣' : char }}
          </div>
          <div>{{ said }}</div>
          <div v-if="word" text-xs op-70>
            {{ word }}
          </div>
        </c-card>
      </div>

      <c-card mt-4>
        <span data-test-id="nato-korean">{{ korean }}</span>
      </c-card>
      <div mt-3 flex flex-wrap gap-2>
        <c-button @click="copyKorean()">
          한국어로 복사하기
        </c-button>
        <c-button v-if="hasEnglish" @click="copyEnglish()">
          영어로 복사하기
        </c-button>
      </div>
    </template>

    <template v-for="{ title, rows } in tables" :key="title">
      <h2>{{ title }}</h2>
      <div class="sayings">
        <div v-for="[char, said, word] in rows" :key="char">
          <b>{{ char }}</b> {{ said }} <small v-if="word">{{ word }}</small>
        </div>
      </div>
    </template>

    <c-markdown :markdown="description" mt-8 />
  </div>
</template>

<style lang="less" scoped>
.saying {
  padding: 8px 12px;
  text-align: center;
}

.sayings {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 6px 14px;

  small {
    opacity: 0.7;
  }
}
</style>
