import { isSVGElement } from './checkers';

const PIXEL_LENGTH_PATTERN = /^\s*(\d*\.?\d+)(px)?\s*$/;
const WHITESPACE_SENSITIVE_ELEMENTS = new Set(['text', 'tspan', 'textPath', 'style', 'script']);

// Returns the length in user units, or null for units like % or em.
const parsePixelLength = (value) => {
  const match = PIXEL_LENGTH_PATTERN.exec(value || '');
  return match ? Number.parseFloat(match[1]) : null;
};

export const convertDimensionsToViewBox = (svgNode) => {
  try {
    isSVGElement(svgNode);
    const width = parsePixelLength(svgNode.getAttribute('width'));
    const height = parsePixelLength(svgNode.getAttribute('height'));
    if (width && height && !svgNode.getAttribute('viewBox')) {
      svgNode.setAttribute('viewBox', `0 0 ${width} ${height}`);
      svgNode.removeAttribute('width');
      svgNode.removeAttribute('height');
    }
  } catch (error) {
    console.error('Error converting dimensions to viewBox:', error);
  }
};

export const removeClassAttribute = (svgNode) => {
  try {
    isSVGElement(svgNode);
    const removeClass = (node) => node.removeAttribute('class');
    removeClass(svgNode);
    const descendants = svgNode.getElementsByTagName('*');
    Array.from(descendants).forEach(removeClass);
  } catch (error) {
    console.error('Error removing class attributes:', error);
  }
};

// Drops whitespace-only text nodes between elements, leaving text content alone.
export const removeWhitespaceNodes = (svgNode) => {
  try {
    isSVGElement(svgNode);
    const walker = svgNode.ownerDocument.createTreeWalker(svgNode, NodeFilter.SHOW_TEXT);
    const whitespaceNodes = [];

    while (walker.nextNode()) {
      const textNode = walker.currentNode;
      const isInsideText = textNode.parentElement?.closest(
        [...WHITESPACE_SENSITIVE_ELEMENTS].join(',')
      );
      if (!isInsideText && !textNode.data.trim()) {
        whitespaceNodes.push(textNode);
      }
    }

    whitespaceNodes.forEach((textNode) => textNode.remove());
  } catch (error) {
    console.error('Error removing whitespace nodes:', error);
  }
};

export const removeStyleAttribute = (svgNode) => {
  try {
    isSVGElement(svgNode);
    svgNode.removeAttribute('style');
  } catch (error) {
    console.error('Error removing style attribute:', error);
  }
};
