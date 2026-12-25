<script setup lang="ts">
import {
  convertCelsiusToKelvin,
  convertDelisleToKelvin,
  convertFahrenheitToKelvin,
  convertKelvinToCelsius,
  convertKelvinToDelisle,
  convertKelvinToFahrenheit,
  convertKelvinToNewton,
  convertKelvinToRankine,
  convertKelvinToReaumur,
  convertKelvinToRomer,
  convertNewtonToKelvin,
  convertRankineToKelvin,
  convertReaumurToKelvin,
  convertRomerToKelvin,
  tidyDegree,
} from './temperature-converter.models';

interface Unit {
  title: string
  unit: string
  degree: number | null
  toKelvin: (v: number) => number
  fromKelvin: (v: number) => number
}

const same = (degree: number) => degree;

const units = reactive<Unit[]>([
  { title: '섭씨', unit: '°C', degree: 25, toKelvin: convertCelsiusToKelvin, fromKelvin: convertKelvinToCelsius },
  { title: '화씨', unit: '°F', degree: 0, toKelvin: convertFahrenheitToKelvin, fromKelvin: convertKelvinToFahrenheit },
  { title: '켈빈', unit: 'K', degree: 0, toKelvin: same, fromKelvin: same },
  { title: '랭킨', unit: '°R', degree: 0, toKelvin: convertRankineToKelvin, fromKelvin: convertKelvinToRankine },
  { title: '들릴', unit: '°De', degree: 0, toKelvin: convertDelisleToKelvin, fromKelvin: convertKelvinToDelisle },
  { title: '뉴턴', unit: '°N', degree: 0, toKelvin: convertNewtonToKelvin, fromKelvin: convertKelvinToNewton },
  { title: '레오뮈르', unit: '°Ré', degree: 0, toKelvin: convertReaumurToKelvin, fromKelvin: convertKelvinToReaumur },
  { title: '뢰머', unit: '°Rø', degree: 0, toKelvin: convertRomerToKelvin, fromKelvin: convertKelvinToRomer },
]);

function update(from: number) {
  const { degree, toKelvin } = units[from];
  units.forEach((unit, index) => {
    if (index !== from) {
      unit.degree = degree === null ? null : tidyDegree(unit.fromKelvin(toKelvin(degree)));
    }
  });
}

update(0);

const description = `
## 요리할 때 자주 보는 오븐 온도

외국 요리책의 오븐 온도는 화씨로 적힌 것이 많습니다.

| 화씨 | 섭씨 |
| --- | --- |
| 300°F | 149°C |
| 325°F | 163°C |
| 350°F | 177°C |
| 375°F | 191°C |
| 400°F | 204°C |
| 425°F | 218°C |
| 450°F | 232°C |

## 몸과 날씨, 냉장고

| 무엇 | 섭씨 | 화씨 |
| --- | --- | --- |
| 물이 어는 온도 | 0°C | 32°F |
| 물이 끓는 온도 | 100°C | 212°F |
| 체온이 36.5도일 때 | 36.5°C | 97.7°F |
| 체온이 38도일 때 | 38°C | 100.4°F |
| 냉장고를 5도에 맞출 때 | 5°C | 41°F |
| 냉동고를 영하 18도에 맞출 때 | -18°C | -0.4°F |

## 셈하는 법

- 화씨에서 섭씨로: 32를 빼고 5를 곱한 다음 9로 나눕니다. (77 - 32) × 5 ÷ 9 = 25
- 섭씨에서 화씨로: 9를 곱하고 5로 나눈 다음 32를 더합니다. 25 × 9 ÷ 5 + 32 = 77

냉장고와 냉동고의 온도를 날마다 적는다면 [점검표](/phone/checklist)로 휴대폰에서 적고 한 달 표를 PDF로 받을 수 있습니다.
`;
</script>

<template>
  <div>
    <n-input-group v-for="({ title, unit }, index) in units" :key="title" mb-3 w-full>
      <n-input-group-label style="width: 90px">
        {{ title }}
      </n-input-group-label>

      <n-input-number
        v-model:value="units[index].degree"
        style="flex: 1"
        :input-props="{ 'inputmode': 'text', 'aria-label': title }"
        @update:value="() => update(index)"
      />

      <n-input-group-label style="width: 50px">
        {{ unit }}
      </n-input-group-label>
    </n-input-group>

    <c-markdown :markdown="description" mt-8 />
  </div>
</template>
