// Test helpers: parse markup into the jsdom document and return the first <svg>.
export const renderSvg = (markup) => {
  document.body.innerHTML = markup;
  return document.querySelector('svg');
};

export const serialize = (node) => new XMLSerializer().serializeToString(node);
