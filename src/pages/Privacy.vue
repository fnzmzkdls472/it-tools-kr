<script setup lang="ts">
import { useHead } from '@vueuse/head';

const description = 'too-liz가 개인정보를 어떻게 다루는지 적어 두었습니다. 엑셀과 계산기에 적은 내용은 사이트로 오지 않습니다.';

useHead({
  title: '개인정보처리방침 | too-liz',
  meta: [
    { name: 'description', content: description },
    { property: 'og:title', content: '개인정보처리방침 | too-liz' },
    { property: 'og:description', content: description },
    { property: 'og:url', content: 'https://too-liz.com/privacy' },
  ],
  link: [{ rel: 'canonical', href: 'https://too-liz.com/privacy' }],
});

const content = `
# 개인정보처리방침

too-liz(아래에서는 "사이트")를 운영하는 오토플로우는 이용자의 개인정보를 아래와 같이 다룹니다.

## 1. 계산기와 도구에 적는 내용

사이트의 도구는 적은 내용을 **이용자의 브라우저 안에서만 처리**하고 서버로 보내지 않습니다.

JSON 정렬, YAML 정렬, HTML 위지윅 편집기, 정규식 테스터처럼 적은 내용을 브라우저에 남겨 두는 도구도 있습니다. 다시 열었을 때 이어서 쓰게 하려는 것입니다. 여럿이 쓰는 컴퓨터라면 다 쓴 뒤에 적은 내용을 지워 주세요. 메뉴 모양, 즐겨찾기, 언어 같은 설정도 브라우저에 남습니다.

## 2. 엑셀 파일

엑셀 파일을 받을 때 이름이나 연락처를 묻지 않습니다. 엑셀 파일은 사이트와 이어져 있지 않아, 적은 내용이 사이트로 오지 않습니다.

## 3. 메일로 문의할 때

- 받는 것: 이메일 주소와 메일에 적거나 붙여 보내신 내용
- 쓰는 곳: 문의에 답하고, 어떤 양식을 더 만들지 정하는 데 씁니다. 다른 곳에 팔거나 넘기지 않습니다.
- 보관: 문의가 끝난 날부터 1년까지 보관한 뒤 메일함과 휴지통에서 지웁니다. 그 전에 지워 달라고 하시면 바로 지웁니다. 법에서 보관 기간을 정한 기록은 그 기간 동안 보관합니다.
- 보관하는 곳: 미국 회사 Google LLC의 Gmail입니다. 메일을 보내시면 위 내용이 인터넷으로 전해져, 미국처럼 Google 서버가 있는 나라에 위 기간 동안 저장됩니다. 원하지 않으시면 메일을 보내지 않으시면 됩니다.

주민등록번호나 카드 번호는 보내지 말아 주세요.

## 4. 저절로 모이는 정보

사이트의 화면은 미국 회사 Cloudflare, Inc.의 서버에서 보내 드립니다. 화면을 열면 이용자의 IP 주소와 브라우저 종류가 그 서버에 전해집니다.

사이트를 고치는 데 참고하려고 **Cloudflare Web Analytics**를 씁니다. 쿠키를 쓰지 않으며, 본 화면, 대략적인 위치, 기기 종류처럼 누구인지 알 수 없는 통계만 모읍니다.

## 5. 광고와 쿠키

지금은 광고를 싣지 않고 쿠키도 쓰지 않습니다. 앞으로 **Google AdSense** 광고를 실을 수 있습니다. 그때는 아래와 같습니다.

- Google을 비롯한 광고 회사는 **쿠키**를 써서, 이용자가 전에 방문한 기록을 바탕으로 광고를 보여 줍니다.
- [Google 광고 설정](https://www.google.com/settings/ads)에서 맞춤형 광고를 끌 수 있습니다.
- 다른 회사의 쿠키와 끄는 방법은 [www.aboutads.info](https://www.aboutads.info/choices/)에서 볼 수 있습니다.
- Google이 개인정보를 다루는 방법은 [Google 개인정보처리방침](https://policies.google.com/privacy)에 있습니다.

## 6. 다른 사이트로 가는 링크

다른 사이트로 가는 링크가 있을 수 있습니다. 그 사이트가 개인정보를 다루는 방법은 그 사이트의 방침을 따릅니다.

## 7. 이용자의 권리와 문의

자신의 개인정보를 보여 달라거나, 고치거나 지워 달라거나, 그만 쓰라고 요청할 수 있습니다. 아래 메일로 알려 주세요.

- 개인정보 보호책임자: 오토플로우 개인정보 보호 담당
- 이메일: fnzmzkdls472@gmail.com

답이 충분하지 않으면 개인정보침해 신고센터(국번 없이 118)나 개인정보 분쟁조정위원회(1833-6972)에 도움을 청할 수 있습니다.

## 8. 시행일

이 방침은 2026년 12월 22일부터 적용됩니다. 이전 방침은 2026년 6월 16일부터 적용되었습니다.

달라진 것: 엑셀 파일, 메일 문의, 브라우저에 남는 내용, 이용자의 권리에 관한 글을 더하고 쉬운 말로 고쳤습니다. [이전 방침 보기](https://github.com/fnzmzkdls472/it-tools-kr/blob/7337fd5/src/pages/Privacy.vue)
`;
</script>

<template>
  <c-markdown :markdown="content" mx-auto mt-50px max-w-600px />
</template>
