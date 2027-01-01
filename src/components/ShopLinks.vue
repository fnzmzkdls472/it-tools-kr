<script setup lang="ts">
import { guidesFor, shopGroups, shopPaid, shopSold } from '@/shop-links';
import { useToolStore } from '@/tools/tools.store';

const route = useRoute();
const toolStore = useToolStore();
const guides = computed(() => guidesFor(route.path, toolStore.tools.map(({ path }) => path)));
</script>

<template>
  <nav class="shop" aria-labelledby="shop-links">
    <h2 id="shop-links">
      가게에서 바로 쓰는 것
    </h2>
    <p>가입하지 않고 무료로 씁니다.</p>
    <div v-for="group in shopGroups" :key="group.title">
      <h3>{{ group.title }}</h3>
      <ul class="names">
        <li v-for="[path, name] in group.links" :key="path">
          <a :href="path">{{ name }}</a>
        </li>
      </ul>
    </div>
    <h3>읽어 볼 만한 글</h3>
    <ul>
      <li v-for="[path, title] in guides" :key="path">
        <a :href="path">{{ title }}</a>
      </li>
      <li><a href="/guide" class="all">안내 글 모두 보기</a></li>
    </ul>
    <template v-if="shopSold.links.length">
      <h3>{{ shopSold.title }}</h3>
      <ul class="names">
        <li v-for="[path, name] in shopSold.links" :key="path">
          <a :href="path">{{ name }}</a>
        </li>
      </ul>
    </template>
    <template v-if="shopPaid.links.length">
      <h3>{{ shopPaid.title }}</h3>
      <ul class="names">
        <li v-for="[path, name] in shopPaid.links" :key="path">
          <a :href="path">{{ name }}</a>
        </li>
      </ul>
    </template>
  </nav>
</template>

<style lang="less" scoped>
.shop {
  word-break: keep-all;

  h2 {
    margin: 0;
    font-size: 20px;
    line-height: 1.4;
  }

  p {
    margin: 4px 0 0;
    font-size: 15px;
    opacity: 0.8;
  }

  h3 {
    margin: 22px 0 2px;
    font-size: 15px;
    line-height: 1.5;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .names {
    display: flex;
    flex-wrap: wrap;
    gap: 0 18px;
  }

  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: inherit;
    font-size: 15px;
    line-height: 1.5;
    text-decoration: underline;
    text-decoration-color: rgba(128, 128, 128, 0.5);
    text-underline-offset: 4px;

    &:hover {
      text-decoration-color: currentcolor;
    }
  }

  .all {
    font-weight: 700;
  }
}
</style>
