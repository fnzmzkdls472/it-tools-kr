# 첫 화면과 무료 엑셀 쪽

`/`, `/excel/*`, 없는 주소 안내(404)는 Vue 앱이 아니라 여기 있는 글로 만드는 정적 화면입니다. 도구 모음은 `/tools` 와 도구마다의 주소에 있습니다.

- `config.mjs`: 메일 주소, 휴대폰 서류 하나의 값(`PRICE`), 쪽마다 바꾼 날(`CHANGED`, 사이트맵에 들어감). `OPEN` 이 `true` 이면 맞춤 제작(`/custom`, `/custom/phone`, `/terms`)이 열립니다.
- `shop.json`: 파는 사람 정보. 이 저장소의 `forms` 가지에 있는 `shop.txt` 를 풀어서 만들고, main 에는 올라가지 않습니다(`.gitignore`). 대표자 이름과 전화번호는 첫 화면 맨 아래와 맞춤 제작 안내에만 나오고, 검색에 걸리지 않게 `/s/who.js` 가 화면에서 채웁니다(`lib.mjs` 의 `who`). 고칠 때는 `node scripts/forms-set.mjs shop <파일.json>` 으로 넣고 `pages/shop.json` 을 지운 다음 다시 만듭니다. Cloudflare 는 만들 때마다 새로 가져오므로, main 에 커밋을 하나 올리면 바뀝니다.
- `files.mjs`: 무료 엑셀의 소개 글. 숫자와 "되는 일"은 파일에서 확인한 것만 적습니다.
- `guide/`: 안내 글(`/guide/*`). `guides.mjs` 에 이어야 나옵니다. 새 글을 넣으면 `/rss.xml` 과 사이트맵에도 함께 들어갑니다.
- `papers.mjs`: 손으로 적는 빈 양식(PDF). `scripts/blank-forms.mjs` 로 만듭니다.
- `phones.mjs`: 휴대폰에서 바로 쓰는 서류의 목록. 비어 있으면 어디에도 나오지 않습니다.
- `phone/`: 그 서류의 화면과 계산. `build.mjs` 가 하나로 묶습니다. 시험은 `npx vitest run pages/phone` 로 돌립니다. 새 양식을 만드는 법은 `phone/form/definition.md` 에 있습니다.
- `/f/번호`: 맞춤 제작한 양식을 여는 쪽(`phone/open.mjs`). 잠긴 파일은 이 저장소의 `forms` 가지에 커밋 하나로만 두고, `scripts/forms-set.mjs` 로 넣고 뺍니다. main 에는 넣지 않습니다.
- `wage/numbers.js`: 최저시급, 4대보험 요율, 국민연금과 건강보험의 상한과 하한. 셈에 쓰는 값은 모두 여기에 있습니다. 1월과 7월에 고치는 차례와 따로 고칠 엑셀, 그림, 글은 `wage/numbers.md` 에 있습니다.
- `home.mjs`, `excel.mjs`, `guide.mjs`, `other.mjs`: 화면 모양.
- `custom.mjs`, `terms.mjs`, `phone/sample.mjs`: 맞춤 제작의 값과 순서, 이용약관, 눌러 보는 본보기. 값이나 약속을 고칠 때는 셋과 `src/pages/Privacy.vue` 가 서로 맞는지 함께 봅니다.
- `demo.json`: 첫 화면에서 눌러 보는 거래명세서의 예시 숫자. 엑셀의 예시와 같습니다.
- `assets/`: 엑셀 파일, 그림, 글꼴. 사이트에서는 `/s/` 아래에 놓입니다.
  `assets/img/feed-*.png` 는 스레드 글에 붙이는 그림입니다. 이 사이트의 쪽에는 나오지 않지만, 예약해 둔 글이 이 주소에서 가져가니 이름을 바꾸거나 지우지 마세요.

`npm run build` 가 도구를 모두 만든 뒤 `scripts/pages.mjs` 로 이 화면들을 만듭니다. 글을 고쳐 새 글자가 생기면 빌드할 때 알려 주고, 그때 `scripts/pages-font.sh` 를 돌립니다. 글꼴은 둘입니다. `sans.woff2` 는 모든 쪽에서 받고, `more.woff2` 는 휴대폰 서류와 맞춤 제작에만 나오는 글자라 그 쪽에서만 받습니다.

파일, 그림, 글꼴의 주소 뒤에는 내용으로 만든 꼬리(`?v=`)가 붙습니다. 같은 이름으로 바꿔 넣어도 전에 온 손님이 새 것을 받습니다.

새 쪽을 올린 뒤에 `node scripts/indexnow.mjs` 를 한 번 돌리면 네이버와 빙에 알립니다.

## 맞춤 제작을 닫을 때

1. `config.mjs` 의 `OPEN` 을 `false` 로 바꿉니다. 값, 주문 안내, 파는 사람 정보가 새 화면에서 모두 사라집니다.
2. 도구 쪽 아래 메뉴(`src/components/SiteFooter.vue`)에서 맞춤 제작, 이용약관, 사업자 정보를 빼고, 소개 글(`locales/ko.yml`)과 처리방침(`src/pages/Privacy.vue`)을 고칩니다.
3. 이미 만들어 드린 휴대폰 서류(`/f/번호`)는 약속한 기간 동안 그대로 두어야 합니다. `FORMS` 를 비우거나 `forms` 가지를 지우면 안 됩니다.

