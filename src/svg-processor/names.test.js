import { afterEach, describe, expect, it } from 'vitest';
import { getInlineSvgName, getUrlSvgName } from './names';
import { renderSvg } from './test-utils';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('getInlineSvgName', () => {
  it('prefers aria-label', () => {
    expect(getInlineSvgName(renderSvg('<svg aria-label="Close" id="x"></svg>'))).toBe('Close');
  });

  it('uses the <title> text', () => {
    expect(getInlineSvgName(renderSvg('<svg id="x"><title> Brand  logo </title></svg>'))).toBe(
      'Brand logo'
    );
  });

  it('falls back to the label of an icon-only button', () => {
    expect(getInlineSvgName(renderSvg('<button aria-label="Search"><svg></svg></button>'))).toBe(
      'Search'
    );
  });

  it('returns an empty string when nothing names the SVG', () => {
    expect(getInlineSvgName(renderSvg('<svg></svg>'))).toBe('');
  });
});

describe('getUrlSvgName', () => {
  it('uses the decoded file name without the extension', () => {
    expect(getUrlSvgName('https://cdn.example.com/icons/arrow%20left.svg?v=2')).toBe('arrow left');
  });

  it('returns an empty string for data URIs', () => {
    expect(getUrlSvgName('data:image/svg+xml,<svg/>')).toBe('');
  });
});
