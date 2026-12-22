<script setup lang="ts">
const percentageX = ref('');
const percentageY = ref('');
const numberX = ref('');
const numberY = ref('');
const numberFrom = ref('');
const numberTo = ref('');

// 쉼표, 빈칸, 원, % 를 떼고 읽는다. 숫자가 아니면 null.
function toNumber(text: string) {
  const plain = text.replace(/[,\s원%]/g, '');
  return plain === '' || Number.isNaN(Number(plain)) ? null : Number(plain);
}

// 14.000000000000002 처럼 붙는 꼬리는 열네 자리에서 끊어 없앤다.
function work(first: string, second: string, calc: (a: number, b: number) => number) {
  const [a, b] = [toNumber(first), toNumber(second)];
  if (a === null || b === null) {
    return '';
  }
  const value = calc(a, b);
  return Number.isFinite(value) ? String(Number(value.toPrecision(14))) : '';
}

const percentageResult = computed(() => work(percentageX.value, percentageY.value, (x, y) => x / 100 * y));
const numberResult = computed(() => work(numberX.value, numberY.value, (x, y) => 100 * x / y));
const percentageIncreaseDecrease = computed(() => work(numberFrom.value, numberTo.value, (from, to) => (to - from) / from * 100));

const description = `
## 자주 묻는 질문

**30% 할인하면 얼마인가요?** 20,000원의 30%는 6,000원입니다. 20,000원에서 빼면 14,000원입니다.

**20,000원에서 25,000원으로 올리면 몇 % 오른 건가요?** 25%입니다. 세 번째 계산에 처음 값과 나중 값을 적으세요.
`;
</script>

<template>
  <div style="flex: 0 0 100%">
    <div style="margin: 0 auto; max-width: 600px">
      <c-card mb-3>
        <div mb-3>
          얼마의 몇 %는 얼마인가요?
        </div>
        <div flex flex-col gap-2 sm:flex-row>
          <n-input v-model:value="percentageY" :input-props="{ 'inputmode': 'decimal', 'aria-label': '금액이나 수' }" data-test-id="percentageY" placeholder="금액이나 수" />
          <n-input v-model:value="percentageX" :input-props="{ 'inputmode': 'decimal', 'aria-label': '퍼센트' }" data-test-id="percentageX" placeholder="퍼센트" />
          <input-copyable v-model:value="percentageResult" data-test-id="percentageResult" readonly placeholder="결과" />
        </div>
      </c-card>

      <c-card mb-3>
        <div mb-3>
          일부는 전체의 몇 %인가요?
        </div>
        <div flex flex-col gap-2 sm:flex-row>
          <n-input v-model:value="numberX" :input-props="{ 'inputmode': 'decimal', 'aria-label': '일부' }" data-test-id="numberX" placeholder="일부" />
          <n-input v-model:value="numberY" :input-props="{ 'inputmode': 'decimal', 'aria-label': '전체' }" data-test-id="numberY" placeholder="전체" />
          <input-copyable v-model:value="numberResult" data-test-id="numberResult" readonly placeholder="결과" />
        </div>
      </c-card>

      <c-card mb-3>
        <div mb-3>
          처음보다 몇 % 늘거나 줄었나요?
        </div>
        <div flex flex-col gap-2 sm:flex-row>
          <n-input v-model:value="numberFrom" :input-props="{ 'inputmode': 'decimal', 'aria-label': '처음 값' }" data-test-id="numberFrom" placeholder="처음 값" />
          <n-input v-model:value="numberTo" :input-props="{ 'inputmode': 'decimal', 'aria-label': '나중 값' }" data-test-id="numberTo" placeholder="나중 값" />
          <input-copyable v-model:value="percentageIncreaseDecrease" data-test-id="percentageIncreaseDecrease" readonly placeholder="결과" />
        </div>
      </c-card>

      <c-markdown :markdown="description" mt-8 />
    </div>
  </div>
</template>
