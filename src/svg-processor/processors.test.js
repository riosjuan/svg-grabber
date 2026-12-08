import { afterEach, describe, expect, it, vi } from 'vitest';
import { collectPageElements } from './collectors';
import { serializeSVGNode } from './helpers';
import { processExternalSVGs, processInlineSVGs } from './processors';

afterEach(() => {
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

const processPage = (markup) => {
  document.body.innerHTML = markup;
  return processInlineSVGs(collectPageElements()).map(({ node, name }) => ({
    name,
    svg: serializeSVGNode(node),
  }));
};

describe('processInlineSVGs', () => {
  it('serializes as standalone XML with namespaces', () => {
    const [result] = processPage('<svg viewBox="0 0 1 1"><rect/></svg>');
    expect(result.svg).toContain('xmlns="http://www.w3.org/2000/svg"');
  });

  it('skips sprite containers that only hold definitions', () => {
    const results = processPage(`
      <svg><symbol id="s"><rect/></symbol></svg>
      <svg><use href="#s"/></svg>`);
    expect(results).toHaveLength(1);
    expect(results[0].svg).toContain('<symbol id="s">');
  });

  it('keeps classes when the SVG has an embedded <style>', () => {
    const [result] = processPage('<svg><style>.cls-1{fill:red}</style><rect class="cls-1"/></svg>');
    expect(result.svg).toContain('class="cls-1"');
  });

  it('removes classes when nothing in the SVG uses them', () => {
    const [result] = processPage('<svg class="icon"><rect class="a"/></svg>');
    expect(result.svg).not.toContain('class=');
  });
});

describe('processExternalSVGs', () => {
  const svgResponse = (text, ok = true, status = 200) => ({
    ok,
    status,
    text: async () => text,
  });

  it('returns parsed SVGs named after their files', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => svgResponse('<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>'))
    );
    const { svgs, failedCount } = await processExternalSVGs(['https://example.com/logo.svg']);
    expect(failedCount).toBe(0);
    expect(svgs).toHaveLength(1);
    expect(svgs[0].name).toBe('logo');
  });

  it('counts HTTP errors and unparsable files as failures', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) =>
        url.endsWith('missing.svg') ? svgResponse('', false, 404) : svgResponse('<svg><oops')
      )
    );
    const { svgs, failedCount } = await processExternalSVGs([
      'https://example.com/missing.svg',
      'https://example.com/broken.svg',
    ]);
    expect(svgs).toHaveLength(0);
    expect(failedCount).toBe(2);
  });
});
