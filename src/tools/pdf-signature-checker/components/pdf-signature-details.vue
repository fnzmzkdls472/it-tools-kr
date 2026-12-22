<script setup lang="ts">
import type { SignatureInfo } from '../pdf-signature-checker.types';

const props = defineProps<{ signature: SignatureInfo }>();
const { signature } = toRefs(props);

const tableHeaders = {
  validityPeriod: '유효 기간',
  issuedBy: '발급한 곳',
  issuedTo: '발급받은 곳',
  pemCertificate: 'PEM 인증서',
};

const certs = computed(() => signature.value.meta.certs.map((certificate, index) => ({
  ...certificate,
  validityPeriod: {
    notBefore: new Date(certificate.validityPeriod.notBefore).toLocaleString(),
    notAfter: new Date(certificate.validityPeriod.notAfter).toLocaleString(),
  },
  certificateName: `인증서 ${index + 1}`,
})),
);
</script>

<template>
  <div flex flex-col gap-2>
    <c-table :data="certs" :headers="tableHeaders">
      <template #validityPeriod="{ value }">
        <c-key-value-list
          :items="[{
            label: '시작',
            value: value.notBefore,
          }, {
            label: '끝',
            value: value.notAfter,
          }]"
        />
      </template>

      <template #issuedBy="{ value }">
        <c-key-value-list
          :items="[{
            label: '이름',
            value: value.commonName,
          }, {
            label: '기관',
            value: value.organizationName,
          }, {
            label: '나라',
            value: value.countryName,
          }, {
            label: '지역',
            value: value.localityName,
          }, {
            label: '부서',
            value: value.organizationalUnitName,
          }, {
            label: '시도',
            value: value.stateOrProvinceName,
          }]"
        />
      </template>

      <template #issuedTo="{ value }">
        <c-key-value-list
          :items="[{
            label: '이름',
            value: value.commonName,
          }, {
            label: '기관',
            value: value.organizationName,
          }, {
            label: '나라',
            value: value.countryName,
          }, {
            label: '지역',
            value: value.localityName,
          }, {
            label: '부서',
            value: value.organizationalUnitName,
          }, {
            label: '시도',
            value: value.stateOrProvinceName,
          }]"
        />
      </template>

      <template #pemCertificate="{ value }">
        <c-modal-value :value="value" label="View PEM cert">
          <template #value>
            <div break-all text-xs>
              {{ value }}
            </div>
          </template>
        </c-modal-value>
      </template>
    </c-table>
  </div>
</template>
