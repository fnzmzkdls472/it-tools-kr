// @vitest-environment node
// 하다가 마음을 바꾸거나 잘못 누르는 것: 달 바꾸기, 만든 뒤에 고치기, 다른 파일을 잘못 고르기, 붙여 넣기를 그만두기
import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { make } from '../check/make.mjs';
import { HEAD, LEDGER, PEOPLE, TITLE, after, before, book, line, load, plain, settle } from './stage.mjs';

beforeAll(before);
afterEach(after);

const LOCKED = new Uint8Array(readFileSync(new URL('../office/samples/locked.xls', import.meta.url))); // 비밀번호는 1234
const PICTURE = new Uint8Array([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1]);
const january = [['별빛상사 2027년 1월 급여대장', '', '', '지급일: 2027-01-31'], HEAD, line('김보기', 2900000, 80000), line('이하늘', 2600000, 0)];
const TWO = make({ '12월': { rows: [TITLE, HEAD, ...PEOPLE] }, '1월': { rows: january } });

describe('달과 회사 이름', () => {
  it('그 달의 시트가 따로 있으면 몇 월분을 바꿀 때 금액도 그 달의 것으로 바뀐다', async () => {
    const p = load();
    await p.pick('급여.xlsx', TWO);
    expect(p.title()).toBe('1월 급여대장에서 2명을 읽었습니다');
    expect(p.text()).toContain('어느 달 것으로 만들까요?');
    await p.type('month', '2026-12');
    expect(p.title()).toBe('12월 급여대장에서 3명을 읽었습니다');
    await p.show('김보기 님의 2026년 12월 임금명세서. 지급액 계 3,160,000원');
    expect(p.by('payday').value).toBe('2026-12-31');
    await p.type('month', '2026-11'); // 대장에 없는 달은 적는 달만 바뀐다고 알린다
    expect(p.title()).toBe('12월 급여대장에서 3명을 읽었습니다');
    expect(p.text()).toContain('대장에는 2026년 12월이라고 적혀 있습니다. 금액은 대장에 적힌 그대로입니다.');
  });
  it('전에 적은 회사 이름이 대장의 이름과 다르면 대장의 이름을 쓰고, 누르면 전에 적은 이름으로 바꾼다', async () => {
    const kept = JSON.stringify({ firm: '구름카페', kinds: {}, items: {} });
    const p = load({ kept });
    expect(p.said()).toContain('전에 적으신 회사 이름과 항목마다 고르신 것이 이 브라우저에 남아 있습니다.');
    await p.pick('급여.xlsx', LEDGER);
    expect(p.by('firm').value).toBe('별빛상사');
    expect(p.text()).toContain('전에는 ‘구름카페’라고 적으셨습니다.');
    await p.press('firmof');
    expect([p.by('firm').value, JSON.parse(p.kept()).firm, p.text().includes('전에는')]).toEqual(['구름카페', '구름카페', false]);
  });
  it('남긴 것은 파일을 넣기 전에도 지울 수 있다', async () => {
    const p = load({ kept: JSON.stringify({ firm: '구름카페', kinds: {}, items: {} }) });
    const forget = p.all('#said button').find(x => x.textContent === '남긴 것 지우기');
    forget.click();
    await settle();
    expect([p.kept(), p.said()]).toEqual([null, '지웠습니다.']);
    await p.pick('급여.xlsx', LEDGER);
    expect(p.by('firm').value).toBe('별빛상사');
  });
});

