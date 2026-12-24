// @vitest-environment node
// 비밀번호가 걸린 파일을 아는 비밀번호로만 연다. 여기서 잠그는 코드는 엑셀이 잠그는 차례를 Node 의 암호로 따로 적은 것이다
import { Buffer } from 'node:buffer';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { openBook } from '../check/book.js';
import { isLocked, unlock } from './lock.js';
import { openOle } from './ole.js';
import { readXls } from './xls.js';

const sample = name => openOle(new Uint8Array(readFileSync(new URL(name, import.meta.url))));
const hash = (kind, ...parts) => parts.reduce((x, part) => x.update(part), createHash(kind)).digest();
const letters = text => Buffer.from(text, 'utf16le');
function number(n) {
  const out = Buffer.alloc(4);
  out.writeUInt32LE(n);
  return out;
}
function fit(bytes, size, fill) {
  const out = Buffer.alloc(size, fill);
  bytes.copy(out, 0, 0, size);
  return out;
}
function seal(way, key, iv, bytes) {
  const box = createCipheriv(way, key, iv).setAutoPadding(false);
  return Buffer.concat([box.update(fit(bytes, Math.ceil(bytes.length / 16) * 16, 0)), box.final()]);
}
const pack = (info, body) => new Map([['encryptioninfo', { read: () => new Uint8Array(info) }], ['encryptedpackage', { read: () => new Uint8Array(body) }]]);

// 엑셀 2010부터
function agile(text, password, { kind = 'sha512', bits = 256, count = 120, cipher = 'AES' } = {}) {
  const [salt, first, secret, asked] = [randomBytes(16), randomBytes(16), randomBytes(bits / 8), randomBytes(16)];
  let start = hash(kind, salt, letters(password));
  for (let i = 0; i < count; i++) {
    start = hash(kind, number(i), start);
  }
  const part = (mark, bytes) => seal(`aes-${bits}-cbc`, fit(hash(kind, start, Buffer.from(mark, 'hex')), bits / 8, 0x36), salt, bytes).toString('base64');
  const body = [];
  for (let at = 0; at < text.length; at += 4096) {
    body.push(seal(`aes-${bits}-cbc`, secret, fit(hash(kind, first, number(at / 4096)), 16, 0x36), text.subarray(at, at + 4096)));
  }
  const size = hash(kind, '').length;
  const common = `saltSize="16" blockSize="16" keyBits="${bits}" hashSize="${size}" cipherAlgorithm="${cipher}" cipherChaining="ChainingModeCBC" hashAlgorithm="${kind.toUpperCase()}"`;
  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><encryption xmlns="http://schemas.microsoft.com/office/2006/encryption" xmlns:p="http://schemas.microsoft.com/office/2006/keyEncryptor/password"><keyData ${common} saltValue="${first.toString('base64')}"/><dataIntegrity encryptedHmacKey="" encryptedHmacValue=""/><keyEncryptors><keyEncryptor uri="http://schemas.microsoft.com/office/2006/keyEncryptor/password"><p:encryptedKey spinCount="${count}" ${common} saltValue="${salt.toString('base64')}" encryptedVerifierHashInput="${part('fea7d2763b4b9e79', asked)}" encryptedVerifierHashValue="${part('d7aa0f6d3061344e', hash(kind, asked))}" encryptedKeyValue="${part('146e0be7abacd0d6', secret)}"/></keyEncryptor></keyEncryptors></encryption>`;
  return pack(Buffer.concat([Buffer.from([4, 0, 4, 0, 0x40, 0, 0, 0]), Buffer.from(xml)]), Buffer.concat([number(text.length), number(0), ...body]));
}

const TEXT = Buffer.from('주문번호,받는 분\n1001,홍길동\n'.repeat(400)); // 4096바이트보다 길다
function opened(files, password) {
  const got = unlock(files, password);
  return got && Buffer.from(got).equals(TEXT);
}

describe('비밀번호가 걸린 새 엑셀', () => {
  it('맞는 비밀번호로만 열린다', () => {
    const files = agile(TEXT, '1234');
    expect(isLocked(files)).toBe(true);
    expect(opened(files, '1234')).toBe(true);
    expect(['1235', '12345', '', undefined].map(x => unlock(files, x))).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('해시와 열쇠의 길이가 달라도 연다', () => {
    for (const kind of ['sha1', 'sha256', 'sha384', 'sha512']) {
      for (const bits of [128, 256]) {
        expect(opened(agile(TEXT, 'Ab#12', { kind, bits }), 'Ab#12'), `${kind} ${bits}`).toBe(true);
      }
    }
  });

  it('아이폰이 풀어 적은 한글과 앞뒤에 붙은 빈칸은 봐준다', () => {
    const files = agile(TEXT, '우리가게');
    expect(opened(files, '우리가게'.normalize('NFD'))).toBe(true);
    expect(opened(files, ' 우리가게 ')).toBe(true);
    expect(opened(agile(TEXT, ' 빈칸도 비밀번호 '), ' 빈칸도 비밀번호 ')).toBe(true);
  });

  it('읽기 전용으로 잠근 파일은 묻지 않고 연다', () => {
    expect(opened(agile(TEXT, 'VelvetSweatshop'))).toBe(true);
  });

  it('모르는 방식이면 비밀번호 탓을 하지 않는다', () => {
    expect(() => unlock(agile(TEXT, '1234', { cipher: 'DES' }), '1234')).toThrow('cipher');
    expect(() => unlock(pack(Buffer.from([9, 0, 9, 0, 0, 0, 0, 0]), TEXT), '1234')).toThrow('cipher');
  });

  it('본보기 주문 파일(비밀번호 1234)과 LibreOffice 로 잠근 파일을 연다', async () => {
    const smart = sample('../assets/files/orders-smart.xlsx');
    expect(isLocked(smart)).toBe(true);
    expect(unlock(smart, '0000')).toBeUndefined();
    expect((await openBook(unlock(smart, '1234'))).sheets.map(x => x.name)).toEqual(['발주발송관리']);

    const office = sample('samples/locked.xlsx'); // 엑셀 2007의 방식
    expect(unlock(office, '0000')).toBeUndefined();
    expect((await openBook(unlock(office, '1234'))).sheets.map(x => x.name)).toEqual(['주문', '숨긴 것']);
  });
});

describe('비밀번호가 걸린 옛 엑셀', () => {
  it('맞는 비밀번호로만 읽고, 걸지 않은 파일과 똑같이 읽는다', () => {
    const files = sample('samples/locked.xls');
    expect(isLocked(files)).toBe(false); // 겉은 그대로이고 시트를 적은 글만 뒤섞는다
    expect(() => readXls(files)).toThrow('password');
    expect(() => readXls(files, '4321')).toThrow('password');
    expect(readXls(files, '1234')).toEqual(readXls(sample('samples/plain.xls')));
  });
});
