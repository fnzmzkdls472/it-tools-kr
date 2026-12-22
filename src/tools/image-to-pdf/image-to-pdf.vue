<script setup lang="ts">
import { imagesToPdf } from './image-to-pdf.service';

const files = ref<File[]>([]);
const isConverting = ref(false);
const errorMsg = ref('');

function onFilesUpload(uploaded: File[]) {
  const images = uploaded.filter(f => f.type.startsWith('image/'));
  files.value = [...files.value, ...images];
}

function removeFile(index: number) {
  files.value.splice(index, 1);
}

function clearAll() {
  files.value = [];
}

function formatSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function convertAndDownload() {
  if (files.value.length === 0) {
    return;
  }
  isConverting.value = true;
  errorMsg.value = '';
  try {
    const bytes = await imagesToPdf(files.value);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'images.pdf';
    a.click();
    URL.revokeObjectURL(url);
  }
  catch (e) {
    errorMsg.value = 'PDF로 묶지 못했습니다. 사진 파일이 맞는지 확인해 주세요.';
  }
  finally {
    isConverting.value = false;
  }
}

const description = `
## 사용 방법

1. "사진 고르기"를 눌러 사진을 고릅니다. 한 번에 여러 장을 골라도 되고, 나눠서 더 골라도 됩니다.
2. "PDF로 받기"를 누르면 목록에 적힌 순서대로 한 장씩 묶은 PDF가 나옵니다.

가입이나 설치 없이 무료로 씁니다.
`;
</script>

<template>
  <div>
    <c-file-upload multiple accept="image/*" @files-upload="onFilesUpload">
      <c-button>
        사진 고르기
      </c-button>
      <span mt-3 op-70>여러 장을 한 번에 골라도 됩니다.</span>
    </c-file-upload>

    <c-card v-if="files.length > 0" mt-4 :title="`고른 사진 (${files.length}장)`">
      <div v-for="(file, index) in files" :key="index" class="file-row">
        <span class="file-name">{{ index + 1 }}. {{ file.name }}</span>
        <span class="file-size">{{ formatSize(file.size) }}</span>
        <c-button variant="text" size="small" @click="removeFile(index)">
          삭제
        </c-button>
      </div>

      <div mt-4 flex gap-3>
        <c-button :loading="isConverting" :disabled="isConverting" @click="convertAndDownload">
          PDF로 받기
        </c-button>
        <c-button variant="text" :disabled="isConverting" @click="clearAll">
          전체 지우기
        </c-button>
      </div>
    </c-card>

    <c-alert v-if="errorMsg" type="warning" mt-4>
      {{ errorMsg }}
    </c-alert>

    <c-markdown :markdown="description" mt-8 />
  </div>
</template>

<style lang="less" scoped>
.file-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid rgba(128, 128, 128, 0.12);

  .file-name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .file-size {
    font-size: 12px;
    opacity: 0.6;
  }
}
</style>
