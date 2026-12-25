import { format, parser, typeOf } from 'mathjs';

export interface Line {
  asked: string
  answer: string // 보여 줄 답
  plain: string // 복사할 답 (쉼표 없이)
}

// 한국에서 적는 대로 적어도 계산되게 고친다: 1,250,000원 × 3 =
export function tidy(expression: string) {
  const text = expression
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .normalize('NFKC')
    .replace(/[×✕✖⨯]/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\s*(\d+(?:\.\d+)?)/g, 'sqrt($1)')
    .replace(/√/g, 'sqrt')
    .replace(/[₩\\]/g, '')
    .replace(/(\d)\s*(?:원|개|명|장)(?![가-힣])/g, '$1')
    .replace(/=\s*$/, '')
    .trim();
  // 3x4 는 3*4 로 읽는다. 0x1F 같은 열여섯 자리 수가 있으면 그대로 둔다
  const times = /\b0x/i.test(text) ? text : text.replace(/(\d)\s*x\s*(?=\d)/gi, '$1*');
  // max(1,250) 의 쉼표는 천 단위 쉼표가 아니라 두 수를 가르는 것이다
  return /[a-z]\w*\s*\(/i.test(times) ? times : times.replace(/\d{1,3}(?:,\d{3})+(?!\d)/g, all => all.replace(/,/g, ''));
}

const withCommas = (text: string) => /^-?\d+(?:\.\d+)?$/.test(text) ? text.replace(/^-?\d+/, all => all.replace(/\B(?=(\d{3})+$)/g, ',')) : text;

function plainOf(value: unknown) {
  // 0.1 + 0.2 가 0.30000000000000004 로 나오지 않게 뒷자리를 정리한다. 정수는 한 자리도 건드리지 않는다
  return Number.isSafeInteger(value) ? String(value) : format(value, { precision: 14, lowerExp: -7, upperExp: 15 });
}

export function solve(text: string): Line[] {
  const memory = parser();
  return text.split('\n').filter(line => line.trim()).map((asked) => {
    let value: unknown;
    try {
      value = memory.evaluate(tidy(asked));
    }
    catch {
      return { asked, answer: '', plain: '' };
    }
    if (value === undefined || value === null || ['function', 'Function'].includes(typeOf(value))) {
      return { asked, answer: '', plain: '' };
    }
    if (typeof value === 'number' && !Number.isFinite(value)) {
      return { asked, answer: Number.isNaN(value) ? '답이 정해지지 않는 식입니다' : '0으로 나눌 수 없습니다', plain: '' };
    }
    const plain = plainOf(value);
    return { asked, answer: withCommas(plain), plain };
  });
}
