import { describe, it, expect } from 'vitest';
import { needsRaster, wrapLines } from '../src/pdfText.js';

describe('needsRaster', () => {
  it('passes text the standard fonts encode', () => {
    expect(needsRaster('Don Ko — Ka “ki” €5 café')).toBe(false);
    expect(needsRaster('')).toBe(false);
    expect(needsRaster(undefined)).toBe(false);
  });

  it('flags characters outside WinAnsi', () => {
    expect(needsRaster('七三')).toBe(true);
    expect(needsRaster('Yatai ばやし')).toBe(true);
    expect(needsRaster('→')).toBe(true);
  });
});

describe('wrapLines', () => {
  const measure = (s) => s.length; // one unit per character

  it('breaks at spaces', () => {
    expect(wrapLines('aaa bbb ccc', 7, measure)).toEqual(['aaa bbb', 'ccc']);
  });

  it('keeps text that fits on one line', () => {
    expect(wrapLines('aaa bbb', 10, measure)).toEqual(['aaa bbb']);
  });

  it('breaks between characters where there is no space, as Japanese needs', () => {
    expect(wrapLines('一二三四五六七', 3, measure)).toEqual(['一二三', '四五六', '七']);
  });

  it('breaks a word too wide for a line after the words before it', () => {
    expect(wrapLines('ab cdefgh', 4, measure)).toEqual(['ab', 'cdef', 'gh']);
  });

  it('starts a new line at an explicit newline', () => {
    expect(wrapLines('ab\ncd', 10, measure)).toEqual(['ab', 'cd']);
  });
});
