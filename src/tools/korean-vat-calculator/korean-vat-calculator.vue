<script setup lang="ts">
import { calcFromSupply, calcFromTotal, formatWon, parseAmount } from './korean-vat-calculator.service';
import type { CKeyValueListItems } from '@/ui/c-key-value-list/c-key-value-list.types';

const mode = ref<'supply' | 'total'>('total');
const rawAmount = ref('');

const amountRules = [
  { validator: (value: string) => !value.trim() || parseAmount(value) > 0, message: '숫자로 적어 주세요. 예: 1,100,000' },
];

const result = computed<CKeyValueListItems>(() => {
  const amount = parseAmount(rawAmount.value);

  if (amount <= 0) {
    return [];
  }

  const { supply, vat, total } = mode.value === 'supply' ? calcFromSupply(amount) : calcFromTotal(amount);

  return [
    { label: '공급가액', value: formatWon(supply) },
    { label: '부가세 (10%)', value: formatWon(vat) },
    { label: '합계금액', value: formatWon(total) },
  ];
});

const description = `
## 부가세 계산기

부가세율은 10%입니다. 금액을 적으면 공급가액(부가세를 뺀 값), 부가세, 합계로 나눠 보여 줍니다.

## 사용 방법

- **부가세 포함**: 받은 돈이나 영수증의 총액을 적으세요. 그 안에 든 부가세가 나옵니다. 면세 물건이 섞여 있으면 그 값은 빼고 적으세요.
- **부가세 별도**: 부가세를 빼고 정한 값을 적으세요. 부가세를 더한 합계가 나옵니다.

컴퓨터에서는 1억 2,000만이나 이백만원처럼 적어도 알아듣습니다.

## 계산하는 법

- 부가세가 든 금액이면 1.1로 나눈 값이 공급가액이고, 나머지가 부가세입니다.
- 부가세를 뺀 금액이면 10%가 부가세이고, 둘을 더한 것이 합계입니다.

## 자주 묻는 질문

**부가세 포함 1,000,000원이면 얼마인가요?** 공급가액 909,091원, 부가세 90,909원입니다.

**1원 미만은 어떻게 하나요?** 반올림합니다. 버림으로 계산하는 거래처와는 1원이 다를 수 있습니다.

**간이과세자도 이렇게 내나요?** 아니요. 간이과세자는 업종마다 정해진 비율을 한 번 더 곱해 계산합니다. 이 계산기는 거래 금액을 나눌 때만 쓰세요.

**1월에 낼 부가세는 얼마인가요?** 매출과 산 것을 적으면 [이번에 낼 부가세 어림하기](/calc/vat)에서 나옵니다. 간이과세자도 됩니다.
`;
</script>

<template>
  <div>
    <c-buttons-select
      v-model:value="mode"
      :options="[
        { label: '부가세 포함', value: 'total' },
        { label: '부가세 별도', value: 'supply' },
      ]"
      label="적을 금액"
      label-position="top"
      mb-3
    />

    <c-input-text
      v-model:value="rawAmount"
      inputmode="numeric"
      label="금액 (원)"
      :placeholder="mode === 'supply' ? '예: 1,000,000' : '예: 1,100,000'"
      :validation-rules="amountRules"
      test-id="vat-input"
    />

    <c-card v-if="result.length > 0" mt-5>
      <c-key-value-list :items="result" data-test-id="vat-result" />
    </c-card>

    <c-markdown :markdown="description" mt-8 />
  </div>
</template>
