// 두 쪽의 글이 도구의 화면과 맞는지 본다. 글에 적은 단추 이름이 화면에 없으면 따라 할 수 없다
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import risk from '../../guide/risk-assessment-for-small-business.mjs';
import { riskAssessment } from '../risk-assessment.mjs';
import { tbmLog } from '../tbm-log.mjs';
import { GRADES, MANY } from './model.js';

const plain = html => html.replaceAll('\u00A0', ' ').replaceAll('&#39;', '\'').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '');
const made = { script: '', css: '' };
const pages = { tbm: plain(tbmLog(made)), risk: plain(riskAssessment(made)) };
const tool = ['home', 'board', 'write', 'signs', 'out', 'risk', 'site', 'keep', 'parts'].map(name => readFileSync(`pages/phone/safety/${name}.js`, 'utf-8')).join('\n')
  + readFileSync('pages/phone/core/keep.js', 'utf-8');

describe('안전 서류 두 쪽의 글', () => {
  it.each([
    ['tbm', ['오늘 회의 시작하기', '회의 끝내고 서명받기', '서명 없이 끝내기', '한 달 모으기', '사업장 정보', '전에 쓰던 자료 불러오기', '적은 것 보관하기']],
    ['risk', ['A4로 보기', '줄일 대책', '지금 하는 조치', '사업장 정보', '전에 쓰던 자료 불러오기', '적은 것 보관하기']],
  ])('%s: 글에 나온 단추가 도구에 있다', (page, words) => {
    expect(words.filter(word => !pages[page].includes(word))).toEqual([]);
    expect(words.filter(word => !tool.includes(word))).toEqual([]);
  });

  it('사진 수와 상·중·하의 뜻이 도구와 같다', () => {
    expect(MANY.photos).toBe(4);
    expect(pages.tbm).toContain('현장 사진을 네 장까지');
    const table = plain(risk.blocks.find(({ h2 }) => h2.startsWith('상, 중, 하')).html);
    for (const [word, meaning] of Object.values(GRADES)) {
      expect(table).toContain(`${word}${meaning}`);
    }
  });

  it('법에 대해 지킬 수 없는 말을 하지 않는다', () => {
    for (const text of Object.values(pages)) {
      expect(text).not.toMatch(/법적 효력|과태료를 (?:막|피할 수|면)|대신 평가/);
    }
  });
});
