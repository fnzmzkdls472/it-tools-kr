<script setup lang="ts">
import { analyzeRrn, getDigits, lostZero } from './korean-rrn-validator.service';
import type { CKeyValueListItems } from '@/ui/c-key-value-list/c-key-value-list.types';

const rawRrn = ref('');

const info = computed<CKeyValueListItems>(() => {
  const digits = getDigits(rawRrn.value);
  if (digits.length === 0) {
    return [];
  }

  const result = analyzeRrn(rawRrn.value);
  if (!result) {
    return [
      {
        label: '상태',
        value: `13자리를 적으세요 (지금 ${digits.length}자리)${lostZero(digits) ? '. 엑셀에서 복사하셨으면 맨 앞의 0이 빠졌는지 보세요' : ''}`,
        showCopyButton: false,
      },
    ];
  }

  // 날짜부터 본다. 검사 숫자는 우연히 맞을 수 있다
  const rule = !result.birthDate || result.late
    ? `맞지 않습니다. 적힌 대로면 ${result.late ? '아직 오지 않은 날에 태어난 분입니다' : '태어난 날이 없는 날짜입니다'}. 앞의 일곱 자리를 신분증이나 등본과 견주어 보세요`
    : result.checksumValid
      ? '맞습니다'
      : result.foreigner
        ? '맞지 않습니다. 외국인등록번호는 셈하는 방법이 법령에 나와 있지 않아 참고로만 보세요. 외국인등록증과 한 자리씩 견주어 보시면 됩니다'
        : result.free
          ? '이 규칙으로 볼 수 없는 번호입니다. 2020년 10월 5일부터는 뒤의 여섯 자리를 아무 숫자로나 정합니다'
          : '맞지 않습니다. 신분증이나 등본과 한 자리씩 견주어 보고, 똑같으면 그대로 두세요. 2020년 10월부터 새로 받은 번호는 바르게 적어도 맞지 않을 수 있습니다';

  return [
    {
      label: '번호 규칙',
      value: rule,
      showCopyButton: false,
    },
    {
      label: '생년월일',
      value: result.late ? `${result.birthDate} (아직 오지 않은 날입니다)` : result.birthDate ?? '없는 날짜입니다',
      showCopyButton: false,
    },
    {
      label: '만 나이',
      value: result.age === undefined ? undefined : `만 ${result.age}세`,
      hideOnNil: true,
      showCopyButton: false,
    },
    {
      label: '성별',
      value: result.gender,
      hideOnNil: true,
      showCopyButton: false,
    },
    {
      label: '내/외국인',
      value: result.foreigner === undefined ? undefined : (result.foreigner ? '외국인' : '내국인'),
      hideOnNil: true,
      showCopyButton: false,
    },
  ];
});

const description = `
## 무엇을 확인하나요?

앞의 여섯 자리는 생년월일이고, 일곱째 자리는 태어난 때와 성별입니다. 마지막 자리는 앞의 열두 자리로 계산해서 정한 검증번호(체크섬)이고, 이것이 맞는지 보는 일을 유효성 검사라고 합니다. 그래서 숫자를 잘못 적으면 대부분 규칙에 맞지 않는다고 나옵니다. 외국인등록번호는 셈하는 방법이 조금 달라서 따로 봅니다. 정말 있는 번호인지, 누구의 번호인지는 알 수 없습니다.

## 일곱째 자리 보는 법

- **1, 2**: 1900년대에 태어난 남자, 여자
- **3, 4**: 2000년대에 태어난 남자, 여자
- **5, 6**: 1900년대에 태어난 외국인 남자, 여자
- **7, 8**: 2000년대에 태어난 외국인 남자, 여자
- **9, 0**: 1800년대에 태어난 남자, 여자

## 맞는 번호인데 맞지 않는다고 나올 때

2020년 10월부터 새로 받거나 바꾼 번호는 뒤의 여섯 자리를 아무 숫자로나 정합니다. 이런 번호는 바르게 적어도 규칙에 맞지 않을 수 있습니다. 그 뒤에 태어난 아이의 번호가 그렇습니다. 틀렸다고 보기 전에 신분증이나 등본과 한 자리씩 견주어 보세요. 급여 프로그램이나 홈택스에서 걸릴 때 무엇부터 볼지는 [맞는 주민등록번호인데 오류가 날 때](/guide/resident-number-looks-wrong)에 적어 두었습니다.

## 가게에서 주민등록번호를 받아도 되나요?

법에서 받으라고 하거나 받아도 된다고 정한 때에만 받을 수 있습니다([개인정보 보호법 제24조의2](https://www.law.go.kr/법령/개인정보보호법/제24조의2)). 직원이나 프리랜서에게 돈을 주며 세금을 떼고 신고할 때가 그렇습니다([국세기본법 시행령 제68조](https://www.law.go.kr/법령/국세기본법시행령/제68조)). 회원 명단이나 주문서에는 받지 마세요. 나이를 알아야 하면 생년월일만 받으면 됩니다.

주민등록번호가 든 엑셀 파일을 다른 사람에게 보내야 하면 [번호를 가린 파일](/excel/mask)을 만들어 보내세요.

## 직원의 번호를 받았으면

새 직원의 번호는 4대보험 신고와 급여 신고에 씁니다. 신고하는 차례는 [4대보험 취득신고 하는 법](/guide/insurance-for-new-staff)에, 매달 적어 둘 것은 [무료 급여대장 엑셀](/excel/payroll)에 있습니다. 보험료와 세금까지 셈해 주는 것은 [급여 엑셀](/excel/staff-pay)입니다. 파는 파일이고 맛보기는 무료입니다.

## 적은 번호는 어디에 남나요?

어디에도 남지 않습니다. 이 화면 안에서만 계산하고, 화면을 닫으면 없어집니다. 번호를 만들어 주는 기능은 없습니다.
`;
</script>

<template>
  <div>
    <c-alert type="warning" mb-4>
      적은 번호는 어디로도 보내지 않습니다. <b>이 화면 안에서만</b> 계산합니다.
    </c-alert>

    <c-input-text
      v-model:value="rawRrn"
      inputmode="numeric"
      label="주민등록번호"
      placeholder="예: 900101-1234567"
      test-id="rrn-input"
    />
    <p class="many">
      번호가 여러 개면 <a href="/excel/numbers">엑셀이나 번호 칸째로 한꺼번에 검사하세요</a>.
    </p>

    <c-card v-if="info.length > 0" mt-5>
      <c-key-value-list :items="info" data-test-id="rrn-info" />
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
