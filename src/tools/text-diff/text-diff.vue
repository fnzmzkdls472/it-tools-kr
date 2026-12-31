<script setup lang="ts">
const description = `
## 이렇게 씁니다

왼쪽 칸에 처음 글을, 오른쪽 칸에 고친 글을 붙여 넣으세요. 빠진 줄은 빨갛게, 새로 들어간 줄은 초록으로 보입니다. 계약서나 안내문이 처음 받은 것과 어디가 다른지, 메뉴와 가격표에서 무엇이 바뀌었는지 볼 때 씁니다.

붙여 넣은 글은 이 화면 안에서만 견주고 어디로도 보내지 않습니다.

## 엑셀을 견주려면

엑셀에서 칸을 복사해 붙여 넣으면 한 행이 한 줄이 됩니다. 행의 순서가 같을 때만 쓸 만합니다. 순서가 다르거나 줄이 늘고 줄었으면 [두 엑셀 비교하기](/excel/compare)에 파일을 넣으세요. 번호나 이름으로 짝을 맞춰 달라진 칸을 찾습니다.
`;
</script>

<template>
  <div w-full important:flex-1>
    <c-card w-full important:pa-0>
      <c-diff-editor />
    </c-card>

    <c-markdown :markdown="description" mt-8 />
  </div>
</template>
