<script setup lang="ts">
import { useStyleStore } from '@/stores/style.store';

const styleStore = useStyleStore();
const { isMenuCollapsed, isSmallScreen } = toRefs(styleStore);
const siderPosition = computed(() => (isSmallScreen.value ? 'absolute' : 'static'));

// 휴대폰에서는 메뉴가 화면을 덮는다. 도구를 고르거나 다른 쪽에서 들어오면 닫아 둔다
function closeOnPhone() {
  if (isSmallScreen.value) {
    isMenuCollapsed.value = true;
  }
}
const route = useRoute();
watch(() => route.path, closeOnPhone, { immediate: true });

// 지금 보고 있는 도구를 다시 눌러도 닫는다
function onMenuClick(event: MouseEvent) {
  if ((event.target as HTMLElement).closest('a')) {
    closeOnPhone();
  }
}
</script>

<template>
  <n-layout has-sider>
    <n-layout-sider
      bordered
      collapse-mode="width"
      :collapsed-width="0"
      :width="240"
      :collapsed="isMenuCollapsed"
      :show-trigger="false"
      :native-scrollbar="false"
      :position="siderPosition"
    >
      <!-- 닫힌 메뉴 속 링크 백여 개가 키보드와 화면 읽기에 걸리지 않게 한다 -->
      <div :inert="isMenuCollapsed" @click="onMenuClick">
        <slot name="sider" />
      </div>
    </n-layout-sider>
    <n-layout class="content">
      <slot name="content" />
      <div v-show="isSmallScreen && !isMenuCollapsed" class="overlay" @click="isMenuCollapsed = true" />
    </n-layout>
  </n-layout>
</template>

<style lang="less" scoped>
.overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: #00000080;
  cursor: pointer;
}

.content {
  // background-color: #f1f5f9;
  ::v-deep(.n-layout-scroll-container) {
    padding: 26px;
  }
}

.n-layout {
  height: 100vh;
}
</style>
