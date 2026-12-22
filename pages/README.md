# 첫 화면과 무료 엑셀 쪽

`/`, `/excel/*`, 없는 주소 안내(404)는 Vue 앱이 아니라 여기 있는 글로 만드는 정적 화면입니다. 도구 모음은 `/tools` 와 도구마다의 주소에 있습니다.

- `config.mjs`: 메일 주소, 사업자 정보, 쪽마다 바꾼 날(`CHANGED`, 사이트맵에 들어감). `BUSINESS` 를 채우면 맞춤 제작 쪽(`/custom`)이 열립니다.
- `files.mjs`: 엑셀 네 가지의 소개 글. 숫자와 "되는 일"은 파일에서 확인한 것만 적습니다.
- `guide/`: 안내 글(`/guide/*`). `guides.mjs` 에 이어야 나옵니다. 새 글을 넣으면 `/rss.xml` 과 사이트맵에도 함께 들어갑니다.
- `papers.mjs`: 손으로 적는 빈 양식(PDF). `scripts/blank-forms.mjs` 로 만듭니다.
- `phones.mjs`: 휴대폰에서 바로 쓰는 서류. 비어 있으면 어디에도 나오지 않습니다.
- `home.mjs`, `excel.mjs`, `guide.mjs`, `custom.mjs`, `other.mjs`: 화면 모양.
- `demo.json`: 첫 화면에서 눌러 보는 거래명세서의 예시 숫자. 엑셀의 예시와 같습니다.
- `assets/`: 엑셀 파일, 그림, 글꼴. 사이트에서는 `/s/` 아래에 놓입니다.

`npm run build` 가 도구를 모두 만든 뒤 `scripts/pages.mjs` 로 이 화면들을 만듭니다. 글을 고쳐 새 글자가 생기면 빌드할 때 알려 주고, 그때 `scripts/pages-font.sh` 를 돌립니다.

파일, 그림, 글꼴의 주소 뒤에는 내용으로 만든 꼬리(`?v=`)가 붙습니다. 같은 이름으로 바꿔 넣어도 전에 온 손님이 새 것을 받습니다.

새 쪽을 올린 뒤에 `node scripts/indexnow.mjs` 를 한 번 돌리면 네이버와 빙에 알립니다.

## 저작권

- 엑셀 파일(`assets/files/`)은 오토플로우가 만들었습니다. 가게나 회사에서 쓰는 것은 자유이고, 그대로 되파는 것은 안 됩니다. 도구 모음의 GPL-3.0 과는 따로입니다.
- 글꼴은 Pretendard 와 나눔명조에서 쓰는 글자만 덜어 낸 것이고, 둘 다 SIL Open Font License 1.1 을 따릅니다. 원문은 `assets/font/OFL.txt` 에 있습니다.
