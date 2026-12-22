<script setup lang="ts">
import { IconDragDrop, IconHeart } from '@tabler/icons-vue';
import { useHead } from '@vueuse/head';
import { computed } from 'vue';
import Draggable from 'vuedraggable';
import ColoredCard from '../components/ColoredCard.vue';
import ToolCard from '../components/ToolCard.vue';
import { useToolStore } from '@/tools/tools.store';
import { config } from '@/config';

const toolStore = useToolStore();

useHead({
  title: '가게에서 쓰는 무료 계산기와 도구 모음 | too-liz',
  link: [{ rel: 'canonical', href: 'https://too-liz.com/tools' }],
  script: [
    {
      type: 'application/ld+json',
      children: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        'name': '무료 온라인 도구 모음',
        'url': 'https://too-liz.com/tools',
        'inLanguage': 'ko',
        'description': '부가세 계산, 연봉 실수령액 계산, 사업자등록번호 형식 확인, 사진 PDF 변환처럼 가게에서 쓰는 계산기와 개발자용 도구를 모았습니다.',
      }),
    },
  ],
});
const { t } = useI18n();

const favoriteTools = computed(() => toolStore.favoriteTools);

// 가게에서 쓰는 것을 먼저, 개발자용은 그 아래에 둔다
const groups = computed(() => {
  const shop = t('tools.categories.business');
  return [
    { title: '가게에서 쓰는 도구', tools: toolStore.tools.filter(({ category }) => category === shop) },
    { title: '개발자용 도구', tools: toolStore.tools.filter(({ category }) => category !== shop) },
  ];
});

// Update favorite tools order when drag is finished
function onUpdateFavoriteTools() {
  toolStore.updateFavoriteTools(favoriteTools.value); // Update the store with the new order
}

// 도구를 보고 뒤로 오면 보던 자리로 돌아간다
const box = () => document.querySelector('.content .n-layout-scroll-container');
const keepPlace = () => sessionStorage.setItem('tools-at', String(box()?.scrollTop ?? 0));
onBeforeRouteLeave(keepPlace);
useEventListener(window, 'pagehide', keepPlace);
onMounted(async () => {
  if (window.history.state?.forward) {
    await nextTick();
    box()?.scrollTo(0, Number(sessionStorage.getItem('tools-at') ?? 0));
  }
});
</script>

<template>
  <div class="pt-24px">
    <h1 class="m-0 text-28px">
      계산기와 도구
    </h1>
    <p class="mb-0 mt-6px op-80">
      설치하지 않고 바로 씁니다. 위의 검색 칸에서 이름으로 찾을 수 있습니다.
    </p>
    <nav class="shop-links" aria-label="가게에서 쓰는 다른 것">
      <a href="/#files">무료 엑셀 네 가지 받기</a>
      <a href="/#phone">휴대폰에서 바로 쓰는 월말 거래명세서, 작업확인서</a>
      <a href="/calc/withholding">프리랜서 3.3%, 2.2% 계산기</a>
    </nav>
    <div class="grid-wrapper">
      <div class="grid grid-cols-1 gap-12px lg:grid-cols-3 md:grid-cols-3 sm:grid-cols-2 xl:grid-cols-4">
        <ColoredCard v-if="config.showBanner" :title="$t('home.follow.title')" :icon="IconHeart">
          {{ $t('home.follow.p1') }}
          <a
            href="https://github.com/CorentinTh/it-tools"
            rel="noopener"
            target="_blank"
            :aria-label="$t('home.follow.githubRepository')"
          >GitHub</a>
          {{ $t('home.follow.p2') }}
          <a
            href="https://x.com/ittoolsdottech"
            rel="noopener"
            target="_blank"
            :aria-label="$t('home.follow.twitterXAccount')"
          >X</a>.
          {{ $t('home.follow.thankYou') }}
          <n-icon :component="IconHeart" />
        </ColoredCard>
      </div>

      <transition name="height">
        <div v-if="toolStore.favoriteTools.length > 0">
          <h3 class="mb-5px mt-25px text-neutral-600 font-500 dark:text-neutral-400">
            {{ $t('home.categories.favoriteTools') }}
            <c-tooltip :tooltip="$t('home.categories.favoritesDndToolTip')">
              <n-icon :component="IconDragDrop" size="18" />
            </c-tooltip>
          </h3>
          <Draggable
            :list="favoriteTools"
            class="grid grid-cols-1 gap-12px lg:grid-cols-3 md:grid-cols-3 sm:grid-cols-2 xl:grid-cols-4"
            ghost-class="ghost-favorites-draggable"
            item-key="name"
            @end="onUpdateFavoriteTools"
          >
            <template #item="{ element: tool }">
              <ToolCard :tool="tool" />
            </template>
          </Draggable>
        </div>
      </transition>

      <div v-if="toolStore.newTools.length > 0">
        <h3 class="mb-5px mt-25px text-neutral-600 font-500 dark:text-neutral-400">
          {{ t('home.categories.newestTools') }}
        </h3>
        <div class="grid grid-cols-1 gap-12px lg:grid-cols-3 md:grid-cols-3 sm:grid-cols-2 xl:grid-cols-4">
          <ToolCard v-for="tool in toolStore.newTools" :key="tool.name" :tool="tool" />
        </div>
      </div>

      <template v-for="group in groups" :key="group.title">
        <h3 class="mb-5px mt-25px text-neutral-600 font-500 dark:text-neutral-400">
          {{ group.title }}
        </h3>
        <div class="grid grid-cols-1 gap-12px lg:grid-cols-3 md:grid-cols-3 sm:grid-cols-2 xl:grid-cols-4">
          <ToolCard v-for="tool in group.tools" :key="tool.name" :tool="tool" />
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped lang="less">
.shop-links {
  display: grid;
  max-width: 600px;
  margin-top: 18px;
  background: #fff0a1;
  border-left: 4px solid #1b4c9e;

  a {
    padding: 12px 14px;
    color: #15233c;
    font-weight: 600;
    line-height: 1.5;
    text-decoration: underline;
    text-underline-offset: 4px;
  }

  a + a {
    border-top: 1px solid #d9b01c;
  }
}

.height-enter-active,
.height-leave-active {
  transition: all 0.5s ease-in-out;
  overflow: hidden;
  max-height: 500px;
}

.height-enter-from,
.height-leave-to {
  max-height: 42px;
  overflow: hidden;
  opacity: 0;
  margin-bottom: 0;
}

.ghost-favorites-draggable {
  opacity: 0.4;
  background-color: #ccc;
  border: 2px dashed #666;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.2);
  transform: scale(1.1);
  animation: ghost-favorites-draggable-animation 0.2s ease-out;
}

@keyframes ghost-favorites-draggable-animation {
  0% {
    opacity: 0;
    transform: scale(0.9);
  }
  100% {
    opacity: 0.4;
    transform: scale(1.0);
  }
}
</style>
