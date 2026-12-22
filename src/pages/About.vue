<script setup lang="ts">
import { useHead } from '@vueuse/head';

const description = 'too-liz는 작은 가게와 회사가 쓰는 무료 엑셀 양식과 온라인 계산기를 모아 둔 곳입니다. 오토플로우가 운영합니다.';

useHead({
  title: '소개 | too-liz',
  meta: [
    { name: 'description', content: description },
    { property: 'og:title', content: '소개 | too-liz' },
    { property: 'og:description', content: description },
    { property: 'og:url', content: 'https://too-liz.com/about' },
  ],
  link: [{ rel: 'canonical', href: 'https://too-liz.com/about' }],
});
</script>

<template>
  <c-markdown :markdown="$t('about.content')" mx-auto mt-50px max-w-600px />
</template>
