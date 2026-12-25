<script setup lang="ts">
import * as monaco from 'monaco-editor';
import { useStyleStore } from '@/stores/style.store';

const props = withDefaults(defineProps<{ options?: monaco.editor.IDiffEditorOptions }>(), { options: () => ({}) });
const { options } = toRefs(props);

const editorContainer = ref<HTMLElement | null>(null);
let editor: monaco.editor.IStandaloneDiffEditor | null = null;

monaco.editor.defineTheme('it-tools-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: [],
  colors: {
    'editor.background': '#00000000',
  },
});

monaco.editor.defineTheme('it-tools-light', {
  base: 'vs',
  inherit: true,
  rules: [],
  colors: {
    'editor.background': '#00000000',
  },
});

const styleStore = useStyleStore();

watch(
  () => styleStore.isDarkTheme,
  isDarkTheme => monaco.editor.setTheme(isDarkTheme ? 'it-tools-dark' : 'it-tools-light'),
  { immediate: true },
);

watch(
  () => options.value,
  options => editor?.updateOptions(options),
  { immediate: true, deep: true },
);

useResizeObserver(editorContainer, () => {
  editor?.layout();
});

onMounted(() => {
  if (!editorContainer.value) {
    return;
  }

  editor = monaco.editor.createDiffEditor(editorContainer.value, {
    originalEditable: true,
    minimap: {
      enabled: false,
    },
  });

  const hints = ['여기에 처음 글을 붙여 넣으세요', '여기에 고친 글을 붙여 넣으세요'];
  const [original, modified] = hints.map(hint => monaco.editor.createModel(hint, 'txt'));
  editor.setModel({ original, modified });

  // 안내로 넣어 둔 글은 칸을 누를 때 한꺼번에 고른다. 바로 붙여 넣으면 지워진다
  [editor.getOriginalEditor(), editor.getModifiedEditor()].forEach((side, index) => {
    side.onDidFocusEditorText(() => {
      const model = side.getModel();
      if (model?.getValue() === hints[index]) {
        side.setSelection(model.getFullModelRange());
      }
    });
  });
});
</script>

<template>
  <div ref="editorContainer" h-600px />
</template>
