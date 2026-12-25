<script setup lang="ts">
import { marked } from 'marked';
import DomPurify from 'dompurify';

const props = withDefaults(defineProps<{ markdown?: string }>(), { markdown: '' });
const { markdown } = toRefs(props);

marked.use({
  renderer: {
    link(href, title, text) {
      const outside = /^https?:/.test(href ?? '') ? ' target="_blank" rel="noopener"' : '';
      return `<a class="text-primary dark:text-#8db4f5 transition underline underline-offset-3" href="${href}"${outside}>${text}</a>`;
    },
  },
});

const html = computed(() => DomPurify.sanitize(marked(markdown.value), { ADD_ATTR: ['target'] }));
</script>

<template>
  <div v-html="html" />
</template>

<style lang="less" scoped>
::v-deep(table) {
  border-collapse: collapse;
}

::v-deep(th),
::v-deep(td) {
  padding: 7px 18px 7px 0;
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid rgba(128, 128, 128, 0.3);
}
</style>