describe('한꺼번에 만든 뒤에 고친 것', () => {
  it('옛 파일은 치우고 다시 받게 한다. 만들기만 해서는 받은 것이 아니다', async () => {
    const p = load({ touch: true, share: true });
    await p.pick('급여.xlsx', LEDGER);
    await p.press('join');
    await p.until(() => p.text().includes('인쇄용(직원에게 보내지 마세요).pdf'));
    expect(p.text()).toContain('만들었습니다. 아래를 눌러 옮기거나 저장하세요.');
    expect([p.text().includes('(받음)'), p.all('.w-given').length]).toEqual([false, 0]);
    await p.press('who2'); // 한 분을 뺀다
    expect(p.text()).toContain('앞에서 만든 파일에는 고치기 전 것이 들어 있으니 다시 받아 주세요.');
    expect(p.all('.s-spot button')).toEqual([]);
    await p.press('join');
    await p.until(() => p.all('.s-spot button').some(x => x.textContent === '내 메일이나 컴퓨터로 옮기기'));
    p.all('.s-spot button')[0].click();
    await p.until(() => p.shared.length === 1);
    await settle();
    expect(p.shared[0].name).toBe('2026년 12월 임금명세서 2명 인쇄용(직원에게 보내지 마세요).pdf');
    expect(p.all('.w-given').map(x => x.textContent)).toEqual(['받음', '받음']);
    await p.press('two'); // 담는 법을 바꿔도 다시 만들어야 한다
    expect(p.text()).toContain('앞에서 만든 파일에는 고치기 전 것이 들어 있으니');
    await p.press('each');
    await p.until(() => p.text().includes('임금명세서 2명(직원에게 보내지 마세요).zip'));
    await p.press('two'); // 한 분에 파일 하나씩은 담는 법과 상관이 없다
    expect(p.text()).toContain('임금명세서 2명(직원에게 보내지 마세요).zip');
    await p.type('firm', '별빛상사 본점');
    expect(p.text()).not.toContain('명(직원에게 보내지 마세요).zip');
  }, 20000);
  it('만드는 가운데 고치면 멈춘다', async () => {
    const p = load({ touch: true });
    await p.pick('급여.xlsx', LEDGER);
    p.by('each').click();
    p.by('who2').click();
    await settle(50);
    expect(p.text()).toContain('바뀐 것이 있어서 만들던 것을 멈추었습니다.');
    await settle(300);
    expect([p.text().includes('보내지 마세요).zip'), p.saved.length]).toEqual([false, 0]);
  });
});

describe('보낸 분 표시', () => {
  it('보낸 뒤에 고치면 다시 보낼 분으로 돌아오고, 다 보내면 그렇다고 말한다', async () => {
    const p = load({ touch: true, share: true });
    await p.pick('급여.xlsx', book([TITLE, HEAD, line('김보기', 2800000, 0), line('이하늘', 2500000, 0), ['박구름', 2400000, 0, 200000, 2650000, 133000, 133000, 2517000]]));
    expect(p.text()).toContain('박구름: 대장의 숫자가 서로 맞지 않아서 빼 두었습니다.');
    const send = async (name) => {
      const n = p.shared.length;
      await p.show(`${name} 님의`);
      await p.press('send');
      await p.until(() => p.shared.length > n);
      await settle();
    };
    await send('김보기');
    expect(plain(p.by('next').textContent)).toBe('다음: 이하늘 님');
    await p.type('firm', '별빛상사 본점');
    expect(p.text()).toContain('김보기 (고친 뒤 아직 안 보냄)');
    expect(p.by('next')).toBeUndefined(); // 이분의 것부터 다시 보낸다
    await send('김보기');
    await p.press('next');
    await send('이하늘');
    expect(p.by('next')).toBeUndefined();
    expect(p.text()).toContain('2명 것을 모두 보내거나 받으셨습니다. 아직 만들지 못한 분: 박구름');
    await p.press('tooff');
    await p.show('박구름 님의');
    expect(p.text()).toContain('지급 항목을 더하면 2,600,000원인데 대장의 지급액 계는 2,650,000원입니다.');
  });
  it('이름이 같은 분들에게 같은 말을 적으면 다르게 적어 달라고 한다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, HEAD, line('송아리', 2800000, 0), line('송아리', 1200000, 0)]));
    await p.type('mark0', '주말');
    expect(p.text()).not.toContain('구별할 말이 서로 같습니다');
    await p.type('mark1', '주말');
    expect(p.text()).toContain('구별할 말이 서로 같습니다. 분마다 다르게 적어 주세요.');
    await p.type('mark1', '평일');
    expect(p.text()).not.toContain('구별할 말이 서로 같습니다');
  });
  it('이름과 사번이 모두 같은 두 줄도 구별할 말을 적으면 만든다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, ['사번', ...HEAD], ['A101', ...line('송아리', 2800000, 0)], ['A101', ...line('송아리', 1200000, 0)], ['A102', ...PEOPLE[2]]]));
    expect(p.text()).toContain('만들 분 1명');
    await p.type('mark0', '주방');
    await p.type('mark1', '홀');
    expect(p.text()).toContain('만들 분 3명');
  });
});

