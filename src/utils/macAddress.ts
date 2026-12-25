import type { Ref } from 'vue';
import { useValidation } from '@/composable/validation';

const macAddressValidationRules = [
  {
    message: 'MAC 주소가 아닙니다. 0~9와 A~F로 된 두 자리씩 여섯 묶음입니다.',
    validator: (value: string) => value.trim().match(/^([0-9A-Fa-f]{2}[:-]){2,5}([0-9A-Fa-f]{2})$/),
  },
];

function macAddressValidation(value: Ref) {
  return useValidation({
    source: value,
    rules: macAddressValidationRules,
  });
}

const partialMacAddressValidationRules = [
  {
    message: '0~9와 A~F를 두 자리씩 적으세요.',
    validator: (value: string) => value.trim().match(/^([0-9a-f]{2}[:\-. ]){0,5}([0-9a-f]{0,2})$/i),
  },
];

function usePartialMacAddressValidation(value: Ref) {
  return useValidation({
    source: value,
    rules: partialMacAddressValidationRules,
  });
}

export { macAddressValidation, macAddressValidationRules, usePartialMacAddressValidation, partialMacAddressValidationRules };
