<script setup lang="ts">
import { useCopy } from '@/composable/copy';

const props = withDefaults(defineProps<{ value?: string }>(), { value: '' });
const { value } = toRefs(props);

const initialText = '복사하기';

const { copy, isJustCopied } = useCopy({ source: value, text: '복사했습니다' });
const tooltipText = computed(() => isJustCopied.value ? '복사했습니다' : initialText);
</script>

<template>
  <c-tooltip :tooltip="tooltipText">
    <span cursor-pointer font-mono @click="copy()">{{ value }}</span>
  </c-tooltip>
</template>
