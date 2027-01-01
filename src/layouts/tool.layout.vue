<script lang="ts" setup>
import { useRoute } from 'vue-router';
import { useHead } from '@vueuse/head';
import type { HeadObject } from '@vueuse/head';

import BaseLayout from './base.layout.vue';
import FavoriteButton from '@/components/FavoriteButton.vue';
import { inSearch } from '@/shop-links';
import type { Tool } from '@/tools/tools.types';

const route = useRoute();

const head = computed<HeadObject>(() => ({
  title: `${route.meta.title ?? route.meta.name} | too-liz`,
  meta: [
    {
      name: 'description',
      content: route.meta?.description as string,
    },
    {
      name: 'keywords',
      content: ((route.meta.keywords ?? []) as string[]).join(','),
    },
    {
      name: 'robots',
      content: inSearch(route.path) ? 'max-image-preview:large' : 'noindex, follow',
    },
    {
      property: 'og:title',
      content: `${route.meta.title ?? route.meta.name} | too-liz`,
    },
    {
      property: 'og:description',
      content: route.meta?.description as string,
    },
    {
      property: 'og:url',
      content: `https://too-liz.com${route.path}`,
    },
  ],
  link: [
    {
      rel: 'canonical',
      href: `https://too-liz.com${route.path}`,
    },
  ],
  script: [
    {
      type: 'application/ld+json',
      children: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        'name': route.meta.name,
        'description': route.meta?.description,
        'url': `https://too-liz.com${route.path}`,
        'applicationCategory': 'UtilitiesApplication',
        'operatingSystem': 'All (web browser)',
        'inLanguage': 'ko',
        'isAccessibleForFree': true,
        'offers': { '@type': 'Offer', 'price': '0', 'priceCurrency': 'KRW' },
      }),
    },
  ],
}));
useHead(head);
const { t } = useI18n();

