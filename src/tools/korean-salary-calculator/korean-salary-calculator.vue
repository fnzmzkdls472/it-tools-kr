<script setup lang="ts">
import { SALARY_YEARS, YEAR_RATES, calculateSalary, formatManwon, formatPercent, formatWon, getDefaultYear } from './korean-salary-calculator.service';
import { parseAmount } from '@/tools/korean-vat-calculator/korean-vat-calculator.service';
import type { CKeyValueListItems } from '@/ui/c-key-value-list/c-key-value-list.types';

const yearOptions = SALARY_YEARS.map(value => ({ label: `${value}년`, value }));
const year = ref(getDefaultYear());
const rates = computed(() => YEAR_RATES[year.value]);

const annualManwon = ref(''); // 연봉 (만원)
const monthlyNonTax = ref('200000'); // 월 비과세액 (원)
const dependents = ref('1'); // 공제대상 가족 수 (본인 포함)

const amountRules = [
  { validator: (value: string) => !value.trim() || parseAmount(value) > 0, message: '숫자로 적어 주세요. 예: 3600' },
];

const result = computed<CKeyValueListItems>(() => {
  // 숫자만 적으면 만원으로 본다. "1억"이나 "3,600만원", 36000000 처럼 적은 것도 알아듣는다
  const typed = parseAmount(annualManwon.value);
  const man = typed >= 1000000 || /[억만]/.test(annualManwon.value) ? typed / 10000 : typed;
  if (!(man > 0)) {
    return [];
  }

  const r = calculateSalary({
    year: year.value,
    annualSalary: man * 10000,
    monthlyNonTax: parseAmount(monthlyNonTax.value),
    dependents: Number(String(dependents.value).replace(/[^0-9.]/g, '')) || 1,
  });
  if (!r) {
    return [];
  }

  return [
    { label: '월 실수령액', value: formatWon(r.netMonthly) },
    { label: '연 실수령액', value: formatWon(r.netAnnual), showCopyButton: false },
    { label: '월 급여(세전)', value: formatWon(r.monthlyGross), showCopyButton: false },
    { label: '국민연금', value: formatWon(r.nationalPension), showCopyButton: false },
    { label: '건강보험', value: formatWon(r.healthInsurance), showCopyButton: false },
    { label: '장기요양', value: formatWon(r.longTermCare), showCopyButton: false },
    { label: '고용보험', value: formatWon(r.employmentInsurance), showCopyButton: false },
    { label: '소득세', value: formatWon(r.incomeTax), showCopyButton: false },
    { label: '지방소득세', value: formatWon(r.localTax), showCopyButton: false },
    { label: '총 공제액(월)', value: formatWon(r.totalDeduction), showCopyButton: false },
  ];
});

// 해를 고르지 않아도 두 해의 보험료율이 글에 함께 나오게 한다
const yearly = [...SALARY_YEARS].reverse().map((y) => {
  const r = YEAR_RATES[y];
  return `- **${y}년** 국민연금 ${formatPercent(r.pension)}, 건강보험 ${formatPercent(r.health)}, 장기요양보험은 건강보험료의 ${formatPercent(r.longTermCare)}, 고용보험 ${formatPercent(r.employment)}`;
}).join('\n');

// 해 가운데 상한이 바뀐 해. 자주 묻는 질문에 예로 든다
const changedYear = [...SALARY_YEARS].reverse().find(y => YEAR_RATES[y].pensionBases.length > 1)!;
const [before, after] = YEAR_RATES[changedYear].pensionBases.map(({ max }) => formatManwon(max));

