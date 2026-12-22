<script setup lang="ts">
import { useCopy } from '@/composable/copy';

const props = withDefaults(defineProps<{ value?: string; displayedValue?: string; showIcon?: boolean }>(), { value: '', displayedValue: undefined, showIcon: true });
const { value, displayedValue, showIcon } = toRefs(props);

const { copy, isJustCopied } = useCopy({ source: value, text: '복사했습니다' });
</script>

<template>
  <c-tooltip v-if="showIcon" :tooltip="isJustCopied ? '복사했습니다' : '복사하기'" cursor-pointer @click="copy">
    <span flex items-center gap-2>
      {{ displayedValue ?? value }}
      <icon-mdi-content-copy op-40 />
    </span>
  </c-tooltip>
  <span v-else>{{ displayedValue ?? value }}</span>
</template>