// 옛 도구로 들어오시는 분은 휴대폰이 많다. 휴대폰에서 바로 쓰는 것을 먼저 둔다
const nextLinks: Record<string, { href: string; text: string }[]> = {
  '/korean-vat-calculator': [
    { href: '/calc/vat', text: '이번에 낼 부가세 어림하기' },
    { href: '/calc/menu-cost', text: '음식점과 카페 메뉴의 원가율과 남는 돈 계산하기' },
    { href: '/phone/monthly-statement', text: '휴대폰에서 월말 거래명세서 만들기' },
    { href: '/excel/monthly-statement', text: '월말 거래명세서가 저절로 나오는 무료 엑셀 받기' },
  ],
  '/korean-business-number': [
    { href: '/excel/numbers', text: '거래처 명단 엑셀의 사업자등록번호 한꺼번에 검사하기' },
    { href: '/phone/quote', text: '휴대폰에서 견적서와 거래명세서 만들기' },
    { href: '/excel/quote', text: '견적서와 거래명세서를 함께 만드는 무료 엑셀 받기' },
  ],
  '/korean-rrn-validator': [
    { href: '/excel/numbers', text: '엑셀 명단의 주민등록번호 한꺼번에 검사하기' },
    { href: '/excel/mask', text: '엑셀 파일을 보내기 전에 주민등록번호와 전화번호 가리기' },
    { href: '/calc/withholding', text: '프리랜서에게 줄 돈에서 뗄 3.3%, 2.2% 계산하기' },
  ],
  '/korean-age-calculator': [
    { href: '/guide/tuition-payment-certificate', text: '아이 학원비가 연말정산에 들어가는 나이와 서류' },
  ],
  '/korean-dday-calculator': [
    { href: '/calc/annual-leave', text: '직원 연차가 며칠인지 계산하기' },
    { href: '/calc/severance-pay', text: '퇴직금 계산기: 처음 나온 날과 마지막 날, 급여만 적으면 나옵니다' },
    { href: '/guide/closing-notice-for-shops', text: '설날과 임시 휴무 안내문 만들기' },
  ],
  '/text-statistics': [
    { href: '/guide/unpaid-fee-message', text: '회비와 수강료를 부탁하는 문자 글 모음' },
    { href: '/guide/order-text-for-parcels', text: '택배 주문을 받을 때 손님에게 보내는 글 모음' },
  ],
  '/emoji-picker': [
    { href: '/guide/new-year-greetings-for-shops', text: '손님과 거래처에 보내는 새해 인사말 모음' },
  ],
  '/html-wysiwyg-editor': [
    { href: '/phone/shop-notice', text: '가게에 붙일 안내문을 그림과 A4로 만들기' },
  ],
  '/eta-calculator': [
    { href: '/excel/work-hours', text: '출근과 퇴근 시각을 붙여 넣으면 일한 시간을 세어 주는 도구' },
    { href: '/phone/vehicle-log', text: '계기판만 적으면 모이는 휴대폰 차량 운행일지' },
  ],
  '/math-evaluator': [
    { href: '/calc/vat', text: '이번에 낼 부가세 어림하기' },
    { href: '/excel/check', text: '엑셀 합계가 안 맞을 때 틀린 칸 찾기' },
  ],
  '/text-diff': [
    { href: '/excel/compare', text: '두 엑셀 파일에서 새로 생긴 줄, 빠진 줄, 달라진 칸 찾기' },
    { href: '/excel/deposits', text: '통장 입금내역과 명단을 맞춰 누가 냈는지 보기' },
  ],
  '/mac-address-lookup': [
    { href: '/excel/check', text: '엑셀 파일이 느리거나 합계가 안 맞을 때 까닭 찾기' },
  ],
  '/korean-salary-calculator': [
    { href: '/calc/part-time-pay', text: '알바 급여 계산기: 요일과 시간을 적으면 주휴수당과 떼는 돈까지' },
    { href: '/phone/payroll', text: '휴대폰 급여대장: 직원 급여를 달마다 계산하고 명세서 보내기' },
    { href: '/excel/staff-pay', text: '출퇴근만 적으면 급여명세서까지 나오는 직원·알바 급여 엑셀 2027 (25,000원)' },
    { href: '/excel/payslips', text: '급여대장 엑셀로 직원마다 임금명세서 만들기' },
    { href: '/calc/withholding', text: '프리랜서 3.3%, 2.2% 계산기' },
    { href: '/guide/part-time-monthly-pay', text: '알바 월급 표 2027: 주 15시간부터 40시간까지, 4대보험을 뗀 금액' },
    { href: '/guide/weekly-holiday-pay', text: '주휴수당 표 2027: 한 주 시간마다 얼마인지, 결근하면 어떻게 되는지' },
    { href: '/excel/work-hours', text: '출퇴근 기록으로 직원마다 일한 시간, 연장, 밤 시간 세기' },
    { href: '/calc/severance-pay', text: '퇴직금 계산기: 알바와 직원 퇴직금, 언제까지 어디로 보내는지' },
    { href: '/calc/year-end-settlement', text: '중도퇴사 연말정산 계산기: 그만둔 직원에게 돌려줄 세금과 신고에 적을 숫자' },
    { href: '/calc/annual-leave', text: '직원 연차가 며칠인지, 연차수당은 얼마인지 계산하기' },
    { href: '/excel/ledger', text: '달마다 남은 돈이 나오는 무료 엑셀 장부 받기' },
    { href: '/guide/tuition-payment-certificate', text: '아이 학원비를 연말정산에 올릴 때 내는 교육비납입증명서' },
  ],
  '/percentage-calculator': [
    { href: '/calc/margin', text: '마진율 계산기: 사 온 값에서 얼마를 받아야 하는지, 부가세와 수수료까지 빼고' },
    { href: '/calc/menu-cost', text: '메뉴 원가율과 받아야 할 판매가 계산하기' },
    { href: '/phone/shop-notice#price', text: '값을 5%, 10% 올리면 얼마인지 보고, 가격 변경 안내문까지 만들기' },
    { href: '/excel/margin-calculator', text: '상품마다 마진율과 남는 돈을 보는 무료 엑셀 받기' },
    { href: '/calc/card-fee', text: '카드 수수료 계산기: 몇 %를 떼고 들어오는지' },
    { href: '/calc/delivery-app-fee', text: '배달앱 수수료 계산기: 주문 한 건에서 남는 돈' },
    { href: '/guide/labor-cost-ratio', text: '인건비는 매출의 몇 %가 맞는지' },
    { href: '/excel/quote', text: '견적서와 거래명세서를 함께 만드는 무료 엑셀 받기' },
  ],
  '/wifi-qrcode-generator': [
    { href: '/phone/shop-notice', text: '가게에 붙일 와이파이 안내문을 그림과 A4로 만들기' },
  ],
  '/qrcode-generator': [
    { href: '/phone/shop-notice', text: '휴무 안내문과 영업시간 안내문을 그림으로 만들기' },
  ],
  '/temperature-converter': [
    { href: '/phone/checklist#fridge', text: '냉장고와 냉동고 온도를 날마다 적는 점검표 만들기' },
  ],
  '/image-to-pdf': [
    { href: '/phone/work-report', text: '사진과 서명을 한 장에, 휴대폰 작업확인서' },
  ],
};
const links = computed(() => nextLinks[route.path] ?? []);
const TOP = 3; // 도구 위에는 셋까지만 둔다. 나머지는 도구 아래에 둔다
// 휴대폰에서는 셋도 많아서 적는 칸이 첫 화면 밖으로 밀린다. 하나만 위에 두고 둘은 도구 아래에 보인다(.wide 와 .narrow)

