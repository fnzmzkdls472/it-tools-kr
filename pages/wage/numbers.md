# 최저시급과 보험 요율을 바꿀 때

셈에 쓰는 값은 `pages/wage/numbers.js` 한 곳에 있습니다. 여기를 고치면 아래가 함께 바뀝니다.

- 알바 급여 계산기(`/calc/part-time-pay`), 휴대폰 급여대장(`/phone/payroll`), 퇴직금 계산기, 중도퇴사 연말정산 계산기
- 연봉 실수령액 계산기(`src/tools/korean-salary-calculator`)
- 급여 안내 글의 표와 금액(`pay.mjs` 를 거쳐서)

엑셀, 그림, 문장 속의 수는 저절로 바뀌지 않습니다. 아래 목록을 보고 고칩니다.

## 7월: 국민연금 상한과 하한

해마다 7월에 바뀌고, 새 값은 그해 1월이나 2월에 보건복지부 고시(국민연금 기준소득월액 하한액과 상한액)로 나옵니다.

1. `numbers.js` 의 `PENSION` 맨 아래에 한 줄을 더합니다. **있던 줄은 고치지 않습니다.** 급여대장은 지난달도 다시 셈하기 때문에, 있던 줄을 고치면 6월까지의 급여가 바뀝니다.

   ```js
   { from: '2027-07', least: 새 하한, most: 새 상한 }, // 보건복지부 고시 번호
   ```

   7월이 되기 전에 넣어도 됩니다. 6월까지의 달에는 앞의 값을 씁니다. 연봉 계산기는 6개월씩 나누어 셈하고, '아직 발표 전'이라는 말도 저절로 사라집니다. 다만 연봉 계산기의 월 실수령액은 그해 마지막 상한으로 나오므로, 넣은 날부터 새 상한으로 보입니다.
2. 시험 두 곳을 고칩니다. 새 값을 넣으면 여기가 틀렸다고 나옵니다.
   - `pages/wage/month.test.mjs`: `PENSION.at(-1).from`
   - `src/tools/korean-salary-calculator/korean-salary-calculator.service.test.ts`: 2027년 연봉 1억원의 국민연금과 월 실수령액
3. 엑셀 두 개의 '설정' 시트에서 하한(27줄)과 상한(28줄)의 '몇 월부터 바뀜'에 7, '바뀐 값'에 새 값을 적습니다. '1월부터' 칸은 그대로 둡니다.
   - 맛보기: `pages/assets/files/staff-pay-trial.xlsx`
   - 파는 급여 엑셀: 저장소에 없습니다. 고친 다음 `scripts/shelf-pack.mjs` 로 다시 넣습니다. 이미 사신 분은 자기 파일의 그 칸에 직접 적으면 됩니다.

글에는 국민연금 상한과 하한을 직접 적은 곳이 없습니다. 급여를 다루는 그림 61장에도 없습니다(2026년 12월 31일에 찾아봄).

## 1월: 최저시급, 요율, 건강보험 상한과 하한

1. `numbers.js` 의 `YEARS` 와 `HEALTH` 에 새해 한 줄씩을 더합니다. 있던 줄은 남깁니다.
2. `numbers.d.ts` 의 해(`2026 | 2027`)와, 연봉 계산기의 `SalaryYear`, `YEAR_RATES` 에 새해를 더합니다.
3. `pay.mjs` 의 `YEAR` 를 고칩니다. 안내 글의 표가 새해 금액으로 바뀝니다.
4. 쓸 수 있는 달을 늘립니다: `pages/calc/wage.js` 의 `LAST`, `pages/phone/payroll/range.js` 의 `LAST`. 공휴일(`pages/phone/core/holidays.js`)도 있어야 합니다.
5. 아래의 글, 그림, 엑셀을 고칩니다.

### 글 속에 직접 적힌 수

