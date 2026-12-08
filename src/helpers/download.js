const OBJECT_URL_REVOKE_DELAY = 1000;

export const SVG_MIME_TYPE = 'image/svg+xml';

export const downloadBlob = (blob, filename) => {
  if (!(blob instanceof Blob)) {
    console.error('downloadBlob: Expected a Blob.');
    return;
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoke after the browser has started the download.
  window.setTimeout(() => URL.revokeObjectURL(url), OBJECT_URL_REVOKE_DELAY);
};

export const downloadSvg = (svg, filename) =>
  downloadBlob(new Blob([svg], { type: SVG_MIME_TYPE }), filename);
