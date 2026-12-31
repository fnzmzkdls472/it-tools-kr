<script setup lang="ts">
import { getStringSizeInBytes } from './text-statistics.service';
import { formatBytes } from '@/utils/convert';

const text = ref('');
</script>

<template>
  <c-card>
    <c-input-text v-model:value="text" multiline placeholder="여기에 글을 붙여 넣으세요" rows="5" />

    <div grid grid-cols-3 mt-5 gap-4 sm:grid-cols-5>
      <n-statistic label="글자 수" :value="text.length" />
      <n-statistic label="공백 제외" :value="text.replace(/\s/g, '').length" />
      <n-statistic label="단어 수" :value="text.trim() === '' ? 0 : text.trim().split(/\s+/).length" />
      <n-statistic label="줄 수" :value="text === '' ? 0 : text.split(/\r\n|\r|\n/).length" />
      <n-statistic label="바이트" :value="formatBytes(getStringSizeInBytes(text)).replace(' Bytes', '')" />
    </div>
  </c-card>
</template>
