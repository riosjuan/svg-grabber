import {
  collectExternalSvgUrls,
  collectPageElements,
  optimizeSVG,
  processExternalSVGs,
  processInlineSVGs,
  serializeSVGNode,
} from './svg-processor';

const EMPTY_RESULT = { svgs: [], failedCount: 0 };

// Collects this frame's SVGs; returns { svgs: [{ svg, name }], failedCount }.
const collectSVGs = async () => {
  try {
    const elements = collectPageElements();
    const [inlineSVGs, externalResult] = await Promise.all([
      processInlineSVGs(elements),
      processExternalSVGs(collectExternalSvgUrls(elements)),
    ]);

    // De-duplicate across inline and external sources.
    const seenSVGs = new Set();
    const svgs = [];
    [...inlineSVGs, ...externalResult.svgs].forEach(({ node, name }) => {
      const svg = optimizeSVG(serializeSVGNode(node));
      if (!svg || seenSVGs.has(svg)) return;
      seenSVGs.add(svg);
      svgs.push({ svg, name });
    });

    return { svgs, failedCount: externalResult.failedCount };
  } catch (error) {
    console.error('Error processing SVGs:', error);
    return EMPTY_RESULT;
  }
};

// The background script calls this in every frame and merges the results.
globalThis.svgGrabberCollect = collectSVGs;
