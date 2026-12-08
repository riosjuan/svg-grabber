const MAX_NAME_LENGTH = 60;
const NAME_ATTRIBUTES = ['aria-label', 'data-icon', 'data-name'];
const LABELLED_ANCESTOR_SELECTOR = 'a, button, [role="button"]';

const cleanName = (value) => (value || '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH);

const getLabel = (element) =>
  cleanName(element?.getAttribute('aria-label') || element?.getAttribute('title'));

/** Picks a human-readable name for an inline SVG, or '' when none is found. */
export const getInlineSvgName = (svgNode) => {
  try {
    for (const attribute of NAME_ATTRIBUTES) {
      const value = cleanName(svgNode.getAttribute(attribute));
      if (value) return value;
    }

    const title = Array.from(svgNode.children).find((child) => child.localName === 'title');
    const titleText = cleanName(title?.textContent);
    if (titleText) return titleText;

    const id = cleanName(svgNode.getAttribute('id'));
    if (id) return id;

    // Icon-only buttons and links usually carry the label instead of the SVG.
    return getLabel(svgNode.parentElement?.closest(LABELLED_ANCESTOR_SELECTOR));
  } catch (error) {
    console.warn('Failed to read an SVG name.', error);
    return '';
  }
};

/** Uses the file name of an external SVG, without its extension. */
export const getUrlSvgName = (url) => {
  if (!url || url.startsWith('data:')) return '';
  try {
    const fileName = new URL(url).pathname.split('/').pop() || '';
    return cleanName(decodeURIComponent(fileName).replace(/\.svg$/i, ''));
  } catch {
    return '';
  }
};
