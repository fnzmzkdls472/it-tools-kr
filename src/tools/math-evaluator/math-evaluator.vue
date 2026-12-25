<script setup lang="ts">
import { solve } from './math-evaluator.service';

const input = ref('');
const lines = computed(() => solve(input.value));
const examples = ['1,250,000 × 3', '30000 + 10%', '132000 / 1.1', '2 * sqrt(6)'];

const description = `
## 이렇게 적습니다

| 적는 식 | 답 | 무엇인가요 |
| --- | --- | --- |
| 1,250,000 × 3 | 3,750,000 | 쉼표를 넣은 채로 적어도 됩니다 |
| 30000 + 10% | 33,000 | 부가세 10%를 더한 값 |
| 35000 - 20% | 28,000 | 20% 깎은 값 |
| 132000 / 1.1 | 120,000 | 부가세가 든 값에서 공급가액 |
| 250000 * 15% | 37,500 | 얼마의 15% |
| (4500 + 3800) * 12 | 99,600 | 괄호 먼저 |
| 2^10 | 1,024 | 거듭제곱 |
| sqrt(2) | 1.4142135623731 | 제곱근 |
| sin(30 deg) | 0.5 | 각도는 뒤에 deg를 붙입니다 |
| 5.4 inch to cm | 13.716 cm | 단위 바꾸기 |

한 줄에 식을 하나씩 적으면 줄마다 답이 나옵니다. \`a = 4500\`처럼 이름을 붙여 두고 다음 줄에서 \`a * 12\`로 쓸 수도 있습니다.

아주 긴 수는 앞의 14자리까지만 맞습니다.

## 다른 계산기

- [부가세 계산기](/korean-vat-calculator): 부가세가 든 금액과 들지 않은 금액
- [퍼센트 계산기](/percentage-calculator): 할인율, 늘고 준 비율
- [프리랜서 3.3%, 2.2% 계산기](/calc/withholding): 세금을 떼고 줄 금액
`;
</script>

<template>
  <div>
    <c-input-text
      v-model:value="input"
      label="계산식"
      rows="2"
      multiline
      placeholder="예: 1,250,000 × 3"
      raw-text
      monospace
      autosize
      test-id="math-input"
    />

    <c-card v-if="lines.length > 0" title="답" mt-5 data-test-id="math-answers">
      <div v-for="({ asked, answer, plain }, index) in lines" :key="index" class="line">
        <span v-if="lines.length > 1" font-mono op-70>{{ asked }}</span>
        <c-text-copyable v-if="plain" :value="plain" :displayed-value="answer" text-xl font-bold />
        <span v-else>{{ answer || '아직 계산할 수 없는 식입니다' }}</span>
      </div>
    </c-card>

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

<style lang="less" scoped>
.line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 16px;

  + .line {
    margin-top: 8px;
  }
}
</style>
