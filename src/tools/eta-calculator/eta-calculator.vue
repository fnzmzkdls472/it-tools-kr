<script setup lang="ts">
import { formatEnd, formatMsDuration } from './eta-calculator.service';

const unitCount = ref<number | null>(500);
const unitPerTimeSpan = ref<number | null>(5);
const timeSpan = ref<number | null>(3);
const timeSpanUnitMultiplier = ref(60000);
const startedAt = ref<number | null>(Date.now());

const durationMs = computed(() => (unitCount.value ?? Number.NaN) / (unitPerTimeSpan.value ?? Number.NaN) * (timeSpan.value ?? Number.NaN) * timeSpanUnitMultiplier.value);
const duration = computed(() => formatMsDuration(durationMs.value));
const endAt = computed(() => formatEnd(new Date((startedAt.value ?? Number.NaN) + durationMs.value), new Date()));

const units = [
  { label: '초', value: 1000 },
  { label: '분', value: 1000 * 60 },
  { label: '시간', value: 1000 * 60 * 60 },
  { label: '일', value: 1000 * 60 * 60 * 24 },
];

const description = `
## 이럴 때 씁니다

할 일의 개수와 지금까지의 속도를 적으면 모두 끝내는 데 걸리는 시간과 끝나는 때가 나옵니다. 접시 5개를 씻는 데 3분이 걸렸으면 500개를 씻는 데는 5시간이 걸립니다.

- 전단지 접기, 상품 포장, 택배 송장 붙이기처럼 같은 일을 되풀이할 때
- 큰 파일을 받거나 복사할 때 (전체 크기와 1분 동안 받은 크기를 같은 단위로 적으세요)

쉬는 시간은 넣지 않은 값입니다. 처음부터 끝까지 같은 속도로 한다고 보고 계산합니다.

주문을 택배 양식으로 옮기는 일이 오래 걸리면 [주문 파일을 택배 양식으로 바꾸기](/excel/orders)를 써 보세요.
`;
</script>

<template>
  <div>
    <div class="fields">
      <n-form-item label="모두 몇 개인가요">
        <n-input-number v-model:value="unitCount" :min="1" />
      </n-form-item>
      <n-form-item label="언제 시작했나요">
        <n-date-picker v-model:value="startedAt" type="datetime" format="yyyy. M. d. HH:mm" />
      </n-form-item>
    </div>

    <div mb-2>
      얼마나 빨리 하나요
    </div>
    <div class="speed">
      <n-input-number v-model:value="unitPerTimeSpan" :min="1" aria-label="그동안 한 개수" />
      <span>개를</span>
      <n-input-number v-model:value="timeSpan" :min="1" aria-label="걸린 시간" />
      <c-select v-model:value="timeSpanUnitMultiplier" min-w-100px :options="units" />
      <span>동안 합니다</span>
    </div>

    <c-card mb-2 mt-6>
      <n-statistic label="모두 걸리는 시간">
        {{ duration || '칸을 모두 채우세요' }}
      </n-statistic>
    </c-card>
    <c-card>
      <n-statistic label="끝나는 때">
        {{ endAt || '칸을 모두 채우세요' }}
      </n-statistic>
    </c-card>

    <c-markdown :markdown="description" mt-8 />
  </div>
</template>

<style lang="less" scoped>
.fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0 12px;
}

.speed {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;

  .n-input-number {
    flex: 1 1 110px;
  }
}

.n-date-picker {
  width: 100%;
}
</style>
