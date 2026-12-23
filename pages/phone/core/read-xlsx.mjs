// 시험할 때만 쓴다. 만든 엑셀 파일을 열어서 { 파일 이름: XML } 과 시트마다의 칸을 돌려준다. 묶음이 어긋났으면 멈춘다
import { Buffer } from 'node:buffer';
import { crc32 } from 'node:zlib';

export async function unzip(blob) {
  const b = Buffer.from(await blob.arrayBuffer());
  const end = b.length - 22;
  const [count, size, start] = [b.readUInt16LE(end + 10), b.readUInt32LE(end + 12), b.readUInt32LE(end + 16)];
  if (b.readUInt32LE(end) !== 0x06054B50 || start + size !== end) {
    throw new Error('맨 뒤의 표가 어긋났습니다');
  }
  const files = {};
  let at = start;
  for (let i = 0; i < count; i++) {
    const [crc, length, name, spot] = [b.readUInt32LE(at + 16), b.readUInt32LE(at + 24), b.readUInt16LE(at + 28), b.readUInt32LE(at + 42)];
    const title = b.toString('utf8', at + 46, at + 46 + name);
    const body = spot + 30 + b.readUInt16LE(spot + 26);
    const data = b.subarray(body, body + length);
    if (b.readUInt32LE(at) !== 0x02014B50 || b.readUInt32LE(spot) !== 0x04034B50 || b.toString('utf8', spot + 30, body) !== title || crc32(data) !== crc || b.readUInt32LE(spot + 14) !== crc) {
      throw new Error(`묶음이 어긋났습니다: ${title}`);
    }
    files[title] = data.toString('utf8');
    at += 46 + name;
  }
  return files;
}

function parse(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) {
    throw new Error(`XML 이 아닙니다: ${xml.slice(0, 200)}`);
  }
  return doc;
}
// [{ name, cells: { A1: 값 또는 { f: 식, v: 값 } }, doc }, …]. 모양 번호는 looks 에 있다
export async function sheets(blob) {
  const files = await unzip(blob);
  const docs = Object.fromEntries(Object.entries(files).map(([name, xml]) => [name, parse(xml)]));
  const words = [...docs['xl/sharedStrings.xml'].querySelectorAll('si')].map(el => el.textContent);
  const forms = Object.fromEntries([...docs['xl/styles.xml'].querySelectorAll('numFmt')].map(el => [el.getAttribute('numFmtId'), el.getAttribute('formatCode')]));
  const styles = [...docs['xl/styles.xml'].querySelectorAll('cellXfs xf')].map(el => forms[el.getAttribute('numFmtId')] ?? '');
  return [...docs['xl/workbook.xml'].querySelectorAll('sheet')].map((el, i) => {
    const doc = docs[`xl/worksheets/sheet${i + 1}.xml`];
    const [cells, nums] = [{}, {}];
    doc.querySelectorAll('c').forEach((c) => {
      const [f, v] = [c.querySelector('f'), c.querySelector('v')];
      if (v) {
        const value = c.getAttribute('t') === 's' ? words[Number(v.textContent)] : c.getAttribute('t') === 'str' ? v.textContent : Number(v.textContent);
        cells[c.getAttribute('r')] = f ? { f: f.textContent, v: value } : value;
        nums[c.getAttribute('r')] = styles[Number(c.getAttribute('s') ?? 0)];
      }
    });
    return { name: el.getAttribute('name'), cells, nums, doc };
  });
}
