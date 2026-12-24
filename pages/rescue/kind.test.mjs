// @vitest-environment node
// 안 열리는 파일이 무엇인지 가리고, 무엇을 하면 되는지 맞게 말하는지 본다
import { describe, expect, it } from 'vitest';
import { join } from '../mask/try.mjs';
import { kindOf } from './kind.js';
import { edit, rescue, whole } from './try.mjs';
import { refusal } from './words.js';

const utf8 = text => new TextEncoder().encode(text);
const bytes = (...some) => join([Uint8Array.from(some), new Uint8Array(600)]);
const wide = text => Uint8Array.from(Array.from(text).flatMap(x => [x.charCodeAt(0), 0]));
const ole = (...names) => join([Uint8Array.of(0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1), new Uint8Array(2000), ...names.flatMap(x => [wide(x), new Uint8Array(40)])]);
async function told(some, name) {
  const { info } = await rescue(some, name);
  return info.is === 'shut' ? refusal(info) : info;
}
const FILE = whole({ 장부: { rows: [['가', 1], ['나', 2]] } });

describe('무슨 파일인지', () => {
  it('이름이 아니라 담긴 것을 본다', () => {
    const png = bytes(0x89, 0x50, 0x4E, 0x47);
    const all = {
      'empty ': new Uint8Array(0),
      'zeros ': new Uint8Array(5000),
      'zip ': FILE,
      'xls xls': ole('Root Entry', 'Workbook'),
      'password xlsx': ole('Root Entry', 'EncryptionInfo', 'EncryptedPackage'),
      'doc doc': ole('Root Entry', 'WordDocument'),
      'hwp hwp': ole('Root Entry', '\u0005HwpSummaryInformation'),
      'mail msg': ole('Root Entry', '__properties_version1.0'),
      'pdf pdf': utf8('%PDF-1.7\n%âã'),
      'picture png': png,
      'picture jpg': bytes(0xFF, 0xD8, 0xFF, 0xE0),
      'packed rar': join([utf8('Rar!'), new Uint8Array(50)]),
      'program exe': join([utf8('MZ'), new Uint8Array(2000)]),
      'html html': utf8('<html><body><table><tr><td>1</td></tr></table></body></html>'),
      'xml xls': utf8('<?xml version="1.0"?>\n<?mso-application progid="Excel.Sheet"?>\n<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"/>'),
      'mht mht': utf8('MIME-Version: 1.0\nContent-Type: multipart/related; boundary="x"\n\n'),
      'json csv': utf8('{"code":401,"message":"로그인이 필요합니다"}'),
      'text csv': utf8('이름,번호\n가,1\n'),
      'drm ': join([utf8('  SCDSA004'), Uint8Array.from({ length: 5000 }, (_, i) => i * 7 % 251)]),
      'scrambled ': Uint8Array.from({ length: 40000 }, (_, i) => (i * 7919 + (i >> 3) * 104729 + (i >> 8) * 31) % 256),
    };
    for (const [answer, some] of Object.entries(all)) {
      const { is, ext = '' } = kindOf(some, '장부.xlsx');
      expect(`${is} ${ext}`, answer).toBe(answer);
    }
    expect(kindOf(new Uint8Array(165), '~$장부.xlsx').is).toBe('owner');
  });

  it('앞부분만 사라진 엑셀은 엑셀로 본다', () => {
    expect(kindOf(FILE.subarray(3), '장부.xlsx').is).toBe('zip');
  });
});