| 파일 | 적힌 것 |
| --- | --- |
| `pages/guide/january-2027-changes.mjs` | 두 해의 시급, 월급, 요율 전부와 12,840원, 80만 원. 2027년의 글이니 고치지 말고 새해 글을 새로 씁니다 |
| `pages/post/words.mjs` | 위와 같은 것(블로그에 올릴 글) |
| `pages/guide/part-time-monthly-pay.mjs` | 10,700원, 요율 네 가지, 사장님 몫 1.25%, 수습 9,630원, 80만 원 |
| `pages/guide/insurance-over-60.mjs` | 요율 네 가지, 사장님 몫 0.25%, 80만 원. 월급 230만 원의 금액은 저절로 바뀐다 |
| `pages/guide/weekly-holiday-pay.mjs` | 제목과 설명, 첫 문장, 엑셀 식 설명의 10,700원 |
| `pages/guide/holiday-pay-seollal.mjs` | 설명, 표 제목, 질문의 10,700원 |
| `pages/guide/under-five-employees.mjs` | 표 제목의 10,700원 |
| `pages/guide/how-to-write-payslips.mjs` | 맨 위 설명의 10,700원(화면에는 나오지 않음) |
| `pages/calc/wage.mjs` | 수습 9,630원 |
| `pages/calc/leave.mjs`, `pages/phone/payroll/person.js` | 칸에 흐리게 보이는 예시 10,700 |
| `pages/shelf.mjs` | 파는 엑셀의 '설정'에 든 값(`RATES`). 파는 파일과 함께 고칩니다 |
| `src/shop-links.json` | 주휴수당 글의 제목(10,700원). 글 제목을 바꾼 뒤 `scripts/shop-links.mjs` 로 다시 만듭니다 |
| `src/tools/korean-salary-calculator/korean-salary-calculator.vue` | '2027년 고용보험은 0.9%에서 1%로' |

### 그림 속의 수 (`pages/assets/img/`)

- 시급이나 요율이 적힌 것: `post-january-1.png`, `post-january-2.png`, `post-january-4.png`, `og-january-2027.png`, `feed-wage-age.png`, `og-wage-age.png`, `feed-wage-formula.png`, `feed-wage-included.png`, `feed-wage-month.png`, `feed-wage-seollal.png`, `feed-wage-week.png`, `og-wage-weekly.png`, `og-wage-seollal.png`, `feed-pay-4.png`, `paid-book.png`
- 그 시급과 요율로 셈한 금액이 나오는 것: `feed-wage-real.png`, `og-wage-month.png`, `og-part-time-pay.png`, `og-payroll-book.png`, `og-severance-pay.png`, `og-staff-pay.png`, `feed-pay-1.png`, `feed-pay-5.png`, `feed-pay-6.png`, `paid-slip.png`, `paid-send.png`, `paid-home.png`

`feed-*.png` 는 예약해 둔 글이 가져가니 이름을 바꾸거나 지우지 말고, 새 이름으로 만듭니다. 안내 글의 표 그림을 새로 만들었으면 `pay.mjs` 의 `DRAWN` 도 고칩니다.

### 엑셀

`staff-pay-trial.xlsx` 와 파는 급여 엑셀의 '설정' 시트 26~37줄(요율, 상한과 하한, 최저임금). 다른 엑셀과 PDF 양식에는 요율이 없습니다. `payroll-sample.xlsx` 의 보험료와 세금은 그해 요율로 셈해 적은 금액이라, 1월에 연도와 함께 새로 적고 그림(`payroll-1`~`3.png`)과 `files.mjs` 의 설명, `payslip/own.test.mjs` 도 고칩니다.

## 알아 둘 것

- 중도퇴사 연말정산 계산기는 월급 하나로 어림하지만, 국민연금은 마지막 달부터 거꾸로 세어 달마다 그달의 상한과 하한을 씁니다.
- 나이로 빠지는 보험(60세의 국민연금, 65세 넘어 새로 온 분의 고용보험)은 `rates.js` 의 `AGES` 에 있습니다. 나이가 바뀌면 거기와 `pages/guide/insurance-over-60.mjs` 를 고칩니다.
- 프리랜서 세율(3.3%, 2.2%)과 간이세액표(`tax-table.js`)는 여기에 없습니다.
