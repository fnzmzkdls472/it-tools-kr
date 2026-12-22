<script setup lang="ts">
import { useHead } from '@vueuse/head';

useHead({
  title: '소개 | too-liz',
  link: [{ rel: 'canonical', href: 'https://too-liz.com/about' }],
});
</script>

<template>
  <c-markdown :markdown="$t('about.content')" mx-auto mt-50px max-w-600px />
</template>
