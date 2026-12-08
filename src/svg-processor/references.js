const SVG_NS = 'http://www.w3.org/2000/svg';
const HREF_ATTRIBUTES = ['href', 'xlink:href'];
const URL_REFERENCE_PATTERN = /url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/g;
const MAX_REFERENCE_PASSES = 10;

const getHref = (element) =>
  HREF_ATTRIBUTES.map((name) => element.getAttribute(name)).find(Boolean) || '';

// Collects `#id` references; those from <use> must resolve for the SVG to render.
const getLocalReferences = (element) => {
  const references = [];
  const href = getHref(element);

  if (href.startsWith('#') && href.length > 1) {
    references.push({ id: href.slice(1), isRequired: element.localName === 'use' });
  }

  Array.from(element.attributes).forEach((attribute) => {
    for (const match of attribute.value.matchAll(URL_REFERENCE_PATTERN)) {
      references.push({ id: match[1], isRequired: false });
    }
  });

  return references;
};

const hasExternalUseReference = (svgNode) =>
  Array.from(svgNode.querySelectorAll('use')).some((useElement) => {
    const href = getHref(useElement);
    return Boolean(href) && !href.startsWith('#');
  });

// Compares ids directly, so ids with special characters need no escaping.
const hasElementWithId = (root, id) =>
  root.id === id || Array.from(root.querySelectorAll('[id]')).some((element) => element.id === id);

const getOrCreateDefs = (svgNode) => {
  const existingDefs = Array.from(svgNode.children).find((child) => child.localName === 'defs');
  if (existingDefs) return existingDefs;

  const defs = svgNode.ownerDocument.createElementNS(SVG_NS, 'defs');
  svgNode.prepend(defs);
  return defs;
};

/**
 * Copies elements referenced by `<use href="#id">` or `url(#id)` from the
 * source document or shadow root into the cloned SVG, so it renders as a standalone file.
 * Returns false when a <use> reference cannot be resolved.
 */
export const inlineLocalReferences = (clonedNode, sourceRoot) => {
  if (hasExternalUseReference(clonedNode)) return false;

  const unresolvableIds = new Set();

  for (let pass = 0; pass < MAX_REFERENCE_PASSES; pass += 1) {
    const elements = [clonedNode, ...clonedNode.querySelectorAll('*')];
    const missingReferences = elements
      .flatMap(getLocalReferences)
      .filter(({ id }) => !unresolvableIds.has(id) && !hasElementWithId(clonedNode, id));

    if (missingReferences.length === 0) return true;

    for (const { id, isRequired } of missingReferences) {
      if (hasElementWithId(clonedNode, id)) continue;

      const referencedElement = sourceRoot?.getElementById?.(id);
      if (!referencedElement || referencedElement.namespaceURI !== SVG_NS) {
        if (isRequired) return false;
        unresolvableIds.add(id);
        continue;
      }

      getOrCreateDefs(clonedNode).append(referencedElement.cloneNode(true));
    }
  }

  console.warn('Stopped resolving SVG references after too many passes.');
  return true;
};