// 카카오톡 안에서는 파일이 받아지지 않는 일이 있어, 파일을 받는 도구에 다른 브라우저로 여는 줄을 둔다. 카카오톡에서만 보인다(index.html 이 표시해 둔다)
const kakaoLink = computed(() => ['/image-to-pdf', '/qrcode-generator', '/wifi-qrcode-generator'].includes(route.path)
  ? `kakaotalk://web/openExternal?url=${encodeURIComponent(`https://too-liz.com${route.path}`)}`
  : '');

const i18nKey = computed<string>(() => route.path.trim().replace('/', ''));
const toolTitle = computed<string>(() => t(`tools.${i18nKey.value}.title`, String(route.meta.name)));
const toolDescription = computed<string>(() => t(`tools.${i18nKey.value}.description`, String(route.meta.description)));
</script>

<template>
  <BaseLayout>
    <div class="tool-layout">
      <div class="tool-header">
        <div flex flex-nowrap items-center justify-between>
          <n-h1>
            {{ toolTitle }}
          </n-h1>

          <div>
            <FavoriteButton :tool="{ name: route.meta.name, path: route.path } as Tool" />
          </div>
        </div>

        <div class="separator" />

        <div class="description">
          {{ toolDescription }}
        </div>

        <a v-for="(link, i) in links.slice(0, TOP)" :key="link.href" class="excel-link" :class="{ wide: i > 0 }" :href="link.href">{{ link.text }}</a>
        <a v-if="kakaoLink" class="excel-link kakao-link" :href="kakaoLink">카카오톡 안에서는 파일이 받아지지 않을 수 있습니다. 여기를 눌러 다른 브라우저로 여세요.</a>
      </div>
    </div>

    <div class="tool-content">
      <slot />
    </div>

    <nav v-if="links.length > 1" class="tool-more" :class="{ narrow: links.length <= TOP }" aria-label="이어서 쓰는 것">
      <a v-for="(link, i) in links.slice(1)" :key="link.href" class="excel-link" :class="{ narrow: i < TOP - 1 }" :href="link.href">{{ link.text }}</a>
    </nav>
  </BaseLayout>
</template>

<style lang="less" scoped>
.tool-content {
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 16px;

  > :deep(*) {
    flex: 0 1 600px;
    min-width: 0;
  }
}

.excel-link {
  display: block;
  margin-top: 18px;
  padding: 12px 14px;
  background: #fff0a1;
  border-left: 4px solid #1b4c9e;
  color: #15233c;
  font-weight: 600;
  line-height: 1.5;
  text-decoration: underline;
  text-underline-offset: 4px;

  + .excel-link {
    margin-top: 8px;
  }
}

.tool-more {
  max-width: 600px;
  margin: 32px auto 0;
}

.tool-layout {
  max-width: 600px;
  margin: 0 auto;
  box-sizing: border-box;

  .tool-header {
    padding: 40px 0;
    width: 100%;

    .n-h1 {
      opacity: 0.9;
      font-size: clamp(28px, 7.4vw, 40px);
      font-weight: 700;
      margin: 0;
      line-height: 1.25;
      letter-spacing: -0.02em;
      word-break: keep-all;
    }

    .separator {
      width: 200px;
      height: 2px;
      background: rgb(161, 161, 161);
      opacity: 0.2;

      margin: 10px 0;
    }

    .description {
      margin: 0;

      opacity: 0.8;
    }

    .kakao-link {
      display: none;
    }
  }
}

.narrow {
  display: none;
}

@media (max-width: 700px) {
  .narrow {
    display: block;
  }

  .tool-layout .tool-header {
    padding: 14px 0 22px;

    .wide {
      display: none;
    }
  }
}

:global(html.in-kakao .tool-layout .tool-header .kakao-link) {
  display: block;
}
</style>