describe('잘못 고르거나 그만둘 때', () => {
  it('일하던 가운데 못 읽는 파일을 고르면 하던 것은 그대로 있고, 누른 자리에 까닭이 나온다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEDGER);
    await p.type('by|연장수당', '1.5');
    await p.type('연장수당|0|n', '8');
    await p.pick('대장사진.jpg', PICTURE);
    expect(p.said()).toContain('사진은 읽지 못합니다');
    expect([p.title(), p.by('연장수당|0|n').value]).toEqual(['12월 급여대장에서 3명을 읽었습니다', '8']);
    expect(plain(p.by('other').closest('li').textContent)).toContain('사진은 읽지 못합니다. 급여대장을 엑셀 파일로 넣어 주세요. 앞에서 읽은 것은 그대로 두었습니다.');
    await p.press('who1');
    expect(p.text()).not.toContain('사진은 읽지 못합니다');
  });
  it('다른 엑셀이나 비밀번호가 걸린 파일을 잘못 넣어도 하던 대장으로 돌아갈 수 있고, 적은 것이 그대로다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEDGER);
    await p.type('by|연장수당', '1.5');
    await p.type('연장수당|0|n', '8');
    await p.type('payday', '2027-01-08');
    await p.press('who2');
    const back = async () => {
      await p.press('back');
      expect([p.said(), p.title(), p.by('연장수당|0|n').value, p.by('payday').value, p.text().includes('만들 분 2명')]).toEqual(['하던 대장으로 돌아왔습니다.', '12월 급여대장에서 3명을 읽었습니다', '8', '2027-01-08', true]);
      await p.show('김보기 님의 2026년 12월');
    };
    await p.pick('거래명세서.xlsx', book([['거래명세서'], ['품목', '수량', '단가', '금액'], ['연필', 10, 500, 5000], ['공책', 4, 1500, 6000]]));
    expect([p.title(), plain(p.by('back').textContent)]).toEqual(['급여대장을 알아보지 못했습니다', '하던 대장으로 돌아가기']);
    await back();
    await p.pick('잠긴 것.xls', LOCKED);
    expect([p.title(), plain(p.by('back').textContent)]).toEqual(['비밀번호를 적어 주세요', '그만두고 하던 대장으로 돌아가기']);
    await back();
    await p.pick('잠긴 것.xls', LOCKED); // 풀어 보니 급여대장이 아니다
    p.by('word').value = '1234';
    p.document.querySelector('.s-lock button').click();
    await p.until(() => p.title() === '급여대장을 알아보지 못했습니다');
    await back();
  });
  it('처음 넣은 파일에 비밀번호가 걸려 있어도 그만둘 수 있다', async () => {
    const p = load();
    await p.pick('잠긴 것.xls', LOCKED);
    expect(plain(p.by('back').textContent)).toBe('그만두기');
    await p.press('back');
    expect([p.result.hidden, p.said(), p.document.activeElement.id]).toEqual([true, '', 'pick']);
  });
  it('보고 있던 시트를 다시 골라도 적은 것이 그대로다', async () => {
    const p = load();
    await p.pick('급여.xlsx', make({ '12월': { rows: [TITLE, HEAD, ...PEOPLE] }, '12월 (2)': { rows: [TITLE, HEAD, line('김보기', 2850000, 160000), ...PEOPLE.slice(1)] } }));
    await p.type('by|연장수당', '1.5');
    await p.type('연장수당|0|n', '8');
    await p.type('payday', '2027-01-08');
    const sums = p.text().match(/지급액 계.*?실지급액[\d,]+원/)[0];
    await p.press(p.keys().find(x => x.startsWith('rival'))); // 맨 앞의 것이 보고 있던 시트다
    await p.type('pack', p.by('pack').value);
    expect([p.text().includes('어느 것으로 만들까요?'), p.text().includes(sums), p.by('연장수당|0|n').value, p.by('payday').value]).toEqual([false, true, '8', '2027-01-08']);
  });
  it('칸의 뜻을 잘못 골라 대장을 읽지 못하게 되면 처음대로 되돌릴 수 있고, 다음에 넣는 대장은 그대로 읽는다', async () => {
    const p = load();
    const lessons = no => book([[`하늘학원 2026년 ${no}월 급여대장`], ['성명', '강사료', '소득세', '실지급액'], ['김보기', 1000000, 33000, 967000], ['이하늘', 800000, 26400, 773600]]);
    await p.pick('강사료.xlsx', lessons(11));
    await p.press('cols');
    await p.type('col|실지급액', 'sum.cut');
    expect([p.title(), p.text().includes('고르신 칸의 뜻대로 읽으면 급여대장이 되지 않습니다. 처음대로 되돌린 다음 다시 골라 주세요.')]).toEqual(['급여대장을 알아보지 못했습니다', true]);
    expect(JSON.parse(p.kept()).kinds).toEqual({});
    expect(plain(p.document.activeElement.textContent)).toBe('급여대장을 알아보지 못했습니다'); // 아래쪽에서 골랐으니 까닭이 적힌 위로 옮겨 간다
    await p.press('undo');
    expect(p.document.activeElement.dataset.key).toBe('cols');
    await p.show('김보기 님의 2026년 11월 임금명세서. 지급액 계 1,000,000원, 공제액 계 33,000원, 실지급액 967,000원');
    await p.type('col|실지급액', 'sum.cut');
    await p.pick('강사료 12월.xlsx', lessons(12));
    expect(p.title()).toBe('12월 급여대장에서 2명을 읽었습니다');
  });
  it('파일을 여러 개 놓으면 먼저 놓인 것을 읽고, 그렇다고 말한다', async () => {
    const p = load();
    const drop = new p.window.Event('drop', { bubbles: true, cancelable: true });
    const files = [['12월.xlsx', LEDGER], ['1월.xlsx', TWO]].map(([name, bytes]) => Object.assign(new Blob([bytes]), { name }));
    Object.defineProperty(drop, 'dataTransfer', { value: { types: ['Files'], files } });
    p.document.dispatchEvent(drop);
    await p.until(() => p.text().includes('12월 급여대장에서 3명을 읽었습니다'));
    expect([p.said(), p.text()].map(x => x.includes('파일은 한 번에 하나만 읽습니다. 먼저 놓인 파일을 읽었습니다.'))).toEqual([true, true]);
    await p.pick('급여.xlsx', LEDGER);
    expect(p.said() + p.text()).not.toContain('한 번에 하나만');
  });
  it('붙여 넣은 표를 고치다 그만두거나, 고친 것 없이 만들면 적은 것이 그대로다', async () => {
    const p = load();
    p.document.getElementById('paste').click();
    await settle();
    const quit = () => p.all('.w-paste button').find(x => x.textContent === '그만두기').click();
    quit();
    await settle();
    expect(p.result.hidden).toBe(true);
    p.document.getElementById('paste').click();
    await settle();
    p.document.querySelector('#result textarea').value = [HEAD, ...PEOPLE].map(x => x.join('\t')).join('\n');
    p.document.querySelector('.w-paste button').click();
    await p.until(() => p.title().includes('읽었습니다'));
    await p.type('payday', '2027-01-08');
    await p.press('who2');
    for (const leave of [quit, () => p.document.querySelector('.w-paste button').click()]) {
      await p.press('again');
      expect(p.document.querySelector('#result textarea').value).toContain('김보기');
      leave();
      await settle();
      expect([p.by('payday').value, p.text().includes('만들 분 2명')]).toEqual(['2027-01-08', true]);
    }
  });
  it('제목이 빈 칸의 이름은 다른 것을 눌러도 적던 대로 남고, 빈 채로 누르면 적어 달라고 한다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, ['성명', '기본급', '', '지급합계', '국민연금', '실지급액'], ['김보기', 2800000, 80000, 2880000, 133000, 2747000], ['이하늘', 2500000, 50000, 2550000, 118750, 2431250]]));
    const box = () => p.document.querySelector('.w-name input');
    p.document.querySelector('.w-name button').click();
    await settle();
    expect(p.text()).toContain('명세서에 적을 이름을 적어 주세요.');
    box().value = '위험수당';
    box().dispatchEvent(new p.window.Event('input', { bubbles: true }));
    await p.press('who1');
    expect(box().value).toBe('위험수당');
  });
  it('달라지는 항목을 끄면 계산방법을 적지 않는다고 알리고, 다르게 적기를 눌러도 되돌릴 수 있다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEDGER);
    expect(p.text()).toContain('파란 항목은 일한 날이나 시간에 따라 달라지는 것으로 골라 두었습니다.');
    await p.press('chip연장수당');
    expect(p.text()).toContain('꺼 두셔서 계산방법을 적지 않는 항목: 연장수당.');
    expect(p.text()).toContain('달라지는 항목이 있으면 누르세요.');
    await p.press('chip연장수당');
    expect(p.text()).not.toContain('꺼 두셔서');
  });
});

describe('다른 앱 안에서 연 화면', () => {
  const KAKAO = 'Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36;KAKAOTALK 2410500';
  it('파일을 넣기 전에 밖에서 열게 한다. 보낼 수 있는 앱이면 말하지 않는다', async () => {
    const p = load({ touch: true, agent: KAKAO });
    const drop = p.document.getElementById('drop');
    expect(plain(drop.textContent)).toContain('카카오톡 안에서 보고 계십니다. 여기서는 만든 파일을 보내거나 받을 수 없습니다. 먼저 카카오톡 밖에서 여세요.');
    expect(drop.querySelector('a.btn').href).toBe('kakaotalk://web/openExternal?url=https%3A%2F%2Ftoo-liz.com%2Fexcel%2Fpayslips');
    after();
    const able = load({ touch: true, agent: KAKAO, share: true });
    expect(plain(able.document.getElementById('drop').textContent)).not.toContain('안에서 보고 계십니다');
  });
});
