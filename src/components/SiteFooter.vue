<script setup lang="ts">
import ShopLinks from './ShopLinks.vue';
</script>

<template>
  <footer class="site-footer">
    <ShopLinks class="shop-links" />
    <div class="links">
      <a href="/#phone">휴대폰 서류</a>
      <a href="/#files">무료 엑셀</a>
      <a href="/forms">빈 양식</a>
      <a href="/guide">안내 글</a>
      <a href="/custom">맞춤 제작</a>
      <RouterLink to="/tools">
        도구 모두 보기
      </RouterLink>
      <RouterLink to="/about">
        소개
      </RouterLink>
      <a href="/terms">이용약관</a>
      <a href="/custom#seller">사업자 정보</a>
      <RouterLink to="/privacy" class="strong">
        개인정보처리방침
      </RouterLink>
    </div>
    <div>
      © {{ new Date().getFullYear() }} Corentin Thomasset, too-liz.
      오픈소스 <a href="https://github.com/CorentinTh/it-tools" target="_blank" rel="noopener">it-tools</a>(GPL-3.0)를 바탕으로 만들었습니다.
      <a href="https://github.com/fnzmzkdls472/it-tools-kr" target="_blank" rel="noopener" class="keep">소스 보기</a>
    </div>
  </footer>
</template>

<style lang="less" scoped>
.site-footer {
  max-width: 600px;
  margin: 72px auto 0;
  padding: 28px 0;
  border-top: 1px solid rgba(128, 128, 128, 0.3);
  font-size: 14px;
  line-height: 1.7;
  word-break: keep-all;

  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0 18px;

    a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      text-decoration: none;
    }
  }

  .shop-links {
    margin-bottom: 28px;
    padding-bottom: 24px;
    border-bottom: 1px solid rgba(128, 128, 128, 0.3);
  }

  .strong {
    font-weight: 700;
  }

  .keep {
    white-space: nowrap;
  }

  a {
    color: inherit;
  }
}
</style>
