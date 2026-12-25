// 시험에 쓰는 급여대장을 지어낸다. 같은 번호를 넣으면 같은 대장이 나온다. 이름과 금액은 모두 지어낸 것이다
export function dice(seed) {
  let x = (seed * 2654435761) >>> 0 || 1;
  const next = () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 4294967296;
  };
  const int = (a, b) => a + Math.floor(next() * (b - a + 1));
  const pick = list => list[int(0, list.length - 1)];
  const chance = p => next() < p;
  const some = (list, a, b) => {
    const left = [...list];
    return Array.from({ length: Math.min(int(a, b), left.length) }, () => left.splice(int(0, left.length - 1), 1)[0]);
  };
  return { next, int, pick, chance, some };
}

const PEOPLE = ['김보기', '이하늘', '박구름', '최나무', '정바다', '강새봄', '조여름', '윤가을', '장겨울', '유채원', '오솔길', '서노을', '신단비', '권별님', '황들판', '안개꽃', '송아리', '류시내', '홍마루', '문고리', '손누리', '백설기', '허수아', '남궁보기', '심지어', '노다지', '하마음', '곽티슈', '배꽃님', '조약돌', '양달래', '한이슬', 'TRAN THI HANEUL', 'KIM BOGI'];
const FIRMS = ['별빛상사', '구름카페', '하늘유통', '보기산업', '나무목공방', '(주)보기정밀', '노을떡집', '바다횟집', '주식회사 들판'];
const EARN = [['기본급', '기 본 급', '월급', '기본급여', '급여', '*기본급'], ['식대', '식 대', '식대(비과세)', '중식대'], ['직책수당', '직무수당', '직책 수당'], ['연장수당', '연장근로수당', '시간외수당', '연장\n수당', '연장근로\n수당'], ['야간수당', '야간근로수당'], ['휴일수당', '휴일근로수당', '특근수당'], ['차량유지비', '자가운전보조금'], ['상여금', '상여', '성과급'], ['주휴수당'], ['연차수당', '미사용연차수당'], ['가족수당', '근속수당', '자격수당', '위험수당', '보육수당']];
const CUT = [['국민연금', '국민연금보험료', '국민\n연금', '연금'], ['건강보험', '건강보험료', '건강'], ['장기요양보험', '장기요양', '요양보험', '장기요양\n보험료'], ['고용보험', '고용보험료', '고용'], ['소득세', '갑근세', '근로소득세'], ['지방소득세', '주민세', '지방\n소득세'], ['가불금', '가불', '상조회비', '조합비', '대출상환']];
const NAMES = ['성명', '이름', '성 명', '사원명', '직원명', '성  명'];
const GROSS = ['지급합계', '지급계', '급여총액', '총지급액', '지급총액', '급여계', '지급액', '합계', '계', '과세+비과세 합계'].slice(0, 9);
const CUTS = ['공제합계', '공제계', '공제총액', '공제액', '총공제액', '합계', '계'];
const NET = ['실지급액', '차인지급액', '실수령액', '차감지급액', '실지급', '지급액', '세후금액', '차인\n지급액'];
const UNKNOWN = { earn: ['현장', '위생', '주차', '김장'], cut: ['신협', '우리사주', '모임'] };
const clean = x => x.replace(/^\*/, '').replace(/\s*\n\s*/g, '').replace(/([가-힣]) (?=[가-힣](?: |$))/g, '$1');

