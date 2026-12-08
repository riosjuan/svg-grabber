const SVG_NS = 'http://www.w3.org/2000/svg';
const SVG_MIME_TYPE = 'image/svg+xml';
const MAX_STYLE_SCAN_ELEMENTS = 15000;
const CSS_URL_PATTERN = /url\(\s*(['"]?)(.*?)\1\s*\)/g;
const SRCSET_DESCRIPTOR_PATTERN = /^\d*\.?\d+[wxh],?$/;
const CSS_IMAGE_PROPERTIES = [
  'background-image',
  'mask-image',
  '-webkit-mask-image',
  'list-style-image',
  'border-image-source',
  'content',
];
const PSEUDO_ELEMENTS = [null, '::before', '::after'];

// chrome.dom can also open closed shadow roots from a content script.
const getShadowRoot = (element) => {
  try {
    if (typeof chrome !== 'undefined' && chrome.dom?.openOrClosedShadowRoot) {
      return chrome.dom.openOrClosedShadowRoot(element) || null;
    }
  } catch {
    // Not an HTMLElement; fall back to the open shadow root.
  }
  return element.shadowRoot || null;
};

/** Returns every element in the document, including inside shadow roots. */
export const collectPageElements = (rootNode = document) => {
  const elements = [];
  const roots = [rootNode];

  for (let index = 0; index < roots.length; index += 1) {
    const walker = document.createTreeWalker(roots[index], NodeFilter.SHOW_ELEMENT);
    while (walker.nextNode()) {
      const element = walker.currentNode;
      elements.push(element);
      const shadowRoot = getShadowRoot(element);
      if (shadowRoot) roots.push(shadowRoot);
    }
  }

  return elements;
};

export const isInlineSvgElement = (element) =>
  element.localName === 'svg' && element.namespaceURI === SVG_NS;

export const isSvgUrl = (url) => {
  if (url.startsWith('data:')) {
    return url.slice('data:'.length).toLowerCase().startsWith(SVG_MIME_TYPE);
  }
  try {
    return new URL(url).pathname.toLowerCase().endsWith('.svg');
  } catch {
    return false;
  }
};

const toAbsoluteUrl = (value) => {
  if (!value || !value.trim()) return null;
  try {
    return new URL(value.trim(), document.baseURI).href;
  } catch {
    return null;
  }
};

const getSrcsetUrls = (srcset) =>
  (srcset || '')
    .split(/\s+/)
    .filter((token) => token && !SRCSET_DESCRIPTOR_PATTERN.test(token))
    .map((token) => token.replace(/,$/, ''));

const isSvgType = (element) => element.getAttribute('type')?.toLowerCase() === SVG_MIME_TYPE;

// URLs an element loads as an image, flagged when its type says it is SVG.
const getElementUrls = (element) => {
  switch (element.localName) {
    case 'img':
      return [element.currentSrc, element.src, ...getSrcsetUrls(element.getAttribute('srcset'))];
    case 'source':
      return getSrcsetUrls(element.getAttribute('srcset'));
    case 'object':
      return [element.data];
    case 'embed':
      return [element.src];
    case 'image':
      if (element.namespaceURI !== SVG_NS) return [];
      return [element.getAttribute('href') || element.getAttribute('xlink:href')];
    default:
      return [];
  }
};

const getCssUrls = (element) =>
  PSEUDO_ELEMENTS.flatMap((pseudoElement) => {
    const style = window.getComputedStyle(element, pseudoElement);
    return CSS_IMAGE_PROPERTIES.flatMap((property) =>
      Array.from(style.getPropertyValue(property).matchAll(CSS_URL_PATTERN), (match) => match[2])
    );
  });

/** Finds SVG files referenced by images, embeds, srcset, and CSS. */
export const collectExternalSvgUrls = (elements) => {
  const urls = new Set();

  const addUrl = (value, isKnownSvg = false) => {
    if (!value || value.startsWith('#')) return;
    const url = toAbsoluteUrl(value);
    if (url && (isKnownSvg || isSvgUrl(url))) urls.add(url);
  };

  elements.forEach((element) => {
    const isKnownSvg = isSvgType(element);
    getElementUrls(element).forEach((value) => addUrl(value, isKnownSvg));
  });

  if (elements.length > MAX_STYLE_SCAN_ELEMENTS) {
    console.warn(`Only scanning CSS images on the first ${MAX_STYLE_SCAN_ELEMENTS} elements.`);
  }
  elements.slice(0, MAX_STYLE_SCAN_ELEMENTS).forEach((element) => {
    try {
      getCssUrls(element).forEach((value) => addUrl(value));
    } catch (error) {
      console.warn('Failed to read CSS images for an element.', error);
    }
  });

  return [...urls];
};
