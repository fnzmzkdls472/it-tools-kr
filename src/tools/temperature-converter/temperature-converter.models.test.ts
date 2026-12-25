import { describe, expect, it } from 'vitest';
import { convertCelsiusToKelvin, convertFahrenheitToKelvin, convertKelvinToCelsius, convertKelvinToFahrenheit, tidyDegree } from './temperature-converter.models';

const toF = (celsius: number) => tidyDegree(convertKelvinToFahrenheit(convertCelsiusToKelvin(celsius)));
const toC = (fahrenheit: number) => tidyDegree(convertKelvinToCelsius(convertFahrenheitToKelvin(fahrenheit)));

describe('온도 변환기', () => {
  it('딱 떨어지는 온도가 부스러기 없이 나온다', () => {
    expect([25, 0, 100, 36.5, 38, 5, -18].map(toF)).toEqual([77, 32, 212, 97.7, 100.4, 41, -0.4]);
    expect([77, 32, 212].map(toC)).toEqual([25, 0, 100]);
  });

  it('쪽에 적어 둔 오븐 온도표가 맞다', () => {
    expect([300, 325, 350, 375, 400, 425, 450].map(degree => Math.round(toC(degree)))).toEqual([149, 163, 177, 191, 204, 218, 232]);
  });
});
