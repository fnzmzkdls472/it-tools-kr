// 처음 온 사람에게 보여 줄 예시 셋. 이름과 번호, 금액은 모두 지어낸 것이고, 사진은 그린 것이다
const PHOTO = (w, h, body) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}`;
const RING = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#d8261c" stroke-width="7"/>`;

// 소매에 얼룩이 있는 코트
const coat = PHOTO(800, 480, `<rect width="800" height="480" fill="#d9d4cb"/><path d="M0 390h800v90H0z" fill="#c9c2b6"/>
<path d="M250 20c-30 10-60 30-70 60L90 420c-4 14 4 24 18 28l70 18c12 3 22-3 26-15l62-190 4 219h310l4-219 62 190c4 12 14 18 26 15l70-18c14-4 22-14 18-28L670 80c-10-30-40-50-70-60L500 0H350z" fill="#a9825a"/>
<path d="M350 0l75 130L500 0l40 8-70 200-45-60-45 60L310 8z" fill="#8d6a46"/><path d="M425 150v330" stroke="#7c5c3c" stroke-width="4"/>
<g fill="#3f2f20"><circle cx="455" cy="230" r="11"/><circle cx="455" cy="310" r="11"/><circle cx="455" cy="390" r="11"/></g>
<path d="M300 330h80v14h-80zM500 330h80v14h-80z" fill="#8d6a46"/><path d="M268 255l-4 90M582 255l4 90" stroke="#8d6a46" stroke-width="4"/>
<path d="M640 300c12-14 40-12 46 4s-4 34-22 36-36-26-24-40z" fill="#5d3b20" opacity=".85"/><circle cx="694" cy="352" r="7" fill="#5d3b20" opacity=".7"/>${RING(664, 322, 62)}`);
// 무릎이 해진 청바지
const jeans = PHOTO(800, 480, `<rect width="800" height="480" fill="#e6e1d8"/><path d="M250 0h300l60 480H440L400 150l-40 330H190z" fill="#3f5f8f"/><path d="M250 0h300l4 34H246z" fill="#2f4a73"/>
<path d="M400 34v110M262 34c4 50-20 74-30 78M538 34c-4 50 20 74 30 78" fill="none" stroke="#c98a3c" stroke-width="4" stroke-dasharray="10 6"/><path d="M196 440h160M444 440h160" stroke="#c98a3c" stroke-width="4" stroke-dasharray="10 6"/>
<path d="M250 270c20-14 60-12 74 2s2 34-20 36-74-24-54-38z" fill="#dfe6ee"/><path d="M254 280h66M250 290h70M258 300h52" stroke="#8fa6c4" stroke-width="3"/>${RING(287, 288, 62)}`);
// 화면에 금이 간 노트북
const laptop = PHOTO(800, 480, `<rect width="800" height="480" fill="#cfd6df"/><rect x="180" y="40" width="440" height="290" rx="14" fill="#2a2f37"/><rect x="200" y="60" width="400" height="246" fill="#7fa7d9"/>
<path d="M200 250l130-90 90 70 70-50 110 90v36H200z" fill="#5c86bd"/><path d="M120 340h560l44 84c4 10-2 18-14 18H90c-12 0-18-8-14-18z" fill="#aab2bd"/><path d="M180 356h440l16 40H164z" fill="#5b626d"/><rect x="330" y="404" width="140" height="28" rx="4" fill="#959daa"/>
<path d="M540 60l-34 62 40 34-56 58 30 92M506 122l-60-16M546 156l54 20M490 214l-66 26" fill="none" stroke="#fff" stroke-width="4"/>${RING(518, 170, 84)}`);

function ticket(no, day, due, name, phone, item, more) {
  return {
    id: no,
    no,
    day,
    due,
    name,
    phone,
    items: item.map(([name, work, qty, price]) => ({ name, work, qty, price })),
    got: 0,
    clear: false,
    flaw: '',
    photos: [no],
    worth: '',
    memo: '',
    spot: '',
    sent: '',
    ready: '',
    told: '',
    warned: '',
    out: '',
    wrote: day,
    ...more,
  };
}
const shop = (trade, name, hours) => ({ name, phone: '031-000-0000', place: '', hours, trade, rules: null, foot: true });

export const examples = {
  wash: {
    shop: shop('wash', '보기세탁소', '평일 8시~20시, 일요일은 쉽니다'),
    ticket: ticket('128', '2027-01-11', '2027-01-15', '김민지', '010-0000-0001', [['코트', '드라이', 1, 18000], ['와이셔츠', '물세탁', 3, 2500]], { flaw: '코트 왼쪽 소매에 커피 얼룩. 지워지지 않을 수 있다고 알려 드림', worth: '코트 35만 원, 2025년 11월', got: 10000 }),
    photo: coat,
  },
  mend: {
    shop: shop('mend', '보기수선', '10시~19시, 토요일은 15시까지'),
    ticket: ticket('41', '2027-01-11', '2027-01-13', '박서준', '010-0000-0002', [['청바지', '기장 3cm 줄임', 1, 6000]], { flaw: '오른쪽 무릎이 해져 있음', memo: '밑단은 원래 모양대로', got: 6000 }),
    photo: jeans,
  },
  fix: {
    shop: shop('fix', '보기컴퓨터', '평일 10시~19시'),
    ticket: ticket('A-07', '2027-01-11', '', '이하늘', '010-0000-0004', [['노트북', '화면 교체', 1, null]], { flaw: '화면에 금이 감. 전원은 켜짐. 충전기도 함께 맡기심', memo: '15만 원이 넘으면 먼저 연락' }),
    photo: laptop,
  },
};
