import {
  optimizeSVG,
  processExternalSVGs,
  processInlineSVGs,
  serializeSVGNode,
} from './svg-processor';

// Main function to process SVGs
const processSVGs = async () => {
  try {
    // Process inline and external SVGs concurrently
    const [inlineSVGs, externalSVGs] = await Promise.all([
      processInlineSVGs(),
      processExternalSVGs(),
    ]);

    // Combine and process all SVGs
    const allSVGs = [...inlineSVGs, ...externalSVGs];
    // De-duplicate across inline and external sources.
    const processedSVGs = [
      ...new Set(allSVGs.map((svg) => optimizeSVG(serializeSVGNode(svg)))),
    ];

    // Send message to background script
    chrome.runtime.sendMessage({
      message: { type: 'open_new_tab', data: processedSVGs },
    });
  } catch (error) {
    console.error('Error processing SVGs:', error);
  }
};

// Call processSVGs immediately when the script is injected
processSVGs();
