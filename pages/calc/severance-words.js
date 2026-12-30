// 퇴직금을 어떻게 계산했는지 적는 글. 퇴직금 계산기(severance.js)와 휴대폰 급여대장(phone/payroll/quit.js)이 함께 쓴다
import { full } from '../phone/core/day.js';
import { timeText } from '../wage/month.js';
import { won } from '../wage/words.js';
import { PLAIN } from './severance-calc.js';

export const dayText = n => `${n.toLocaleString('ko-KR')}일`;

// 하루치는 원 아래까지 적는다. 원으로 맞춰 적으면 곱해 본 금액이 퇴직금과 달라진다
export function exact(n) {
  const [whole, rest] = n.toFixed(2).split('.');
  return won(Number(whole)).replace('원', rest === '00' ? '원' : `.${rest}원`);
}

// who 는 severance() 에 넣은 것, r 은 나온 것
// hourly 는 상여금이나 식대가 한 시간 값에 들어갔을 때만 있는 식, base 는 쓴 하루치의 식이다
export function explain(who, r) {
  const own = who.way === 'month'
    ? `${won(who.wage)} ÷ ${r.month}시간`
    : who.packed ? `${won(who.wage)} × ${timeText(r.total)} ÷ ${timeText(r.total + r.one)}` : won(who.wage);
  const hourly = [
    own,
    who.fixed > 0 && `식대 ${won(who.fixed)} ÷ ${r.normal}시간`,
    who.bonus > 0 && !who.loose && `상여금 ${won(who.bonus)} ÷ 12달 ÷ ${r.normal}시간`,
  ].filter(Boolean);
  const usual = `${hourly.length > 1 ? exact(r.hour) : own} × ${timeText(r.one)}`;
  const average = `석 달 급여 ${exact(r.sum)} ÷ ${r.span}일`;
  return {
    many: dayText(r.days),
    counted: r.counted === r.days ? '' : dayText(r.counted), // 다닌 날과 퇴직금으로 세는 날이 다를 때만
    hourly: hourly.length > 1 ? hourly.join(' + ') : '',
    usual,
    average,
    base: r.byUsual ? usual : average,
    formula: `${exact(r.best)} × 30일 × ${dayText(r.counted)} ÷ 365일`,
  };
}

// 계산한 것을 한 줄씩 [이름, 값, 식이나 까닭]
export function linesOf(who, r) {
  const { many, counted, hourly, usual, average, formula } = explain(who, r);
  return [
    ['다닌 날', many, `${full(who.first)}부터 ${full(who.last)}까지`],
    counted && ['퇴직금으로 세는 날', counted],
    hourly && ['한 시간 통상임금', exact(r.hour), hourly],
    ['하루치 통상임금', exact(r.usual), usual],
    ['하루치 평균임금', exact(r.average), average],
    ['퇴직금', won(r.pay), formula],
  ].filter(Boolean);
}

// 직원에게 보낼 글. sent 는 이미 보냈을 때의 { at 날, won 세금을 떼기 전 금액, irp IRP 계좌로 보냈는지, tax 와 local 뗀 세금 }
export function letterOf(who, r, name = '', sent = null) {
  const { many, counted, base, formula } = explain(who, r);
  return [
    `${name ? `${name} 님 ` : ''}퇴직금 ${sent ? '계산과 보낸 금액' : '계산'}입니다.`,
    '',
    `다닌 날: ${full(who.first)}부터 ${full(who.last)}까지 ${many}`,
    counted !== '' && `퇴직금으로 세는 날: ${counted}`,
    `하루치: ${exact(r.best)} (${r.byUsual ? '통상임금' : '평균임금'}, ${base})`,
    `퇴직금: ${formula} = ${won(r.pay)}`,
    ...sent
      ? [
          sent.tax > 0 && `뗀 세금: 소득세 ${won(sent.tax)}, 지방소득세 ${won(sent.local)}`,
          `보낸 금액: ${won(sent.won - sent.tax - sent.local)}, ${full(sent.at)}에 ${sent.irp ? 'IRP 계좌로' : '통장으로'} 보냄`,
        ]
      : [
          `보내는 날: ${full(r.until)}까지`,
          '',
          r.pay > PLAIN
            ? '300만 원이 넘는 퇴직금은 IRP(개인형 퇴직연금) 계좌로 보내야 합니다. 은행이나 증권사에서 본인 이름으로 만들고 계좌번호를 알려 주세요. 55세가 지났으면 보통 통장으로도 보낼 수 있습니다.'
            : `퇴직금을 받을 통장의 계좌번호를 알려 주세요.${r.tax ? ` 세금 ${won(r.tax + r.local)}을 떼고 보냅니다. IRP(개인형 퇴직연금) 계좌로 받으면 떼지 않습니다.` : ''}`,
        ],
  ].filter(line => typeof line === 'string').join('\n');
}