// { sheet, want: { month, payday, firm, people: [{ name, earn, cut, gross, cuts, net }] }, how }
export function ledger(seed, more = {}) {
  const { int, pick, chance, some } = dice(seed);
  const how = {
    shape: pick(['one', 'one', 'grouped', 'grouped', 'stacked', 'wide']),
    gross: chance(0.85),
    cuts: chance(0.8),
    net: chance(0.92),
    strange: chance(0.25),
    text: chance(0.2),
    holes: chance(0.25),
    gaps: chance(0.2),
    total: pick(['none', 'end', 'end', 'parts']),
    firm: chance(0.15),
    front: chance(0.12), // 실지급액이 앞에 있다
    ...more,
  };
  const names = some(PEOPLE, 2, 14);
  const team = ['홀', '주방', '배달'];
  const has = [some(EARN.slice(1), 1, 5), some(CUT, 1, 7)];
  const earn = [EARN[0], ...EARN.filter(x => has[0].includes(x))].map(pick);
  const cut = CUT.filter(x => has[1].includes(x)).map(pick);
  how.strange && how.gross && how.cuts && how.net && (chance(0.5) ? earn.splice(int(1, earn.length), 0, pick(UNKNOWN.earn)) : cut.splice(int(1, cut.length), 0, pick(UNKNOWN.cut)));
  const people = names.map((name, i) => {
    const pay = earn.map((x, k) => k && chance(0.35) ? 0 : k ? int(1, 60) * 5000 + (chance(0.3) ? int(1, 499) * 10 : 0) : int(80, 420) * 10000);
    const off = cut.map(() => chance(0.15) ? 0 : int(20, 1800) * 100 + int(0, 9) * 10);
    const [gross, cuts] = [pay, off].map(x => x.reduce((a, b) => a + b, 0));
    return { name, team: team[Math.floor(i * 3 / names.length)], pay, off, gross, cuts, net: gross - cuts, days: int(8, 23), rate: int(105, 180) * 100 };
  });
  const zero = pick(['', 0, '-']);
  const put = n => how.text ? n ? n.toLocaleString('ko-KR') : zero : n || zero;
  const grossName = pick(GROSS);
  const netName = pick(NET.filter(x => x !== grossName));
  const cutsName = pick(CUTS.filter(x => x !== grossName || how.shape === 'grouped'));
  // 칸: { text, group, of(사람) → 값, sum: 합계 줄의 값을 더하는지 }
  const who = [chance(0.4) && { text: pick(['번호', '순번', 'No']), of: (_, i) => i + 1 }, chance(0.4) && { text: pick(['사번', '사원번호']), of: (_, i) => 1001 + i }, chance(0.3) && { text: '부서', of: p => p.team }, { text: pick(NAMES), of: p => p.name, name: true }, chance(0.3) && { text: pick(['직급', '직책']), of: () => pick(['사원', '대리', '과장']) }, chance(0.2) && { text: '입사일', of: () => `20${int(15, 25)}-0${int(1, 9)}-1${int(0, 9)}` }].filter(Boolean);
  const work = [chance(0.3) && { text: pick(['근무일수', '근로일수', '출근일수']), of: p => p.days }, chance(0.2) && { text: pick(['시급', '통상시급']), of: p => p.rate }, chance(0.12) && { text: '연봉', of: p => p.pay[0] * 12 }].filter(Boolean);
  const [grossGroup, cutGroup] = [pick(['지급', '지급내역', '급여 및 수당']), pick(['공제', '공제내역', '공제 항목'])];
  const pays = [...earn.map((text, k) => ({ text, group: grossGroup, of: p => put(p.pay[k]), sum: true })), how.gross && { text: grossName, group: grossGroup, of: p => put(p.gross), sum: true }].filter(Boolean);
  const offs = [...cut.map((text, k) => ({ text, group: cutGroup, of: p => put(p.off[k]), sum: true })), how.cuts && { text: cutsName, group: cutGroup, of: p => put(p.cuts), sum: true }].filter(Boolean);
  const net = how.net ? [{ text: netName, of: p => put(p.net), sum: true }] : [];
  const firm = how.firm ? [{ text: '국민연금(회사)', of: p => put(p.off[0]), sum: true }, { text: '산재보험', of: () => put(12340), sum: true }] : [];
  const nameOf = pick(FIRMS);
  const day = `2026-12-${int(10, 31)}`;
  const title = pick([[[`${nameOf} 2026년 12월 급여대장`], [`지급일: ${day}`]], [['2026년 12월분 급여대장'], [`회사명 : ${nameOf}`, '', '', `지급일 : ${day}`]], [['급 여 대 장 (2026년 12월)'], [nameOf], ['지급일자', day]]]);
  const sumOf = (list, x) => list.reduce((n, p, i) => n + (Number(String(x.of(p, i)).replace(/,/g, '')) || 0), 0);
  const total = (text, list, columns) => columns.map(x => x.name ? text : x.sum ? put(sumOf(list, x)) : '');

  const [rows, merges] = [[...title, ...Array.from({ length: int(0, 2) }, () => [])], []];
  const line = [...who, ...how.front ? net : [], ...work, ...pays, ...offs, ...how.front ? [] : net, ...firm];
  if (how.shape === 'stacked') {
    // 한 사람이 두 줄: 윗줄은 지급, 아랫줄은 공제
    const [up, down] = [[...who.filter(x => x.name || x.text !== '입사일'), ...pays], [...offs, ...net]];
    const from = up.length - pays.length;
    const width = Math.max(pays.length, down.length);
    rows.push(up.map(x => x.text), [...Array.from({ length: from }, () => ''), ...down.map(x => x.text)]);
    const add = (first, second) => rows.push([...first, ...Array.from({ length: Math.max(0, from + width - first.length) }, () => '')], [...Array.from({ length: from }, () => ''), ...second]);
    people.forEach((p, i) => {
      add(up.map(x => x.of(p, i)), down.map(x => x.of(p, i)));
      how.gaps && chance(0.3) && rows.push([]);
    });
    how.total !== 'none' && add(total('합계', people, up), total('', people, down));
  }
  else if (how.shape === 'wide') {
    // 항목이 아래로, 사람이 옆으로
    const list = line.filter(x => x.text !== '번호' && x.text !== '순번' && x.text !== 'No');
    list.sort((a, b) => Number(Boolean(b.name)) - Number(Boolean(a.name)));
    list.forEach(x => rows.push([x.text, ...people.map((p, i) => x.of(p, i)), ...how.total !== 'none' ? [x.name ? '합계' : x.sum ? put(sumOf(people, x)) : ''] : []]));
  }
  else {
    const columns = how.holes ? line.flatMap(x => chance(0.12) ? [{ text: '', of: () => '', hole: true, group: x.group }, x] : [x]) : line;
    if (how.shape === 'grouped') {
      const top = columns.map((x, c) => x.group && columns[c - 1]?.group !== x.group ? x.group : x.group ? '' : x.text);
      const under = columns.map(x => x.group ? x.text : '');
      const r = rows.length;
      columns.forEach((x, c) => {
        if (!x.group) {
          !x.hole && merges.push([r, c, r + 1, c]);
        }
        else if (columns[c - 1]?.group !== x.group) {
          let end = c;
          while (columns[end + 1]?.group === x.group) {
            end += 1;
          }
          end > c && merges.push([r, c, r, end]);
        }
      });
      rows.push(top, under);
    }
    else {
      rows.push(columns.map(x => x.text));
    }
    const parts = how.total === 'parts' ? team.map(x => people.filter(p => p.team === x)) : [people];
    let n = 0;
    parts.filter(x => x.length).forEach((list, k) => {
      list.forEach((p) => {
        rows.push(columns.map(x => x.of(p, n)));
        n += 1;
        how.gaps && chance(0.3) && rows.push([]);
      });
      how.total === 'parts' && rows.push(total(`${list[0].team} ${k ? '소계' : '계'}`, list, columns));
    });
    how.total !== 'none' && rows.push(total(pick(['합계', '합 계', '총계', `계 (${people.length}명)`]), people, columns));
  }
  const wide = Math.max(...rows.map(x => x.length));
  const label = list => list.map(clean);
  return {
    how,
    sheet: { name: '12월', state: 'visible', hidden: [], merges, rows: rows.map(x => [...x, ...Array.from({ length: wide - x.length }, () => '')]) },
    want: {
      month: '2026-12',
      payday: day,
      firm: nameOf,
      people: people.map(p => ({ name: p.name, earn: label(earn).map((x, k) => [x, p.pay[k]]).filter(x => x[1]), cut: label(cut).map((x, k) => [x, p.off[k]]).filter(x => x[1]), gross: p.gross, cuts: p.cuts, net: p.net })),
    },
  };
}