const description = computed(() => {
  const { pension, pensionBases, health, healthLimits, longTermCare, employment } = rates.value;
  const { max: pensionMax } = pensionBases[pensionBases.length - 1];

  return `
## 연봉 실수령액 계산기

연봉에서 4대보험료와 소득세를 빼고 실제로 받는 돈을 추정합니다. 연도를 고르면 그해 보험료율로 계산합니다.

## 사용 방법

연도를 고르고 연봉, 월 비과세액, 공제대상 가족 수를 넣으세요. 비과세액은 식대처럼 세금을 매기지 않는 돈입니다. 처음에는 식대 20만원이 들어 있습니다. 식대가 없으면 0으로 바꾸세요.

## ${year.value}년에 월급에서 빼는 돈

- **국민연금** ${formatPercent(pension)}. 월급 ${formatManwon(pensionMax)}까지만 계산합니다.
- **건강보험** ${formatPercent(health)}. 한 달 ${formatWon(healthLimits.most)}까지만 뺍니다.
- **장기요양보험** 건강보험료의 ${formatPercent(longTermCare)}
- **고용보험** ${formatPercent(employment)}
- **소득세** 1년 치 세금을 12로 나눈 금액. 보험료 공제와 표준세액공제 13만원 가운데 세금이 적은 쪽으로 계산합니다.
- **지방소득세** 소득세의 10%

보험료율은 회사가 내는 몫을 뺀 근로자 몫입니다.

## 해마다 다른 보험료율

${yearly}

2027년 고용보험은 0.9%에서 1%로 오릅니다. 2026년 12월 29일 국무회의에서 정해졌습니다.

## 자주 묻는 질문

**급여명세서와 왜 다른가요?** 회사는 매달 간이세액표로 소득세를 떼고 다음 해 연말정산에서 차액을 맞춥니다. 이 계산기는 연말정산 방식으로 1년 치 세금을 구해 12로 나눕니다. 보험료도 추정입니다. 여기서는 원 단위로 반올림해서 실제와 몇 원 다를 수 있습니다. 자녀세액공제, 표준세액공제, 연금저축 같은 공제는 넣지 않아 세금이 실제보다 많게 나올 수 있습니다.

**월 실수령액에 12를 곱하면 왜 연 실수령액과 다른가요?** ${changedYear}년에 월급이 국민연금 상한보다 많으면 그렇습니다. 상한이 7월에 ${before}에서 ${after}으로 올랐습니다. 월 실수령액은 오른 상한으로 계산하고, 연 실수령액은 6월까지와 7월부터를 나눠 계산합니다.

**공제대상 가족은 누구인가요?** 본인과 소득세 기본공제를 받는 가족입니다. 한 해 소득이 정해진 금액보다 많은 가족은 넣을 수 없고, 부모와 자녀는 나이 조건도 있습니다.
`;
});
</script>

<template>
  <div>
    <c-buttons-select
      v-model:value="year"
      :options="yearOptions"
      label="기준 연도"
      label-position="top"
      mb-3
      data-test-id="salary-year"
    />
    <c-input-text
      v-model:value="annualManwon"
      inputmode="numeric"
      label="연봉 (만원)"
      placeholder="예: 3600"
      :validation-rules="amountRules"
      test-id="salary-input"
    />
    <div mb-3 mt-1 text-sm op-75>
      만원 단위로 적어 주세요. 3,600만원이면 3600입니다.
    </div>
    <c-input-text
      v-model:value="monthlyNonTax"
      inputmode="numeric"
      label="월 비과세액 (원)"
      placeholder="식대 등, 기본 200,000"
      mb-3
    />
    <c-input-text
      v-model:value="dependents"
      inputmode="numeric"
      label="공제대상 가족 수 (본인 포함)"
      placeholder="기본 1"
    />

    <c-card v-if="result.length > 0" mt-5>
      <c-key-value-list :items="result" data-test-id="salary-result" />
    </c-card>

    <c-alert type="warning" mt-5>
      <b>{{ year }}년 보험료율</b>로 계산한 추정 금액입니다. 매달 받는 급여명세서와 다를 수 있습니다.
      <div v-if="rates.notice" mt-2>
        {{ rates.notice }}
      </div>
    </c-alert>

    <c-markdown :markdown="description" mt-8 />
  </div>
</template>
