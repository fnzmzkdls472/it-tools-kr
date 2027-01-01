<script setup lang="ts">
import { formatBusinessNumber, getBusinessType, getDigits, validateBusinessNumber } from './korean-business-number.service';
import type { CKeyValueListItems } from '@/ui/c-key-value-list/c-key-value-list.types';

const rawNumber = ref('');

const info = computed<CKeyValueListItems>(() => {
  const digits = getDigits(rawNumber.value);

  if (digits.length === 0) {
    return [];
  }

  const isComplete = digits.length === 10;
  const isValid = validateBusinessNumber(rawNumber.value);

  return [
    {
      label: '번호 규칙',
      value: isComplete ? (isValid ? '맞습니다. 등록된 번호인지는 홈택스에서 확인하세요.' : '맞지 않습니다. 잘못 적은 숫자가 있을 가능성이 큽니다. 사업자등록증과 한 자리씩 견주어 보세요.') : `10자리를 적으세요 (지금 ${digits.length}자리)`,
      showCopyButton: false,
    },
    {
      label: '사업자 구분',
      value: isComplete ? getBusinessType(rawNumber.value) : undefined,
      hideOnNil: true,
      showCopyButton: false,
    },
    {
      label: '표준 형식',
      value: isComplete ? formatBusinessNumber(rawNumber.value) : undefined,
      hideOnNil: true,
    },
  ];
});

const examples = ['000-12-34560', '000-81-00009', '000-90-00001'];

const description = `
## 무엇을 확인하나요?

사업자등록번호는 숫자 10자리입니다. 마지막 숫자는 앞의 9자리로 계산해서 정합니다. 그래서 숫자를 잘못 적으면 대부분 규칙에 맞지 않는다고 나옵니다.

## 유효성 검사는 어떻게 하나요?

마지막 숫자를 검증번호(체크섬)라고 합니다. 셈하는 차례는 이렇습니다.

1. 앞의 아홉 숫자에 차례로 1, 3, 7, 1, 3, 7, 1, 3, 5를 곱해서 모두 더합니다.
2. 아홉째 숫자에 5를 곱한 값을 10으로 나눈 몫을 더합니다.
3. 그 합을 10으로 나눈 나머지를 10에서 뺍니다. 10이 나오면 0으로 봅니다.
4. 이 숫자가 마지막 숫자와 같으면 규칙에 맞는 번호입니다.

000-12-34560으로 해 보면, 곱해서 더한 값이 1 + 6 + 21 + 4 + 15 + 30 = 77이고, 아홉째 숫자 6에 5를 곱한 30을 10으로 나눈 몫 3을 더해 80입니다. 80을 10으로 나눈 나머지는 0이라 검증번호는 0이고, 마지막 숫자와 같습니다.

엑셀 명단에서 이 검사를 하는 식은 [엑셀에서 번호 검사하기](/guide/check-id-numbers-in-excel)에 있습니다.

## 사용 방법

1. 입력칸에 사업자등록번호 10자리를 입력하세요. (하이픈은 있어도 없어도 됩니다)
2. 번호가 규칙에 맞는지, 어떤 사업자인지가 나옵니다.

## 사업자 구분 보는 법

번호의 가운데 두 자리로 사업자 유형을 알 수 있습니다. 01부터 79까지는 개인 과세사업자, 90부터 99까지는 개인 면세사업자, 81, 86, 87, 88은 영리법인 본점, 85는 영리법인 지점입니다.

## 세금계산서를 끊기 전에

받는 쪽이 사업자이면 그 사업자등록번호를 세금계산서에 적어야 하고, 사업자가 아니면 고유번호나 주민등록번호를 적습니다([부가가치세법 제32조](https://www.law.go.kr/법령/부가가치세법/제32조)). 틀리게 적었으면 처음 것을 취소하는 것과 바르게 고친 것을 다시 끊어야 합니다. 전화로 받아 적은 번호는 끊기 전에 여기에 적어 보세요. 거래처가 많으면 [거래처 명단 엑셀을 넣어 한꺼번에](/excel/numbers) 볼 수 있고, 쓰시는 엑셀에 [번호를 검사하는 식](/guide/check-id-numbers-in-excel)을 넣어 두셔도 됩니다.

견적서와 거래명세서는 [휴대폰에서 바로 만들 수 있습니다](/phone/quote).

## 새 거래처와 거래를 시작했으면

- 거래명세서와 세금계산서를 둘 다 끊어야 하는지는 [거래명세서와 세금계산서 차이](/guide/statement-or-tax-invoice)에 있습니다.
- 세금계산서는 언제까지 끊어야 하는지는 [세금계산서 발행 기한](/guide/tax-invoice-deadline)에 있습니다.
- 받을 돈은 [미수금 관리대장 엑셀](/excel/receivables)에 적어 두면 거래처마다 얼마가 남았는지 보입니다. 무료입니다.
- 거래처가 늘어 명세서와 미수금을 한 파일에서 보려면 [거래처 장부 엑셀](/excel/trade-book)이 있습니다. 파는 파일이고 맛보기는 무료입니다.

## 자주 묻는 질문

**실제로 등록된 사업자인지도 확인되나요?** 아니요. 번호가 규칙에 맞는지만 봅니다. 등록되어 있는지, 휴업이나 폐업을 했는지는 [국세청 홈택스](https://hometax.go.kr)에서 '사업자상태 조회'를 찾아 확인하세요.

**입력한 번호가 저장되나요?** 아니요. 모든 계산은 브라우저 안에서만 이루어지며 서버로 전송되지 않습니다.
`;
</script>

<template>
  <div>
    <c-input-text
      v-model:value="rawNumber"
      inputmode="numeric"
      label="사업자등록번호"
      placeholder="예: 123-45-67890"
      test-id="biz-number-input"
    />
    <p class="many">
      번호가 여러 개면 <a href="/excel/numbers">엑셀이나 번호 칸째로 한꺼번에 검사하세요</a>.
    </p>

    <c-card v-if="info.length > 0" mt-5>
      <c-key-value-list :items="info" data-test-id="biz-number-info" />
    </c-card>

    <c-card title="예시 번호" mt-5>
      <div v-for="example in examples" :key="example">
        <c-text-copyable :value="example" font-mono />
      </div>
    </c-card>

    <c-markdown :markdown="description" mt-8 />
  </div>
</template>

<style scoped>
.many {
  margin: 10px 0 0;
  font-size: 16px;
  line-height: 1.6;
}
.many a {
  color: #1b4c9e;
  font-weight: 700;
  text-underline-offset: 4px;
}
</style>
