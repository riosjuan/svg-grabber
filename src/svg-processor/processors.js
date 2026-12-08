import { isSVGElement } from './checkers';
import { isInlineSvgElement } from './collectors';
import {
  applyInheritedPaint,
  convertDimensionsToViewBox,
  removeClassAttribute,
  removeStyleAttribute,
  removeWhitespaceNodes,
} from './modifiers';
import { getInlineSvgName, getUrlSvgName } from './names';
import { inlineLocalReferences } from './references';

const EXTERNAL_SVG_FETCH_CONCURRENCY = 8;
const NON_RENDERING_ELEMENTS = new Set(['defs', 'symbol', 'style', 'title', 'desc', 'metadata']);

// Sprite containers only hold <symbol>/<defs> and render nothing on their own.
const hasRenderableContent = (svgNode) =>
  Array.from(svgNode.children).some((child) => !NON_RENDERING_ELEMENTS.has(child.localName));

const processSVGNode = (node) => {
  try {
    isSVGElement(node);
    if (!hasRenderableContent(node)) return null;
    const clonedNode = node.cloneNode(true);
    // Resolve references in the node's own tree: its document or shadow root.
    if (!inlineLocalReferences(clonedNode, node.getRootNode())) {
      return null; // Skip SVGs whose <use> targets cannot be resolved
    }
    // Page CSS (fill, currentColor) is lost once the SVG leaves the page.
    applyInheritedPaint(node, clonedNode);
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

/** Processes inline <svg> elements; returns [{ node, name }]. */
export const processInlineSVGs = (elements) => {
  try {
    return elements.filter(isInlineSvgElement).flatMap((element) => {
      const node = processSVGNode(element);
      return node ? [{ node, name: getInlineSvgName(element) }] : [];
    });
  } catch (error) {
    console.error('Error processing inline SVGs:', error);
    return [];
  }
};

const fetchSvgDocument = async (url) => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  const svgText = await response.text();
  const svgDoc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  if (svgDoc.querySelector('parsererror')) {
    throw new Error('SVG parsing error');
  }
  return svgDoc;
};

/**
 * Fetches external SVG files; returns { svgs: [{ node, name }], failedCount }.
 * Fetches run in the page's context, so cross-origin files without CORS fail.
 */
export const processExternalSVGs = async (urls) => {
  const svgs = [];
  let failedCount = 0;

  if (!Array.isArray(urls) || urls.length === 0) return { svgs, failedCount };

  for (let index = 0; index < urls.length; index += EXTERNAL_SVG_FETCH_CONCURRENCY) {
    const batch = urls.slice(index, index + EXTERNAL_SVG_FETCH_CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map(async (url) => {
        try {
          const svgDoc = await fetchSvgDocument(url);
          const node = processSVGNode(svgDoc.documentElement);
          return node ? { node, name: getUrlSvgName(url) } : null;
        } catch (error) {
          console.warn(`Failed to load external SVG ${url}:`, error.message);
          failedCount += 1;
          return null;
        }
      })
    );

    svgs.push(...batchResults.filter(Boolean));
  }

  return { svgs, failedCount };
};