## 저작권

- 엑셀 파일(`assets/files/`)은 오토플로우가 만들었습니다. 가게나 회사에서 쓰는 것은 자유이고, 그대로 되파는 것은 안 됩니다. 도구 모음의 GPL-3.0 과는 따로입니다.
- 글꼴은 Pretendard 와 나눔명조에서 쓰는 글자만 덜어 낸 것이고, 둘 다 SIL Open Font License 1.1 을 따릅니다. 원문은 `assets/font/OFL.txt` 에 있습니다.

## 파는 엑셀

- `shelf.mjs`: 파는 엑셀을 알리는 쪽. `config.mjs` 의 `STAFF_PAY.url`(결제를 맡는 곳의 상품 쪽 주소)이 비어 있으면 '아직 팔지 않습니다'라고 적히고, 검색에 나오지 않고, 어디에서도 잇지 않습니다. 맛보기는 그때도 받을 수 있습니다. 연 모양을 보려면 `SHELF_URL=https://… node scripts/pages.mjs` 로 짓습니다.
- `shelf/trade-book.mjs`: 파는 거래처 장부를 알리는 쪽. 팔기 시작하면 `config.mjs` 의 `TRADE_BOOK.url` 에 상품 쪽 주소를 적습니다.
- `shelf/shop-profit.mjs`: 음식점과 카페의 손익 장부를 알리는 쪽. 팔기 시작하면 `config.mjs` 의 `SHOP_PROFIT.url` 에 상품 쪽 주소를 적습니다.
- `shelf/online-shop.mjs`: 온라인 판매 장부를 알리는 쪽. 팔기 시작하면 `config.mjs` 의 `ONLINE_SHOP.url` 에 상품 쪽 주소를 적습니다.
- `shelf/rent-book.mjs`: 상가 월세와 관리비 장부를 알리는 쪽. 팔기 시작하면 `config.mjs` 의 `RENT_BOOK.url` 에 상품 쪽 주소를 적습니다.
- `shelf/customer-book.mjs`: 혼자 손님을 받는 가게의 고객 장부를 알리는 쪽. 팔기 시작하면 `config.mjs` 의 `CUSTOMER_BOOK.url` 에 상품 쪽 주소를 적습니다.
- `shelf/site-book.mjs`: 인테리어·시공 현장 장부를 알리는 쪽. 팔기 시작하면 `config.mjs` 의 `SITE_BOOK.url` 에 상품 쪽 주소를 적습니다.
- `shelf/`: 사신 분이 파일을 받는 쪽(`/get/열쇠`). 파는 일을 그만두어도 남깁니다.
- 파는 파일과 열쇠는 저장소에 넣지 않습니다. `scripts/shelf-pack.mjs` 로 잠근 것만 따로 둔 가지에 넣습니다. 고친 파일을 낼 때 전에 쓴 열쇠를 주면 받는 주소가 그대로입니다.
- `assets/files/staff-pay-trial.xlsx` 는 맛보기입니다.
- 소개 쪽을 연 횟수(view)와 맛보기(trial), 사는 단추(buy)를 누른 횟수는 `shelf/tally.js` 가 `/api/count` 로 알리고, `shelf/count.js` 가 Cloudflare D1 `too-liz-count`(프로젝트 설정의 연결 이름 `COUNT`)에 하루마다 숫자로만 더합니다. 누구인지 알 수 있는 것은 저장하지 않습니다. 저장하는 것을 늘리면 `src/pages/Privacy.vue` 7번도 고칩니다.
  서류 도구에서는 서류를 공유창으로 보낸 횟수(send), 파일로 받은 횟수(save), PDF 의 작은 글씨를 눌러 들어온 횟수(came)를 같은 곳에 셉니다. 보내는 곳은 `phone/core/count.js`(도구의 `app.js` 가 불러와 켭니다), 들어온 것은 `lib.mjs` 의 `CAME` 입니다. 그림으로 받은 사람이 주소를 쳐서 들어온 것은 셀 수 없습니다.
  영상에 적은 짧은 주소 `/pay`(알바 급여 계산기로 감, `scripts/pages.mjs` 의 `short`)로 들어온 횟수는 item `pay`, what `came` 으로 셉니다.
  알바 급여 계산기에서 계산을 해 본 것은 `calc`, 급여 엑셀 소개로 넘어간 것은 `excel` 입니다. 짧은 주소로 온 사람은 item `pay`, 나머지는 `part-time-pay` 로 나뉘고, 쪽을 한 번 연 동안 한 번만 셉니다.
  시험 삼아 열 때는 주소 끝에 `?t=1` 을 붙이면 `test` 가 1 인 줄에 따로 셉니다. 볼 때는 `SELECT * FROM daily WHERE test = 0 ORDER BY day DESC` 를 돌립니다. 날짜는 한국 날짜입니다.
