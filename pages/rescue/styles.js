// 칸의 모양(styles.xml). 끊겼으면 읽을 수 있는 데까지 쓰고, 칸들이 쓰는 번호만큼 보통 모양으로 채운다
import { HEAD, MAIN } from './package.js';
import { count, each, first, flaw, inner } from './xml.js';

const MOST = 60000; // 엑셀 파일 하나가 가질 수 있는 모양의 수는 이보다 조금 많다
const PLAIN = {
  fonts: ['font', '<font><sz val="11"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>'],
  fills: ['fill', '<fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'],
  borders: ['border', '<border><left/><right/><top/><bottom/><diagonal/></border>'],
  cellStyleXfs: ['xf', '<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>'],
};
const NORMAL = '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>';
const group = (name, one, inside) => `<${name} count="${count(inside, one)}">${inside}</${name}>`;
const plain = () => Object.entries(PLAIN).map(([name, [one, inside]]) => group(name, one, inside));
const xf = id => `<xf numFmtId="${id}" fontId="0" fillId="0" borderId="0" xfId="0"${id === '0' ? '' : ' applyNumberFormat="1"'}/>`;

// 없는 글꼴이나 바탕을 가리키는 모양과 따옴표가 맞지 않는 숫자 꼴. 엑셀은 이런 파일의 모양을 모두 지운다
const badCode = code => (code.replace(/&quot;/g, '"').replace(/\\./g, '').match(/"/g) ?? []).length % 2 > 0;
function tame(xml) {
  const many = Object.fromEntries([['fontId', 'fonts'], ['fillId', 'fills'], ['borderId', 'borders']].map(([id, name]) => [id, count(first(xml, name), PLAIN[name][0])]));
  const xfs = text => text.replace(/\s(fontId|fillId|borderId)="(\d+)"/g, (all, id, n) => Number(n) < Math.max(1, many[id]) ? all : ` ${id}="0"`);
  return xml.replace(/<(cellXfs|cellStyleXfs)(?=[\s>])[\s\S]*?<\/\1>/g, xfs)
    .replace(/(<numFmt\s[^<>]*?\sformatCode=)"([^"]*)"/g, (all, head, code) => badCode(code) ? `${head}"General"` : all);
}

// need: 칸들이 쓰는 모양의 가장 큰 번호, looks: 조건부 서식이 쓰는 모양의 가장 큰 번호, bare: 숫자를 어떻게 보일지만 남길지
// { xml, have: 모양의 수, lost: 모양을 잃었는지 }
export function mendStyles(part, need, looks, bare) {
  const xml = tame(part?.xml ?? '');
  const old = name => first(xml, name);
  const cells = old('cellXfs');
  const have = count(cells, 'xf');
  const pad = Math.max(0, Math.min(need, MOST) + 1 - have);
  if (bare) {
    const list = each(cells, 'xf').map(x => /\snumFmtId="(\d+)"/.exec(x)?.[1] ?? '0');
    const all = [...list, ...Array(Math.max(pad, list.length ? 0 : 1)).fill('0')].map(xf).join('');
    return { xml: `${HEAD}<styleSheet xmlns="${MAIN}">${old('numFmts')}${plain().join('')}${group('cellXfs', 'xf', all)}${NORMAL}</styleSheet>`, have: count(all, 'xf'), lost: !have };
  }
  if (part?.good && have && !pad && count(old('dxfs'), 'dxf') > looks) {
    return { xml, have, lost: false };
  }
  // 칸의 모양을 적은 데까지 온전하면 그것을 쓰고, 아니면 모두 보통 모양으로 한다
  const sound = have > 0 && Object.keys(PLAIN).every(name => old(name));
  const marks = inner(old('dxfs'));
  const dxfs = `${marks}${'<dxf/>'.repeat(Math.max(0, looks + 1 - count(marks, 'dxf')))}`;
  const xfs = `${sound ? inner(cells) : ''}${xf('0').repeat(sound ? pad : Math.min(need, MOST) + 1)}`;
  const root = /<styleSheet(?=[\s>])[^<>]*>/.exec(xml)?.[0] ?? '';
  return {
    xml: [
      HEAD,
      root && !flaw(`${root}</styleSheet>`) ? root : `<styleSheet xmlns="${MAIN}">`,
      old('numFmts'),
      ...(sound ? Object.keys(PLAIN).map(old) : plain()),
      group('cellXfs', 'xf', xfs),
      (sound && old('cellStyles')) || NORMAL,
      dxfs && group('dxfs', 'dxf', dxfs),
      sound ? old('tableStyles') + old('colors') : '',
      '</styleSheet>',
    ].join(''),
    have: count(xfs, 'xf'),
    lost: !sound,
  };
}