describe('무어라고 말하는지', () => {
  it('엑셀이 아니면 맞는 이름을 알려 준다', async () => {
    expect(await told(utf8('%PDF-1.7\n'), '견적서.xlsx')).toMatchObject({ title: '엑셀 파일이 아니라 PDF 문서입니다', text: ['깨진 것이 아니라 이름이 잘못되었습니다. 이름 끝을 .pdf 로 고치면 열립니다.'] });
    expect((await rescue(utf8('%PDF-1.7\n'), '견적서.xlsx')).info.right).toBe('pdf');
    expect(await told(ole('Workbook'), '장부.xlsx')).toMatchObject({ title: '이름만 고치면 됩니다' });
    expect(await told(ole('Workbook'), '장부.xls')).toMatchObject({ title: '옛 엑셀 파일(.xls)입니다', text: [expect.any(String), expect.stringContaining('‘열기 및 복구’')] });
    const word = await edit(FILE, { 'xl/workbook.xml': () => '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"/>', '[Content_Types].xml': xml => xml.replace(/\/xl\/workbook\.xml/g, '/word/document.xml').replace(/spreadsheetml\.sheet\.main/g, 'wordprocessingml.document.main') });
    expect((await rescue(word, '장부.xlsx')).info.is).toBeTruthy(); // 무엇이든 멈추지 않는다
  });

  it('깨진 것이 아니면 그렇다고 한다', async () => {
    expect((await told(ole('EncryptedPackage'), '장부.xlsx')).text[0]).toMatch(/^깨진 것이 아닙니다\./);
    expect((await rescue(ole('EncryptedPackage'), '장부.xlsx')).info.right).toBe('');
    expect((await told(join([utf8('  FASOO DRM'), new Uint8Array(900)]), '장부.xlsx')).title).toBe('문서 보안이 걸린 파일입니다');
    expect((await told(new Uint8Array(165), '~$장부.xlsx')).title).toBe('내용이 없는 파일입니다');
  });

  it('되살릴 것이 없으면 없다고 한다', async () => {
    expect((await told(new Uint8Array(0), '장부.xlsx')).title).toBe('파일이 비어 있습니다');
    const zeros = await told(new Uint8Array(48231), '장부.xlsx');
    expect(zeros.title).toBe('크기만 있고 속은 비어 있습니다');
    expect(zeros.text[0]).toContain('47KB가 처음부터 끝까지 0으로');
  });

  it('로그인 화면이나 오류 글이 저장된 것을 알아보고, 무슨 화면인지 보여 준다', async () => {
    const page = await told(utf8('<!DOCTYPE html><html><head><title>관리자 로그인</title><style>p{}</style></head><body><p>다시 로그인해 주세요.</p><script>var a = "<p>안 보임</p>";</script></body></html>'), '주문내역.xls');
    expect(page).toEqual({ title: '엑셀이 아니라 웹 화면이 저장되었습니다', text: ['‘관리자 로그인’이라는 화면입니다.', expect.stringContaining('다시 로그인해서 받아 주세요')], more: '다시 로그인해 주세요.' });
    expect(await told(utf8('{"code":401,"message":"로그인이 필요합니다"}'), '주문내역.xlsx')).toMatchObject({ title: '엑셀이 아니라 오류 글이 저장되었습니다', more: '{"code":401,"message":"로그인이 필요합니다"}' });
    expect((await told(utf8('\r\n\r\n'), '주문내역.csv')).title).toBe('글자가 하나도 없는 파일입니다');
  });

  it('압축 파일이면 안에 든 것을 알려 준다', async () => {
    const { pack } = await import('../mask/pack.js');
    const zip = join(await pack(new Map([['a.txt', { name: '1월 매출.xlsx' }], ['b.txt', { name: '읽어 주세요.txt' }]]), new Map([['a.txt', '가'], ['b.txt', '나']])));
    const now = await told(zip, '자료.xlsx');
    expect(now.title).toBe('압축 파일입니다');
    expect(now.text).toEqual(['안에 이런 파일이 들어 있습니다: 1월 매출.xlsx, 읽어 주세요.txt', '이름 끝을 .zip 으로 고치고 압축을 푼 다음, 그 안의 엑셀 파일을 골라 주세요.']);
  });

  it('내려받다 만 파일을 이름으로 안다', async () => {
    expect((await rescue(FILE, '장부.xlsx.crdownload')).info.half).toBe(true);
    expect((await rescue(FILE, '확인되지 않음 482915.crdownload')).info.half).toBe(true);
    expect((await rescue(FILE, '장부.xlsx')).info.half).toBe(false);
  });
});
