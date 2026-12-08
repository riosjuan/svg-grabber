import { ERROR_NOT_SVG_ELEMENT, isSVGElement } from './checkers';
import { serializeSVGNode } from './helpers';
import {
  convertDimensionsToViewBox,
  removeClassAttribute,
  removeStyleAttribute,
  removeWhitespaceNodes,
} from './modifiers';
import { inlineLocalReferences } from './references';

const EXTERNAL_SVG_FETCH_CONCURRENCY = 8;
const NON_RENDERING_ELEMENTS = new Set(['defs', 'symbol', 'style', 'title', 'desc', 'metadata']);

// Sprite containers only hold <symbol>/<defs> and render nothing on their own.
const hasRenderableContent = (svgNode) =>
  Array.from(svgNode.children).some((child) => !NON_RENDERING_ELEMENTS.has(child.localName));

export const removeDuplicateSVGs = (svgNodes) => {
  if (!Array.isArray(svgNodes)) {
    console.error('Input is not an array');
    return [];
  }

  const seenSVGs = new Set();

  return svgNodes.reduce((uniqueSVGs, svgNode) => {
    if (!(svgNode instanceof SVGElement)) return uniqueSVGs;

    const serializedSVG = serializeSVGNode(svgNode);
    if (!serializedSVG || seenSVGs.has(serializedSVG)) return uniqueSVGs;

    seenSVGs.add(serializedSVG);
    uniqueSVGs.push(svgNode);
    return uniqueSVGs;
  }, []);
};

const processSVGNode = (node) => {
  try {
    isSVGElement(node);
    if (!hasRenderableContent(node)) return null;
    const clonedNode = node.cloneNode(true);
    if (!inlineLocalReferences(clonedNode, node.ownerDocument)) {
      return null; // Skip SVGs whose <use> targets cannot be resolved
    }
    convertDimensionsToViewBox(clonedNode);
    // Embedded <style> rules usually target classes, so keep them in that case.
    if (!clonedNode.querySelector('style')) {
      removeClassAttribute(clonedNode);
    }
    removeStyleAttribute(clonedNode);
    removeWhitespaceNodes(clonedNode);
    return clonedNode;
  } catch (error) {
    console.error('Error processing SVG node:', error);
    return null;
  }
};

export const processInlineSVGs = () => {
  try {
    const svgNodes = Array.from(document.querySelectorAll('svg'), processSVGNode).filter(Boolean);
    return removeDuplicateSVGs(svgNodes);
  } catch (error) {
    console.error('Error processing inline SVGs:', error);
    return [];
  }
};

export const processExternalSVGs = async () => {
  try {
    const imgElements = Array.from(document.querySelectorAll('img[src$=".svg"]'));
    if (imgElements.length === 0) return [];

    const svgNodes = [];

    for (let index = 0; index < imgElements.length; index += EXTERNAL_SVG_FETCH_CONCURRENCY) {
      const batch = imgElements.slice(index, index + EXTERNAL_SVG_FETCH_CONCURRENCY);
      const batchResults = await Promise.all(
        batch.map(async (img) => {
          try {
            const response = await fetch(img.src);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const svgText = await response.text();
            const parser = new DOMParser();
            const svgDoc = parser.parseFromString(svgText, 'image/svg+xml');
            if (svgDoc.documentElement.tagName === 'parsererror') {
              throw new Error('SVG parsing error');
            }
            return processSVGNode(svgDoc.documentElement);
          } catch (error) {
            console.error(ERROR_NOT_SVG_ELEMENT, error);
            return null;
          }
        })
      );

      svgNodes.push(...batchResults.filter(Boolean));
    }

    return removeDuplicateSVGs(svgNodes);
  } catch (error) {
    console.error('Error processing external SVGs:', error);
    return [];
  }
};
