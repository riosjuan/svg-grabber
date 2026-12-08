const OPEN_NEW_TAB_MESSAGE_TYPE = 'open_new_tab';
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

// Listen for clicks on the browser action
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab?.id) return;

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    });
  } catch (error) {
    // Restricted pages (chrome://, the Web Store, PDFs) reject injection.
    console.warn(`Cannot inject into ${tab.url || 'this tab'}: ${error.message}`);
    await showInjectionError(tab.id);
  }
});

const openGallery = async (data, senderTab) => {
  const requestId = crypto.randomUUID();
  pendingRequests.set(requestId, {
    data,
    sender: senderTab.title || senderTab.url,
    pageUrl: senderTab.url,
  });
  setTimeout(() => pendingRequests.delete(requestId), PENDING_REQUEST_TTL);

  const url = new URL(chrome.runtime.getURL(VIEW_PAGE));
  url.searchParams.set(REQUEST_ID_PARAM, requestId);
  await chrome.tabs.create({ url: url.href, index: senderTab.index + 1 });
};

const takePendingRequest = (requestId) => {
  const request = pendingRequests.get(requestId);
  pendingRequests.delete(requestId);
  return request;
};

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const type = request?.message?.type;

  if (type === OPEN_NEW_TAB_MESSAGE_TYPE) {
    const { data } = request.message;
    if (!Array.isArray(data) || !sender.tab) {
      sendResponse({ error: 'Invalid open_new_tab message.' });
      return false;
    }

    openGallery(data, sender.tab)
      .then(() => sendResponse({ success: true }))
      .catch((error) => {
        console.error('Failed to open the gallery tab.', error);
        sendResponse({ error: error.message });
      });
    return true; // Indicates that the response is asynchronous
  }

  if (type === GET_SVGS_MESSAGE_TYPE) {
    const pending = takePendingRequest(request.message.requestId);
    sendResponse(pending || { error: 'SVG request not found or expired.' });
    return false;
  }

  return false; // For other message types, we're not sending a response
});
