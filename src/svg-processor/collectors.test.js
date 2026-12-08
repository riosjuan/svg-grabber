import { afterEach, describe, expect, it, vi } from 'vitest';
import { collectExternalSvgUrls, collectPageElements, isSvgUrl } from './collectors';

const EMPTY_STYLE = { getPropertyValue: () => '' };

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('isSvgUrl', () => {
  it.each([
    ['https://example.com/a.svg', true],
    ['https://example.com/a.SVG?v=1#x', true],
    ['data:image/svg+xml;base64,PHN2Zy8+', true],
    ['https://example.com/a.png', false],
    ['https://example.com/svg', false],
    ['data:image/png;base64,AAAA', false],
  ])('%s -> %s', (url, expected) => {
    expect(isSvgUrl(url)).toBe(expected);
  });
});

describe('collectPageElements', () => {
  it('includes elements inside open shadow roots', () => {
    document.body.innerHTML = '<div id="host"></div>';
    document.getElementById('host').attachShadow({ mode: 'open' }).innerHTML = '<svg></svg>';
    const elements = collectPageElements();
    expect(elements.some((element) => element.localName === 'svg')).toBe(true);
  });
});

describe('collectExternalSvgUrls', () => {
  it('finds SVGs in img, srcset, object, and embed', () => {
    vi.spyOn(window, 'getComputedStyle').mockReturnValue(EMPTY_STYLE);
    document.body.innerHTML = `
      <img src="/icons/a.svg?v=3">
      <img srcset="/icons/b.svg 1x, /icons/b.svg 2x">
      <object type="image/svg+xml" data="/icons/no-extension"></object>
      <embed src="/icons/c.svg">
      <img src="/photo.png">`;
    const urls = collectExternalSvgUrls(collectPageElements()).map((url) => new URL(url).pathname);
    expect(urls.sort()).toEqual(
      ['/icons/a.svg', '/icons/b.svg', '/icons/c.svg', '/icons/no-extension'].sort()
    );
  });

  it('finds SVGs in CSS images, including pseudo-elements', () => {
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudoElement) => ({
      getPropertyValue: (property) =>
        pseudoElement === '::before' && property === 'mask-image'
          ? 'url("https://example.com/mask.svg")'
          : '',
    }));
    document.body.innerHTML = '<span></span>';
    expect(collectExternalSvgUrls(collectPageElements())).toContain('https://example.com/mask.svg');
  });
});
