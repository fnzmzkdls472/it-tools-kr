<script lang="ts" setup>
import { NIcon } from 'naive-ui';

import { RouterLink } from 'vue-router';
import { Home2, Menu2 } from '@vicons/tabler';

import { storeToRefs } from 'pinia';
import MenuLayout from '../components/MenuLayout.vue';
import NavbarButtons from '../components/NavbarButtons.vue';
import SiteFooter from '../components/SiteFooter.vue';
import { useStyleStore } from '@/stores/style.store';
import type { ToolCategory } from '@/tools/tools.types';
import { useToolStore } from '@/tools/tools.store';
import CollapsibleToolMenu from '@/components/CollapsibleToolMenu.vue';

const styleStore = useStyleStore();
const isDev = import.meta.env.DEV; // 만드는 사람에게만 보이는 화면. 배포한 사이트에는 나오지 않는다.

const { t } = useI18n();

const toolStore = useToolStore();
const { favoriteTools, toolsByCategory } = storeToRefs(toolStore);

const tools = computed<ToolCategory[]>(() => [
  ...(favoriteTools.value.length > 0 ? [{ name: t('tools.categories.favorite-tools'), components: favoriteTools.value }] : []),
  ...toolsByCategory.value,
]);

const main = ref<HTMLElement>();
</script>

<template>
  <button class="skip" type="button" @click="main?.focus()">
    본문으로 가기
  </button>
  <MenuLayout class="menu-layout" :class="{ isSmallScreen: styleStore.isSmallScreen }">
    <template #sider>
      <a href="/" class="brand-header">
        <div class="brand-mark" aria-hidden="true" />
        <div class="brand-text">
          <div class="brand-name">
            too-liz
          </div>
          <div class="brand-tagline">
            {{ $t('home.subtitle') }}
          </div>
        </div>
      </a>

      <div class="sider-content">
        <div v-if="styleStore.isSmallScreen" flex flex-col items-center>
          <locale-selector w="90%" />

          <div flex justify-center>
            <NavbarButtons />
          </div>
        </div>

        <nav class="first-links" aria-label="주 메뉴">
          <a href="/#phone">휴대폰 서류</a>
          <a href="/#files">무료 엑셀</a>
          <a href="/guide">안내 글</a>
          <RouterLink to="/tools">
            도구 모두 보기
          </RouterLink>
        </nav>

        <CollapsibleToolMenu :tools-by-category="tools" />
      </div>
    </template>

    <template #content>
      <div flex items-center justify-center gap-2>
        <a href="/" class="top-brand" aria-label="too-liz 첫 화면">
          <span class="brand-mark" aria-hidden="true" />
        </a>

        <c-button
          circle
          variant="text"
          :aria-label="$t('home.toggleMenu')"
          @click="styleStore.isMenuCollapsed = !styleStore.isMenuCollapsed"
        >
          <NIcon size="25" :component="Menu2" />
        </c-button>

        <c-tooltip tooltip="첫 화면" position="bottom">
          <c-button href="/" circle variant="text" aria-label="첫 화면">
            <NIcon size="25" :component="Home2" />
          </c-button>
        </c-tooltip>

        <c-tooltip v-if="isDev" :tooltip="$t('home.uiLib')" position="bottom">
          <c-button to="/c-lib" circle variant="text" :aria-label="$t('home.uiLib')">
            <icon-mdi:brush-variant text-20px />
          </c-button>
        </c-tooltip>

        <command-palette />

        <locale-selector v-if="!styleStore.isSmallScreen" class="wide-only" />

        <div class="wide-only">
          <NavbarButtons v-if="!styleStore.isSmallScreen" />
        </div>
      </div>
      <div ref="main" class="main" tabindex="-1">
        <slot />
      </div>
      <SiteFooter />
    </template>
  </MenuLayout>
</template>

<style lang="less" scoped>
.skip {
  position: absolute;
  left: -999px;
  z-index: 10;
  padding: 10px 14px;
  border: 0;
  background: #1b4c9e;
  color: #fff;
  font: inherit;

  &:focus {
    left: 12px;
    top: 12px;
  }
}

.main:focus {
  outline: none;
}

.first-links {
  padding: 0 18px;

  a {
    display: flex;
    align-items: center;
    min-height: 44px;
    color: inherit;
    font-weight: 700;
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }
}

.sider-content {
  padding-top: 8px;
  padding-bottom: 120px;
}

.brand-mark {
  flex-shrink: 0;
  width: 30px;
  height: 24px;
  margin-right: 4px;
  background: #fff0a1;
  border: 3px solid #1b4c9e;
  position: relative;

  &::after {
    content: '';
    position: absolute;
    right: -7px;
    bottom: -7px;
    width: 8px;
    height: 8px;
    background: #1b4c9e;
    border: 1.5px solid #fff;
  }
}

.top-brand {
  display: none; // 휴대폰에서만 보인다. 미리 그린 화면에도 있어야 앱이 뜰 때 밀리지 않는다
  align-items: center;
  min-height: 44px;
  padding: 0 6px 0 2px;

  @media (max-width: 700px) {
    display: flex;
  }
}

.brand-header {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 18px 18px 16px;
  text-decoration: none;
  color: inherit;
  border-bottom: 1px solid rgba(128, 128, 128, 0.16);

  .brand-text {
    line-height: 1.25;
    overflow: hidden;
  }

  .brand-name {
    font-size: 19px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }

  .brand-tagline {
    font-size: 12px;
    opacity: 0.75;
    margin-top: 2px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
