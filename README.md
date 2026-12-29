# too-liz

[too-liz.com](https://too-liz.com) 의 소스입니다. 작은 가게와 회사가 쓰는 무료 엑셀 양식과 온라인 도구를 모아 둔 사이트입니다.

## 자주 찾는 쪽

- 급여: [2027년 1월에 달라지는 것](https://too-liz.com/guide/january-2027-changes), [주휴수당 시간별 표와 엑셀 식](https://too-liz.com/guide/weekly-holiday-pay), [알바 월급 표와 4대보험](https://too-liz.com/guide/part-time-monthly-pay), [5명이 안 되는 가게가 주는 것](https://too-liz.com/guide/under-five-employees), [설날에 일한 수당](https://too-liz.com/guide/holiday-pay-seollal)
- 무료 엑셀: [급여대장](https://too-liz.com/excel/payroll), [근무표](https://too-liz.com/excel/schedule), [출퇴근 기록부](https://too-liz.com/excel/attendance), [연차 관리대장](https://too-liz.com/excel/annual-leave), [견적서와 거래명세서](https://too-liz.com/excel/quote)
- 엑셀 도구(파일이 브라우저 밖으로 나가지 않습니다): [합계가 안 맞을 때 까닭 찾기](https://too-liz.com/excel/check), [안 열리는 파일 살리기](https://too-liz.com/excel/repair), [출퇴근 기록으로 일한 시간 세기](https://too-liz.com/excel/work-hours), [급여대장으로 임금명세서 만들기](https://too-liz.com/excel/payslips)
- [빈 양식 PDF 모음](https://too-liz.com/forms), [온라인 도구 모음](https://too-liz.com/tools)

## 저장소

- 첫 화면과 무료 엑셀 쪽: [`pages/`](pages/README.md)
- 도구 모음(`/tools`): [it-tools](https://github.com/CorentinTh/it-tools)(GPL-3.0, Corentin Thomasset)를 한국어로 옮기고 한국에서 쓰는 도구를 더한 것입니다. 아래는 원작의 설명입니다.
- 나눠 주는 엑셀 파일(`pages/assets/files/`)은 GPL-3.0 이 아닙니다. 가게나 회사에서 마음대로 쓰고 고쳐도 되고, 그대로 되파는 것만 안 됩니다.
- 글꼴(`public/fonts/`, `pages/assets/font/`)은 SIL Open Font License 1.1 입니다. 각 폴더에 라이선스 글이 있습니다.

---

<picture>
    <source srcset="./.github/logo-dark.png" media="(prefers-color-scheme: light)">
    <source srcset="./.github/logo-white.png" media="(prefers-color-scheme: dark)">
    <img src="./.github/logo-dark.png" alt="logo">
</picture>

<p align="center">
Useful tools for developer and people working in IT. <a href="https://it-tools.tech">Try it!</a>
</p>

## Functionalities and roadmap

Please check the [issues](https://github.com/CorentinTh/it-tools/issues) to see if some feature listed to be implemented.

You have an idea of a tool? Submit a [feature request](https://github.com/CorentinTh/it-tools/issues/new/choose)!

## Self host

Self host solutions for your homelab

**From docker hub:**

```sh
docker run -d --name it-tools --restart unless-stopped -p 8080:80 corentinth/it-tools:latest
```

**From github packages:**

```sh
docker run -d --name it-tools --restart unless-stopped -p 8080:80 ghcr.io/corentinth/it-tools:latest
```

**Other solutions:**

- [Cloudron](https://www.cloudron.io/store/tech.ittools.cloudron.html)
- [Tipi](https://www.runtipi.io/docs/apps-available)
- [Unraid](https://unraid.net/community/apps?q=it-tools)

## Contribute

### Recommended IDE Setup

[VSCode](https://code.visualstudio.com/) with the following extensions:

- [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur)
- [TypeScript Vue Plugin (Volar)](https://marketplace.visualstudio.com/items?itemName=Vue.vscode-typescript-vue-plugin).
- [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint)
- [i18n Ally](https://marketplace.visualstudio.com/items?itemName=lokalise.i18n-ally)

with the following settings:

```json
{
  "editor.formatOnSave": false,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  },
  "i18n-ally.localesPaths": ["locales", "src/tools/*/locales"],
  "i18n-ally.keystyle": "nested"
}
```

### Type Support for `.vue` Imports in TS

TypeScript cannot handle type information for `.vue` imports by default, so we replace the `tsc` CLI with `vue-tsc` for type checking. In editors, we need [TypeScript Vue Plugin (Volar)](https://marketplace.visualstudio.com/items?itemName=Vue.vscode-typescript-vue-plugin) to make the TypeScript language service aware of `.vue` types.

If the standalone TypeScript plugin doesn't feel fast enough to you, Volar has also implemented a [Take Over Mode](https://github.com/johnsoncodehk/volar/discussions/471#discussioncomment-1361669) that is more performant. You can enable it by the following steps:

1. Disable the built-in TypeScript Extension
   1. Run `Extensions: Show Built-in Extensions` from VSCode's command palette
   2. Find `TypeScript and JavaScript Language Features`, right click and select `Disable (Workspace)`
2. Reload the VSCode window by running `Developer: Reload Window` from the command palette.

### Project Setup

```sh
pnpm install
```

### Compile and Hot-Reload for Development

```sh
pnpm dev
```

### Type-Check, Compile and Minify for Production

```sh
pnpm build
```

### Run Unit Tests with [Vitest](https://vitest.dev/)

```sh
pnpm test
```

### Lint with [ESLint](https://eslint.org/)

```sh
pnpm lint
```

### Create a new tool

To create a new tool, there is a script that generate the boilerplate of the new tool, simply run:

```sh
pnpm run script:create:tool my-tool-name
```

It will create a directory in `src/tools` with the correct files, and a the import in `src/tools/index.ts`. You will just need to add the imported tool in the proper category and develop the tool.

## Contributors

Big thanks to all the people who have already contributed!

[![contributors](https://contrib.rocks/image?repo=corentinth/it-tools&refresh=1)](https://github.com/corentinth/it-tools/graphs/contributors)

## Credits

Coded with ❤️ by [Corentin Thomasset](https://corentin.tech?utm_source=it-tools&utm_medium=readme).

This project is continuously deployed using [vercel.com](https://vercel.com).

Contributor graph is generated using [contrib.rocks](https://contrib.rocks/preview?repo=corentinth/it-tools).

<a href="https://www.producthunt.com/posts/it-tools?utm_source=badge-featured&utm_medium=badge&utm_souce=badge-it&#0045;tools" target="_blank"><img src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=345793&theme=light" alt="IT&#0032;Tools - Collection&#0032;of&#0032;handy&#0032;online&#0032;tools&#0032;for&#0032;devs&#0044;&#0032;with&#0032;great&#0032;UX | Product Hunt" style="width: 250px; height: 54px;" width="250" height="54" /></a>
<a href="https://www.producthunt.com/posts/it-tools?utm_source=badge-top-post-badge&utm_medium=badge&utm_souce=badge-it&#0045;tools" target="_blank"><img src="https://api.producthunt.com/widgets/embed-image/v1/top-post-badge.svg?post_id=345793&theme=light&period=daily" alt="IT&#0032;Tools - Collection&#0032;of&#0032;handy&#0032;online&#0032;tools&#0032;for&#0032;devs&#0044;&#0032;with&#0032;great&#0032;UX | Product Hunt" style="width: 250px; height: 54px;" width="250" height="54" /></a>

## License

This project is under the [GNU GPLv3](LICENSE).
