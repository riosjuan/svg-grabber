const GET_SVGS_MESSAGE_TYPE = 'get_svgs';
const VIEW_PAGE = 'svg-grabber.html';
const REQUEST_ID_PARAM = 'request';
const PENDING_REQUEST_TTL = 60 * 1000;
const ERROR_BADGE_TEXT = '!';
const ERROR_BADGE_COLOR = '#d93025';
const ERROR_TITLE = 'svg-grabber cannot read this page';

// Collected SVGs waiting for their gallery tab to ask for them.
const pendingRequests = new Map();

const showInjectionError = async (tabId) => {
  try {
    await chrome.action.setBadgeBackgroundColor({ tabId, color: ERROR_BADGE_COLOR });
    await chrome.action.setBadgeText({ tabId, text: ERROR_BADGE_TEXT });
    await chrome.action.setTitle({ tabId, title: ERROR_TITLE });
  } catch (error) {
    console.warn('Failed to show the injection error badge.', error);
  }
};

// Injects into every frame we may access; falls back to the top frame alone.
const injectContentScript = async (tabId) => {
  try {
    const target = { tabId, allFrames: true };
    await chrome.scripting.executeScript({ target, files: ['content.js'] });
    return target;
  } catch (error) {
    console.warn(`Injecting into all frames failed, using the top frame: ${error.message}`);
    const target = { tabId };
    await chrome.scripting.executeScript({ target, files: ['content.js'] });
    return target;
  }
};

const collectFromFrames = async (target) => {
  const results = await chrome.scripting.executeScript({
    target,
    func: () => globalThis.svgGrabberCollect?.(),
  });

  // Top frame first, then de-duplicate SVGs found in several frames.
  const frameResults = results
    .sort((a, b) => (a.frameId === 0 ? -1 : b.frameId === 0 ? 1 : 0))
    .map(({ result }) => result)
    .filter((result) => result && Array.isArray(result.svgs));

  const seenSVGs = new Set();
  const svgs = frameResults
    .flatMap((result) => result.svgs)
    .filter(({ svg }) => typeof svg === 'string' && !seenSVGs.has(svg) && seenSVGs.add(svg));
  const failedCount = frameResults.reduce((sum, result) => sum + (result.failedCount || 0), 0);

  return { svgs, failedCount };
};

const openGallery = async ({ svgs, failedCount }, sourceTab) => {
  const requestId = crypto.randomUUID();
  pendingRequests.set(requestId, {
    data: svgs,
    failedCount,
    sender: sourceTab.title || sourceTab.url,
    pageUrl: sourceTab.url,
  });
  setTimeout(() => pendingRequests.delete(requestId), PENDING_REQUEST_TTL);

  const url = new URL(chrome.runtime.getURL(VIEW_PAGE));
  url.searchParams.set(REQUEST_ID_PARAM, requestId);
  await chrome.tabs.create({ url: url.href, index: sourceTab.index + 1 });
};

// Listen for clicks on the browser action
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab?.id) return;

  let target;
  try {
    target = await injectContentScript(tab.id);
  } catch (error) {
    // Restricted pages (chrome://, the Web Store, PDFs) reject injection.
    console.warn(`Cannot inject into ${tab.url || 'this tab'}: ${error.message}`);
    await showInjectionError(tab.id);
    return;
  }

  try {
    await openGallery(await collectFromFrames(target), tab);
  } catch (error) {
    console.error('Failed to collect SVGs or open the gallery tab.', error);
  }
});

const takePendingRequest = (requestId) => {
  const request = pendingRequests.get(requestId);
  pendingRequests.delete(requestId);
  return request;
};

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const type = request?.message?.type;

  if (type === GET_SVGS_MESSAGE_TYPE) {
    const pending = takePendingRequest(request.message.requestId);
    sendResponse(pending || { error: 'SVG request not found or expired.' });
    return false;
  }

  return false; // For other message types, we're not sending a response
});
