import { afterEach, describe, expect, it } from 'vitest';
import {
  convertDimensionsToViewBox,
  removeClassAttribute,
  removeWhitespaceNodes,
} from './modifiers';
import { renderSvg, serialize } from './test-utils';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('convertDimensionsToViewBox', () => {
  it.each([
    ['24', '24', '0 0 24 24'],
    ['24px', '16.5px', '0 0 24 16.5'],
  ])('converts width=%s height=%s to a viewBox', (width, height, viewBox) => {
    const svg = renderSvg(`<svg width="${width}" height="${height}"><rect/></svg>`);
    convertDimensionsToViewBox(svg);
    expect(svg.getAttribute('viewBox')).toBe(viewBox);
    expect(svg.hasAttribute('width')).toBe(false);
  });

  it('leaves relative units alone', () => {
    const svg = renderSvg('<svg width="100%" height="2em"><rect/></svg>');
    convertDimensionsToViewBox(svg);
    expect(svg.hasAttribute('viewBox')).toBe(false);
    expect(svg.getAttribute('width')).toBe('100%');
  });

  it('keeps an existing viewBox', () => {
    const svg = renderSvg('<svg width="24" height="24" viewBox="0 0 12 12"><rect/></svg>');
    convertDimensionsToViewBox(svg);
    expect(svg.getAttribute('viewBox')).toBe('0 0 12 12');
  });
});

describe('removeWhitespaceNodes', () => {
  it('drops whitespace between elements but keeps spaces inside text', () => {
    const svg = renderSvg(`<svg>
      <g>
        <text>Hello <tspan>big</tspan> <tspan>world</tspan></text>
      </g>
    </svg>`);
    removeWhitespaceNodes(svg);
    expect(svg.innerHTML).toBe('<g><text>Hello <tspan>big</tspan> <tspan>world</tspan></text></g>');
  });
});

describe('removeClassAttribute', () => {
  it('removes classes from the root and descendants', () => {
    const svg = renderSvg('<svg class="a"><g class="b"><rect class="c"/></g></svg>');
    removeClassAttribute(svg);
    expect(serialize(svg)).not.toContain('class=');
  });
});
